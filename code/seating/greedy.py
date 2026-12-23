"""Starting layouts: by student ID (what universities usually do), random, and greedy."""
from __future__ import annotations

import random

from .cost import seat_cost
from .model import Hall, Student


def by_id(students: list[Student], hall: Hall) -> list:
    """Everyone in ID order, row by row. Same-major students end up side by side."""
    _check(students, hall)
    return list(students) + [None] * (hall.size - len(students))


def random_layout(students: list[Student], hall: Hall, seed: int = 1) -> list:
    _check(students, hall)
    occ = by_id(students, hall)
    random.Random(seed).shuffle(occ)
    return occ


def greedy(students: list[Student], hall: Hall, seed: int = 1) -> list:
    """Flagged students first, then each student takes the cheapest free seat right now."""
    _check(students, hall)
    rng = random.Random(seed)
    order = list(students)
    rng.shuffle(order)
    order.sort(key=lambda s: not s.flagged)
    occ = [None] * hall.size
    for s in order:
        best, picks = None, []
        for p in range(hall.size):
            if occ[p] is not None:
                continue
            occ[p] = s
            c = seat_cost(occ, hall, p)
            occ[p] = None
            if best is None or c < best:
                best, picks = c, [p]
            elif c == best:
                picks.append(p)
        occ[rng.choice(picks)] = s
    return occ


def _check(students, hall):
    if len(students) > hall.size:
        raise ValueError(f"{len(students)} students do not fit in {hall.size} seats")
