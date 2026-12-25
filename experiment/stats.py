"""The statistics of Experiment 1: is a difference real, or could it be luck?

    .venv/Scripts/python.exe -m experiment.stats practice    practice numbers, which are never results
    .venv/Scripts/python.exe -m experiment.stats site        the real runs

It answers three questions:

  t-test      is GroupSplit really closer to the answer key than another method?
  raters      do the outside raters agree with each other?
  weights     which weights are best on half of the projects, and how good are they on the other half?

Run experiment.compare first. The t-test reads the file it writes.
"""
import argparse
from itertools import permutations

import pandas as pd
from scipy.stats import ttest_rel

from experiment.compare import RESULTS, TITLES, load_projects
from experiment.errors import errors_per_project
from experiment.keys import AnswerKeyError, load_groups, load_scores, rater_shares
from experiment.record import RecordError
from experiment.scenario import ScenarioError
from scoring.combining import balanced

# The two comparisons SPEC.md section 13 asks for. Testing more until one of them
# looks good would be cheating, so there are only these.
OTHERS = {"peer only": "what teachers use today", "content only": "one signal instead of five"}

# Less than a 1 in 20 chance is the usual limit for "probably not luck".
LIMIT = 0.05


# The t-test

def load_errors(source, key):
    """One line per project and one column per method."""
    table = pd.read_csv(RESULTS / source / "projects.csv")
    table = table[table["key"] == key]
    return table.pivot(index="scenario", columns="method", values="error")


def compare_methods(errors, ours, other):
    """Both average errors, and how likely luck alone gives a difference this big."""
    both = errors[[ours, other]].dropna()
    result = ttest_rel(both[ours], both[other])
    return both[ours].mean(), both[other].mean(), result.pvalue


def verdict(ours, other, chance):
    if pd.isna(chance):
        return "too few projects to say"
    if chance >= LIMIT:
        return "could be luck"
    return "all five is closer" if ours < other else "all five is further off"


# The raters

def rater_table(shares):
    """One line per person and one column per rater. shares comes from rater_shares in keys.py."""
    rows = []
    for project, raters in shares.items():
        for member in next(iter(raters.values())):
            # A fair share is 33% in a group of 3 and 20% in a group of 5. Without taking it
            # off, that difference alone would look like raters who agree.
            rows.append({rater: given[member] - 100 / len(given) for rater, given in raters.items()})
    return pd.DataFrame(rows)


def agreement(table):
    """How much the raters agree: 1 is perfectly, and around 0 is no more than by accident.

    This is the intraclass correlation ICC(2,1) of Shrout and Fleiss (1979). It compares how much
    the people differ from each other with how much the raters differ about the same person.
    """
    people, raters = table.shape
    middle = table.to_numpy().mean()
    person_means = table.mean(axis=1)
    rater_means = table.mean(axis=0)

    between_people = raters * ((person_means - middle) ** 2).sum() / (people - 1)
    between_raters = people * ((rater_means - middle) ** 2).sum() / (raters - 1)
    # What is left when a person's and a rater's own average are taken off
    rest = table.sub(person_means, axis=0).sub(rater_means, axis=1) + middle
    disagreement = (rest ** 2).to_numpy().sum() / ((people - 1) * (raters - 1))

    return (between_people - disagreement) / (
        between_people + (raters - 1) * disagreement + raters * (between_raters - disagreement) / people)


# The weights

# The four presets of SPEC.md section 6
PRESETS = [
    balanced,
    {"content": 50, "tasks": 25, "peer": 15, "activity": 5, "communication": 5},   # Final product
    {"content": 20, "tasks": 30, "peer": 20, "activity": 15, "communication": 15},  # Effort and teamwork
    {"content": 20, "tasks": 20, "peer": 45, "activity": 10, "communication": 5},  # Peer-trusted
]


def weight_sets():
    """Every preset, and every preset with 5 or 10 points moved from one signal to another."""
    sets = list(PRESETS)
    for preset in PRESETS:
        for giver, taker in permutations(preset, 2):
            for points in (5, 10):
                if preset[giver] >= points:
                    moved = {**preset, giver: preset[giver] - points, taker: preset[taker] + points}
                    if moved not in sets:
                        sets.append(moved)
    return sets


def average_error(projects, weights, key):
    errors = errors_per_project(projects, weights, key)
    return sum(errors.values()) / len(errors)


def best_weights(projects, key):
    """The weights with the lowest average error. When two are equally good, the presets win."""
    return min(weight_sets(), key=lambda weights: average_error(projects, weights, key))


# The summary

def test_lines(source, key):
    errors = load_errors(source, key)
    lines = [f"{key + ' key':<20}{'all five':>10}{'other':>10}{'chance':>10}"]
    for other in OTHERS:
        ours, theirs, chance = compare_methods(errors, "all five", other)
        chance_text = "-" if pd.isna(chance) else "<0.001" if chance < 0.001 else f"{chance:.3f}"
        lines.append(f"{other:<20}{ours:>10.1f}{theirs:>10.1f}{chance_text:>10}   {verdict(ours, theirs, chance)}")
    return lines


def rater_lines(scores, groups):
    if not scores:
        return ["The raters haven't scored anything yet."]
    table = rater_table(rater_shares(scores, groups))
    return [f"{len(table.columns)} raters scored {len(table)} people. Agreement: {agreement(table):.2f}",
            "Below 0.5 is poor, up to 0.75 moderate, up to 0.9 good, and above that excellent (Koo and Li, 2016)."]


def weight_lines(projects, key):
    first = [project for project in projects if project["half"] == "first"]
    second = [project for project in projects if project["half"] == "second"]
    if not first or not second:
        return ["This needs projects from both halves."]

    best = best_weights(first, key)
    lines = [f"Tried {len(weight_sets())} sets of weights on the {len(first)} projects of the first half ({key} key).",
             "Best: " + ", ".join(f"{name} {points}" for name, points in best.items()),
             f"{'':<20}{'first half':>14}{'second half':>14}"]
    for name, weights in {"best weights": best, "Balanced": balanced}.items():
        lines.append(f"{name:<20}{average_error(first, weights, key):>14.1f}{average_error(second, weights, key):>14.1f}")
    return [*lines, "The second half is the honest number for the best weights, because they never saw those projects.",
            "Made-up ratings follow the minutes, so weights that lean on peer look better here than in a real class."]


def summary(source, projects):
    keys = list(projects[0]["true"])
    lines = [TITLES[source], "",
             "T-TEST: average error in percentage points, and the chance that the difference is only luck"]
    for key in keys:
        lines += [*test_lines(source, key), ""]
    lines += ["Ratings are made up from the minutes (rules.py), so peer only is near the effort key by design.", "",
              "RATERS", *rater_lines(load_scores(), load_groups()), "",
              # The first key is the main one: value, or effort as long as nobody has scored.
              "WEIGHTS", *weight_lines(projects, keys[0])]
    return "\n".join(lines)


def is_up_to_date(source, projects):
    """Whether the file of experiment.compare is about exactly these projects and keys."""
    path = RESULTS / source / "projects.csv"
    if not path.exists():
        return False
    names = sorted(project["scenario"] for project in projects)
    return all(sorted(load_errors(source, key).index) == names for key in projects[0]["true"])


def main():
    parser = argparse.ArgumentParser(description="Whether the differences are real, or could be luck")
    parser.add_argument("source", choices=list(TITLES))
    source = parser.parse_args().source

    try:
        projects = load_projects(source)
    except (AnswerKeyError, RecordError, ScenarioError) as problem:
        raise SystemExit(str(problem))
    if not projects:
        raise SystemExit(f"There are no {source} records yet. experiment/README.md says how to make them.")
    if not is_up_to_date(source, projects):
        raise SystemExit(f"Run this first:  .venv/Scripts/python.exe -m experiment.compare {source}")

    print(summary(source, projects))


if __name__ == "__main__":
    main()
