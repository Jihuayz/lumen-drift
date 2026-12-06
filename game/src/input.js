// Input: keyboard and mouse, read fresh every frame.
// The game never asks the page for anything else: no gamepad, no touch, no network.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_SCAN = 4;
export const ACTION_RESTART = 8;

/** Keys that steer, by the browser's `code` for the key. */
const TURN_LEFT = new Set(['ArrowLeft', 'KeyA']);
const TURN_RIGHT = new Set(['ArrowRight', 'KeyD']);
const THRUST = new Set(['ArrowUp', 'KeyW']);
const BRAKE = new Set(['ArrowDown', 'KeyS']);
const SCAN_KEYS = new Set(['KeyE', 'Space']);
const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const RESTART_KEYS = new Set(['KeyR']);
const MUTE_KEYS = new Set(['KeyM']);

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  let mouse = { x: 0, y: 0, clicked: false, down: false };

  function onKeyDown(event) {
    if (TURN_LEFT.has(event.code) || TURN_RIGHT.has(event.code) || THRUST.has(event.code) || BRAKE.has(event.code) || SCAN_KEYS.has(event.code)) {
      event.preventDefault();
    }
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
  }

  function onKeyUp(event) {
    held.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    mouse.down = true;
    mouse.clicked = true;
  }

  function onMouseUp() {
    mouse.down = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  /** -1 left, 0 straight, 1 right, from whatever steering keys are held. */
  function turn() {
    const left = [...TURN_LEFT].some((code) => held.has(code));
    const right = [...TURN_RIGHT].some((code) => held.has(code));
    if (left && !right) return -1;
    if (right && !left) return 1;
    return 0;
  }

  /** The flight controls for this frame: steering, thrust, brake and scan. */
  function controls() {
    const thrust = [...THRUST].some((code) => held.has(code));
    const brake = [...BRAKE].some((code) => held.has(code));
    const scan = [...SCAN_KEYS].some((code) => held.has(code));
    return { turn: turn(), thrust, brake, scan };
  }

  /** One-shot actions pressed since the last read: confirm, pause, scan, restart, mute. */
  function takeActions() {
    let actions = 0;
    for (const code of pressed) {
      if (CONFIRM_KEYS.has(code)) actions |= ACTION_CONFIRM;
      if (PAUSE_KEYS.has(code)) actions |= ACTION_PAUSE;
      if (SCAN_KEYS.has(code)) actions |= ACTION_SCAN;
      if (RESTART_KEYS.has(code)) actions |= ACTION_RESTART;
      if (MUTE_KEYS.has(code)) actions |= 16;
    }
    pressed.clear();
    return actions;
  }

  /** The mouse position in canvas pixels, and whether it was clicked since the last read. */
  function takeMouse() {
    const result = { x: mouse.x, y: mouse.y, clicked: mouse.clicked, down: mouse.down };
    mouse.clicked = false;
    return result;
  }

  return { controls, takeActions, takeMouse };
}
