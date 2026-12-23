from seating import Hall, by_id, greedy, make_class, report, tabu_search
from seating.tabu import forbid, is_tabu


def test_everyone_gets_one_seat():
    hall = Hall(8, 10)
    occ, _ = tabu_search(by_id(make_class(64, seed=2), hall), hall, max_iter=300)
    seated = [s.sid for s in occ if s]
    assert len(seated) == len(set(seated)) == 64


def test_reaches_zero_hard_violations():
    hall = Hall(8, 10)
    occ, best = tabu_search(by_id(make_class(64, seed=7), hall), hall, max_iter=300)
    assert report(occ, hall)["hard"] == 0
    assert best < 1000


def test_beats_greedy():
    hall = Hall(8, 10)
    students = make_class(64, seed=3)
    occ, best = tabu_search(by_id(students, hall), hall, max_iter=300)
    assert best <= report(greedy(students, hall), hall)["cost"]


def test_tabu_list_forbids_going_back():
    hall = Hall(1, 2)
    a, b = make_class(2, flagged=0)
    occ = [a, b]
    tabu = {}
    forbid(tabu, occ, 0, 1, it=1, tenure=5)
    assert is_tabu(tabu, a, 0, it=2)        # a just left seat 0
    assert not is_tabu(tabu, a, 0, it=20)   # free again later
    assert not is_tabu(tabu, None, 0, it=2)


def test_impossible_class_still_gets_better():
    # 60% of one major: a perfect layout does not exist, but the search still helps a lot
    hall = Hall(8, 10)
    students = make_class(64, skew=0.6, seed=4)
    start = report(by_id(students, hall), hall)["hard"]
    occ, _ = tabu_search(by_id(students, hall), hall, max_iter=200)
    assert report(occ, hall)["hard"] < start / 3
