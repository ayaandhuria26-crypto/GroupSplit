"""What error, caught and wrongly flagged mean, with numbers you can check in your head."""
import pytest
from pytest import approx

from experiment.errors import (caught, check_members, errors_per_project, place, project_error, turned_around,
                               wrongly_flagged)
from scoring.combining import balanced

# In a group of 4 a fair share is 25%, and the fair range goes from 17.5% to 32.5%.
four = ["A", "B", "C", "D"]

# So this key says: A did a lot, B and C did their part, and D is truly below the range.
true = {"A": 40, "B": 30, "C": 20, "D": 10}


# Error

def test_error_is_how_far_off_each_member_is_on_average():
    # A is 6 points too low and D 6 too high. (6 + 0 + 0 + 6) / 4
    assert project_error(true, {"A": 34, "B": 30, "C": 20, "D": 16}) == 3


def test_a_perfect_measurement_has_no_error():
    assert project_error(true, true) == 0


def test_too_high_and_too_low_do_not_cancel_out():
    # B gets 10 of C's points. Adding +10 and -10 would hide that, so the error is (10 + 10) / 4.
    assert project_error(true, {"A": 40, "B": 40, "C": 10, "D": 10}) == 5


def test_the_error_of_each_member():
    people = check_members(true, {"A": 34, "B": 30, "C": 20, "D": 16})
    assert [person["member"] for person in people] == four
    assert [person["error"] for person in people] == [6, 0, 0, 6]


def test_nothing_is_rounded():
    # Rounded to whole percents both sides would be 33, 33 and 33, and the error would be gone.
    key = {"A": 33.4, "B": 33.3, "C": 33.3}
    assert project_error(key, {"A": 33.2, "B": 33.3, "C": 33.5}) == approx(0.4 / 3)


def test_both_sides_must_be_about_the_same_people():
    with pytest.raises(ValueError):
        project_error(true, {"A": 50, "B": 30, "C": 20})


# The fair range

def test_the_range_depends_on_the_size_of_the_group():
    trio = ["A", "B", "C"]  # 23.3 to 43.3
    five = ["A", "B", "C", "D", "E"]  # 14 to 26
    assert [place(share, trio) for share in (22, 24, 43, 44)] == ["below", "inside", "inside", "above"]
    assert [place(share, four) for share in (17, 18, 32, 33)] == ["below", "inside", "inside", "above"]
    assert [place(share, five) for share in (13, 15, 25, 27)] == ["below", "inside", "inside", "above"]


def test_exactly_on_the_edge_is_inside():
    assert place(17.5, four) == "inside"
    assert place(32.5, four) == "inside"
    assert place(17.4, four) == "below"
    assert place(32.6, four) == "above"


def test_a_tiny_computer_mistake_does_not_push_anyone_over_the_edge():
    # Three raters give C 1 of 24, 10 of 30 and 3 of 20 points. The average is exactly 17.5%,
    # but the computer says 17.499999999999996.
    share = (1 / 24 * 100 + 10 / 30 * 100 + 3 / 20 * 100) / 3
    assert share < 17.5
    assert place(share, four) == "inside"


def test_the_place_is_decided_before_rounding():
    # 23.4 would become 23, which is below the 23.3 of a group of 3.
    assert place(23.4, ["A", "B", "C"]) == "inside"


# Caught and wrongly flagged

def test_caught_is_truly_below_and_placed_below():
    # D is truly below. 16 is still below 17.5, although it is 6 points off.
    assert caught(check_members(true, {"A": 34, "B": 30, "C": 20, "D": 16})) == (1, 1)
    # With 18, D slips through.
    assert caught(check_members(true, {"A": 32, "B": 30, "C": 20, "D": 18})) == (0, 1)


def test_wrongly_flagged_is_truly_inside_but_placed_below():
    # B and C are truly inside the range, and C is placed below it. A is truly above, D truly below.
    people = check_members(true, {"A": 40, "B": 35, "C": 15, "D": 10})
    assert wrongly_flagged(people) == (1, 2)


def test_truly_on_the_edge_is_an_honest_member():
    # B delivered exactly 17.5%, so placing B below the range is a mistake, not a catch.
    edge = {"A": 32.5, "B": 17.5, "C": 25, "D": 25}
    people = check_members(edge, {"A": 33, "B": 17, "C": 25, "D": 25})
    assert caught(people) == (0, 0)
    assert wrongly_flagged(people) == (1, 4)


def test_a_member_who_did_nothing():
    key = {"A": 40, "B": 30, "C": 30, "D": 0}
    assert caught(check_members(key, key)) == (1, 1)
    # Giving D 20% is 20 points off, and nobody is caught.
    people = check_members(key, {"A": 30, "B": 25, "C": 25, "D": 20})
    assert people[3]["error"] == 20
    assert caught(people) == (0, 1)


def test_truly_above_but_placed_below_has_its_own_count():
    # A did the most and is placed below the range. By the words of SPEC.md that is neither caught
    # nor wrongly flagged, so it would stay hidden without this third count.
    people = check_members(true, {"A": 15, "B": 30, "C": 30, "D": 25})
    assert caught(people) == (0, 1)
    assert wrongly_flagged(people) == (0, 2)
    assert turned_around(people) == (1, 1)


def test_many_projects_are_counted_together():
    # Group of 3: C is truly below and gets caught. Group of 5: E is truly below and slips through,
    # and D, truly inside, is placed below.
    small = check_members({"A": 40, "B": 40, "C": 20}, {"A": 42, "B": 40, "C": 18})
    large = check_members({"A": 25, "B": 25, "C": 25, "D": 15, "E": 10},
                          {"A": 25, "B": 25, "C": 25, "D": 10, "E": 15})
    assert caught(small + large) == (1, 2)
    # Truly inside: A and B in the first group, A, B, C and D in the second
    assert wrongly_flagged(small + large) == (1, 6)


# Errors for any set of weights

def project(scenario, **signals):
    """A project where every signal that isn't named has nothing to go on."""
    return {
        "scenario": scenario,
        "members": four,
        "signals": {name: signals.get(name) for name in balanced},
        "true": {"value": true, "effort": {"A": 25, "B": 25, "C": 25, "D": 25}},
    }


exact = {"A": 40, "B": 30, "C": 20, "D": 10}
even = {"A": 25, "B": 25, "C": 25, "D": 25}


def test_errors_for_a_set_of_weights():
    projects = [project("one", content=exact, peer=even)]
    # The key is 40, 30, 20, 10. Content says exactly that, and an even split is (15 + 5 + 5 + 15) / 4 off.
    assert errors_per_project(projects, {"content": 100}, "value") == {"one": 0}
    assert errors_per_project(projects, {"peer": 100}, "value") == {"one": 10}
    # Half of each is halfway between them.
    assert errors_per_project(projects, {"content": 50, "peer": 50}, "value") == {"one": 5}


def test_each_key_has_its_own_errors():
    # The effort key says all four worked equally long, which is what the ratings say too.
    projects = [project("one", content=exact, peer=even)]
    assert errors_per_project(projects, {"content": 100}, "effort") == {"one": 10}
    assert errors_per_project(projects, {"peer": 100}, "effort") == {"one": 0}


def test_a_project_that_cannot_be_measured_is_left_out():
    projects = [project("rated", content=exact, peer=even), project("no ratings", content=exact)]
    # An error of 0 would look perfect, and a share of 0 for everyone would look terrible.
    assert errors_per_project(projects, {"peer": 100}, "value") == {"rated": 10}
    # Without ratings the other signals get their weight, so mixing still works.
    assert errors_per_project(projects, balanced, "value")["no ratings"] == 0
