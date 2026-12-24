from datetime import datetime, timedelta
from itertools import combinations

from scoring.shares import to_shares
from scoring.signals import split_points

# A flag points at something a person should look at. It never changes a score.
# These numbers are starting values, to be tested in Experiment 1.
BIG_BLOCK = 100  # words that appeared at once
FAST_TYPING = 80  # words a minute (the average is 52)
TINY_EDIT = 3  # words touched in one edit
MANY_EDITS = 20
MANY_WORDS = 50  # words deleted before it is worth a look
LONG_PROJECT = timedelta(days=3)
# Rating flags, in points out of the 100 that each person gives out.
TOO_MUCH = 25  # more than the work shows
FAR_APART = 35  # from what everyone else gave
AGREE = 20


# How the work was done
# An edit is one saved change: when, by whom, and how many words were
# added, changed and lost. Edits by two people at once don't say who did what,
# so they are never used against someone.

def big_blocks(edits, member):
    """Text that appeared faster than people type."""
    blocks = []
    for edit in edits:
        if edit["editors"] != [member] or edit["minutes"] is None:
            continue
        if edit["added"] >= BIG_BLOCK and edit["added"] > FAST_TYPING * edit["minutes"]:
            blocks.append({"file": edit["file"], "day": edit["day"], "words": edit["added"]})
    return {"blocks": blocks} if blocks else None


def tiny_edits(edits, member):
    """Lots of edits that hardly change anything."""
    alone = [edit for edit in edits if edit["editors"] == [member]]
    tiny = 0
    for edit in alone:
        touched = edit["added"] + edit["changed"] + sum(abs(words) for words in edit["lost"].values())
        if touched <= TINY_EDIT:
            tiny += 1

    if tiny < MANY_EDITS or tiny < 0.75 * len(alone):
        return None
    return {"tiny": tiny, "edits": len(alone)}


def last_day(edits, tasks, started, deadline, member):
    """Everything they did came in the last 24 hours of a longer project."""
    if deadline is None:
        return None
    deadline = datetime.fromisoformat(deadline)
    if deadline - datetime.fromisoformat(started) < LONG_PROJECT:
        return None

    times = [edit["time"] for edit in edits if member in edit["editors"]]
    times += [task["finished"] for task in tasks if task["owner"] == member and task["finished"] is not None]
    if not times or datetime.fromisoformat(min(times)) < deadline - timedelta(hours=24):
        return None
    return {"first": min(times)}


def mostly_deleted(edits, member):
    """Other people deleted at least half of what they wrote."""
    written = 0
    by_others = 0
    by_themselves = 0
    for edit in edits:
        lost = edit["lost"].get(member, 0)
        if member in edit["editors"]:
            written += edit["added"] / len(edit["editors"])
            by_themselves += lost
        else:
            by_others += lost

    # Below zero means they put back words that someone else had deleted.
    deleted = by_others + min(0, by_themselves)
    if deleted < MANY_WORDS or deleted < written / 2:
        return None
    return {"deleted": round(deleted), "written": round(written)}


def deleted_others(edits, members, member):
    """They deleted a teammate's words and didn't put them back."""
    whose = {}
    for edit in edits:
        if edit["editors"] != [member]:
            continue
        for person, words in edit["lost"].items():
            if person in members and person != member:
                whose[person] = whose.get(person, 0) + words

    whose = {person: round(words) for person, words in whose.items() if round(words) > 0}
    if sum(whose.values()) < MANY_WORDS:
        return None
    return {"whose": whose}


# How they rated each other

def expected_points(shares, rater, members):
    """How a rater's 100 points would be split if they followed these shares."""
    teammates = [member for member in members if member != rater]
    even = {member: 100 / len(teammates) for member in teammates}
    return to_shares(shares, teammates) or even


def rated_each_other(points, evidence, members):
    """Pairs who gave each other most of their points, without the work to show for it."""
    pairs = []
    for a, b in combinations(members, 2):
        if a not in points or b not in points:
            continue
        a_expected = expected_points(evidence, a, members)[b]
        b_expected = expected_points(evidence, b, members)[a]
        if (points[a][b] > max(50, a_expected + TOO_MUCH)
                and points[b][a] > max(50, b_expected + TOO_MUCH)):
            pairs.append((a, b))
    return pairs


def points_apart(rater, points, members):
    """How many of a rater's points would have to move to match what the others gave."""
    averages = {}
    for member in members:
        received = [given[member] for other, given in points.items() if other not in (rater, member)]
        averages[member] = sum(received) / len(received) if received else 0

    usual = expected_points(averages, rater, members)
    return sum(abs(points[rater][member] - usual[member]) for member in usual) / 2


def odd_rater(points, members):
    """The one rater who sees it very differently, while everyone else agrees."""
    # With 3 raters or fewer nobody can say who the odd one is.
    if len(points) < 4:
        return None

    for rater in points:
        apart = points_apart(rater, points, members)
        rest = {other: given for other, given in points.items() if other != rater}
        if apart > FAR_APART and all(points_apart(other, rest, members) <= AGREE for other in rest):
            return rater, round(apart)
    return None


def ratings_differ(peer, evidence, members):
    """Members whose rating is far from what the work shows."""
    if peer is None or evidence is None:
        return []
    # Twice the width of the fair range, so 15 points in a group of 4.
    far = 0.6 * 100 / len(members)
    return [member for member in members if abs(peer[member] - evidence[member]) > far]


# All of them together

def flag(member, name, evidence):
    return {"member": member, "type": name, "evidence": evidence}


def find_flags(edits, tasks, ratings, peer, evidence, members, started, deadline):
    flags = []
    for member in members:
        patterns = {
            "big_block": big_blocks(edits, member),
            "tiny_edits": tiny_edits(edits, member),
            "last_day": last_day(edits, tasks, started, deadline, member),
            "mostly_deleted": mostly_deleted(edits, member),
            "deleted_others": deleted_others(edits, members, member),
        }
        flags += [flag(member, name, details) for name, details in patterns.items() if details is not None]

    points = split_points(ratings, members)
    for a, b in rated_each_other(points, evidence or {}, members):
        flags += [flag(a, "rated_each_other", {"with": b}), flag(b, "rated_each_other", {"with": a})]

    odd = odd_rater(points, members)
    if odd is not None:
        flags.append(flag(odd[0], "odd_rater", {"points": odd[1]}))

    for member in ratings_differ(peer, evidence, members):
        flags.append(flag(member, "ratings_differ", {"ratings": round(peer[member]), "work": round(evidence[member])}))

    return flags
