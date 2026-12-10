// Input: keyboard and pointer, both driving the same actions. The flippers
// answer the left and right halves of the table as well as their keys, and the
// plunger charges while Space (or the plunger itself) is held.
import { KEYS } from './config.js';

/**
 * Wire the canvas and the window to the game's actions. `hooks` carries:
 * onLeft(down), onRight(down), onLaunchStart(), onLaunchEnd(), onStart(),
 * onMute(). Returns the live held state and a detach function.
 */
export function createInput(canvas, hooks) {
  const held = { left: false, right: false, launch: false };

  function isLeft(code) {
    return KEYS.leftFlipper.includes(code);
  }
  function isRight(code) {
    return KEYS.rightFlipper.includes(code);
  }
  function isLaunch(code) {
    return KEYS.launch.includes(code);
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    if (isLeft(event.code)) {
      held.left = true;
      hooks.onLeft(true);
      event.preventDefault();
    } else if (isRight(event.code)) {
      held.right = true;
      hooks.onRight(true);
      event.preventDefault();
    } else if (isLaunch(event.code)) {
      held.launch = true;
      hooks.onLaunchStart();
      event.preventDefault();
    } else if (KEYS.start.includes(event.code)) {
      hooks.onStart();
    } else if (KEYS.mute.includes(event.code)) {
      hooks.onMute();
    }
  }

  function onKeyUp(event) {
    if (isLeft(event.code)) {
      held.left = false;
      hooks.onLeft(false);
    } else if (isRight(event.code)) {
      held.right = false;
      hooks.onRight(false);
    } else if (isLaunch(event.code)) {
      held.launch = false;
      hooks.onLaunchEnd();
    }
  }

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function onPointerDown(event) {
    const p = canvasPoint(event);
    // The plunger lane answers a press in its strip.
    if (p.x > 420 && p.y > 700) {
      held.launch = true;
      hooks.onLaunchStart();
      return;
    }
    if (p.x < 240) {
      held.left = true;
      hooks.onLeft(true);
    } else {
      held.right = true;
      hooks.onRight(true);
    }
    hooks.onStart();
  }

  function onPointerUp(event) {
    const p = canvasPoint(event);
    if (held.launch && p.x > 420) {
      held.launch = false;
      hooks.onLaunchEnd();
      return;
    }
    if (held.left) {
      held.left = false;
      hooks.onLeft(false);
    }
    if (held.right) {
      held.right = false;
      hooks.onRight(false);
    }
  }

  function onPointerCancel() {
    if (held.left) hooks.onLeft(false);
    if (held.right) hooks.onRight(false);
    if (held.launch) hooks.onLaunchEnd();
    held.left = false;
    held.right = false;
    held.launch = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerCancel);

  return {
    held,
    detach() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerCancel);
    },
  };
}
