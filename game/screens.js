// Title, countdown and results screens for Meltline GP. The title screen
// shows the whole circuit, three car cards told apart by silhouette and
// stats, and three track cards, so car and track choice read at a glance.

import { CAR_DEFS } from './physics.js';
import { VIEW_W, VIEW_H, panel, roundRect, drawCar, formatTime, bannerText } from './render.js';

export function drawTitleScreen(ctx, game) {
  ctx.fillStyle = 'rgba(5,20,38,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px Arial';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(6,24,44,0.9)';
  ctx.strokeText('MELTLINE GP', VIEW_W / 2, 104);
  ctx.fillText('MELTLINE GP', VIEW_W / 2, 104);
  ctx.font = '900 27px Arial';
  ctx.fillStyle = '#ffd166';
  ctx.fillText('SLOW DOWN AND THE ICE MELTS', VIEW_W / 2, 142);
  ctx.font = '700 19px Arial';
  ctx.fillStyle = '#eaf7ff';
  ctx.fillText('Brake early for corners. Drift to charge frost. Hit refreeze pads on the apex.', VIEW_W / 2, 172);

  const carY = 196;
  CAR_DEFS.forEach((def, i) => {
    const x = 150 + i * 340;
    const selected = game.selectedCar === i;
    panel(ctx, x, carY, 300, 196);
    if (selected) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      roundRect(ctx, x, carY, 300, 196, 14);
      ctx.stroke();
    }
    const preview = { def, color: i === game.selectedCar ? '#ff5a2e' : '#9fc6d8', x: x + 150, y: carY + 58, angle: -Math.PI / 2, steerVis: 0, sinking: 0, raceNumber: i + 1, isPlayer: true };
    drawCar(ctx, preview, null);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 26px Arial';
    ctx.fillText(def.name, x + 150, carY + 112);
    ctx.font = '700 13px Arial';
    ctx.fillStyle = '#cfe8f5';
    ctx.fillText(def.blurb, x + 150, carY + 132);
    statBar(ctx, x + 26, carY + 146, 'SPEED', def.topSpeed / 540);
    statBar(ctx, x + 26, carY + 164, 'ACCEL', def.accel / 290);
    statBar(ctx, x + 160, carY + 146, 'GRIP', def.grip / 8);
    statBar(ctx, x + 160, carY + 164, 'ICE SAFE', 1 - def.meltRate / 0.32);
  });

  const trackY = 412;
  game.tracks.forEach((track, i) => {
    const x = 150 + i * 340;
    const selected = game.selectedTrack === i;
    panel(ctx, x, trackY, 300, 150);
    if (selected) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 4;
      roundRect(ctx, x, trackY, 300, 150, 14);
      ctx.stroke();
    }
    drawTrackShape(ctx, track, x + 150, trackY + 62, 230, 92);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 19px Arial';
    ctx.fillText(track.name, x + 150, trackY + 126);
    ctx.font = '700 12px Arial';
    ctx.fillStyle = '#cfe8f5';
    ctx.fillText(track.tagline, x + 150, trackY + 143);
  });

  button(ctx, VIEW_W / 2 - 170, 584, 340, 58, 'START RACE  (ENTER)', '#ff7a1a');
  ctx.font = '700 16px Arial';
  ctx.fillStyle = '#eaf7ff';
  ctx.fillText('WASD / Arrows drive   SPACE drift   SHIFT frost boost   Mouse: move to steer, hold to accelerate', VIEW_W / 2, 676);
  ctx.fillText('3 laps - 6 cars - crawl and you fall through the ice', VIEW_W / 2, 700);
}

function statBar(ctx, x, y, label, frac) {
  ctx.fillStyle = '#cfe8f5';
  ctx.font = '700 10px Arial';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y + 9);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(x + 52, y, 62, 9);
  ctx.fillStyle = '#7fd4f2';
  ctx.fillRect(x + 52, y, 62 * Math.max(0, Math.min(1, frac)), 9);
  ctx.textAlign = 'center';
}

export function drawTrackShape(ctx, track, cx, cy, w, h) {
  const b = track.bounds;
  const scale = Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY));
  ctx.strokeStyle = '#eaf7ff';
  ctx.lineWidth = 4;
  ctx.beginPath();
  track.samples.forEach((s, i) => {
    const px = cx + (s.x - b.cx) * scale;
    const py = cy + (s.y - b.cy) * scale;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  const s0 = track.samples[0];
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(cx + (s0.x - b.cx) * scale, cy + (s0.y - b.cy) * scale, 4, 0, Math.PI * 2);
  ctx.fill();
}

export function drawCountdown(ctx, game) {
  const t = game.countdown;
  const lit = t > 2.2 ? 1 : t > 1.2 ? 2 : 3;
  panel(ctx, VIEW_W / 2 - 150, 84, 300, 92);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < lit ? '#ff3b30' : 'rgba(255,255,255,0.25)';
    ctx.beginPath();
    ctx.arc(VIEW_W / 2 - 70 + i * 70, 122, 24, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px Arial';
  ctx.textAlign = 'center';
  ctx.fillText(game.track.name, VIEW_W / 2, 166);
  bannerText(ctx, t > 0.15 ? String(Math.ceil(t)) : 'GO!', '#ffffff', 248);
}

export function drawResults(ctx, game) {
  ctx.fillStyle = 'rgba(5,20,38,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  panel(ctx, 290, 84, 700, 500);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 52px Arial';
  ctx.fillText('FINISH', VIEW_W / 2, 152);
  ctx.font = '700 20px Arial';
  ctx.fillStyle = '#eaf7ff';
  const you = game.standings.findIndex((c) => c.isPlayer) + 1;
  ctx.fillText(`YOU FINISHED P${you} - BEST LAP ${game.player.bestLap ? formatTime(game.player.bestLap) : '--:--'}`, VIEW_W / 2, 186);
  drawPodium(ctx, game);
  game.standings.forEach((car, i) => {
    const y = 330 + i * 34;
    ctx.fillStyle = car.isPlayer ? 'rgba(255,209,102,0.25)' : 'rgba(255,255,255,0.06)';
    roundRect(ctx, 340, y - 22, 600, 30, 7);
    ctx.fill();
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(368, y - 7, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 19px Arial';
    ctx.textAlign = 'left';
    ctx.fillText(`P${i + 1}  ${car.isPlayer ? 'YOU' : car.name}  ${car.def.name}`, 390, y);
    ctx.textAlign = 'right';
    ctx.fillText(car.finished ? formatTime(car.finishTime) : `LAP ${Math.min(3, car.lap)}`, 920, y);
    ctx.textAlign = 'center';
  });
  button(ctx, 360, 548, 250, 48, 'RACE AGAIN (R)', '#ff7a1a');
  button(ctx, 670, 548, 250, 48, 'TITLE (ESC)', '#2e6f9e');
}

function drawPodium(ctx, game) {
  const top = game.standings.slice(0, 3);
  const heights = [54, 78, 40];
  const order = [1, 0, 2];
  order.forEach((rank, slot) => {
    const car = top[rank];
    if (!car) return;
    const x = VIEW_W / 2 - 150 + slot * 104;
    const h = heights[slot];
    ctx.fillStyle = '#8fb8cc';
    ctx.fillRect(x, 300 - h, 92, h);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 20px Arial';
    ctx.fillText(`P${rank + 1}`, x + 46, 292 - h + 24);
    const preview = { def: car.def, color: car.color, x: x + 46, y: 300 - h - 18, angle: -Math.PI / 2, steerVis: 0, sinking: 0, raceNumber: car.raceNumber, isPlayer: true };
    drawCar(ctx, preview, null);
  });
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(5,20,38,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  bannerText(ctx, 'PAUSED', '#ffffff', 320);
  ctx.font = '700 20px Arial';
  ctx.fillStyle = '#eaf7ff';
  ctx.textAlign = 'center';
  ctx.fillText('P resume - R restart - ESC title', VIEW_W / 2, 360);
}

export function button(ctx, x, y, w, h, label, color) {
  ctx.fillStyle = color;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
}

export function titleHitRegions() {
  const regions = [];
  for (let i = 0; i < 3; i++) regions.push({ kind: 'car', index: i, x: 150 + i * 340, y: 196, w: 300, h: 196 });
  for (let i = 0; i < 3; i++) regions.push({ kind: 'track', index: i, x: 150 + i * 340, y: 412, w: 300, h: 150 });
  regions.push({ kind: 'start', x: VIEW_W / 2 - 170, y: 584, w: 340, h: 58 });
  return regions;
}

export function resultsHitRegions() {
  return [
    { kind: 'again', x: 360, y: 548, w: 250, h: 48 },
    { kind: 'title', x: 670, y: 548, w: 250, h: 48 },
  ];
}

export function hitTest(regions, p) {
  if (!p) return null;
  return regions.find((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) || null;
}
