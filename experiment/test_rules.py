"""The written rules for ratings and communication, with numbers you can check by hand."""
import pytest

from experiment.example import example
from experiment.rules import communication, in_fives, points_given, rating_problem, ratings, talking_days
from experiment.scenario import load_scenarios

# In the example A worked 40 minutes, B 30, C 20 and D 10.


def points(rule, rater="A", **changes):
    scenario = example(**changes)
    scenario["ratings"][rater] = rule
    return points_given(scenario, rater)


def test_a_fair_rater_follows_the_minutes():
    # A's teammates worked 30, 20 and 10 of 60 minutes: 50, 33.3 and 16.7 points.
    assert points("fair") == {"B": 50, "C": 35, "D": 15}


def test_a_kind_rater_goes_halfway_to_the_same_for_everyone():
    # Halfway to 33.3 each: 41.7, 33.3 and 25.
    assert points("kind") == {"B": 40, "C": 35, "D": 25}


def test_the_same_for_everyone():
    assert points("same for everyone") == {"B": 35, "C": 35, "D": 30}


def test_a_friend_gets_20_points_more():
    # D gets 16.7 + 20 = 36.7. B and C share the other 63.3 as 30 to 20: 38 and 25.3.
    assert points("friend of D") == {"B": 40, "C": 25, "D": 35}


def test_a_grudge_costs_half_the_points():
    # B gets 25 instead of 50. C and D share the other 75 as 20 to 10.
    assert points("grudge against B") == {"B": 25, "C": 50, "D": 25}


def test_going_by_talk_has_nothing_to_do_with_the_work():
    # In four days B checks in twice and comments twice, C checks in once, D says nothing.
    assert points("goes by talk") == {"B": 80, "C": 20, "D": 0}
    nobody_talks = {member: "silent" for member in "ABCD"}
    assert points("goes by talk", communication=nobody_talks) == points("same for everyone")


def test_some_people_never_rate():
    assert points("none") is None
    scenario = example()
    scenario["ratings"]["D"] = "none"
    assert {rating["rater"] for rating in ratings(scenario)} == {"A", "B", "C"}


def test_a_friend_who_did_nothing_still_gets_points():
    scenario = example()
    scenario["tasks"][3]["minutes"] = 0
    scenario["ratings"]["A"] = "friend of D"
    assert points_given(scenario, "A") == {"B": 50, "C": 30, "D": 20}


def test_a_group_where_only_the_rater_worked():
    scenario = example()
    for task in scenario["tasks"][1:]:
        task["minutes"] = 0
    assert points_given(scenario, "A") == {"B": 35, "C": 35, "D": 30}


def test_rounding_keeps_the_sum():
    assert in_fives({"A": 100 / 3, "B": 100 / 3, "C": 100 / 3}) == {"A": 35, "B": 35, "C": 30}
    assert in_fives({"A": 52.5, "B": 47.5}) == {"A": 55, "B": 45}
    assert in_fives({"A": 2, "B": 98}) == {"A": 0, "B": 100}


def test_everybody_gives_out_100_points_in_every_scenario():
    for scenario in load_scenarios():
        for rater in scenario["members"]:
            given = points_given(scenario, rater)
            if given is not None:
                assert set(given) == set(scenario["members"]) - {rater}
                assert sum(given.values()) == 100
                assert all(value >= 0 and value % 5 == 0 for value in given.values())


def test_the_days_somebody_talks():
    assert talking_days("talkative", 5) == ([1, 2, 3, 4, 5], [1, 2, 3, 4, 5])
    assert talking_days("active", 5) == ([1, 3, 5], [2, 4])
    assert talking_days("quiet", 5) == ([1], [])
    assert talking_days("silent", 5) == ([], [])


def test_communication_looks_like_the_site_saved_it():
    dates = ["2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14"]
    saved = communication(example(), dates)
    assert [row["day"] for row in saved["checkins"] if row["user"] == "A"] == ["2027-01-11", "2027-01-13"]
    assert [row for row in saved["messages"] if row["user"] == "B"] == [
        {"user": "B", "day": "2027-01-12", "task_id": "T1"}, {"user": "B", "day": "2027-01-14", "task_id": "T1"}]
    assert saved["nudges"] == [{"user": "A", "answered": True}, {"user": "B", "answered": True},
                               {"user": "C", "answered": True}, {"user": "D", "answered": False}]


@pytest.mark.parametrize("rule, message", [
    ("generous", "is not a way to rate"),
    ("friend of", "is not a way to rate"),
    ("friend of X", "has to name a teammate of A"),
    ("grudge against A", "has to name a teammate of A"),
])
def test_a_rule_that_does_not_exist(rule, message):
    assert message in rating_problem(rule, "A", ["A", "B", "C"])
    assert rating_problem("friend of B", "A", ["A", "B", "C"]) is None
