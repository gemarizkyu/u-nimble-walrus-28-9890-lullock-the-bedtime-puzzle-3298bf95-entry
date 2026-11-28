# Lullock — the bedtime puzzle that dims you to sleep

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![make.fun bounty](https://img.shields.io/badge/make.fun-bounty-7c6cff)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)
[![Plays offline](https://img.shields.io/badge/plays-offline-brightgreen)](https://make.fun/bounty/u-nimble-walrus-28-9890-lullock-the-bedtime-puzzle-3298bf95)

A complete, original, playable web app for desktop Chrome: one slow rotating
puzzle that gradually dims and quiets, then ends on a short breathing cue. No
score, no timer, no fail state, no fast action — a calm wind-down for an adult
who plays to switch off.

## How a session goes

1. **Turn the ring — slowly.** Drag in a circle around the ring, or hold
   ← / →. The ring keeps its own gentle drift; your hand only nudges it.
2. **Settle the six moon motes.** Each mote rests in its own crescent nest
   when the ring turns it there. Every mote that settles dims the night a
   little and quiets the soft hum a little, with a gentle chime.
3. **Breathe.** When all six motes rest, the ring becomes a full moon and the
   session closes on three slow breaths — in for 4 seconds, out for 6 — with
   a circle that grows and shrinks with your breath. Then: *Sleep well.*

## How to open it

No install, no network, no build step. Serve `game/` with any static server
and open `index.html` in desktop Chrome:

```sh
node serve.ts
# then open http://localhost:8080
```

Play with keyboard and mouse: drag in a circle around the ring, or hold
← / → to turn it. `Space` or click begins, `P` pauses, `R` starts another
quiet night after the breathing cue.

Sound is made in the browser itself (Web Audio: a soft pad, a chime per
settled mote, a swell under each breath) — no audio files — and starts only
after your first click or key press. It fades as the night dims.

## Files

- `game/index.html` — the page; `game/src/` holds one job per file:
  `config.js` (tuning and palette), `random.js` (seeded night),
  `world.js` (ring, motes, dimming, breathing), `input.js` (drag and keys),
  `render.js` (canvas drawing), `sound.js` (Web Audio),
  `shots.js` (the three staged screenshot scenes), `main.js` (boot and loop).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` with the vendored
  `vendor/makefun-game.ts` library.
- `screenshots/` — three real renders of the app: the opening, a session
  half-settled and half-dimmed, and the closing breathing cue.
- `serve.ts` — a tiny static server for local play.
- `shots.json` — the three screenshot scenes (`?shot=start|play|end&seed=1`).

## License

MIT — see [LICENSE](LICENSE).
