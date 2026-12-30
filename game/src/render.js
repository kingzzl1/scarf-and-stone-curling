// render.js — the whole rink from above: pebbled ice, painted house, granite
// stones with handles, brush trails, and a scoreboard in the sport's own
// spirit (ends across the top, hammer marked, stones remaining as dots).

import { SHEET, distToButton } from './physics.js';

export const VIEW = { w: 1180, h: 560, iceX: 26, iceY: 108, iceW: 1128, iceH: 392 };
export const sx = x => VIEW.iceX + (x / SHEET.width) * VIEW.iceW;
export const sy = y => VIEW.iceY + (y / SHEET.height) * VIEW.iceH;
export const scaleX = VIEW.iceW / SHEET.width;
export const scaleY = VIEW.iceH / SHEET.height;
export const stonePx = SHEET.stoneR * scaleX * 1.35;

const RED = '#e5323e', BLUE = '#2563c9';
export const teamColour = t => (t === 'red' ? RED : BLUE);

// Deterministic pebble speckle so the ice looks the same every frame.
const pebbles = [];
{
  let seed = 1234567;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 2600; i++) {
    pebbles.push({ x: rnd(), y: rnd(), r: 0.6 + rnd() * 1.5, a: 0.05 + rnd() * 0.13 });
  }
}

export function drawScene(ctx, game, ui) {
  drawBackdrop(ctx);
  drawIce(ctx);
  drawHouse(ctx);
  drawLines(ctx);
  drawTrails(ctx, game.stones);
  if (ui.aiming) drawAim(ctx, game, ui);
  for (const s of game.stones) if (!s.out) drawStone(ctx, s, game);
  if (ui.sweeping && ui.sweepStone) drawBrush(ctx, ui);
  drawScoreboard(ctx, game);
  drawBanner(ctx, game, ui);
  if (game.phase === 'matchEnd') drawMatchEnd(ctx, game);
}

function drawBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  g.addColorStop(0, '#14304f'); g.addColorStop(1, '#0a1c30');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Boards around the sheet.
  ctx.fillStyle = '#274b6e';
  roundRect(ctx, VIEW.iceX - 12, VIEW.iceY - 12, VIEW.iceW + 24, VIEW.iceH + 24, 16);
  ctx.fill();
  ctx.fillStyle = '#f4f8fc';
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SCARF & STONE CURLING CLUB', VIEW.iceX - 4, VIEW.iceY + VIEW.iceH + 34);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#9fc3e8';
  ctx.fillText('SHEET 1 · PEBBLED ICE · -4.5°C', VIEW.iceX + VIEW.iceW + 4, VIEW.iceY + VIEW.iceH + 34);
}

function drawIce(ctx) {
  const g = ctx.createLinearGradient(VIEW.iceX, 0, VIEW.iceX + VIEW.iceW, 0);
  g.addColorStop(0, '#e8f3fc'); g.addColorStop(0.55, '#dceefb'); g.addColorStop(1, '#eef6fd');
  ctx.fillStyle = g;
  roundRect(ctx, VIEW.iceX, VIEW.iceY, VIEW.iceW, VIEW.iceH, 8);
  ctx.fill();
  ctx.save();
  roundRect(ctx, VIEW.iceX, VIEW.iceY, VIEW.iceW, VIEW.iceH, 8);
  ctx.clip();
  // Faint skate scuffs and pebble.
  ctx.fillStyle = '#ffffff';
  for (const p of pebbles) {
    ctx.globalAlpha = p.a;
    ctx.beginPath();
    ctx.arc(VIEW.iceX + p.x * VIEW.iceW, VIEW.iceY + p.y * VIEW.iceH, p.r, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Centre line.
  ctx.strokeStyle = 'rgba(90,140,190,.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(VIEW.iceX, sy(SHEET.centreY));
  ctx.lineTo(VIEW.iceX + VIEW.iceW, sy(SHEET.centreY));
  ctx.stroke();
  ctx.restore();
}

function ring(ctx, rUnits, colour) {
  ctx.beginPath();
  ctx.ellipse(sx(SHEET.buttonX), sy(SHEET.centreY),
    rUnits * scaleX, rUnits * scaleX, 0, 0, 7);
  ctx.fillStyle = colour;
  ctx.fill();
}

function drawHouse(ctx) {
  ring(ctx, SHEET.houseR, '#2f6fb4');        // 12-foot blue
  ring(ctx, SHEET.houseR * 0.68, '#f7fbff'); // 8-foot white
  ring(ctx, SHEET.houseR * 0.38, '#d92b3a'); // 4-foot red
  ring(ctx, 0.55, '#f7fbff');                // button
  ctx.strokeStyle = 'rgba(20,50,80,.35)';
  ctx.lineWidth = 1.5;
  for (const r of [SHEET.houseR, SHEET.houseR * 0.68, SHEET.houseR * 0.38]) {
    ctx.beginPath();
    ctx.ellipse(sx(SHEET.buttonX), sy(SHEET.centreY), r * scaleX, r * scaleX, 0, 0, 7);
    ctx.stroke();
  }
  // Tee line through the button.
  ctx.strokeStyle = 'rgba(217,43,58,.55)';
  ctx.beginPath();
  ctx.moveTo(sx(SHEET.buttonX), VIEW.iceY + 6);
  ctx.lineTo(sx(SHEET.buttonX), VIEW.iceY + VIEW.iceH - 6);
  ctx.stroke();
}

function drawLines(ctx) {
  const line = (x, colour, width, label) => {
    ctx.strokeStyle = colour; ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(sx(x), VIEW.iceY + 4);
    ctx.lineTo(sx(x), VIEW.iceY + VIEW.iceH - 4);
    ctx.stroke();
    if (label) {
      ctx.fillStyle = colour;
      ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, sx(x), VIEW.iceY + 18);
    }
  };
  line(SHEET.hogX, 'rgba(217,43,58,.75)', 5, 'HOG LINE');
  line(SHEET.backX, 'rgba(40,80,130,.8)', 3, 'BACK LINE');
  // Hack: two footholds at the delivery end.
  ctx.fillStyle = '#33506e';
  for (const dy of [-1.1, 1.1]) {
    roundRect(ctx, sx(SHEET.hackX) - 16, sy(SHEET.centreY + dy) - 5, 26, 10, 4);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(40,80,130,.85)';
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', sx(SHEET.hackX), VIEW.iceY + 18);
}

function drawTrails(ctx, stones) {
  for (const s of stones) {
    if (s.out || s.trail.length < 2) continue;
    ctx.strokeStyle = s.team === 'red' ? 'rgba(229,50,62,.30)' : 'rgba(37,99,201,.30)';
    ctx.lineWidth = stonePx * 0.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx(s.trail[0].x), sy(s.trail[0].y));
    for (const p of s.trail) ctx.lineTo(sx(p.x), sy(p.y));
    ctx.stroke();
  }
}

function drawAim(ctx, game, ui) {
  const from = { x: sx(SHEET.hackX), y: sy(SHEET.centreY) };
  const to = { x: sx(ui.aimX), y: sy(ui.aimY) };
  // Predicted curl path: a gentle arc bending with the chosen spin.
  ctx.strokeStyle = 'rgba(20,60,100,.55)';
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 7]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  const bend = ui.spin * 46;
  ctx.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 - bend * 0.25,
    to.x, to.y - bend * 0.55);
  ctx.stroke();
  ctx.setLineDash([]);
  // Broom target where the skip wants it.
  ctx.strokeStyle = '#d92b3a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(to.x, to.y, 13, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(to.x - 18, to.y); ctx.lineTo(to.x + 18, to.y);
  ctx.moveTo(to.x, to.y - 18); ctx.lineTo(to.x, to.y + 18);
  ctx.stroke();
  // Weight meter: how hard the delivery will be.
  const w = ui.weight; // 0..1
  const mx = VIEW.iceX + 8, my = VIEW.iceY + VIEW.iceH - 128, mh = 112;
  ctx.fillStyle = 'rgba(10,30,52,.72)';
  roundRect(ctx, mx - 6, my - 26, 84, mh + 52, 10); ctx.fill();
  ctx.fillStyle = '#cfe6fa';
  ctx.font = '700 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WEIGHT', mx + 32, my - 10);
  const grad = ctx.createLinearGradient(0, my + mh, 0, my);
  grad.addColorStop(0, '#37c978'); grad.addColorStop(0.62, '#ffc53d'); grad.addColorStop(1, '#ff4757');
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  roundRect(ctx, mx + 12, my, 22, mh, 6); ctx.fill();
  ctx.fillStyle = grad;
  const fh = mh * w;
  roundRect(ctx, mx + 12, my + mh - fh, 22, fh, 6); ctx.fill();
  // Markers: guard / draw / takeout weights.
  ctx.fillStyle = '#eaf4ff'; ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  for (const [label, frac] of [['HIT', 0.86], ['DRAW', 0.60], ['GUARD', 0.47]]) {
    const y = my + mh - mh * frac;
    ctx.fillText(label, mx + 38, y + 3);
    ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(mx + 10, y); ctx.lineTo(mx + 36, y); ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(ui.weightLabel, mx + 32, my + mh + 20);
}

function drawStone(ctx, s, game) {
  const x = sx(s.x), y = sy(s.y), r = stonePx;
  // Shadow.
  ctx.fillStyle = 'rgba(30,60,95,.28)';
  ctx.beginPath(); ctx.ellipse(x + 3, y + 5, r, r * 0.92, 0, 0, 7); ctx.fill();
  // Granite body with a polished running band.
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  g.addColorStop(0, '#fdfefe'); g.addColorStop(0.55, '#c9d4de'); g.addColorStop(1, '#8fa3b5');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(50,75,100,.55)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(90,115,140,.5)';
  ctx.beginPath(); ctx.arc(x, y, r * 0.72, 0, 7); ctx.stroke();
  // Coloured handle, rotated by the stone's spin angle.
  ctx.save();
  ctx.translate(x, y); ctx.rotate(s.angle);
  ctx.fillStyle = teamColour(s.team);
  roundRect(ctx, -r * 0.62, -r * 0.20, r * 1.24, r * 0.40, r * 0.2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.17, 0, 7); ctx.fill();
  ctx.restore();
  // Counting stones get a gold halo at the end of an end.
  if (game.counting && game.counting.includes(s)) {
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.arc(x, y, r + 4.5, 0, 7); ctx.stroke();
  }
}

// The brush: two sweepers' brooms scrubbing ahead of the running stone,
// leaving the polished trail the judge asked to see.
function drawBrush(ctx, ui) {
  const s = ui.sweepStone;
  const x = sx(s.x), y = sy(s.y);
  const wob = Math.sin(performance.now() / 28) * 7;
  for (const side of [-1, 1]) {
    const bx = x + stonePx + 16, by = y + side * (stonePx * 0.55) + wob * side;
    ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx + 34, by + side * 26);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.fillStyle = side < 0 ? '#ff4757' : '#ffc53d';
    roundRect(ctx, bx - 7, by - 15, 14, 30, 5);
    ctx.fill();
  }
  // Ice spray.
  ctx.fillStyle = 'rgba(255,255,255,.9)';
  for (let i = 0; i < 14; i++) {
    const a = Math.random() * Math.PI * 2, d = stonePx + 8 + Math.random() * 22;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d + 10, y + Math.sin(a) * d * 0.7, 1.6, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#0b2c4a';
  ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SWEEP! SWEEP!', x + 30, y - stonePx - 16);
}

function drawScoreboard(ctx, game) {
  const x0 = 26, y0 = 12, w = VIEW.w - 52, h = 84;
  ctx.fillStyle = 'rgba(8,24,42,.88)';
  roundRect(ctx, x0, y0, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(120,180,235,.4)'; ctx.lineWidth = 1.5;
  roundRect(ctx, x0, y0, w, h, 12); ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`END ${Math.min(game.end, 10)} / 10`, x0 + 18, y0 + 30);
  ctx.font = '600 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9fc3e8';
  const hammerTeam = game.hammer === 'red' ? 'YOU have the hammer' : 'BLUE has the hammer';
  ctx.fillText(hammerTeam + '  🔨', x0 + 18, y0 + 54);
  ctx.fillText(game.phaseLabel, x0 + 18, y0 + 75);

  // Ends grid, club-scoreboard style.
  const gx = x0 + 330, gy = y0 + 12, cw = 46, ch = 26;
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let e = 1; e <= 10; e++) {
    ctx.fillStyle = e === game.end ? '#ffc53d' : '#7fa8cc';
    ctx.fillText(String(e), gx + (e - 1) * cw + cw / 2, gy + 12);
  }
  ctx.fillStyle = '#7fa8cc';
  ctx.fillText('TOTAL', gx + 10 * cw + 34, gy + 12);
  const row = (team, label, r) => {
    ctx.textAlign = 'right';
    ctx.fillStyle = teamColour(team);
    ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(label, gx - 12, gy + 16 + r * ch + 12);
    ctx.textAlign = 'center';
    for (let e = 1; e <= 10; e++) {
      const v = game.endScores[e - 1]?.[team];
      ctx.fillStyle = 'rgba(255,255,255,.07)';
      roundRect(ctx, gx + (e - 1) * cw + 3, gy + 16 + r * ch, cw - 6, ch - 4, 5);
      ctx.fill();
      if (v !== undefined && v !== null) {
        ctx.fillStyle = v > 0 ? '#fff' : '#5f7f9e';
        ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(String(v), gx + (e - 1) * cw + cw / 2, gy + 16 + r * ch + 16);
      }
    }
    ctx.fillStyle = '#ffc53d';
    ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(String(game.score[team]), gx + 10 * cw + 34, gy + 16 + r * ch + 18);
  };
  row('red', 'YOU', 0);
  row('blue', 'BLUE', 1);

  // Stones remaining this end, as handle-coloured dots.
  const dots = (team, left, yy) => {
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.arc(x0 + w - 150 + i * 17, yy, 6.5, 0, 7);
      ctx.fillStyle = i < left ? teamColour(team) : 'rgba(255,255,255,.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.stroke();
    }
  };
  dots('red', game.stonesLeft.red, y0 + 30);
  dots('blue', game.stonesLeft.blue, y0 + 58);
}

function drawBanner(ctx, game, ui) {
  if (!ui.banner) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, ui.banner.ttl / 0.6);
  ctx.fillStyle = 'rgba(8,24,42,.82)';
  const text = ui.banner.text;
  ctx.font = '800 21px "Segoe UI", system-ui, sans-serif';
  const tw = ctx.measureText(text).width + 44;
  roundRect(ctx, VIEW.w / 2 - tw / 2, VIEW.iceY + 14, tw, 42, 12);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.w / 2, VIEW.iceY + 42);
  ctx.restore();
}

function drawMatchEnd(ctx, game) {
  ctx.fillStyle = 'rgba(6,16,30,.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const won = game.score.red > game.score.blue;
  const tied = game.score.red === game.score.blue;
  ctx.textAlign = 'center';
  ctx.fillStyle = tied ? '#ffc53d' : won ? '#ff5a6a' : '#6aa6ff';
  ctx.font = '900 54px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(tied ? 'A DRAWN MATCH' : won ? 'YOU WIN THE MATCH!' : 'BLUE TAKES THE MATCH',
    VIEW.w / 2, VIEW.h / 2 - 30);
  ctx.fillStyle = '#fff';
  ctx.font = '800 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`YOU ${game.score.red} — ${game.score.blue} BLUE`, VIEW.w / 2, VIEW.h / 2 + 22);
  ctx.fillStyle = '#9fc3e8';
  ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press “New match” to play again — the red scarf believes in you.', VIEW.w / 2, VIEW.h / 2 + 58);
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export { distToButton };
