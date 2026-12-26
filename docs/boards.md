# Boards

Status: **implemented**, except the print edition. The boards are in [`content/boards`](../content/boards), and `content/content.go` checks the rules below.

Companion to [roster-v2.md](roster-v2.md), whose board-shape racers (Phaethon, Naga Basuki) must work on every board here.

Every board must also work as a **printed board** in a possible physical edition. Section 7 lists what that means.

## 1. What a board is

A board is **data**, not code. Each board is one JSON file that both the Go server and the web client read:

| Field | Meaning |
|---|---|
| `id`, `name` | e.g. `meadow-u`, "Meadow Run" |
| `length` | Number of the finish space. Not always 30. |
| `spaces[]` | One entry per space, 1 to `length`, plus the start space and the two finish spots: its grid cell (column, row), `zone`, and an optional `tile`. A space is a corner when the track changes direction on it; the build script works that out and stores it. |
| `art` | Theme for the background (meadow, ruins, crossing, temple), drawn by `web/scripts/background-art.ts`. |

Rules for every board:

1. The track is one path from start to finish. No loops and no laps, so "ahead", "behind" and "passing" keep their current meaning.
2. **Square spaces and 90° corners.** The track is a chain of square spaces. Where it turns, it turns 90° on a single corner space. Square spaces use the board's area better than curves, print cleanly and fit tiles that fill a whole space. Every board has at least **2 corners**, so corner racers always have something to work with.
3. **Every space has a zone**: `straight` or `corner`. A corner space is rounded on the outside of the turn, so players can see it at a glance.
4. **The start is one long space** at the beginning of the track, part of the track's own shape. All racers stand on it together, overlapping like physical figures would, so it only needs to be long, not divided into lanes. It takes the room of the first spaces, so a board has slightly fewer playable spaces than its outline could hold.
5. **The finish has two spots** after the last space: **2nd** first, then **1st** at the very end. They don't have to be square.
6. No tile on the start or the finish.
7. **Tiles sit only on spaces numbered by 5** (5, 10, 15…). A board can leave any of those plain, but never puts a tile elsewhere. Players count the distance to a tile in fives, and every printed number marks a place a tile could be.
8. **A board fits in a grid of 12 by 12 cells**, start and finish included. The longest side decides how big a space is drawn, so a wider board would have smaller spaces than the others, on a screen and in print.

## 2. Tiles

**Tiles are permanent.** They are printed on the board: never used up, moved, added or removed during a race. The state of a board never changes, so the board id alone tells a client everything about it.

| Tile | Effect |
|---|---|
| **Laurel** | A racer that moves onto a laurel scores +1 point for its player. Staying on it, for example by moving 0, doesn't score again. |
| **Tailwind +n** | A racer that ends a move here moves forward n (1–3). |
| **Pitfall −n** | A racer that ends a move here moves back n (1 or 2). Never 3: the Tortoise always moves 3, so he could fall back to the same space for ever. |
| **Trip** | A racer that ends a move here trips. |

How tiles resolve:

- A tile fires when a racer **ends any move** on it, its own move or one caused by an ability. Being knocked onto a pitfall is part of the fun, and so is pulling a rival onto a laurel by mistake.
- The tile resolves **first**, then the racers' abilities (passing, landing, "after I move"), counted from the space where the tile leaves the racer. If an ability then moves a racer onto another tile, that tile goes off before the next ability.
- What a tile gives is kept: a racer that lands on a laurel and is then dragged off it still has the point.
- Movement caused by a tile **never triggers another tile**, and it doesn't trigger passing abilities. That stops chains like a tailwind onto a tailwind.
- Tiles belong to the board, not to a racer, so immunity (Hermes, Gatotkaca, Barong's aura) **doesn't** protect against them.
- Laurel points count toward the match total, on top of 1st and 2nd place.

Ideas for later, all permanent: a portal linking two spaces, a reroll space, a fork where the track splits.

## 3. How a board looks

The same drawing serves the screen and the print. The UI design canvas shows it on Serpent Path.

**Track**

- Plain spaces cycle through six saturated colours: pink, green, blue, yellow, purple, orange. Neighbouring spaces never share a colour.
- A plain space numbered by 5 shows its number, white with a black outline.
- A corner space is rounded on the outside of the turn, with a radius of about 40% of a space. The inside stays square.
- Every line inside the track is black and the same width (2 px on screen). A thicker black outline, about 6 px, runs round the outside of the whole track, the start and the finish included.
- No black text. Text is coloured (white, purple, red) with a black outline as wide as the other lines.

**Start and finish**

- **Start**: one long white space, rounded at the open end, with START in purple.
- **2nd**: a grey space with the checkered finish line on its edge and a silver medal on a ribbon, marked 2.
- **1st**: a gold space at the very end, rounded at the open end, with a gold trophy marked 1.

**Tiles**

A tile's art fills its whole space and is cropped by the space's edges. The black border is drawn on top, so it stays the same width everywhere.

| Tile | Art |
|---|---|
| **Tailwind +n** | A wide green arrow on light green. Its tail is cut off by the back edge, and its tip and both barbs touch the other three edges. It points the way the track runs, so it turns with the track. "+n" in white sits on the arrow. |
| **Pitfall −n** | The same arrow in red on light red, pointing back down the track, with "−n". |
| **Laurel** | Three stacked stars (red, orange, yellow) on blue, zoomed in until the "1" fits in the smallest star. The two outer stars are cropped by the space. |
| **Trip** | A yellow comic burst on orange, larger than the space and cropped by it, tilted 30° counter-clockwise. A big red "TRIP!" may break out of the burst. |

## 4. Board catalogue (first set)

| Board | Shape | Grid | Length | Corners | Tiles | Character |
|---|---|---|---|---|---|---|
| **Meadow Run** | U | 11 × 12 | 30 | 2 | none | The current board. Plain, for learning the racers. |
| **Serpent Path** | S, three legs | 11 × 7 | 34 | 4 | Tailwind +2 on 5 and +3 on 30, pitfall −2 on 15, laurel on 20, trip on the corner at 25 | More corners, so corner racers shine. |
| **Crossroads** | Path that crosses over itself once | 12 × 12 | 32 | 3 | Pitfall −2 on 5, 25 and 30, laurel on 20. Spaces 3 and 27 share the crossing | Tight racing around the crossing, where the pitfalls are. |
| **Temple of Gongs** (Nusantara, id `sungai` from its old name) | Steps that zigzag up, in a stone yard with gongs and stupas | 7 × 9 | 36 | 6 | Tailwind +2 on 5 and +3 on 25, pitfall −2 on 30, trip on 15, laurels on 10, 20 and 35 | Busy and swingy. The home board for the Nusantara pack. |

Each board has its own race music (`web/src/lib/audio/music.ts`): a galop, a snake charmer's tune, a shuffle blues and a gamelan.

In a physical edition, two boards share one double-sided printed board.

## 5. Choosing boards

A room setting the host picks in the lobby:

- **One board** for the whole match.
- **Rotate**: each race uses the next board in a list.
- **Random**: each race draws a board.

The board for the next race is shown before the secret pick, so players can choose racers that suit it.

## 6. What had to change

| Area | Change |
|---|---|
| Board files | `boards/*.json` in a shared folder, plus a build script that checks the grid path and marks the corners. |
| Web | `board.ts` and `scripts/board-art.ts` read the board file instead of hard-coded segments. Tiles and corner colouring get designs that stay readable on a phone. |
| Server | Race state holds the board id. Tile resolution joins the turn flow before the racers' abilities. |
| Scoring | Laurel points are added to the match total and shown on the scoreboard. Tie-break rules in PLAN.md stay as they are. |
| Protocol | The projected view carries the board id. Tiles never change, so there is no tile state to send. |
| Tests | Every board file is checked: one continuous path, at least 2 corners, within 12 by 12 cells, every space has a zone, tiles only on multiples of 5, no tile on the start or the finish. Plus golden replays on each board. |

## 7. Physical edition

The digital game comes first, but nothing in it should stop a printed version. Rules that keep that door open:

1. **Everything the server tracks must be visible on the table.** Each piece of state needs a physical form: a token, a flipped card, a die left showing. If a rule can only work because a computer remembers something, it gets redesigned.
2. **Boards are fixed prints.** Zones and tiles are printed, which is why tiles are permanent.
3. **Only six-sided dice.** At most two at once (Icarus).
4. **Resolution order must be learnable without a screen.** The order "active racer first, then turn order; the tile, then the racers' abilities" goes on a player aid card.
5. **Keep the component list short.** Shared tokens are preferred over racer-specific ones. [roster-v2.md](roster-v2.md#physical-components) lists what each racer needs.

## 8. Effect on the roster

- The board-shape racers in roster-v2.md are written in terms of corners and straights, so they work on any board that follows the rules above.
- Minotaur and Timun Mas stay dropped: they placed tiles during the race, and tiles are now permanent prints. Racers that use the printed tiles in their own way are still possible, for example one that is never affected by tiles, or one that triggers a tile's effect twice.
