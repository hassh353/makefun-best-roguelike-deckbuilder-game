// main.js — Emberfall's controller: screens, clicks, keys, and shot modes.
// It owns the single state object G, routes every data-action click from
// render.js into battle.js/state.js calls, plays back battle events as
// floating numbers and sounds, and sets up the ?shot= scenes used for
// the entry screenshots (real renders of the real game).

import {
  battleGoldReward, endPlayerTurn, playCard, settleVictory, startBattle, usePotion,
} from './battle.js';
import { cardDef, cardNeedsTarget, cardPrice, makeCardInstance, rollRewardCardId } from './cards.js';
import { flashElement, playSound, shakeElement, spawnFloater } from './fx.js';
import { attachKeyboard, handSlotForKey } from './input.js';
import { renderGame } from './render.js';
import { RELIC_DEFS, grantRelic, rollNewRelic, shopPrice } from './relics.js';
import { randomSeedText } from './rng.js';
import { EVENTS, enterRoom, healKeeper, newRun } from './state.js';

const params = new URLSearchParams(location.search);

const G = {
  screen: 'title',
  run: null,
  battle: null,
  selectedUid: null,
  reward: null,
  shop: null,
  event: null,
  eventResult: null,
  restMode: null,
  deckOpen: false,
  mapOpen: false,
  coverBanner: false,
  message: null,
  seedDraft: params.get('seed') || randomSeedText(),
  titleCards: [makeCardInstance('emberDance'), makeCardInstance('nova', true), makeCardInstance('bellows')],
  pendingFoeStrength: 0,
};

/** Re-render, then play back any queued battle events as juice. */
function refresh() {
  renderGame(G);
  if (G.battle) playBackEvents(G.battle);
}

/** Show a short toast message above the current screen. */
function toast(text) {
  G.message = text;
  refresh();
  setTimeout(() => { if (G.message === text) { G.message = null; renderGame(G); } }, 2400);
}

/** Turn battle events into floating numbers, shakes, flashes and sounds. */
function playBackEvents(battle) {
  const events = battle.events.splice(0);
  events.forEach((event, i) => {
    setTimeout(() => {
      const enemyEl = event.targetUid && event.targetUid !== 'keeper'
        ? document.querySelector(`[data-enemy="${event.targetUid}"]`) : null;
      const keeperEl = document.querySelector('[data-keeper]');
      if (event.kind === 'hitEnemy' && enemyEl) {
        spawnFloater(enemyEl, `-${event.amount}`, 'damage');
        shakeElement(enemyEl); flashElement(enemyEl);
      } else if (event.kind === 'hitKeeper' && keeperEl && event.amount > 0) {
        spawnFloater(keeperEl, `-${event.amount}`, 'damage');
        shakeElement(keeperEl);
      } else if (event.kind === 'blocked') {
        spawnFloater(enemyEl || keeperEl, `🛡️ ${event.amount}`, 'block');
      } else if (event.kind === 'gainBlock') {
        spawnFloater(enemyEl || keeperEl, `+${event.amount} 🛡️`, 'block');
      } else if (event.kind === 'burn' && enemyEl) {
        spawnFloater(enemyEl, `🔥 ${event.amount}`, 'burn');
      } else if (event.kind === 'heal' && keeperEl) {
        spawnFloater(keeperEl, `+${event.amount} ❤️`, 'heal');
      } else if (event.kind === 'enemyDown' && enemyEl) {
        spawnFloater(enemyEl, '💀', 'info');
      }
      playSound(event.kind);
    }, i * 130);
  });
}

/** Begin a run with the given seed and show the tower map. */
function startRun(seed) {
  G.run = newRun(seed);
  G.battle = null;
  G.reward = null;
  G.selectedUid = null;
  G.deckOpen = false;
  G.mapOpen = false;
  G.coverBanner = false;
  G.pendingFoeStrength = 0;
  G.screen = 'map';
  refresh();
}

/** Step into a room and open whatever lives there. */
function enterChosenRoom(nodeId) {
  const run = G.run;
  const node = enterRoom(run, nodeId);
  playSound('click');
  if (node.type === 'battle' || node.type === 'elite' || node.type === 'boss') {
    G.battle = startBattle(run, node.type, { foeStrength: G.pendingFoeStrength });
    G.pendingFoeStrength = 0;
    G.selectedUid = null;
    G.screen = 'battle';
  } else if (node.type === 'rest') {
    G.restMode = null;
    G.screen = 'rest';
  } else if (node.type === 'shop') {
    G.shop = buildShop(run);
    G.screen = 'shop';
  } else if (node.type === 'event') {
    G.event = run.rng.pick(EVENTS);
    G.eventResult = null;
    G.screen = 'event';
  }
  refresh();
}

/** Stock the shop: 4 cards, up to 2 relics, one card-removal service. */
function buildShop(run) {
  const cards = [];
  const seen = new Set();
  while (cards.length < 4) {
    const id = rollRewardCardId(run.rng);
    if (seen.has(id)) continue;
    seen.add(id);
    cards.push({ card: makeCardInstance(id), price: shopPrice(run, cardPrice(id)), sold: false });
  }
  const relics = [];
  const owned = new Set(run.relics);
  const shelf = Object.keys(RELIC_DEFS).filter((id) => !owned.has(id));
  run.rng.shuffle(shelf);
  for (const id of shelf.slice(0, 2)) {
    relics.push({ id, price: shopPrice(run, RELIC_DEFS[id].price), sold: false });
  }
  return { cards, relics, removePrice: shopPrice(run, 75), removed: false };
}

/** After a won battle: pay gold, roll relic/potion, offer 3 cards. */
function openReward() {
  const run = G.run;
  const battle = G.battle;
  settleVictory(battle);
  const gold = battleGoldReward(battle);
  run.gold += gold;
  run.stats.goldEarned += gold;
  let relicId = null;
  if (battle.roomType === 'elite') {
    relicId = rollNewRelic(run, run.rng);
    if (relicId) grantRelic(run, relicId);
  }
  let potion = null;
  if (run.potions.length < 3 && run.rng.chance(0.35)) {
    potion = run.rng.pick(['heal', 'energy', 'blast']);
    run.potions.push(potion);
  }
  const cards = [];
  const seen = new Set();
  while (cards.length < 3) {
    const id = rollRewardCardId(run.rng, battle.roomType === 'elite');
    if (seen.has(id)) continue;
    seen.add(id);
    cards.push(makeCardInstance(id));
  }
  G.reward = { gold, relicId, potion, cards };
  playSound('coin');
  refresh();
}

/** Battle just ended: boss kill wins the run, death ends it, else reward. */
function afterBattle() {
  const battle = G.battle;
  if (!battle.over) return;
  G.selectedUid = null;
  if (!battle.won) {
    playSound('defeat');
    setTimeout(() => { G.screen = 'end'; refresh(); }, 900);
    refresh();
    return;
  }
  if (battle.roomType === 'boss') {
    G.run.won = true;
    G.run.over = true;
    playSound('victory');
    setTimeout(() => { G.screen = 'end'; refresh(); }, 900);
    refresh();
    return;
  }
  setTimeout(openReward, 650);
  refresh();
}

/** Click a hand card: play it at once, or arm it for target selection. */
function clickHandCard(uid) {
  const battle = G.battle;
  if (!battle || battle.over || G.reward) return;
  const card = battle.hand.find((c) => c.uid === uid);
  if (!card) return;
  if (cardDef(card).cost > battle.energy) {
    toast('Not enough energy ⚡');
    return;
  }
  if (cardNeedsTarget(card)) {
    G.selectedUid = G.selectedUid === uid ? null : uid;
    playSound('click');
    refresh();
    return;
  }
  G.selectedUid = null;
  if (playCard(battle, uid)) afterBattleOrRefresh();
}

/** Click an enemy: the armed card's target. */
function clickEnemy(uid) {
  const battle = G.battle;
  if (!battle || G.selectedUid == null) return;
  const cardUid = G.selectedUid;
  G.selectedUid = null;
  if (playCard(battle, cardUid, uid)) afterBattleOrRefresh();
  else refresh();
}

/** Shared tail after any card play or potion: end checks, then render. */
function afterBattleOrRefresh() {
  if (G.battle && G.battle.over) afterBattle();
  else refresh();
}

/** Resolve a strange-landing event choice into run changes + result text. */
function resolveEventChoice(effect) {
  const run = G.run;
  switch (effect) {
    case 'relicForHp': {
      run.hp = Math.max(1, run.hp - 6);
      const id = rollNewRelic(run, run.rng);
      if (id) { grantRelic(run, id); return `The flame settles into your pack: ${RELIC_DEFS[id].icon} ${RELIC_DEFS[id].name}. It cost you 6 HP.`; }
      return 'The shrine is empty. Your hands come away warm, and 6 HP lighter.';
    }
    case 'heal10': return `You rest in the glow and heal ${healKeeper(run, 10)} HP.`;
    case 'sellCard': {
      if (run.deck.length <= 5) return 'The moths shake their heads — your deck is too thin to sell from.';
      const i = run.rng.int(0, run.deck.length - 1);
      const [sold] = run.deck.splice(i, 1);
      run.gold += 70;
      return `A moth carries off your ${cardDef(sold).name}. +70 gold.`;
    }
    case 'buyPotions': {
      if (run.gold < 30) return 'You cannot afford the tonic. The moths pretend not to notice.';
      run.gold -= 30;
      run.potions.push('heal', 'blast');
      return 'Two tonics clink into your pack. −30 gold.';
    }
    case 'ringBell':
      run.gold += 90;
      G.pendingFoeStrength = 2;
      return 'The cracked bell tolls. Coins rain from the rafters (+90 gold) — and something above wakes up angry.';
    case 'upgradeRandom': {
      const plain = run.deck.filter((c) => !c.upgraded);
      if (!plain.length) return 'The silence is total. Nothing left to temper.';
      const card = run.rng.pick(plain);
      card.upgraded = true;
      return `In the quiet, you temper your ${cardDef(card).name}. It is stronger now.`;
    }
    case 'heal16': return `The fruit tastes of rain. You heal ${healKeeper(run, 16)} HP.`;
    case 'maxHp8':
      run.maxHp += 8;
      run.hp += 8;
      return 'The seedling roots in your pack. +8 Max HP, and it hums when you climb.';
    default: return 'The landing is quiet again.';
  }
}

/** Every click in the game funnels through here via data-action. */
function handleAction(action, el) {
  const run = G.run;
  switch (action) {
    case 'start': {
      const input = document.getElementById('seed-input');
      startRun((input && input.value.trim()) || G.seedDraft);
      break;
    }
    case 'newrun': G.seedDraft = randomSeedText(); G.screen = 'title'; refresh(); break;
    case 'retryseed': startRun(run.seed); break;
    case 'room': enterChosenRoom(Number(el.dataset.node)); break;
    case 'card': clickHandCard(Number(el.dataset.uid)); break;
    case 'enemy': clickEnemy(Number(el.dataset.uid)); break;
    case 'endturn':
      if (G.battle && !G.battle.over && !G.reward) {
        G.selectedUid = null;
        endPlayerTurn(G.battle);
        afterBattleOrRefresh();
      }
      break;
    case 'potion':
      if (G.battle && G.screen === 'battle' && !G.reward) {
        if (usePotion(G.battle, Number(el.dataset.index))) afterBattleOrRefresh();
      } else if (run && run.potions[Number(el.dataset.index)] === 'heal') {
        run.potions.splice(Number(el.dataset.index), 1);
        toast(`Healed ${healKeeper(run, 12)} HP 🧪`);
      } else toast('Potions are used in battle.');
      break;
    case 'deck': G.deckOpen = !G.deckOpen; refresh(); break;
    case 'closedeck': G.deckOpen = false; refresh(); break;
    case 'drawpile': G.deckOpen = true; refresh(); break;
    case 'mapview': if (G.screen !== 'map') { G.mapOpen = !G.mapOpen; refresh(); } break;
    case 'closemap': G.mapOpen = false; refresh(); break;
    case 'rewardcard': {
      const card = G.reward.cards.find((c) => c.uid === Number(el.dataset.uid));
      if (card) { run.deck.push(card); toast(`${cardDef(card).name} added to your deck 🂠`); }
      G.reward = null; G.battle = null; G.screen = 'map'; refresh();
      break;
    }
    case 'skipreward': G.reward = null; G.battle = null; G.screen = 'map'; refresh(); break;
    case 'restheal': {
      const base = Math.round(run.maxHp * 0.3);
      const amount = run.relics.includes('warmBlanket') ? Math.round(base * 1.5) : base;
      toast(`You rest and heal ${healKeeper(run, amount)} HP 😴`);
      G.screen = 'map'; refresh();
      break;
    }
    case 'restupgrade': G.restMode = 'upgrade'; refresh(); break;
    case 'restback': G.restMode = null; refresh(); break;
    case 'upgradecard': {
      const card = run.deck.find((c) => c.uid === Number(el.dataset.uid));
      if (card) { card.upgraded = true; toast(`${cardDef(card).name}+ tempered 🔨`); }
      G.restMode = null; G.screen = 'map'; refresh();
      break;
    }
    case 'buycard': {
      const entry = G.shop.cards.find((e) => e.card.uid === Number(el.dataset.uid));
      if (entry && !entry.sold) {
        if (run.gold < entry.price) { toast('Not enough gold 🪙'); break; }
        run.gold -= entry.price; entry.sold = true;
        run.deck.push(entry.card); playSound('coin'); refresh();
      }
      break;
    }
    case 'buyrelic': {
      const entry = G.shop.relics[Number(el.dataset.index)];
      if (entry && !entry.sold) {
        if (run.gold < entry.price) { toast('Not enough gold 🪙'); break; }
        run.gold -= entry.price; entry.sold = true;
        grantRelic(run, entry.id); playSound('coin'); refresh();
      }
      break;
    }
    case 'removecard':
      if (run.gold < G.shop.removePrice) { toast('Not enough gold 🪙'); break; }
      G.screen = 'remove'; refresh();
      break;
    case 'removecardpick': {
      const i = run.deck.findIndex((c) => c.uid === Number(el.dataset.uid));
      if (i >= 0) {
        run.deck.splice(i, 1);
        run.gold -= G.shop.removePrice;
        G.shop.removed = true;
        playSound('coin');
      }
      G.screen = 'shop'; refresh();
      break;
    }
    case 'shopback': G.screen = 'shop'; refresh(); break;
    case 'leaveshop': G.shop = null; G.screen = 'map'; refresh(); break;
    case 'eventchoice': {
      const choice = G.event.choices[Number(el.dataset.index)];
      G.eventResult = resolveEventChoice(choice.effect);
      playSound('click');
      refresh();
      break;
    }
    case 'eventdone': G.event = null; G.eventResult = null; G.screen = 'map'; refresh(); break;
    default: break;
  }
}

document.getElementById('app').addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (el) handleAction(el.dataset.action, el);
});

attachKeyboard((key) => {
  if (key === 'enter' && G.screen === 'title') { handleAction('start', null); return; }
  if (key === 'escape') {
    G.selectedUid = null; G.deckOpen = false; G.mapOpen = false; refresh(); return;
  }
  if (key === 'd' && G.run) { G.deckOpen = !G.deckOpen; refresh(); return; }
  if (key === 'm' && G.run && G.screen !== 'map') { G.mapOpen = !G.mapOpen; refresh(); return; }
  if (G.screen !== 'battle' || !G.battle || G.reward) return;
  const slot = handSlotForKey(key);
  if (slot >= 0 && G.battle.hand[slot]) clickHandCard(G.battle.hand[slot].uid);
  if (key === 'e' || key === ' ') handleAction('endturn', null);
});

/**
 * Screenshot scenes (?shot=cover|battle|map|reward&seed=N): build a rich,
 * representative mid-run state through the same code paths as real play,
 * so screenshots show the game exactly as players see it.
 */
function setupShotScene(shot, seed) {
  startRun(seed);
  const run = G.run;
  // A believable mid-climb: some gold, relics, potions, a grown deck.
  run.gold = 137;
  run.hp = 58;
  grantRelic(run, 'brassKey');
  grantRelic(run, 'kindlingBox');
  grantRelic(run, 'oilFlask');
  run.potions = ['heal', 'blast'];
  for (const id of ['twinSpark', 'bellows', 'ironCurtain', 'emberDance', 'survey', 'sootBite', 'parry']) {
    run.deck.push(makeCardInstance(id));
  }
  run.deck[0].upgraded = true;
  // Walk a real path up five floors so the map shows progress.
  let node = run.map.rows[0][1] || run.map.rows[0][0];
  for (let step = 0; step < 5; step++) {
    enterRoom(run, node.id);
    const next = node.next.map((id) => run.map.byId.get(id));
    node = next[step % next.length];
  }
  enterRoom(run, node.id);
  run.floor = 6;

  if (shot === 'map') {
    G.screen = 'map';
    refresh();
    return;
  }
  // Battle scene: three foes with different intents and statuses showing.
  G.battle = startBattle(run, 'battle', {
    enemyIds: ['furnaceHound', 'bellWraith', 'coalImp'],
  });
  const battle = G.battle;
  battle.enemies[0].burn = 4;
  battle.enemies[0].hp -= 9;
  battle.enemies[1].vuln = 2;
  battle.enemies[1].block = 7;
  battle.enemies[2].str = 2;
  battle.player.block = 11;
  battle.player.str = 2;
  battle.energy = 3;
  battle.log = ['Furnace Hound burns for 4.', 'You play Soot Bite.', '— Turn 3: your move, keeper.'];
  battle.turn = 3;
  // A hand that shows combos: multi-hit, burn doubler, big block, draw.
  const wanted = ['twinSpark', 'bellows', 'ironCurtain', 'emberDance', 'survey'];
  const pool = [...battle.drawPile, ...battle.hand, ...battle.discardPile];
  battle.hand = wanted.map((id) => pool.find((c) => c.defId === id) || makeCardInstance(id));
  battle.drawPile = pool.filter((c) => !battle.hand.includes(c));
  battle.discardPile = [makeCardInstance('strike'), makeCardInstance('guard')];
  battle.exhaustPile = [makeCardInstance('deepBreath')];
  battle.events = [];
  G.screen = 'battle';

  if (shot === 'cover') {
    G.coverBanner = true;
    refresh();
    return;
  }
  if (shot === 'reward') {
    G.reward = {
      gold: 24,
      relicId: 'secondBell',
      potion: 'energy',
      cards: [makeCardInstance('nova'), makeCardInstance('wildfire'), makeCardInstance('tarRain', true)],
    };
    refresh();
    return;
  }
  refresh(); // shot=battle
}

const shot = params.get('shot');
if (shot) setupShotScene(shot, params.get('seed') || 'ember-4821');
else refresh();
