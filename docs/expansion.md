# Expansion ideas: boards and racers

Status: **the first package is implemented**: the boards Beanstalk, Fairy Rings, Hidden City and Mountain Pass, and the racers Sisyphus, Pegasus, Davy Jones and Don Quixote (the Tall Tales pack) and Tuyul (Nusantara). So is the Norse pack in section 4. The rest is a proposal. Companion to [boards.md](boards.md) and [roster-v2.md](roster-v2.md).

The numbers come from quick simulations with plain pawns (no abilities, except the one being tested), 20,000 to 40,000 runs each. They show whether an idea is roughly sane, not whether it is balanced. An average racer scores about 1.5 points a race in them, with 4 and 2 points for 1st and 2nd, the average of the real prizes.

## 1. Boards

### Rules the new boards need

1. **The number on a space says how far the finish is.** Higher is always ahead, on any road, so "leader", "last" and "ahead" keep their meaning.
2. **Two roads are separate places**, and with a high enough roll you choose one when your own move goes past the fork. The rules are in [boards.md](boards.md#forks).
3. **A crossing is one space for both ways**, with a traffic light that changes every round. See [boards.md](boards.md#traffic-lights).
4. **Jumps are tiles.** Vines, warps and the giant's boot fire when a move ends on them, sit on multiples of 5, and never set off a second tile. So a warp can't bounce a racer back at once.
5. **A tile that sends you to the start does so every time**, so a printed game needs no marker. The layout keeps the race from going on for ever: moving always 3 or always 5, as the Tortoise does, must reach the finish from every space.
6. **No laurel before a boot that sends you back past it**, or racers collect it twice. Between fairy rings that is allowed: there it is the point.

### Beanstalk (jumps)

Climbing vines, and a giant who kicks you out. Length 36.

| Space | Tile |
|---|---|
| 10 | Vine up to 16 |
| 15 | **Giant's boot**: down to 11 |
| 20 | Vine up to 34 |
| 25 | **Giant's boot**: down to the start |
| 35 | Laurel |

Since version 1.2.2 the track only goes sideways and up, every vine grows straight up and every boot kicks straight down. In the real game (bots, 380,000 races on this board) somebody is kicked in 77% of the races, the boot on 15 is hit 1.17 times a race, and 76% of the kicks come before anyone has finished. The Tortoise makes 83 here, where the average is 100. The last corner is on 29 on purpose. A draft with one on 35 let Naga Basuki, the Kraken and the Headless Horseman hold everyone on 32 for ever (4 of 825,000 races never ended), because Naga then stopped even a high roll just short of the finish. Since 1.2.2 he takes his 1 off the whole roll, so that no longer happens.

What follows was measured on the second shape, of version 1.2.1, with a vine from 10 to 18, one from 20 to 32 and the boot on 15 down to 4. The second boot came with it. In the real game (bots, 120,000 races on this board) somebody is kicked in 76% of the races, against 53% with the boot on 25 alone. The boot on 15 is hit 0.91 times a race, and 83% of those before anyone has finished, so there is still a race to run. Both boots follow one rule: straight down, to the first space below. For that the track got a new shape, 9 × 9, in which 4 lies below 15. On the old shape only 30 would have fitted, and that sends the Tortoise round for ever. Pegasus (45 to 86) and the Tortoise (79 to 121) do better on the new shape.

The rest was measured on the first shape, with vines from 10 to 22 and from 20 to 32. A pawn needs 10.5 turns on average, against 10.8 on a plain track of 36, but the spread is more than twice as wide (4.3 turns against 1.6). About 1 pawn in 5 is kicked back to the start. In the real game (bots, 2,000 matches) the Tortoise is kicked in 35% of his races, the others in 18%. The track is bent so that 22 lies above 10, 32 above 20 and the boot above the start: two upright vines that don't touch, and one straight fall. With the first vine from 5 to 15 he was kicked in only 5%; layouts nearer to 50% cost him too many points.

### Fairy Rings (two-way warps)

Length 36. Rings **5 ↔ 25** and **10 ↔ 30**, laurels on 15 and 20, right between them, and a trip on 35: end a move on a ring and you stand on its twin, forwards or backwards. The way forward skips the laurels, the way back gives another go at them, so a racer that won't win can play for laurels instead. In the real game (bots, 5,000 matches) somebody takes 2 or more in 26% of the races, against 7% with the only laurel on 5. The average stays about the same as a plain track (10.7 turns). Racers that push and pull (Kraken, Cyclops, Robin Hood) get a new use: knocking somebody onto the right ring. Of all layouts with a laurel inside every pair, only a few don't send the Tortoise round for ever; 10 ↔ 20 around a laurel on 15 does.

A pair 5 ↔ 25 was too swingy (spread 6.0), and with 15 ↔ 30 the Tortoise could go round for ever. A test plays him from every space of every board.

### Hidden City (traffic lights)

Length 32. The track crosses itself on 5 = 15 and on 20 = 30, with a traffic light on each. Racers bunch up at red, which is good for Kumbakarna. Rules and numbers in [boards.md](boards.md#traffic-lights).

### Mountain Pass (a fork)

Length 33, the same shape on both sides. A short mountain with two roll checks (2 or more to enter, 5 or more past the summit), next to a river that is 6 spaces longer, with laurels and tailwinds. The first version had two roads of the same length and no gate; it gave little to choose between. Rules in [boards.md](boards.md#forks).

### Later: Labyrinth

Two forks and one pair of warps, once the parts above have proved themselves.

## 2. Racers

Twelve, the size of the Nusantara pack. The first ten are new figures from everywhere, the last two could join Nusantara. Each starts from a kind of effect we lack, with its own twist from the myth.

| Racer | Ability | Fills |
|---|---|---|
| **Proteus** | Before the race I draw 3 unused racers and put them in a row. I have the ability of the first, and change to the next at every corner. | Flexible: a small plan, made for this board |
| **Kitsune** | At the start of my turn, I may take on the ability of a racer within 3 spaces of me, until my next turn. | Flexible: whoever is near |
| **Orpheus** | Before the race I bring back a racer that has already raced, and use its ability. If I start a turn alone in the lead, I look back and lose it. In the first race I draw 2 unused racers and keep 1. | Flexible: grows during the match |
| **Janus** | When I roll a 1 or a 2, the turn order runs the other way from now on. | Turn order |
| **Pegasus** | I start on the first corner. I move my roll −1 (at least 1). | Head start |
| **Sisyphus** | I move my roll plus a bonus, which grows by 1 each move, from 0 up to 3. On a 1 I move back by it instead, and it resets. (Until 1.2.2 he started with 3 points and lost one on every 6.) | A bonus that builds up and breaks |
| **Davy Jones** | Once per race, at the start of my turn, I may drag one racer on my space or up to 3 ahead to the start with me. Its player loses 2 points. | Shared disaster |
| **Spring-heeled Jack** | I don't count corners when I move, and never stop on one. | Skips spaces |
| **Cinderella** | Whenever any racer rolls a 1, the clock strikes. At the 5th strike the race ends at once, and the racers furthest ahead take the places still open. | Ends the race |
| **Don Quixote** | Whenever I trip, I score 1 point. | Harvests points |
| **Batara Kala** | When a racer passes me, I take the next turn, and play goes on from me. Once per round. | Turn order |
| **Tuyul** | Whenever I end my move on another racer's space, I steal 1 point from its player. | Harvests points |

### What the simulations say

- **Sisyphus**, as he was until 1.2.2. With 6 points he makes 4.4 to 4.7 a race, about 3 times the average, without ever needing to finish. With 3 he makes 1.5 to 1.8, about average.
- **The Hare and Sisyphus since version 1.2.3** (bots, 90,000 matches with all racers and boards, average racer = 100): the Hare makes 108, against 115 before, and Sisyphus 119, against 108. If the Hare only lost his move when he falls asleep, and not his next turn, he would make 131, the most of all.
- **Spring-heeled Jack.** Skipping occupied spaces as well was much too strong: skipping only those doubled his points (2.9). Corners alone give 2.0 on Meadow Run and 2.8 on Temple of Gongs, which has 6 corners. He may need a catch on such boards.
- **Pegasus.** He gains 1.1 turns on Meadow Run and loses 0.6 on Temple of Gongs, so he is a pick for the right board.
- **Tuyul.** One point a race already takes a plain pawn from about 1.5 to 2.3. Since version 1.2.1 he steals every time, which makes him the strongest racer: 160 where the average is 100, against 113 with one theft a race. Once a race from each player would give 135.
- **Cinderella.** The 5th strike comes before the normal end in about 6 or 7 races out of 10 with 4 players. With the 3rd it was 9 out of 10.
- **Don Quixote** scores only for trips since version 1.2.1. That makes him average (100, from 164) and evens out the boards: 1.2 points a race on Meadow Run to 2.5 in the Hidden City, against 2.1 to 3.4. Scoring only for being moved back would leave him at 132, and strongest on Crossroads. Earlier, measured in the real game with all current racers (bots, 150,000 matches). Without a cap he makes 2.8 points a race, 1.6 of them from bad luck, where an average racer makes 1.8 and Icarus, the strongest, 2.4. A cap of 3 gives 2.4. We start without a cap and tune after playtests. The rare extremes (8 or more in 2% of races, once 26) are what to watch, probably racers that push back every turn, like Nyi Roro Kidul.
- **Not simulated:** Proteus, Kitsune, Orpheus, Janus, Batara Kala.

The five that are built, before version 1.2.1, in the real game (bots, 180,000 matches with all racers and boards, average racer = 100): **Don Quixote 140**, the strongest of all 43, though he wins the race less often than most; **Sisyphus 102**; **Tuyul 97**; **Pegasus 82**; **Davy Jones 66**. Davy Jones is there to spread chaos and stop a runaway leader, not to win, so he scores little himself. Counting the points his victim loses, he ranks about 39th of 43. With a reach of 1 he would be the weakest, and with 3 points lost about 32nd. Earlier versions gave him the points instead: 1 point made 113 and 2 made 160.

The second part of Tall Tales, version 1.3, in the real game (bots, 60,000 matches with all racers and boards, average racer = 100): **Springheel 111, Goldilocks 108, Remora 107, Cyrano 106, Munchausen 105, Ahab 101, Cinderella 101, Faust 100, Mad Hatter 82, Paul Bunyan 78**. What was tried first (20,000 matches each):

- **Faust** with 2 points to spend or keep: 176 without ever paying, because the points alone are worth that much. Letting him pay with his player's earlier points as well never helped: 119 instead of 129 when he saved it for the last stretch, and 25 when he always paid. So his coins aren't points.
- **Ahab** with +1 behind his whale and 2 points for passing it: 173. With 1 point 136, with only the +1 99. Without the +1, since version 1.4.1, he scores 1 point **every** time he passes it, not just the first (210,000 matches each): **126** instead of 104, the strongest of all 65, just ahead of Valkyrie (123). Hunting a weak racer, which is passed more often, makes it 132. If that turns out to be too much, at most 2 points a race gives 117.
- **Munchausen** moving double when wrongly doubted: 140. With 2 more it makes no difference how often he is doubted, as long as he lies about 2 in 5 of his low rolls.
- **Cyrano** challenging only when he or the other racer ends a move there: 97. Since he may also do so when a crowd leaves him alone with one, and at the start of his turn, 106 (12,000 matches).
- **Cinderella** without her point: 64.
- **Bunyan** with 5 footprints, or all of them: no stronger than with 3.

### Rulings to settle

- A copied once-per-race ability can be used once by the copier, whoever used it before.
- Proteus, Kitsune and Orpheus never copy each other, or an ability that only works before the race (Pegasus).
- A tripped racer loses the extra turn Batara Kala would take.
- Hermes and racers with Ondel-Ondel can't be dragged by Davy Jones; then he can't choose them.

## 3. What the engine needs

| Need | For | Size |
|---|---|---|
| Jump tiles, once-a-race marker | Beanstalk, Fairy Rings | Small: a new kind of tile |
| Points during a race | Don Quixote, Tuyul | Small: laurels already do this |
| Turn order that can change | Janus, Batara Kala | Medium: order is a fixed list today |
| Borrowed abilities | Proteus, Kitsune, Orpheus | Medium: abilities are looked up by racer in one place, but that lookup expects a single owner, and a copy makes two |
| Branches | Mountain Pass, Labyrinth | Done: every racer has a road besides its number |

The first two rows are done. Suggested order for the rest: turn order and borrowed abilities; then Mountain Pass.

## 4. The Norse pack

Status: **in the game.** Twelve racers, the size of the Nusantara pack: Skuld, Fenrir, Vidar, Njord, Ratatoskr, the Einherji, Surtr, the Valkyrie, Andvari, Sleipnir, Jörmungandr and Hel. Cards and rulings are in [roster-v2.md](roster-v2.md). Norse came first because the roster already had about 15 Greek figures and only Loki from the north, and because ideas we wanted anyway (fate, a doomed wolf, rising from the dead, the end of the world) are Norse stories already.

They play into each other: the Einherji's falls feed Hel and bring Ragnarök closer, and when Surtr burns the world, Vidar is still standing, as in the myth.

### Rules for new racers that came out of it

- **No racer that gains from tripping may trip by choice.** Choosing it is no choice: falling on the first turn was always best.
- **Nobody may be unable to give way.** That is why Heimdall, who guarded the last space and never crossed the line, was dropped: he clashed with Kumbakarna, who must never share his.
- **No special exceptions.** Who doesn't roll doesn't pass a roll check, and nobody may choose to stop before the finish.

### Strength

Measured in the real game: bots, all 55 racers, all boards, 3 to 5 racers, 900,000 races. The average racer is 100. The older 43 run from 66 (Davy Jones) to 160 (Tuyul, since version 1.2.1).

| Racer | Index | Racer | Index |
|---|---|---|---|
| Njord | 125 | Skuld | 101 |
| Valkyrie | 122 | Hel | 99 |
| Ratatoskr | 120 | Einherji | 97 |
| Vidar | 119 | Surtr | 90 |
| Fenrir | 111 | Andvari | 85 |
| Sleipnir | 105 | Jörmungandr | 83 |

The world burns in about 1 of 6 races with Surtr. Fenrir takes himself out in 43% of his, as bots pull whenever he is behind.

## 5. Kept for later packs

| Pack | Ideas |
|---|---|
| **Greek** | *Nemesis*: when another racer rolls, I roll too; on the same number I do something with it. She is a Greek goddess, so the name fits there. Also Proteus and Orpheus from section 2 |
| **Japanese** | Kitsune from section 2, and other yokai: a kappa, a tanuki |
| **Chinese** | The Great Race of the zodiac: the Jade Emperor's animals already race each other. Sun Wukong and maybe a board come with it |
| **Tall Tales** | Janus. Cinderella and Surtr both end the race, so never in the same pack |
| **Nusantara** | Batara Kala |
