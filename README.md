# 24 Rooms, 96 Locks, 1 Life Out

[![make.fun competition](https://make.fun/badge/best-escape-room-game-20261221-1600.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)
[![rank](https://make.fun/badge/best-escape-room-game-20261221-1600/naipi11/escape-room-game/rank.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600/leaderboard)
[![reward](https://make.fun/badge/best-escape-room-game-20261221-1600/naipi11/escape-room-game/reward.svg)](https://make.fun/bounty/best-escape-room-game-20261221-1600)

You wake in a house that does not want you to leave. It has **24 rooms** —
the Flooded Boiler Room, the Moth Conservatory, the Clock Vault, the Mirror
Gallery, the Upside-Down Study… Every exit door carries exactly **four
padlocks**, which makes **96 locks** between you and the rain outside. You
have **1 life**, thirty minutes of air, and an alarm that wakes the house
after five loud mistakes.

The numbers are literal: 24 rooms × 4 locks = 96, counted in the code and on
the HUD, which always shows `ROOM x/24`, `LOCKS LEFT n/96`, the countdown
and your single heart.

## How to play

- **Search the furniture.** Click the bookshelf, painting, clock, window,
  desk, safe, fern… Every clue hides in plain sight — brass numerals
  scratched into a painting, a dial note pinned to a shelf, ribbons on a
  statue, symbols painted over the window. Click a clue to read it up close.
- **Work the four padlocks** on the door, in any order. Six lock types
  rotate through the house:
  - 🔢 **Keypad** — a 4-digit code from a clue in the room
  - ◉ **Combination dials** — three dials, 0–9
  - 🗝 **Brass key** — hidden in the furniture; find it, click the lock
  - ★ **Symbol lock** — press four symbols in the mural's order
  - ⚙ **Levers** — pull four coloured levers in the ribbons' order
  - 🔧 **Mechanism** — find the right tool (screwdriver, oil can, fuse,
    crank, pliers, magnet) and use it on the lock
- **Mind the alarm.** A wrong code, symbol or lever costs 30 seconds of air
  and one alarm pip. Five pips and the house wakes up.
- **Hints** cost one minute of air (**H** or the HINT button) and whisper
  the next lock's secret.
- Open all four locks and the door swings wide into the next room. Clear
  room 24 — The Front Door — to escape. Your best escape time is kept.

### Controls

| Input | Action |
|---|---|
| Mouse | Search furniture, read clues, work locks, use inventory |
| `0`–`9`, `Backspace`, `Enter` | Keypad entry |
| `H` | Hint (−1:00) |
| `P` / `Esc` | Pause / close panel |
| `N` | Mute |
| `R` | Restart the run |

Add `?seed=N` to the URL for a deterministic house — the same seed always
builds the same 96 locks, clues and hiding places.

## Running it

No build step, no libraries, no network, no assets: plain HTML, CSS and ES
modules, with every sound (lock clunks, keypad beeps, the creaking door, the
house's low hum and dripping walls) synthesized live with WebAudio.

```sh
node serve.ts            # then open http://localhost:8080
node serve.ts --port 9000
```

Hand-in (copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library):

```sh
mkdir -p /tmp/escape-out && MAKEFUN_OUTPUT_DIR=/tmp/escape-out node main.ts
```

## Layout

- `game/index.html`, `game/style.css` — the page and its letterbox
- `game/src/data.js` — the 24 rooms and deterministic puzzle generation
  (pure logic, no DOM)
- `game/src/render.js` — all canvas drawing: rooms, furniture, the door and
  its four padlocks, HUD, inventory, puzzle panels
- `game/src/main.js` — game state, input, timer/alarm, staged `?shot=` scenes
- `game/src/audio.js` — WebAudio-synthesized sound
- `screenshots/` — four staged renders of real game state
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged
- `main.ts`, `serve.ts` — hand-in program and local static server

MIT licensed. Built for the make.fun escape-room competition.
