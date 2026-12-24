"""The two answer keys of Experiment 1: what percent of a project is really whose.

  value key   what each person's finished work is worth, scored by 2 or 3 outside raters (the main key)
  effort key  how many minutes each person worked

Both add up to 100 in every project. How the raters work is in experiment/keys/README.md.

    .venv/Scripts/python.exe -m experiment.keys sheet      writes an empty sheet for the raters
    .venv/Scripts/python.exe -m experiment.keys collect    turns the filled sheets into value.csv
"""
import argparse
import csv
import random
from pathlib import Path

from experiment.scenario import ScenarioError, load_scenarios
from scoring.shares import to_shares

FOLDER = Path(__file__).parent / "keys"
VALUE_COLUMNS = ["scenario", "rater", "member", "score"]
SHEET_COLUMNS = ["project", "person", "score"]
CODE_COLUMNS = ["project", "person", "scenario", "member"]


class AnswerKeyError(ValueError):
    """An answer key that can't be made yet, explained in words."""


# The effort key

def effort_key(scenario):
    """Each member's percent of all the minutes worked. Tasks that were never finished count too."""
    minutes = {member: 0 for member in scenario["members"]}
    for task in scenario["tasks"]:
        minutes[task["owner"]] += task["minutes"]

    shares = to_shares(minutes, list(minutes))
    if shares is None:
        raise AnswerKeyError(f"{scenario['id']}: nobody worked a single minute, so there is nothing to divide.")
    return shares


# The value key
# rows are the lines of value.csv, all as text: {"scenario": …, "rater": …, "member": …, "score": …}
# groups are the members of every project that needs a key: {"01-even-group": ["A", "B", "C", "D"], …}

def rater_shares(rows, groups):
    """What each rater says, in percent: {project: {rater: {member: percent}}}.

    One rater gives 3 to 5 points and another 30 to 90. As percent of everything that
    rater gave to the group, their scores can be put next to each other.
    """
    check_scores(rows, groups)
    scores = {(row["rater"], row["scenario"], row["member"]): float(row["score"]) for row in rows}
    raters = sorted({row["rater"] for row in rows})

    shares = {}
    for project, members in groups.items():
        shares[project] = {}
        for rater in raters:
            given = {member: scores[rater, project, member] for member in members}
            shares[project][rater] = to_shares(given, members)
    return shares


def value_key(rows, groups):
    """The average of the raters: {project: {member: percent}}. Every rater counts the same."""
    key = {}
    for project, raters in rater_shares(rows, groups).items():
        key[project] = {member: sum(shares[member] for shares in raters.values()) / len(raters)
                        for member in groups[project]}
    return key


# Checking the raters' scores

def check_scores(rows, groups):
    # One wrong row can look like a missing score too, so wrong rows have to be fixed first.
    problems = wrong_rows(rows, groups) or missing_scores(rows, groups)
    if problems:
        raise AnswerKeyError("\n".join(["The raters' scores can't be used yet:", *problems]))


def is_score(text):
    """A number of 0 or more, with or without a decimal point: "0", "7" or "7.5"."""
    return text.replace(".", "", 1).isdecimal()


def wrong_rows(rows, groups):
    """What is wrong with single rows, as sentences."""
    problems = []
    seen = set()
    for row in rows:
        rater, project, member, score = row["rater"], row["scenario"], row["member"], row["score"]
        where = f"{rater}, {project}, {member}"
        if project not in groups:
            problems.append(f"{where}: there is no project called {project}.")
        elif member not in groups[project]:
            problems.append(f"{where}: {member} is not in this group, only {', '.join(groups[project])}.")
        elif (rater, project, member) in seen:
            problems.append(f"{where}: this score is there twice.")
        elif score != "" and not is_score(score):
            problems.append(f'{where}: "{score}" is not a score. It has to be a number, 0 or more.')
        seen.add((rater, project, member))
    return problems


def missing_scores(rows, groups):
    """What still has to be scored, as sentences."""
    scores = {(row["rater"], row["scenario"], row["member"]): row["score"] for row in rows}
    raters = sorted({row["rater"] for row in rows})
    problems = []

    for rater in raters:
        skipped = []
        for project, members in groups.items():
            missing = [member for member in members if scores.get((rater, project, member), "") == ""]
            if len(missing) == len(members):
                skipped.append(project)
            elif missing:
                problems.append(f"{rater} has no score for {', '.join(missing)} in {project}.")
            elif all(float(scores[rater, project, member]) == 0 for member in members):
                problems.append(f"{rater} gave everyone in {project} a 0, so there is nothing to divide.")
        if skipped:
            problems.append(f"{rater} skipped {', '.join(skipped)}.")

    if len(raters) == 0:
        problems.append("There are no scores yet.")
    if len(raters) == 1:
        problems.append(f"Only {raters[0]} has scored. With one rater the key would be one person's opinion.")
    return problems


# Reading and writing the files

def load_groups():
    """The members of every scripted project."""
    return {scenario["id"]: list(scenario["members"]) for scenario in load_scenarios()}


def load_scores():
    """The rows of value.csv, or an empty list as long as the raters aren't done."""
    path = FOLDER / "value.csv"
    return read_table(path, VALUE_COLUMNS) if path.exists() else []


def read_table(path, columns):
    """The lines of a CSV file as dictionaries with these columns. Empty lines are left out."""
    # Excel puts an invisible sign at the start of a file, and utf-8-sig takes it off.
    with open(path, encoding="utf-8-sig", newline="") as file:
        lines = csv.DictReader(file)
        if not set(columns) <= set(lines.fieldnames or []):
            raise AnswerKeyError(f"{path.name} has to start with the line {','.join(columns)}")
        rows = [{name: (line[name] or "").strip() for name in columns} for line in lines]
    return [row for row in rows if any(row.values())]


def write_table(path, columns, rows):
    with open(path, "w", encoding="utf-8", newline="") as file:
        table = csv.DictWriter(file, columns)
        table.writeheader()
        table.writerows(rows)


# The sheet for the raters
# A name like "03-one-big-paste" gives the plan away, and so would A always being the one who
# does the most. So the raters see "project 7, person 2", and only codes.csv knows who that is.

def make_codes(groups):
    """Give every project, and every person in it, a number in a random order."""
    codes = []
    projects = list(groups)
    random.shuffle(projects)
    for i, project in enumerate(projects, start=1):
        members = list(groups[project])
        random.shuffle(members)
        for j, member in enumerate(members, start=1):
            codes.append({"project": f"project {i}", "person": f"person {j}", "scenario": project, "member": member})
    return codes


def write_sheet(groups, folder):
    if (folder / "codes.csv").exists():
        raise AnswerKeyError("There is a codes.csv already, and the sheets the raters have belong to it.\n"
                             "Delete it yourself if no sheet has been sent yet.")
    codes = make_codes(groups)
    write_table(folder / "codes.csv", CODE_COLUMNS, codes)
    write_table(folder / "sheet.csv", SHEET_COLUMNS,
                [{"project": code["project"], "person": code["person"], "score": ""} for code in codes])


def collect_sheets(folder):
    """The filled sheets R1.csv, R2.csv, … as rows for value.csv, with the real names back in place."""
    if not (folder / "codes.csv").exists():
        raise AnswerKeyError("There is no codes.csv, which says who person 1 in project 1 is. Make the sheet first.")
    codes = read_table(folder / "codes.csv", CODE_COLUMNS)
    people = {}
    names = {}
    for code in codes:
        people.setdefault(code["project"], []).append(code["person"])
        names[code["project"], code["person"]] = (code["scenario"], code["member"])

    rows = []
    for sheet in sorted(folder.glob("R[1-9].csv")):
        for line in read_table(sheet, SHEET_COLUMNS):
            rows.append({"scenario": line["project"], "rater": sheet.stem, "member": line["person"],
                         "score": line["score"]})
    # Checked before the names go back, so a message says "project 7", like the rater's own sheet.
    check_scores(rows, people)

    for row in rows:
        row["scenario"], row["member"] = names[row["scenario"], row["member"]]
    return sorted(rows, key=lambda row: (row["scenario"], row["rater"], row["member"]))


def main():
    parser = argparse.ArgumentParser(description="The raters' sheets for the value key")
    parser.add_argument("command", choices=["sheet", "collect"])
    command = parser.parse_args().command

    try:
        if command == "sheet":
            write_sheet(load_groups(), FOLDER)
            print("Wrote sheet.csv for the raters, and codes.csv, which they must not see.")
        if command == "collect":
            rows = collect_sheets(FOLDER)
            write_table(FOLDER / "value.csv", VALUE_COLUMNS, rows)
            print(f"value.csv has the scores of {', '.join(sorted({row['rater'] for row in rows}))}.")
    except (AnswerKeyError, ScenarioError) as problem:
        raise SystemExit(str(problem))


if __name__ == "__main__":
    main()
