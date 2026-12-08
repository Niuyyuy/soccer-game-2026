// Keyboard and mouse state, shared by the match loop.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    passPressed: false,
    shootPressed: false,
    restartPressed: false,
    startPressed: false,
    switchPressed: false, // Q cycles control to the next teammate
    click: null, // {x, y} in canvas pixels, consumed by the loop
    hover: { x: 0, y: 0 },
    anyKey: false,
  };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };

  function refresh() {
    input.up = input.keys.has('up');
    input.down = input.keys.has('down');
    input.left = input.keys.has('left');
    input.right = input.keys.has('right');
    input.sprint = input.keys.has('sprint');
  }

  window.addEventListener('keydown', (ev) => {
    const action = KEYMAP[ev.code];
    if (action) {
      input.keys.add(action);
      refresh();
      ev.preventDefault();
      return;
    }
    if (ev.code === 'Space') {
      input.passPressed = true;
      input.anyKey = true;
      ev.preventDefault();
    } else if (ev.code === 'KeyX' || ev.code === 'KeyK') {
      input.shootPressed = true;
      input.anyKey = true;
      ev.preventDefault();
    } else if (ev.code === 'KeyR') {
      input.restartPressed = true;
    } else if (ev.code === 'KeyQ') {
      input.switchPressed = true;
      input.anyKey = true;
    } else if (ev.code === 'Enter') {
      input.startPressed = true;
    }
  });

  window.addEventListener('keyup', (ev) => {
    const action = KEYMAP[ev.code];
    if (action) {
      input.keys.delete(action);
      refresh();
    }
  });

  // Losing the window must not leave a key stuck down.
  window.addEventListener('blur', () => {
    input.keys.clear();
    refresh();
  });

  function canvasPoint(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * canvas.width,
      y: ((ev.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('pointerdown', (ev) => {
    const p = canvasPoint(ev);
    input.click = p;
    input.anyKey = true;
  });
  canvas.addEventListener('pointermove', (ev) => {
    input.hover = canvasPoint(ev);
  });

  input.endFrame = function endFrame() {
    input.passPressed = false;
    input.shootPressed = false;
    input.restartPressed = false;
    input.startPressed = false;
    input.switchPressed = false;
    input.click = null;
    input.anyKey = false;
  };

  return input;
}
