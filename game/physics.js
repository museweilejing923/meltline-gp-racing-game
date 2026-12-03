// Car physics for Meltline GP. Speed is survival: drop under a car's safe
// speed and the ice beneath it starts to melt; crawl and it breaks through.
// Drifting charges frost, frost boost repairs the ice, and refreeze pads at
// corner apexes reward the driver who braked early and took the right line.

import { nearestSample, wrapAngle } from './track.js';

export const MELT_SAFE_SPEEDS = { dart: 148, wedge: 176, hauler: 208 };

export const CAR_DEFS = [
  {
    id: 'dart', name: 'DART', blurb: 'Light arrow. Quick, gentle on ice, slippery.',
    accel: 275, topSpeed: 432, grip: 6.5, driftGrip: 1.9, turn: 2.7,
    safeSpeed: MELT_SAFE_SPEEDS.dart, meltRate: 0.15, width: 18, length: 48, shape: 'dart',
  },
  {
    id: 'wedge', name: 'WEDGE', blurb: 'Balanced all-rounder. Drifts like a dream.',
    accel: 238, topSpeed: 472, grip: 8.5, driftGrip: 2.2, turn: 2.45,
    safeSpeed: MELT_SAFE_SPEEDS.wedge, meltRate: 0.21, width: 27, length: 50, shape: 'wedge',
  },
  {
    id: 'hauler', name: 'HAULER', blurb: 'Heavy and fast. Melts ice fast: keep moving.',
    accel: 205, topSpeed: 522, grip: 10.0, driftGrip: 2.6, turn: 2.05,
    safeSpeed: MELT_SAFE_SPEEDS.hauler, meltRate: 0.29, width: 38, length: 56, shape: 'hauler',
  },
];

export function makeCar(def, color, name, isPlayer) {
  return {
    def, color, name, isPlayer: Boolean(isPlayer),
    x: 0, y: 0, angle: 0, vx: 0, vy: 0, vf: 0, vl: 0, speed: 0,
    idx: 0, prevIdx: 0, progress: 0, lateral: 0, onTrack: true,
    melt: 0, frost: 0.25, drifting: false, boosting: false, slipstream: false,
    sinking: 0, padCooldown: 0, wrongWay: 0, scrape: 0,
    lap: 1, lapStart: 0, lastLap: 0, bestLap: 0, finished: false, finishTime: 0,
    trail: [], trailClock: 0, steerVis: 0,
    events: { sank: 0, boosted: 0, pads: 0, drifts: 0 },
  };
}

export function placeOnGrid(car, track, slot) {
  const back = 26 + Math.floor(slot / 2) * 34;
  const side = slot % 2 === 0 ? -26 : 26;
  const n = track.samples.length;
  const idx = ((n - back) % n + n) % n;
  const s = track.samples[idx];
  car.x = s.x + s.nx * side;
  car.y = s.y + s.ny * side;
  car.angle = s.angle;
  car.vx = 0; car.vy = 0; car.vf = 0; car.vl = 0; car.speed = 0;
  car.idx = idx; car.prevIdx = idx; car.progress = -back;
  car.melt = 0; car.frost = 0.25; car.sinking = 0;
  car.lap = 1; car.lapStart = 0; car.lastLap = 0; car.bestLap = 0;
  car.finished = false; car.finishTime = 0; car.trail = [];
  car.events = { sank: 0, boosted: 0, pads: 0, drifts: 0 };
}

export function stepCar(car, input, track, dt, raceTime) {
  const def = car.def;
  if (car.sinking > 0) {
    car.sinking -= dt;
    car.speed = 0;
    if (car.sinking <= 0) respawnOnIce(car, track);
    return;
  }
  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;
  let vf = car.vx * fx + car.vy * fy;
  let vl = car.vx * rx + car.vy * ry;

  const speedFactor = Math.max(-1, Math.min(1, vf / 130));
  const turnBoost = car.drifting ? 1.25 : 1;
  const dAngle = input.steer * def.turn * dt * (0.35 + 0.65 * Math.abs(speedFactor)) * Math.sign(speedFactor || 1) * turnBoost;
  car.angle += dAngle;
  car.steerVis = input.steer;
  // The velocity stays put in the world while the nose turns: rotating the
  // forward/lateral split by the heading change is what creates slip.
  const cosD = Math.cos(dAngle);
  const sinD = Math.sin(dAngle);
  const rotatedVf = vf * cosD + vl * sinD;
  vl = -vf * sinD + vl * cosD;
  vf = rotatedVf;

  if (input.throttle > 0) vf += def.accel * input.throttle * dt * Math.max(0, 1 - vf / def.topSpeed);
  if (input.brake > 0) vf -= (vf > 12 ? 340 : 90) * input.brake * dt;
  vf -= vf * 0.32 * dt;
  if (!car.onTrack) vf -= vf * 1.7 * dt;

  const wantDrift = input.handbrake && vf > 130;
  const grip = wantDrift ? def.driftGrip : def.grip;
  vl *= Math.exp(-grip * dt);
  const wasDrifting = car.drifting;
  car.drifting = vf > 120 && Math.abs(vl) > 48 && (wantDrift || Math.abs(vl) > vf * 0.4);
  if (car.drifting) {
    car.frost = Math.min(1, car.frost + dt * 0.34 * (0.4 + Math.abs(vl) / 190));
    if (!wasDrifting) car.events.drifts++;
  }

  car.boosting = Boolean(input.boost) && car.frost > 0.04 && vf > 40;
  if (car.boosting) {
    vf += 330 * dt;
    car.frost = Math.max(0, car.frost - dt * 0.5);
    car.events.boosted += dt;
  }
  if (car.slipstream) car.frost = Math.min(1, car.frost + dt * 0.09);

  const nfx = Math.cos(car.angle);
  const nfy = Math.sin(car.angle);
  car.vx = nfx * vf + -nfy * vl;
  car.vy = nfy * vf + nfx * vl;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.vf = vf;
  car.vl = vl;
  car.speed = Math.hypot(car.vx, car.vy);

  updateTrackPosition(car, track, dt, raceTime);
  updateIceMelt(car, track, dt);
  updateTrail(car, dt);
}

function updateTrackPosition(car, track, dt, raceTime) {
  const n = track.samples.length;
  const idx = nearestSample(track, car.x, car.y, car.idx);
  let d = idx - car.prevIdx;
  if (d < -n / 2) d += n;
  if (d > n / 2) d -= n;
  car.progress += d;
  car.prevIdx = idx;
  car.idx = idx;
  const s = track.samples[idx];
  car.lateral = (car.x - s.x) * s.nx + (car.y - s.y) * s.ny;
  car.onTrack = Math.abs(car.lateral) <= s.half + 6;
  car.scrape = car.onTrack && Math.abs(car.lateral) > s.half - 9 && car.speed > 200 ? 1 : Math.max(0, car.scrape - dt * 4);

  const lapNow = Math.max(1, Math.floor(car.progress / n) + 1);
  if (lapNow > car.lap && !car.finished) {
    car.lastLap = raceTime - car.lapStart;
    if (car.bestLap === 0 || car.lastLap < car.bestLap) car.bestLap = car.lastLap;
    car.lapStart = raceTime;
    car.lap = lapNow;
  }
  const along = car.vx * s.tx + car.vy * s.ty;
  car.wrongWay = along < -35 && car.speed > 60 ? car.wrongWay + dt : 0;
}

function updateIceMelt(car, track, dt) {
  const def = car.def;
  car.padCooldown = Math.max(0, car.padCooldown - dt);
  if (car.padCooldown === 0 && car.speed > 165) {
    for (const pad of track.pads) {
      const dx = car.x - pad.x;
      const dy = car.y - pad.y;
      if (dx * dx + dy * dy < pad.r * pad.r) {
        car.melt = 0;
        car.frost = Math.min(1, car.frost + 0.3);
        car.padCooldown = 3;
        car.events.pads++;
        break;
      }
    }
  }
  if (car.boosting) {
    car.melt = Math.max(0, car.melt - dt * 0.55);
  } else if (car.speed < def.safeSpeed) {
    const crawl = 1.2 - car.speed / def.safeSpeed;
    car.melt += def.meltRate * crawl * dt * (car.onTrack ? 1 : 2.1);
  } else {
    car.melt = Math.max(0, car.melt - dt * 0.1);
  }
  if (!car.onTrack) car.melt += dt * 0.22;
  car.melt = Math.max(0, Math.min(1, car.melt));
  if (car.melt >= 1) {
    car.sinking = 2;
    car.vx = 0; car.vy = 0; car.vf = 0; car.vl = 0;
    car.events.sank++;
  }
}

function respawnOnIce(car, track) {
  const s = track.samples[car.idx];
  car.x = s.x;
  car.y = s.y;
  car.angle = s.angle;
  car.vx = s.tx * 130;
  car.vy = s.ty * 130;
  car.melt = 0.32;
  car.frost = Math.max(car.frost, 0.3);
  car.progress -= 6;
}

function updateTrail(car, dt) {
  car.trailClock -= dt;
  if (car.trailClock <= 0) {
    car.trailClock = 0.05;
    car.trail.push({ x: car.x, y: car.y, melt: car.melt, boost: car.boosting, drift: car.drifting, age: 0 });
    if (car.trail.length > 130) car.trail.shift();
  }
  for (const p of car.trail) p.age += dt;
  while (car.trail.length && car.trail[0].age > 5) car.trail.shift();
}

export function updateSlipstreams(cars) {
  for (const car of cars) car.slipstream = false;
  for (const car of cars) {
    const fx = Math.cos(car.angle);
    const fy = Math.sin(car.angle);
    for (const other of cars) {
      if (other === car) continue;
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      const ahead = dx * fx + dy * fy;
      const side = Math.abs(dx * -fy + dy * fx);
      if (ahead > 26 && ahead < 105 && side < 30 && car.speed > 150) car.slipstream = true;
    }
  }
}

export function raceStandings(cars) {
  return [...cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
}

export function speedKmh(car) {
  return Math.round(car.speed * 0.42);
}

export { wrapAngle };
