// cards.js — the Emberfall card pool: definitions, instances, upgrades.
// A card definition is pure data. battle.js interprets the effect fields
// (dmg, block, draw, burn, ...) so new cards are one line here, and combos
// come from cards that feed each other: Burn stacks, Block becomes damage,
// Exhausted cards pay out, Powers bend every later turn.

let nextInstanceId = 1;

/**
 * Field glossary (all optional except the basics):
 *  dmg/hits   attack damage per hit, number of hits
 *  aoe        hits every enemy instead of one target
 *  block      Block gained            draw     cards drawn
 *  energy     energy gained           heal     HP restored
 *  vuln/weak  status applied to target (or all enemies when aoe)
 *  burn       Burn stacks (damage at the start of the enemy turn)
 *  str/dex    Strength / Dexterity gained for the battle
 *  selfBlock  extra Block after attacking
 *  blockDmg   damage equal to your current Block
 *  burnBonus  +damage per Burn stack on the target
 *  doubleBurn double the target's Burn
 *  exhaust    card leaves the battle after use
 *  exhaustHand exhaust another random card in hand (synergy fuel)
 *  power      persistent effect key handled by battle.js
 *  up         field overrides when the card is upgraded (+)
 */
export const CARD_DEFS = {
  // ---- starter deck ----
  strike:   { name: 'Ember Strike', type: 'attack', rarity: 'starter', cost: 1, icon: '🔥', dmg: 6, up: { dmg: 9 },
              text: 'Deal 6 damage.' },
  guard:    { name: 'Lantern Guard', type: 'skill', rarity: 'starter', cost: 1, icon: '🛡️', block: 6, up: { block: 9 },
              text: 'Gain 6 Block.' },
  kindle:   { name: 'Kindle', type: 'skill', rarity: 'starter', cost: 0, icon: '🕯️', draw: 1, energy: 0, up: { draw: 2 },
              text: 'Draw 1 card.' },

  // ---- common attacks ----
  twinSpark:{ name: 'Twin Sparks', type: 'attack', rarity: 'common', cost: 1, icon: '✨', dmg: 4, hits: 2, up: { dmg: 5 },
              text: 'Deal 4 damage twice.' },
  ashCut:   { name: 'Ashen Cut', type: 'attack', rarity: 'common', cost: 1, icon: '🗡️', dmg: 5, vuln: 1, up: { dmg: 7, vuln: 2 },
              text: 'Deal 5 damage. Apply 1 Vulnerable.' },
  sootBite: { name: 'Soot Bite', type: 'attack', rarity: 'common', cost: 1, icon: '🦷', dmg: 4, burn: 2, up: { dmg: 6, burn: 3 },
              text: 'Deal 4 damage. Apply 2 Burn.' },
  cinderArc:{ name: 'Cinder Arc', type: 'attack', rarity: 'common', cost: 1, icon: '🌋', dmg: 5, aoe: true, up: { dmg: 7 },
              text: 'Deal 5 damage to ALL enemies.' },
  heavyBell:{ name: 'Heavy Bell', type: 'attack', rarity: 'common', cost: 2, icon: '🔔', dmg: 14, up: { dmg: 18 },
              text: 'Deal 14 damage.' },
  flareKick:{ name: 'Flare Kick', type: 'attack', rarity: 'common', cost: 0, icon: '🦶', dmg: 3, up: { dmg: 5 },
              text: 'Deal 3 damage.' },
  smokeJab: { name: 'Smoke Jab', type: 'attack', rarity: 'common', cost: 1, icon: '💨', dmg: 5, weak: 1, up: { dmg: 7, weak: 2 },
              text: 'Deal 5 damage. Apply 1 Weak.' },

  // ---- common skills ----
  oilSlick: { name: 'Oil Slick', type: 'skill', rarity: 'common', cost: 1, icon: '🛢️', burn: 3, up: { burn: 5 },
              text: 'Apply 3 Burn.' },
  brace:    { name: 'Brace the Door', type: 'skill', rarity: 'common', cost: 1, icon: '🚪', block: 8, up: { block: 11 },
              text: 'Gain 8 Block.' },
  deepBreath:{ name: 'Deep Breath', type: 'skill', rarity: 'common', cost: 0, icon: '🌬️', energy: 1, exhaust: true, up: { energy: 2 },
              text: 'Gain 1 Energy. Exhaust.' },
  survey:   { name: 'Survey the Stairs', type: 'skill', rarity: 'common', cost: 1, icon: '🔭', draw: 2, up: { draw: 3 },
              text: 'Draw 2 cards.' },
  waxCoat:  { name: 'Wax Coat', type: 'skill', rarity: 'common', cost: 1, icon: '🧥', block: 4, dex: 1, up: { block: 6, dex: 2 },
              text: 'Gain 4 Block and 1 Dexterity.' },
  stoke:    { name: 'Stoke the Fire', type: 'skill', rarity: 'common', cost: 1, icon: '🪵', str: 2, up: { str: 3 },
              text: 'Gain 2 Strength.' },
  bandage:  { name: 'Wick Bandage', type: 'skill', rarity: 'common', cost: 1, icon: '🩹', heal: 4, exhaust: true, up: { heal: 7 },
              text: 'Heal 4 HP. Exhaust.' },

  // ---- uncommon: the combo pieces ----
  bellows:  { name: 'Bellows', type: 'skill', rarity: 'uncommon', cost: 1, icon: '🎐', doubleBurn: true, up: { draw: 1 },
              text: "Double a foe's Burn." },
  backdraft:{ name: 'Backdraft', type: 'attack', rarity: 'uncommon', cost: 1, icon: '🌪️', dmg: 3, burnBonus: 2, up: { dmg: 5 },
              text: 'Deal 3 damage, +2 per Burn on the foe.' },
  shieldSlam:{ name: 'Lantern Slam', type: 'attack', rarity: 'uncommon', cost: 1, icon: '🏮', blockDmg: true, up: { cost: 0 },
              text: 'Deal damage equal to your Block.' },
  ironCurtain:{ name: 'Iron Curtain', type: 'skill', rarity: 'uncommon', cost: 2, icon: '🧱', block: 14, up: { block: 18 },
              text: 'Gain 14 Block.' },
  emberDance:{ name: 'Ember Dance', type: 'attack', rarity: 'uncommon', cost: 2, icon: '💃', dmg: 3, hits: 4, up: { dmg: 4 },
              text: 'Deal 3 damage 4 times.' },
  secondWind:{ name: 'Second Wind', type: 'skill', rarity: 'uncommon', cost: 1, icon: '🍃', exhaustHand: true, block: 3, perExhaustBlock: 4, up: { perExhaustBlock: 6 },
              text: 'Exhaust a random card in hand. Gain 3 Block, +4 per card Exhausted this battle.' },
  phoenixAsh:{ name: 'Phoenix Ash', type: 'skill', rarity: 'uncommon', cost: 1, icon: '🐦‍🔥', exhaustHand: true, draw: 2, energy: 1, up: { draw: 3 },
              text: 'Exhaust a random card in hand. Draw 2, gain 1 Energy.' },
  flashPowder:{ name: 'Flash Powder', type: 'skill', rarity: 'uncommon', cost: 0, icon: '💥', weak: 2, aoe: true, exhaust: true, up: { weak: 3 },
              text: 'Apply 2 Weak to ALL enemies. Exhaust.' },
  tarRain:  { name: 'Tar Rain', type: 'attack', rarity: 'uncommon', cost: 2, icon: '🌧️', dmg: 6, burn: 2, aoe: true, up: { dmg: 8, burn: 3 },
              text: 'Deal 6 damage and 2 Burn to ALL enemies.' },
  parry:    { name: 'Keeper’s Parry', type: 'attack', rarity: 'uncommon', cost: 1, icon: '🤺', dmg: 7, selfBlock: 5, up: { dmg: 9, selfBlock: 7 },
              text: 'Deal 7 damage. Gain 5 Block.' },

  // ---- powers: bend the rest of the battle ----
  brightFlame:{ name: 'Brighter Flame', type: 'power', rarity: 'uncommon', cost: 1, icon: '☀️', power: 'strengthPerTurn', up: { cost: 0 },
              text: 'Power: at the start of your turn, gain 1 Strength.' },
  oilLamp:  { name: 'Bottomless Oil', type: 'power', rarity: 'uncommon', cost: 2, icon: '🪔', power: 'energyPerTurn', up: { cost: 1 },
              text: 'Power: gain 1 extra Energy each turn.' },
  ashArmor: { name: 'Ashen Armor', type: 'power', rarity: 'uncommon', cost: 1, icon: '🦾', power: 'blockPerTurn', up: { cost: 0 },
              text: 'Power: at the start of your turn, gain 3 Block.' },
  wildfire: { name: 'Wildfire Heart', type: 'power', rarity: 'rare', cost: 2, icon: '❤️‍🔥', power: 'burnSpread', up: { cost: 1 },
              text: 'Power: Burn you apply also splashes 1 Burn to other foes.' },

  // ---- rare finishers ----
  nova:     { name: 'Keeper’s Nova', type: 'attack', rarity: 'rare', cost: 3, icon: '🌟', dmg: 16, aoe: true, exhaust: true, up: { dmg: 21 },
              text: 'Deal 16 damage to ALL enemies. Exhaust.' },
  execution:{ name: 'Final Toll', type: 'attack', rarity: 'rare', cost: 2, icon: '⚰️', dmg: 10, vuln: 2, up: { dmg: 14 },
              text: 'Deal 10 damage. Apply 2 Vulnerable.' },
  inferno:  { name: 'Inferno Verse', type: 'skill', rarity: 'rare', cost: 2, icon: '📜', burn: 6, aoe: true, up: { burn: 9 },
              text: 'Apply 6 Burn to ALL enemies.' },
  fullSail: { name: 'Full Sail', type: 'skill', rarity: 'rare', cost: 0, icon: '⛵', draw: 3, energy: 1, exhaust: true, up: { draw: 4 },
              text: 'Draw 3 cards, gain 1 Energy. Exhaust.' },
};

/** Card ids offered as battle rewards / in shops (everything but starters). */
export const REWARD_POOL = Object.keys(CARD_DEFS).filter(
  (id) => CARD_DEFS[id].rarity !== 'starter',
);

/** The deck every keeper starts the climb with: 5 strikes, 4 guards, 1 kindle. */
export function starterDeckIds() {
  return [
    'strike', 'strike', 'strike', 'strike', 'strike',
    'guard', 'guard', 'guard', 'guard',
    'kindle',
  ];
}

/** Create one physical card instance of a definition. */
export function makeCardInstance(defId, upgraded = false) {
  return { uid: nextInstanceId++, defId, upgraded: !!upgraded };
}

/** Effective definition of an instance, with upgrade overrides applied. */
export function cardDef(instance) {
  const base = CARD_DEFS[instance.defId];
  if (!instance.upgraded || !base.up) return base;
  return { ...base, ...base.up };
}

/** Display name, with a + suffix once upgraded. */
export function cardDisplayName(instance) {
  const def = CARD_DEFS[instance.defId];
  return instance.upgraded ? `${def.name}+` : def.name;
}

/** Does this card need the player to pick one enemy target? */
export function cardNeedsTarget(instance) {
  const def = cardDef(instance);
  if (def.aoe) return false;
  return !!(def.dmg || def.blockDmg || def.burnBonus || def.doubleBurn ||
            (def.burn && def.type !== 'power') || def.vuln || def.weak);
}

/** Roll one reward card id, weighted by rarity (rare stays special). */
export function rollRewardCardId(rng, eliteBonus = false) {
  const rarity = rng.weighted([
    { item: 'common', weight: eliteBonus ? 45 : 62 },
    { item: 'uncommon', weight: eliteBonus ? 40 : 30 },
    { item: 'rare', weight: eliteBonus ? 15 : 8 },
  ]);
  const pool = REWARD_POOL.filter((id) => CARD_DEFS[id].rarity === rarity);
  return rng.pick(pool.length ? pool : REWARD_POOL);
}

/** Shop price in gold for a card id. */
export function cardPrice(defId) {
  const rarity = CARD_DEFS[defId].rarity;
  return rarity === 'rare' ? 150 : rarity === 'uncommon' ? 95 : 55;
}
