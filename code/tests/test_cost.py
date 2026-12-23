import random

from pytest import approx

from seating import Hall, by_id, delta, make_class, random_layout, report, total_cost
from seating.cost import H


def layout(seed):
    hall = Hall(8, 10)
    return random_layout(make_class(64, seed=seed), hall, seed=seed), hall


def test_delta_matches_full_cost():
    occ, hall = layout(seed=1)
    rng = random.Random(1)
    for _ in range(500):
        a, b = rng.sample(range(hall.size), 2)
        before = total_cost(occ, hall)
        d = delta(occ, hall, a, b)
        occ[a], occ[b] = occ[b], occ[a]
        assert total_cost(occ, hall) - before == approx(d, abs=1e-6)


def test_neighbour_weights():
    hall = Hall(3, 3)
    weights = dict(hall.neighbours(4))      # the middle seat
    assert weights == {0: 1, 1: 2, 2: 1, 3: 3, 5: 3, 6: 1, 7: 2, 8: 1}
    assert dict(hall.neighbours(0)) == {1: 3, 3: 2, 4: 1}


def test_six_seats_example_from_the_slides():
    # CS CS EE / EE CS ME: three CS pairs touch (side 3 + front/back 2 + diagonal 1) = 6 * H
    from seating import Student
    s = lambda m, i: Student(f"{m}-{i}", m, False)
    hall = Hall(2, 3)
    occ = [s("CS", 1), s("CS", 2), s("EE", 1), s("EE", 2), s("CS", 3), s("ME", 1)]
    rep = report(occ, hall)
    assert rep["pairs"] == 3
    assert rep["cost"] == 6 * H


def test_flagged_students_must_sit_in_front():
    from seating import Student
    hall = Hall(4, 1)
    cheat = Student("CS-1", "CS", True)
    assert report([cheat, None, None, None], hall)["flagged"] == 0
    assert report([None, None, cheat, None], hall)["flagged"] == 1


def test_by_id_is_bad():
    hall = Hall(8, 10)
    rep = report(by_id(make_class(64), hall), hall)
    assert rep["hard"] > 50
