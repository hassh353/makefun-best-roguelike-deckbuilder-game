# 🏮 Emberfall — a roguelike deckbuilder

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/hassh353/makefun-best-roguelike-deckbuilder-game/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/hassh353/makefun-best-roguelike-deckbuilder-game/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

You are the last lantern-keeper. The tower above the harbour has gone dark,
and everything that nested in its stairwells wants to keep it that way.
Climb twelve floors of branching rooms, build a deck from the embers you
find, read every enemy's intent before it lands — and relight the flame
at the top by defeating the Drowned Keeper.

![Emberfall battle](screenshots/2-battle.jpg)

## How to play

- **Pick your stair.** The map branches every floor: battles, elites
  (relic rewards), hearths (rest or upgrade a card), shops, and strange
  landings with choices. Every path reaches the boss; the cost differs.
- **Fight with cards.** Each turn you draw 5 cards and get 3 Energy.
  Click a card, then click a foe — or press `1`–`9`. `E`/Space ends the
  turn, `M` views the map, `D` views your deck.
- **Read the intents.** The pill above each enemy shows its next move
  (⚔️ damage, 🛡️ block, 💪 buff, 🎯/🌀 debuff). Plan Block, Weak and
  kills around it; the "incoming" counter totals the threat.
- **Build combos.** 32 draftable cards across Attack/Skill/Power: stack 🔥 Burn and
  double it with Bellows, turn Block into damage with Lantern Slam,
  Exhaust cards for profit, and bend whole battles with Powers.
- **Grow stronger.** Win battles to draft 1 of 3 cards (or skip to stay
  lean), claim 10 possible relics from elites and shops, spend gold,
  forget weak cards, and temper favourites at hearths.
- **One seed, one tower.** The run seed is always on screen; the same
  seed rebuilds the same tower. Share it with `?seed=ember-4821`.

Statuses: Block absorbs damage, Vulnerable takes +50% damage, Weak deals
−25% damage, Burn ticks down each enemy turn, Strength/Dexterity boost
attacks/Block. Potions heal, grant energy, or blast every foe.

## Run it

No build step, no dependencies, no network. Serve the folder statically:

```sh
python3 -m http.server 8080
# open http://localhost:8080/game/
```

Screenshot scenes used for the entry images (real renders of the game):
`game/?shot=cover|battle|map|reward&seed=ember-4821`.

## Project layout

- `game/index.html` — page shell and all styling
- `game/src/rng.js` — seeded randomness (same seed, same tower)
- `game/src/cards.js` — the 35-card pool (32 draftable), upgrades, reward rolls
- `game/src/enemies.js` — 8 foes, 2 elites, 1 boss, intent logic
- `game/src/relics.js` — 10 relics and shop pricing
- `game/src/state.js` — run state, branching tower map, events
- `game/src/battle.js` — pure turn-based combat logic (headless-testable)
- `game/src/render.js` — every screen as DOM
- `game/src/fx.js` — floating numbers, shake, synthesized WebAudio sounds
- `game/src/input.js` — keyboard controls
- `game/src/main.js` — controller, screen flow, screenshot scenes
- `main.ts` + `vendor/makefun-game.ts` — make.fun hand-in program
- `screenshots/` — 4 real browser renders of the game

## Hand-in

```sh
mkdir -p /tmp/out && MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
```

This copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the kit's `buildDossier`.

---

Built for the [make.fun](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600)
best roguelike deckbuilder game bounty. Original game, art direction, names
and sounds; MIT licensed.
