"""Tabu Search for exam seating.

Move:            swap the students (or a student and an empty seat) in two seats.
Tabu list:       after a swap, a student may not go back to the seat they just left for `tenure` steps
                 (plus a small random extra, so the search does not fall into a fixed loop).
Aspiration:      a tabu move is still allowed if it gives a new best layout.
Diversification: after `stall` steps without a new best, shuffle a few random seats ("shake").
"""
from __future__ import annotations

import math
import random

from .cost import conflicted_seats, delta, total_cost
from .model import Hall

MAX_CANDIDATES = 40   # only look at the first 40 conflicted seats each step
SHAKE_SWAPS = 6


def tabu_search(occ: list, hall: Hall, tenure: int = 12, max_iter: int = 6000, stall: int = 400,
                seed: int = 7, on_step=None):
    """Improve `occ` in place and return (best layout, best cost).

    `on_step(it, cur, best)`, if given, is called after every step (for logging or plotting).
    """
    rng = random.Random(seed)
    cur = best = total_cost(occ, hall)
    best_occ, last = occ[:], 0
    tabu = {}                            # (student id, seat) -> step at which the move is free again
    for it in range(1, max_iter + 1):
        move = best_move(occ, hall, tabu, it, cur, best, rng)
        if move is None:
            break
        a, b, d = move
        forbid(tabu, occ, a, b, it, tenure, rng)
        occ[a], occ[b] = occ[b], occ[a]
        cur += d
        if cur < best - 1e-9:
            best, best_occ, last = cur, occ[:], it
        elif it - last > stall:
            cur, last = shake(occ, hall, rng), it
        if on_step:
            on_step(it, cur, best)
        if best <= 1e-9:
            break
    occ[:] = best_occ
    return best_occ, round(best, 6)


def best_move(occ, hall, tabu, it, cur, best, rng=random):
    """The best allowed swap among the conflicted seats, as (a, b, delta). Ties are broken at random."""
    pick, best_d, ties = None, math.inf, 0
    seats = conflicted_seats(occ, hall)
    rng.shuffle(seats)
    for a in seats[:MAX_CANDIDATES]:
        for b in range(hall.size):
            if b == a or same_kind(occ[a], occ[b]):
                continue
            d = delta(occ, hall, a, b)
            forbidden = (is_tabu(tabu, occ[a], b, it)
                         or is_tabu(tabu, occ[b], a, it))
            if forbidden and not cur + d < best:
                continue                # tabu, and no aspiration
            if d < best_d - 1e-9:
                pick, best_d, ties = (a, b, d), d, 1
            elif abs(d - best_d) <= 1e-9:
                ties += 1
                if rng.random() < 1 / ties:
                    pick = (a, b, d)
    return pick


def same_kind(s, t) -> bool:
    """Swapping two students of the same major and record changes nothing, so we skip it."""
    if s is None or t is None:
        return s is t
    return s.major == t.major and s.flagged == t.flagged


def is_tabu(tabu, s, seat, it) -> bool:
    return s is not None and \
           tabu.get((s.sid, seat), 0) > it


def forbid(tabu, occ, a, b, it, tenure, rng=random):
    """Called before the swap: whoever sits in a (or b) now may not come back to it for a while."""
    until = it + tenure + rng.randint(0, tenure // 2)
    for s, seat in ((occ[a], a), (occ[b], b)):
        if s is not None:
            tabu[(s.sid, seat)] = until


def shake(occ, hall, rng=random) -> float:
    """Diversification: a few random swaps to leave the current valley. Returns the new cost."""
    for _ in range(SHAKE_SWAPS):
        a, b = rng.randrange(hall.size), rng.randrange(hall.size)
        occ[a], occ[b] = occ[b], occ[a]
    return total_cost(occ, hall)
