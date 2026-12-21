# GALE COAST: CROSSWIND COURIER

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/WuYuanJie-211/flight-20261220-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/WuYuanJie-211/flight-20261220-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

A coastal mail flight game for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261220-1200):
**Crosswind Crab Vectors · Bullseye Mail Drops · PAPI Graded Landings** —
64 rings · 8 drop zones · 240 landmarks · 40 couriers · 20 shifts.

Fly one mail shift up a stormy archipelago in rear-chase or cockpit view:
crab the crosswind (dual nose/velocity pips, shear ribbons through the
gates), drop eight 50 LB sacks onto bullseye barges with a live CCIP
ellipse, ride thermal columns for free lift, get shoved by squall cells,
tuck into rival slipstreams for split time, then fly the ILS needles onto
the PAPI for a graded touchdown with gold/silver/bronze medal bands.
Payload raises fuel burn, dulls roll response and deepens the stall sink,
so every sack dropped makes the plane fly lighter; flaps 20° in the
110–125 kt band shrink the drop ellipse.

## Play

Open `game/index.html` in a desktop browser (or serve the folder statically).

- Arrows / WASD: pitch and roll · Mouse: steer
- Shift / Ctrl or mouse wheel: throttle
- X or Space: drop a mail sack · C: toggle cockpit view · F: flaps 0/10/20/auto
- P: pause · R: fly again · N: new coast (seed)

Screenshots (`screenshots/`), one continuous run at seed 42: `1-cover.jpg`
— rear-chase hero at ring 6/64 over the lighthouse coast, first sack away;
`2-gale-wall.jpg` — cockpit in the gale wall at ring 24/64, VEX ahead;
`3-harbour.jpg` — harbour bullseye drop at ring 46/64 against MIRA and INES;
`4-touchdown.jpg` — golden-hour PAPI touchdown debrief (S, GOLD, 40,790).
Every number on screen is produced by the flight engine in
`game/src/engine.js`; the four shot states are listed in `shots.json` and
reproduce the printed chain 2,422 → 13,115 → 26,748 → 40,790 at seed 42
(rings 5 → 23 → 45 → 64, sacks 1 → 3 → 6 → 8, mail delivered
50 → 150 → 300 → 400 LB).

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed.
