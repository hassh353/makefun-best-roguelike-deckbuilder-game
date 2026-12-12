// enemies.js — the things that nest in the tower: regular foes, elites, boss.
// Each enemy has a move list; battle.js asks chooseEnemyIntent() what it will
// do next turn, and that intent is shown above its head so the keeper can
// plan Block, Weak and kills around it. Nothing here touches the DOM.

/**
 * Move kinds: attack (amt, optional hits), block (amt), buff (str gained),
 * debuff (weak/vuln applied to the keeper), burnSelf is never used — foes
 * that buff make later intents scarier, which is the planning tension.
 */
export const ENEMY_DEFS = {
  sootMoth: {
    name: 'Soot Moth', icon: '🦋', hp: [18, 23], tier: 'normal',
    moves: [
      { kind: 'attack', amt: 7, weight: 3 },
      { kind: 'debuff', weak: 1, weight: 1 },
      { kind: 'attack', amt: 4, hits: 2, weight: 2 },
    ],
  },
  waxGolem: {
    name: 'Wax Golem', icon: '🕯️', hp: [30, 37], tier: 'normal',
    moves: [
      { kind: 'attack', amt: 8, weight: 3 },
      { kind: 'block', amt: 9, weight: 2 },
      { kind: 'buff', str: 2, weight: 1 },
    ],
  },
  ashRat: {
    name: 'Ash Rat', icon: '🐀', hp: [14, 19], tier: 'normal',
    moves: [
      { kind: 'attack', amt: 5, hits: 2, weight: 3 },
      { kind: 'attack', amt: 8, weight: 2 },
    ],
  },
  bellWraith: {
    name: 'Bell Wraith', icon: '👻', hp: [23, 29], tier: 'normal',
    moves: [
      { kind: 'attack', amt: 9, weight: 3 },
      { kind: 'debuff', vuln: 1, weight: 2 },
      { kind: 'block', amt: 7, weight: 1 },
    ],
  },
  coalImp: {
    name: 'Coal Imp', icon: '👺', hp: [17, 22], tier: 'normal',
    moves: [
      { kind: 'attack', amt: 6, weight: 2 },
      { kind: 'buff', str: 2, weight: 2 },
      { kind: 'attack', amt: 3, hits: 3, weight: 2 },
    ],
  },
  tarSpider: {
    name: 'Tar Spider', icon: '🕷️', hp: [21, 27], tier: 'normal',
    moves: [
      { kind: 'attack', amt: 8, weight: 3 },
      { kind: 'debuff', weak: 2, weight: 1 },
      { kind: 'block', amt: 6, weight: 1 },
    ],
  },
  mirrorMoth: {
    name: 'Mirror Moth', icon: '🪞', hp: [25, 32], tier: 'normal',
    moves: [
      { kind: 'block', amt: 10, weight: 2 },
      { kind: 'attack', amt: 10, weight: 3 },
      { kind: 'debuff', vuln: 2, weight: 1 },
    ],
  },
  furnaceHound: {
    name: 'Furnace Hound', icon: '🐺', hp: [26, 33], tier: 'normal',
    moves: [
      { kind: 'attack', amt: 7, hits: 2, weight: 3 },
      { kind: 'attack', amt: 11, weight: 2 },
      { kind: 'buff', str: 1, weight: 1 },
    ],
  },

  // ---- elites: guard relics, hit like a dropped bell ----
  chimneyOgre: {
    name: 'Chimney Ogre', icon: '👹', hp: [68, 78], tier: 'elite',
    moves: [
      { kind: 'attack', amt: 13, weight: 3 },
      { kind: 'buff', str: 3, weight: 1 },
      { kind: 'attack', amt: 8, hits: 2, weight: 2 },
    ],
  },
  widowOfWicks: {
    name: 'Widow of Wicks', icon: '🕸️', hp: [58, 66], tier: 'elite',
    moves: [
      { kind: 'attack', amt: 6, hits: 3, weight: 3 },
      { kind: 'debuff', weak: 2, weight: 1 },
      { kind: 'block', amt: 12, weight: 1 },
      { kind: 'attack', amt: 12, weight: 2 },
    ],
  },

  // ---- boss: the last keeper, who never let the flame rest ----
  drownedKeeper: {
    name: 'The Drowned Keeper', icon: '🧙', hp: [132, 132], tier: 'boss',
    moves: [
      { kind: 'attack', amt: 12, weight: 3 },
      { kind: 'attack', amt: 6, hits: 3, weight: 2 },
      { kind: 'buff', str: 2, weight: 1 },
      { kind: 'debuff', vuln: 2, weight: 1 },
      { kind: 'block', amt: 14, weight: 1 },
    ],
  },
};

let nextEnemyId = 1;

/** Spawn one enemy instance, scaled a little by how high the floor is. */
export function makeEnemy(defId, rng, floor = 1) {
  const def = ENEMY_DEFS[defId];
  const scale = 1 + Math.max(0, floor - 1) * 0.035;
  const hp = Math.round(rng.int(def.hp[0], def.hp[1]) * scale);
  return {
    uid: nextEnemyId++,
    defId,
    name: def.name,
    icon: def.icon,
    tier: def.tier,
    hp,
    maxHp: hp,
    block: 0,
    str: 0,
    vuln: 0,
    weak: 0,
    burn: 0,
    intent: null,
    lastMoveKind: null,
    sameMoveStreak: 0,
  };
}

/**
 * Pick the enemy's next move. Avoids repeating the same kind three times in
 * a row so intents stay readable and fights keep changing shape.
 */
export function chooseEnemyIntent(enemy, rng) {
  const def = ENEMY_DEFS[enemy.defId];
  let moves = def.moves;
  if (enemy.sameMoveStreak >= 2) {
    const filtered = moves.filter((m) => m.kind !== enemy.lastMoveKind);
    if (filtered.length) moves = filtered;
  }
  const move = rng.weighted(moves.map((m) => ({ item: m, weight: m.weight || 1 })));
  if (move.kind === enemy.lastMoveKind) enemy.sameMoveStreak += 1;
  else enemy.sameMoveStreak = 1;
  enemy.lastMoveKind = move.kind;
  enemy.intent = { ...move };
  return enemy.intent;
}

/** Human-readable intent label, e.g. "⚔️ 8×2" or "🛡️ Block". */
export function intentLabel(enemy) {
  const move = enemy.intent;
  if (!move) return '…';
  if (move.kind === 'attack') {
    const perHit = Math.max(0, move.amt + enemy.str);
    const shown = enemy.weak > 0 ? Math.floor(perHit * 0.75) : perHit;
    return move.hits > 1 ? `⚔️ ${shown}×${move.hits}` : `⚔️ ${shown}`;
  }
  if (move.kind === 'block') return '🛡️ Block';
  if (move.kind === 'buff') return '💪 Buff';
  if (move.kind === 'debuff') return move.vuln ? '🎯 Vulnerable' : '🌀 Weak';
  return '…';
}

/** Total incoming damage if this intent is an attack (for planning UI). */
export function intentDamage(enemy) {
  const move = enemy.intent;
  if (!move || move.kind !== 'attack') return 0;
  let perHit = Math.max(0, move.amt + enemy.str);
  if (enemy.weak > 0) perHit = Math.floor(perHit * 0.75);
  return perHit * (move.hits || 1);
}

/** Which enemies guard a room of this type on this floor. */
export function encounterForRoom(roomType, rng, floor) {
  const normals = Object.keys(ENEMY_DEFS).filter((id) => ENEMY_DEFS[id].tier === 'normal');
  if (roomType === 'boss') return ['drownedKeeper'];
  if (roomType === 'elite') {
    const elites = Object.keys(ENEMY_DEFS).filter((id) => ENEMY_DEFS[id].tier === 'elite');
    return [rng.pick(elites)];
  }
  // Early floors are gentle (1 foe), later floors swarm (up to 3).
  const count = floor <= 1 ? 1 : rng.weighted([
    { item: 1, weight: floor < 4 ? 5 : 2 },
    { item: 2, weight: 5 },
    { item: 3, weight: floor < 5 ? 0 : 2 },
  ]);
  const group = [];
  for (let i = 0; i < count; i++) group.push(rng.pick(normals));
  return group;
}
