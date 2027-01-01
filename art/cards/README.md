# Racer cards

The illustrated cards of the base set (26), the Nusantara pack (13), the Tall Tales pack (14) and the Norse pack (12), and the scripts that build them. Python 3 only, no packages.

| Path | What it is |
|---|---|
| `racers.py` | Name, ability, card text and colour scheme of each racer. The rules themselves are in [roster-v2.md](../../docs/roster-v2.md) |
| `illustrations/` | The cleaned illustrations, 900 × 1000 px, and `layout.json`: the horizon and the figure's top and bottom in each image. Ratatoskr's top is set by hand, as his tree goes up past the edge, and so is Springheel's horizon, so that his picture fills the frame |
| `build.py` | Builds each set into its own HTML page. The number on a card counts within its set, next to the set symbol: a wreath for the base set, a kawung flower for the Nusantara pack, an open book for the Tall Tales pack, a hammer for the Norse pack |
| `web.py` | Exports the racers that are in the game to the web app: pictures and faces in `web/public/racers/`, colours and frame in `web/src/lib/racerArt.ts`. Run it again after changing one of their illustrations, colours or the frame |
| `canvas_images.json` | Address of each illustration's uploaded copy on the design canvas, and its SHA-256. `build.py --canvas` links these copies and stops if an illustration has changed since its upload |
| `clean_art.py` | Turns a generated image into a cleaned illustration (macOS only, uses `sips`) |
| `build.py`, `clean_art.py` together | When a figure is shown so small that its picture is narrower than the frame, `clean_art.py` stretches the picture's outer edges to fill it. How much depends on `layout.json`, so clean a picture again after changing its entry there |
| `fonts/` | Titan One and Grandstander, both under the SIL Open Font License |
| `eyes.py` | Eye repairs per racer, used by `clean_art.py`: one round pupil inside each eye |
| `fixes.py` | Drawing repairs per racer, used by `clean_art.py`: missing outlines, enclosed sky, empty clouds, ink weight of small things, areas in the wrong colour (`WASH`), things taken out of the picture (`GONE`), and Springheel's springs (`SPRING`) |
| `guests.py` | Racers that turn up on another racer's card: where each one goes, how large, and what it replaces. Tuyul and Andvari, redrawn for their own cards, go in this way too. Used by `clean_art.py` |
| `cut.py` | Cuts a guest out of its picture (needs Pillow) |
| `ink.py` | Redraws the black lines of an image with one pen, for images whose lines differ in weight (`EVEN` in `fixes.py`) |
| `originals/` | The images as generated, 1024 × 1280 px. **Not in git** (about 50 MB) |

```bash
cd art/cards && python3 build.py && open out/cards.html out/cards-nusantara.html out/cards-tales.html out/cards-norse.html
```

To change a card's text or colours, edit `racers.py` and build again. The sky and ground are painted into the illustration, so after changing those two colours also run `clean_art.py` for that racer; this needs its original.

The illustrations were generated with Figma's AI image tool and then cleaned. The originals of racers 2–4, 6–8 and 11–38 are also in the Figma file "Myth Marathon card art".

Echo has two originals: `14-echo.png` is only the scene, and `14-echo-figure.png` is Echo alone. `clean_art.py` draws her three times at the same size, paler to the left.

## What belongs in an illustration

Everything beside the racer has to say something about its story, its character or its ability: Hel's hound, the goat whose mead the Einherji drink, the bird that Njord's wind blows away. An animal that is only there to fill a corner is left out, and a scene with just the racer is fine.
