// input.js — keyboard controls for Emberfall.
// Mouse is the primary way to play; the keyboard mirrors it for speed:
//   1–9  select / play the card in that hand slot
//   E or Space  end turn        M  view the map        D  view the deck
//   Esc  cancel selection / close overlays

/** Attach the keyboard listener; `handler(key)` decides what keys mean. */
export function attachKeyboard(handler) {
  window.addEventListener('keydown', (event) => {
    const tag = (event.target && event.target.tagName) || '';
    if (tag === 'INPUT' || tag === 'TEXTAREA') {
      if (event.key === 'Enter') handler('enter');
      return;
    }
    if (event.key === ' ') event.preventDefault(); // stop page scroll
    handler(event.key.toLowerCase());
  });
}

/** Hand slot index for a digit key, or -1 when the key is not a digit. */
export function handSlotForKey(key) {
  const n = Number.parseInt(key, 10);
  return Number.isInteger(n) && n >= 1 && n <= 9 ? n - 1 : -1;
}
