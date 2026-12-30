// physics.js — stone motion on pebbled ice: friction, curl, sweeping, collisions.
//
// The sheet is modelled in "sheet units": the playing surface is 100 x 24,
// the house centre (the button) sits at x = 84, stones are delivered from
// the hack at x = 8. One unit is roughly 0.45 m of real ice, so a draw that
// stops on the button travels about 34 m, like the real thing.

export const SHEET = {
  width: 100,          // hack end to back boards
  height: 24,          // side to side
  hackX: 8,            // delivery point
  buttonX: 84,         // centre of the house
  centreY: 12,
  houseR: 5.6,         // outer ring (12-foot) radius
  stoneR: 0.86,
  hogX: 30,            // far hog line: a stone must fully cross it
  backX: 92.5,         // back line behind the house
  freeGuardX: 78.4,    // front edge of the free-guard zone (house front)
};

const FRICTION = 2.05;        // units / s^2, plain sliding deceleration
const SWEEP_FRICTION = 1.28;  // brushed ice is faster: stone runs ~35% farther
const CURL = 0.16;            // lateral acceleration from rotation at full grip
const RESTITUTION = 0.94;     // granite on granite is lively
const STOP_SPEED = 0.045;

let nextId = 1;

export function makeStone(team, x, y) {
  return {
    id: nextId++, team, x, y, vx: 0, vy: 0,
    spin: 0,            // -1 in-turn, +1 out-turn, magnitude decays slowly
    angle: Math.random() * Math.PI * 2,
    moving: false, out: false, swept: 0,
    trail: [],          // recent positions, for the brush/ice trail render
  };
}

export function speedOf(s) { return Math.hypot(s.vx, s.vy); }

// Advance every stone by dt seconds. `sweeping` is true while the player
// brushes in front of the running stone. Returns collision events for sound.
export function stepPhysics(stones, dt, sweeping) {
  const events = [];
  const sub = 4;
  const h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (s.out || !s.moving) continue;
      const sp = speedOf(s);
      if (sp < STOP_SPEED) { s.moving = false; s.vx = s.vy = 0; continue; }

      const ux = s.vx / sp, uy = s.vy / sp;
      // Sweeping only helps the stone being brushed (the fastest runner).
      const brushed = sweeping && s === fastestStone(stones);
      const mu = brushed ? SWEEP_FRICTION : FRICTION;
      if (brushed) s.swept += h;

      // Curl: rotation grips more as the stone slows, so the bend comes late.
      // Brushing melts the pebble and straightens the line.
      const grip = Math.min(1.6, 3.2 / (sp + 1.4));
      const curl = CURL * s.spin * grip * (brushed ? 0.35 : 1);
      s.vx += (-ux * mu - uy * curl) * h;
      s.vy += (-uy * mu + ux * curl) * h;
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * (0.6 + sp * 0.12);
      s.spin *= (1 - 0.012 * h);

      if (s.x < -2 || s.x > SHEET.width + 2 || s.y < -2 || s.y > SHEET.height + 2) {
        s.out = true; s.moving = false;
      }
    }
    collide(stones, events);
  }
  for (const s of stones) {
    if (s.moving && !s.out) {
      s.trail.push({ x: s.x, y: s.y });
      if (s.trail.length > 90) s.trail.shift();
    }
  }
  return events;
}

function fastestStone(stones) {
  let best = null, bestSp = 0;
  for (const s of stones) {
    if (s.out || !s.moving) continue;
    const sp = speedOf(s);
    if (sp > bestSp) { bestSp = sp; best = s; }
  }
  return best;
}

// Elastic circle collisions with positional separation. Momentum transfer is
// what makes take-outs and raises possible: a head-on hit stops the shooter
// dead and sends the target away at nearly full speed.
function collide(stones, events) {
  const live = stones.filter(s => !s.out);
  for (let i = 0; i < live.length; i++) {
    for (let j = i + 1; j < live.length; j++) {
      const a = live[i], b = live[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const min = SHEET.stoneR * 2;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min || d2 === 0) continue;
      const d = Math.sqrt(d2);
      const nx = dx / d, ny = dy / d;
      const overlap = (min - d) / 2;
      a.x -= nx * overlap; a.y -= ny * overlap;
      b.x += nx * overlap; b.y += ny * overlap;

      const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
      const vn = rvx * nx + rvy * ny;
      if (vn >= 0) continue;               // already separating
      const impulse = -(1 + RESTITUTION) * vn / 2;
      a.vx -= impulse * nx; a.vy -= impulse * ny;
      b.vx += impulse * nx; b.vy += impulse * ny;
      a.moving = b.moving = true;
      // A glancing hit also kicks a little spin into both stones.
      const tangent = rvx * -ny + rvy * nx;
      a.spin += tangent * 0.02; b.spin -= tangent * 0.02;
      events.push({ type: 'hit', power: Math.abs(vn), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    }
  }
}

export function anyMoving(stones) {
  return stones.some(s => s.moving && !s.out);
}

// Stones that never crossed the hog line, or finished past the back line,
// are removed from play (real rules). Guards in front of the house stay.
export function applyLineRules(stones, justThrown) {
  const removed = [];
  for (const s of stones) {
    if (s.out) continue;
    const crossedHog = s.x - SHEET.stoneR > SHEET.hogX;
    const pastBack = s.x - SHEET.stoneR > SHEET.backX;
    const offSide = s.y < 0.2 || s.y > SHEET.height - 0.2;
    if (pastBack || offSide || (s === justThrown && !crossedHog)) {
      s.out = true; s.moving = false; removed.push(s);
    }
  }
  return removed;
}

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.buttonX, s.y - SHEET.centreY);
}

// Scoring: only the team with the closest stone scores, one point per stone
// closer than the opponent's best, and only stones touching the house count.
export function scoreEnd(stones) {
  const inHouse = stones
    .filter(s => !s.out && distToButton(s) <= SHEET.houseR + SHEET.stoneR)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!inHouse.length) return { team: null, points: 0, counting: [] };
  const winner = inHouse[0].team;
  const counting = [];
  for (const s of inHouse) {
    if (s.team !== winner) break;
    counting.push(s);
  }
  return { team: winner, points: counting.length, counting };
}

// Free-guard rule: before the sixth stone of the end, an opponent guard in
// the free-guard zone may not be removed; if it is, the thrown stone is
// removed and the guard is replaced. We approximate "replaced" by restoring
// the guard to its pre-shot spot.
export function freeGuardViolation(before, after, thrown, stonesThrownThisEnd) {
  if (stonesThrownThisEnd > 5) return null;
  for (const snap of before) {
    if (snap.team === thrown.team || snap.out) continue;
    const inZone = snap.x > SHEET.hogX && snap.x < SHEET.freeGuardX &&
                   Math.abs(snap.y - SHEET.centreY) < SHEET.houseR;
    if (!inZone) continue;
    const now = after.find(s => s.id === snap.id);
    if (now && now.out) return { guard: now, restore: snap };
  }
  return null;
}
