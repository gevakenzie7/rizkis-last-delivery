# Rizki's Last Delivery

[![make.fun maze bounty](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/gevakenzie7/rizkis-last-delivery/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/gevakenzie7/rizkis-last-delivery/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

A maze game about an ojol courier's last night on the job, built for the
[make.fun "Make the best maze game" bounty](https://make.fun/bounty/best-maze-game-20261212-1200)
($100 shared by the top 50 entries).

Rizki has five deliveries left tonight, through five tangled kampung alley
networks: the night market, a dead-end gang standing in rainwater, a portal
the satpam locked (his key is somewhere in the alleys), a flood, and finally
Nenek Lastri, who has ordered the same bubur ayam every night for a year.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). No network, no build step, no dependencies.

- Ride with **W A S D** or the arrow keys, swipe, or click any alley to ride
  the shortest route there.
- Reach the glowing customer's house — the way out of each maze.
- Your map (top right) fills in as you ride; the run is timed and counted
  (time, steps, map %, tips).
- Wrong turns cost rating: bumping a house, wading through flood water, and
  asking a local for directions (H, limited per level, shows the route as
  orange dashes) all drop the customer's stars. Finish fast and clean for
  five stars, and grab the tips left on doorsteps in the dead ends.

## Layout

- `game/` — the playable game: `index.html`, `style.css`, and `src/` split by
  job (`maze.js` generates and solves, `render.js` draws, `levels.js` is
  tonight's route, `input.js`, `audio.js`, `rng.js`, `main.js` runs it).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the kit's
  `vendor/makefun-game.ts`.
- `screenshots/` — four real renders of the game (`?shot=cover|start|flood|end`
  deals the same scenes from a fixed seed).

MIT licensed. Original idea, art, sounds and names; drawn entirely in code.
