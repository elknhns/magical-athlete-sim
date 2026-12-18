# Boards: proposal

Status: **draft**, not implemented. Today the game has one board: a 30-space U with curved bends and no tiles, drawn from hard-coded geometry in `web/src/lib/board.ts`. This document plans for many boards, with different shapes and with tiles that do things.

Companion to [roster-v2.md](roster-v2.md), whose board-shape racers (Phaethon, Naga Basuki) must work on every board here.

Every board must also work as a **printed board** in a possible physical edition. Section 6 lists what that means.

## 1. What a board is

A board is **data**, not code. Each board is one JSON file that both the Go server and the web client read:

| Field | Meaning |
|---|---|
| `id`, `name` | e.g. `meadow-u`, "Meadow Run" |
| `length` | Number of the finish space. Not always 30. |
| `spaces[]` | One entry per space, 1 to `length`, plus the start space and the two finish spots: its grid cell (column, row), `zone`, and an optional `tile`. A space is a corner when the track changes direction on it; the build script works that out and stores it. |
| `art` | Theme for the background art (meadow, ruins, river…). |

Rules for every board:

1. The track is one path from start to finish. No loops and no laps, so "ahead", "behind" and "passing" keep their current meaning.
2. **Square spaces and 90° corners.** The track is a chain of square spaces. Where it turns, it turns 90° on a single corner space. Square spaces use the board's area better than curves, print cleanly and fit tiles that fill a whole space. Every board has at least **2 corners**, so corner racers always have something to work with.
3. **Every space has a zone**: `straight` or `corner`. Corner spaces are drawn in a darker colour, so players can see them at a glance.
4. **The start is one long space** at the beginning of the track, part of the track's own shape. All racers stand on it together, overlapping like physical figures would, so it only needs to be long, not divided into lanes. It takes the room of the first spaces, so a board has slightly fewer playable spaces than its outline could hold.
5. **The finish has two spots** after the last space: **2nd** first, then **1st** at the very end. They don't have to be square.
6. No tile on the start or the finish.

## 2. Tiles

**Tiles are permanent.** They are printed on the board: never used up, moved, added or removed during a race. The state of a board never changes, so the board id alone tells a client everything about it.

| Tile | Effect |
|---|---|
| **Laurel** | A racer that moves onto a laurel scores +1 point for its player. Staying on it, for example by moving 0, doesn't score again. |
| **Tailwind n** | A racer that ends a move here moves forward n (1–3). |
| **Pitfall n** | A racer that ends a move here moves back n (1–3). |
| **Mud** | A racer that ends a move here trips. |

How tiles resolve:

- A tile fires when a racer **ends any move** on it, its own move or one caused by an ability. Being knocked onto a pitfall is part of the fun, and so is pulling a rival onto a laurel by mistake.
- The tile resolves **last**: first the racers' landing abilities, then the tile on the space where the racer finally rests.
- Movement caused by a tile **never triggers another tile**, and it doesn't trigger passing abilities. That stops chains like a tailwind onto a tailwind.
- Tiles belong to the board, not to a racer, so immunity (Hermes, Gatotkaca, Barong's aura) **doesn't** protect against them.
- Laurel points count toward the match total, on top of 1st and 2nd place.

Ideas for later, all permanent: a portal linking two spaces, a reroll space, a fork where the track splits.

## 3. Board catalogue (first set)

| Board | Shape | Length | Corners | Tiles | Character |
|---|---|---|---|---|---|
| **Meadow Run** | U | 30 | 2 | none | The current board. Plain, for learning the racers. |
| **Serpent Path** | S, three legs | 33 | 4 | Tailwinds on the straights, mud on corners, 2 laurels | More corners, so corner racers shine. |
| **Crossroads** | Path that crosses over itself once | 32 | 3 | Pitfalls near the crossing, 1 laurel | Tight racing around the crossing, where the pitfalls are. |
| **Sungai** (Nusantara) | River that zigzags | 36 | 6 | Rapids (tailwind), whirlpools (pitfall), mud banks, 3 laurels | Busy and swingy. The home board for the Nusantara pack. |

In a physical edition, two boards share one double-sided printed board.

## 4. Choosing boards

A room setting the host picks in the lobby:

- **One board** for the whole match.
- **Rotate**: each race uses the next board in a list.
- **Random**: each race draws a board.

The board for the next race is shown before the secret pick, so players can choose racers that suit it.

## 5. What has to change

| Area | Change |
|---|---|
| Board files | `boards/*.json` in a shared folder, plus a build script that checks the grid path and marks the corners. |
| Web | `board.ts` and `scripts/board-art.ts` read the board file instead of hard-coded segments. Tiles and corner colouring get designs that stay readable on a phone. |
| Server | Race state holds the board id. Tile resolution joins the turn flow after landing abilities. |
| Scoring | Laurel points are added to the match total and shown on the scoreboard. Tie-break rules in PLAN.md stay as they are. |
| Protocol | The projected view carries the board id. Tiles never change, so there is no tile state to send. |
| Tests | Every board file is checked: one continuous path, at least 2 corners, every space has a zone, no tile on the start or the finish. Plus golden replays on each board. |

## 6. Physical edition

The digital game comes first, but nothing in it should stop a printed version. Rules that keep that door open:

1. **Everything the server tracks must be visible on the table.** Each piece of state needs a physical form: a token, a flipped card, a die left showing. If a rule can only work because a computer remembers something, it gets redesigned.
2. **Boards are fixed prints.** Zones and tiles are printed, which is why tiles are permanent.
3. **Only six-sided dice.** At most two at once (Icarus).
4. **Resolution order must be learnable without a screen.** The order "active racer first, then turn order; landing abilities, then the tile" goes on a player aid card.
5. **Keep the component list short.** Shared tokens are preferred over racer-specific ones. [roster-v2.md](roster-v2.md#physical-components) lists what each racer needs.

## 7. Effect on the roster

- The board-shape racers in roster-v2.md are written in terms of corners and straights, so they work on any board that follows the rules above.
- Minotaur and Timun Mas stay dropped: they placed tiles during the race, and tiles are now permanent prints. Racers that use the printed tiles in their own way are still possible, for example one that is never affected by tiles, or one that triggers a tile's effect twice.
