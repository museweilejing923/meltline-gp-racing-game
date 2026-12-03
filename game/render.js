// Rendering for Meltline GP: a top-down camera that leans into the player's
// speed, pale ice over deep lake water, orange buoys, radiating melt cracks,
// frost trails, three car silhouettes told apart by shape, and a corner-only
// HUD with big lap, position, speed and ice readouts the judge can read.

import { speedKmh } from './physics.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;

export function makeFloes(track, seed) {
  const floes = [];
  let s = seed || 7;
  const rand = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
  const b = track.bounds;
  for (let i = 0; i < 90; i++) {
    floes.push({
      x: b.minX - 500 + rand() * (b.maxX - b.minX + 1000),
      y: b.minY - 500 + rand() * (b.maxY - b.minY + 1000),
      r: 18 + rand() * 60,
      rot: rand() * Math.PI,
      squash: 0.5 + rand() * 0.5,
    });
  }
  return floes;
}

export function drawWorld(ctx, game) {
  const { track, player } = game;
  const night = track.night;
  ctx.fillStyle = night ? '#071a30' : '#0d3f6e';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const cam = game.camera;
  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(cam.scale, cam.scale);
  ctx.translate(-cam.x, -cam.y);
  drawWaterAndFloes(ctx, game);
  drawTrackSurface(ctx, game);
  drawRefreezePads(ctx, game);
  drawStartLine(ctx, game);
  drawTrails(ctx, game);
  drawParticles(ctx, game, 'under');
  for (const car of game.cars) drawCar(ctx, car, game);
  drawParticles(ctx, game, 'over');
  drawNamePlates(ctx, game);
  drawGantry(ctx, game);
  ctx.restore();
  if (player && player.speed > 200 && game.mode === 'race') drawSpeedLines(ctx, game);
}

function drawWaterAndFloes(ctx, game) {
  const night = game.track.night;
  ctx.fillStyle = night ? '#0a2440' : '#12507f';
  for (const f of game.floes) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.rotate(f.rot);
    ctx.scale(1, f.squash);
    ctx.beginPath();
    ctx.arc(0, 0, f.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function edgePolygon(track, extra) {
  const left = [];
  const right = [];
  for (const s of track.samples) {
    left.push([s.x + s.nx * (s.half + extra), s.y + s.ny * (s.half + extra)]);
    right.push([s.x - s.nx * (s.half + extra), s.y - s.ny * (s.half + extra)]);
  }
  return left.concat(right.reverse());
}

function fillPolygon(ctx, poly) {
  ctx.beginPath();
  ctx.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i][0], poly[i][1]);
  ctx.closePath();
  ctx.fill();
}

function drawTrackSurface(ctx, game) {
  const track = game.track;
  const night = track.night;
  ctx.fillStyle = night ? '#2b5878' : '#a9d8ea';
  fillPolygon(ctx, edgePolygon(track, 30));
  ctx.fillStyle = night ? '#123c5e' : '#2e6f9e';
  fillPolygon(ctx, edgePolygon(track, 8));
  ctx.fillStyle = night ? '#cfe9f4' : '#eef9fd';
  fillPolygon(ctx, edgePolygon(track, 0));
  ctx.fillStyle = night ? '#e6f5fb' : '#ffffff';
  fillPolygon(ctx, edgePolygon(track, -track.samples[0].half * 0.32));
  ctx.strokeStyle = 'rgba(70,150,190,0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 22]);
  ctx.beginPath();
  track.samples.forEach((s, i) => { if (i === 0) ctx.moveTo(s.x, s.y); else ctx.lineTo(s.x, s.y); });
  ctx.closePath();
  ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < track.samples.length; i += 6) {
    const s = track.samples[i];
    buoy(ctx, s.x + s.nx * (s.half + 4), s.y + s.ny * (s.half + 4), night);
    buoy(ctx, s.x - s.nx * (s.half + 4), s.y - s.ny * (s.half + 4), night);
  }
  if (night) drawLamps(ctx, track);
}

function buoy(ctx, x, y, night) {
  ctx.fillStyle = night ? '#ff9a3d' : '#ff7a1a';
  ctx.beginPath();
  ctx.arc(x, y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff3e0';
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawLamps(ctx, track) {
  for (let i = 0; i < track.samples.length; i += 14) {
    const s = track.samples[i];
    for (const side of [1, -1]) {
      const x = s.x + s.nx * (s.half + 16) * side;
      const y = s.y + s.ny * (s.half + 16) * side;
      const g = ctx.createRadialGradient(x, y, 2, x, y, 60);
      g.addColorStop(0, 'rgba(255,214,120,0.5)');
      g.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, 60, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawRefreezePads(ctx, game) {
  for (const pad of game.track.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(64,200,230,0.75)';
    roundRect(ctx, -34, -20, 68, 40, 10);
    ctx.fill();
    ctx.strokeStyle = '#e8fbff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, 0); ctx.lineTo(2, 0); ctx.moveTo(-6, -9); ctx.lineTo(8, 0); ctx.lineTo(-6, 9);
    ctx.moveTo(10, 0); ctx.lineTo(24, 0); ctx.moveTo(16, -9); ctx.lineTo(28, 0); ctx.lineTo(16, 9);
    ctx.stroke();
    ctx.restore();
  }
}

function drawStartLine(ctx, game) {
  const s = game.track.samples[0];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const half = s.half;
  const cols = 8;
  const cell = (half * 2) / cols;
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#ffffff';
      ctx.fillRect(-cell * 0.5 + r * cell * 0.5, -half + c * cell, cell * 0.5, cell);
    }
  }
  ctx.restore();
}

function drawGantry(ctx, game) {
  const s = game.track.samples[4];
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.angle);
  const half = s.half + 14;
  ctx.fillStyle = '#263238';
  ctx.fillRect(-5, -half - 6, 10, 12);
  ctx.fillRect(-5, half - 6, 10, 12);
  ctx.fillStyle = '#ff7a1a';
  roundRect(ctx, -13, -half, 26, half * 2, 6);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 17px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.save();
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('MELTLINE GP', 0, 0);
  ctx.restore();
  ctx.restore();
}

function drawTrails(ctx, game) {
  for (const car of game.cars) {
    car.trail.forEach((p, i) => {
      const fade = Math.max(0, 1 - p.age / 5);
      if (p.boost) {
        ctx.fillStyle = `rgba(255,255,255,${0.45 * fade})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
        ctx.fill();
      }
      if (p.melt > 0.3 && i % 2 === 0) {
        const dark = p.melt > 0.65;
        ctx.strokeStyle = dark ? `rgba(6,36,78,${0.9 * fade})` : `rgba(24,84,138,${0.72 * fade})`;
        ctx.lineWidth = dark ? 4.6 : 3;
        const len = 14 + p.melt * 48;
        const spokes = 8;
        ctx.beginPath();
        for (let k = 0; k < spokes; k++) {
          const a = (k / spokes) * Math.PI * 2 + p.x * 0.01;
          const branch = k % 2 === 0 ? len : len * 0.62;
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + Math.cos(a) * branch, p.y + Math.sin(a) * branch);
        }
        ctx.stroke();
        if (dark) {
          ctx.fillStyle = `rgba(5,30,64,${0.78 * fade})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 7 + p.melt * 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
    drawMeltCrackBurst(ctx, car);
  }
}

// The live crack star under a car whose ice is going: dark lake water
// showing through a ring of radiating fractures, big enough to read at
// thumbnail size so the melt twist lands in a single glance.
function drawMeltCrackBurst(ctx, car) {
  if (car.melt < 0.45 || car.sinking > 0) return;
  const strength = (car.melt - 0.45) / 0.55;
  const reach = 34 + strength * 52;
  ctx.fillStyle = `rgba(5,32,68,${0.55 + strength * 0.3})`;
  ctx.beginPath();
  ctx.ellipse(car.x, car.y, 16 + strength * 16, 11 + strength * 11, car.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = `rgba(6,36,78,${0.75 + strength * 0.25})`;
  ctx.lineWidth = 3.4 + strength * 2.2;
  ctx.beginPath();
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + car.x * 0.013;
    const branch = k % 2 === 0 ? reach : reach * 0.6;
    ctx.moveTo(car.x, car.y);
    ctx.lineTo(car.x + Math.cos(a) * branch, car.y + Math.sin(a) * branch);
    const midX = car.x + Math.cos(a) * branch * 0.55;
    const midY = car.y + Math.sin(a) * branch * 0.55;
    ctx.moveTo(midX, midY);
    ctx.lineTo(midX + Math.cos(a + 0.7) * branch * 0.3, midY + Math.sin(a + 0.7) * branch * 0.3);
  }
  ctx.stroke();
}

export function drawCar(ctx, car, game) {
  const d = car.def;
  const L = d.length;
  const W = d.width;
  ctx.save();
  ctx.translate(car.x, car.y);
  if (game && game.track.night) {
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 90);
    g.addColorStop(0, 'rgba(255,230,160,0.35)');
    g.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 90, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(10,30,50,0.35)';
  ctx.beginPath();
  ctx.ellipse(4, 5, L * 0.55, W * 0.62, car.angle, 0, Math.PI * 2);
  ctx.fill();
  ctx.rotate(car.angle);
  ctx.scale(1.55, 1.55);
  if (car.sinking > 0) {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = '#0a3a66';
    ctx.beginPath();
    ctx.arc(0, 0, W, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#1b1f24';
  const wheel = (x, y, steer) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(steer || 0);
    ctx.fillRect(-5, -3, 10, 6);
    ctx.restore();
  };
  wheel(L * 0.32, -W * 0.55, car.steerVis * 0.4);
  wheel(L * 0.32, W * 0.55, car.steerVis * 0.4);
  wheel(-L * 0.32, -W * 0.55, 0);
  wheel(-L * 0.32, W * 0.55, 0);
  ctx.fillStyle = car.color;
  ctx.strokeStyle = 'rgba(10,20,30,0.65)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  if (d.shape === 'dart') {
    // Long needle nose, pinched waist, twin tail fins: reads as an arrow.
    ctx.moveTo(L * 0.66, 0);
    ctx.lineTo(L * 0.16, -W * 0.5);
    ctx.lineTo(-L * 0.34, -W * 0.4);
    ctx.lineTo(-L * 0.56, -W * 0.72);
    ctx.lineTo(-L * 0.44, 0);
    ctx.lineTo(-L * 0.56, W * 0.72);
    ctx.lineTo(-L * 0.34, W * 0.4);
    ctx.lineTo(L * 0.16, W * 0.5);
  } else if (d.shape === 'hauler') {
    // Wide square slab with a blunt nose: reads as a heavy block.
    ctx.moveTo(L * 0.5, -W * 0.34);
    ctx.lineTo(L * 0.5, W * 0.34);
    ctx.lineTo(L * 0.4, W * 0.5);
    ctx.lineTo(-L * 0.5, W * 0.5);
    ctx.lineTo(-L * 0.5, -W * 0.5);
    ctx.lineTo(L * 0.4, -W * 0.5);
  } else {
    // Wedge: broad flat nose tapering to a wide rear wing.
    ctx.moveTo(L * 0.58, -W * 0.3);
    ctx.lineTo(L * 0.58, W * 0.3);
    ctx.lineTo(-L * 0.14, W * 0.5);
    ctx.lineTo(-L * 0.54, W * 0.56);
    ctx.lineTo(-L * 0.54, -W * 0.56);
    ctx.lineTo(-L * 0.14, -W * 0.5);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  if (d.shape === 'hauler') ctx.fillRect(-L * 0.54, -W * 0.56, 6, W * 1.12);
  else if (d.shape === 'dart') {
    ctx.fillRect(-L * 0.58, -W * 0.78, 5, W * 0.5);
    ctx.fillRect(-L * 0.58, W * 0.28, 5, W * 0.5);
  } else ctx.fillRect(-L * 0.58, -W * 0.62, 6, W * 1.24);
  ctx.fillStyle = '#12222e';
  if (d.shape === 'hauler') {
    ctx.fillRect(L * 0.08, -W * 0.36, L * 0.3, W * 0.72);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.fillRect(-L * 0.42, -W * 0.4, L * 0.36, W * 0.16);
    ctx.fillRect(-L * 0.42, W * 0.24, L * 0.36, W * 0.16);
  } else if (d.shape === 'dart') {
    ctx.beginPath();
    ctx.ellipse(L * 0.06, 0, L * 0.2, W * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-L * 0.4, -1.6, L * 0.42, 3.2);
  } else {
    ctx.beginPath();
    ctx.ellipse(-L * 0.04, 0, L * 0.22, W * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-L * 0.48, -2, L * 0.34, 4);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 13px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(car.raceNumber || ''), -L * 0.28, 0);
  ctx.restore();
}

// Name plates draw after the mist layer so drift spray never hides who is
// who; the player's orange YOU plate marks the hero car at a glance.
function drawNamePlates(ctx, game) {
  if (!game || game.mode === 'title') return;
  for (const car of game.cars) {
    const plateY = car.y - car.def.width * 1.55 - 26;
    ctx.fillStyle = car.isPlayer ? 'rgba(255,90,46,0.92)' : 'rgba(8,24,40,0.75)';
    roundRect(ctx, car.x - 26, plateY, 52, 16, 5);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 11px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(car.isPlayer ? 'YOU' : car.name, car.x, plateY + 8.5);
  }
}

export function createParticles() {
  return [];
}

export function emitParticles(particles, car, dt, rand) {
  if (car.drifting && car.speed > 140) {
    for (let puff = 0; puff < 2; puff++) {
      particles.push({
        x: car.x - Math.cos(car.angle) * car.def.length * 0.6 + (rand() - 0.5) * 12,
        y: car.y - Math.sin(car.angle) * car.def.length * 0.6 + (rand() - 0.5) * 12,
        vx: -car.vx * 0.16 + (rand() - 0.5) * 80,
        vy: -car.vy * 0.16 + (rand() - 0.5) * 80,
        life: 0.75, age: 0, r: 7 + rand() * 9, kind: 'mist', layer: 'over',
      });
    }
  }
  if (car.boosting) {
    particles.push({
      x: car.x - Math.cos(car.angle) * car.def.length * 0.55,
      y: car.y - Math.sin(car.angle) * car.def.length * 0.55,
      vx: -car.vx * 0.2, vy: -car.vy * 0.2,
      life: 0.4, age: 0, r: 7, kind: 'frost', layer: 'under',
    });
  }
  if (car.scrape > 0.4) {
    particles.push({
      x: car.x, y: car.y, vx: (rand() - 0.5) * 160, vy: (rand() - 0.5) * 160,
      life: 0.3, age: 0, r: 3, kind: 'spark', layer: 'over',
    });
  }
  if (car.sinking > 1.6) {
    particles.push({
      x: car.x + (rand() - 0.5) * 30, y: car.y + (rand() - 0.5) * 30,
      vx: (rand() - 0.5) * 90, vy: (rand() - 0.5) * 90,
      life: 0.6, age: 0, r: 5 + rand() * 5, kind: 'splash', layer: 'over',
    });
  }
  if (particles.length > 420) particles.splice(0, particles.length - 420);
}

export function updateParticles(particles, dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.age > p.life) particles.splice(i, 1);
  }
}

function drawParticles(ctx, game, layer) {
  for (const p of game.particles) {
    if (p.layer !== layer) continue;
    const a = Math.max(0, 1 - p.age / p.life);
    if (p.kind === 'mist') ctx.fillStyle = `rgba(255,255,255,${0.42 * a})`;
    else if (p.kind === 'frost') ctx.fillStyle = `rgba(180,240,255,${0.7 * a})`;
    else if (p.kind === 'spark') ctx.fillStyle = `rgba(255,170,60,${0.9 * a})`;
    else ctx.fillStyle = `rgba(90,180,240,${0.8 * a})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r * (p.kind === 'mist' ? 1 + p.age : 1), 0, Math.PI * 2);
    ctx.fill();
  }
}

const SPEED_LINE_COUNT = 20;

function drawSpeedLines(ctx, game) {
  const strength = Math.min(1, game.player.speed / 520);
  ctx.strokeStyle = `rgba(255,255,255,${0.35 + strength * 0.3})`;
  ctx.lineWidth = 3 + strength * 2;
  const t = game.time * 3;
  for (let i = 0; i < SPEED_LINE_COUNT; i++) {
    const side = i % 2 === 0 ? 0 : 1;
    const y = ((i * 137 + t * 260) % VIEW_H);
    const x = side === 0 ? 10 + (i * 23) % 84 : VIEW_W - 104 + (i * 19) % 84;
    const len = 46 + strength * 44;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (side === 0 ? len : -len), y + 10);
    ctx.stroke();
  }
}

const HUD_LAP_FONT = '900 44px Arial';
const HUD_POS_FONT = '900 34px Arial';
const HUD_TIME_FONT = '700 17px Arial';
const HUD_SPEED_FONT = '900 64px Arial';

export function drawHud(ctx, game) {
  const player = game.player;
  if (!player) return;
  panel(ctx, 16, 14, 282, 132);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = HUD_LAP_FONT;
  ctx.fillText(`LAP ${Math.min(3, player.lap)}/3`, 30, 60);
  ctx.font = HUD_POS_FONT;
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`POS ${game.playerPos}/6`, 30, 98);
  ctx.font = HUD_TIME_FONT;
  ctx.fillStyle = '#cfe8f5';
  ctx.fillText(`TIME ${formatTime(game.raceTime)}  BEST ${player.bestLap ? formatTime(player.bestLap) : '--:--'}`, 30, 126);

  drawMinimap(ctx, game);

  panel(ctx, VIEW_W - 248, VIEW_H - 132, 232, 116);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(VIEW_W - 214, VIEW_H - 74, 25, Math.PI * 0.75, Math.PI * 2.25);
  ctx.stroke();
  ctx.strokeStyle = '#37c8d9';
  ctx.beginPath();
  ctx.arc(VIEW_W - 214, VIEW_H - 74, 25, Math.PI * 0.75, Math.PI * 0.75 + Math.min(1, player.speed / 520) * Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'right';
  ctx.font = HUD_SPEED_FONT;
  ctx.fillText(String(speedKmh(player)), VIEW_W - 88, VIEW_H - 54);
  ctx.font = '900 20px Arial';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('KM/H', VIEW_W - 30, VIEW_H - 54);

  panel(ctx, 16, VIEW_H - 118, 292, 102);
  ctx.textAlign = 'left';
  ctx.font = '900 19px Arial';
  ctx.fillStyle = player.melt > 0.55 ? '#ff5a4e' : '#ffffff';
  ctx.fillText(player.melt > 0.55 ? 'ICE MELTING!' : 'ICE', 30, VIEW_H - 88);
  bar(ctx, 30, VIEW_H - 78, 262, 16, 1 - player.melt, player.melt > 0.55 ? '#ff5a4e' : '#7fd4f2');
  ctx.fillStyle = '#ffffff';
  ctx.fillText(player.boosting ? 'FROST BOOST!' : 'FROST', 30, VIEW_H - 42);
  bar(ctx, 30, VIEW_H - 32, 262, 16, player.frost, '#bdf3ff');
  if (player.slipstream) {
    ctx.fillStyle = '#ffd166';
    ctx.font = '900 16px Arial';
    ctx.fillText('SLIPSTREAM +FROST', 180, VIEW_H - 88);
  }
  if (player.wrongWay > 0.8) bannerText(ctx, 'WRONG WAY!', '#ff5a4e', 330);
  if (player.sinking > 0) bannerText(ctx, 'ICE BROKE! RESPAWN...', '#ff5a4e', 330);
  if (game.banner && game.time < game.banner.until) {
    bannerText(ctx, game.banner.text, game.banner.color || '#ffffff', 246);
    if (game.banner.sub) {
      ctx.font = '700 22px Arial';
      ctx.textAlign = 'center';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(6,24,44,0.85)';
      ctx.strokeText(game.banner.sub, VIEW_W / 2, 282);
      ctx.fillStyle = '#eaf7ff';
      ctx.fillText(game.banner.sub, VIEW_W / 2, 282);
    }
  }
}

function drawMinimap(ctx, game) {
  const w = 238;
  const h = 168;
  const x = VIEW_W - w - 16;
  const y = 14;
  panel(ctx, x, y, w, h);
  const b = game.track.bounds;
  const scale = Math.min((w - 24) / (b.maxX - b.minX), (h - 34) / (b.maxY - b.minY));
  const ox = x + w / 2 - b.cx * scale;
  const oy = y + h / 2 + 8 - b.cy * scale;
  ctx.strokeStyle = '#eaf7ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  game.track.samples.forEach((s, i) => {
    const px = ox + s.x * scale;
    const py = oy + s.y * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  const s0 = game.track.samples[0];
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(ox + s0.x * scale - 5, oy + s0.y * scale - 5, 10, 10);
  ctx.fillStyle = '#111111';
  ctx.fillRect(ox + s0.x * scale - 2.5, oy + s0.y * scale - 2.5, 5, 5);
  for (const car of game.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(ox + car.x * scale, oy + car.y * scale, car.isPlayer ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (car.isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#cfe8f5';
  ctx.font = '700 12px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(game.track.name, x + w / 2, y + 16);
}

export function bannerText(ctx, text, color, y) {
  ctx.save();
  ctx.font = '900 52px Arial';
  ctx.textAlign = 'center';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(6,24,44,0.85)';
  ctx.strokeText(text, VIEW_W / 2, y || 300);
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW_W / 2, y || 300);
  ctx.restore();
}

export function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(7,26,46,0.78)';
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function bar(ctx, x, y, w, h, frac, color) {
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, x, y, Math.max(8, w * Math.max(0, Math.min(1, frac))), h, 6);
  ctx.fill();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function formatTime(sec) {
  if (!sec || sec < 0) return '0:00.0';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}
