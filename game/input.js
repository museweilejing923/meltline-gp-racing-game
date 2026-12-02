// Keyboard and mouse input for Meltline GP. Arrows or WASD steer and drive,
// Space is the handbrake for drifting, Shift releases frost boost. The mouse
// steers by moving left or right of centre, left button accelerates and the
// right button brakes, so the game plays with either hand or both.

export function createInput(canvas) {
  const state = {
    keys: new Set(),
    mouseX: 640,
    mouseY: 360,
    mouseDown: false,
    rightDown: false,
    clicked: null,
    pressed: new Set(),
  };
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) state.pressed.add(e.code);
    state.keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => state.keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const p = toLogical(canvas, e);
    state.mouseX = p.x;
    state.mouseY = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toLogical(canvas, e);
    state.mouseX = p.x;
    state.mouseY = p.y;
    if (e.button === 0) { state.mouseDown = true; state.clicked = p; }
    if (e.button === 2) state.rightDown = true;
  });
  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) state.mouseDown = false;
    if (e.button === 2) state.rightDown = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return state;
}

function toLogical(canvas, e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * 1280,
    y: ((e.clientY - r.top) / r.height) * 720,
  };
}

export function readDriveInput(state) {
  const k = state.keys;
  let steer = 0;
  if (k.has('ArrowLeft') || k.has('KeyA')) steer -= 1;
  if (k.has('ArrowRight') || k.has('KeyD')) steer += 1;
  if (steer === 0 && (state.mouseDown || state.rightDown)) {
    steer = clamp((state.mouseX - 640) / 220, -1, 1);
  }
  return {
    steer,
    throttle: k.has('ArrowUp') || k.has('KeyW') || state.mouseDown ? 1 : 0,
    brake: k.has('ArrowDown') || k.has('KeyS') || state.rightDown ? 1 : 0,
    handbrake: k.has('Space'),
    boost: k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyF'),
  };
}

export function takeClick(state) {
  const c = state.clicked;
  state.clicked = null;
  return c;
}

export function takePress(state, code) {
  if (!state.pressed.has(code)) return false;
  state.pressed.delete(code);
  return true;
}

export function clearFramePresses(state) {
  state.pressed.clear();
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
