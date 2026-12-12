# Emberfall — test results

All results below are from actual runs in the build session (Node 24,
headless Chromium via playwright-core against a local static server).

## Headless logic simulation

A Node test script imported the game's pure-logic modules directly:

- Content: 35 cards (32 in the reward pool), 8 normal enemies + 2 elites
  + 1 boss, 10 relics. Every card definition well-formed.
- Map generation: 500 seeds — every room reachable from the tower foot,
  every non-boss room has at least one stair up (no dead ends, boss
  always reachable).
- Rewards: 2,000 reward rolls — every roll a valid non-starter card.
- Full runs: 400 simulated runs with a decent bot (drafts cards, rests,
  shops, paths around elites when hurt, plays powers/block/attacks by
  priority). 2,820 battles, all terminated. Bot reached the boss in 253
  runs and won 145 (36.3%); average run length 11.5 floors.
- Balance history: first tuning 1.0% bot wins → softened → 57.0% →
  re-tightened elites/boss → shipped 36.3%.

## Browser interaction test

Headless Chromium, real clicks and keys, zero page errors:

- Title → Start → map shows 3 reachable rooms.
- Entered a battle: 5-card hand, energy 3, enemy intent displayed.
- Played 3 cards by click (+ target click): energy 3 → 2 → 1 → 0,
  hand 5 → 2.
- `E` ended the turn: new 5-card hand, "Turn 2".
- `D` opened the deck viewer (10 starter cards); `Esc` closed it;
  `M` opened the map overlay (35 room nodes).

## Hand-in program

`MAKEFUN_OUTPUT_DIR=/tmp/out-deck node main.ts` succeeded:
`dossier.json` written, 703,392 bytes (cap 1.5 MiB), with `game/` and
`screenshots/` copied alongside.

## Screenshots

Real renders of `?shot=cover|battle|map|reward&seed=ember-4821`,
1280×800 JPEG, each under the 256 KiB cap, visually inspected:

- `1-cover.jpg` — 131,919 bytes
- `2-battle.jpg` — 118,267 bytes
- `3-map.jpg` — 100,655 bytes
- `4-reward.jpg` — 96,403 bytes

## Static checks

- No network references in `game/` (grep for http/fetch/WebSocket/@import
  finds nothing); all assets are local files or emoji glyphs.
- All 10 JS modules pass `node --check`.
- `vendor/makefun-game.ts` sha256 identical to the kit starter copy.
