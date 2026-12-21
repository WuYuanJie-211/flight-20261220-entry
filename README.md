# GALE COAST: CROSSWIND MAIL

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/WuYuanJie-211/flight-20261220-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/WuYuanJie-211/flight-20261220-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

A coastal mail flight game for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261220-1200).

Fly one mail shift up a stormy archipelago: crab the crosswind through 64
rings past 240 landmarks, cross the gale wall mid-route, out-fly 39 rival
couriers, and land graded on the far runway before fuel or time runs out.
Mail-weight discipline: the plane starts with 190 kg of mail, every 8th ring
drops 24 kg, and payload raises fuel burn, dulls roll response and deepens
the stall sink. Flaps (auto, or F to override) cut the sink on the harbour
approach and final. Touchdowns are graded on sink rate and centreline.

## Play

Open `game/index.html` in a desktop browser (or serve the folder statically).

- Arrows / WASD: pitch and roll · Mouse: steer
- Shift / Ctrl or mouse wheel: throttle
- C: toggle cockpit view · F: flaps 0/10/20/auto · P: pause · R: fly again · N: new coast (seed)

Screenshots (`screenshots/`): `1-cover.jpg` — dusk cover over the lighthouse
coast at ring 3/64; `2-gale-wall.jpg` — cockpit in the gale wall at ring
17/64; `3-harbour.jpg` — harbour-gate crab pass at ring 27/64 against two
rival couriers; `4-touchdown.jpg` — dusk touchdown grade card (S, 32,417).
Every number on screen is produced by the flight engine in
`game/src/engine.js`; the four shot states are listed in `shots.json` and
reproduce the printed chain 1,485 → 8,454 → 12,750 → 32,417 at seed 42.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed.
