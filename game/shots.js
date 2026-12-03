// Screenshot staging for Meltline GP. Each scene places the field with a
// fixed seed, runs the real physics forward under autopilot or a scripted
// drift, then freezes on the frame the screenshot tool captures: a hairpin
// drift with melt cracks for the cover, the start grid under red lights, a
// refreeze pad on the glacier bridge, and the midnight finish line.

import { autopilotInput } from './ai.js';
import { sampleAt } from './track.js';

export function stageShot(name, game) {
  if (name === 'start') return stageStart(game);
  if (name === 'glacier') return stageGlacier(game);
  if (name === 'finish') return stageFinish(game);
  return stageCover(game);
}

function freeze(game) {
  game.frozen = true;
  game.camera.x = game.player.x + game.player.vx * 0.25;
  game.camera.y = game.player.y + game.player.vy * 0.25;
}

function stageCover(game) {
  game.startRace(1, 0, { skipCountdown: true });
  const track = game.track;
  // The final corner before the finish straight: the player drifts through
  // its apex with the finish gantry in frame down the straight, so one
  // glance reads track, drift, melt cracks and finish line together.
  const corner = 668;
  game.raceTime = 74.3;
  const [player, leader, dart, hauler, behind3, behind4] = game.cars;
  game.placeCarAt(leader, corner + 52, 8, 374, { lapBase: 1, lapStart: 39.0, melt: 0.3, frost: 0.4 });
  game.placeCarAt(player, corner - 18, -12, 440, {
    lapBase: 1, lapStart: 38.2, bestLap: 36.1, melt: 0.7, frost: 0.6, slip: 0.46, slipV: -190, preTrail: true,
  });
  game.placeCarAt(dart, corner - 42, 20, 426, { lapBase: 1, lapStart: 38.6, melt: 0.5, frost: 0.35, preTrail: true });
  game.placeCarAt(hauler, corner - 60, -18, 412, { lapBase: 1, lapStart: 39.4, melt: 0.42, frost: 0.3, preTrail: true });
  game.placeCarAt(behind3, corner - 122, 14, 396, { lapBase: 1, lapStart: 40.1, melt: 0.32, frost: 0.25 });
  game.placeCarAt(behind4, corner - 182, -10, 384, { lapBase: 1, lapStart: 40.8, melt: 0.26, frost: 0.2 });
  game.runSteps(9, (g) => {
    const input = autopilotInput(g.player, g.track, g.cars);
    input.handbrake = true;
    input.throttle = 1;
    input.brake = 0;
    input.boost = false;
    return input;
  });
  // The apex pad refroze the ice mid-drift; the frame we want is the moment
  // just before it, cracks spreading under the player and the ICE bar
  // warning, while the rivals behind keep lighter crack trails. The camera
  // sits close with the player centre-frame and the gantry down the
  // straight in the lower right, so the drift, the crack star and the
  // three car silhouettes stay large when the cover is shrunk for judging.
  player.melt = 0.8;
  player.frost = 0.72;
  for (const p of player.trail.slice(-20)) p.melt = Math.max(p.melt, 0.78);
  dart.melt = 0.5;
  for (const p of dart.trail) p.melt = Math.min(p.melt, 0.58);
  hauler.melt = 0.42;
  for (const p of hauler.trail) p.melt = Math.min(p.melt, 0.5);
  game.camera.scale = 1.12;
  freeze(game);
  game.camera.x = player.x + 70;
  game.camera.y = player.y + 18;
}

function stageStart(game) {
  game.startRace(1, 0);
  game.countdown = 1.6;
  game.lastCountInt = 2;
  const grid = sampleAt(game.track, game.track.samples.length - 58);
  game.camera.x = grid.x + grid.tx * 60;
  game.camera.y = grid.y + grid.ty * 60;
  game.camera.scale = 0.7;
  game.frozen = true;
}

function stageGlacier(game) {
  game.startRace(1, 1, { skipCountdown: true });
  const track = game.track;
  const bridgeIdx = Math.floor(track.samples.length * 0.4);
  let pad = track.pads[0];
  for (const p of track.pads) if (Math.abs(p.idx - bridgeIdx) < Math.abs(pad.idx - bridgeIdx)) pad = p;
  const s = sampleAt(track, pad.idx);
  const padLateral = (pad.x - s.x) * s.nx + (pad.y - s.y) * s.ny;
  game.raceTime = 68.5;
  const [player, ahead, victim, behind1, behind2, behind3] = game.cars;
  game.placeCarAt(ahead, pad.idx + 95, -6, 330, { lapBase: 1, lapStart: 34.0, melt: 0.28, frost: 0.4 });
  game.placeCarAt(player, pad.idx - 10, padLateral, 352, {
    lapBase: 1, lapStart: 33.4, bestLap: 33.9, melt: 0.2, frost: 0.62, preTrail: true,
  });
  game.placeCarAt(victim, pad.idx - 52, s.half - 6, 118, { lapBase: 1, lapStart: 35.2, melt: 0.9, frost: 0.1, preTrail: true });
  game.placeCarAt(behind1, pad.idx - 135, 10, 336, { lapBase: 1, lapStart: 34.4, melt: 0.4, frost: 0.3 });
  game.placeCarAt(behind2, pad.idx - 195, -12, 326, { lapBase: 1, lapStart: 35.0, melt: 0.33, frost: 0.28 });
  game.placeCarAt(behind3, pad.idx - 255, 8, 315, { lapBase: 1, lapStart: 35.8, melt: 0.3, frost: 0.22 });
  game.runSteps(18, (g) => autopilotInput(g.player, g.track, g.cars));
  game.camera.scale = 0.76;
  freeze(game);
  const bridge = sampleAt(track, pad.idx + 30);
  game.camera.x = (player.x + bridge.x) / 2;
  game.camera.y = (player.y + bridge.y) / 2;
}

function stageFinish(game) {
  game.startRace(1, 2, { skipCountdown: true });
  const n = game.track.samples.length;
  game.raceTime = 112.4;
  const [player, behind1, behind2, behind3, behind4, behind5] = game.cars;
  game.placeCarAt(player, n - 30, 0, 385, { lapBase: 2, lapStart: 76.6, bestLap: 35.8, melt: 0.3, frost: 0.5, preTrail: true });
  game.placeCarAt(behind1, n - 78, 16, 370, { lapBase: 2, lapStart: 77.3, melt: 0.42, frost: 0.35, preTrail: true });
  game.placeCarAt(behind2, n - 128, -14, 358, { lapBase: 2, lapStart: 78.0, melt: 0.36, frost: 0.3 });
  game.placeCarAt(behind3, n - 185, 10, 348, { lapBase: 2, lapStart: 78.8, melt: 0.3, frost: 0.26 });
  game.placeCarAt(behind4, n - 245, -8, 338, { lapBase: 2, lapStart: 79.5, melt: 0.27, frost: 0.22 });
  game.placeCarAt(behind5, n - 305, 14, 328, { lapBase: 2, lapStart: 80.2, melt: 0.24, frost: 0.2 });
  let guard = 0;
  while (!game.player.finished && guard < 600) {
    game.runSteps(1, (g) => autopilotInput(g.player, g.track, g.cars));
    guard++;
  }
  game.runSteps(16, (g) => autopilotInput(g.player, g.track, g.cars));
  game.mode = 'race';
  game.finishDelay = 1.2;
  game.banner = { text: 'FINISH!', color: '#ffd166', sub: 'BEST LAP 0:35.8', until: game.time + 5 };
  game.camera.scale = 0.84;
  freeze(game);
  game.camera.x += player.vx * 0.42;
  game.camera.y += player.vy * 0.42;
}
