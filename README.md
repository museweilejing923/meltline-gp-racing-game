# meltline-gp-racing-game

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/museweilejing923/meltline-gp-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/museweilejing923/meltline-gp-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Meltline GP** is a top-down ice racing game where speed is survival. The
track is a frozen lake: drive fast and the ice holds, slow down and it starts
to melt beneath you, crawl through a corner and you fall through. Brake early,
take the racing line over the refreeze pads at each apex, drift to charge
frost, and spend frost boost to repair the ice and attack.

Bounty: https://make.fun/bounty/best-racing-game-20261202-2000

## How to play

- **Drive**: WASD or arrow keys. Space is the handbrake for drifting, Shift
  releases frost boost. Mouse also works: move to steer, hold the left button
  to accelerate, right button to brake.
- **Ice**: the ICE bar drains while you are slower than your car's safe
  speed. Cracks spread under the car, then the ice breaks and you lose about
  two seconds respawning. Deep water off the track melts ice fast.
- **Frost**: drifting and slipstreaming charge the FROST bar. Boosting speeds
  you up and refreezes the ice under you.
- **Refreeze pads**: cyan pads sit on corner apexes. Cross one at speed to
  restore your ice fully and gain frost.
- **Cars**: Dart (light, gentle on ice), Wedge (balanced drifter), Hauler
  (fastest, melts ice quickest). **Tracks**: Frozen Lake Loop, Glacier
  Switchbacks with narrow bridges, and the Midnight Rink figure-eight.
- Six cars, three laps, live positions, lap times and a results podium.
  P pauses, R restarts, Esc returns to the title screen.

## Run it

Serve `game/` with any static file server and open `index.html` in desktop
Chrome; the game runs fully offline. To produce the make.fun hand-in output:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are staged by the game itself: open
`game/index.html?shot=cover&seed=1` (also `start`, `glacier`, `finish`) and
capture the frozen frame. `shots.json` lists the four scenes.

## Layout

- `game/track.js` — circuit geometry, curvature, refreeze pad placement
- `game/physics.js` — car step, drifting, ice melt, frost boost, slipstream
- `game/ai.js` — rival drivers: braking points, racing line, rubber band
- `game/render.js` — ice, cracks, cars, HUD and minimap
- `game/screens.js` — title, countdown and results screens
- `game/input.js`, `game/audio.js` — keyboard/mouse input, synthesised sound
- `game/shots.js` — deterministic screenshot scenes
- `main.ts` — copies `game/` and `screenshots/` to the output and writes
  `dossier.json` with the vendored `vendor/makefun-game.ts`
