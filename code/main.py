"""Seat an exam hall with Tabu Search and compare it with the usual seating methods.

    python main.py --rows 8 --cols 10 --students 64 --seed 7

Writes seating.csv (the final layout) and, if matplotlib is installed, cost.png (cost per step).
"""
from __future__ import annotations

import argparse
import csv
import time

from seating import Hall, by_id, greedy, make_class, random_layout, report, tabu_search


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--rows", type=int, default=8)
    ap.add_argument("--cols", type=int, default=10)
    ap.add_argument("--students", type=int, default=64)
    ap.add_argument("--skew", type=float, default=0.28, help="share of the largest major (default 0.28)")
    ap.add_argument("--flagged", type=int, default=4, help="students with a past cheating record")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--tenure", type=int, default=12)
    ap.add_argument("--iters", type=int, default=6000, help="maximum Tabu Search steps")
    ap.add_argument("--compare", action="store_true", help="also show random and greedy seating")
    ap.add_argument("--out", default="seating.csv")
    args = ap.parse_args()

    hall = Hall(args.rows, args.cols)
    students = make_class(args.students, args.skew, args.flagged, args.seed)
    print(f"loading {args.students} students, hall {args.rows} x {args.cols}, seed {args.seed}")

    if args.compare:
        for name, occ in (("random", random_layout(students, hall, args.seed)),
                          ("greedy", greedy(students, hall, args.seed))):
            line(name, report(occ, hall))

    occ = by_id(students, hall)
    line("start  (by student id)", report(occ, hall))

    history, first_zero = [], [None]

    def on_step(it, cur, best):
        history.append(cur)
        if first_zero[0] is None and best < 1000:
            first_zero[0] = it
            line(f"iter {it}", report(occ, hall), cost=best)

    t0 = time.perf_counter()
    best_occ, best = tabu_search(occ, hall, tenure=args.tenure, max_iter=args.iters, seed=args.seed, on_step=on_step)
    final = report(best_occ, hall)
    line(f"iter {len(history)}", final)
    print(f"done in {time.perf_counter() - t0:.1f} s\n")

    print("front of the hall (board and proctor):")
    for r in range(min(3, args.rows)):
        seats = best_occ[r * args.cols:(r + 1) * args.cols]
        print("| " + " | ".join((s.major + ("*" if s.flagged else " ")) if s else "__ " for s in seats) + " |")
    print("(* = flagged student)\n")

    save_csv(best_occ, hall, args.out)
    saved = [args.out]
    if save_plot(history, "cost.png"):
        saved.append("cost.png")
    print("saved  " + "  ".join(saved))


def line(name: str, rep: dict, cost: float | None = None) -> None:
    c = rep["cost"] if cost is None else cost
    print(f"{name:<28}hard {rep['hard']:<6}cost {round(c):,}")


def save_csv(occ, hall, path):
    with open(path, "w", newline="") as f:
        w = csv.writer(f)
        w.writerow(["row", "col", "student", "major", "flagged"])
        for p, s in enumerate(occ):
            r, c = divmod(p, hall.cols)
            w.writerow([r + 1, c + 1, s.sid if s else "", s.major if s else "", int(s.flagged) if s else ""])


def save_plot(history, path) -> bool:
    try:
        import matplotlib
        matplotlib.use("Agg")
        import matplotlib.pyplot as plt
    except ImportError:
        return False
    fig, ax = plt.subplots(figsize=(8, 4))
    ax.plot(range(1, len(history) + 1), [max(h, 1) for h in history], color="#2457E6")
    ax.set_yscale("log")
    ax.set_xlabel("step")
    ax.set_ylabel("cost (log scale)")
    ax.set_title("Tabu Search: cost per step")
    fig.tight_layout()
    fig.savefig(path, dpi=150)
    return True


if __name__ == "__main__":
    main()
