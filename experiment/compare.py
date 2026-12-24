"""The tables of Experiment 1: how far off every method is, against both answer keys.

    .venv/Scripts/python.exe -m experiment.compare practice    practice runs, which are never results
    .venv/Scripts/python.exe -m experiment.compare site        the real runs, exported from the site

Prints a summary and writes two files. The real runs and the practice runs each have a folder of
their own, so a practice run can never replace real results:

    experiment/.data/results/site/projects.csv        experiment/.data/results/practice/projects.csv
    experiment/.data/results/site/members.csv         experiment/.data/results/practice/members.csv

projects.csv has one line for every project, key and method. It looks like this (an invented number):

    source,scenario,half,key,method,error
    practice,01-even-group,first,value,content only,4.166666666666667

The error is empty when that method had nothing to go on in that project. members.csv has the
same for every single member: the true share, the measured share and how far off it is.
"""
import argparse
from pathlib import Path

from experiment.errors import caught, check_members, project_error, turned_around, wrongly_flagged
from experiment.keys import AnswerKeyError, effort_key, load_groups, load_scores, value_key, write_table
from experiment.record import RecordError, load_records
from experiment.scenario import ScenarioError
from scoring.combining import balanced, combine
from scoring.report import make_report

RESULTS = Path(__file__).parent / ".data" / "results"
MEMBER_COLUMNS = ["source", "scenario", "half", "key", "method", "member",
                  "true", "measured", "error", "truly_below", "placed_below"]
PROJECT_COLUMNS = ["source", "scenario", "half", "key", "method", "error"]

# A method is a set of weights for the five signals, and nothing more.
METHODS = {
    "content only": {"content": 100},
    "tasks only": {"tasks": 100},
    "peer only": {"peer": 100},  # what teachers use today
    "activity only": {"activity": 100},
    "communication only": {"communication": 100},
    "all five": balanced,
    "all but ratings": {**balanced, "peer": 0},
}
# Not a method, but a yardstick for the others: nothing is measured and everyone gets the same share.
YARDSTICK = "same for everyone"

TITLES = {
    "practice": "EXPERIMENT 1: PRACTICE NUMBERS\n"
                "They only show that the programs work. They are never results, and nothing may be tuned with them.",
    "site": "EXPERIMENT 1: REAL NUMBERS\n"
            "From the runs with the test accounts, as the site recorded them.",
}


# Measuring

def load_projects(source):
    """Every recorded project: its true shares by both keys, its five signals, and what each method makes of them.

    The scoring runs only once per project. It works out the five signals, and a method
    is just another way to mix those.
    """
    scores = load_scores()
    value = value_key(scores, load_groups()) if scores else None

    projects = []
    for record in load_records(source):
        scenario = record.scenario
        members = record.project["members"]
        if record.source != source:
            raise RecordError(f"{scenario['id']} is from {record.source}. "
                              "Practice and real numbers never go into one table.")

        # As long as there are no raters' scores, there is only the effort key.
        true = {}
        if value is not None:
            true["value"] = value[scenario["id"]]
        true["effort"] = effort_key(scenario)

        signals = make_report(record.project)["signals"]
        # None for a method that has nothing to go on in this project
        measured = {method: combine(signals, members, weights) for method, weights in METHODS.items()}
        measured[YARDSTICK] = {member: 100 / len(members) for member in members}

        projects.append({"scenario": scenario["id"], "half": scenario["half"], "members": members,
                         "true": true, "signals": signals, "measured": measured})
    return projects


# The two files

def make_rows(source, projects):
    """The lines of members.csv and of projects.csv."""
    member_rows = []
    project_rows = []

    for project in projects:
        for key, true in project["true"].items():
            for method in METHODS:
                about = {"source": source, "scenario": project["scenario"], "half": project["half"],
                         "key": key, "method": method}
                measured = project["measured"][method]

                if measured is None:
                    # These cells stay empty, because a missing number is not a zero.
                    project_rows.append(about)
                    member_rows += [{**about, "member": member, "true": true[member]} for member in true]
                    continue

                project_rows.append({**about, "error": project_error(true, measured)})
                for person in check_members(true, measured):
                    member_rows.append({
                        **about,
                        "member": person["member"],
                        "true": person["true"],
                        "measured": person["measured"],
                        "error": person["error"],
                        "truly_below": "yes" if person["truly"] == "below" else "no",
                        "placed_below": "yes" if person["placed"] == "below" else "no",
                    })
    return member_rows, project_rows


# The summary
# Numbers are only rounded here, after all the calculating is done.

def error_text(projects, key, method):
    """The average error, like "6.2".

    Every project counts once, whatever the size of its group. SPEC.md says "per member", which could
    also mean that every member counts once, so that a group of 5 counts more than a group of 3. But
    the paired t-test compares one number per project, and this way both talk about the same average.
    """
    errors = [project_error(project["true"][key], project["measured"][method]) for project in projects]
    return f"{sum(errors) / len(errors):.1f}" if errors else "-"


def all_members(projects, key, method):
    """The members of all these projects in one list, each checked against the key."""
    people = []
    for project in projects:
        people += check_members(project["true"][key], project["measured"][method])
    return people


def count_text(count):
    """The two counts from errors.py in words: (9, 10) becomes "9 of 10 (90%)"."""
    below, total = count
    if total == 0:
        return "0 of 0"
    percent = f"{below / total * 100:.1f}".removesuffix(".0")
    return f"{below} of {total} ({percent}%)"


def table_row(name, cells, width):
    """One line of a table, with every cell pushed to the right of its column."""
    return f"{name:<20}" + "".join(f"{cell:>{width}}" for cell in cells)


def error_table(halves, keys, methods):
    width = 18 // len(keys)
    lines = [table_row("", halves, 18), table_row("", [key for half in halves for key in keys], width)]
    for method in [*methods, YARDSTICK]:
        cells = [error_text(halves[half], key, method) for half in halves for key in keys]
        lines.append(table_row(method, cells, width))
    return lines


def count_table(halves, key, methods, count):
    """count is one of the counting functions in errors.py: caught or wrongly_flagged."""
    lines = [table_row(f"{key} key", halves, 18)]
    for method in methods:
        cells = []
        for half in halves:
            people = all_members(halves[half], key, method)
            cells.append(count_text(count(people)) if people else "-")
        lines.append(table_row(method, cells, 18))
    return lines


def turned_around_lines(projects, keys, methods):
    """Only says something when it happened."""
    lines = []
    for key in keys:
        for method in methods:
            below, total = turned_around(all_members(projects, key, method))
            if below > 0:
                lines.append(f"  {key} key, {method}: {count_text((below, total))}")
    if lines:
        lines = ["In neither count: truly ABOVE the fair range, but placed below it", *lines]
    return lines


def coverage(projects, shared, keys):
    """Which methods had nothing to go on in which projects, and what that means for the tables."""
    lines = []
    for method in METHODS:
        without = [project["scenario"] for project in projects if project["measured"][method] is None]
        if without:
            lines.append(f"  {method}: {len(projects) - len(without)} of {len(projects)}, not {', '.join(without)}")
    if not lines:
        return ["Every method could measure every project."]

    lines = ["Not every method could measure every project:", *lines,
             "Methods can only be compared fairly on the same projects, so the tables use the",
             f"{len(shared)} that all of them could measure. On all {len(projects)} projects together, all five has:"]
    for key in keys:
        people = all_members(projects, key, "all five")
        lines.append(f"  {key} key: error {error_text(projects, key, 'all five')}, "
                     f"caught {count_text(caught(people))}, wrongly flagged {count_text(wrongly_flagged(people))}")
    return lines


def first_lines(source, projects, raters, not_run):
    """What kind of numbers these are, and what they are based on."""
    first = len([project for project in projects if project["half"] == "first"])
    lines = [TITLES[source], "",
             f"{len(projects)} projects, {first} in the first half and {len(projects) - first} in the second."]
    if not_run:
        lines.append(f"Not run yet, so not in here: {', '.join(not_run)}.")
    if raters:
        lines.append(f"Value key: the average of {', '.join(raters)}.")
    else:
        lines.append("There is no value key yet, because experiment/keys/value.csv has no scores.")
    return lines


def summary(source, projects, raters, not_run):
    """Everything on one page. raters and not_run are lists of names."""
    keys = list(projects[0]["true"])
    # A method that couldn't measure a single project is not in the tables at all.
    methods = [method for method in METHODS if any(project["measured"][method] is not None for project in projects)]
    shared = [project for project in projects if all(project["measured"][method] is not None for method in methods)]
    halves = {
        "first half": [project for project in shared if project["half"] == "first"],
        "second half": [project for project in shared if project["half"] == "second"],
        "all projects": shared,
    }

    lines = first_lines(source, projects, raters, not_run) + coverage(projects, shared, keys)

    lines += ["", "AVERAGE ERROR: how many percentage points a member's share is off"]
    if len(keys) == 2:
        lines.append("Which signals follow value, and which follow effort? Compare the numbers next to each other.")
    lines += error_table(halves, keys, methods)
    lines.append(f'"{YARDSTICK}" is no method. It shows how far off you are without measuring anything.')
    if "peer only" in methods:
        lines.append("Ratings are made up from the minutes (rules.py), so peer only is near the effort key by design.")

    lines += ["", "CAUGHT: truly below the fair range, and placed below it"]
    for key in keys:
        lines += [*count_table(halves, key, methods, caught), ""]
    lines += ["WRONGLY FLAGGED: truly inside the fair range, but placed below it"]
    for key in keys:
        lines += [*count_table(halves, key, methods, wrongly_flagged), ""]
    lines += turned_around_lines(shared, keys, methods)
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="How far off every method is, against both answer keys")
    parser.add_argument("source", choices=list(TITLES))
    source = parser.parse_args().source

    try:
        projects = load_projects(source)
    except (AnswerKeyError, RecordError, ScenarioError) as problem:
        raise SystemExit(str(problem))
    if not projects:
        raise SystemExit(f"There are no {source} records yet. experiment/README.md says how to make them.")

    folder = RESULTS / source
    folder.mkdir(parents=True, exist_ok=True)
    member_rows, project_rows = make_rows(source, projects)
    write_table(folder / "members.csv", MEMBER_COLUMNS, member_rows)
    write_table(folder / "projects.csv", PROJECT_COLUMNS, project_rows)

    raters = sorted({row["rater"] for row in load_scores()})
    done = [project["scenario"] for project in projects]
    print(summary(source, projects, raters, not_run=[name for name in load_groups() if name not in done]))
    print(f"Every number is in {folder}")


if __name__ == "__main__":
    main()
