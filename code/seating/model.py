"""Students and the exam hall.

Seats are numbered 0 .. rows*cols-1, row by row, starting at the front (row 0 is next to
the board and the proctor). `divmod(seat, cols)` turns a seat number into (row, column).
"""
from __future__ import annotations

import random
from dataclasses import dataclass

MAJORS = ("CS", "EE", "ME", "CE", "CH")

# Weight of a same-major neighbour, by direction: side by side is the easiest to copy from.
SIDE, FRONT_BACK, DIAGONAL = 3, 2, 1
# Soft rule: same major two seats away (left, right, front or back). Back rows weigh more.
RING = 2


@dataclass(frozen=True)
class Student:
    sid: str        # "CS-1001"
    major: str      # "CS", "EE", ...
    flagged: bool   # past cheating record: must sit in the first two rows


class Hall:
    """A grid of seats. Neighbour lists are computed once, because the search asks for them millions of times."""

    def __init__(self, rows: int, cols: int):
        self.rows, self.cols = rows, cols
        self.size = rows * cols
        self._nb = [list(self._neighbours(p)) for p in range(self.size)]
        self._two = [list(self._two_away(p)) for p in range(self.size)]

    def row(self, seat: int) -> int:
        return seat // self.cols

    def inside(self, r: int, c: int) -> bool:
        return 0 <= r < self.rows and 0 <= c < self.cols

    def neighbours(self, seat: int):
        """The up to 8 seats touching `seat`, with their weight (3 side, 2 front/back, 1 diagonal)."""
        return self._nb[seat]

    def two_away(self, seat: int):
        """Seats two steps away in a straight line, with the soft weight (higher towards the back)."""
        return self._two[seat]

    def _neighbours(self, seat):
        r, c = divmod(seat, self.cols)
        for dr in (-1, 0, 1):
            for dc in (-1, 0, 1):
                rr, cc = r + dr, c + dc
                if (dr or dc) and self.inside(rr, cc):
                    w = SIDE if dr == 0 else FRONT_BACK if dc == 0 else DIAGONAL
                    yield rr * self.cols + cc, w

    def _two_away(self, seat):
        r, c = divmod(seat, self.cols)
        for dr, dc in ((0, 2), (0, -2), (2, 0), (-2, 0)):
            rr, cc = r + dr, c + dc
            if self.inside(rr, cc):
                far = max(r, rr) / max(1, self.rows - 1)
                yield rr * self.cols + cc, RING * (1 + 0.5 * far)


def make_class(n: int = 64, skew: float = 0.28, flagged: int = 4, seed: int = 7) -> list[Student]:
    """A made-up class of `n` students.

    The largest major (CS) has `skew` of the students and the other four share the rest.
    `flagged` students, picked at random, have a past cheating record.
    """
    rng = random.Random(seed)
    big = round(n * skew)
    rest = n - big
    k = len(MAJORS) - 1
    counts = [big] + [rest // k + (1 if i < rest % k else 0) for i in range(k)]
    plan = [(major, j) for major, count in zip(MAJORS, counts) for j in range(count)]
    marked = set(rng.sample(range(n), min(flagged, n)))
    return [Student(f"{major}-{1001 + j}", major, i in marked) for i, (major, j) in enumerate(plan)]
