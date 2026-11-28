// Keyboard and pointer input. Held keys give a steering direction; dragging in a
// circle around the ring steers it the same way, at the speed the hand turns.
// One-shot presses (begin, pause, begin again) are queued as bit flags and taken
// once by the loop, so a press between two frames is never lost or counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);

export function createInput(target, centre) {
  let left = false;
  let right = false;
  let actions = 0;
  // The drag's angular speed, radians per second, eased toward still when the hand stops.
  let dragRate = 0;
  let dragging = false;
  let lastAngle = 0;
  let lastTime = 0;

  function angleOf(event) {
    const rect = target.getBoundingClientRect();
    return Math.atan2(event.clientY - (rect.top + centre.y), event.clientX - (rect.left + centre.x));
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    dragging = false;
  });

  target.addEventListener('pointerdown', (event) => {
    dragging = true;
    lastAngle = angleOf(event);
    lastTime = event.timeStamp;
    dragRate = 0;
    actions |= ACTION_CONFIRM;
  });
  target.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    const angle = angleOf(event);
    let delta = angle - lastAngle;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;
    const dt = Math.max(1, event.timeStamp - lastTime) / 1000;
    dragRate = delta / dt;
    lastAngle = angle;
    lastTime = event.timeStamp;
  });
  function endDrag() {
    dragging = false;
  }
  target.addEventListener('pointerup', endDrag);
  target.addEventListener('pointercancel', endDrag);

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** The drag's current angular speed, radians per second (0 when the hand is still). */
    dragRate() {
      return dragRate;
    },
    /** Let the drag's speed decay toward still; call once a step with the step length. */
    decayDrag(dt) {
      dragRate *= Math.max(0, 1 - 3.5 * dt);
      if (Math.abs(dragRate) < 0.005) dragRate = 0;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
