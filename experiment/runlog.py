"""The log of the real run: one line for everything that happened. It is also the runner's only memory.

After a crash the runner reads the log and goes on from there. Each line says when, what, and mostly
which scenario:

  confirmed  Ayaan said that the forms are signed and the plan is locked
  doc        a Doc was made for a scenario, and the fingerprint of the scenario
  shared     one more person may edit the Doc
  project    the site has the project
  day        the typing of a day begins, on this date
  turn       a turn begins in these scenarios
  edit       an edit is in the Doc
  look       the site has looked at the Docs
  saved      the site has the text of a scenario after this turn
  over       a day of a scenario is over, and its finished tasks are ticked off
  finished   the record was saved, with every difference from the script
  dropped    the project was given up. Its older lines don't count any more.
"""
import json

from experiment import outside
from experiment.record import DATA

LOG = DATA / "run" / "log.jsonl"


class LogError(ValueError):
    """A log that can't be read."""


def write(what, **details):
    LOG.parent.mkdir(parents=True, exist_ok=True)
    line = json.dumps({"time": outside.now().isoformat(), "what": what, **details}, ensure_ascii=False)
    with open(LOG, "a", encoding="utf-8") as file:
        file.write(line + "\n")


def read_log():
    lines = LOG.read_text(encoding="utf-8").splitlines() if LOG.exists() else []
    try:
        return [json.loads(line) for line in lines]
    except json.JSONDecodeError:
        raise LogError(f"A line in {LOG} is broken, probably the last one. Delete that line and start again: "
                       "nothing gets typed twice.")


def lines(*kinds, **details):
    """The lines of these kinds with these details, like lines("edit", scenario="07-…", day=2)."""
    return [line for line in read_log() if line["what"] in kinds and has(line, details)]


def has(line, details):
    return all(line.get(name) == value for name, value in details.items())


def story(scenario, *kinds, **details):
    """The same for one scenario, without what happened before its project was given up."""
    found = lines(*kinds, "dropped", scenario=scenario["id"])
    kept = []
    for line in found:
        kept = [] if line["what"] == "dropped" else [*kept, line]
    return [line for line in kept if has(line, details)]


# Where a project is

def is_set_up(scenario):
    return story(scenario, "project") != []


def doc_of(scenario):
    return story(scenario, "doc")[-1]["doc"]


def days_played(scenario):
    return len(story(scenario, "over"))


def is_played(scenario):
    return days_played(scenario) == scenario["days"]


def is_saved(scenario, day, turn):
    return story(scenario, "saved", day=day, turn=turn) != []


def real_dates(scenario):
    """The real date of every day that was played: {1: "2027-01-11", …}."""
    return {line["day"]: line["date"] for line in story(scenario, "day")}


def open_turn():
    """The scenarios of the last turn whose new text the site hasn't saved yet."""
    waiting = []
    for line in lines("turn", "saved", "dropped"):
        if line["what"] == "turn":
            waiting = line["scenarios"]
        else:
            waiting = [name for name in waiting if name != line["scenario"]]
    return waiting
