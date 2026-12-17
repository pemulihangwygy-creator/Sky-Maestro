// ============================================================
// SKY MAESTRO - Input (keyboard + pointer/touch drag)
// ============================================================
export const input = {
  keys: Object.create(null),
  // pointer drag (relative movement in game space)
  dragging: false,
  lastX: 0,
  lastY: 0,
  dx: 0,
  dy: 0,
  // absolute pointer position in game space (for UI-less canvas taps)
  px: -1,
  py: -1,
  tapped: false,
  bombRequested: false,
  escRequested: false,
};

let canvasRef = null;

export function gameCoords(clientX, clientY) {
  const c = canvasRef;
  if (!c) return { x: 0, y: 0 };
  const r = c.getBoundingClientRect();
  const sx = c.width / Math.max(1, r.width);
  const sy = c.height / Math.max(1, r.height);
  return { x: (clientX - r.left) * sx, y: (clientY - r.top) * sy };
}

export function initInput(canvas) {
  canvasRef = canvas;

  // ---- keyboard ----
  window.addEventListener('keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    input.keys[k] = true;
    if (k === ' ' || k === 'Spacebar') {
      input.bombRequested = true;
      e.preventDefault();
    }
    if (k === 'Escape') input.escRequested = true;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    input.keys[k] = false;
  });

  // ---- pointer (drag anywhere on the canvas) ----
  const onDown = (e) => {
    if (e.button === 2) return;
    const p = gameCoords(e.clientX, e.clientY);
    input.dragging = true;
    input.lastX = p.x;
    input.lastY = p.y;
    input.px = p.x;
    input.py = p.y;
    input.tapped = true;
  };
  const onMove = (e) => {
    const p = gameCoords(e.clientX, e.clientY);
    input.px = p.x;
    input.py = p.y;
    if (input.dragging) {
      input.dx += p.x - input.lastX;
      input.dy += p.y - input.lastY;
      input.lastX = p.x;
      input.lastY = p.y;
    }
  };
  const onUp = () => {
    input.dragging = false;
  };

  canvas.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  // touch: prevent page scroll while dragging on canvas
  canvas.addEventListener('touchmove', (e) => {
    if (input.dragging) e.preventDefault();
  }, { passive: false });
}

/** Movement axis from keyboard, magnitude <= 1 */
export function keyAxis() {
  let x = 0;
  let y = 0;
  const k = input.keys;
  if (k['a'] || k['arrowleft']) x -= 1;
  if (k['d'] || k['arrowright']) x += 1;
  if (k['w'] || k['arrowup']) y -= 1;
  if (k['s'] || k['arrowdown']) y += 1;
  if (x && y) { x *= 0.7071; y *= 0.7071; }
  return { x, y };
}

/** Consume one-frame flags (call once per frame after reading). */
export function consumeFlags() {
  const bomb = input.bombRequested;
  const esc = input.escRequested;
  const tap = input.tapped;
  input.bombRequested = false;
  input.escRequested = false;
  input.tapped = false;
  return { bomb, esc, tap };
}

export function resetDrag() {
  input.dx = 0;
  input.dy = 0;
}
