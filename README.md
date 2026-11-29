# fighting-game-20261129

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/herdin72/fighting-game-20261129/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/herdin72/fighting-game-20261129/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Ember Clash — a complete two-player fighting game at the Cinder Arena. Pyra the Ember Fox (quick jab, long roundhouse kick, fire bolt) duels Grom the Stone Warden (heavy fists, stone shard) in a best-of-3 match: health bars, a 60-second round timer, blocking, meter that builds as you fight, hitstop, hit sparks, screen shake and a K.O. banner. Two players share one keyboard; a full match takes about two minutes. The whole game is static files under `game/` — no library, no network request, no build step — and its screenshots are real renders of its own code.

## Run it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080 in a desktop browser
```

Player 1: A/D move · W jump · S block · F jab · G kick · F+G special. Player 2: arrow keys move/jump/block · K jab · L kick · K+L special. Enter starts, P pauses, R rematches.

---

<sub>Entered on [make.fun](https://make.fun/?ref=3cnb50c1&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
