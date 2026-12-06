# Lumen Drift

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Jihuayz/lumen-drift/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Jihuayz/lumen-drift/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

A space exploration game: pilot the survey skiff **Kestrel** through the shattered belt of the
dead star **Veyra's Veil**. Scan planets and anomalies, harvest their lumen, and mind your fuel —
the richest finds lie furthest from the star. One survey lasts 240 seconds.

## How to play

- **WASD / Arrow keys** — steer and thrust (the skiff drifts: every burn is a commitment)
- **E or Space** — scan pulse: charts nearby bodies and shows them on the sector map
- **Hold close to a body** — the survey beam reads it; a closed ring banks its lumen
- **Click** — set a nav beacon on a body or a point in space
- **S / Down** — brake · **P** — pause · **M** — mute · **R** — restart

Fuel burns on thrust. Refuel at a relay depot (fly slow alongside it) or by flying through a
glowing fuel cell. Asteroids cost hull; at 0 hull the signal is lost. Outer-ring bodies pay
1.5×–2× the lumen of inner ones, so the map rewards going further.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files. `main.ts` hands the game in
(copies `game/` and `screenshots/` to `/output` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `game/index.html` — the page; `game/src/` holds one job per file:
  `config.js` (tuning + the star system), `random.js` (seeded RNG), `world.js`
  (generation + simulation), `input.js` (keyboard + mouse), `audio.js` (synthesised
  sound), `render.js` (all drawing: camera, planets, HUD, log, minimap), `shots.js`
  (autopilot scenes for screenshots), `main.js` (boot + the game loop).
- `screenshots/` — 4 renders of the game's own code in a browser (`?shot=` scenes).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `main.ts` — the hand-in program; `serve.ts` — the local static server.

---

<sub>Entered on [make.fun](https://make.fun/?ref=jihuayz&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
