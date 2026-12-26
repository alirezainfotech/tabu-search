# Presentation

62 slides for a one-hour session, in two languages built from the same source:

| File | What it is |
|---|---|
| [`slides.html`](slides.html) | The English deck. One self-contained file with live animations, the lab-style demo (slide 35) and the live algorithm race (slide 46). Download it and open it in a browser. |
| [`slides.pdf`](slides.pdf) | Backup of the English deck: every slide in its final, finished state. |
| [`slides-fa.html`](slides-fa.html) | The Persian deck: the same slides, right to left, in the Shabnam font. The live parts (demo, race, charts) are in Persian too. |
| [`slides-fa.pdf`](slides-fa.pdf) | Backup of the Persian deck. |
| [`source/`](source) | What both decks are built from (see below). |
| [`assets/`](assets) | The Arak University logo used on the cover. |

GitHub shows `.html` files as code. To present, download a deck (or clone the repo) and open the file locally.

## Presenting

| Key | Action |
|---|---|
| → or Space | Next slide |
| ← | Previous slide |
| F | Fullscreen |

| Part | Slides | Time |
|---|---|---|
| Intro | 1 | 2 min |
| Part 1: The problem | 2–11 | 10 min |
| Part 2: Tabu Search | 12–28 | 15 min |
| Part 3: Tabu Search on our hall (live demo, experiments) | 29–41 | 12 min |
| Part 4: Comparison with six other algorithms (live race) | 42–50 | 8 min |
| Part 5: The Python code, wrap-up | 51–62 | 8 min |
| Questions | | 5 min |

The slides are written to stand on their own: key formulas have a "where" box defining every symbol and an "In plain words" box.

**Offline:** everything works without internet except the fonts (Vazirmatn or Shabnam, JetBrains Mono and STIX Two), which load from the web. Offline, the browser uses a system font instead; the layout stays the same. The PDFs already have the fonts embedded.

## Rebuilding the decks

```bash
cd source
python3 build.py      # writes ../slides.html
python3 build_fa.py   # writes ../slides-fa.html
```

| Source file | What it holds |
|---|---|
| `deck.html` | The slides and their CSS |
| `deck.js` | The animations and widgets: the live hall, charts, flowcharts, the race |
| `engine.js` | The seating model and Tabu Search in JavaScript, used by the live slides and the experiments |
| `algos.js` | BFS, DFS, greedy, hill climbing, simulated annealing, a genetic algorithm and Tabu Search, all with the same work-unit budget |
| `data.json` | The experiment results shown in the charts |
| `experiments.js` | Reruns the Tabu Search experiments and rewrites `data.json`: `node experiments.js` |
| `contest.js` | Reruns the seven-algorithm comparison and adds it to `data.json`: `node --max-old-space-size=4096 contest.js` (a few minutes) |
| `fa_text.py` | Persian text for every slide block (English block → Persian) |
| `fa_i18n.js` | Translates the text the live widgets write at run time, and uses Persian digits |
| `fa.css` | Right-to-left layout and the Shabnam font for the Persian deck |

Edit the slides once in `deck.html`, then run both builds; new text also needs a line in `fa_text.py`.

To remake the PDFs with Google Chrome (macOS path shown), from this folder:

```bash
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$CHROME" --headless=new --no-pdf-header-footer --virtual-time-budget=25000 --print-to-pdf=slides.pdf "file://$PWD/slides.html?print"
"$CHROME" --headless=new --no-pdf-header-footer --virtual-time-budget=25000 --print-to-pdf=slides-fa.pdf "file://$PWD/slides-fa.html?print"
```

Adding `?print` to a deck's address shows all slides one after another in their final state, which is what the PDF captures.
