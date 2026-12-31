// main.js — match flow for Scarf & Stone: 10 ends, 8 stones a side, hammer
// to the team that did not score, free-guard rule, AI skip for blue, and
// mouse aim / hold-for-weight / sweep-while-it-runs controls for red.

import {
  SHEET, makeStone, stepPhysics, anyMoving, applyLineRules,
  scoreEnd, freeGuardViolation, speedOf,
} from './physics.js';
import { planShot, weightFor } from './ai.js';
import { drawScene, VIEW, sx, sy } from './render.js';
import { clack, setRumble, stopRumble, swish, chime, setSound, soundOn, unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const STONES_PER_END = 8;
const TOTAL_ENDS = 10;
const MIN_SPEED = weightFor(SHEET.hogX + 6);       // just over the hog line
const MAX_SPEED = weightFor(SHEET.buttonX + 34);    // heavy takeout weight

const game = {
  stones: [], end: 1, hammer: 'blue', turn: 'red',
  score: { red: 0, blue: 0 }, endScores: [],
  stonesLeft: { red: STONES_PER_END, blue: STONES_PER_END },
  phase: 'aim',            // aim | charging | running | aiWait | endDone | matchEnd
  phaseLabel: '', counting: null, thrownThisEnd: 0,
};

const ui = {
  aiming: true, aimX: SHEET.buttonX, aimY: SHEET.centreY,
  spin: 1, shotType: 'draw', weight: 0.6, weightLabel: 'DRAW',
  charging: false, chargeStart: 0, sweeping: false, sweepStone: null,
  banner: null, mouseX: 0, mouseY: 0, lastMouseMove: 0,
};

let preShotSnapshot = null;
let lastThrown = null;
let aiTimer = 0;
let endTimer = 0;

function banner(text, seconds = 2.6) {
  ui.banner = { text, ttl: seconds };
}

function weightLabelFor(w) {
  if (w < 0.52) return 'GUARD';
  if (w < 0.72) return 'DRAW';
  if (w < 0.86) return 'HIT';
  return 'PEEL!';
}

function speedForWeight(w) {
  return MIN_SPEED + (MAX_SPEED - MIN_SPEED) * w;
}

function startMatch() {
  game.score = { red: 0, blue: 0 };
  game.endScores = [];
  game.end = 1;
  game.hammer = Math.random() < 0.5 ? 'red' : 'blue';
  startEnd();
  banner(game.hammer === 'red'
    ? 'You have the hammer in end 1 — good curling!'
    : 'Blue has the hammer. Steal the first end!', 3.2);
}

function startEnd() {
  game.stones = [];
  game.counting = null;
  game.thrownThisEnd = 0;
  game.stonesLeft = { red: STONES_PER_END, blue: STONES_PER_END };
  // The team without hammer throws first.
  game.turn = game.hammer === 'red' ? 'blue' : 'red';
  nextTurn();
}

function nextTurn() {
  if (game.stonesLeft.red === 0 && game.stonesLeft.blue === 0) {
    finishEnd();
    return;
  }
  if (game.turn === 'red') {
    game.phase = 'aim';
    ui.aiming = true;
    applyShotPreset();
    game.phaseLabel = `Your stone — ${game.stonesLeft.red} left this end`;
  } else {
    game.phase = 'aiWait';
    ui.aiming = false;
    aiTimer = 0.9 + Math.random() * 0.7;
    game.phaseLabel = 'Blue skip is reading the house…';
  }
}

function applyShotPreset() {
  // Shot-type buttons move the broom and suggest a weight; the player can
  // still aim anywhere with the mouse afterwards.
  if (ui.shotType === 'draw') {
    ui.aimX = SHEET.buttonX; ui.aimY = SHEET.centreY; ui.weight = 0.60;
  } else if (ui.shotType === 'guard') {
    ui.aimX = SHEET.freeGuardX - 4.4; ui.aimY = SHEET.centreY; ui.weight = 0.47;
  } else {
    const target = game.stones.filter(s => !s.out && s.team === 'blue')
      .sort((a, b) => Math.hypot(a.x - SHEET.buttonX, a.y - SHEET.centreY) -
                      Math.hypot(b.x - SHEET.buttonX, b.y - SHEET.centreY))[0];
    if (target) { ui.aimX = target.x; ui.aimY = target.y; }
    ui.weight = 0.86;
  }
  ui.weightLabel = weightLabelFor(ui.weight);
}

function deliver(team, aimX, aimY, speed, spin) {
  preShotSnapshot = game.stones.map(s => ({ ...s, trail: [] }));
  const stone = makeStone(team, SHEET.hackX, SHEET.centreY);
  const dx = aimX - SHEET.hackX, dy = aimY - SHEET.centreY;
  const len = Math.hypot(dx, dy) || 1;
  stone.vx = (dx / len) * speed;
  stone.vy = (dy / len) * speed;
  stone.spin = spin;
  stone.moving = true;
  game.stones.push(stone);
  lastThrown = stone;
  game.stonesLeft[team]--;
  game.thrownThisEnd++;
  game.phase = 'running';
  ui.aiming = false;
  game.phaseLabel = team === 'red'
    ? 'Stone away — sweep to carry it farther!'
    : 'Blue stone running…';
}

function settleShot() {
  stopRumble();
  ui.sweeping = false; ui.sweepStone = null;
  const violation = freeGuardViolation(
    preShotSnapshot, game.stones, lastThrown, game.thrownThisEnd);
  if (violation) {
    // Guard restored, thrown stone removed (free-guard rule).
    Object.assign(violation.guard, {
      x: violation.restore.x, y: violation.restore.y,
      vx: 0, vy: 0, out: false, moving: false,
    });
    lastThrown.out = true;
    banner('Free-guard rule! Guard replaced, your stone is removed.', 3);
  } else {
    const removed = applyLineRules(game.stones, lastThrown);
    if (removed.includes(lastThrown)) {
      banner(lastThrown.x < SHEET.hogX
        ? 'Hogged! The stone never crossed the hog line.'
        : 'Through the house and out the back.', 2.4);
    }
  }
  for (const s of game.stones) { s.moving = false; s.vx = s.vy = 0; }
  game.turn = game.turn === 'red' ? 'blue' : 'red';
  nextTurn();
}

function finishEnd() {
  const result = scoreEnd(game.stones);
  game.counting = result.counting;
  const record = { red: 0, blue: 0 };
  if (result.team) {
    record[result.team] = result.points;
    game.score[result.team] += result.points;
    // Hammer goes to the team that did not score.
    game.hammer = result.team === 'red' ? 'blue' : 'red';
    banner(result.team === 'red'
      ? `You score ${result.points}! Blue takes the hammer.`
      : `Blue scores ${result.points}. Hammer comes to you.`, 3.4);
    chime(result.team === 'red');
  } else {
    banner('Blank end — hammer stays where it is.', 3);
    chime(false);
  }
  game.endScores[game.end - 1] = record;
  game.phase = 'endDone';
  ui.aiming = false;
  game.phaseLabel = `End ${game.end} complete`;
  endTimer = 3.6;
}

function advanceEnd() {
  if (game.end >= TOTAL_ENDS) {
    game.phase = 'matchEnd';
    game.phaseLabel = 'Match complete';
    chime(game.score.red >= game.score.blue);
    return;
  }
  game.end++;
  startEnd();
  banner(`End ${game.end} — ${game.hammer === 'red' ? 'your hammer' : 'blue hammer'}`, 2.2);
}

// ---- input ---------------------------------------------------------------

function canvasPos(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (evt.clientX - rect.left) * (VIEW.w / rect.width),
    y: (evt.clientY - rect.top) * (VIEW.h / rect.height),
  };
}

canvas.addEventListener('mousemove', evt => {
  const p = canvasPos(evt);
  const moved = Math.abs(p.x - ui.mouseX) + Math.abs(p.y - ui.mouseY);
  ui.mouseX = p.x; ui.mouseY = p.y;
  ui.lastMouseMove = performance.now();
  if (game.phase === 'aim' || game.phase === 'charging') {
    ui.aimX = Math.max(SHEET.hogX - 4,
      Math.min(SHEET.width - 2, ((p.x - VIEW.iceX) / VIEW.iceW) * SHEET.width));
    ui.aimY = Math.max(1.2,
      Math.min(SHEET.height - 1.2, ((p.y - VIEW.iceY) / VIEW.iceH) * SHEET.height));
  }
  if (game.phase === 'running' && lastThrown && lastThrown.team === 'red' && moved > 6) {
    ui.sweeping = true;               // wiggling the mouse = brushing
    swish();
  }
});

canvas.addEventListener('mousedown', evt => {
  unlockAudio();
  if (game.phase === 'aim') {
    game.phase = 'charging';
    ui.charging = true;
    ui.chargeStart = performance.now();
    game.phaseLabel = 'Setting weight… release to deliver!';
  } else if (game.phase === 'running') {
    ui.sweeping = true;
  }
  evt.preventDefault();
});

window.addEventListener('mouseup', () => {
  if (game.phase === 'charging') {
    ui.charging = false;
    deliver('red', ui.aimX, ui.aimY, speedForWeight(ui.weight), ui.spin);
  }
});

window.addEventListener('keydown', evt => {
  unlockAudio();
  if (evt.code === 'Space') {
    evt.preventDefault();
    if (game.phase === 'aim') {
      game.phase = 'charging';
      ui.charging = true;
      ui.chargeStart = performance.now();
    } else if (game.phase === 'running') {
      ui.sweeping = true; swish();
    }
  }
  if (evt.code === 'KeyQ') setSpin(-1);
  if (evt.code === 'KeyE') setSpin(1);
  if (evt.code === 'Digit1') setShot('draw');
  if (evt.code === 'Digit2') setShot('guard');
  if (evt.code === 'Digit3') setShot('takeout');
});

window.addEventListener('keyup', evt => {
  if (evt.code === 'Space' && game.phase === 'charging') {
    ui.charging = false;
    deliver('red', ui.aimX, ui.aimY, speedForWeight(ui.weight), ui.spin);
  }
});

// ---- buttons -------------------------------------------------------------

const $ = id => document.getElementById(id);
function setShot(type) {
  ui.shotType = type;
  for (const t of ['draw', 'guard', 'takeout']) {
    $('shot-' + t).classList.toggle('on', t === type);
  }
  if (game.phase === 'aim') applyShotPreset();
}
function setSpin(spin) {
  ui.spin = spin;
  $('spin-left').classList.toggle('on', spin < 0);
  $('spin-right').classList.toggle('on', spin > 0);
}
$('shot-draw').onclick = () => setShot('draw');
$('shot-guard').onclick = () => setShot('guard');
$('shot-takeout').onclick = () => setShot('takeout');
$('spin-left').onclick = () => setSpin(-1);
$('spin-right').onclick = () => setSpin(1);
$('new-match').onclick = () => { unlockAudio(); startMatch(); };
$('sound-btn').onclick = evt => {
  setSound(!soundOn());
  evt.target.textContent = 'Sound: ' + (soundOn() ? 'on' : 'off');
};
const sweepBtn = $('sweep-btn');
sweepBtn.addEventListener('mousedown', () => { ui.sweeping = true; swish(); });
sweepBtn.addEventListener('mouseup', () => { ui.sweeping = false; });
sweepBtn.addEventListener('mouseleave', () => { ui.sweeping = false; });

// ---- main loop -----------------------------------------------------------

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (ui.banner) {
    ui.banner.ttl -= dt;
    if (ui.banner.ttl <= 0) ui.banner = null;
  }

  if (game.phase === 'charging') {
    // Weight sweeps up and down like a delivery slide; release on your mark.
    const t = (now - ui.chargeStart) / 1000;
    ui.weight = 0.5 + 0.5 * Math.sin(t * 2.4 - Math.PI / 2) * -1;
    ui.weight = Math.max(0.08, Math.min(1, ui.weight));
    ui.weightLabel = weightLabelFor(ui.weight);
  }

  if (game.phase === 'aiWait') {
    aiTimer -= dt;
    if (aiTimer <= 0) {
      const plan = planShot(
        game.stones, 'blue', game.stonesLeft.blue,
        game.hammer === 'blue', game.end, game.score.blue - game.score.red);
      banner('Blue calls: ' + plan.call, 2.2);
      deliver('blue', plan.aimX, plan.aimY, plan.speed, plan.spin);
    }
  }

  if (game.phase === 'running') {
    // Sweeping stops shortly after the mouse stops wiggling.
    if (ui.sweeping && now - ui.lastMouseMove > 450 &&
        !sweepBtn.matches(':active')) {
      ui.sweeping = false;
    }
    const playerStoneRunning = lastThrown && lastThrown.team === 'red';
    const events = stepPhysics(game.stones, dt, ui.sweeping && playerStoneRunning);
    for (const e of events) if (e.type === 'hit') clack(e.power);
    const fastest = game.stones.filter(s => !s.out && s.moving)
      .sort((a, b) => speedOf(b) - speedOf(a))[0];
    ui.sweepStone = ui.sweeping ? fastest : null;
    if (ui.sweeping) swish();
    setRumble(fastest ? speedOf(fastest) : 0);
    if (!anyMoving(game.stones)) settleShot();
  }

  if (game.phase === 'endDone') {
    endTimer -= dt;
    if (endTimer <= 0) advanceEnd();
  }

  drawScene(ctx, game, ui);
  requestAnimationFrame(frame);
}

// A demo position so the very first frame already shows a real game at
// maximum tension: end 9, tied 6–6, the house crowded around the button,
// guards out front, red to play with the hammer.
function seedDemoPosition() {
  game.end = 9;
  game.score = { red: 6, blue: 6 };
  game.endScores = [
    { red: 2, blue: 0 }, { red: 0, blue: 1 }, { red: 1, blue: 0 },
    { red: 0, blue: 2 }, { red: 2, blue: 0 }, { red: 0, blue: 1 },
    { red: 1, blue: 0 }, { red: 0, blue: 2 },
  ];
  game.hammer = 'red';
  const placed = [
    ['blue', SHEET.buttonX - 0.7, SHEET.centreY - 0.5],
    ['red', SHEET.buttonX + 1.6, SHEET.centreY + 1.1],
    ['blue', SHEET.buttonX + 3.2, SHEET.centreY - 2.4],
    ['red', SHEET.buttonX - 2.6, SHEET.centreY + 2.2],
    ['blue', SHEET.buttonX + 0.4, SHEET.centreY - 3.6],
    ['red', SHEET.buttonX + 4.6, SHEET.centreY + 3.1],
    ['blue', SHEET.freeGuardX - 5.2, SHEET.centreY - 0.6],
    ['red', SHEET.freeGuardX - 2.4, SHEET.centreY + 1.5],
    ['blue', SHEET.buttonX - 4.4, SHEET.centreY - 3.4],
    ['red', SHEET.buttonX - 1.8, SHEET.centreY - 4.6],
  ];
  game.stones = placed.map(([team, x, y]) => {
    const s = makeStone(team, x, y);
    s.trail = Array.from({ length: 15 }, (_, i) => ({
      x: x - (15 - i) * 0.62, y: y + Math.sin(i / 4) * 0.18,
    }));
    return s;
  });
  game.stonesLeft = { red: 3, blue: 3 };
  game.thrownThisEnd = 10;
  game.turn = 'red';
  game.phase = 'aim';
  ui.aiming = true;
  applyShotPreset();
  game.phaseLabel = 'Your stone — blue lying shot';
  banner('END 9 · TIED 6–6 · YOUR HAMMER 🧣', 3.6);
}

seedDemoPosition();
requestAnimationFrame(frame);

// Hooks for automated screenshots / play-testing.
window.__curling = { game, ui, deliver, startMatch, seedDemoPosition, SHEET };
