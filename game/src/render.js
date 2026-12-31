// render.js — championship night at the rink: arena spotlights over a
// glowing sheet, saturated house rings, glossy granite stones with
// specular highlights, brush spray, and a gold-trimmed club scoreboard
// (ends across the top, hammer marked, stones remaining as dots).

import { SHEET, distToButton } from './physics.js';

export const VIEW = { w: 1180, h: 560, iceX: 26, iceY: 108, iceW: 1128, iceH: 392 };
export const sx = x => VIEW.iceX + (x / SHEET.width) * VIEW.iceW;
export const sy = y => VIEW.iceY + (y / SHEET.height) * VIEW.iceH;
export const scaleX = VIEW.iceW / SHEET.width;
export const scaleY = VIEW.iceH / SHEET.height;
export const stonePx = SHEET.stoneR * scaleX * 1.5;

const RED = '#ff2233', BLUE = '#1f6bff';
export const teamColour = t => (t === 'red' ? RED : BLUE);

// Deterministic speckle: ice pebble + arena crowd, same every frame.
const pebbles = [], crowd = [], scratches = [];
{
  let seed = 987654321;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let i = 0; i < 3200; i++)
    pebbles.push({ x: rnd(), y: rnd(), r: 0.6 + rnd() * 1.7, a: 0.05 + rnd() * 0.16 });
  for (let i = 0; i < 900; i++)
    crowd.push({ x: rnd(), y: rnd(), r: 1 + rnd() * 2.2,
      c: ['#ffd166', '#ef476f', '#8ecae6', '#f1fa8c', '#cdb4db', '#ffffff'][i % 6],
      a: 0.15 + rnd() * 0.45 });
  for (let i = 0; i < 70; i++)
    scratches.push({ x: rnd(), y: rnd(), len: 20 + rnd() * 90, ang: (rnd() - 0.5) * 0.5, a: 0.04 + rnd() * 0.1 });
}

export function drawScene(ctx, game, ui) {
  drawBackdrop(ctx);
  drawIce(ctx);
  drawHouse(ctx);
  drawLines(ctx);
  drawTrails(ctx, game.stones);
  if (ui.aiming) drawAim(ctx, game, ui);
  // Far stones first so overlaps read naturally.
  const sorted = [...game.stones].filter(s => !s.out).sort((a, b) => a.y - b.y);
  for (const s of sorted) drawStone(ctx, s, game);
  if (ui.sweeping && ui.sweepStone) drawBrush(ctx, ui);
  drawVignette(ctx);
  drawScoreboard(ctx, game);
  drawBanner(ctx, game, ui);
  if (game.phase === 'matchEnd') drawMatchEnd(ctx, game);
}

function drawBackdrop(ctx) {
  const g = ctx.createRadialGradient(VIEW.w / 2, -120, 80, VIEW.w / 2, VIEW.h / 2, 900);
  g.addColorStop(0, '#274b7a'); g.addColorStop(0.45, '#122c4e'); g.addColorStop(1, '#050d1a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Crowd in the dark stands, top and bottom edges.
  for (const c of crowd) {
    ctx.globalAlpha = c.a;
    ctx.fillStyle = c.c;
    const y = c.y < 0.5 ? c.y * 8 : VIEW.h - 4 - (c.y - 0.5) * 30;
    ctx.beginPath(); ctx.arc(c.x * VIEW.w, y, c.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Spotlight cones raking down onto the sheet.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const [fx, tx] of [[180, 420], [590, 590], [1000, 880]]) {
    const cone = ctx.createLinearGradient(fx, 0, tx, VIEW.iceY + VIEW.iceH);
    cone.addColorStop(0, 'rgba(255,236,190,.20)');
    cone.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(fx - 26, 0); ctx.lineTo(fx + 26, 0);
    ctx.lineTo(tx + 210, VIEW.iceY + VIEW.iceH);
    ctx.lineTo(tx - 210, VIEW.iceY + VIEW.iceH);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // Boards with rink advertising.
  const board = ctx.createLinearGradient(0, VIEW.iceY - 14, 0, VIEW.iceY + VIEW.iceH + 14);
  board.addColorStop(0, '#2d5a8c'); board.addColorStop(1, '#16324f');
  ctx.fillStyle = board;
  roundRect(ctx, VIEW.iceX - 13, VIEW.iceY - 13, VIEW.iceW + 26, VIEW.iceH + 26, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.55)'; ctx.lineWidth = 2;
  roundRect(ctx, VIEW.iceX - 13, VIEW.iceY - 13, VIEW.iceW + 26, VIEW.iceH + 26, 18);
  ctx.stroke();
  ctx.font = '900 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('🧣 SCARF & STONE CURLING CLUB', VIEW.iceX - 4, VIEW.iceY + VIEW.iceH + 36);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('CHAMPIONSHIP NIGHT · SHEET 1 · -4.5°C', VIEW.iceX + VIEW.iceW + 4, VIEW.iceY + VIEW.iceH + 36);
}

function drawIce(ctx) {
  const g = ctx.createLinearGradient(VIEW.iceX, VIEW.iceY, VIEW.iceX + VIEW.iceW, VIEW.iceY + VIEW.iceH);
  g.addColorStop(0, '#f2f9ff'); g.addColorStop(0.4, '#cfe8fb');
  g.addColorStop(0.72, '#e6f4fe'); g.addColorStop(1, '#bcdcf6');
  ctx.fillStyle = g;
  roundRect(ctx, VIEW.iceX, VIEW.iceY, VIEW.iceW, VIEW.iceH, 9);
  ctx.fill();
  ctx.save();
  roundRect(ctx, VIEW.iceX, VIEW.iceY, VIEW.iceW, VIEW.iceH, 9);
  ctx.clip();
  // Diagonal sheen bands — polished ice under the lights.
  ctx.save();
  ctx.translate(VIEW.w / 2, VIEW.h / 2); ctx.rotate(-0.32);
  for (const [off, wdt, a] of [[-520, 150, 0.16], [-180, 70, 0.22], [240, 190, 0.13], [560, 60, 0.2]]) {
    const band = ctx.createLinearGradient(off, 0, off + wdt, 0);
    band.addColorStop(0, 'rgba(255,255,255,0)');
    band.addColorStop(0.5, `rgba(255,255,255,${a})`);
    band.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = band;
    ctx.fillRect(off, -700, wdt, 1400);
  }
  ctx.restore();
  // Pebble + skate scratches.
  ctx.fillStyle = '#ffffff';
  for (const p of pebbles) {
    ctx.globalAlpha = p.a;
    ctx.beginPath();
    ctx.arc(VIEW.iceX + p.x * VIEW.iceW, VIEW.iceY + p.y * VIEW.iceH, p.r, 0, 7);
    ctx.fill();
  }
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1;
  for (const s of scratches) {
    ctx.globalAlpha = s.a;
    const x = VIEW.iceX + s.x * VIEW.iceW, y = VIEW.iceY + s.y * VIEW.iceH;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(s.ang) * s.len, y + Math.sin(s.ang) * s.len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // Centre line.
  ctx.strokeStyle = 'rgba(31,107,255,.5)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(VIEW.iceX, sy(SHEET.centreY));
  ctx.lineTo(VIEW.iceX + VIEW.iceW, sy(SHEET.centreY));
  ctx.stroke();
  ctx.restore();
}

function ring(ctx, rUnits, colour, glow) {
  ctx.save();
  if (glow) { ctx.shadowColor = colour; ctx.shadowBlur = 26; }
  ctx.beginPath();
  ctx.ellipse(sx(SHEET.buttonX), sy(SHEET.centreY), rUnits * scaleX, rUnits * scaleX, 0, 0, 7);
  ctx.fillStyle = colour;
  ctx.fill();
  ctx.restore();
}

function drawHouse(ctx) {
  ring(ctx, SHEET.houseR, '#1f6bff', true);          // 12-foot, electric blue
  ring(ctx, SHEET.houseR * 0.68, '#ffffff', false);  // 8-foot white
  ring(ctx, SHEET.houseR * 0.38, '#ff2233', true);   // 4-foot, signal red
  ring(ctx, 0.55, '#ffffff', true);                  // button
  ctx.strokeStyle = 'rgba(10,35,65,.45)';
  ctx.lineWidth = 2;
  for (const r of [SHEET.houseR, SHEET.houseR * 0.68, SHEET.houseR * 0.38]) {
    ctx.beginPath();
    ctx.ellipse(sx(SHEET.buttonX), sy(SHEET.centreY), r * scaleX, r * scaleX, 0, 0, 7);
    ctx.stroke();
  }
  // Gold pin at the very centre — the button everyone fights for.
  ctx.save();
  ctx.shadowColor = '#ffd166'; ctx.shadowBlur = 14;
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(sx(SHEET.buttonX), sy(SHEET.centreY), 5, 0, 7); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,34,51,.6)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx(SHEET.buttonX), VIEW.iceY + 6);
  ctx.lineTo(sx(SHEET.buttonX), VIEW.iceY + VIEW.iceH - 6);
  ctx.stroke();
}

function drawLines(ctx) {
  const line = (x, colour, width, label) => {
    ctx.save();
    ctx.shadowColor = colour; ctx.shadowBlur = 8;
    ctx.strokeStyle = colour; ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(sx(x), VIEW.iceY + 4);
    ctx.lineTo(sx(x), VIEW.iceY + VIEW.iceH - 4);
    ctx.stroke();
    ctx.restore();
    if (label) {
      ctx.fillStyle = colour;
      ctx.font = '900 11px "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, sx(x), VIEW.iceY + 18);
    }
  };
  line(SHEET.hogX, 'rgba(255,34,51,.9)', 6, 'HOG LINE');
  line(SHEET.backX, 'rgba(20,70,140,.9)', 3.5, 'BACK LINE');
  ctx.fillStyle = '#1d3a5f';
  for (const dy of [-1.1, 1.1]) {
    roundRect(ctx, sx(SHEET.hackX) - 17, sy(SHEET.centreY + dy) - 5.5, 28, 11, 4);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(20,70,140,.95)';
  ctx.font = '900 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HACK', sx(SHEET.hackX), VIEW.iceY + 18);
}

function drawTrails(ctx, stones) {
  for (const s of stones) {
    if (s.out || s.trail.length < 2) continue;
    // Polished lane the stone carved, glowing in team colour.
    for (const [wdt, alpha] of [[0.72, 0.10], [0.42, 0.26]]) {
      ctx.strokeStyle = s.team === 'red'
        ? `rgba(255,34,51,${alpha})` : `rgba(31,107,255,${alpha})`;
      ctx.lineWidth = stonePx * wdt;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(sx(s.trail[0].x), sy(s.trail[0].y));
      for (const p of s.trail) ctx.lineTo(sx(p.x), sy(p.y));
      ctx.stroke();
    }
  }
}

function drawAim(ctx, game, ui) {
  const from = { x: sx(SHEET.hackX), y: sy(SHEET.centreY) };
  const to = { x: sx(ui.aimX), y: sy(ui.aimY) };
  const bend = ui.spin * 46;
  // Glowing predicted curl path.
  ctx.save();
  ctx.shadowColor = '#ffb703'; ctx.shadowBlur = 10;
  ctx.strokeStyle = 'rgba(255,160,0,.95)';
  ctx.lineWidth = 4;
  ctx.setLineDash([11, 8]);
  ctx.lineDashOffset = -(performance.now() / 24) % 19;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 - bend * 0.25,
    to.x, to.y - bend * 0.55);
  ctx.stroke();
  ctx.restore();
  ctx.setLineDash([]);
  // Pulsing broom target.
  const pulse = 13 + Math.sin(performance.now() / 160) * 2.5;
  ctx.save();
  ctx.shadowColor = '#ff2233'; ctx.shadowBlur = 12;
  ctx.strokeStyle = '#ff2233'; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(to.x, to.y, pulse, 0, 7); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(to.x - 20, to.y); ctx.lineTo(to.x + 20, to.y);
  ctx.moveTo(to.x, to.y - 20); ctx.lineTo(to.x, to.y + 20);
  ctx.stroke();
  ctx.restore();
  // Weight meter.
  const w = ui.weight;
  const mx = VIEW.iceX + 8, my = VIEW.iceY + VIEW.iceH - 132, mh = 116;
  ctx.fillStyle = 'rgba(6,20,38,.85)';
  roundRect(ctx, mx - 6, my - 28, 88, mh + 56, 11); ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.6)'; ctx.lineWidth = 1.5;
  roundRect(ctx, mx - 6, my - 28, 88, mh + 56, 11); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WEIGHT', mx + 33, my - 11);
  const grad = ctx.createLinearGradient(0, my + mh, 0, my);
  grad.addColorStop(0, '#2ee66b'); grad.addColorStop(0.62, '#ffc53d'); grad.addColorStop(1, '#ff2233');
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  roundRect(ctx, mx + 12, my, 23, mh, 6); ctx.fill();
  ctx.save();
  ctx.shadowColor = '#ffc53d'; ctx.shadowBlur = 9;
  ctx.fillStyle = grad;
  const fh = Math.max(4, mh * w);
  roundRect(ctx, mx + 12, my + mh - fh, 23, fh, 6); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#eaf4ff'; ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  for (const [label, frac] of [['PEEL', 0.95], ['HIT', 0.86], ['DRAW', 0.60], ['GUARD', 0.47]]) {
    const y = my + mh - mh * frac;
    ctx.fillText(label, mx + 40, y + 3);
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(mx + 10, y); ctx.lineTo(mx + 37, y); ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(ui.weightLabel, mx + 33, my + mh + 21);
}

function drawStone(ctx, s, game) {
  const x = sx(s.x), y = sy(s.y), r = stonePx;
  const speed = Math.hypot(s.vx || 0, s.vy || 0);
  // Motion streaks for a running stone.
  if (speed > 3) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    const ux = (s.vx || 0) / speed, uy = (s.vy || 0) / speed;
    for (const off of [-0.55, 0, 0.55]) {
      const px = x - ux * r * 1.15 - uy * r * off;
      const py = y - uy * r * 1.15 + ux * r * off;
      ctx.beginPath(); ctx.moveTo(px, py);
      ctx.lineTo(px - ux * Math.min(46, speed * 2.6), py - uy * Math.min(46, speed * 2.6));
      ctx.stroke();
    }
    ctx.restore();
  }
  // Soft shadow + team-colour underglow.
  ctx.save();
  ctx.shadowColor = teamColour(s.team); ctx.shadowBlur = 16;
  ctx.fillStyle = 'rgba(20,50,85,.35)';
  ctx.beginPath(); ctx.ellipse(x + 3, y + 6, r, r * 0.92, 0, 0, 7); ctx.fill();
  ctx.restore();
  // Glossy granite body.
  const g = ctx.createRadialGradient(x - r * 0.38, y - r * 0.45, r * 0.1, x, y, r * 1.05);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#e8eef4');
  g.addColorStop(0.72, '#aebfcc'); g.addColorStop(1, '#71879c');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(35,60,90,.7)'; ctx.lineWidth = 1.8; ctx.stroke();
  // Running band + granite speckle ring.
  ctx.strokeStyle = 'rgba(90,115,140,.65)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r * 0.74, 0, 7); ctx.stroke();
  ctx.fillStyle = 'rgba(70,95,120,.5)';
  for (let i = 0; i < 10; i++) {
    const a = i * 2.399 + (s.angle || 0);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.86, y + Math.sin(a) * r * 0.86, 1.4, 0, 7);
    ctx.fill();
  }
  // Specular highlight.
  ctx.save();
  ctx.globalAlpha = 0.9;
  const spec = ctx.createRadialGradient(x - r * 0.42, y - r * 0.5, 0, x - r * 0.42, y - r * 0.5, r * 0.5);
  spec.addColorStop(0, 'rgba(255,255,255,.95)');
  spec.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = spec;
  ctx.beginPath(); ctx.arc(x - r * 0.42, y - r * 0.5, r * 0.5, 0, 7); ctx.fill();
  ctx.restore();
  // Coloured handle with gradient, rotated by spin angle.
  ctx.save();
  ctx.translate(x, y); ctx.rotate(s.angle);
  const hg = ctx.createLinearGradient(0, -r * 0.22, 0, r * 0.22);
  if (s.team === 'red') { hg.addColorStop(0, '#ff6b7a'); hg.addColorStop(0.5, '#ff2233'); hg.addColorStop(1, '#b3001b'); }
  else { hg.addColorStop(0, '#6aa6ff'); hg.addColorStop(0.5, '#1f6bff'); hg.addColorStop(1, '#0b3d99'); }
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 2;
  ctx.fillStyle = hg;
  roundRect(ctx, -r * 0.64, -r * 0.21, r * 1.28, r * 0.42, r * 0.21);
  ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = 'rgba(255,255,255,.92)';
  ctx.beginPath(); ctx.arc(0, 0, r * 0.18, 0, 7); ctx.fill();
  ctx.fillStyle = teamColour(s.team);
  ctx.beginPath(); ctx.arc(0, 0, r * 0.09, 0, 7); ctx.fill();
  ctx.restore();
  // Counting stones: pulsing gold halo.
  if (game.counting && game.counting.includes(s)) {
    const pr = r + 5 + Math.sin(performance.now() / 200) * 2;
    ctx.save();
    ctx.shadowColor = '#ffb703'; ctx.shadowBlur = 16;
    ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, pr, 0, 7); ctx.stroke();
    ctx.restore();
  }
}

// Two sweepers' brooms scrubbing ahead of the running stone.
function drawBrush(ctx, ui) {
  const s = ui.sweepStone;
  const x = sx(s.x), y = sy(s.y);
  const wob = Math.sin(performance.now() / 26) * 8;
  for (const side of [-1, 1]) {
    const bx = x + stonePx + 18, by = y + side * (stonePx * 0.6) + wob * side;
    ctx.strokeStyle = '#8a5426'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx + 40, by + side * 30);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.save();
    ctx.shadowColor = side < 0 ? '#ff2233' : '#ffc53d'; ctx.shadowBlur = 10;
    ctx.fillStyle = side < 0 ? '#ff2233' : '#ffc53d';
    roundRect(ctx, bx - 8, by - 17, 16, 34, 6);
    ctx.fill();
    ctx.restore();
  }
  // Ice spray fountain.
  for (let i = 0; i < 30; i++) {
    const a = Math.random() * Math.PI * 2, d = stonePx + 6 + Math.random() * 34;
    ctx.globalAlpha = 0.35 + Math.random() * 0.6;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * d + 14, y + Math.sin(a) * d * 0.72, 1 + Math.random() * 2.2, 0, 7);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '900 19px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(6,20,38,.85)';
  ctx.strokeText('SWEEP! SWEEP!', x + 34, y - stonePx - 20);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('SWEEP! SWEEP!', x + 34, y - stonePx - 20);
}

function drawVignette(ctx) {
  const g = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.55, VIEW.w / 2, VIEW.h / 2, VIEW.w * 0.72);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(3,10,20,.38)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}

function drawScoreboard(ctx, game) {
  const x0 = 26, y0 = 12, w = VIEW.w - 52, h = 84;
  const bg = ctx.createLinearGradient(0, y0, 0, y0 + h);
  bg.addColorStop(0, 'rgba(16,42,72,.96)'); bg.addColorStop(1, 'rgba(6,18,34,.96)');
  ctx.fillStyle = bg;
  roundRect(ctx, x0, y0, w, h, 13); ctx.fill();
  ctx.save();
  ctx.shadowColor = 'rgba(255,209,102,.5)'; ctx.shadowBlur = 10;
  ctx.strokeStyle = 'rgba(255,209,102,.75)'; ctx.lineWidth = 2;
  roundRect(ctx, x0, y0, w, h, 13); ctx.stroke();
  ctx.restore();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#fff';
  ctx.font = '900 19px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`END ${Math.min(game.end, 10)} / 10`, x0 + 18, y0 + 31);
  ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText((game.hammer === 'red' ? 'YOU have the hammer' : 'BLUE has the hammer') + '  🔨', x0 + 18, y0 + 54);
  ctx.fillStyle = '#bcd9f5';
  ctx.fillText(game.phaseLabel.length > 36 ? game.phaseLabel.slice(0, 35) + '…' : game.phaseLabel, x0 + 18, y0 + 75);

  const gx = x0 + 330, gy = y0 + 12, cw = 46, ch = 26;
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let e = 1; e <= 10; e++) {
    ctx.fillStyle = e === game.end ? '#ffd166' : '#7fa8cc';
    ctx.fillText(String(e), gx + (e - 1) * cw + cw / 2, gy + 12);
  }
  ctx.fillStyle = '#ffd166';
  ctx.fillText('TOTAL', gx + 10 * cw + 34, gy + 12);
  const row = (team, label, r) => {
    ctx.textAlign = 'right';
    ctx.fillStyle = teamColour(team);
    ctx.font = '900 15px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(label, gx - 12, gy + 16 + r * ch + 13);
    ctx.textAlign = 'center';
    for (let e = 1; e <= 10; e++) {
      const v = game.endScores[e - 1]?.[team];
      ctx.fillStyle = e === game.end ? 'rgba(255,209,102,.20)' : 'rgba(255,255,255,.08)';
      roundRect(ctx, gx + (e - 1) * cw + 3, gy + 16 + r * ch, cw - 6, ch - 4, 5);
      ctx.fill();
      if (v !== undefined && v !== null) {
        ctx.fillStyle = v > 0 ? '#fff' : '#5f7f9e';
        ctx.font = '900 15px "Segoe UI", system-ui, sans-serif';
        ctx.fillText(String(v), gx + (e - 1) * cw + cw / 2, gy + 16 + r * ch + 16);
      }
    }
    ctx.save();
    ctx.shadowColor = '#ffb703'; ctx.shadowBlur = 12;
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 26px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(String(game.score[team]), gx + 10 * cw + 34, gy + 16 + r * ch + 19);
    ctx.restore();
  };
  row('red', 'YOU', 0);
  row('blue', 'BLUE', 1);

  const dots = (team, left, yy) => {
    for (let i = 0; i < 8; i++) {
      ctx.save();
      if (i < left) { ctx.shadowColor = teamColour(team); ctx.shadowBlur = 7; }
      ctx.beginPath();
      ctx.arc(x0 + w - 150 + i * 17, yy, 6.5, 0, 7);
      ctx.fillStyle = i < left ? teamColour(team) : 'rgba(255,255,255,.14)';
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(x0 + w - 150 + i * 17, yy, 6.5, 0, 7); ctx.stroke();
    }
  };
  dots('red', game.stonesLeft.red, y0 + 30);
  dots('blue', game.stonesLeft.blue, y0 + 58);
}

function drawBanner(ctx, game, ui) {
  if (!ui.banner) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, ui.banner.ttl / 0.6);
  const text = ui.banner.text;
  ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
  const tw = ctx.measureText(text).width + 52;
  const bx = VIEW.w / 2 - tw / 2, by = VIEW.iceY + 14;
  const grad = ctx.createLinearGradient(bx, 0, bx + tw, 0);
  grad.addColorStop(0, '#b3001b'); grad.addColorStop(0.5, '#ff2233'); grad.addColorStop(1, '#b3001b');
  ctx.shadowColor = 'rgba(255,34,51,.65)'; ctx.shadowBlur = 18;
  ctx.fillStyle = grad;
  roundRect(ctx, bx, by, tw, 44, 13);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,209,102,.9)'; ctx.lineWidth = 2;
  roundRect(ctx, bx, by, tw, 44, 13); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.fillText(text, VIEW.w / 2, by + 30);
  ctx.restore();
}

function drawMatchEnd(ctx, game) {
  ctx.fillStyle = 'rgba(4,12,24,.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Confetti rain.
  const t = performance.now() / 900;
  for (let i = 0; i < 140; i++) {
    const x = (i * 173.3) % VIEW.w;
    const y = ((i * 97.7 + t * (60 + (i % 5) * 22)) % (VIEW.h + 30)) - 15;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(i + t * 2);
    ctx.fillStyle = ['#ff2233', '#ffd166', '#1f6bff', '#2ee66b', '#ffffff'][i % 5];
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
  }
  const won = game.score.red > game.score.blue;
  const tied = game.score.red === game.score.blue;
  ctx.textAlign = 'center';
  ctx.save();
  ctx.shadowColor = tied ? '#ffb703' : won ? '#ff2233' : '#1f6bff';
  ctx.shadowBlur = 30;
  ctx.fillStyle = tied ? '#ffd166' : won ? '#ff4757' : '#6aa6ff';
  ctx.font = '900 58px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(tied ? 'A DRAWN MATCH' : won ? '🏆 YOU WIN THE MATCH!' : 'BLUE TAKES THE MATCH',
    VIEW.w / 2, VIEW.h / 2 - 30);
  ctx.restore();
  ctx.fillStyle = '#fff';
  ctx.font = '900 34px "Segoe UI", system-ui, sans-serif';
  ctx.fillText(`YOU ${game.score.red} — ${game.score.blue} BLUE`, VIEW.w / 2, VIEW.h / 2 + 24);
  ctx.fillStyle = '#bcd9f5';
  ctx.font = '600 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillText('Press “New match” to play again — the red scarf believes in you. 🧣', VIEW.w / 2, VIEW.h / 2 + 60);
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
