"""A mistake in a scenario file has to be explained: which file, which line, and what to do."""
import json

import pytest

from experiment import scenario as files
from experiment.example import example, words
from experiment.scenario import ScenarioError, fingerprint, load_scenario, load_scenarios


@pytest.fixture
def save(tmp_path):
    """Writes a scenario file and gives its path. An edit or a task is on a line of its own, like in the real files."""
    def write(scenario, name="99-example"):
        path = tmp_path / f"{name}.json"
        path.write_text(scenario if type(scenario) is str else json.dumps(scenario, indent=1), encoding="utf-8")
        return path
    return write


def problem_of(path):
    with pytest.raises(ScenarioError) as problem:
        load_scenario(path)
    return str(problem.value)


# The real files

def test_every_scenario_file_is_fine():
    scenarios = load_scenarios()
    assert len(scenarios) >= 20
    assert [scenario["id"] for scenario in scenarios] == sorted(scenario["id"] for scenario in scenarios)
    # Both halves are needed: one to choose the weights, one to test them.
    halves = [scenario["half"] for scenario in scenarios]
    assert min(halves.count("first"), halves.count("second")) >= 10


# The texts

@pytest.fixture
def texts(tmp_path, monkeypatch):
    monkeypatch.setattr(files, "TEXTS", tmp_path)
    (tmp_path / "bees.txt").write_text("[title]\nBees\n\n[intro]\nThey fly\nand dance.\n\n[empty]\n", encoding="utf-8")


def script(*edits):
    return {"1": [[edit] for edit in edits]}


def test_a_name_with_an_at_sign_becomes_the_paragraph(save, texts):
    loaded = load_scenario(save(example(days_script=script(
        {"who": "A", "write": ["@bees/title", "@bees/intro"]},
        {"who": "B", "add": "@bees/title", "to": "They fly"},
        {"who": "B", "change": "dance", "to": "@bees/title"},
    ))))
    written = [turn[0] for turn in loaded["days_script"]["1"]]
    assert written[0]["write"] == "Bees\nThey fly and dance."
    assert written[1]["add"] == "Bees"
    assert written[2] == {"who": "B", "change": "dance", "to": "Bees"}


def test_a_text_that_is_not_there(save, texts):
    no_file = save(example(days_script=script({"who": "A", "write": "@owls/title"})))
    assert "there is no file owls.txt" in problem_of(no_file)
    no_name = save(example(days_script=script({"who": "A", "write": "@bees/intor"})))
    assert "bees.txt has no text called [intor], only title, intro" in problem_of(no_name)


# Mistakes anybody can make

def test_a_missing_comma(save):
    text = json.dumps(example(), indent=1).replace('"half": "first",', '"half": "first"')
    assert problem_of(save(text)).startswith("99-example.json, line 6: The file can't be read from here on")


def test_the_same_day_twice(save):
    # Python itself would silently forget the first of the two.
    text = json.dumps(example(), indent=1).replace('"4": [', '"2": [')
    assert '"2" is there twice' in problem_of(save(text))


@pytest.mark.parametrize("changes, message", [
    ({"id": "98-other"}, "The id has to be the same as the file name"),
    ({"half": "third"}, '"half" has to be "first" or "second"'),
    ({"days": 7}, '"days" has to be 1 to 6'),
    ({"days": "4"}, '"days" has to be a whole number'),
    ({"members": {"A": "", "B": ""}}, "A group has 3 to 5 members"),
    ({"members": {"A": "", "C": "", "B": "", "D": ""}}, "in that order"),
    ({"tasks": []}, "at least one task"),
    ({"ratings": {"A": "fair", "B": "fair", "C": "fair"}}, '"ratings" needs one rule for each member: A, B, C, D'),
    ({"ratings": {"A": "nice", "B": "fair", "C": "fair", "D": "fair"}}, '"nice" is not a way to rate'),
    ({"ratings": {"A": "friend of A", "B": "fair", "C": "fair", "D": "fair"}}, "has to name a teammate of A"),
    ({"communication": {"A": "loud", "B": "quiet", "C": "quiet", "D": "quiet"}}, '"loud" is not a way to communicate'),
    ({"days_script": {"5": [[{"who": "A", "write": "Hi."}]]}}, '"5" is not a day of this project'),
    ({"days_script": {"1": [{"who": "A", "write": "Hi."}]}}, "Day 1: put every turn in its own [ ]"),
    ({"days_script": {"1": [[{"who": "A", "write": "Hi."}]] * 11}}, "Day 1 has 11 turns"),
    ({"days_script": {"2": [[{"who": "A", "write": "Hi."}]], "1": [[{"who": "A", "write": "Ho."}]]}}, "Put the days in order"),
])
def test_what_is_wrong_is_said(save, changes, message):
    assert message in problem_of(save(example(**changes)))


def test_a_misspelled_or_missing_name(save):
    scenario = example()
    scenario["membrs"] = scenario.pop("members")
    problem = problem_of(save(scenario))
    assert '"membrs" is not a word this file can use here. Did you mean "members"?' in problem
    assert '"members" is missing.' in problem


@pytest.mark.parametrize("change, message", [
    ({"owner": "E"}, 'the owner "E" is not in the group'),
    ({"size": "Big"}, "the size has to be Simple, Moderate, Complex"),
    ({"minutes": -5}, "the minutes can't be less than 0"),
    ({"minutes": "ten"}, '"minutes" has to be a whole number'),
    ({"done_day": 5}, '"done_day" has to be a day of the project, 1 to 4'),
    ({"id": "T1"}, "there are two tasks with this id"),
    ({"writing": False}, 'work that is not writing needs "made"'),
])
def test_what_is_wrong_with_a_task(save, change, message):
    scenario = example()
    scenario["tasks"][1].update(change)
    assert message in problem_of(save(scenario))


def test_a_task_that_was_never_finished_is_fine(save):
    scenario = example()
    scenario["tasks"][3].update(done_day=None)
    del scenario["tasks"][3]["made"]
    assert load_scenario(save(scenario))["tasks"][3]["done_day"] is None


@pytest.mark.parametrize("edit, message", [
    ({"write": "Hi."}, 'needs "who": one of A, B, C, D'),
    ({"who": "E", "write": "Hi."}, 'needs "who": one of A, B, C, D'),
    ({"who": "A"}, "needs exactly one of these words: write, paste"),
    ({"who": "A", "write": "Hi.", "delete": "Hi"}, "needs exactly one of these words"),
    ({"who": "A", "rite": "Hi."}, "needs exactly one of these words"),
    ({"who": "A", "delete": "Hi", "after": "Ho"}, '"after" can\'t be used together with "delete"'),
    ({"who": "A", "change": "Hi"}, '"change" also needs to'),
    ({"who": "A", "move": "Hi"}, '"move" also needs after or before'),
    ({"who": "A", "write": "Hi.", "after": "a", "before": "b"}, 'Take "after" or "before", not both'),
    ({"who": "A", "write": " "}, '"write" has to be text in "quotes", and not empty'),
    ({"who": "A", "write": 5}, '"write" has to be text in "quotes"'),
    ({"who": "A", "write": "One.\nTwo."}, '"write" has a line break in it'),
    ({"who": "A", "change": "hills", "to": "hills"}, "This edit changes nothing"),
    ({"who": "A", "delete": "The river"}, 'Did you mean "the river"?'),
])
def test_what_is_wrong_with_an_edit(save, edit, message):
    scenario = example()
    scenario["days_script"]["2"].append([edit])
    assert message in problem_of(save(scenario))


def test_the_line_of_a_wrong_edit(save):
    path = save(example())
    text = path.read_text(encoding="utf-8")
    line = next(number for number, line in enumerate(text.splitlines(), 1) if '"who": "D"' in line)
    path.write_text(text.replace('"change": "reaches', '"change": "reached'), encoding="utf-8")
    assert problem_of(path).startswith(f'99-example.json, line {line}: "reached the sea" is not in the text at this moment.')


def test_nobody_types_faster_than_a_person(save):
    first, second = {"who": "A", "write": words(50, "a")}, {"who": "A", "write": words(31, "b")}
    in_one_turn = save(example(days_script={"1": [[first, second]]}))
    assert "A types 81 words in this turn, and nobody types more than 80 in two minutes" in problem_of(in_one_turn)
    # Two turns, two people or pasting: all fine.
    load_scenario(save(example(days_script={"1": [[first], [second]]})))
    load_scenario(save(example(days_script={"1": [[first, {**second, "who": "B"}]]})))
    load_scenario(save(example(days_script={"1": [[{"who": "A", "paste": words(200)}]]})))


def test_all_files_are_checked_before_anything_is_said(save, tmp_path):
    save(example(half="third"))
    save(example(id="98-other", days=9), name="98-other")
    with pytest.raises(ScenarioError) as problem:
        load_scenarios(tmp_path)
    assert "98-other.json" in str(problem.value) and "99-example.json" in str(problem.value)


def test_the_fingerprint_changes_with_the_scenario():
    assert fingerprint(example()) == fingerprint(example())
    assert fingerprint(example()) != fingerprint(example(half="second"))
