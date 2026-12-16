# Miner Flow Level Builder

A level builder for Miner Flow, built on the rules in the [Miner Flow GDD](https://hvtanh07.github.io/gdd-miner-flow/). Levels 1–20 are preloaded: the first 20 levels, drawn for this tool (`design/levels20.mjs`) with the reference screenshots of similar games as a guide. Levels 1–7 are small 2–3 color shapes to teach the game; Hidden Cart starts at 7, Linked Carts at 12, Locked Cart at 17 (GDD unlock levels); 10, 15 and 20 are Hard.

Level data lives in the [Miner Flow – Level Data](https://docs.google.com/spreadsheets/d/1pt5CedPTNwWk6kuUXW-Ks_0mnfgxQMjzOBYGcoxYtCo/edit) sheet: column A is the level number, column B the level JSON.

## Run it

You need Node.js 20 or newer.

```sh
npm install
npm run dev      # opens the builder at http://localhost:5173
npm test         # format round trip and game rules
npm run build    # writes dist/index.html, one file that opens without a server
node design/levels20.mjs # rebuilds the 20 built-in levels in src/data/levels.json
```

Every push to `main` runs the tests, builds, and publishes `dist/` to the `gh-pages` branch, which GitHub Pages serves.

## Features

- **Levels:** list, filter, new, duplicate, reorder, delete. Edits are saved in the browser. **Reset to built-in** brings back the preloaded levels.
- **Design:** paint the brick wall (Paint, Fill, Erase, Pick color), click a cart to edit it, "+ cart" to add one, click a slot to lock it (+1, Shift −1). Undo and redo.
- **Picture to wall:** load a pixel-art picture or any image; it is scaled to the wall size and each pixel takes the nearest palette color. Transparent pixels become empty cells.
- **Carts:** 1–5 columns; per cart color, miners, Hidden, Locked Cart counter, Link with the column beside it. "Make carts from the wall" splits each color into carts in the order miners free the bricks and deals them into the columns, with a Mix value from easy (0) to random (1). "Match miners to bricks" fixes the counts.
- **Inspector:** Level (number, difficulty, colors, slots, Locked Slot, Blocked Queue), Wall (size, mirror, flip, shift, trim, picture, bricks vs miners per color), Carts, Check (errors, summary, bot estimate), JSON (live text, apply, copy, copy as sheet row, download).
- **Play test:** the game rules on a canvas laid out like the game. Tap a front cart to send it; Pick Up, Remove, Tornado, RV Slot (+1 slot up to 6); speed 0.5×–6× (3× = Speed up); pause; fixed seed; a bot that can play for you.
- **Bot estimate:** a greedy bot plays the level N times and reports win rate, time, bricks left when it loses and how many carts waited at once. It is a rough floor, not a real player.
- **Import / export:** one level, a JSON list, objects pasted one after another, or rows copied from the sheet (columns A and B). "Copy as sheet rows" pastes back into the sheet. Paste a level anywhere on the page to add it.

## Level format (v1)

The game has no official level file yet, so this tool drafts one. Every level is one JSON object with these keys, in this order:

```json
{
  "Level": 6,
  "Difficulty": 0,
  "Colors": "OCBPW",
  "SlotCount": 5,
  "SlotLocks": [0, 0, 0, 0, 0],
  "WallRows": [
    "....BBBBBB....",
    "..BBBBBBBBBB..",
    "..."
  ],
  "Columns": [
    [
      {"Color": "O", "Miners": 8},
      {"Color": "B", "Miners": 20, "Hidden": true}
    ],
    [
      {"Color": "B", "Miners": 8, "Link": 1}
    ],
    [
      {"Color": "P", "Miners": 10, "Link": 1, "Lock": 2}
    ]
  ],
  "BlockedQueue": null
}
```

| Key | Meaning |
| --- | --- |
| `Level` | Level number. Also the row of the level in the sheet. |
| `Difficulty` | 0 Normal, 1 Hard, 2 Super hard. |
| `Colors` | Color letters used in the level. |
| `SlotCount` | Slots at the start. RV Slot can add slots up to 6 in total. |
| `SlotLocks` | One number per slot: Locked Slot counter, 0 = open. Each cart sent to a slot takes 1 off; carts skip a locked slot. |
| `WallRows` | The wall, one string per row, top row first. A color letter is a brick, `.` is no brick. |
| `Columns` | Mine cart columns, left to right (1–5). Each column lists its carts, front cart first. |
| cart `Color`, `Miners` | Cart color and miners in it (GDD range 5–40). One miner carries one brick. |
| cart `Hidden` | Hidden Cart: color and number show only once it is the front cart. Written only when true. |
| cart `Lock` | Locked Cart counter. Counts down once the cart is at the front, 1 per cart sent. Written only when above 0. |
| cart `Link` | Linked Carts: the two carts with the same number are chained. They must be in columns side by side, both at the front to go, and need 2 empty slots. |
| `BlockedQueue` | `null`, or `{"Columns": [a, b], "Count": n}`. The blocker starts on column `a` (columns counted from 0), each cart sent takes 1 off, at 0 it moves to the other column and resets to `n`. |

Color letters (tool's own until the game fixes its list): R Red, O Orange, Y Yellow, L Lime, G Green, C Cyan, B Blue, P Purple, K Pink, N Brown, W White, A Gray, D Black.

Checks: every color must have as many miners in carts as bricks on the wall; carts outside 5–40 miners, more than 5 columns, broken links and bad Blocked Queue columns are flagged.

## Rules used by the play test

From the GDD, sections 1.2 and 1.4:

- Tap the front cart of a column: it rolls to the leftmost empty slot that is not locked. All slots full: no more carts go up.
- A cart in a slot sends out its miners one by one. Each miner takes 1 brick of its color it can reach, lowest row first (closest to the cart on that row), and carries it to the warehouse.
- A brick can be reached when it is on the edge of the wall or next to an empty cell that is open to the outside.
- No reachable brick of its color: the miners wait in the cart and the cart keeps its slot. At 0 miners the cart leaves; slots do not shift.
- Win: the wall is empty. Lose: no cart can be sent, no cart in a slot can take a brick and no miner is still walking to a brick (GDD: all slots full and no reachable brick matches a slot cart).
- Pick Up: any cart in the queues goes to an empty slot (needs one; skips linked carts, the GDD does not say). Remove: the 3 slot carts with the most miners left empty out at once; their miners take bricks from anywhere. Tornado: click a brick; its color clears from the wall, slots and queues. Sending a cart with Pick Up counts down locks like a tap.
- Timings (play test only): a miner jumps out every 0.09 s, miners walk 9 cells a second at 1×.

## Code

- `index.html`: page markup.
- `src/main.js`: the builder UI.
- `src/format.js`: the level format, reading, writing, checks and the cart generator.
- `src/engine.js`: game rules, boosters and the bot.
- `src/render.js`: layout and drawing of the play test.
- `src/data/levels.json`: the built-in levels.
- `design/levels20.mjs`: script that made the built-in levels (walls drawn with shapes, carts from the generator, difficulty tuned with the bot).
- `tests/`: Vitest tests.
