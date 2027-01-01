# Boards

Status: **implemented**. `web/scripts/print.mjs` prints the boards for playtests on paper, two A4 pages each. The boards are in [`content/boards`](../content/boards), and `content/content.go` checks the rules below.

Companion to [roster-v2.md](roster-v2.md), whose board-shape racers (Phaethon, Naga Basuki) must work on every board here.

Every board must also work as a **printed board** in a possible physical edition. Section 7 lists what that means.

## 1. What a board is

A board is **data**, not code. Each board is one JSON file that both the Go server and the web client read:

| Field | Meaning |
|---|---|
| `id`, `name` | e.g. `meadow-u`, "Meadow Run" |
| `length` | Number of the finish space. Not always 30. |
| `spaces[]` | One entry per space, 1 to `length`, plus the start space and the two finish spots: its grid cell (column, row), `zone`, and an optional `tile`. A space is a corner when the track changes direction on it; the build script works that out and stores it. |
| `art` | Theme for the background (meadow, ruins, crossing, temple, beanstalk, fairy, city, meru), drawn by `web/scripts/background-art.ts`. |
| `fork` | Optional: a second, shorter road next to part of the track. It has the number of the first space after the split (`from`), the space where the roads meet (`to`), both roads' names, and the spaces of the high road. A space there may have a `check`: the roll it takes to get past. The first one must. `spaces[]` holds the low road. |

Rules for every board:

1. The track is one path from start to finish. No loops and no laps, so "ahead", "behind" and "passing" keep their current meaning. It may split into two roads that meet again; see [Forks](#forks).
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
| **Beanstalk** | A racer that ends a move here climbs to the space where the vine ends, always further on and straight above it, so every vine grows upright. |
| **Fairy ring** | Rings come in pairs. A racer that ends a move on one comes out of the other, forwards or backwards. |
| **Giant's boot** | A racer that ends a move here is kicked straight down to the first space below it, every time. If that is the start, the racer begins again. No marker to keep, so it works in print. The boot must stand where the Tortoise, who always moves 3 or 5, can't go round for ever; a test checks that. |
| **Traffic light** | Stands where the track crosses itself, so one space has two numbers. Green: walk past or onto it. Red: a move along the track stops in front of it, and nobody can walk or be pushed onto it. A racer that stands there when it turns red is knocked 1 space ahead and trips. See below. |

How tiles resolve:

- A tile fires when a racer **ends any move** on it, its own move or one caused by an ability. Being knocked onto a pitfall is part of the fun, and so is pulling a rival onto a laurel by mistake.
- The tile resolves **first**, then the racers' abilities (passing, landing, "after I move"), counted from the space where the tile leaves the racer. If an ability then moves a racer onto another tile, that tile goes off before the next ability.
- What a tile gives is kept: a racer that lands on a laurel and is then dragged off it still has the point.
- Movement caused by a tile **never triggers another tile**, and it doesn't trigger passing abilities. That stops chains like a tailwind onto a tailwind, and a racer from bouncing between two fairy rings.
- Tiles belong to the board, not to a racer, so immunity (Hermes, Gatotkaca, Ondel-Ondel's aura) **doesn't** protect against them.
- Laurel points count toward the match total, on top of 1st and 2nd place.

A laurel never stands before a boot, so nobody collects it twice that way. Ideas for later, all permanent: a reroll space.

### Traffic lights

The Hidden City crosses itself twice, and each crossing has a light.

1. **One is green while the other is red.** The one on 5 = 15 starts green.
2. **They change at the start of every round**: just before the turn of whoever went first in the race, also if that racer misses its turn or is out of the race.
3. **Red stops everyone in front of it**, on both ways that cross: a racer's own move, a push and a tile. A racer pushed back onto it goes one further. Leaps go over it.
4. **When a light turns red, the traffic hits everyone on it**: they go 1 space ahead and trip. Like any tile's move, it sets off no other tile, no ability protects against it, and the racers' abilities do react to where they end up.
5. **Kumbakarna throws a racer onto a red light** if it is right in front of him, and it trips. This follows the rule for endless loops: the light would send the racer back to him, he would throw it again, and so on, so it goes round once and stops. The racer misses the green round there, is knocked on when the light turns red again, and so gets past him. Eris can also swap a racer onto a red light.

A round is as long as the time between two of your turns, so whoever ends its move on a green light is hit before it moves again, unless something else moves it first. The choice is before that: jump, take the roll or use an ability, or stay short of it.

Knocked **ahead**, not back: with 2 back, Kumbakarna asleep in front of a light and Medusa behind him could hold everyone there (25 of 36,000 simulated races never ended), and with 3 back so could Arjuna and Naga. Knocked ahead, every racer that is hit gets away from the light, and 18,000 simulated races all ended within 250 actions.

The lights also bring racers together. Kumbakarna bumps somebody 5.3 times a race here, against 3.3 on Meadow Run, and scores a little above average (106 against 100). In the version before, without lights, a racer on a crossing held up the others: that came to 4.7. A race has about 3 hits and 7 waits, and takes 45 actions, against 37 on Meadow Run.

On the older Crossroads the track only passes over itself: spaces 3 and 27 are two spaces.

### Forks

1. **The high road is the shorter one, with roll checks.** A check says what a racer must roll to get past: on Mountain Pass a 2 or more to enter, on space 14, and a 5 or more on the summit, space 19. Only the die counts, before anything is added, and it must be the racer's own roll for this move.
2. **You choose when your own move goes past the fork** with a high enough roll. Any other move past it takes the low road. So the Tortoise (who never rolls), Echo repeating a roll, Arjuna's 2 after a volley and a racer put to sleep by Morpheus go along the river. When Echo rolls for herself she can go up. When the time runs out it is the low road too.
3. **A move that rolled too low for the summit ends there**, and the racer stays until it rolls enough. Pushes, leaps and tiles aren't checked. The Tortoise can only be up there by another racer's doing. It never rolls, so it doesn't get past the summit either, and stays there unless another racer moves it on. If it is the only one left in the race there, the race ends.
4. **Numbers say how close the finish is**, on either road. So the high road skips some: on Mountain Pass it goes from 7 to 14. So the lead, last place, who is behind whom and the nearest racer ahead go by the distance to the finish, whichever road a racer is on. Steps and reach are counted along the road, so 14 is one step from 7.
5. **A pitfall near the entrance drops a racer back in front of the fork.** That racer can't take the high road again in this race. Being pushed back out by a racer doesn't count as a fall.
6. **The roads are separate places.** Racers share a space, pass and land on each other only on their own road. A racer pushed back past the space where the roads meet goes onto the low road. No ability that reaches a number of spaces, or the space directly ahead, reaches from one road to the other: there is no way across. Past the space where the roads meet it is one road again, within reach from both. A leap to a racer, like Moon Cow's or Dracula's, goes to that racer's road, check or not, and Eris can swap racers between the roads.
7. One road may have more corners than the other, but the difference is even, so Phaethon leaves both the same way up.

## 3. How a board looks

The same drawing serves the screen and the print. The UI design canvas shows it on Serpent Path.

**Track**

- Plain spaces cycle through six saturated colours: pink, green, blue, yellow, purple, orange. Neighbouring spaces never share a colour.
- A plain space numbered by 5 shows its number, white with a black outline.
- A corner space is rounded on the outside of the turn, with a radius of about 40% of a space. The inside stays square.
- Every line inside the track is black and the same width (2 px on screen). A thicker black outline, about 6 px, runs round the outside of the whole track, the start and the finish included.
- No black text. Text is coloured (white, purple, red) with a black outline as wide as the other lines.

- The space where the track splits and the one where the roads meet are blue, with a white arrow along each way on. They are plain spaces. A roll check shows a mountain, the roll and TO PASS.
- An arrow on a pitfall points to the space before it, also in a corner.
- Where the track splits, both roads carry their numbers, and their names stand between them, each with an arrow to its road.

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
| **Beanstalk** | A green vine with leaves on light green, without a number. The vine itself hangs behind the track, from the tile to where it ends. |
| **Fairy ring** | Six toadstools in a ring, without a number. The two of a pair share their colours and a sign in the middle: pink caps on purple with a star, yellow caps on teal with a moon. |
| **Giant's boot** | A brown boot on light brown, with a red "KICK!". No arrow: the kick shows where to. A giant's leg comes down on the racer, which whirls through the sky, straight down onto the first space below, and goes on whirling there for a while. So a board with a boot always stands upright on the screen. |
| **Traffic light** | A light on a zebra crossing: on red ground with the top lamp lit, or on green ground with the bottom one. It changes during the race. |

## 4. Board catalogue

| Board | Shape | Grid | Length | Corners | Tiles | Character |
|---|---|---|---|---|---|---|
| **Meadow Run** | U | 11 × 12 | 30 | 2 | none | The current board. Plain, for learning the racers. |
| **Serpent Path** | S, three legs | 11 × 7 | 34 | 4 | Tailwind +2 on 5 and +3 on 30, pitfall −2 on 15, laurel on 20, trip on the corner at 25 | More corners, so corner racers shine. |
| **Crossroads** | Path that crosses over itself once | 12 × 12 | 32 | 3 | Pitfall −2 on 5, 25 and 30, laurel on 20. Spaces 3 and 27 share the crossing | Tight racing around the crossing, where the pitfalls are. |
| **Temple of Gongs** (Nusantara, id `sungai` from its old name) | Steps that zigzag up, in a stone yard with gongs and stupas | 7 × 9 | 36 | 6 | Tailwind +2 on 5 and +3 on 25, pitfall −2 on 30, trip on 15, laurels on 10, 20 and 35 | Busy and swingy. The home board for the Nusantara pack. |
| **Beanstalk** | Climbs row by row into the clouds, never back down | 9 × 11 | 36 | 8 | Beanstalks from 10 to 16 and from 20 to 34, giant's boots on 15 (down to 11) and on 25 (down to the start), laurel on 35 | Shortcuts up, and two ways down: an early one and a cruel one. |
| **Fairy Rings** | A spiral in a dark wood | 11 × 9 | 36 | 4 | Rings 5 ↔ 25 and 10 ↔ 30, laurels on 15 and 20 between them, trip on 35 | Rings help some and throw others back, past two laurels to collect again. |
| **Hidden City** (`night-market`, its first name) | Two loops that cross themselves, in a city that only shows itself at night | 10 × 8 | 32 | 7 | Traffic lights on 5 = 15 (green at first) and 20 = 30 (red at first), laurel on 10, tailwind +2 on 25 | Timing and traffic jams. Everyone bunches up at red, right where Kumbakarna sleeps. |
| **Mountain Pass** (`mount-meru`, its first name) | A fork: over the mountain (14 to 25) or along the river (8 to 25), the same shape on the left as on the right | 12 × 10 | 33 by the river, 27 over the mountain | 14 on either road | Tailwind +2 on 5. Mountain: roll checks 2+ on 14 and 5+ on 19, pitfall −3 on 15, trip on 25. River: laurels on 10 and 20, tailwinds +2 on 15 and +1 on 25, the last one to where the roads meet | Luck and nerve: a short road that may hold you up, or a long one with points on it. A 6 from the summit lands on the trip tile. |

Each board has its own race music (`web/src/lib/audio/music.ts`): a galop, a snake charmer's tune, a shuffle blues, a gamelan, a tune that climbs with a stomping giant, a music box in the dark, a flute at a street party, and a march uphill.

On Mountain Pass, racers that may choose make 2.06 points a race by the river and 1.76 over the mountain, when bots choose at random. With a 4 on the summit instead of a 5 that would be 2.00 and 1.86. A bot goes over the mountain unless it would land on the pitfall or is 6 or more behind the leader; that comes to about 3 in 10 choices.

In a physical edition, two boards share one double-sided printed board.

## 5. Choosing boards

A room setting the host picks in the lobby:

- **One board** for the whole match.
- **Rotate**: each race uses the next board in a list. A match has 4 races, so a fifth board is never reached.
- **Random**: each race draws a board. None comes back before all the chosen ones have been played.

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
