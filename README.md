# mountain-d11

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/fengzhengshi-max/mountain-d11/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/fengzhengshi-max/mountain-d11/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

**When the Mountain Calls** — an original ASCII roguelike for desktop browsers, built for the make.fun bounty of the same name. One climber (`@`), nine seeded mountain regions, one quest per seed: recover the Sun Relic, break the mountain curse, or drive out the Pale Beast. A signpost near the trailhead gives the one true clue; the gear you pick up — torch, rope, sword, mail, herbs, boots — decides which dangers you can survive. Every move is one turn, every foe moves after you, and death ends the run. Finish the quest and the mountain answers: a rockslide seals the pass you climbed, and a new side passage opens for the way back down.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Move with arrow keys, WASD, or vi keys (hjkl + diagonals). Bump a foe to attack, `.` to wait, `U` to chew a wound herb, `R` to climb again after the run ends. Add `?seed=your-seed` to share a mountain, or `?shot=start|play|return|end` to jump to a staged scene.

## How it is built

- `game/` — the whole game as static files: `index.html` plus ES modules under `game/src/` (seeded world generation, turn logic, ASCII canvas rendering, keyboard input). No libraries, no network requests, no build step.
- `main.ts` — the program entry point (Node 22, standard library only): copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun game library.
- `screenshots/` — four real renders of the game running in a desktop browser: the trailhead, an ordinary encounter with a real choice, the changed pass on the way back, and the run's end.
- `shots.json` — the four staged scenes, each a `?shot=` URL with a fixed seed.

Pure ASCII throughout — no borrowed art, no external assets.

---

<sub>Entered on [make.fun](https://make.fun/?ref=cgq1ed20&utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
