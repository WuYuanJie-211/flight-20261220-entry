# GALE COAST

[![make.fun](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/WuYuanJie-211/flight-20261220-entry/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/WuYuanJie-211/flight-20261220-entry/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

A coastal courier flight game for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261220-1200).

Fly one shift up a stormy archipelago: thread 48 rings past 160 landmarks,
cross the gale wall mid-route, out-fly 32 rival couriers, and land on the far
runway before fuel or time runs out. Chase and cockpit views, a shaded
perspective terrain mesh, and a full debrief ladder at the end of every shift.

## Play

Open `game/index.html` in a desktop browser (or serve the folder statically).

- Arrows / WASD: pitch and roll · Mouse: steer
- Shift / Ctrl or mouse wheel: throttle
- C: toggle cockpit view · P: pause · R: fly again · N: new coast (seed)

Screenshots: dusk cover over the lighthouse coast, the gale-wall cockpit,
a harbour-gate skirmish against two rival couriers, and the night debrief
with the full courier ladder. Every number on screen is produced by the
flight engine in `game/src/engine.js`; the four shot states are listed in
`shots.json`.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed.
