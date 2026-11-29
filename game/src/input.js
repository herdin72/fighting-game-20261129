// Keyboard input for two players on one keyboard, plus the menu keys.
// Player 1: A/D move, W jump, S block, F jab, G kick, F+G special.
// Player 2: arrows move/jump/block, K jab, L kick, K+L special.
// Enter confirms, R rematches, P or Escape pauses. Edge presses (jab,
// kick, jump, special) are reported once, then cleared when the game
// consumes them, so holding a key never auto-repeats an attack.

export const ACTION_CONFIRM = 1;
export const ACTION_RESTART = 2;
export const ACTION_PAUSE = 4;

const P1_KEYS = {
  KeyA: 'left', KeyD: 'right', KeyW: 'jump', KeyS: 'block',
  KeyF: 'jab', KeyG: 'kick',
};
const P2_KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'block',
  KeyK: 'jab', KeyL: 'kick',
};

function emptyInput() {
  return { left: false, right: false, jump: false, block: false, jab: false, kick: false, special: false };
}

export function createInput() {
  const held1 = new Set();
  const held2 = new Set();
  const edge1 = new Set();
  const edge2 = new Set();
  let actions = 0;

  function onKeyDown(event) {
    if (P1_KEYS[event.code] || P2_KEYS[event.code] || event.code === 'Enter' || event.code === 'KeyR' || event.code === 'KeyP' || event.code === 'Escape') {
      event.preventDefault();
    }
    if (event.repeat) return;
    const p1 = P1_KEYS[event.code];
    const p2 = P2_KEYS[event.code];
    if (p1) {
      held1.add(p1);
      edge1.add(p1);
    } else if (p2) {
      held2.add(p2);
      edge2.add(p2);
    } else if (event.code === 'Enter') actions |= ACTION_CONFIRM;
    else if (event.code === 'KeyR') actions |= ACTION_RESTART;
    else if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
  }

  function onKeyUp(event) {
    const p1 = P1_KEYS[event.code];
    const p2 = P2_KEYS[event.code];
    if (p1) held1.delete(p1);
    if (p2) held2.delete(p2);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  /** Read both players' inputs for this step and clear the edge presses. */
  function read() {
    const out = [emptyInput(), emptyInput()];
    const held = [held1, held2];
    const edge = [edge1, edge2];
    for (let i = 0; i < 2; i++) {
      const o = out[i];
      o.left = held[i].has('left');
      o.right = held[i].has('right');
      o.block = held[i].has('block');
      o.jump = edge[i].has('jump');
      o.jab = edge[i].has('jab');
      o.kick = edge[i].has('kick');
      // Special: jab and kick together — either pressed while the other is held.
      o.special =
        (edge[i].has('jab') && held[i].has('kick')) ||
        (edge[i].has('kick') && held[i].has('jab')) ||
        (edge[i].has('jab') && edge[i].has('kick'));
      if (o.special) {
        o.jab = false;
        o.kick = false;
      }
      edge[i].clear();
    }
    return out;
  }

  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { read, takeActions };
}
