// Meltline GP entry point: owns the race state machine (title, countdown,
// race, results), the fixed-step loop, the speed-reactive camera, finish and
// lap banners, and the snapshot hook the play probe and screenshots use.

import { TRACK_DEFS, buildTrack, sampleAt } from './track.js';
import { CAR_DEFS, makeCar, placeOnGrid, stepCar, updateSlipstreams, raceStandings, speedKmh } from './physics.js';
import { AI_PROFILES, driveAi, autopilotInput } from './ai.js';
import { createInput, readDriveInput, takeClick, takePress, clearFramePresses } from './input.js';
import { createAudio } from './audio.js';
import { drawWorld, drawHud, makeFloes, createParticles, emitParticles, updateParticles, panel, formatTime } from './render.js';
import { drawTitleScreen, drawCountdown, drawResults, drawPause, titleHitRegions, resultsHitRegions, hitTest } from './screens.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const TOTAL_LAPS = 3;
const AI_CAR_ROTATION = [1, 0, 2, 1, 0];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGame() {
  const tracks = TRACK_DEFS.map(buildTrack);
  const game = {
    tracks,
    track: tracks[0],
    cars: [],
    player: null,
    standings: [],
    playerPos: 6,
    mode: 'title',
    selectedCar: 1,
    selectedTrack: 0,
    raceTime: 0,
    countdown: 0,
    lastCountInt: 4,
    time: 0,
    banner: null,
    finishDelay: -1,
    paused: false,
    frozen: false,
    autopilot: false,
    scriptedInput: null,
    camera: { x: 0, y: 0, scale: 0.4 },
    particles: createParticles(),
    floes: makeFloes(tracks[0], 7),
    rand: mulberry32(1),
    audio: createAudio(),
    prevSank: 0,
    prevPads: 0,
  };
  game.startRace = (carIdx, trackIdx, opts) => startRace(game, carIdx, trackIdx, opts);
  game.placeCarAt = (car, idxFloat, lateral, speed, opts) => placeCarAt(game, car, idxFloat, lateral, speed, opts);
  game.runSteps = (n, inputFn) => runSteps(game, n, inputFn);
  game.stepOnce = (playerInput) => stepRace(game, STEP, playerInput);
  setupDemoGrid(game);
  return game;
}

function setupDemoGrid(game) {
  buildField(game, game.selectedCar, game.selectedTrack);
  fitCameraToTrack(game);
}

function buildField(game, carIdx, trackIdx) {
  game.track = game.tracks[trackIdx];
  game.floes = makeFloes(game.track, 7 + trackIdx * 13);
  game.cars = [];
  const player = makeCar(CAR_DEFS[carIdx], '#ff5a2e', 'YOU', true);
  player.raceNumber = 1;
  game.player = player;
  game.cars.push(player);
  AI_PROFILES.forEach((profile, i) => {
    const car = makeCar(CAR_DEFS[AI_CAR_ROTATION[i]], profile.color, profile.name, false);
    car.raceNumber = i + 2;
    car.profile = profile;
    game.cars.push(car);
  });
  const slots = [2, 0, 1, 3, 4, 5];
  game.cars.forEach((car, i) => placeOnGrid(car, game.track, slots[i]));
  game.standings = raceStandings(game.cars);
  game.playerPos = game.standings.indexOf(game.player) + 1;
  game.particles = createParticles();
  game.prevSank = 0;
  game.prevPads = 0;
}

export function startRace(game, carIdx, trackIdx, opts) {
  const o = opts || {};
  game.selectedCar = carIdx;
  game.selectedTrack = trackIdx;
  buildField(game, carIdx, trackIdx);
  game.raceTime = 0;
  game.finishDelay = -1;
  game.banner = null;
  game.paused = false;
  game.frozen = false;
  if (o.skipCountdown) {
    game.mode = 'race';
    game.countdown = 0;
  } else {
    game.mode = 'countdown';
    game.countdown = 3.2;
    game.lastCountInt = 4;
  }
  snapCameraToPlayer(game);
}

export function placeCarAt(game, car, idxFloat, lateral, speed, opts) {
  const o = opts || {};
  const s = sampleAt(game.track, idxFloat);
  car.x = s.x + s.nx * (lateral || 0);
  car.y = s.y + s.ny * (lateral || 0);
  car.angle = s.angle + (o.slip || 0);
  const slipV = o.slipV || 0;
  car.vx = s.tx * speed + s.nx * slipV;
  car.vy = s.ty * speed + s.ny * slipV;
  car.speed = Math.hypot(car.vx, car.vy);
  car.idx = s.idx;
  car.prevIdx = s.idx;
  car.progress = (o.lapBase || 0) * game.track.samples.length + idxFloat;
  car.lap = (o.lapBase || 0) + 1;
  car.lapStart = o.lapStart !== undefined ? o.lapStart : game.raceTime;
  car.melt = o.melt || 0;
  car.frost = o.frost !== undefined ? o.frost : 0.3;
  car.sinking = 0;
  car.finished = false;
  car.trail = [];
  if (o.bestLap) car.bestLap = o.bestLap;
  if (o.preTrail) {
    for (let k = 26; k >= 1; k--) {
      const p = sampleAt(game.track, idxFloat - k * 1.6);
      car.trail.push({ x: p.x + p.nx * (lateral || 0), y: p.y + p.ny * (lateral || 0), melt: Math.min(0.95, (o.melt || 0.4) + k * 0.008), boost: false, drift: true, age: k * 0.06 });
    }
  }
}

export function runSteps(game, n, inputFn) {
  for (let i = 0; i < n; i++) {
    const input = inputFn ? inputFn(game, i) : autopilotInput(game.player, game.track, game.cars);
    stepRace(game, STEP, input);
  }
}

export function stepRace(game, dt, playerInput) {
  game.time += dt;
  if (game.mode === 'countdown') {
    game.countdown -= dt;
    const ci = Math.ceil(game.countdown);
    if (ci !== game.lastCountInt && ci >= 0) {
      game.lastCountInt = ci;
      game.audio.countBeep(ci === 0);
    }
    if (game.countdown <= 0) {
      game.mode = 'race';
      game.banner = { text: 'GO!', color: '#7dff8a', until: game.time + 0.9 };
    }
    updateCamera(game, dt);
    return;
  }
  if (game.mode !== 'race') return;
  game.raceTime += dt;
  updateSlipstreams(game.cars);
  const prevLap = game.player.lap;
  for (const car of game.cars) {
    let input;
    if (car.isPlayer) input = playerInput || { steer: 0, throttle: 0, brake: 0, handbrake: false, boost: false };
    else if (car.finished) input = driveAi(car, game.track, game.cars, game.player, car.profile);
    else input = driveAi(car, game.track, game.cars, game.player, car.profile);
    stepCar(car, input, game.track, dt, game.raceTime);
    emitParticles(game.particles, car, dt, game.rand);
    if (!car.finished && car.progress >= TOTAL_LAPS * game.track.samples.length) {
      car.finished = true;
      car.finishTime = game.raceTime;
      if (car.isPlayer) {
        game.finishDelay = 1.4;
        game.banner = { text: 'FINISH!', color: '#ffd166', sub: `BEST LAP ${formatTime(car.bestLap)}`, until: game.time + 1.4 };
        game.audio.finish();
      }
    }
  }
  updateParticles(game.particles, dt);
  game.standings = raceStandings(game.cars);
  game.playerPos = game.standings.indexOf(game.player) + 1;
  if (game.player.lap === TOTAL_LAPS && prevLap < TOTAL_LAPS && !game.player.finished) {
    game.banner = { text: 'FINAL LAP', color: '#ffd166', until: game.time + 1.6 };
  }
  if (game.player.events.sank > game.prevSank) { game.prevSank = game.player.events.sank; game.audio.splash(); }
  if (game.player.events.pads > game.prevPads) { game.prevPads = game.player.events.pads; game.audio.pad(); }
  if (game.finishDelay > 0) {
    game.finishDelay -= dt;
    if (game.finishDelay <= 0) game.mode = 'results';
  }
  updateCamera(game, dt);
}

function snapCameraToPlayer(game) {
  game.camera.x = game.player.x;
  game.camera.y = game.player.y;
  game.camera.scale = 1.0;
}

function fitCameraToTrack(game) {
  const b = game.track.bounds;
  game.camera.x = b.cx;
  game.camera.y = b.cy;
  game.camera.scale = Math.min(1240 / (b.maxX - b.minX + 260), 680 / (b.maxY - b.minY + 260));
}

function updateCamera(game, dt) {
  if (game.mode === 'title') { fitCameraToTrack(game); return; }
  const p = game.player;
  const tx = p.x + p.vx * 0.32;
  const ty = p.y + p.vy * 0.32;
  const k = 1 - Math.exp(-dt * 5);
  game.camera.x += (tx - game.camera.x) * k;
  game.camera.y += (ty - game.camera.y) * k;
  const targetScale = Math.max(0.68, Math.min(1.06, 1.08 - (p.speed / 520) * 0.4));
  game.camera.scale += (targetScale - game.camera.scale) * k;
}

function drawFinishCard(ctx, game) {
  if (!game.player.finished || game.mode !== 'race') return;
  panel(ctx, 440, 520, 400, 92);
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 26px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(`P${game.playerPos} - BEST LAP ${formatTime(game.player.bestLap)}`, 640, 562);
  ctx.fillStyle = '#eaf7ff';
  ctx.font = '700 17px Arial';
  ctx.fillText(`TOTAL ${formatTime(game.player.finishTime)}`, 640, 592);
}

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const game = createGame();
  const input = createInput(canvas);
  window.addEventListener('keydown', () => game.audio.unlock());
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 1);
  game.rand = mulberry32(seed * 7919 + 13);
  if (shot) stageShot(shot, game);

  window.__game = {
    game,
    snapshot() {
      const p = game.player;
      return {
        mode: game.mode,
        lap: p ? p.lap : 0,
        pos: game.playerPos,
        speedKmh: p ? speedKmh(p) : 0,
        melt: p ? p.melt : 0,
        frost: p ? p.frost : 0,
        drifting: p ? p.drifting : false,
        finished: p ? p.finished : false,
        raceTime: game.raceTime,
        progress: p ? p.progress : 0,
        events: p ? { ...p.events } : {},
        standings: game.standings.map((c) => c.name),
      };
    },
  };

  let last = performance.now();
  let acc = 0;
  let shotDrawn = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const frameDt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!game.frozen) {
      handleUi(game, input);
      if (!game.paused) {
        acc += frameDt;
        let steps = 0;
        while (acc >= STEP && steps < 4) {
          const drive = game.autopilot ? autopilotInput(game.player, game.track, game.cars) : readDriveInput(input);
          stepRace(game, STEP, drive);
          acc -= STEP;
          steps++;
        }
        if (steps === 4) acc = 0;
      }
      game.audio.setEngine(game.player ? game.player.speed / 520 : 0, game.player ? game.player.drifting : false, game.mode === 'race');
    }
    drawWorld(ctx, game);
    if (game.mode === 'title') drawTitleScreen(ctx, game);
    else {
      drawHud(ctx, game);
      drawFinishCard(ctx, game);
      if (game.mode === 'countdown') drawCountdown(ctx, game);
      if (game.mode === 'results') drawResults(ctx, game);
      if (game.paused) drawPause(ctx);
    }
    if (shot && game.frozen && !shotDrawn) {
      shotDrawn = true;
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(frame);
}

function handleUi(game, input) {
  const click = takeClick(input);
  if (click) game.audio.unlock();
  if (game.mode === 'title') {
    const hit = hitTest(titleHitRegions(), click);
    if (hit) {
      if (hit.kind === 'car') game.selectedCar = hit.index;
      if (hit.kind === 'track' && hit.index !== game.selectedTrack) {
        game.selectedTrack = hit.index;
        setupDemoGrid(game);
      }
      if (hit.kind === 'start') game.startRace(game.selectedCar, game.selectedTrack);
    }
    if (takePress(input, 'ArrowLeft')) game.selectedCar = (game.selectedCar + 2) % 3;
    if (takePress(input, 'ArrowRight')) game.selectedCar = (game.selectedCar + 1) % 3;
    if (takePress(input, 'ArrowUp')) { game.selectedTrack = (game.selectedTrack + 2) % 3; setupDemoGrid(game); }
    if (takePress(input, 'ArrowDown')) { game.selectedTrack = (game.selectedTrack + 1) % 3; setupDemoGrid(game); }
    if (takePress(input, 'Enter')) game.startRace(game.selectedCar, game.selectedTrack);
  } else if (game.mode === 'results') {
    const hit = hitTest(resultsHitRegions(), click);
    if (hit && hit.kind === 'again') game.startRace(game.selectedCar, game.selectedTrack);
    if (hit && hit.kind === 'title') { game.mode = 'title'; setupDemoGrid(game); }
    if (takePress(input, 'KeyR')) game.startRace(game.selectedCar, game.selectedTrack);
    if (takePress(input, 'Escape')) { game.mode = 'title'; setupDemoGrid(game); }
  } else {
    if (takePress(input, 'KeyP')) game.paused = !game.paused;
    if (takePress(input, 'KeyR')) game.startRace(game.selectedCar, game.selectedTrack);
    if (takePress(input, 'Escape')) { game.mode = 'title'; game.paused = false; setupDemoGrid(game); }
  }
  clearFramePresses(input);
}

if (typeof document !== 'undefined') boot();
