"""Loads the scenario files and explains what is wrong with them.

A scenario is one made-up project: who is in the group, who does which task, and every edit,
day by day and turn by turn. README.md shows how to write one.

    .venv/Scripts/python.exe -m experiment.scenario      checks every file in experiment/scenarios
"""
import difflib
import hashlib
import json
import re
from pathlib import Path

from experiment.edits import KINDS, LOOKS, EditError, go_through, kind_of, words_typed
from experiment.rules import communication_problem, rating_problem
from scoring.autosplit import points

SCENARIOS = Path(__file__).parent / "scenarios"
TEXTS = Path(__file__).parent / "texts"

LETTERS = "ABCDE"
MOST_WORDS = 80  # one person in one turn: two minutes at 40 words a minute
MOST_DAYS = 6  # the test accounts have to sign in again after 7 days
MOST_TURNS = 10  # more would make a day of the real run too long

# What a scenario and a task consist of, and the kind of each value.
SCENARIO_FIELDS = {
    "id": [str], "title": [str], "about": [str], "half": [str], "days": [int], "members": [dict],
    "tasks": [list], "ratings": [dict], "communication": [dict], "days_script": [dict],
}
TASK_FIELDS = {
    "id": [str], "title": [str], "owner": [str], "size": [str], "writing": [bool], "minutes": [int],
    "due_day": [int], "done_day": [int, type(None)], "made": [str],
}
IN_WORDS = {str: 'text in "quotes"', int: "a whole number", bool: "true or false", dict: "a part in { }",
            list: "a list in [ ]", type(None): "null"}


class ScenarioError(ValueError):
    """What is wrong with the scenario files, one line for each mistake."""


# Every check gives pairs of a line number and a sentence about the mistake.

def line_of(source, pattern, nth=0):
    """The line where the pattern is found for the nth time (0 is the first), or None."""
    places = [match.start() for match in re.finditer(pattern, source)]
    return source.count("\n", 0, places[nth]) + 1 if nth < len(places) else None


def field_line(source, name, nth=0):
    return line_of(source, rf'"{re.escape(name)}"\s*:', nth)


def field_problems(part, fields, optional=()):
    """Names that are missing or unknown, and values of the wrong kind. Gives pairs of a name and a sentence."""
    for name in part:
        if name not in fields:
            similar = difflib.get_close_matches(name, fields, n=1)
            hint = f' Did you mean "{similar[0]}"?' if similar else ""
            yield name, f'"{name}" is not a word this file can use here.{hint}'
    for name, kinds in fields.items():
        if name not in part:
            if name not in optional:
                yield name, f'"{name}" is missing.'
        elif type(part[name]) not in kinds:
            yield name, f'"{name}" has to be {" or ".join(IN_WORDS[kind] for kind in kinds)}.'


def shape_problems(scenario, source):
    for name, problem in field_problems(scenario, SCENARIO_FIELDS):
        yield field_line(source, name), problem

    tasks = scenario.get("tasks")
    for number, task in enumerate(tasks if type(tasks) is list else [], start=1):
        if type(task) is not dict:
            yield field_line(source, "tasks"), f"Task number {number} has to be a part in {{ }}."
            continue
        for _, problem in field_problems(task, TASK_FIELDS, optional=["made"]):
            yield task_line(source, task), f"Task {task.get('id', f'number {number}')}: {problem}"


def task_line(source, task):
    return line_of(source, rf'"id"\s*:\s*"{re.escape(str(task.get("id")))}"')


def basic_problems(scenario, source, name):
    if scenario["id"] != name:
        yield field_line(source, "id"), f'The id has to be the same as the file name, "{name}".'
    if scenario["half"] not in ("first", "second"):
        yield field_line(source, "half"), '"half" has to be "first" or "second".'
    if not 1 <= scenario["days"] <= MOST_DAYS:
        yield field_line(source, "days"), f'"days" has to be 1 to {MOST_DAYS}, because the test accounts have to sign in again after 7 days.'

    members = list(scenario["members"])
    if not 3 <= len(members) <= 5 or members != list(LETTERS[:len(members)]):
        yield field_line(source, "members"), "A group has 3 to 5 members, called A, B, C and so on, in that order."


def task_problems(scenario, source):
    if not scenario["tasks"]:
        yield field_line(source, "tasks"), "A project needs at least one task."

    seen = set()
    for task in scenario["tasks"]:
        problems = []
        if task["id"] in seen:
            problems.append("there are two tasks with this id.")
        if task["owner"] not in scenario["members"]:
            problems.append(f'the owner "{task["owner"]}" is not in the group.')
        if task["size"] not in points:
            problems.append(f'the size has to be {", ".join(points)}, not "{task["size"]}".')
        if task["minutes"] < 0:
            problems.append("the minutes can't be less than 0.")
        for name in ("due_day", "done_day"):
            if task[name] is not None and not 1 <= task[name] <= scenario["days"]:
                problems.append(f'"{name}" has to be a day of the project, 1 to {scenario["days"]}.')
        # The raters have to know what there is to look at.
        if not task["writing"] and task["done_day"] is not None and not task.get("made"):
            problems.append('work that is not writing needs "made": one sentence about what was finished.')
        seen.add(task["id"])
        for problem in problems:
            yield task_line(source, task), f"Task {task['id']}: {problem}"


def rule_problems(scenario, source):
    for name in ("ratings", "communication"):
        if set(scenario[name]) != set(scenario["members"]):
            yield field_line(source, name), f'"{name}" needs one rule for each member: {", ".join(scenario["members"])}.'
            continue
        for member, rule in scenario[name].items():
            if type(rule) is not str:
                problem = f"The rule of {member} has to be {IN_WORDS[str]}."
            elif name == "ratings":
                problem = rating_problem(rule, member, scenario["members"])
            else:
                problem = communication_problem(rule)
            if problem:
                yield field_line(source, name), problem


# The edits

def turn_problems(scenario, source):
    """Days and turns that are not lists of edits."""
    days = list(scenario["days_script"])
    for day, turns in scenario["days_script"].items():
        line = field_line(source, day)
        if day not in [str(number) for number in range(1, scenario["days"] + 1)]:
            yield line, f'"{day}" is not a day of this project. The days are "1" to "{scenario["days"]}".'
        elif type(turns) is not list or not all(type(turn) is list and turn for turn in turns):
            yield line, f"Day {day}: put every turn in its own [ ], also when only one person types in it."
        elif len(turns) > MOST_TURNS:
            yield line, f"Day {day} has {len(turns)} turns. More than {MOST_TURNS} would take too long in the real run."
    if days != sorted(days):
        yield field_line(source, "days_script"), "Put the days in order."


def edit_problem(edit, members):
    """What is wrong with the way one edit is written, or None if it is fine."""
    if type(edit) is not dict:
        return 'An edit looks like this: { "who": "A", "write": "Some text." }'
    if edit.get("who") not in members:
        return f'Every edit needs "who": one of {", ".join(members)}.'

    kinds = [word for word in edit if word in KINDS]
    if len(kinds) != 1:
        return f"An edit needs exactly one of these words: {', '.join(KINDS)}."
    kind = kinds[0]
    for word in edit:
        if word not in ("who", kind, *KINDS[kind]):
            return f'"{word}" can\'t be used together with "{kind}".'

    places = [word for word in KINDS[kind] if word in edit]
    if kind in ("add", "change", "rewrite", "move") and len(places) == 0:
        return f'"{kind}" also needs {" or ".join(KINDS[kind])}.'
    if len(places) > 1:
        return 'Take "after" or "before", not both.'

    for word, value in edit.items():
        # Several paragraphs at once are a list. An empty "to" takes the words out.
        texts = value if type(value) is list and word in ("write", "paste") else [value]
        empty_is_fine = kind == "change" and word == "to"
        if not texts or not all(type(text) is str and (text.strip() or empty_is_fine) for text in texts):
            return f'"{word}" has to be {IN_WORDS[str]}, and not empty.'
        if any("\n" in text for text in texts):
            return f'"{word}" has a line break in it. Write several paragraphs as a list: ["First.", "Second."]'
    return None


def read_texts(topic):
    """The paragraphs of a file in experiment/texts. Each has its name on the line above it, like [intro]."""
    texts = {}
    name = None
    for line in (TEXTS / f"{topic}.txt").read_text(encoding="utf-8").splitlines():
        if re.fullmatch(r"\[[\w-]+\]", line.strip()):
            name = line.strip()[1:-1]
            if name in texts:
                raise EditError(f"{topic}.txt has two texts called [{name}].")
            texts[name] = ""
        elif name:
            # Where a line ends in the file doesn't matter.
            texts[name] = f"{texts[name]} {line.strip()}".strip()
    return texts


def get_text(value):
    """The text itself, or the paragraph from experiment/texts if this is a name like @bees/intro."""
    if not value.startswith("@"):
        return value
    topic, _, name = value[1:].partition("/")
    if not (TEXTS / f"{topic}.txt").exists():
        raise EditError(f'"{value}": there is no file {topic}.txt in experiment/texts.')
    texts = read_texts(topic)
    if not texts.get(name):
        raise EditError(f'"{value}": {topic}.txt has no text called [{name}], only {", ".join(texts)}.')
    return texts[name]


def fill_in(edit):
    """The same edit with the texts from experiment/texts in it."""
    kind = kind_of(edit)
    # Only new text can come from there. Everything else quotes words that are in the Doc already.
    new = {"write": "write", "paste": "paste", "add": "add", "change": "to", "rewrite": "as"}.get(kind)
    if new is None:
        return edit
    values = edit[new] if type(edit[new]) is list else [edit[new]]
    return {**edit, new: "\n".join(get_text(value) for value in values)}


def edit_problems(scenario, source):
    """Goes through all the edits. Stops at the first mistake, because the later ones build on it."""
    number = 0
    for day, turns in scenario["days_script"].items():
        for turn in turns:
            for place, edit in enumerate(turn):
                problem = edit_problem(edit, scenario["members"])
                if problem:
                    yield field_line(source, "who", number), f"Day {day}: {problem}"
                    return
                try:
                    turn[place] = fill_in(edit)
                except EditError as mistake:
                    yield field_line(source, "who", number), str(mistake)
                    return
                number += 1

    number = 0
    typed = {}
    try:
        for step in go_through(scenario["days_script"]):
            line = field_line(source, "who", number)
            turn = (step["day"], step["turn"], step["who"])
            typed[turn] = typed.get(turn, 0) + words_typed(step["edit"])
            if typed[turn] > MOST_WORDS:
                yield line, (f"{step['who']} types {typed[turn]} words in this turn, and nobody types more than {MOST_WORDS} "
                             'in two minutes. Put the rest in the next turn ("add" goes on with a paragraph).')
                return
            if step["before"] == step["after"] and kind_of(step["edit"]) not in LOOKS:
                yield line, "This edit changes nothing."
                return
            number += 1
    except EditError as mistake:
        yield field_line(source, "who", number), str(mistake)


# Loading

def find_problems(scenario, source, name):
    """Everything that is wrong. Later checks only make sense when the earlier ones are fine."""
    if type(scenario) is not dict:
        return [(1, "The whole file has to be one part in { }.")]
    problems = list(shape_problems(scenario, source))
    if not problems:
        problems = [*basic_problems(scenario, source, name), *task_problems(scenario, source),
                    *rule_problems(scenario, source), *turn_problems(scenario, source)]
    if not problems:
        problems = list(edit_problems(scenario, source))
    return problems


def load_scenario(path):
    """One scenario as a dictionary, with the texts filled in. Raises ScenarioError if something is wrong."""
    source = path.read_text(encoding="utf-8")
    twice = []

    def note_doubles(pairs):
        # Python would silently keep only the last of two parts with the same name.
        names = [name for name, _ in pairs]
        twice.extend(name for name in dict.fromkeys(names) if names.count(name) > 1)
        return dict(pairs)

    try:
        scenario = json.loads(source, object_pairs_hook=note_doubles)
    except json.JSONDecodeError as mistake:
        problems = [(mistake.lineno, f"The file can't be read from here on ({mistake.msg}). Look for a missing or extra "
                                     "comma, quote or bracket, on this line or the one before.")]
    else:
        problems = [(field_line(source, name, 1), f'"{name}" is there twice. Only one of them would count.') for name in twice]
        problems = problems or find_problems(scenario, source, path.stem)

    if problems:
        lines = [f"{path.name}, line {line}: {problem}" if line else f"{path.name}: {problem}" for line, problem in problems]
        raise ScenarioError("\n".join(lines))
    return scenario


def load_scenarios(folder=None):
    """All scenarios, sorted by id."""
    scenarios = []
    problems = []
    for path in sorted((folder or SCENARIOS).glob("*.json")):
        try:
            scenarios.append(load_scenario(path))
        except ScenarioError as problem:
            problems.append(str(problem))
    if problems:
        raise ScenarioError("\n".join(problems))
    return scenarios


def fingerprint(scenario):
    """A short code that changes when anything in the scenario or its texts changes."""
    return hashlib.sha256(json.dumps(scenario, sort_keys=True).encode()).hexdigest()[:16]


def main():
    try:
        scenarios = load_scenarios()
    except ScenarioError as problem:
        raise SystemExit(str(problem))
    halves = [scenario["half"] for scenario in scenarios]
    print(f"{len(scenarios)} scenarios are fine: {halves.count('first')} in the first half, {halves.count('second')} in the second.")


if __name__ == "__main__":
    main()
