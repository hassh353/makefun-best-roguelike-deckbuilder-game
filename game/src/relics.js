// relics.js — permanent treasures of the tower.
// Relics drop from elites, events and the shop. Each one is a small rule
// change the keeper carries for the rest of the run; battle.js and state.js
// check for them by id at the moments named in their text.

export const RELIC_DEFS = {
  brassKey:    { name: 'Brass Stair Key', icon: '🗝️', price: 140,
                 text: 'Start each battle with 6 Block.' },
  oilFlask:    { name: 'Everfull Oil Flask', icon: '🧴', price: 150,
                 text: 'Draw 1 extra card on the first turn of each battle.' },
  emberHeart:  { name: 'Ember Heart', icon: '🫀', price: 160,
                 text: 'Gain +12 Max HP. Heal 12 HP now.' },
  whetstone:   { name: 'Whetstone Charm', icon: '🪨', price: 145,
                 text: 'Start each battle with 1 Strength.' },
  mothCloak:   { name: 'Moth Cloak', icon: '🧣', price: 135,
                 text: 'Start each battle with 1 Dexterity.' },
  ashPurse:    { name: 'Ash Purse', icon: '👛', price: 120,
                 text: 'Gain 35% more gold from battles.' },
  kindlingBox: { name: 'Kindling Box', icon: '📦', price: 150,
                 text: 'Burn you apply is increased by 1.' },
  secondBell:  { name: 'Second Bell', icon: '🛎️', price: 165,
                 text: 'Gain 1 Energy on the first turn of each battle.' },
  warmBlanket: { name: 'Warm Blanket', icon: '🛏️', price: 125,
                 text: 'Resting heals 50% more. Heal 6 HP after each battle.' },
  luckyWick:   { name: 'Lucky Wick', icon: '🍀', price: 130,
                 text: 'Shop prices are 25% lower.' },
};

/** Does the run currently hold this relic? */
export function runHasRelic(run, relicId) {
  return run.relics.includes(relicId);
}

/** Roll a relic the keeper does not own yet; null when the shelf is empty. */
export function rollNewRelic(run, rng) {
  const left = Object.keys(RELIC_DEFS).filter((id) => !run.relics.includes(id));
  return left.length ? rng.pick(left) : null;
}

/** Grant a relic, applying its immediate effect (Max HP, heal) at once. */
export function grantRelic(run, relicId) {
  if (!relicId || run.relics.includes(relicId)) return false;
  run.relics.push(relicId);
  if (relicId === 'emberHeart') {
    run.maxHp += 12;
    run.hp = Math.min(run.maxHp, run.hp + 12);
  }
  return true;
}

/** Price after the Lucky Wick discount, rounded to whole gold. */
export function shopPrice(run, basePrice) {
  return runHasRelic(run, 'luckyWick') ? Math.round(basePrice * 0.75) : basePrice;
}
