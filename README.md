# Ember Strikers vs Azure Tide — a tiny soccer game

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Niuyyuy/soccer-game-2026/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Niuyyuy/soccer-game-2026/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

An original 2D soccer game built for the [make.fun best soccer game bounty](https://make.fun/c/best-soccer-game-20261207-1600). Ember Strikers (orange) take on Azure Tide (blue) in a fast two-minute match on a striped pitch, with a crowd ringing the stands.

## How to play

Open `game/index.html` from any static server (for example `node serve.ts`, then http://localhost:8080) and play in desktop Chrome. No network needed.

- **Move:** WASD or arrow keys — **Shift** to sprint (drains stamina, shown under your player)
- **Pass:** Space — threads a lead pass to the best-placed teammate, and control follows the receiver
- **Shoot:** X — aims for the far corner from the keeper
- **Switch player:** Q cycles control to the next teammate
- **Mouse:** click a teammate to control them, click the pitch to run there
- **Kick off:** Enter or click — **R** restarts after full time

## What's in the game

- 5-a-side teams with a goalkeeper, defenders, midfield and a forward, each with their own shape and role
- Passing, shooting, dribbling, tackling and sprint stamina that reward building a move instead of chasing the ball
- Simple team AI: teammates make runs into space, opponents press the carrier, defenders drop goal-side, and keepers dive to meet shots or rush out to cut the angle
- Lead passes that meet a runner in stride, shots aimed at the far corner from the keeper, and a pass-target marker showing where your pass will go
- A scoreboard and a running clock, a match feed naming each goal and tackle, goal celebrations with a cheering crowd that swells as the ball nears a goal, off-the-post moments with a clang, and golden-goal overtime when a match ends level — a full-time result with a restart
- Deterministic screenshot scenes: `?shot=start`, `?shot=play` and `?shot=end` (with `&seed=1`) stage the kickoff, a mid-match attack and the final whistle

Everything is original: the team names, the art, the sounds (WebAudio whistles and crowd noise) and the code. No external assets, no libraries.

## Screenshots

The three scenes in `shots.json` are staged deterministically from the live game: kickoff (`?shot=start`), a winger driving down the flank (`?shot=play`), and the final whistle (`?shot=end`).
