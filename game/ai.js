// Rival drivers for Meltline GP. Each AI brakes for the curvature it can
// see ahead, aims at the inside of the next corner, drifts the tight ones
// and keeps the field close with a gentle rubber band (about six percent),
// so the pack stays together without teleporting or cheating.

import { sampleAt, wrapAngle } from './track.js';

// Brake-point tuning: rivals read curvature further ahead and bleed speed
// earlier, so corners reward braking early instead of late lunges. The
// rubber band pulls a touch harder so the pack stays in one frame.
const BRAKE_LOOKAHEAD_SAMPLES = 34;
const BRAKE_EARLY_BIAS = 2.6;
const RUBBER_BAND_GAP_PX = 3600;
const RUBBER_BAND_MAX = 0.065;

export const AI_PROFILES = [
  { name: 'MAGENTA', color: '#e548b0', skill: 0.97, aggression: 0.8, driftHappy: 0.7 },
  { name: 'LIME', color: '#9be15d', skill: 0.94, aggression: 0.6, driftHappy: 0.4 },
  { name: 'GOLD', color: '#f2c14e', skill: 0.95, aggression: 0.7, driftHappy: 0.55 },
  { name: 'VIOLET', color: '#8b6fe8', skill: 0.92, aggression: 0.5, driftHappy: 0.3 },
  { name: 'CYAN', color: '#37c8d9', skill: 0.93, aggression: 0.65, driftHappy: 0.5 },
];

export function driveAi(car, track, cars, player, profile) {
  const look = 55 + car.speed * 0.5;
  const targetIdx = car.idx + look / track.segLen;
  const ahead = sampleAt(track, targetIdx);
  const curveAhead = averageCurvature(track, car.idx, 26);
  const inside = clamp(-curveAhead * 2600, -ahead.half * 0.52, ahead.half * 0.52);
  let avoid = 0;
  for (const other of cars) {
    if (other === car) continue;
    const dx = other.x - car.x;
    const dy = other.y - car.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 62 && dist > 1) {
      const side = dx * -Math.sin(car.angle) + dy * Math.cos(car.angle);
      avoid += (side > 0 ? -1 : 1) * (62 - dist) * 0.5;
    }
  }
  const tx = ahead.x + ahead.nx * (inside + avoid);
  const ty = ahead.y + ahead.ny * (inside + avoid);
  const wanted = Math.atan2(ty - car.y, tx - car.x);
  const steer = clamp(wrapAngle(wanted - car.angle) * 2.4, -1, 1);

  let targetSpeed = cornerSpeedLimit(track, car.idx, profile);
  if (player && player !== car) {
    const gapPx = (player.progress - car.progress) * track.segLen;
    targetSpeed *= 1 + clamp(gapPx / RUBBER_BAND_GAP_PX, -RUBBER_BAND_MAX, RUBBER_BAND_MAX);
  }
  targetSpeed = Math.min(targetSpeed, car.def.topSpeed * (0.9 + profile.skill * 0.1));

  const handbrake = car.speed > 225 && profile.driftHappy > 0.35 && (Math.abs(steer) > 0.42 || Math.abs(curveAhead) > 0.0021);
  const boost = car.frost > 0.55 && Math.abs(curveAhead) < 0.0016 && car.speed > 200;
  return {
    steer,
    throttle: car.speed < targetSpeed ? 1 : 0,
    brake: car.speed > targetSpeed + 26 ? 1 : 0,
    handbrake,
    boost,
  };
}

function cornerSpeedLimit(track, fromIdx, profile) {
  const latAccel = 250 + profile.skill * 130 + profile.aggression * 40;
  let limit = Infinity;
  for (let k = 2; k < BRAKE_LOOKAHEAD_SAMPLES; k += 2) {
    const s = sampleAt(track, fromIdx + k);
    const c = Math.abs(s.curv);
    if (c > 0.0004) limit = Math.min(limit, Math.sqrt(latAccel / c) + k * BRAKE_EARLY_BIAS);
  }
  return clamp(limit, 150, 560);
}

function averageCurvature(track, fromIdx, span) {
  let sum = 0;
  for (let k = 0; k < span; k += 3) sum += sampleAt(track, fromIdx + k).curv;
  return sum / Math.ceil(span / 3);
}

export function autopilotInput(car, track, cars) {
  return driveAi(car, track, cars, null, { skill: 0.96, aggression: 0.7, driftHappy: 0.6 });
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
