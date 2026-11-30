// Keyboard and mouse input for EMBERFALL: one object the game loop reads every
// frame, so movement, attacks and menu keys all come from the same place.
export function createInput(canvas) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    attackHeld: false,
    attackPressed: false,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    mouseClicked: false,
    wheelDelta: 0,
    pressedKeys: new Set(),
  };

  const keyMap = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    ShiftLeft: 'sprint',
    ShiftRight: 'sprint',
    Space: 'attackHeld',
  };

  window.addEventListener('keydown', (event) => {
    const field = keyMap[event.code];
    if (field) {
      input[field] = true;
      event.preventDefault();
    }
    if (event.code === 'Space') input.attackPressed = true;
    if (!event.repeat) input.pressedKeys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    const field = keyMap[event.code];
    if (field) input[field] = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input.sprint = false;
    input.attackHeld = false;
    input.mouseDown = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (event.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (event.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    input.mouseDown = true;
    input.mouseClicked = true;
    input.attackPressed = true;
  });
  canvas.addEventListener('mouseup', (event) => {
    if (event.button === 0) input.mouseDown = false;
  });
  canvas.addEventListener('wheel', (event) => {
    input.wheelDelta += Math.sign(event.deltaY);
    event.preventDefault();
  }, { passive: false });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** True once when `code` was pressed since the last frame; call from the loop. */
  input.wasPressed = function wasPressed(code) {
    return input.pressedKeys.has(code);
  };
  /** Clear the per-frame edges (pressed keys, clicks, wheel) after the loop reads them. */
  input.endFrame = function endFrame() {
    input.pressedKeys.clear();
    input.mouseClicked = false;
    input.attackPressed = false;
    input.wheelDelta = 0;
  };
  return input;
}
