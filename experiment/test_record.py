"""Saving a played project and loading it again, ready for the scoring."""
import json

import pytest

from experiment import record
from experiment.example import example
from experiment.practice import play
from experiment.record import RecordError, load_records, save_record

IDS = {"A": "id-of-a", "B": "id-of-b", "C": "id-of-c", "D": "id-of-d"}


@pytest.fixture(autouse=True)
def folder(tmp_path, monkeypatch):
    """The records go to an empty folder, and there is only one scenario."""
    monkeypatch.setattr(record, "DATA", tmp_path)
    monkeypatch.setattr(record, "load_scenarios", lambda: [example()])
    return tmp_path / "records"


def from_the_site():
    """The same project the way the site knows it: with long ids instead of letters, and without ratings."""
    return record.rename(play(example()), IDS)


def test_the_members_become_letters_again():
    save_record(example(), "site", IDS, from_the_site())
    saved, = load_records("site")
    assert "id-of" not in json.dumps(saved.project)
    assert saved.project["members"] == ["A", "B", "C", "D"]
    assert saved.project["files"][0]["copies"][1]["editors"] == ["A"]
    assert saved.project["tasks"][1]["owner"] == "B"
    # Not a member, so nobody's letter.
    assert saved.project["files"][0]["copies"][0]["editors"] == ["before"]


def test_ratings_and_communication_come_from_the_rules():
    save_record(example(), "site", IDS, from_the_site())
    project = load_records("site")[0].project
    assert {"rater": "A", "ratee": "B", "points": 50} in project["ratings"]
    assert {"user": "A", "day": "2027-01-11"} in project["checkins"]
    assert {"user": "D", "answered": False} in project["nudges"]


def test_a_record_knows_its_scenario_and_where_it_came_from():
    save_record(example(), "practice", {letter: letter for letter in "ABCD"}, play(example()))
    saved, = load_records("practice")
    assert saved.scenario == example()
    assert saved.source == "practice"


def test_practice_and_the_site_are_never_mixed(folder):
    save_record(example(), "site", IDS, from_the_site())
    assert load_records("practice") == []
    # Playing again must not touch what came from the site.
    before = (folder / "site" / "99-example.json").read_text(encoding="utf-8")
    save_record(example(), "practice", IDS, from_the_site())
    assert (folder / "site" / "99-example.json").read_text(encoding="utf-8") == before

    # Not even when somebody copies a file into the wrong folder.
    (folder / "practice" / "99-example.json").write_text(before, encoding="utf-8")
    with pytest.raises(RecordError, match="is a record from site, not from practice"):
        load_records("practice")
    with pytest.raises(RecordError, match="Records come from practice or site"):
        load_records("both")


def test_a_scenario_that_changed_after_it_was_played(monkeypatch):
    save_record(example(), "practice", IDS, from_the_site())
    save_record(example(), "site", IDS, from_the_site())
    monkeypatch.setattr(record, "load_scenarios", lambda: [example(title="Another title")])
    with pytest.raises(RecordError, match="was changed after this practice record was made. Play it again"):
        load_records("practice")
    with pytest.raises(RecordError, match="was changed after this site record was made. Put the file back"):
        load_records("site")


def test_a_scenario_that_is_gone(monkeypatch):
    save_record(example(), "site", IDS, from_the_site())
    monkeypatch.setattr(record, "load_scenarios", lambda: [])
    with pytest.raises(RecordError, match="its scenario file is gone"):
        load_records("site")
