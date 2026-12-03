// Track geometry for Meltline GP: closed ice circuits built from control
// points. Each track is sampled into a dense centreline with tangents,
// normals and curvature, plus refreeze pads placed at corner apexes where
// the racing line rewards braking early and turning in on time.

export const TRACK_SAMPLES = 720;

export const TRACK_NAMES = ['FROZEN LAKE LOOP', 'GLACIER SWITCHBACKS', 'MIDNIGHT RINK'];

export function buildTrack(definition) {
  const points = definition.points;
  const samples = [];
  const count = points.length;
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const t = (i / TRACK_SAMPLES) * count;
    const k = Math.floor(t);
    const f = t - k;
    const p0 = points[(k + count - 1) % count];
    const p1 = points[k % count];
    const p2 = points[(k + 1) % count];
    const p3 = points[(k + 2) % count];
    samples.push({
      x: catmullRom(p0.x, p1.x, p2.x, p3.x, f),
      y: catmullRom(p0.y, p1.y, p2.y, p3.y, f),
    });
  }
  let length = 0;
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const a = samples[i];
    const b = samples[(i + 1) % TRACK_SAMPLES];
    a.seg = Math.hypot(b.x - a.x, b.y - a.y);
    a.s = length;
    length += a.seg;
  }
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const prev = samples[(i + TRACK_SAMPLES - 1) % TRACK_SAMPLES];
    const next = samples[(i + 1) % TRACK_SAMPLES];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const m = Math.hypot(dx, dy) || 1;
    samples[i].tx = dx / m;
    samples[i].ty = dy / m;
    samples[i].nx = -samples[i].ty;
    samples[i].ny = samples[i].tx;
    samples[i].angle = Math.atan2(samples[i].ty, samples[i].tx);
  }
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    const a = samples[(i + TRACK_SAMPLES - 6) % TRACK_SAMPLES];
    const b = samples[(i + 6) % TRACK_SAMPLES];
    samples[i].curv = wrapAngle(b.angle - a.angle) / Math.max(1, b.s - a.s + (b.s < a.s ? length : 0));
  }
  const track = {
    id: definition.id,
    name: definition.name,
    tagline: definition.tagline,
    night: Boolean(definition.night),
    samples,
    length,
    segLen: length / TRACK_SAMPLES,
    pads: placeRefreezePads(samples, definition),
    bounds: trackBounds(samples),
    hairpin: sharpestCorner(samples),
  };
  for (let i = 0; i < TRACK_SAMPLES; i++) {
    samples[i].half = halfWidthAt(track, definition, i / TRACK_SAMPLES);
  }
  return track;
}

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function wrapAngle(angle) {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}

function halfWidthAt(track, definition, frac) {
  let half = definition.halfWidth;
  for (const zone of definition.narrow || []) {
    const d = Math.min(Math.abs(frac - zone.at), 1 - Math.abs(frac - zone.at));
    if (d < zone.span) {
      const blend = 0.5 + 0.5 * Math.cos((d / zone.span) * Math.PI);
      half = half * (1 - blend) + zone.half * blend;
    }
  }
  return half;
}

function placeRefreezePads(samples, definition) {
  const pads = [];
  const wanted = definition.pads || 6;
  const ranked = samples
    .map((s, i) => ({ i, c: Math.abs(s.curv) }))
    .sort((a, b) => b.c - a.c);
  for (const cand of ranked) {
    if (pads.length >= wanted) break;
    if (pads.some((p) => Math.abs(p.idx - cand.i) < 70)) continue;
    const s = samples[cand.i];
    const inside = s.curv > 0 ? 1 : -1;
    pads.push({
      idx: cand.i,
      x: s.x + s.nx * inside * 18,
      y: s.y + s.ny * inside * 18,
      r: 46,
      angle: s.angle,
    });
  }
  return pads.sort((a, b) => a.idx - b.idx);
}

function sharpestCorner(samples) {
  let best = 0;
  for (let i = 1; i < samples.length; i++) {
    if (Math.abs(samples[i].curv) > Math.abs(samples[best].curv)) best = i;
  }
  return best;
}

function trackBounds(samples) {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of samples) {
    minX = Math.min(minX, s.x); minY = Math.min(minY, s.y);
    maxX = Math.max(maxX, s.x); maxY = Math.max(maxY, s.y);
  }
  return { minX, minY, maxX, maxY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

export function nearestSample(track, x, y, hint) {
  const n = track.samples.length;
  let best = hint || 0;
  let bestDist = Infinity;
  const window = hint === undefined ? n : 48;
  for (let k = -window; k <= window; k++) {
    const i = ((hint || 0) + k % n + n) % n;
    const s = track.samples[i];
    const d = (s.x - x) * (s.x - x) + (s.y - y) * (s.y - y);
    if (d < bestDist) { bestDist = d; best = i; }
  }
  if (hint !== undefined && bestDist > 260 * 260) return nearestSample(track, x, y, undefined);
  return best;
}

export function sampleAt(track, idxFloat) {
  const n = track.samples.length;
  const i = ((Math.floor(idxFloat) % n) + n) % n;
  const j = (i + 1) % n;
  const f = idxFloat - Math.floor(idxFloat);
  const a = track.samples[i];
  const b = track.samples[j];
  return {
    x: a.x + (b.x - a.x) * f,
    y: a.y + (b.y - a.y) * f,
    tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny,
    angle: a.angle, curv: a.curv, half: a.half, idx: i,
  };
}

function pts(list) {
  return list.map(([x, y]) => ({ x, y }));
}

function figureEightPoints() {
  const out = [];
  for (let i = 0; i < 16; i++) {
    const t = (i / 16) * Math.PI * 2;
    out.push({ x: 1350 + 980 * Math.sin(t), y: 850 + 620 * Math.sin(t) * Math.cos(t) * 1.55 });
  }
  return out;
}

export const TRACK_DEFS = [
  {
    id: 'lake',
    name: TRACK_NAMES[0],
    tagline: 'Kidney loop, one mean hairpin',
    halfWidth: 86,
    pads: 6,
    points: pts([
      [600, 1350], [1250, 1450], [1950, 1400], [2350, 1100], [2300, 650],
      [1950, 400], [1500, 480], [1150, 330], [950, 140], [650, 180],
      [520, 420], [700, 620], [450, 780], [300, 1050],
    ]),
  },
  {
    id: 'glacier',
    name: TRACK_NAMES[1],
    tagline: 'S-curves and narrow ice bridges',
    halfWidth: 80,
    pads: 7,
    narrow: [
      { at: 0.40, span: 0.055, half: 42 },
      { at: 0.66, span: 0.05, half: 44 },
    ],
    points: pts([
      [400, 1400], [1200, 1450], [2000, 1400], [2350, 1150], [2100, 950],
      [1500, 1000], [1000, 880], [600, 980], [350, 750], [600, 520],
      [1100, 420], [1600, 540], [2050, 380], [2350, 180], [1800, 150],
      [900, 180], [450, 400], [300, 800],
    ]),
  },
  {
    id: 'rink',
    name: TRACK_NAMES[2],
    tagline: 'Figure-eight under the lamps',
    halfWidth: 82,
    pads: 6,
    night: true,
    points: figureEightPoints(),
  },
];
