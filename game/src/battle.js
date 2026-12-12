// battle.js — turn-based combat: energy, hand, intents, statuses, combos.
// Pure logic with no DOM: the UI renders this state and plays back the
// `events` queue as floating numbers and sounds, and the headless tests
// drive whole battles through these same functions.

import { cardDef, cardDisplayName } from './cards.js';
import { chooseEnemyIntent, encounterForRoom, makeEnemy } from './enemies.js';
import { runHasRelic } from './relics.js';
import { healKeeper } from './state.js';

export const BASE_ENERGY = 3;
export const HAND_SIZE = 5;

/** Enemies still standing. */
export function aliveEnemies(battle) {
  return battle.enemies.filter((e) => e.hp > 0);
}

/** Append a line to the battle log (kept short; newest last). */
function logLine(battle, text) {
  battle.log.push(text);
  if (battle.log.length > 7) battle.log.shift();
}

/** Queue a visual/audio event for the UI to play back. */
function emit(battle, kind, data = {}) {
  battle.events.push({ kind, ...data });
}

/**
 * Start a battle for a room: shuffle the deck into a draw pile, spawn the
 * foes, apply relic openers, show first intents, draw the opening hand.
 */
export function startBattle(run, roomType, options = {}) {
  const enemyIds = options.enemyIds || encounterForRoom(roomType, run.rng, run.floor);
  const battle = {
    run,
    roomType,
    enemies: enemyIds.map((id) => makeEnemy(id, run.rng, run.floor)),
    drawPile: run.rng.shuffled([...run.deck]),
    hand: [],
    discardPile: [],
    exhaustPile: [],
    energy: BASE_ENERGY,
    turn: 0,
    player: { block: 0, str: 0, dex: 0, vuln: 0, weak: 0 },
    powers: {},
    exhaustedCount: 0,
    over: false,
    won: false,
    log: [],
    events: [],
  };
  if (options.foeStrength) for (const e of battle.enemies) e.str += options.foeStrength;
  if (runHasRelic(run, 'brassKey')) battle.player.block += 6;
  if (runHasRelic(run, 'whetstone')) battle.player.str += 1;
  if (runHasRelic(run, 'mothCloak')) battle.player.dex += 1;
  for (const enemy of battle.enemies) chooseEnemyIntent(enemy, run.rng);
  logLine(battle, battle.enemies.map((e) => e.name).join(' & ') + ' blocks the stairs!');
  beginPlayerTurn(battle, true);
  return battle;
}

/** Draw n cards, reshuffling the discard pile when the deck runs out. */
export function drawCards(battle, n) {
  for (let i = 0; i < n; i++) {
    if (battle.hand.length >= 10) return;
    if (!battle.drawPile.length) {
      if (!battle.discardPile.length) return;
      battle.drawPile = battle.run.rng.shuffled(battle.discardPile);
      battle.discardPile = [];
      logLine(battle, 'Discard pile shuffled back into the deck.');
    }
    battle.hand.push(battle.drawPile.pop());
    emit(battle, 'draw');
  }
}

/** Start of the keeper's turn: Block fades, Powers tick, energy refills. */
export function beginPlayerTurn(battle, first = false) {
  const run = battle.run;
  battle.turn += 1;
  if (!first) battle.player.block = 0;
  if (battle.powers.strengthPerTurn) battle.player.str += 1;
  if (battle.powers.blockPerTurn) battle.player.block += 3;
  battle.energy = BASE_ENERGY + (battle.powers.energyPerTurn ? 1 : 0);
  if (first && runHasRelic(run, 'secondBell')) battle.energy += 1;
  const draw = HAND_SIZE + (first && runHasRelic(run, 'oilFlask') ? 1 : 0);
  drawCards(battle, draw);
  logLine(battle, `— Turn ${battle.turn}: your move, keeper.`);
}

/** Damage one enemy through its Block; Vulnerable amplifies by half. */
export function damageEnemy(battle, enemy, rawAmount, ignoreBlock = false) {
  if (enemy.hp <= 0 || rawAmount <= 0) return 0;
  let amount = rawAmount;
  if (enemy.vuln > 0 && !ignoreBlock) amount = Math.floor(amount * 1.5);
  let dealt = amount;
  if (!ignoreBlock && enemy.block > 0) {
    const absorbed = Math.min(enemy.block, amount);
    enemy.block -= absorbed;
    dealt = amount - absorbed;
    if (absorbed > 0) emit(battle, 'blocked', { targetUid: enemy.uid, amount: absorbed });
  }
  enemy.hp = Math.max(0, enemy.hp - dealt);
  battle.run.stats.damageDealt += dealt;
  emit(battle, 'hitEnemy', { targetUid: enemy.uid, amount: dealt });
  if (enemy.hp <= 0) {
    logLine(battle, `${enemy.name} crumbles to ash!`);
    emit(battle, 'enemyDown', { targetUid: enemy.uid });
  }
  checkBattleEnd(battle);
  return dealt;
}

/** Damage the keeper through Block; Weak/Vulnerable already applied by caller. */
export function damageKeeper(battle, rawAmount) {
  const run = battle.run;
  let amount = rawAmount;
  if (battle.player.vuln > 0) amount = Math.floor(amount * 1.5);
  let dealt = amount;
  if (battle.player.block > 0) {
    const absorbed = Math.min(battle.player.block, amount);
    battle.player.block -= absorbed;
    dealt = amount - absorbed;
    if (absorbed > 0) emit(battle, 'blocked', { targetUid: 'keeper', amount: absorbed });
  }
  run.hp = Math.max(0, run.hp - dealt);
  emit(battle, 'hitKeeper', { amount: dealt });
  if (dealt > 0) logLine(battle, `You take ${dealt} damage.`);
  checkBattleEnd(battle);
  return dealt;
}

/** Apply Burn, honouring Kindling Box and the Wildfire Heart splash. */
function applyBurn(battle, enemy, stacks) {
  const total = stacks + (runHasRelic(battle.run, 'kindlingBox') ? 1 : 0);
  enemy.burn += total;
  emit(battle, 'burn', { targetUid: enemy.uid, amount: total });
  if (battle.powers.burnSpread) {
    for (const other of aliveEnemies(battle)) {
      if (other !== enemy) other.burn += 1;
    }
  }
}

/** Mark the battle finished when one side is ash. Returns true if over. */
export function checkBattleEnd(battle) {
  if (battle.over) return true;
  if (battle.run.hp <= 0) {
    battle.over = true;
    battle.won = false;
    battle.run.over = true;
    logLine(battle, 'The lantern goes dark…');
    return true;
  }
  if (aliveEnemies(battle).length === 0) {
    battle.over = true;
    battle.won = true;
    logLine(battle, 'The stairs are clear!');
    emit(battle, 'victory');
    return true;
  }
  return false;
}

/**
 * Play a card from hand. `targetUid` names the enemy for single-target
 * cards. Returns false (changing nothing) when the play is illegal:
 * not enough energy, dead target, or the battle is already over.
 */
export function playCard(battle, cardUid, targetUid = null) {
  if (battle.over) return false;
  const index = battle.hand.findIndex((c) => c.uid === cardUid);
  if (index < 0) return false;
  const instance = battle.hand[index];
  const def = cardDef(instance);
  if (def.cost > battle.energy) return false;

  const targets = def.aoe
    ? aliveEnemies(battle)
    : [battle.enemies.find((e) => e.uid === targetUid && e.hp > 0) || aliveEnemies(battle)[0]];
  const needsFoe = def.dmg || def.blockDmg || def.burnBonus || def.doubleBurn ||
    def.burn || def.vuln || def.weak;
  if (needsFoe && !targets[0]) return false;

  battle.energy -= def.cost;
  battle.hand.splice(index, 1);
  battle.run.stats.cardsPlayed += 1;
  logLine(battle, `You play ${cardDisplayName(instance)}.`);
  emit(battle, 'playCard', { cardUid });

  // Exhaust synergy first: feed another card to the flame.
  if (def.exhaustHand && battle.hand.length) {
    const victim = battle.hand.splice(battle.run.rng.int(0, battle.hand.length - 1), 1)[0];
    battle.exhaustPile.push(victim);
    battle.exhaustedCount += 1;
    logLine(battle, `${cardDisplayName(victim)} is Exhausted.`);
    emit(battle, 'exhaust', { cardUid: victim.uid });
  }

  if (def.power) {
    battle.powers[def.power] = true;
    emit(battle, 'power');
  }
  if (def.block) {
    battle.player.block += def.block + battle.player.dex;
    emit(battle, 'gainBlock', { amount: def.block + battle.player.dex });
  }
  if (def.perExhaustBlock) {
    const bonus = def.perExhaustBlock * battle.exhaustedCount;
    battle.player.block += bonus;
    if (bonus) emit(battle, 'gainBlock', { amount: bonus });
  }
  if (def.str) battle.player.str += def.str;
  if (def.dex) battle.player.dex += def.dex;
  if (def.heal) {
    const healed = healKeeper(battle.run, def.heal);
    emit(battle, 'heal', { amount: healed });
  }
  if (def.energy) battle.energy += def.energy;

  for (const enemy of targets) {
    if (!enemy || enemy.hp <= 0) continue;
    if (def.doubleBurn && enemy.burn > 0) {
      enemy.burn *= 2;
      emit(battle, 'burn', { targetUid: enemy.uid, amount: enemy.burn });
      logLine(battle, `${enemy.name}'s Burn flares to ${enemy.burn}!`);
    }
    if (def.vuln) enemy.vuln += def.vuln;
    if (def.weak) enemy.weak += def.weak;
    if (def.burn) applyBurn(battle, enemy, def.burn);
    const hits = def.hits || 1;
    for (let h = 0; h < hits; h++) {
      if (enemy.hp <= 0) break;
      let dmg = 0;
      if (def.dmg) dmg += def.dmg + battle.player.str;
      if (def.blockDmg) dmg += battle.player.block;
      if (def.burnBonus) dmg += def.burnBonus * enemy.burn;
      if (dmg > 0) {
        if (battle.player.weak > 0) dmg = Math.floor(dmg * 0.75);
        damageEnemy(battle, enemy, dmg);
      }
    }
  }
  if (def.selfBlock) battle.player.block += def.selfBlock + battle.player.dex;
  if (def.draw) drawCards(battle, def.draw);

  if (def.exhaust || def.power) {
    battle.exhaustPile.push(instance);
    battle.exhaustedCount += def.exhaust ? 1 : 0;
  } else {
    battle.discardPile.push(instance);
  }
  checkBattleEnd(battle);
  return true;
}

/** Drink a potion by index in run.potions. Returns false if unusable now. */
export function usePotion(battle, potionIndex) {
  const run = battle.run;
  const potion = run.potions[potionIndex];
  if (!potion || battle.over) return false;
  run.potions.splice(potionIndex, 1);
  if (potion === 'heal') emit(battle, 'heal', { amount: healKeeper(run, 12) });
  if (potion === 'energy') battle.energy += 2;
  if (potion === 'blast') for (const e of aliveEnemies(battle)) damageEnemy(battle, e, 12);
  logLine(battle, 'You use a potion.');
  checkBattleEnd(battle);
  return true;
}

/**
 * End the keeper's turn: hand is discarded, Burn ticks, then each living
 * enemy performs the intent it showed, and rolls its next one.
 */
export function endPlayerTurn(battle) {
  if (battle.over) return;
  battle.discardPile.push(...battle.hand);
  battle.hand = [];
  if (battle.player.weak > 0) battle.player.weak -= 1;
  if (battle.player.vuln > 0) battle.player.vuln -= 1;
  logLine(battle, '— The tower moves…');
  emit(battle, 'endTurn');

  for (const enemy of battle.enemies) {
    if (enemy.hp <= 0 || battle.over) continue;
    enemy.block = 0;
    if (enemy.burn > 0) {
      const tick = enemy.burn;
      enemy.burn = Math.max(0, enemy.burn - 1);
      logLine(battle, `${enemy.name} burns for ${tick}.`);
      damageEnemy(battle, enemy, tick, true);
      if (enemy.hp <= 0 || battle.over) continue;
    }
    const move = enemy.intent;
    if (move) {
      if (move.kind === 'attack') {
        const hits = move.hits || 1;
        for (let h = 0; h < hits && !battle.over; h++) {
          let dmg = Math.max(0, move.amt + enemy.str);
          if (enemy.weak > 0) dmg = Math.floor(dmg * 0.75);
          logLine(battle, `${enemy.name} attacks for ${dmg}.`);
          emit(battle, 'enemyAttack', { targetUid: enemy.uid });
          damageKeeper(battle, dmg);
        }
      } else if (move.kind === 'block') {
        enemy.block += move.amt;
        logLine(battle, `${enemy.name} gains ${move.amt} Block.`);
        emit(battle, 'gainBlock', { targetUid: enemy.uid, amount: move.amt });
      } else if (move.kind === 'buff') {
        enemy.str += move.str;
        logLine(battle, `${enemy.name} grows stronger (+${move.str} Strength).`);
        emit(battle, 'buff', { targetUid: enemy.uid });
      } else if (move.kind === 'debuff') {
        if (move.weak) battle.player.weak += move.weak;
        if (move.vuln) battle.player.vuln += move.vuln;
        logLine(battle, `${enemy.name} curses you (${move.vuln ? 'Vulnerable' : 'Weak'}).`);
        emit(battle, 'debuff');
      }
    }
    if (enemy.vuln > 0) enemy.vuln -= 1;
    if (enemy.weak > 0) enemy.weak -= 1;
    if (enemy.hp > 0) chooseEnemyIntent(enemy, battle.run.rng);
  }

  if (!battle.over) beginPlayerTurn(battle);
}

/** Gold paid for winning this battle (Ash Purse included). */
export function battleGoldReward(battle) {
  const run = battle.run;
  let gold = battle.roomType === 'elite' ? run.rng.int(45, 65)
    : battle.roomType === 'boss' ? 0
    : run.rng.int(14, 26);
  if (runHasRelic(run, 'ashPurse')) gold = Math.round(gold * 1.35);
  return gold;
}

/** Post-battle bookkeeping: stats, Warm Blanket heal. Call once on victory. */
export function settleVictory(battle) {
  const run = battle.run;
  run.stats.battlesWon += 1;
  if (battle.roomType === 'elite') run.stats.elitesSlain += 1;
  if (runHasRelic(run, 'warmBlanket')) healKeeper(run, 6);
}
