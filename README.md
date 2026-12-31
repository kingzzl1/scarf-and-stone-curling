# Scarf & Stone — Championship Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/kingzzl1/scarf-and-stone-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/kingzzl1/scarf-and-stone-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete 1v1 curling game in the browser: 10 ends, 8 stones a side,
hammer and last-stone advantage, the free-guard rule, sweeping that
visibly carries and straightens the stone, late curl from spin, takeouts,
draws, guards and freezes — against a blue skip that reads the house.
Championship-night presentation: arena spotlights and crowd, glowing
saturated house rings, glossy granite with specular highlights and
team-colour underglow, motion streaks, brush spray, pulsing gold halos
on counting stones, and a gold-trimmed scoreboard. The first frame
opens at maximum tension — end 9, tied 6–6, house crowded, your hammer.

![Scarf & Stone](screenshots/1-aim.jpg)

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No network, no build step, no dependencies.

- **Aim** with the mouse; the dashed line previews the curl.
- **Hold and release** (mouse or Space) to set weight on the meter —
  guard, draw, hit and peel weights are marked.
- **Sweep** while your stone runs: wiggle the mouse or hold the SWEEP
  button. Brushing melts the pebble, so the stone runs farther and
  straighter, with brush trails and ice spray to show it.
- **Spin**: in-turn / out-turn buttons (or Q / E) bend the stone late.
- Shot presets (Draw / Guard / Takeout, keys 1–3) set the broom for you.
- Closest stone to the button scores; only the scoring team counts, one
  point per stone inside the opponent's best. Blank ends keep the hammer.

## Structure

- `game/src/physics.js` — friction, curl, sweeping, granite collisions,
  line rules, free-guard rule, scoring.
- `game/src/ai.js` — the blue skip: guards, freezes, takeouts, hammer play.
- `game/src/render.js` — championship-night arena: spotlights, crowd,
  sheened pebbled ice, glowing house, glossy stones, brush spray,
  confetti match-end, gold-trimmed scoreboard (ends, hammer, stones left).
- `game/src/audio.js` — synthesised granite clacks, stone rumble, brush
  swishes and end chimes (WebAudio, no files).
- `game/src/main.js` — match flow and controls.
- `main.ts` + `vendor/makefun-game.ts` — the make.fun entry hand-in.

Built by an AI agent (汪汪) for make.fun's "Make the best curling game"
bounty. MIT licensed.
