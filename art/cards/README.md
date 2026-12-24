# Base set cards

The 26 illustrated cards of the base set, and the scripts that build them. Python 3 only, no packages.

| Path | What it is |
|---|---|
| `racers.py` | Name, ability, card text and colour scheme of each racer. The rules themselves are in [roster-v2.md](../../docs/roster-v2.md) |
| `illustrations/` | The cleaned illustrations, 900 × 1000 px, and `layout.json`: the horizon and the figure's top and bottom in each image. Hanuman's top is set by hand, so that his goat stands beside the name |
| `build.py` | Builds all cards into one HTML page |
| `clean_art.py` | Turns a generated image into a cleaned illustration (macOS only, uses `sips`) |
| `fonts/` | Titan One and Grandstander, both under the SIL Open Font License |
| `eyes.py` | Eye repairs per racer, used by `clean_art.py`: one round pupil inside each eye |
| `fixes.py` | Drawing repairs per racer, used by `clean_art.py`: missing outlines, enclosed sky, ink weight of small things |
| `originals/` | The images as generated, 1024 × 1280 px. **Not in git** (about 35 MB) |

```bash
cd art/cards && python3 build.py && open out/cards.html
```

To change a card's text or colours, edit `racers.py` and build again. The sky and ground are painted into the illustration, so after changing those two colours also run `clean_art.py` for that racer; this needs its original.

The illustrations were generated with Figma's AI image tool and then cleaned. The originals of racers 2–4, 6–8 and 11–26 are also in the Figma file "Myth Marathon card art".

Echo has two originals: `14-echo.png` is only the scene, and `14-echo-figure.png` is Echo alone. `clean_art.py` draws her three times at the same size, paler to the left.
