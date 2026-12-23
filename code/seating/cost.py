"""The cost function f(x) and the delta trick.

A layout `occ` is a list with one entry per seat: the Student sitting there, or None.

    f(x) = H * (hard violations, weighted 3/2/1 by direction) + soft violations

H = 1000 is large enough that a single hard violation always costs more than all the
soft ones together, so the search fixes hard rules first.
"""
from __future__ import annotations

from .model import Hall, Student

H = 1000

Layout = list  # list[Student | None]


def seat_cost(occ: Layout, hall: Hall, p: int, skip: int | None = None) -> float:
    """Every cost term that touches seat p. Pairs are counted in full; `skip` leaves one seat out."""
    s = occ[p]
    if s is None:
        return 0
    cost = H if s.flagged and hall.row(p) > 1 else 0
    for q, w in hall.neighbours(p):
        t = occ[q]
        if q != skip and t and t.major == s.major:
            cost += H * w
    for q, w in hall.two_away(p):
        t = occ[q]
        if q != skip and t and t.major == s.major:
            cost += w
    return cost


def delta(occ: Layout, hall: Hall, a: int, b: int) -> float:
    """How much f changes if the students in seats a and b swap. Only the two seats' terms are recomputed."""
    def local():
        return (seat_cost(occ, hall, a)
                + seat_cost(occ, hall, b, skip=a))

    before = local()
    occ[a], occ[b] = occ[b], occ[a]
    after = local()
    occ[a], occ[b] = occ[b], occ[a]   # undo
    return after - before


def total_cost(occ: Layout, hall: Hall) -> float:
    """The full f(x), each pair counted once. Used at the start and to double-check the delta."""
    return report(occ, hall)["cost"]


def report(occ: Layout, hall: Hall) -> dict:
    """Full evaluation: cost, hard violations (same-major neighbours + misplaced flagged students), soft pairs."""
    cost, pairs, flag, soft = 0.0, 0, 0, 0
    for p, s in enumerate(occ):
        if s is None:
            continue
        if s.flagged and hall.row(p) > 1:
            cost += H
            flag += 1
        for q, w in hall.neighbours(p):
            t = occ[q]
            if q > p and t and t.major == s.major:
                cost += H * w
                pairs += 1
        for q, w in hall.two_away(p):
            t = occ[q]
            if q > p and t and t.major == s.major:
                cost += w
                soft += 1
    return {"cost": cost, "hard": pairs + flag, "pairs": pairs, "flagged": flag, "soft": soft}


def conflicted_seats(occ: Layout, hall: Hall) -> list[int]:
    """Seats whose student is involved in at least one violation."""
    return [p for p in range(hall.size) if occ[p] is not None and seat_cost(occ, hall, p) > 0]
