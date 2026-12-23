# Code: exam seating with Tabu Search in Python

Plain Python 3.9+, standard library only. matplotlib is optional and only draws `cost.png`; pytest is only for the tests.

## Run it

```bash
python main.py                      # 64 students, 8 x 10 hall, seed 7
python main.py --compare            # also show random and greedy seating
python main.py --skew 0.5 --seed 3  # a harder class: half the students in one major
python main.py --help               # every option
```

Sample output:

```
loading 64 students, hall 8 x 10, seed 7
start  (by student id)      hard 95    cost 217,104
iter 27                     hard 0     cost 53
iter 6000                   hard 0     cost 4
done in 7.2 s

front of the hall (board and proctor):
| CS  | CH  | CS  | EE  | __  | ME  | CS* | CE  | CS  | EE  |
...
(* = flagged student)

saved  seating.csv  cost.png
```

It writes `seating.csv` (row, column, student, major, flagged) and, if matplotlib is installed, `cost.png`: the cost at every step on a log scale.

| Option | Default | Meaning |
|---|---|---|
| `--rows`, `--cols` | 8, 10 | Hall size |
| `--students` | 64 | Number of students (must fit in the hall) |
| `--skew` | 0.28 | Share of the largest major |
| `--flagged` | 4 | Students with a past cheating record |
| `--seed` | 7 | Random seed: the same seed gives the same class and the same run |
| `--tenure` | 12 | Tabu tenure, in steps |
| `--iters` | 6000 | Maximum number of steps |
| `--compare` | off | Also print random and greedy seating |
| `--out` | seating.csv | Where to save the layout |

## How the code is organised

```
code/
├── main.py            command line: build a class, run the search, print and save
├── seating/
│   ├── model.py       Student, Hall, make_class
│   ├── cost.py        seat_cost, delta, total_cost, report
│   ├── tabu.py        tabu_search, best_move, is_tabu, forbid, shake
│   └── greedy.py      by_id, random_layout, greedy
└── tests/
    ├── test_cost.py   delta vs full cost, neighbour weights, the slide examples
    └── test_tabu.py   one seat each, reaches zero, beats greedy, tabu list
```

How the functions call each other:

```mermaid
flowchart LR
    main["main()"] --> make_class["make_class()"] --> by_id["by_id()"] --> tabu_search["tabu_search()"] --> report["report()"]
    tabu_search --> best_move["best_move()"]
    tabu_search --> forbid["forbid()"]
    tabu_search --> shake["shake()"]
    best_move --> conflicted_seats["conflicted_seats()"]
    best_move --> delta["delta()"]
    best_move --> is_tabu["is_tabu()"]
    delta --> seat_cost["seat_cost()"]
```

### `model.py`: the data

- A **layout** is a list with one entry per seat: the `Student` sitting there, or `None` for an empty seat.
- Seats are numbered row by row from the front; `divmod(seat, cols)` gives (row, column).
- `Hall.neighbours(seat)` returns the touching seats with their weight: 3 side by side, 2 front/back, 1 diagonal.
- `Hall.two_away(seat)` returns the seats two steps away in a straight line, for the soft rule. Its weight grows towards the back, where the proctor sees less.

### `cost.py`: the cost function and the delta trick

- `seat_cost(occ, hall, p)` adds up every rule that seat `p` breaks. Hard rules are multiplied by `H = 1000`.
- `delta(occ, hall, a, b)` is how much the cost would change if seats `a` and `b` swapped. Only those two seats' terms can change, so it computes them, swaps, computes them again and swaps back. This is what makes each step fast enough: about 3,000 swaps are scored per step.
- `total_cost` recounts the whole hall. The search uses it only at the start and after a shake; the tests use it to check `delta`.

### `tabu.py`: the search

- `tabu_search` is the loop from the flowchart: pick the best allowed move, forbid going back, swap, keep the best layout, shake when stuck.
- `best_move` scores swaps between the conflicted seats (up to 40) and every other seat, skips tabu moves unless they beat the best cost so far (**aspiration**), and breaks ties at random.
- The **tabu list** is a dictionary `(student id, seat) → step`. `forbid` runs before the swap, so it knows which seat each student is leaving; `is_tabu` checks whether a student may move back to a seat yet. The tenure gets a random extra of 0 to tenure/2 steps, so the search can't fall into a fixed loop.
- `shake` makes 6 random swaps after 400 steps without a new best (**diversification**).
- The best layout is kept apart from the current one, because the current layout is allowed to get worse.

### `greedy.py`: layouts to compare against

- `by_id`: everyone in ID order, row by row. This is the usual method and the worst.
- `random_layout`: shuffle.
- `greedy`: flagged students first, then each student takes the cheapest free seat at that moment. Good, but it can't undo an early bad choice; that's exactly what Tabu Search can do.

## Tests

```bash
pip install -r requirements-dev.txt
python -m pytest
```

The most important test, `test_delta_matches_full_cost`, makes 500 random swaps and checks after each one that `delta` agrees with a full recount. The other tests check the neighbour weights, the six-seat example from the slides (cost 6,000), that every student gets exactly one seat, that the search reaches zero hard violations and beats greedy, and that the tabu list forbids moving back.

## Use it from your own code

```python
from seating import Hall, by_id, make_class, report, tabu_search

hall = Hall(8, 10)
occ = by_id(make_class(64, seed=7), hall)
best_occ, best_cost = tabu_search(occ, hall, tenure=12, max_iter=2000)
print(report(best_occ, hall))   # {'cost': ..., 'hard': 0, 'pairs': 0, 'flagged': 0, 'soft': ...}
```
