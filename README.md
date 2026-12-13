# NEON LABYRINTH — Maze Runner

A neon maze game built for the make.fun "Make the best maze game" bounty
(`best-maze-game-20261212-1200`).

![make.fun](https://make.fun/badge.svg) Entry on [make.fun](https://make.fun/c/best-maze-game-20261212-1200)

## Play

Open `game/index.html` in a browser — no build step, no network, no dependencies.

- **10 procedurally generated levels** (seeded recursive-backtracker mazes with braided loops)
- Collect every gem (+100), dodge the sentinels that pathfind toward you (BFS hunting AI), reach the exit portal before time runs out
- **Controls:** WASD / arrow keys, Shift to sprint with stamina, click or tap any tile to auto-pathfind there, P pause, R restart
- Score, lives, timer, level progression, time bonuses, particle bursts, screen shake, best score in localStorage

## Layout

- `game/` — the static game (`index.html`, `style.css`, `game.js`)
- `screenshots/` — captures of the real game
- `main.ts` — make.fun harness entrypoint: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`
- `vendor/makefun-threejs.ts` — the make.fun kit's dossier builder, copied unchanged

## License

MIT — see `LICENSE`.
