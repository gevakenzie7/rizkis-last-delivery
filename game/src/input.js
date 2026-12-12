// Keyboard and mouse: arrows/WASD ride one alley at a time, clicking an
// alley rides the shortest known route to it, H asks a local, R restarts.
const KEY_DIRS = {
  arrowup: { x: 0, y: -1 },
  w: { x: 0, y: -1 },
  arrowdown: { x: 0, y: 1 },
  s: { x: 0, y: 1 },
  arrowleft: { x: -1, y: 0 },
  a: { x: -1, y: 0 },
  arrowright: { x: 1, y: 0 },
  d: { x: 1, y: 0 },
};

export function bindInput(handlers) {
  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (KEY_DIRS[key]) {
      event.preventDefault();
      handlers.onMove(KEY_DIRS[key]);
    } else if (key === "h") {
      handlers.onHint();
    } else if (key === "r") {
      handlers.onRestart();
    } else if (key === " " || key === "enter") {
      handlers.onConfirm();
    }
  });

  let touchStart = null;
  handlers.canvas.addEventListener("pointerdown", (event) => {
    touchStart = { x: event.clientX, y: event.clientY };
  });
  handlers.canvas.addEventListener("pointerup", (event) => {
    if (!touchStart) return;
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.hypot(dx, dy) > 36) {
      const dir = Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
      handlers.onMove(dir);
      return;
    }
    const rect = handlers.canvas.getBoundingClientRect();
    const scaleX = handlers.canvas.width / rect.width;
    const scaleY = handlers.canvas.height / rect.height;
    handlers.onClickTile((event.clientX - rect.left) * scaleX, (event.clientY - rect.top) * scaleY);
  });
}
