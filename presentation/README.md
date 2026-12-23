# Presentation

49 slides in English for a one-hour session, with Persian speaker notes.

| File | What it is |
|---|---|
| [`slides.html`](slides.html) | The deck. One self-contained file with live animations and the lab-style demo on slide 30. Download it and open it in a browser. |
| [`slides.pdf`](slides.pdf) | Backup: every slide in its final, finished state. |
| [`speaker-notes/notes.html`](speaker-notes/notes.html) | Persian speaker notes, one card per slide, with the English keywords from each slide highlighted. |
| [`speaker-notes/notes.pdf`](speaker-notes/notes.pdf) | The same notes, ready to print. |
| [`source/`](source) | What the deck is built from (see below). |
| [`assets/`](assets) | The Arak University logo used on the cover. |

GitHub shows `.html` files as code. To present, download `slides.html` (or clone the repo) and open the file locally.

## Presenting

| Key | Action |
|---|---|
| → or Space | Next slide |
| ← | Previous slide |
| N | Show or hide the speaker note for the current slide |
| F | Fullscreen |

The **Notes page** button in the bottom bar opens `speaker-notes/notes.html` in a new tab, for a second screen or a phone.

| Part | Slides | Time |
|---|---|---|
| Intro | 1–2 | 5 min |
| Part 1: The algorithm | 3–15 | 15 min |
| Part 2: The problem and the live demo | 16–37 | 30 min |
| Part 3: The Python code and wrap-up | 38–49 | 10 min |
| Questions | | 5 min |

**Offline:** everything works without internet except the fonts (Vazirmatn, JetBrains Mono and STIX Two), which come from Google Fonts. Offline, the browser uses a system font instead; the layout stays the same. The PDF already has the fonts embedded.

## Speaker notes

Each note is written in Persian, in a friendly student-to-student tone, and takes about a minute to say. Every English word or phrase that appears on the slide is shown in blue in the note, so you know when to point at it on screen. For example, slide 10: «قلب الگوریتم **tabu list** است… به این چند قدم می‌گوییم **tenure**».

## Rebuilding the deck

The notes are written once, inside their slide in `source/deck.html`, and `build.py` generates both the deck and the notes page from it, so the two never drift apart.

```bash
cd source
python3 build.py            # writes ../slides.html and ../speaker-notes/notes.html
```

| Source file | What it holds |
|---|---|
| `deck.html` | The 49 slides, their CSS, and each slide's speaker note |
| `deck.js` | The animations and widgets: the live hall, charts, flowcharts, code highlighting |
| `engine.js` | The seating model and Tabu Search in JavaScript, used by the live slides and the experiments |
| `data.json` | The experiment results shown in the charts |
| `experiments.js` | Reruns the experiments and rewrites `data.json`: `node experiments.js` |

To remake the PDFs with Google Chrome (macOS path shown):

```bash
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$CHROME" --headless=new --no-pdf-header-footer --virtual-time-budget=15000 --print-to-pdf=slides.pdf "file://$PWD/slides.html?print"
"$CHROME" --headless=new --no-pdf-header-footer --virtual-time-budget=8000 --print-to-pdf=speaker-notes/notes.pdf "file://$PWD/speaker-notes/notes.html"
```

Adding `?print` to the deck's address shows all slides one after another in their final state, which is what the PDF captures.
