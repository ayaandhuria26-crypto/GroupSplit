"""The tables of Experiment 1, checked on invented projects that are easy to work out by hand."""
import csv
import sys

import pytest
from pytest import approx

from experiment import compare
from experiment.compare import METHODS, load_projects, make_rows, summary
from experiment.errors import errors_per_project
from experiment.record import Record, RecordError
from scoring.combining import balanced
from scoring.report import make_report

DAYS = ["2027-01-04", "2027-01-05", "2027-01-06", "2027-01-07", "2027-01-08"]


def record(name, amounts, minutes, half="first", rated=True):
    """A project where the numbers in amounts decide everything.

    With A=4 and D=1, A wrote 4 words, finished 4 small tasks, worked on 4 days and checked in on 4 days,
    and D did 1 of each. So content, tasks, activity and communication all say the same.
    In the ratings everybody gets the same number of points.
    """
    members = list(amounts)
    lines = []
    copies = []
    for member, amount in amounts.items():
        if amount > 0:
            lines.append(" ".join(f"{member}{number}" for number in range(amount)) + ".")
            copies.append({"lines": list(range(len(lines))), "editors": [member], "day": DAYS[0],
                           "time": DAYS[0] + "T20:00:00.000Z", "checked_before": None})

    def on_days(**more):
        return [{"user": member, "day": day, **more} for member, amount in amounts.items() for day in DAYS[:amount]]

    project = {
        "members": members, "weights": balanced, "days": DAYS,
        "started": DAYS[0] + "T12:00:00.000Z", "deadline": None,
        "files": [{"id": "essay", "lines": lines, "copies": copies}],
        "events": on_days(type="edit", file="essay", time=DAYS[0] + "T20:00:00.000Z"),
        "tasks": [{"owner": member, "complexity": "Simple", "completed_day": DAYS[0], "due_date": None, "agreed": True,
                   "finished": DAYS[0] + "T21:00:00.000Z"} for member, amount in amounts.items() for _ in range(amount)],
        "ratings": [{"rater": rater, "ratee": ratee, "points": 100 / (len(members) - 1)}
                    for rater in members for ratee in members if rater != ratee] if rated else [],
        "excused": [], "checkins": on_days(), "messages": [], "nudges": [],
    }
    scenario = {"id": name, "half": half, "members": {member: "" for member in members},
                "tasks": [{"id": f"T{i}", "owner": member, "minutes": spent}
                          for i, (member, spent) in enumerate(minutes.items(), 1)]}
    return Record(scenario, project, "practice")


# A does 40% of everything, B 30%, C 20% and D 10%. They all worked equally long.
essay = record("01-essay", {"A": 4, "B": 3, "C": 2, "D": 1}, minutes={"A": 50, "B": 50, "C": 50, "D": 50})
# A group of 3. A does 50%, B 40% and C 10%, and the minutes say the same. Here nobody rated anybody.
poster = record("02-poster", {"A": 5, "B": 4, "C": 1}, minutes={"A": 50, "B": 40, "C": 10}, half="second", rated=False)
# The same poster with ratings, where everybody gives everybody the same.
rated_poster = record("02-poster", {"A": 5, "B": 4, "C": 1}, minutes={"A": 50, "B": 40, "C": 10}, half="second")
# A group of 5. A to D do a quarter each, and E does nothing in any way.
play = record("03-play", {"A": 2, "B": 2, "C": 2, "D": 2, "E": 0}, minutes={"A": 5, "B": 5, "C": 5, "D": 5, "E": 0})


def scores(rater, project, given):
    """The rows of value.csv for one rater and project, like scores("R1", "01-essay", "4321")."""
    return [{"scenario": project, "rater": rater, "member": member, "score": score}
            for member, score in zip("ABCDE", given)]


@pytest.fixture
def load(monkeypatch):
    """Load these records. The two raters find the finished work worth exactly what everybody did."""
    def load_these(*records, raters=("R1", "R2")):
        given = {"01-essay": "4321", "02-poster": "541", "03-play": "22220"}
        groups = {record.scenario["id"]: list(record.scenario["members"]) for record in records}
        rows = [row for rater in raters for project in groups for row in scores(rater, project, given[project])]
        monkeypatch.setattr(compare, "load_records", lambda source: list(records))
        monkeypatch.setattr(compare, "load_groups", lambda: groups)
        monkeypatch.setattr(compare, "load_scores", lambda: rows)
        return load_projects(records[0].source)
    return load_these


def cells(text, heading, method):
    """The cells of one row, in the table under this heading: ["10.0", "8.0", …]."""
    below = text[text.index(heading):].splitlines()
    row = next(line for line in below if line.startswith(method))
    return [cell.strip() for cell in row[20:].split("  ") if cell.strip()]


# What the methods say

def test_every_method_in_one_project(load):
    measured = load(essay)[0]["measured"]
    did = {"A": 40, "B": 30, "C": 20, "D": 10}
    for method in ("content only", "tasks only", "activity only", "communication only"):
        assert measured[method] == approx(did)
    assert measured["peer only"] == approx({"A": 25, "B": 25, "C": 25, "D": 25})
    # 80 of the 100 points of weight follow the work, and the 20 for ratings pull everyone towards 25.
    assert measured["all five"] == approx({"A": 37, "B": 29, "C": 21, "D": 13})
    assert measured["all but ratings"] == approx(did)


def test_the_shares_are_the_ones_the_site_shows(load):
    for this in (essay, poster, play):
        report = make_report(this.project)
        measured = load(this)[0]["measured"]
        assert measured["all five"] == report["shares"]
        assert measured["all but ratings"] == report["evidence"]


def test_the_scoring_runs_once_per_project(load, monkeypatch):
    runs = []

    def counted(project):
        runs.append(project)
        return make_report(project)

    monkeypatch.setattr(compare, "make_report", counted)
    load(essay, poster, play)
    assert len(runs) == 3


def test_a_method_with_nothing_to_go_on(load):
    measured = load(poster)[0]["measured"]
    assert measured["peer only"] is None
    # Without ratings, their weight goes to the other four signals.
    assert measured["all five"] == approx({"A": 50, "B": 40, "C": 10})


def test_practice_and_real_runs_are_never_mixed(load):
    with pytest.raises(RecordError, match="02-poster is from site"):
        load(essay, poster._replace(source="site"))


# The two files

def test_the_errors_of_one_project(load):
    member_rows, project_rows = make_rows("practice", load(essay))
    errors = {(row["key"], row["method"]): row["error"] for row in project_rows}
    assert len(errors) == 2 * len(METHODS)
    # The value key is 40, 30, 20, 10. All five is off by 3, 1, 1 and 3.
    assert errors["value", "content only"] == approx(0)
    assert errors["value", "peer only"] == approx(10)
    assert errors["value", "all five"] == approx(2)
    # The effort key is 25 for everyone. All five is off by 12, 4, 4 and 12.
    assert errors["effort", "content only"] == approx(10)
    assert errors["effort", "peer only"] == approx(0)
    assert errors["effort", "all five"] == approx(8)

    # D delivered 10%, which is below the range, and all five puts D at 13%.
    dee = next(row for row in member_rows
               if (row["key"], row["method"], row["member"]) == ("value", "all five", "D"))
    assert dee == {"source": "practice", "scenario": "01-essay", "half": "first", "key": "value", "method": "all five",
                   "member": "D", "true": approx(10), "measured": approx(13), "error": approx(3),
                   "truly_below": "yes", "placed_below": "yes"}


def test_truly_below_and_placed_below_are_two_different_questions(load):
    member_rows = make_rows("practice", load(essay))[0]
    dee = {(row["key"], row["method"]): (row["truly_below"], row["placed_below"])
           for row in member_rows if row["member"] == "D"}
    # By value D is truly below the range. The ratings alone put D at 25% and miss that.
    assert dee["value", "content only"] == ("yes", "yes")
    assert dee["value", "peer only"] == ("yes", "no")
    # By effort D did as much as everyone else, so there content is wrong about D.
    assert dee["effort", "content only"] == ("no", "yes")
    assert dee["effort", "peer only"] == ("no", "no")


def test_the_file_and_the_function_for_the_statistics_agree(load):
    projects = load(essay, poster, play)
    rows = make_rows("practice", projects)[1]
    for method, weights in METHODS.items():
        in_file = {row["scenario"]: row["error"] for row in rows
                   if row["key"] == "value" and row["method"] == method and "error" in row}
        assert errors_per_project(projects, weights, "value") == in_file


def run(monkeypatch, results, source):
    monkeypatch.setattr(compare, "RESULTS", results)
    monkeypatch.setattr(sys, "argv", ["compare", source])
    compare.main()


def read(path):
    with open(path, encoding="utf-8", newline="") as file:
        return list(csv.DictReader(file))


def test_the_command_writes_both_files(load, monkeypatch, tmp_path, capsys):
    projects = load(essay, poster)
    run(monkeypatch, tmp_path, "practice")
    assert capsys.readouterr().out.startswith("EXPERIMENT 1: PRACTICE NUMBERS")

    rows = {(row["scenario"], row["key"], row["method"]): row for row in read(tmp_path / "practice" / "projects.csv")}
    assert len(rows) == 2 * 2 * len(METHODS)
    # Nothing is rounded on the way into the file.
    exact = errors_per_project(projects, balanced, "effort")["01-essay"]
    assert rows["01-essay", "effort", "all five"] == {
        "source": "practice", "scenario": "01-essay", "half": "first", "key": "effort", "method": "all five",
        "error": str(exact)}
    # Peer only had nothing to go on in the poster, and that is an empty cell, not a 0.
    assert rows["02-poster", "value", "peer only"]["error"] == ""

    unrated = [row for row in read(tmp_path / "practice" / "members.csv")
               if (row["scenario"], row["key"], row["method"]) == ("02-poster", "value", "peer only")]
    assert [(row["member"], row["measured"], row["error"], row["placed_below"]) for row in unrated] == [
        ("A", "", "", ""), ("B", "", "", ""), ("C", "", "", "")]


def test_a_practice_run_leaves_the_real_results_alone(load, monkeypatch, tmp_path):
    load(essay._replace(source="site"))
    run(monkeypatch, tmp_path, "site")
    real = {path.name: path.read_bytes() for path in (tmp_path / "site").iterdir()}
    assert sorted(real) == ["members.csv", "projects.csv"]

    load(essay, poster)
    run(monkeypatch, tmp_path, "practice")
    assert {path.name: path.read_bytes() for path in (tmp_path / "site").iterdir()} == real
    assert {row["source"] for row in read(tmp_path / "site" / "projects.csv")} == {"site"}
    assert {row["source"] for row in read(tmp_path / "practice" / "projects.csv")} == {"practice"}


# The summary

def test_the_top_says_what_kind_of_numbers_these_are(load):
    projects = load(essay)
    assert "They are never results" in summary("practice", projects, ["R1", "R2"], [])
    assert summary("site", projects, ["R1", "R2"], []).startswith("EXPERIMENT 1: REAL NUMBERS")


def test_projects_that_were_not_run_are_named(load):
    text = summary("site", load(essay), ["R1", "R2"], ["04-late", "05-later"])
    assert "Not run yet, so not in here: 04-late, 05-later." in text


def test_the_average_error_of_two_projects(load):
    text = summary("practice", load(essay, rated_poster), ["R1", "R2"], [])
    assert "Every method could measure every project." in text
    # Peer only against value: 10 in the essay. In the poster 33.3 each instead of 50, 40, 10, so
    # (16.7 + 6.7 + 23.3) / 3 = 15.6. The average of both projects is 12.8.
    # Against effort: 0 in the essay, 15.6 in the poster.
    assert cells(text, "AVERAGE ERROR", "peer only") == ["10.0", "0.0", "15.6", "15.6", "12.8", "7.8"]
    # Giving everyone the same is what these ratings do, so the yardstick says the same.
    assert cells(text, "AVERAGE ERROR", "same for everyone") == cells(text, "AVERAGE ERROR", "peer only")


def test_caught_and_wrongly_flagged_come_with_their_counts(load):
    text = summary("practice", load(essay, rated_poster, play), ["R1", "R2"], [])
    caught = text[text.index("CAUGHT"):text.index("WRONGLY FLAGGED")]
    flagged = text[text.index("WRONGLY FLAGGED"):]
    # By value, D in the essay, C in the poster and E in the play are truly below. Ratings alone miss all three.
    assert cells(caught, "value key", "content only") == ["2 of 2 (100%)", "1 of 1 (100%)", "3 of 3 (100%)"]
    assert cells(caught, "value key", "peer only") == ["0 of 2 (0%)", "0 of 1 (0%)", "0 of 3 (0%)"]
    # By effort, D in the essay worked as long as everyone else, so placing D below the range is a mistake.
    # Truly inside: 4 people in the essay, B in the poster, 4 in the play.
    assert cells(flagged, "effort key", "content only") == ["1 of 8 (12.5%)", "0 of 1 (0%)", "1 of 9 (11.1%)"]


def test_someone_who_worked_the_most_but_is_placed_below_is_shown_separately(load):
    # E worked 80 of the 100 minutes, but nothing of it can be seen anywhere. By effort E is far above
    # the range, and every method that looks at what can be seen puts E at 0%.
    unseen = record("03-play", {"A": 2, "B": 2, "C": 2, "D": 2, "E": 0},
                    minutes={"A": 5, "B": 5, "C": 5, "D": 5, "E": 80})
    text = summary("practice", load(unseen), ["R1", "R2"], [])
    note = text[text.index("In neither count: truly ABOVE"):]
    assert "effort key, content only: 1 of 1 (100%)" in note
    # The ratings give everyone the same, so they don't make this mistake.
    assert "peer only" not in note
    # When it doesn't happen, there is no such note.
    assert "In neither count" not in summary("practice", load(essay), ["R1", "R2"], [])


def test_methods_are_only_compared_on_the_same_projects(load):
    text = summary("practice", load(essay, poster), ["R1", "R2"], [])
    assert "peer only: 1 of 2, not 02-poster" in text
    # Only the essay is left for the comparison. It is in the first half, so there is no second half.
    assert cells(text, "AVERAGE ERROR", "all five") == ["2.0", "8.0", "-", "-", "2.0", "8.0"]
    # All five could measure the poster too, without any error. The average over both is 1.
    assert "value key: error 1.0, caught 2 of 2 (100%)" in text


def test_a_method_that_never_had_anything_to_go_on_is_not_in_the_tables(load):
    text = summary("practice", load(poster), ["R1", "R2"], [])
    assert "peer only: 0 of 1, not 02-poster" in text
    assert "peer only" not in text[text.index("AVERAGE ERROR"):]
    assert cells(text, "AVERAGE ERROR", "all five")[-2:] == ["0.0", "0.0"]


def test_before_the_raters_are_done_there_is_only_the_effort_key(load):
    text = summary("practice", load(essay, raters=()), [], [])
    assert "There is no value key yet" in text
    assert cells(text, "AVERAGE ERROR", "all five") == ["8.0", "-", "8.0"]
    assert "value key " not in text[text.index("CAUGHT"):]
