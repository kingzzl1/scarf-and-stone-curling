// ai.js — the blue skip. It reads the house the way a skip does: count who
// is lying shot, protect with guards when ahead, hit when the opponent is
// building, and always keep the hammer end in mind.

import { SHEET, distToButton, scoreEnd } from './physics.js';

// Weight (initial speed) needed for a stone to stop near targetX, from the
// delivery point, allowing for friction. v = sqrt(2 * mu * distance).
const MU = 2.05;
export function weightFor(targetX) {
  return Math.sqrt(2 * MU * Math.max(4, targetX - SHEET.hackX));
}

// Decide the AI's shot. Returns { aimX, aimY, speed, spin, call } where the
// aim point is where the stone should be travelling toward at release.
export function planShot(stones, aiTeam, stonesLeft, hasHammer, endNumber, scoreDiff) {
  const live = stones.filter(s => !s.out);
  const mine = live.filter(s => s.team === aiTeam);
  const theirs = live.filter(s => s.team !== aiTeam);
  const standing = scoreEnd(stones);
  const iAmShot = standing.team === aiTeam;
  const oppBest = theirs.length
    ? theirs.reduce((a, b) => (distToButton(a) < distToButton(b) ? a : b)) : null;
  const myBest = mine.length
    ? mine.reduce((a, b) => (distToButton(a) < distToButton(b) ? a : b)) : null;
  const lastStone = stonesLeft === 1;
  const jitter = () => (Math.random() - 0.5) * 0.55;   // human-ish hands
  const wobble = () => 1 + (Math.random() - 0.5) * 0.045;

  const draw = (tx, ty, call) => ({
    aimX: tx + jitter(), aimY: ty + jitter() * 0.7,
    speed: weightFor(tx) * wobble(),
    spin: ty >= SHEET.centreY ? -1 : 1, call,
  });
  const hit = (target, call, peel = false) => ({
    aimX: target.x, aimY: target.y + jitter() * 0.35,
    speed: weightFor(target.x + (peel ? 26 : 15)) * wobble(),
    spin: (Math.random() < 0.5 ? -1 : 1) * 0.55, call,
  });

  // Last stone with hammer: draw for the win, or hit to blank/save.
  if (lastStone && hasHammer) {
    if (!iAmShot && oppBest && distToButton(oppBest) < 2.6) {
      return hit(oppBest, 'Hammer takeout!');
    }
    const tx = SHEET.buttonX + (myBest ? 1.6 : 0.4);
    return draw(tx, SHEET.centreY + (Math.random() < 0.5 ? -1.1 : 1.1),
      'Hammer draw to the button');
  }
  // Last stone without hammer: steal or limit the damage.
  if (lastStone && !hasHammer) {
    if (iAmShot) return draw(SHEET.freeGuardX - 3.5, SHEET.centreY, 'Guard the steal');
    if (oppBest && standing.points >= 2) return hit(oppBest, 'Hit to cut them to one');
    return draw(SHEET.buttonX - 0.6, SHEET.centreY - 1.4, 'Draw for the steal');
  }

  // Opponent is building a big end: start removing stones.
  if (!iAmShot && standing.points >= 2 && oppBest) {
    return hit(oppBest, 'Takeout — clear the house');
  }
  // We are shot stone: protect it with a guard, or draw a second counter.
  if (iAmShot && myBest) {
    const guardThere = mine.some(s =>
      s.x > SHEET.hogX && s.x < SHEET.freeGuardX &&
      Math.abs(s.y - myBest.y) < 1.6);
    if (!guardThere && stonesLeft > 2) {
      return draw(SHEET.freeGuardX - 4.2, myBest.y, 'Guard in front');
    }
    return draw(SHEET.buttonX + 1.8, SHEET.centreY + (myBest.y > SHEET.centreY ? -2 : 2),
      'Draw a second counter');
  }
  // Opponent shot but only one: freeze onto it or draw around.
  if (oppBest && distToButton(oppBest) < 3.4 && Math.random() < 0.55) {
    return draw(oppBest.x - SHEET.stoneR * 2.05, oppBest.y, 'Freeze onto shot stone');
  }
  // Early end, nothing much in play: centre guard with hammer, draw without.
  if (live.length < 3) {
    if (hasHammer) return draw(SHEET.freeGuardX - 4.6, SHEET.centreY, 'Centre guard');
    return draw(SHEET.buttonX - 1.2, SHEET.centreY + (Math.random() < 0.5 ? -1.6 : 1.6),
      'Draw into the house');
  }
  // Behind late in the match: play aggressively for multiples.
  if (scoreDiff < 0 && endNumber >= 8) {
    return draw(SHEET.buttonX - 0.4, SHEET.centreY, 'Aggressive draw — need points');
  }
  if (oppBest && Math.random() < 0.5) return hit(oppBest, 'Hit and roll');
  return draw(SHEET.buttonX + 0.8, SHEET.centreY + (Math.random() < 0.5 ? -2.2 : 2.2),
    'Draw to the four-foot');
}
