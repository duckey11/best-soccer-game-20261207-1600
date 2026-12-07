// Keyboard and mouse input: one shared state, no listeners leak.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: 640, mouseY: 400,
    clicks: [],
    pressed: new Set(),
  };
  const down = (e) => {
    input.keys.add(e.code);
    input.pressed.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  };
  const up = (e) => { input.keys.delete(e.code); };
  const move = (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
  };
  const click = (e) => { move(e); input.clicks.push({ x: input.mouseX, y: input.mouseY }); };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('click', click);
  input.consumePressed = (code) => {
    if (input.pressed.has(code)) { input.pressed.delete(code); return true; }
    return false;
  };
  input.consumeClick = () => input.clicks.shift() || null;
  input.axis = () => {
    // S is sprint, not down: down is ArrowDown only, up is W or ArrowUp.
    let x = 0; let y = 0;
    if (input.keys.has('ArrowLeft') || input.keys.has('KeyA')) x -= 1;
    if (input.keys.has('ArrowRight') || input.keys.has('KeyD')) x += 1;
    if (input.keys.has('ArrowUp') || input.keys.has('KeyW')) y -= 1;
    if (input.keys.has('ArrowDown')) y += 1;
    const len = Math.hypot(x, y) || 1;
    return { x: x / len, y: y / len, active: x !== 0 || y !== 0 };
  };
  return input;
}
