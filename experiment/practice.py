"""Plays the scenarios on this laptop, without Google and without the site.

Practice shows what the real run will do: the same edits in the same turns, and a saved copy
after every turn, like the site makes them. The numbers only show that the programs work.
They are never results, and no scenario may be changed because of them.

    .venv/Scripts/python.exe -m experiment.practice                     plays all scenarios
    .venv/Scripts/python.exe -m experiment.practice 03-one-big-paste    plays one, and shows who wrote what
"""
import sys
from datetime import date, datetime, time, timedelta, timezone
from itertools import groupby

from experiment.edits import go_through
from experiment.keys import effort_key
from experiment.record import complete, records_folder, save_record
from experiment.scenario import MOST_TURNS, ScenarioError, load_scenarios
from scoring.combining import balanced
from scoring.report import make_report

# An invented week. Every turn takes two minutes, and the typing starts at four in the afternoon.
FIRST_DAY = date(2027, 1, 11)
NEW_YORK = timezone(timedelta(hours=-5))  # in winter


def clock(day, turn):
    """When the site looks at the Doc after this turn. Turn 0 is its look before anybody types."""
    first_look = datetime.combine(FIRST_DAY + timedelta(days=day - 1), time(16), NEW_YORK)
    return written(first_look + turn * timedelta(minutes=2))


def written(moment):
    """The way the site writes a moment, like 2027-01-15T21:00:00.000Z."""
    return moment.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def play(scenario):
    """What the site would know about this project after the last day."""
    dates = [(FIRST_DAY + timedelta(days=number)).isoformat() for number in range(scenario["days"])]
    numbers = {}  # every different line of text gets a number, like in projectRecord.ts
    copies = []
    events = []

    def save_copy(text, editors, day, turn):
        copies.append({
            "lines": [numbers.setdefault(line, len(numbers)) for line in text.split("\n")],
            "editors": editors,
            "day": dates[day - 1],
            "time": clock(day, turn),
            "checked_before": clock(day, turn - 1) if turn else None,
        })

    def add_event(person, kind, day, turn):
        events.append({"user": person, "day": dates[day - 1], "type": kind, "file": "doc", "time": clock(day, turn)})

    # A makes the Doc, and the site looks at it before anybody types.
    save_copy("", ["before"], 1, 0)
    add_event("A", "before_tracking", 1, 0)

    turns = groupby(go_through(scenario["days_script"]), key=lambda edit: (edit["day"], edit["turn"]))
    for (day, turn), together in turns:
        edits = list(together)
        before = edits[0]["before"].rstrip()
        after = edits[-1]["after"].rstrip()
        # Google names everyone who touched the Doc, also somebody who only made a word bold.
        people = list(dict.fromkeys(edit["who"] for edit in edits))
        if after != before:
            save_copy(after, people, day, turn)
        for person in people:
            add_event(person, "edit" if after != before else "format_edit", day, turn)

    return {
        "members": list(scenario["members"]),
        "weights": balanced,
        "days": dates,
        "started": clock(1, -5),
        # Midnight after the last day.
        "deadline": written(datetime.combine(FIRST_DAY + timedelta(days=scenario["days"]), time(0), NEW_YORK)),
        "files": [{"id": "doc", "lines": list(numbers), "copies": copies}],
        "events": events,
        "tasks": [{
            "owner": task["owner"],
            "complexity": task["size"],
            "completed_day": dates[task["done_day"] - 1] if task["done_day"] else None,
            "due_date": dates[task["due_day"] - 1],
            "agreed": True,
            # Tasks are ticked off when the typing of the day is over.
            "finished": clock(task["done_day"], MOST_TURNS + 1) if task["done_day"] else None,
        } for task in scenario["tasks"]],
        # rules.py fills these in when the record is loaded.
        "ratings": [], "checkins": [], "messages": [], "nudges": [],
        "excused": [],
    }


# Showing what came out

def table(scenario, report):
    """One line per signal, with the true effort above it."""
    members = list(scenario["members"])
    lines = [("minutes worked", effort_key(scenario)), ("measured", report["shares"]), *report["signals"].items()]
    rows = [f"{'':16}" + "".join(f"{member:>7}" for member in members)]
    for name, shares in lines:
        numbers = "".join(f"{shares[member]:6.1f}%" for member in members) if shares else "  nothing"
        rows.append(f"{name:16}{numbers}")
    return "\n".join(rows)


def show(scenario, project, with_text):
    report = make_report(project)
    low, high = report["fair_range"]
    below = [member for member, share in report["shares"].items() if share < low]
    print(f"\n{scenario['id']}: {scenario['title']}")
    print(table(scenario, report))
    print(f"Fair range {low:.1f}% to {high:.1f}%. Placed below it: {', '.join(below) or 'nobody'}.")
    for flag in report["flags"]:
        print(f"Flag for {flag['member']}: {flag['type']} {flag['evidence']}")

    if with_text:
        for line in report["files"][0]["text"]:
            print()
            for piece in line:
                edited = f", edited by {'+'.join(piece['edited'])}" if piece["edited"] else ""
                print(f"  [{'+'.join(piece['by'])}{edited}] {piece['text']}")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    wanted = sys.argv[1:]
    try:
        scenarios = load_scenarios()
    except ScenarioError as problem:
        raise SystemExit(str(problem))
    unknown = set(wanted) - {scenario["id"] for scenario in scenarios}
    if unknown:
        raise SystemExit(f"There is no scenario called {', '.join(sorted(unknown))}.")

    if not wanted:
        # Records of scenarios that are gone would only be in the way.
        for old in records_folder("practice").glob("*.json"):
            old.unlink()

    print("Practice only. These numbers show that the programs work, they are not results.")
    for scenario in scenarios:
        if wanted and scenario["id"] not in wanted:
            continue
        project = play(scenario)
        members = {member: member for member in scenario["members"]}
        save_record(scenario, "practice", members, project)
        show(scenario, complete(scenario, {"members": members, "project": project}), with_text=bool(wanted))


if __name__ == "__main__":
    main()
