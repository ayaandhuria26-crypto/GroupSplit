"""How far off the measured shares are from an answer key.

The three words mean exactly what SPEC.md section 13 says:

  error            how many percentage points a member's share is off, on average over the group
  caught           a member who is truly below the fair range, and is placed below it
  wrongly flagged  a member who is truly inside the fair range, but is placed below it

"Truly" is where the answer key puts someone, "placed" is where the measured share puts them.
Nothing is rounded in this file, because rounding can push someone over the edge of the range.
"""
from scoring.combining import combine, fair_range

# Computers store most fractions with a tiny mistake: a share of exactly 17.5 can
# come out as 17.499999999999996. A millionth of a point is no real difference.
TINY = 0.000001


def place(share, members):
    """Where a share is: "below", "inside" or "above" the fair range of this group.

    Exactly on the edge is inside, like on the site (standing in src/middle/report/views.ts).
    """
    low, high = fair_range(members)
    if share < low - TINY:
        return "below"
    if share > high + TINY:
        return "above"
    return "inside"


def check_members(true, measured):
    """For every member: the true share, the measured share, how far off it is, and where both are."""
    members = list(true)
    if set(members) != set(measured):
        raise ValueError(f"The answer key is about {', '.join(true)}, the measured shares about {', '.join(measured)}.")

    return [{
        "member": member,
        "true": true[member],
        "measured": measured[member],
        # Too high and too low count the same.
        "error": abs(measured[member] - true[member]),
        "truly": place(true[member], members),
        "placed": place(measured[member], members),
    } for member in members]


def project_error(true, measured):
    """The error of one project: how far off each member is, averaged over the group."""
    people = check_members(true, measured)
    return sum(person["error"] for person in people) / len(people)


def placed_below(people, truly):
    """Of everyone who is truly "below", "inside" or "above": how many were placed below the range?

    The answer is two counts, so (9, 10) means 9 of 10. people are the answers of check_members.
    Put the people of many projects in one list to count them all together.
    """
    group = [person for person in people if person["truly"] == truly]
    below = [person for person in group if person["placed"] == "below"]
    return len(below), len(group)


def caught(people):
    return placed_below(people, "below")


def wrongly_flagged(people):
    return placed_below(people, "inside")


def turned_around(people):
    """Truly above the range, but placed below it.

    SPEC.md only calls someone wrongly flagged who is truly inside the range, so this mistake
    is in neither of the two counts above. The summary shows it separately when it happens.
    """
    return placed_below(people, "above")


def errors_per_project(projects, weights, key):
    """The error of every project when its five signals are mixed with these weights.

    projects comes from load_projects in compare.py, key is "value" or "effort".
    The answer looks like {"01-even-group": 3.2, "02-one-writer": 5.8}. A project where
    these weights have nothing to go on is not in it, since a missing number is not a zero.
    """
    errors = {}
    for project in projects:
        measured = combine(project["signals"], project["members"], weights)
        if measured is not None:
            errors[project["scenario"]] = project_error(project["true"][key], measured)
    return errors
