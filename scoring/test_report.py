import json
import subprocess
import sys

import pytest
from pytest import approx

from scoring.report import make_report
from scoring.service import answer
from scoring.split import split_open_tasks

# A small project, worked out by hand. The group writes one file in 3 days.
first = "The 1930s were dry."  # 4 words
second = "Dust storms buried whole farms on the Plains."  # 8 words
third = "Many families left."  # 3 words


def copy(day, editors, *lines):
    return {"day": day, "time": day + "T20:00:00.000Z", "checked_before": day + "T19:58:00.000Z",
            "editors": editors, "lines": list(lines)}


def finished(owner, complexity, day, due="2027-01-03"):
    return {"owner": owner, "complexity": complexity, "completed_day": day, "due_date": due,
            "agreed": True, "finished": day + "T21:00:00.000Z"}


def edited(user, day, type="edit"):
    return {"user": user, "day": day, "type": type, "file": "essay", "time": day + "T20:00:00.000Z"}


def small_project(**changes):
    return {
        "members": ["Maya", "Leo", "Sam"],
        "weights": {"content": 35, "tasks": 30, "peer": 20, "activity": 10, "communication": 5},
        "days": ["2027-01-01", "2027-01-02", "2027-01-03"],
        "started": "2027-01-01T12:00:00.000Z",
        "deadline": None,
        "files": [{
            "id": "essay",
            "lines": [first, second, third],
            "copies": [copy("2027-01-01", ["Maya"], 0), copy("2027-01-02", ["Leo"], 0, 1),
                       copy("2027-01-03", ["Maya", "Leo"], 0, 1, 2)],
        }],
        "events": [edited("Maya", "2027-01-01"), edited("Leo", "2027-01-02"),
                   edited("Maya", "2027-01-03"), edited("Leo", "2027-01-03"),
                   edited("Sam", "2027-01-03", "format_edit")],
        "tasks": [finished("Maya", "Moderate", "2027-01-02"), finished("Sam", "Complex", "2027-01-03"),
                  finished("Leo", "Complex", "2027-01-04")],
        "ratings": [], "excused": [], "checkins": [], "messages": [], "nudges": [],
        **changes,
    }


def test_a_whole_project():
    report = make_report(small_project())

    # Words: Maya 4 + 1.5, Leo 8 + 1.5, out of 15
    content = {"Maya": 5.5 / 15 * 100, "Leo": 9.5 / 15 * 100, "Sam": 0}
    # Task points: Maya 2, Sam 3, Leo 3 but a day late, so 1.5. 6.5 in total
    tasks = {"Maya": 2 / 6.5 * 100, "Leo": 1.5 / 6.5 * 100, "Sam": 3 / 6.5 * 100}
    # Days worked: Maya 2, Leo 2, Sam 1
    activity = {"Maya": 40, "Leo": 40, "Sam": 20}

    assert report["signals"]["content"] == approx(content)
    assert report["signals"]["tasks"] == approx(tasks)
    assert report["signals"]["activity"] == approx(activity)
    # nobody rated or checked in, so those two are left out
    assert report["signals"]["peer"] is None
    assert report["signals"]["communication"] is None

    expected = {member: (content[member] * 35 + tasks[member] * 30 + activity[member] * 10) / 75
                for member in ["Maya", "Leo", "Sam"]}
    assert report["shares"] == approx(expected)
    assert report["evidence"] == approx(expected)
    assert sum(report["shares"].values()) == approx(100)
    assert report["fair_range"] == approx((70 / 3, 130 / 3))
    # Sam is at 21.1, just under 23.3
    assert report["deductions"] == {"Sam": 5}


def test_the_text_and_the_words_of_each_file():
    essay = make_report(small_project())["files"][0]
    assert essay["wrote"] == {"Maya": 5.5, "Leo": 9.5}
    assert essay["shared"] == {"Leo": 1.5, "Maya": 1.5}
    assert essay["edited"] == {}
    assert essay["text"] == [
        [{"by": ["Maya"], "edited": [], "text": first}],
        [{"by": ["Leo"], "edited": [], "text": second}],
        [{"by": ["Leo", "Maya"], "edited": [], "text": third}],
    ]


def test_words_on_each_day():
    # Sam only made things bold on the last day, which is a day of work with no words
    assert make_report(small_project())["days"] == {
        "Maya": {"2027-01-01": 4, "2027-01-03": 1.5},
        "Leo": {"2027-01-02": 8, "2027-01-03": 1.5},
        "Sam": {"2027-01-03": 0},
    }


def test_ratings_only_change_the_shares_that_include_them():
    before = make_report(small_project())
    ratings = [{"rater": rater, "ratee": ratee, "points": points} for rater, ratee, points in
               [("Maya", "Leo", 50), ("Maya", "Sam", 50), ("Leo", "Maya", 50), ("Leo", "Sam", 50),
                ("Sam", "Maya", 50), ("Sam", "Leo", 50)]]
    after = make_report(small_project(ratings=ratings))
    assert after["evidence"] == before["shares"]
    # everyone was rated the same, so a fifth more weight pulls each share towards a third
    for member, share in before["shares"].items():
        assert after["shares"][member] == approx((share * 75 + 100 / 3 * 20) / 95)


def test_words_from_before_the_file_was_linked_count_for_nobody():
    project = small_project()
    project["files"][0]["copies"][0]["editors"] = ["before"]
    report = make_report(project)
    assert report["files"][0]["wrote"] == {"before": 4, "Leo": 9.5, "Maya": 1.5}
    assert report["signals"]["content"] == approx({"Maya": 1.5 / 11 * 100, "Leo": 9.5 / 11 * 100, "Sam": 0})


def test_flags_reach_the_report():
    long = " ".join(["word"] * 400) + "."
    project = small_project(deadline="2027-01-08T05:00:00.000Z")
    project["files"][0]["lines"].append(long)
    project["files"][0]["copies"].append(copy("2027-01-07", ["Sam"], 0, 1, 2, 3))
    flags = make_report(project)["flags"]
    assert {(flag["member"], flag["type"]) for flag in flags} == {("Sam", "big_block")}
    assert flags[0]["evidence"] == {"blocks": [{"file": "essay", "day": "2027-01-07", "words": 400}]}


def test_moving_a_slide_gives_nobody_its_words():
    lines = ["Trees help", "\f", "White roofs", "Light stays out", "\f", "Any questions?"]
    talk = {"id": "talk", "lines": lines,
            "copies": [copy("2027-01-01", ["Maya"], 0, 1, 2, 3, 4, 5), copy("2027-01-02", ["Leo"], 2, 3, 1, 5, 4, 0)]}
    report = make_report(small_project(files=[talk]))
    assert report["files"][0]["wrote"] == {"Maya": 9}
    assert report["files"][0]["slides"] == [0, 2, 3]
    assert report["days"]["Leo"] == {"2027-01-02": 0}


def test_a_project_where_nothing_happened():
    empty = make_report(small_project(files=[], events=[], tasks=[]))
    assert empty["shares"] is None
    assert empty["deductions"] == {}
    assert empty["flags"] == []
    not_read_yet = make_report(small_project(files=[{"id": "new", "lines": [], "copies": []}], events=[], tasks=[]))
    assert not_read_yet["files"] == [{"id": "new", "wrote": {}, "edited": {}, "shared": {}, "text": [], "slides": []}]


# Sharing out the open tasks

def task(task_id, complexity, owner=None):
    return {"task_id": task_id, "complexity": complexity, "owner": owner}


def test_open_tasks_go_to_whoever_has_less():
    tasks = [task("a", "Complex", "Ana"), task("b", "Complex", "Ana"),
             task("c", "Moderate"), task("d", "Moderate"), task("e", "Moderate")]
    assert split_open_tasks(tasks, ["Ana", "Ben", "Cy"]) == {"c": "Ben", "d": "Cy", "e": "Ben"}


def test_the_person_with_the_least_comes_first():
    tasks = [task("a", "Simple", "Ana"), task("b", "Complex"), task("c", "Simple", "Ben"), task("d", "Simple", "Ben")]
    assert split_open_tasks(tasks, ["Ben", "Ana", "Cy"]) == {"b": "Cy"}


def test_the_points_people_already_have_count_for_every_task():
    tasks = [task("a", "Complex", "Maya"), task("b", "Simple", "Maya"),
             task("c", "Simple"), task("d", "Moderate"), task("e", "Complex")]
    # Maya starts with 4 points and Leo with none. Now both have 5.
    assert split_open_tasks(tasks, ["Maya", "Leo"]) == {"e": "Leo", "d": "Leo", "c": "Maya"}


def test_on_a_tie_the_task_goes_to_whoever_joined_first():
    assert split_open_tasks([task("a", "Simple"), task("b", "Simple")], ["Leo", "Ana"]) == {"a": "Leo", "b": "Ana"}


def test_tasks_of_someone_who_left_stay_theirs():
    assert split_open_tasks([task("a", "Complex", "Zed"), task("b", "Simple")], ["Ana"]) == {"b": "Ana"}


def test_nothing_to_share_out():
    assert split_open_tasks([], ["Ana"]) == {}
    assert split_open_tasks([task("a", "Simple", "Ana")], ["Ana", "Ben"]) == {}


# How the website asks

def test_the_two_questions():
    assert answer({"ask": "report", "project": small_project()}) == make_report(small_project())
    assert answer({"ask": "split", "tasks": [task("a", "Simple")], "members": ["Ana"]}) == {"a": "Ana"}
    with pytest.raises(ValueError):
        answer({"ask": "grade"})


def test_asking_from_the_command_line():
    question = {"ask": "split", "tasks": [task("Résumé 🎓", "Simple")], "members": ["Zoë"]}
    done = subprocess.run([sys.executable, "-m", "scoring"], input=json.dumps(question, ensure_ascii=False).encode("utf-8"),
                          capture_output=True, check=True)
    assert json.loads(done.stdout) == {"Résumé 🎓": "Zoë"}
