"""The statistics, checked on numbers that are easy to work out or that somebody has published."""
import sys

import pandas as pd
import pytest
from pytest import approx

from experiment import stats
from experiment.compare import PROJECT_COLUMNS
from experiment.keys import write_table
from experiment.stats import (agreement, average_error, best_weights, compare_methods, load_errors, rater_table,
                              verdict, weight_lines, weight_sets)
from scoring.combining import balanced


def write_errors(folder, rows):
    """A projects.csv with these lines: (scenario, key, method, error)."""
    (folder / "practice").mkdir()
    write_table(folder / "practice" / "projects.csv", PROJECT_COLUMNS, [
        {"source": "practice", "scenario": scenario, "half": "first", "key": key, "method": method, "error": error}
        for scenario, key, method, error in rows])


# The t-test

def test_the_errors_of_one_project_are_next_to_each_other(tmp_path, monkeypatch):
    monkeypatch.setattr(stats, "RESULTS", tmp_path)
    write_errors(tmp_path, [
        ("one", "value", "all five", 2), ("one", "value", "peer only", 5), ("one", "effort", "all five", 9),
        ("two", "value", "all five", 3), ("two", "value", "peer only", ""), ("two", "effort", "all five", 9)])

    errors = load_errors("practice", "value")
    assert list(errors.index) == ["one", "two"]
    assert list(errors["all five"]) == [2, 3]
    assert errors.loc["one", "peer only"] == 5
    assert pd.isna(errors.loc["two", "peer only"])  # not measured, which is not the same as 0


def test_the_paired_t_test():
    # The differences are 1, 2 and 3: on average 2, with a standard deviation of 1. So t is
    # 2 / (1 / √3) = 3.46, and a t table with 2 degrees of freedom gives 0.074 for that.
    errors = pd.DataFrame({"all five": [1, 1, 1], "peer only": [2, 3, 4]})
    ours, other, chance = compare_methods(errors, "all five", "peer only")
    assert (ours, other) == (1, 3)
    assert chance == approx(0.0742, abs=0.0001)


def test_a_project_that_one_method_could_not_measure_is_left_out():
    errors = pd.DataFrame({"all five": [1, 1, 1, 50], "peer only": [2, 3, 4, None]})
    ours, other, chance = compare_methods(errors, "all five", "peer only")
    assert (ours, other) == (1, 3)
    assert chance == approx(0.0742, abs=0.0001)


def test_the_verdict():
    assert verdict(3, 8, 0.001) == "all five is closer"
    assert verdict(8, 3, 0.001) == "all five is further off"
    assert verdict(3, 8, 0.05) == "could be luck"
    assert verdict(3, 8, float("nan")) == "too few projects to say"


# The raters

def test_agreement_is_the_number_in_the_paper_of_shrout_and_fleiss():
    # Their table 2 has 6 people and 4 raters, and they get 0.29.
    table = pd.DataFrame([[9, 2, 5, 8], [6, 1, 3, 2], [8, 4, 6, 8], [7, 1, 2, 6], [10, 5, 6, 9], [6, 2, 4, 7]])
    assert agreement(table) == approx(0.29, abs=0.005)


def test_raters_who_say_the_same_agree_perfectly():
    assert agreement(pd.DataFrame({"R1": [5, -5, 10, -10], "R2": [5, -5, 10, -10]})) == approx(1)


def test_raters_who_say_the_opposite_do_not_agree():
    assert agreement(pd.DataFrame({"R1": [5, -5, 10, -10], "R2": [-5, 5, -10, 10]})) < 0


def test_the_size_of_the_group_is_no_agreement():
    # 40% is 15 more than a fair share in a group of 4, and 50% of a pair is exactly fair.
    table = rater_table({"four": {"R1": {"A": 40, "B": 30, "C": 20, "D": 10}, "R2": {"A": 25, "B": 25, "C": 25, "D": 25}},
                         "two": {"R1": {"A": 50, "B": 50}, "R2": {"A": 60, "B": 40}}})
    assert list(table["R1"]) == [15, 5, -5, -15, 0, 0]
    assert list(table["R2"]) == [0, 0, 0, 0, 10, -10]


# The weights

def project(name, half, right):
    """A does everything. Only the signal called right says so, and the others say the opposite."""
    return {"scenario": name, "half": half, "members": ["A", "B"], "true": {"value": {"A": 100, "B": 0}},
            "signals": {signal: {"A": 100, "B": 0} if signal == right else {"A": 0, "B": 100} for signal in balanced}}


def test_every_set_of_weights_adds_up_to_100():
    sets = weight_sets()
    assert all(sum(weights.values()) == 100 and min(weights.values()) >= 0 for weights in sets)
    assert sets[0] == balanced
    assert {**balanced, "content": 25, "tasks": 40} in sets
    assert all(weights not in sets[:number] for number, weights in enumerate(sets))


def test_the_best_weights_trust_the_signal_that_is_right():
    # Peer-trusted gives peer 45, and 10 more can be moved there.
    assert best_weights([project("one", "first", "peer")], "value")["peer"] == 55
    assert best_weights([project("one", "first", "content")], "value")["content"] == 60


def test_the_second_half_has_no_say_in_the_weights():
    projects = [project("one", "first", "peer"), project("two", "second", "content")]
    text = "\n".join(weight_lines(projects, "value"))
    assert "peer 55" in text
    # On the second half those weights are worse than Balanced, and the table says so.
    best = best_weights(projects[:1], "value")
    assert average_error(projects[1:], best, "value") > average_error(projects[1:], balanced, "value")
    assert f"{average_error(projects[1:], best, 'value'):.1f}" in text


def test_one_half_alone_is_not_enough():
    assert weight_lines([project("one", "first", "peer")], "value") == ["This needs projects from both halves."]


# The command

def run(monkeypatch):
    monkeypatch.setattr(sys, "argv", ["stats", "practice"])
    stats.main()


@pytest.fixture
def two_projects(monkeypatch, tmp_path):
    monkeypatch.setattr(stats, "RESULTS", tmp_path)
    monkeypatch.setattr(stats, "load_scores", lambda: [])
    monkeypatch.setattr(stats, "load_projects",
                        lambda source: [project("one", "first", "peer"), project("two", "second", "content")])


def test_the_command_prints_everything(two_projects, monkeypatch, tmp_path, capsys):
    write_errors(tmp_path, [
        ("one", "value", "all five", 2), ("one", "value", "peer only", 5), ("one", "value", "content only", 6),
        ("two", "value", "all five", 3), ("two", "value", "peer only", 8), ("two", "value", "content only", 5)])
    run(monkeypatch)
    text = capsys.readouterr().out
    assert text.startswith("EXPERIMENT 1: PRACTICE NUMBERS")
    assert "The raters haven't scored anything yet." in text
    assert "WEIGHTS" in text


def test_old_or_missing_tables_are_not_used(two_projects, monkeypatch, tmp_path):
    with pytest.raises(SystemExit, match="experiment.compare practice"):
        run(monkeypatch)
    write_errors(tmp_path, [("one", "value", "all five", 2)])
    with pytest.raises(SystemExit, match="experiment.compare practice"):
        run(monkeypatch)
