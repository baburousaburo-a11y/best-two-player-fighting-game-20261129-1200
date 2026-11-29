// Keyboard input for two fighters sharing one keyboard, plus the menu keys.
// Keys are read as a held set every frame; edges (just pressed) are consumed once
// by takeActions so a single tap never fires twice.
import { KEYS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

/** The held state of one fighter's seven keys, as -1/0/1 movement plus buttons. */
function emptyPad() {
  return { move: 0, jump: false, block: false, punch: false, kick: false, special: false };
}

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const pads = [emptyPad(), emptyPad()];
  const maps = [KEYS.p1, KEYS.p2];
  const codeOf = new Map();
  for (let i = 0; i < 2; i += 1) {
    for (const [action, code] of Object.entries(maps[i])) codeOf.set(code, { player: i, action });
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    held.add(event.code);
    pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
  }
  function onKeyUp(event) {
    held.delete(event.code);
  }
  function onBlur() {
    held.clear();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointerdown', () => canvas.focus());
  canvas.tabIndex = 0;

  /** Refresh both pads from the held keys; call once per frame. */
  function poll() {
    for (let i = 0; i < 2; i += 1) {
      const map = maps[i];
      const pad = pads[i];
      pad.move = (held.has(map.right) ? 1 : 0) - (held.has(map.left) ? 1 : 0);
      pad.jump = held.has(map.jump);
      pad.block = held.has(map.block);
      pad.punch = pressed.has(map.punch);
      pad.kick = pressed.has(map.kick);
      pad.special = pressed.has(map.special);
    }
    pressed.clear();
  }

  /** Menu actions consumed this frame: Enter/Space confirms, P or Escape pauses, R restarts.
   * Only the menu keys are consumed here: the fighters' edge presses (punch, kick,
   * special) stay in the set for poll() to read later in the same frame. */
  function takeActions() {
    let actions = 0;
    if (pressed.has('Enter') || pressed.has('Space')) actions |= ACTION_CONFIRM;
    if (pressed.has('KeyP') || pressed.has('Escape')) actions |= ACTION_PAUSE;
    if (pressed.has('KeyR')) actions |= ACTION_RESTART;
    for (const code of ['Enter', 'Space', 'KeyP', 'Escape', 'KeyR']) pressed.delete(code);
    return actions;
  }

  return { pads, poll, takeActions };
}
