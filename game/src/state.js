// state.js — one run of Emberfall: the keeper, the deck, and the tower map.
// The map is a branching climb of room rows ending at the boss. Generation
// guarantees every room can be reached from the foot of the tower and every
// path can reach the top, so a run can never dead-end.

import { makeRng } from './rng.js';
import { makeCardInstance, starterDeckIds } from './cards.js';

export const MAP_ROWS = 12; // room rows before the boss landing
export const MAP_COLS = 5;

export const ROOM_INFO = {
  battle: { icon: '⚔️', label: 'Battle' },
  elite:  { icon: '👹', label: 'Elite — relic reward' },
  rest:   { icon: '🔥', label: 'Hearth — rest or upgrade' },
  shop:   { icon: '🛒', label: 'Shop' },
  event:  { icon: '❓', label: 'Strange landing' },
  boss:   { icon: '🧙', label: 'The Drowned Keeper' },
};

/** Pick a room type for a row, keeping the climb's rhythm fair. */
function rollRoomType(rng, row) {
  if (row === 0) return 'battle';
  if (row === MAP_ROWS - 1) return 'rest'; // breathe before the boss
  return rng.weighted([
    { item: 'battle', weight: 43 },
    { item: 'event', weight: 16 },
    { item: 'rest', weight: 16 },
    { item: 'shop', weight: 12 },
    { item: 'elite', weight: row >= 3 ? 13 : 0 },
  ]);
}

/**
 * Build the tower: rows of rooms with edges to the row above.
 * Edges only step to a neighbouring column, which keeps the drawn map
 * readable and stops lines crossing the whole screen.
 */
export function generateTowerMap(rng) {
  const rows = [];
  let nextId = 0;
  for (let row = 0; row < MAP_ROWS; row++) {
    const count = row === 0 ? 3 : rng.int(2, 4);
    const cols = rng.shuffled([0, 1, 2, 3, 4]).slice(0, count).sort((a, b) => a - b);
    rows.push(cols.map((col) => ({
      id: nextId++,
      row,
      col,
      type: rollRoomType(rng, row),
      next: [],
      visited: false,
    })));
  }
  const boss = { id: nextId++, row: MAP_ROWS, col: 2, type: 'boss', next: [], visited: false };
  rows.push([boss]);

  for (let row = 0; row < rows.length - 1; row++) {
    const here = rows[row];
    const above = rows[row + 1];
    for (const node of here) {
      const reachable = above.filter((n) => Math.abs(n.col - node.col) <= 1);
      const targets = reachable.length ? reachable : [above.reduce((best, n) =>
        Math.abs(n.col - node.col) < Math.abs(best.col - node.col) ? n : best)];
      const shuffled = rng.shuffled(targets);
      const linkCount = Math.min(targets.length, rng.chance(0.55) ? 2 : 1);
      node.next = shuffled.slice(0, linkCount).map((n) => n.id);
    }
    // No orphan rooms: every room above gets at least one stair up to it.
    for (const target of above) {
      if (!here.some((n) => n.next.includes(target.id))) {
        const nearest = here.reduce((best, n) =>
          Math.abs(n.col - target.col) < Math.abs(best.col - target.col) ? n : best);
        nearest.next.push(target.id);
      }
    }
  }
  const nodes = rows.flat();
  return { rows, nodes, byId: new Map(nodes.map((n) => [n.id, n])) };
}

/** Rooms the keeper may step into right now (start row, or stairs upward). */
export function reachableRooms(run) {
  if (run.currentNodeId == null) return run.map.rows[0];
  const current = run.map.byId.get(run.currentNodeId);
  return current.next.map((id) => run.map.byId.get(id));
}

/** Create a fresh run from a seed: keeper, starter deck, tower, empty purse. */
export function newRun(seed) {
  const rng = makeRng(seed);
  const run = {
    seed: String(seed),
    rng,
    hp: 80,
    maxHp: 80,
    gold: 60,
    deck: starterDeckIds().map((id) => makeCardInstance(id)),
    relics: [],
    potions: ['heal'],
    map: generateTowerMap(rng),
    currentNodeId: null,
    floor: 0,
    stats: { battlesWon: 0, elitesSlain: 0, cardsPlayed: 0, damageDealt: 0, goldEarned: 0, roomsVisited: 0 },
    over: false,
    won: false,
  };
  return run;
}

/** Move the keeper into a room; returns the room node. */
export function enterRoom(run, nodeId) {
  const node = run.map.byId.get(nodeId);
  node.visited = true;
  run.currentNodeId = nodeId;
  run.floor = node.row + 1;
  run.stats.roomsVisited += 1;
  return node;
}

/** Heal the keeper, never above Max HP. Returns HP actually restored. */
export function healKeeper(run, amount) {
  const before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + amount);
  return run.hp - before;
}

/** Strange-landing events: a small story, two honest choices. */
export const EVENTS = [
  {
    id: 'oilShrine', icon: '🪔', title: 'The Oil Shrine',
    text: 'A shrine of black oil still burns after a hundred years. Its flame leans toward your lantern, as if asking to be carried.',
    choices: [
      { label: 'Take the flame (gain a relic, lose 6 HP)', effect: 'relicForHp' },
      { label: 'Warm your hands (heal 10 HP)', effect: 'heal10' },
    ],
  },
  {
    id: 'mothMarket', icon: '🦋', title: 'The Moth Market',
    text: 'Pale moths trade in memories here. One offers a purse of old coins for a card from your deck — any card, it is not picky.',
    choices: [
      { label: 'Sell a random card (+70 gold)', effect: 'sellCard' },
      { label: 'Buy a tonic (−30 gold, gain 2 potions)', effect: 'buyPotions' },
    ],
  },
  {
    id: 'crackedBell', icon: '🔔', title: 'The Cracked Bell',
    text: 'The landing bell is split down the middle. Ringing it would wake everything above — but the echo might shake loose something valuable.',
    choices: [
      { label: 'Ring it (+90 gold, next battle foes gain Strength)', effect: 'ringBell' },
      { label: 'Leave it silent (upgrade a random card)', effect: 'upgradeRandom' },
    ],
  },
  {
    id: 'ashGarden', icon: '🌱', title: 'The Ash Garden',
    text: 'Something green is growing in the ash, against all the tower’s rules. Its fruit smells of rain.',
    choices: [
      { label: 'Eat the fruit (heal 16 HP)', effect: 'heal16' },
      { label: 'Plant it in your pack (+8 Max HP)', effect: 'maxHp8' },
    ],
  },
];

export const POTION_DEFS = {
  heal:   { name: 'Ember Tonic', icon: '🧪', text: 'Heal 12 HP.' },
  energy: { name: 'Spark Draught', icon: '⚡', text: 'Gain 2 Energy this turn.' },
  blast:  { name: 'Cinder Flask', icon: '🍾', text: 'Deal 12 damage to ALL enemies.' },
};
