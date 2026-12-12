// fx.js — juice: floating damage numbers, screen shake, tiny WebAudio sounds.
// Everything is generated in code (no audio files, no network), and every
// effect is fire-and-forget so game logic never waits on animation.

let audioCtx = null;

/** Lazily create the audio context on first user gesture (browser rule). */
function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

/** One short synthesized blip: frequency glide + exponential decay. */
function blip(freqFrom, freqTo, seconds, type = 'sine', volume = 0.12) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), now + seconds);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

/** Sound vocabulary for battle events and UI clicks. */
export function playSound(kind) {
  switch (kind) {
    case 'hitEnemy': blip(220, 70, 0.16, 'square', 0.10); break;
    case 'hitKeeper': blip(140, 55, 0.22, 'sawtooth', 0.12); break;
    case 'blocked': blip(520, 380, 0.10, 'triangle', 0.10); break;
    case 'gainBlock': blip(330, 520, 0.12, 'triangle', 0.08); break;
    case 'draw': blip(700, 950, 0.06, 'sine', 0.05); break;
    case 'playCard': blip(440, 660, 0.08, 'triangle', 0.07); break;
    case 'burn': blip(180, 90, 0.25, 'sawtooth', 0.06); break;
    case 'heal': blip(520, 880, 0.25, 'sine', 0.09); break;
    case 'power': blip(392, 784, 0.3, 'triangle', 0.10); break;
    case 'enemyDown': blip(300, 40, 0.4, 'square', 0.12); break;
    case 'victory': [523, 659, 784, 1046].forEach((f, i) =>
      setTimeout(() => blip(f, f, 0.22, 'triangle', 0.11), i * 110)); break;
    case 'defeat': [392, 330, 262, 196].forEach((f, i) =>
      setTimeout(() => blip(f, f * 0.94, 0.3, 'sine', 0.11), i * 160)); break;
    case 'coin': blip(990, 1320, 0.12, 'square', 0.06); break;
    case 'click': blip(600, 700, 0.05, 'sine', 0.04); break;
    default: break;
  }
}

/**
 * Float a number or word up from an element's centre, then remove it.
 * `tone` picks the colour: damage, block, heal, burn, info.
 */
export function spawnFloater(anchorEl, text, tone = 'damage') {
  if (!anchorEl) return;
  const layer = document.getElementById('fx-layer');
  if (!layer) return;
  const rect = anchorEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `floater floater-${tone}`;
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2 + (Math.random() * 36 - 18)}px`;
  el.style.top = `${rect.top + rect.height * 0.25}px`;
  layer.appendChild(el);
  setTimeout(() => el.remove(), 1150);
}

/** Brief shake on an element that just got hit. */
export function shakeElement(el) {
  if (!el) return;
  el.classList.remove('shake');
  void el.offsetWidth; // restart the CSS animation
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 420);
}

/** Flash an element white-hot for a moment (hit feedback). */
export function flashElement(el) {
  if (!el) return;
  el.classList.remove('flash-hit');
  void el.offsetWidth;
  el.classList.add('flash-hit');
  setTimeout(() => el.classList.remove('flash-hit'), 380);
}
