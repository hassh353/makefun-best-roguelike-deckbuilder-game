// render.js — every screen of Emberfall as DOM: title, tower map, battle,
// rewards, hearth, shop, events, deck viewer, victory and defeat.
// Rendering is a pure function of game state G; clicks are reported back
// through data-action attributes that main.js interprets.

import { cardDef, cardDisplayName } from './cards.js';
import { intentDamage, intentLabel } from './enemies.js';
import { RELIC_DEFS } from './relics.js';
import { MAP_ROWS, POTION_DEFS, ROOM_INFO, reachableRooms } from './state.js';

/** Escape text that came from a seed or save before putting it in HTML. */
export function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/** One playable card face. Used in hand, rewards, shop and deck viewer. */
export function cardHtml(instance, options = {}) {
  const def = cardDef(instance);
  const classes = ['card', `card-${def.type}`, `rarity-${def.rarity}`];
  if (options.selected) classes.push('card-selected');
  if (options.unaffordable) classes.push('card-unaffordable');
  if (options.small) classes.push('card-small');
  const tilt = options.tilt ? ` style="--tilt:${options.tilt}deg"` : '';
  const action = options.action ? ` data-action="${options.action}" data-uid="${instance.uid}"` : '';
  const keyHint = options.keyHint ? `<span class="card-key">${options.keyHint}</span>` : '';
  const price = options.price != null
    ? `<div class="card-price">🪙 ${options.price}</div>` : '';
  return `
  <div class="${classes.join(' ')}"${tilt}${action} title="${escapeHtml(def.text)}">
    <div class="card-cost">${def.cost}</div>
    ${keyHint}
    <div class="card-name">${escapeHtml(cardDisplayName(instance))}</div>
    <div class="card-art">${def.icon}</div>
    <div class="card-type">${def.type} · ${def.rarity}</div>
    <div class="card-text">${escapeHtml(def.text)}</div>
    ${price}
  </div>`;
}

/** Status chips (Block/Strength/Vulnerable/Weak/Burn/Dexterity) for a fighter. */
function statusChips(fighter, isKeeper = false) {
  const chips = [];
  if (fighter.block > 0) chips.push(`<span class="chip chip-block">🛡️ ${fighter.block}</span>`);
  if (fighter.str) chips.push(`<span class="chip chip-buff">💪 ${fighter.str}</span>`);
  if (isKeeper && fighter.dex) chips.push(`<span class="chip chip-buff">🤸 ${fighter.dex}</span>`);
  if (fighter.vuln > 0) chips.push(`<span class="chip chip-debuff">🎯 Vuln ${fighter.vuln}</span>`);
  if (fighter.weak > 0) chips.push(`<span class="chip chip-debuff">🌀 Weak ${fighter.weak}</span>`);
  if (fighter.burn > 0) chips.push(`<span class="chip chip-burn">🔥 Burn ${fighter.burn}</span>`);
  return chips.length ? `<div class="chips">${chips.join('')}</div>` : '';
}

/** HP bar with numbers, coloured from green through amber to red. */
function hpBar(hp, maxHp, big = false) {
  const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
  const tone = pct > 50 ? 'hp-good' : pct > 25 ? 'hp-mid' : 'hp-low';
  return `<div class="hpbar ${big ? 'hpbar-big' : ''}">
    <div class="hpbar-fill ${tone}" style="width:${pct}%"></div>
    <span class="hpbar-text">❤️ ${hp} / ${maxHp}</span>
  </div>`;
}

/** The always-visible top bar: HP, gold, floor, relics, potions, deck. */
function hudHtml(G) {
  const run = G.run;
  if (!run) return '';
  const relics = run.relics.map((id) =>
    `<span class="hud-relic" title="${escapeHtml(RELIC_DEFS[id].name)} — ${escapeHtml(RELIC_DEFS[id].text)}">${RELIC_DEFS[id].icon}</span>`).join('');
  const potions = run.potions.map((id, i) =>
    `<button class="hud-potion" data-action="potion" data-index="${i}" title="${POTION_DEFS[id].name} — ${POTION_DEFS[id].text}">${POTION_DEFS[id].icon}</button>`).join('');
  return `
  <header class="hud">
    <div class="hud-brand">🏮 EMBERFALL</div>
    <div class="hud-hp">${hpBar(run.hp, run.maxHp, true)}</div>
    <div class="hud-stat" title="Gold">🪙 ${run.gold}</div>
    <div class="hud-stat" title="Floor">🗼 Floor ${run.floor} / ${MAP_ROWS + 1}</div>
    <div class="hud-relics">${relics || '<span class="hud-dim">no relics yet</span>'}</div>
    <div class="hud-potions">${potions}</div>
    <button class="hud-btn" data-action="deck" title="View deck (D)">🂠 Deck ${run.deck.length}</button>
    <button class="hud-btn" data-action="mapview" title="View map (M)">🗺️ Map</button>
    <div class="hud-seed" title="Run seed">seed ${escapeHtml(run.seed)}</div>
  </header>`;
}

/** Title screen: name, promise, seed box, how-to, a fan of real cards. */
function titleHtml(G) {
  const fan = G.titleCards.map((c, i) =>
    cardHtml(c, { tilt: (i - 1) * 7 })).join('');
  return `
  <section class="screen title-screen">
    <div class="title-left">
      <div class="title-kicker">A ROGUELIKE DECKBUILDER</div>
      <h1 class="title-name">EMBER<span>FALL</span></h1>
      <p class="title-promise">You are the last lantern-keeper. Climb the burning
      tower room by room, build a deck from the embers you find, read every
      enemy's intent — and relight the flame at the top.</p>
      <div class="title-start">
        <input id="seed-input" class="seed-input" value="${escapeHtml(G.seedDraft)}"
               aria-label="Run seed" maxlength="24">
        <button class="btn btn-big btn-primary" data-action="start">🔥 Start the Climb</button>
      </div>
      <div class="title-how">
        <div>🖱️ <b>Click a card</b>, then click a foe — or press <b>1–9</b></div>
        <div>👀 <b>Intents</b> above enemies show their next move. Block it, weaken it, or kill first.</div>
        <div>🗺️ Choose your path: elites guard relics, hearths heal, shops reshape your deck.</div>
        <div>⌨️ <b>E</b> end turn · <b>M</b> map · <b>D</b> deck · same seed = same tower</div>
      </div>
    </div>
    <div class="title-right">
      <div class="title-foes"><span>🦋</span><span class="title-boss">🧙</span><span>🐺</span></div>
      <div class="title-fan">${fan}</div>
      <div class="title-caption">32 draftable cards · Burn, Block &amp; Exhaust combos · 10 relics · one boss</div>
    </div>
  </section>`;
}

/** Tower map: branching rooms, stairs as lines, reachable rooms glowing. */
function mapHtml(G, viewOnly = false) {
  const run = G.run;
  const reachable = new Set(reachableRooms(run).map((n) => n.id));
  const pos = (node) => ({
    x: 90 + node.col * 205,
    y: 600 - node.row * 47,
  });
  let lines = '';
  for (const node of run.map.nodes) {
    const a = pos(node);
    for (const nextId of node.next) {
      const b = pos(run.map.byId.get(nextId));
      const walked = node.visited && run.map.byId.get(nextId).visited;
      const open = node.id === run.currentNodeId && reachable.has(nextId);
      lines += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"
        class="map-line ${walked ? 'map-line-walked' : ''} ${open ? 'map-line-open' : ''}"/>`;
    }
  }
  const nodes = run.map.nodes.map((node) => {
    const p = pos(node);
    const info = ROOM_INFO[node.type];
    const classes = ['map-node', `room-${node.type}`];
    if (node.visited) classes.push('map-visited');
    if (node.id === run.currentNodeId) classes.push('map-current');
    if (!viewOnly && reachable.has(node.id) && !run.over) classes.push('map-reachable');
    const action = !viewOnly && reachable.has(node.id)
      ? ` data-action="room" data-node="${node.id}"` : '';
    const mark = node.id === run.currentNodeId ? '<span class="map-you">🏮</span>'
      : node.visited ? '<span class="map-done">✓</span>' : '';
    return `<button class="${classes.join(' ')}" style="left:${p.x}px;top:${p.y}px"${action}
      title="Floor ${node.row + 1} — ${info.label}">${info.icon}${mark}</button>`;
  }).join('');
  const legend = Object.entries(ROOM_INFO).map(([, info]) =>
    `<div class="legend-row">${info.icon} ${info.label}</div>`).join('');
  return `
  <section class="screen map-screen">
    <div class="map-board">
      <svg class="map-lines" viewBox="0 0 1000 640" preserveAspectRatio="none">${lines}</svg>
      ${nodes}
      <div class="map-summit">✦ the flame ✦</div>
    </div>
    <aside class="map-side">
      <h2>${viewOnly ? 'The Tower' : 'Choose your stair'}</h2>
      <p>${run.currentNodeId == null
        ? 'Three doors glow at the foot of the tower. Every path reaches the top — the question is what it costs you.'
        : 'Glowing rooms are one stair away. Elites hit hard but guard relics; hearths and shops keep a run alive.'}</p>
      <div class="map-legend">${legend}</div>
      ${viewOnly ? '<button class="btn btn-primary" data-action="closemap">Back</button>' : ''}
    </aside>
  </section>`;
}

/** One enemy on the battlefield: intent pill, portrait, HP, statuses. */
function enemyHtml(G, enemy) {
  const dead = enemy.hp <= 0;
  const targetable = G.selectedUid != null && !dead;
  return `
  <div class="enemy ${dead ? 'enemy-dead' : ''} ${targetable ? 'enemy-targetable' : ''}"
       data-enemy="${enemy.uid}" data-action="enemy" data-uid="${enemy.uid}">
    <div class="intent ${enemy.intent && enemy.intent.kind === 'attack' ? 'intent-attack' : 'intent-calm'}"
         title="Next move">${dead ? '💀' : intentLabel(enemy)}</div>
    <div class="enemy-art">${enemy.icon}</div>
    <div class="enemy-name">${escapeHtml(enemy.name)}</div>
    ${hpBar(enemy.hp, enemy.maxHp)}
    ${statusChips(enemy)}
  </div>`;
}

/** Battle screen: keeper vs foes, energy orb, piles, hand, end turn. */
function battleHtml(G) {
  const battle = G.battle;
  const run = G.run;
  const incoming = battle.enemies.reduce((sum, e) => sum + (e.hp > 0 ? intentDamage(e) : 0), 0);
  const hand = battle.hand.map((card, i) => cardHtml(card, {
    tilt: (i - (battle.hand.length - 1) / 2) * 3,
    selected: card.uid === G.selectedUid,
    unaffordable: cardDef(card).cost > battle.energy,
    keyHint: i + 1,
    action: 'card',
  })).join('');
  const powers = Object.keys(battle.powers).length
    ? `<div class="powers">✨ Powers: ${Object.keys(battle.powers).join(', ')}</div>` : '';
  const hint = G.selectedUid != null
    ? '<div class="target-hint">🎯 Choose a foe — or click the card again to cancel</div>' : '';
  return `
  <section class="screen battle-screen">
    <div class="battle-field">
      <div class="keeper" data-keeper="1">
        <div class="keeper-art">🧑‍🚒</div>
        <div class="enemy-name">Lantern-Keeper</div>
        ${hpBar(run.hp, run.maxHp)}
        ${statusChips(battle.player, true)}
        ${powers}
      </div>
      <div class="enemies">${battle.enemies.map((e) => enemyHtml(G, e)).join('')}</div>
      <div class="battle-log">${battle.log.map((l) => `<div>${escapeHtml(l)}</div>`).join('')}</div>
    </div>
    ${hint}
    <div class="battle-bottom">
      <div class="energy-orb" title="Energy">
        <div class="energy-num">${battle.energy}</div>
        <div class="energy-label">ENERGY</div>
      </div>
      <div class="piles">
        <button class="pile" data-action="drawpile" title="Draw pile">🂠<span>${battle.drawPile.length}</span><small>draw</small></button>
        <div class="pile" title="Discard pile">♻️<span>${battle.discardPile.length}</span><small>discard</small></div>
        <div class="pile" title="Exhausted cards">🌫️<span>${battle.exhaustPile.length}</span><small>exhaust</small></div>
      </div>
      <div class="hand">${hand || '<div class="hand-empty">No cards — end your turn</div>'}</div>
      <div class="turn-box">
        <div class="incoming" title="Total enemy damage next turn">⚠️ incoming <b>${incoming}</b></div>
        <button class="btn btn-endturn" data-action="endturn">End Turn ⏭️</button>
        <div class="turn-num">Turn ${battle.turn} · ${ROOM_INFO[battle.roomType].label}</div>
      </div>
    </div>
  </section>`;
}

/** Victory reward overlay: gold, maybe a relic, pick 1 of 3 cards or skip. */
function rewardHtml(G) {
  const r = G.reward;
  const cards = r.cards.map((c) => cardHtml(c, { action: 'rewardcard' })).join('');
  const relic = r.relicId
    ? `<div class="reward-relic">${RELIC_DEFS[r.relicId].icon} Relic claimed:
       <b>${escapeHtml(RELIC_DEFS[r.relicId].name)}</b> — ${escapeHtml(RELIC_DEFS[r.relicId].text)}</div>` : '';
  const potion = r.potion ? `<div class="reward-relic">${POTION_DEFS[r.potion].icon} Found a ${POTION_DEFS[r.potion].name}.</div>` : '';
  return `
  <div class="overlay"><div class="panel reward-panel">
    <h2>🏆 Victory! <span class="gold-gain">+${r.gold} 🪙</span></h2>
    ${relic}${potion}
    <p>Add one card to your deck — or keep it lean and skip.</p>
    <div class="reward-cards">${cards}</div>
    <button class="btn" data-action="skipreward">Skip — keep the deck lean</button>
  </div></div>`;
}

/** Hearth: heal, or upgrade a card (then pick which). */
function restHtml(G) {
  if (G.restMode === 'upgrade') {
    const cards = G.run.deck.filter((c) => !c.upgraded)
      .map((c) => cardHtml(c, { action: 'upgradecard', small: true })).join('');
    return `<section class="screen panel-screen"><div class="panel panel-wide">
      <h2>🔨 Temper a card</h2><p>Choose one card to upgrade for the rest of the run.</p>
      <div class="card-grid">${cards || '<p>Every card is already upgraded.</p>'}</div>
      <button class="btn" data-action="restback">Back</button></div></section>`;
  }
  const healAmt = Math.round(G.run.maxHp * 0.3);
  return `<section class="screen panel-screen"><div class="panel">
    <h2>🔥 The Hearth Landing</h2>
    <p>A brazier still burns here. Rest by it, or temper a card in its coals — not both.</p>
    <div class="choice-row">
      <button class="btn btn-big" data-action="restheal">😴 Rest<br><small>heal ${healAmt} HP</small></button>
      <button class="btn btn-big" data-action="restupgrade">🔨 Temper<br><small>upgrade a card</small></button>
    </div></div></section>`;
}

/** Shop: cards, relics, card removal, leave. Prices already discounted. */
function shopHtml(G) {
  const shop = G.shop;
  const cards = shop.cards.map((entry) => entry.sold
    ? '<div class="card card-sold">SOLD</div>'
    : cardHtml(entry.card, { action: 'buycard', price: entry.price })).join('');
  const relics = shop.relics.map((entry, i) => entry.sold
    ? '<div class="shop-relic shop-sold">SOLD</div>'
    : `<button class="shop-relic" data-action="buyrelic" data-index="${i}">
         <span class="shop-relic-icon">${RELIC_DEFS[entry.id].icon}</span>
         <b>${escapeHtml(RELIC_DEFS[entry.id].name)}</b>
         <small>${escapeHtml(RELIC_DEFS[entry.id].text)}</small>
         <span class="card-price">🪙 ${entry.price}</span></button>`).join('');
  return `<section class="screen panel-screen"><div class="panel panel-wide">
    <h2>🛒 The Moth Merchant <span class="gold-gain">🪙 ${G.run.gold}</span></h2>
    <p>“Cards, relics, and forgetting — everything a keeper needs.”</p>
    <div class="reward-cards">${cards}</div>
    <div class="shop-relics">${relics}</div>
    <div class="choice-row">
      <button class="btn" data-action="removecard" ${shop.removed ? 'disabled' : ''}>
        🗑️ Forget a card (🪙 ${shop.removePrice})</button>
      <button class="btn btn-primary" data-action="leaveshop">Leave the shop →</button>
    </div></div></section>`;
}

/** Card picker used by shop removal (mode = 'remove'). */
function removeHtml(G) {
  const cards = G.run.deck.map((c) => cardHtml(c, { action: 'removecardpick', small: true })).join('');
  return `<section class="screen panel-screen"><div class="panel panel-wide">
    <h2>🗑️ Forget a card</h2><p>The merchant eats the memory. Your deck gets leaner and stronger.</p>
    <div class="card-grid">${cards}</div>
    <button class="btn" data-action="shopback">Back to shop</button></div></section>`;
}

/** Strange landing event with two choices, then a result line. */
function eventHtml(G) {
  const ev = G.event;
  if (G.eventResult) {
    return `<section class="screen panel-screen"><div class="panel">
      <div class="event-icon">${ev.icon}</div><h2>${escapeHtml(ev.title)}</h2>
      <p>${escapeHtml(G.eventResult)}</p>
      <button class="btn btn-primary btn-big" data-action="eventdone">Climb on →</button>
      </div></section>`;
  }
  const choices = ev.choices.map((choice, i) =>
    `<button class="btn btn-big" data-action="eventchoice" data-index="${i}">${escapeHtml(choice.label)}</button>`).join('');
  return `<section class="screen panel-screen"><div class="panel">
    <div class="event-icon">${ev.icon}</div><h2>${escapeHtml(ev.title)}</h2>
    <p>${escapeHtml(ev.text)}</p>
    <div class="choice-col">${choices}</div></div></section>`;
}

/** Run over: victory or defeat, with the run's story in numbers. */
function endHtml(G) {
  const run = G.run;
  const s = run.stats;
  const title = run.won ? '🌅 THE FLAME IS LIT' : '🌑 THE LANTERN GOES DARK';
  const story = run.won
    ? 'The Drowned Keeper bows and steps aside. Dawn breaks over the tower, and every stair below glows warm.'
    : `You fell on floor ${run.floor}. The tower keeps your embers — but the next keeper climbs with your seed.`;
  return `<section class="screen panel-screen"><div class="panel end-panel">
    <h2 class="${run.won ? 'end-win' : 'end-lose'}">${title}</h2>
    <p>${story}</p>
    <div class="stats-grid">
      <div><b>${s.roomsVisited}</b><small>rooms climbed</small></div>
      <div><b>${s.battlesWon}</b><small>battles won</small></div>
      <div><b>${s.elitesSlain}</b><small>elites slain</small></div>
      <div><b>${s.cardsPlayed}</b><small>cards played</small></div>
      <div><b>${s.damageDealt}</b><small>damage dealt</small></div>
      <div><b>${run.deck.length}</b><small>final deck size</small></div>
    </div>
    <p class="hud-dim">seed ${escapeHtml(run.seed)}</p>
    <div class="choice-row">
      <button class="btn btn-big btn-primary" data-action="newrun">🔥 New Run</button>
      <button class="btn btn-big" data-action="retryseed">↻ Retry This Seed</button>
    </div></div></section>`;
}

/** Deck viewer overlay: the whole deck, grouped faces, click to close. */
function deckHtml(G) {
  const cards = [...G.run.deck]
    .sort((a, b) => cardDef(a).cost - cardDef(b).cost || a.defId.localeCompare(b.defId))
    .map((c) => cardHtml(c, { small: true })).join('');
  return `<div class="overlay" data-action="closedeck"><div class="panel panel-wide">
    <h2>🂠 Your Deck (${G.run.deck.length} cards)</h2>
    <div class="card-grid">${cards}</div>
    <button class="btn btn-primary" data-action="closedeck">Close (D)</button>
  </div></div>`;
}

/** Cover-shot title banner laid over a live battle scene. */
function coverBannerHtml() {
  return `<div class="cover-banner">
    <div class="title-kicker">A ROGUELIKE DECKBUILDER</div>
    <div class="cover-name">EMBER<span>FALL</span></div>
    <div class="cover-sub">Build your deck. Read their intents. Relight the tower.</div>
  </div>`;
}

/**
 * Render the whole game into #app from state G.
 * Screens: title, map, battle (+reward overlay), rest, shop, remove,
 * event, end. Deck and map overlays can sit above battle/shop screens.
 */
export function renderGame(G) {
  const app = document.getElementById('app');
  let body = '';
  if (G.screen === 'title') body = titleHtml(G);
  else if (G.screen === 'map') body = hudHtml(G) + mapHtml(G);
  else if (G.screen === 'battle') {
    body = hudHtml(G) + battleHtml(G);
    if (G.reward) body += rewardHtml(G);
    if (G.coverBanner) body += coverBannerHtml();
  } else if (G.screen === 'rest') body = hudHtml(G) + restHtml(G);
  else if (G.screen === 'shop') body = hudHtml(G) + shopHtml(G);
  else if (G.screen === 'remove') body = hudHtml(G) + removeHtml(G);
  else if (G.screen === 'event') body = hudHtml(G) + eventHtml(G);
  else if (G.screen === 'end') body = hudHtml(G) + endHtml(G);
  if (G.deckOpen && G.run) body += deckHtml(G);
  if (G.mapOpen && G.run && G.screen !== 'map') {
    body += `<div class="overlay">${mapHtml(G, true)}</div>`;
  }
  if (G.message) body += `<div class="toast">${escapeHtml(G.message)}</div>`;
  app.innerHTML = body;
}
