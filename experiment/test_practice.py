"""The practice player has to save copies the way the site does, and the scoring has to accept them."""
import pytest

from experiment.example import END, INTRO, MIDDLE, example, words
from experiment.practice import play
from experiment.record import complete
from experiment.scenario import load_scenarios
from scoring.report import make_report, read_copies


def report_of(scenario):
    letters = {member: member for member in scenario["members"]}
    return make_report(complete(scenario, {"members": letters, "project": play(scenario)}))


def flags_of(scenario):
    return [(flag["member"], flag["type"]) for flag in report_of(scenario)["flags"]]


def script(*turns, day="1"):
    return {day: [list(turn) for turn in turns]}


# What gets saved

def test_a_copy_after_every_turn_that_changed_the_text():
    project = play(example())
    file, = project["files"]
    assert read_copies(file) == [
        ("", ["before"]),
        (INTRO, ["A"]),
        (f"{INTRO}\n{MIDDLE}", ["B"]),
        (f"{INTRO}\n{MIDDLE}\n{END}", ["C"]),
        (f"{INTRO}\n{MIDDLE}\n{END.replace('reaches', 'meets')}", ["D"]),
    ]
    # Every line is stored once, like in projectRecord.ts.
    assert file["lines"] == ["", INTRO, MIDDLE, END, END.replace("reaches", "meets")]


def test_the_calendar():
    project = play(example())
    assert project["days"] == ["2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14"]
    # Midnight in New York, written as the site writes it.
    assert project["deadline"] == "2027-01-15T05:00:00.000Z"
    copies = project["files"][0]["copies"]
    assert [copy["day"] for copy in copies] == ["2027-01-11", "2027-01-11", "2027-01-12", "2027-01-12", "2027-01-14"]
    assert copies[0]["checked_before"] is None
    # The site looks once before the first turn of a day, so a turn is never more than two minutes long.
    assert (copies[4]["checked_before"], copies[4]["time"]) == ("2027-01-14T21:00:00.000Z", "2027-01-14T21:02:00.000Z")
    assert project["started"] < copies[0]["time"] < project["deadline"]


def test_the_tasks():
    first, _, late, _ = play(example())["tasks"]
    assert first == {"owner": "A", "complexity": "Moderate", "completed_day": "2027-01-11", "due_date": "2027-01-12",
                     "agreed": True, "finished": "2027-01-11T21:22:00.000Z"}
    assert late["completed_day"] > late["due_date"]


def test_a_task_that_was_never_finished():
    scenario = example()
    scenario["tasks"][0]["done_day"] = None
    task = play(scenario)["tasks"][0]
    assert task["completed_day"] is None and task["finished"] is None


def test_everybody_who_types_in_the_same_turn_is_an_editor_of_the_copy():
    project = play(example(days_script=script(
        [{"who": "B", "write": MIDDLE}, {"who": "A", "write": INTRO}, {"who": "B", "write": END}])))
    copy = project["files"][0]["copies"][1]
    assert copy["editors"] == ["B", "A"]
    assert [event["user"] for event in project["events"] if event["type"] == "edit"] == ["B", "A"]


def test_changing_only_the_looks_saves_no_copy():
    project = play(example(days_script=script([{"who": "A", "write": INTRO}], [{"who": "D", "bold": "Rain"}])))
    assert len(project["files"][0]["copies"]) == 2
    assert project["events"][-1]["user"] == "D" and project["events"][-1]["type"] == "format_edit"


def test_somebody_who_makes_a_word_bold_while_another_types_counts_as_an_editor():
    # Google only says who touched the Doc, not what they did.
    project = play(example(days_script=script([{"who": "A", "write": INTRO}, {"who": "D", "bold": "Rain"}])))
    assert project["files"][0]["copies"][1]["editors"] == ["A", "D"]
    assert report_of(example(days_script=script(
        [{"who": "A", "write": INTRO}, {"who": "D", "bold": "Rain"}])))["signals"]["content"]["D"] == 50


def test_words_that_come_and_go_in_one_turn_leave_no_copy():
    project = play(example(days_script=script(
        [{"who": "A", "write": INTRO}], [{"who": "B", "write": MIDDLE}, {"who": "B", "delete": "meet and become"}])))
    assert len(project["files"][0]["copies"]) == 2
    assert project["events"][-1]["type"] == "format_edit"


# What the scoring makes of it

def test_the_scoring_accepts_every_scenario():
    for scenario in load_scenarios():
        report = report_of(scenario)
        assert sum(report["shares"].values()) == pytest.approx(100), scenario["id"]
        assert set(report["shares"]) == set(scenario["members"])
        # No signal is empty, or the five of them couldn't be compared.
        assert None not in report["signals"].values(), scenario["id"]
        # Everything that was typed belongs to somebody in the group.
        writers = {person for file in report["files"] for person in file["wrote"]}
        assert writers <= set(scenario["members"]), scenario["id"]


def test_a_big_paste_gets_a_flag_and_typing_the_same_does_not():
    start = [{"who": "A", "write": INTRO}]
    paste = [{"who": "D", "paste": words(180)}]
    assert ("D", "big_block") in flags_of(example(days_script=script(start, paste)))
    typed = [[{"who": "D", "write": words(60, name)}] for name in ("a", "b", "c")]
    assert ("D", "big_block") not in flags_of(example(days_script=script(start, *typed)))


def test_many_tiny_edits_get_a_flag():
    turns = [[{"who": "D", "bold": "Rain"}] for _ in range(7)]
    days = {"1": [[{"who": "A", "write": INTRO}], *turns], "2": turns, "3": turns}
    assert ("D", "tiny_edits") in flags_of(example(days_script=days))


def test_deleting_a_teammates_text_gets_a_flag():
    days = script([{"who": "A", "write": INTRO}], [{"who": "C", "write": words(70)}], [{"who": "D", "delete": "word1 word2"}])
    assert {("D", "deleted_others"), ("C", "mostly_deleted")} <= set(flags_of(example(days_script=days)))


def test_doing_everything_on_the_last_day_gets_a_flag():
    # In the example D only shows up on the fourth of four days.
    assert ("D", "last_day") in flags_of(example())
    assert ("A", "last_day") not in flags_of(example())
