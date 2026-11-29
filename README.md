[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/baburousaburo-a11y/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/baburousaburo-a11y/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

# Ember Clash — a two-player fighting game

Built for the [make.fun bounty best-two-player-fighting-game-20261129-1200](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200): a complete, original two-player fighting game that runs offline in a desktop browser from its own static files.

Two fighters share one keyboard on a neon rooftop at dusk: **KIRA the Ember Brawler** (heavy punches, Ember Wave fireball) versus **VOLT the Storm Duelist** (quicker feet, Storm Bolt). Best of 3 rounds, 60 seconds a round, first to 2 rounds takes the match.

## How to play

Serve `game/` with any static server (`node serve.ts`, then open http://localhost:8080) or open `game/index.html` directly.

| | Move | Jump | Block | Punch | Kick | Special |
|---|---|---|---|---|---|---|
| **Player 1** | A / D | W | S | F | G | H |
| **Player 2** | ← / → | ↑ | ↓ | K | L | . |

- **Punch** is fast with short reach; **kick** is slower, longer, and throws the opponent further.
- **Special** costs half a meter and throws a projectile (Ember Wave / Storm Bolt). Meter builds by landing and taking hits; `SPECIAL READY` shows under the health bar.
- **Block** (hold S / ↓) guards against blows from the front, taking only chip damage.
- Hits freeze the action for a frame (hitstop), throw sparks, and knock the victim back; a short breather after each hit keeps one punch from chaining forever.
- Enter starts / rematches, P or Esc pauses, R restarts.

## Screenshots

Real renders of the game's own code, staged deterministically with `?shot=…&seed=7`:

1. `1-fight.jpg` — mid-round, both fighters trading blows
2. `2-special.jpg` — Kira's Ember Wave in flight
3. `3-ko.jpg` — the match decided, Kira wins 2–0
4. `4-title.jpg` — the title screen

## Layout

- `main.ts` — the hand-in program (Node 22): copies `game/` and `screenshots/` to the output and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` + `game/src/` — the game itself, plain ES modules, no libraries, no network requests:
  - `config.js` — tuning, fighters, controls, palette
  - `world.js` — combat simulation: moves, blocking, meter, projectiles, rounds
  - `render.js` — the rooftop arena, the fighters, HUD and screens
  - `input.js` — two fighters on one keyboard
  - `shots.js` — deterministic staged scenes for the screenshots
  - `main.js` — boot, the fixed-step loop, screens
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `screenshots/` — the four screenshots above.

## License

MIT — see [LICENSE](LICENSE).
