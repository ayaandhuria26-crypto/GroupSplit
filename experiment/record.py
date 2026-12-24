"""Saves and loads what the scoring needs to know about a project that was played.

A record comes from "practice" (practice.py, on this laptop only) or from the "site" (after the
real run). Each has its own folder, so practice can never write over real data.
"""
import json
from datetime import datetime, timezone
from pathlib import Path
from typing import NamedTuple

from experiment.rules import communication, ratings
from experiment.scenario import fingerprint, load_scenarios

DATA = Path(__file__).parent / ".data"
SOURCES = ["practice", "site"]


class RecordError(ValueError):
    """A record that can't be used, explained in words."""


class Record(NamedTuple):
    scenario: dict
    project: dict  # what make_report in scoring/report.py takes, with the members as A, B, C, …
    source: str


def records_folder(source):
    if source not in SOURCES:
        raise RecordError(f'Records come from {" or ".join(SOURCES)}, not from "{source}".')
    return DATA / "records" / source


def save_record(scenario, source, members, project):
    """members says who is who in the project, like {"A": "<the id on the site>"}."""
    folder = records_folder(source)
    folder.mkdir(parents=True, exist_ok=True)
    record = {
        "scenario": scenario["id"],
        "source": source,
        "made_at": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z"),
        "fingerprint": fingerprint(scenario),
        "members": members,
        "project": project,
    }
    path = folder / f"{scenario['id']}.json"
    path.write_text(json.dumps(record, ensure_ascii=False, indent=1), encoding="utf-8")


def rename(part, names):
    """The same data with other names in it, however deep they are."""
    if isinstance(part, dict):
        return {key: rename(value, names) for key, value in part.items()}
    if isinstance(part, list):
        return [rename(value, names) for value in part]
    return names.get(part, part) if isinstance(part, str) else part


def complete(scenario, saved):
    """The saved project with letters for the members, and with the ratings and communication from rules.py."""
    project = rename(saved["project"], {person: letter for letter, person in saved["members"].items()})
    return {
        **project,
        "members": list(scenario["members"]),
        "ratings": ratings(scenario),
        **communication(scenario, project["days"]),
    }


def load_records(source):
    """All records of one source, sorted by scenario id."""
    folder = records_folder(source)
    scenarios = {scenario["id"]: scenario for scenario in load_scenarios()}
    records = []
    for path in sorted(folder.glob("*.json")):
        saved = json.loads(path.read_text(encoding="utf-8"))
        scenario = scenarios.get(saved["scenario"])
        if saved["source"] != source:
            raise RecordError(f"{path} is a record from {saved['source']}, not from {source}.")
        if scenario is None:
            raise RecordError(f"There is a {source} record of {saved['scenario']}, but its scenario file is gone.")
        if saved["fingerprint"] != fingerprint(scenario):
            again = "Play it again with experiment.practice." if source == "practice" else "Put the file back as it was."
            raise RecordError(f"{saved['scenario']} was changed after this {source} record was made. {again}")
        records.append(Record(scenario, complete(scenario, saved), source))
    return records
