"""How the two answer keys are made, with numbers you can check by hand."""
import random

import pytest
from pytest import approx

from experiment.errors import place
from experiment.keys import (AnswerKeyError, collect_sheets, effort_key, make_codes, rater_shares, read_table,
                             value_key, write_sheet)

four = {"essay": ["A", "B", "C", "D"]}


# The effort key: minutes

def scenario(*tasks, members="ABCD"):
    """A scenario with tasks given as (owner, minutes)."""
    return {
        "id": "essay",
        "members": {member: "" for member in members},
        "tasks": [{"id": f"T{i}", "owner": owner, "minutes": minutes} for i, (owner, minutes) in enumerate(tasks, 1)],
    }


def test_effort_is_each_members_percent_of_all_the_minutes():
    # 200 minutes in total, and A has two tasks: 60 + 20 = 80
    minutes = scenario(("A", 60), ("B", 60), ("C", 40), ("D", 20), ("A", 20))
    assert effort_key(minutes) == approx({"A": 40, "B": 30, "C": 20, "D": 10})


def test_every_kind_of_work_counts_as_effort():
    project = scenario(("A", 30), ("B", 30))
    project["tasks"][0].update(writing=False, done_day=2)  # pictures, not text
    project["tasks"][1].update(writing=True, done_day=None)  # started but never finished
    assert effort_key(project) == {"A": 50, "B": 50, "C": 0, "D": 0}


def test_a_member_who_did_nothing_has_zero():
    assert effort_key(scenario(("A", 30), ("B", 90), members="ABC")) == {"A": 25, "B": 75, "C": 0}


def test_a_project_without_any_minutes():
    with pytest.raises(AnswerKeyError, match="nobody worked a single minute"):
        effort_key(scenario(("A", 0)))


# The value key: outside raters

def scores(rater, project="essay", **given):
    """The rows of value.csv for one rater and project, like scores("R1", A=4, B=3)."""
    return [{"scenario": project, "rater": rater, "member": member, "score": str(score)}
            for member, score in given.items()]


def test_the_value_key_is_the_average_of_the_raters():
    # R1 gives out 10 points, so 40, 30, 20 and 10 percent. R2 says 20, 30, 20 and 30.
    rows = scores("R1", A=4, B=3, C=2, D=1) + scores("R2", A=2, B=3, C=2, D=3)
    assert value_key(rows, four)["essay"] == approx({"A": 30, "B": 30, "C": 20, "D": 20})


def test_uneven_raters_count_the_same():
    # R1 gives a few points and R2 gives a lot. Percent comes first, so R2 doesn't outvote R1.
    rows = scores("R1", A=2, B=2, C=2, D=4) + scores("R2", A=10, B=30, C=30, D=30)
    assert rater_shares(rows, four) == {"essay": {
        "R1": approx({"A": 20, "B": 20, "C": 20, "D": 40}),
        "R2": approx({"A": 10, "B": 30, "C": 30, "D": 30}),
    }}
    assert value_key(rows, four)["essay"] == approx({"A": 15, "B": 25, "C": 25, "D": 35})


def test_groups_of_3_and_5_with_3_raters():
    groups = {"small": ["A", "B", "C"], "large": ["A", "B", "C", "D", "E"]}
    rows = []
    for rater in ("R1", "R2", "R3"):
        rows += scores(rater, "small", A=2, B=1, C=1)
        rows += scores(rater, "large", A=4, B=2, C=2, D=2, E=0)
    key = value_key(rows, groups)
    assert key["small"] == approx({"A": 50, "B": 25, "C": 25})
    assert key["large"] == approx({"A": 40, "B": 20, "C": 20, "D": 20, "E": 0})


def test_scores_with_a_decimal_point():
    rows = scores("R1", A=7.5, B=2.5, C=0, D=0) + scores("R2", A=75, B=25, C=0, D=0)
    assert value_key(rows, four)["essay"] == approx({"A": 75, "B": 25, "C": 0, "D": 0})


def test_a_member_exactly_on_the_edge_of_the_fair_range():
    # C gets 1 of 24, 10 of 30 and 3 of 20 points, which is 17.5% on average: the edge in a group of 4.
    rows = (scores("R1", A=10, B=9, C=1, D=4) + scores("R2", A=2, B=9, C=10, D=9) + scores("R3", A=4, B=3, C=3, D=10))
    key = value_key(rows, four)["essay"]
    assert key["C"] == approx(17.5)
    assert place(key["C"], four["essay"]) == "inside"


# Scores that can't be used

good = scores("R1", A=4, B=3, C=2, D=1) + scores("R2", A=4, B=3, C=2, D=1)


@pytest.mark.parametrize("rows, message", [
    (good + scores("R3", A=1, B=1, C=1), "R3 has no score for D in essay."),
    (good + scores("R3", A=1, B=1, C=1, D=""), "R3 has no score for D in essay."),
    (good + scores("R3", A="", B="", C="", D=""), "R3 skipped essay."),
    (good + scores("R3", A=1, B=1, C=1, D=-2), 'R3, essay, D: "-2" is not a score. It has to be a number, 0 or more.'),
    (good + scores("R3", A=1, B=1, C=1, D="lots"), '"lots" is not a score'),
    (good + scores("R3", A=1, B=1, C=1, D="nan"), '"nan" is not a score'),
    (good + scores("R3", A=1, B=1, C=1, D=1, E=1), "E is not in this group, only A, B, C, D."),
    (good + scores("R3", "essai", A=1), "there is no project called essai."),
    (good + scores("R2", A=4), "R2, essay, A: this score is there twice."),
    (good + scores("R3", A=0, B=0, C=0, D=0), "R3 gave everyone in essay a 0, so there is nothing to divide."),
    (scores("R1", A=4, B=3, C=2, D=1), "Only R1 has scored."),
    ([], "There are no scores yet."),
])
def test_what_is_wrong_is_said_in_plain_words(rows, message):
    with pytest.raises(AnswerKeyError) as problem:
        value_key(rows, four)
    assert message in str(problem.value)


def test_a_rater_who_skipped_a_project():
    groups = {"one": ["A", "B"], "two": ["A", "B"], "three": ["A", "B"]}
    rows = [row for project in groups for row in scores("R1", project, A=1, B=1)] + scores("R2", "one", A=1, B=1)
    with pytest.raises(AnswerKeyError, match="R2 skipped two, three."):
        value_key(rows, groups)


def test_all_problems_are_shown_at_once():
    with pytest.raises(AnswerKeyError) as problem:
        value_key(scores("R1", A=-1, B="?", C=1, D=1) + scores("R2", A=1, B=1, C=1, D=1), four)
    assert "R1, essay, A" in str(problem.value) and "R1, essay, B" in str(problem.value)


# The sheet for the raters

groups = {"01-even-group": ["A", "B", "C", "D"], "02-one-big-paste": ["A", "B", "C"]}


def fill(folder, name, score):
    """Pretend to be a rater. score works out what a line gets, so the rater can go by the codes."""
    lines = (folder / "sheet.csv").read_text(encoding="utf-8").splitlines()
    filled = [lines[0]] + [line + str(score(line)) for line in lines[1:]]
    (folder / name).write_text("\n".join(filled), encoding="utf-8")


def test_the_sheet_says_nothing_about_the_plan(tmp_path):
    write_sheet(groups, tmp_path)
    sheet = (tmp_path / "sheet.csv").read_text(encoding="utf-8")
    assert sheet.splitlines()[0] == "project,person,score"
    assert len(sheet.splitlines()) == 1 + 4 + 3
    for secret in ("even", "paste", "01", "02", "A", "B", "C", "D"):
        assert secret not in sheet


def test_the_codes_have_everybody_once():
    codes = make_codes(groups)
    assert sorted((code["scenario"], code["member"]) for code in codes) == [
        (project, member) for project, members in groups.items() for member in members]
    # and no two people share a number
    assert len({(code["project"], code["person"]) for code in codes}) == 7


def test_the_order_is_random():
    random.seed(1)
    many = {f"{i:02}": ["A", "B", "C", "D"] for i in range(20)}
    codes = make_codes(many)
    assert [code["scenario"] for code in codes[::4]] != list(many)
    # A isn't always person 1
    assert len({code["person"] for code in codes if code["member"] == "A"}) == 4


def test_the_filled_sheets_become_scores_with_the_real_names(tmp_path):
    write_sheet(groups, tmp_path)
    codes = {f"{code['project']},{code['person']},": code["member"]
             for code in read_table(tmp_path / "codes.csv", ["project", "person", "scenario", "member"])}
    # Both raters think A's work is worth as much as everybody else's together.
    fill(tmp_path, "R1.csv", lambda line: 3 if codes[line] == "A" else 1)
    fill(tmp_path, "R2.csv", lambda line: 30 if codes[line] == "A" else 10)

    rows = collect_sheets(tmp_path)
    assert rows[0] == {"scenario": "01-even-group", "rater": "R1", "member": "A", "score": "3"}
    assert len(rows) == 14
    key = value_key(rows, groups)
    assert key["01-even-group"] == approx({"A": 50, "B": 100 / 6, "C": 100 / 6, "D": 100 / 6})
    assert key["02-one-big-paste"] == approx({"A": 60, "B": 20, "C": 20})


def test_a_problem_in_a_sheet_is_named_like_in_the_sheet(tmp_path):
    write_sheet(groups, tmp_path)
    fill(tmp_path, "R1.csv", lambda line: 1)
    fill(tmp_path, "R2.csv", lambda line: "" if line == "project 2,person 3," else 1)
    with pytest.raises(AnswerKeyError, match="R2 has no score for person 3 in project 2."):
        collect_sheets(tmp_path)


def test_sheets_that_were_sent_stay_valid(tmp_path):
    write_sheet(groups, tmp_path)
    codes = (tmp_path / "codes.csv").read_bytes()
    with pytest.raises(AnswerKeyError, match="codes.csv already"):
        write_sheet(groups, tmp_path)
    assert (tmp_path / "codes.csv").read_bytes() == codes


def test_no_sheets_yet(tmp_path):
    with pytest.raises(AnswerKeyError, match="Make the sheet first"):
        collect_sheets(tmp_path)
    write_sheet(groups, tmp_path)
    with pytest.raises(AnswerKeyError, match="no scores yet"):
        collect_sheets(tmp_path)


# What spreadsheet programs do to a CSV file

def test_a_file_saved_by_excel(tmp_path):
    # an invisible sign in front, spaces, an extra column and empty lines at the end
    sheet = tmp_path / "R1.csv"
    sheet.write_text("project,person,score,notes\r\nproject 1, person 1 ,8 ,good\r\n,,,\r\n\r\n", encoding="utf-8-sig")
    assert read_table(sheet, ["project", "person", "score"]) == [
        {"project": "project 1", "person": "person 1", "score": "8"}]


def test_a_file_with_the_wrong_columns(tmp_path):
    sheet = tmp_path / "R1.csv"
    sheet.write_text("project 1,person 1,8\n", encoding="utf-8")
    with pytest.raises(AnswerKeyError, match="R1.csv has to start with the line project,person,score"):
        read_table(sheet, ["project", "person", "score"])
