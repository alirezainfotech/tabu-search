# Who sits next to whom? Exam seating with Tabu Search

<p align="center"><img src="docs/cover.gif" alt="An exam hall reorganising itself: same-major neighbours, shown in red, disappear step by step" width="880"></p>

**Arak University · Group 2 · Winter 2026**
Team: Mohammad Amin Khosravian, Mahan Mashhadi, Mobina Mohseni, Amirreza Molaei
Instructor: Majid Sepahvand, PhD
Algorithm: **Tabu Search (TS)**, جست‌وجوی ممنوعه

## The problem

Seat the students of an exam hall so that cheating is hard:

| Rule | Type | Why |
|---|---|---|
| Two students of the **same major** may not sit next to each other (side, front/back or diagonal) | hard | Different majors often take different exams, so a neighbour's paper is useless |
| **Flagged** students (past cheating record) sit in the **first two rows** | hard | Close to the proctor |
| Same major **two seats away** should be avoided too, more so at the back | soft | Harder to copy, but still possible |

Seating by student ID, which is what universities usually do, puts classmates side by side: in our default hall (64 students, 8 × 10 seats) that gives **95 hard violations**. Tabu Search brings it to **0 in 27 steps**.

The hall is a graph: seats are nodes, and an edge joins two seats that touch, weighted 3 (side by side), 2 (front/back) or 1 (diagonal). We want to place students on the nodes so that no edge joins two students of the same major.

## The algorithm

Each step, Tabu Search looks at swaps of two seats, takes the best one that isn't forbidden, and remembers it for a while so it can't undo it right away. That memory, the **tabu list**, lets the search walk out of local optima instead of getting stuck.

<p align="center"><img src="docs/flow.gif" alt="Animated flowchart of one Tabu Search step" width="880"></p>

```mermaid
flowchart TD
    A([Start: seat by student ID]) --> B[Find conflicted seats]
    B --> C["Score every swap with Δ (delta evaluation)"]
    C --> D{Is the swap tabu?}
    D -- no --> F[Make the best allowed swap]
    D -- yes --> E{"Aspiration: would it be a new best?"}
    E -- yes --> F
    E -- no --> C
    F --> G["Update the tabu list: the student may not return to that seat for 'tenure' steps"]
    G --> H{Better than best?}
    H -- yes --> I[Save as best]
    H -- no --> J{"Stuck for 400 steps?"}
    J -- yes --> K["Shake: 6 random swaps (diversification)"]
    I --> L{Cost 0 or 6,000 steps?}
    J -- no --> L
    K --> L
    L -- no --> B
    L -- yes --> M([Return the best layout])
```

**Cost function** (what the search minimises):

```
f(x) = 1000 × (same-major neighbours, weighted 3/2/1 + flagged students not in front)
     + soft weight × (same major two seats away)
```

The 1000 makes one hard violation cost more than every soft violation together, so hard rules are always fixed first.

| Ingredient | Our choice |
|---|---|
| Move | Swap the students (or a student and an empty seat) in two seats |
| Candidates | Up to 40 conflicted seats × every seat |
| Tabu list | (student, seat) pairs; tenure 12 steps + a random 0 to 6 |
| Aspiration | A tabu move is allowed if it gives a new best layout |
| Diversification | 6 random swaps after 400 steps without a new best |
| Stop | Cost 0, or 6,000 steps |

## What's in this repo

| Folder | What it is |
|---|---|
| [`code/`](code) | The Python implementation, with tests. [Read the code README](code/README.md). |
| [`presentation/`](presentation) | The slide deck in English and in Persian (right to left), each as HTML and PDF, and the source both are built from. [Read the presentation README](presentation/README.md). |
| [`lab/`](lab) | An interactive page to watch and tune the search in the browser, with exercises. [Read the lab README](lab/README.md). |

## The code in a nutshell

The Python package in [`code/seating/`](code/seating) has four small files, each one idea:

| File | What it does |
|---|---|
| [`model.py`](code/seating/model.py) | `Student` (ID, major, flagged) and `Hall`, which numbers the seats and knows each seat's neighbours and weights. |
| [`cost.py`](code/seating/cost.py) | `seat_cost` and `total_cost` compute f(x). `delta` computes how much a swap would change f by recomputing only the two seats involved, so trying a swap takes a few dozen lookups instead of a recount of the whole hall. |
| [`tabu.py`](code/seating/tabu.py) | `tabu_search` is the main loop; `best_move`, `is_tabu`, `forbid` and `shake` are the tabu list, aspiration and diversification. |
| [`greedy.py`](code/seating/greedy.py) | Starting layouts to compare against: by student ID, random and greedy. |

Run it with Python 3.9 or newer; nothing else is needed:

```bash
cd code
python main.py --compare
```

```
loading 64 students, hall 8 x 10, seed 7
random                      hard 42    cost 65,037
greedy                      hard 3     cost 4,013
start  (by student id)      hard 95    cost 217,104
iter 27                     hard 0     cost 53
iter 6000                   hard 0     cost 4
```

The tests check, among other things, that the fast `delta` always agrees with a full recount (500 random swaps):

```bash
pip install pytest
python -m pytest
```

## Results

Averaged over 10 random classes of 64 students (from [`experiments.js`](presentation/source/experiments.js), the JavaScript version of the same search that runs in the slides):

| Method | Hard violations |
|---|---|
| By student ID | 94.7 |
| Random | 35.8 |
| Greedy | 3.1 |
| **Tabu Search** | **0** |

### Tabu Search against six other algorithms

Same 10 classes, same cost function, and the same budget of 10 million work units each (one unit = scoring one seat against its neighbours, so the budget doesn't depend on the laptop or on how well each method is coded). From [`contest.js`](presentation/source/contest.js):

| Algorithm | Final cost (mean ± sd) | Classes with zero hard violations |
|---|---|---|
| **Tabu Search** | **4.4 ± 0.3** | **10 / 10** |
| Simulated annealing | 6.5 ± 1.7 | 10 / 10 |
| Hill climbing (with restarts) | 7.9 ± 1.8 | 10 / 10 |
| Genetic algorithm | 513.5 ± 497.7 | 5 / 10 |
| Greedy | 3,219 | 0 / 10 |
| DFS (branch and bound) | no complete layout | 0 / 10 |
| BFS | out of memory at seat 7 | 0 / 10 |

On tiny halls (3 × 3, 3 × 4) BFS and DFS can prove the optimum, and Tabu Search finds the same value. Cost is in penalty points: 0 is perfect, 1000 or more means a hard rule is broken. The claim is "best for this problem", not in general: no algorithm wins on every problem (Wolpert & Macready, 1997).

A tenure of 12 or more solved every run in our sweep. Above about 31% of students in one major, a layout with zero hard violations no longer exists in an 8 × 10 hall; Tabu Search then finds the least-bad one.

## References

- Glover, F. (1986). Future paths for integer programming and links to artificial intelligence. *Computers & Operations Research*, 13(5), 533–549.
- Glover, F. (1989). Tabu Search, Part I. *ORSA Journal on Computing*, 1(3), 190–206.
- Glover, F. (1990). Tabu Search, Part II. *ORSA Journal on Computing*, 2(1), 4–32.
- Glover, F., & Laguna, M. (1997). *Tabu Search*. Kluwer Academic Publishers.
