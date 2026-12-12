# Emberfall — build transcript

Built in one post-opening session for the make.fun bounty
"best-roguelike-deckbuilder-game-20261212-1600".

## What I built

**Emberfall**, an original roguelike deckbuilder. You are the last
lantern-keeper climbing a burning tower: a branching map of 12 room rows
(battle / elite / hearth / shop / strange landing) ending at the boss,
The Drowned Keeper. Turn-based card combat with a 5-card hand, 3 energy,
draw/discard/exhaust piles, a deck viewer, and enemy intents shown above
every foe so each turn is a planning decision.

Content: 35 cards (32 draftable) across Attack/Skill/Power with Burn,
Block-to-damage, Exhaust and Power combos; 8 normal enemies, 2 elites and
1 boss with distinct intent patterns; 10 relics; potions; gold; card
upgrades; seeded runs (`?seed=` rebuilds the same tower).

## How I built it

- Pure-logic modules first (`rng`, `cards`, `enemies`, `relics`, `state`,
  `battle`) with no DOM, so whole runs can be simulated headlessly.
- Then `render.js` (every screen as DOM), `fx.js` (floating damage
  numbers, shake, synthesized WebAudio sounds), `input.js` (keyboard:
  1–9, E/Space, M, D, Esc) and `main.js` (controller + `?shot=` scenes).
- `vendor/makefun-game.ts` is the kit file copied unchanged (sha256
  verified identical); `main.ts` copies `game/` + `screenshots/` to the
  output dir and writes `dossier.json` via `buildDossier` with the
  scorer's caps.
- Balance was tuned by simulation: the first tuning won only 1% of bot
  runs (far too hard), an over-correction won 57% (too soft); the shipped
  numbers win 36.3% for a decent automated player.
- Screenshots are real headless-Chromium renders of the game's own
  `?shot=cover|battle|map|reward` scenes at 1280×800, inspected visually
  and fixed (map nodes overlapped; card text clipped) before final capture.

## Rules honoured

Original names/art direction/sounds; static files under `game/` with no
network requests and no external libraries; keyboard + mouse play;
deck, hand, energy counter, enemy intents and the room map all visible
in the screenshots.
