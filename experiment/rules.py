"""The rules for made-up ratings and communication.

In a scripted project nobody really rates anybody, and nobody chats. So that no number is
somebody's choice, both follow the rules below. They are fixed before anything runs.

What this can't show: the ratings start from the minutes, and the minutes are also the effort
key. So how well ratings do against the effort key says nothing about real people. The value
key from the outside raters is the one that counts, and real ratings come in Experiment 2.

HOW SOMEBODY RATES. Everyone gives out 100 points to their teammates, like on the site.

  fair               The points follow the minutes the teammates worked.
  kind               Doesn't like to give low numbers: halfway between fair and the same for everyone.
  same for everyone  Every teammate gets the same.
  friend of C        C gets 20 points more than is fair. The others share what is left.
  grudge against C   C gets half of what is fair. The others share what is left.
  goes by talk       The points follow how often the teammates talk, not what they did.
  none               Never fills in the ratings.

  Points are given in steps of 5, because nobody thinks in single points.

HOW SOMEBODY COMMUNICATES.

  talkative  Checks in and comments on a task every day, and answers the reminder.
  active     Checks in on day 1, 3 and 5, comments on day 2, 4 and 6, and answers the reminder.
  quiet      Checks in once, on the first day, and answers the reminder.
  silent     Does none of this.

  Everybody gets one reminder.
"""
from scoring.shares import to_shares

RATINGS = ["fair", "kind", "same for everyone", "friend of", "grudge against", "goes by talk", "none"]
ABOUT_SOMEBODY = ["friend of", "grudge against"]
COMMUNICATION = ["talkative", "active", "quiet", "silent"]


# How somebody communicates

def talking_days(rule, days):
    """The days on which somebody checks in, and the days on which they comment on a task."""
    every_day = list(range(1, days + 1))
    if rule == "talkative":
        return every_day, every_day
    if rule == "active":
        return every_day[::2], every_day[1::2]
    if rule == "quiet":
        return every_day[:1], []
    return [], []


def communication(scenario, dates):
    """The check-ins, task comments and reminders of a project, as the site would have saved them.

    dates are the real days of the project, so day 1 is dates[0].
    """
    checkins = []
    messages = []
    nudges = []
    for member, rule in scenario["communication"].items():
        checkin_days, comment_days = talking_days(rule, scenario["days"])
        checkins += [{"user": member, "day": dates[day - 1]} for day in checkin_days]
        messages += [{"user": member, "day": dates[day - 1], "task_id": scenario["tasks"][0]["id"]}
                     for day in comment_days]
        nudges.append({"user": member, "answered": rule != "silent"})
    return {"checkins": checkins, "messages": messages, "nudges": nudges}


# How somebody rates

def minutes_worked(scenario):
    """Everybody's minutes over all their tasks. This is the true split the ratings start from."""
    minutes = {member: 0 for member in scenario["members"]}
    for task in scenario["tasks"]:
        minutes[task["owner"]] += task["minutes"]
    return minutes


def times_talked(scenario):
    times = {}
    for member, rule in scenario["communication"].items():
        checkin_days, comment_days = talking_days(rule, scenario["days"])
        times[member] = len(checkin_days) + len(comment_days)
    return times


def read_rating(rule):
    """Cut "friend of C" into the rule and the person. Most rules are about nobody in particular."""
    for name in ABOUT_SOMEBODY:
        if rule.startswith(name + " "):
            return name, rule[len(name) + 1:]
    return rule, None


def give(points, person, amount):
    """Give one person this many points. The others share what is left, in the same proportions as before."""
    others = [mate for mate in points if mate != person]
    parts = to_shares(points, others) or {mate: 100 / len(others) for mate in others}
    return {mate: amount if mate == person else parts[mate] * (100 - amount) / 100 for mate in points}


def in_fives(points):
    """Round points to steps of 5 so that they still add up to 100.

    Everybody is rounded down first. The steps left over go to whoever lost the most by that.
    """
    steps = {person: int(points[person] // 5) for person in points}
    left_over = 20 - sum(steps.values())
    # Rounded, because a computer's 33.3333 are not all exactly the same number.
    lost_most = sorted(points, key=lambda person: round(points[person] % 5, 6), reverse=True)
    for person in lost_most[:left_over]:
        steps[person] += 1
    return {person: 5 * steps[person] for person in points}


def points_given(scenario, rater):
    """What somebody gives each teammate, or None if they never rate."""
    rule, person = read_rating(scenario["ratings"][rater])
    if rule == "none":
        return None

    teammates = [member for member in scenario["members"] if member != rater]
    same = {mate: 100 / len(teammates) for mate in teammates}
    fair = to_shares(minutes_worked(scenario), teammates) or same

    if rule == "kind":
        points = {mate: (fair[mate] + same[mate]) / 2 for mate in teammates}
    elif rule == "same for everyone":
        points = same
    elif rule == "friend of":
        points = give(fair, person, min(100, fair[person] + 20))
    elif rule == "grudge against":
        points = give(fair, person, fair[person] / 2)
    elif rule == "goes by talk":
        points = to_shares(times_talked(scenario), teammates) or same
    else:
        points = fair
    return in_fives(points)


def ratings(scenario):
    """Every rating of a project, as the site would have saved them."""
    given = []
    for rater in scenario["members"]:
        points = points_given(scenario, rater)
        if points is not None:
            given += [{"rater": rater, "ratee": mate, "points": points[mate]} for mate in points]
    return given


# Checking what a scenario file says

def rating_problem(rule, rater, members):
    """What is wrong with a rating rule, or None if it is fine."""
    name, person = read_rating(rule)
    if name not in RATINGS or (name in ABOUT_SOMEBODY and person is None):
        return f'"{rule}" is not a way to rate. Take one of these: {", ".join(RATINGS)} (the ones with "of" and "against" need a letter).'
    if person is not None and (person not in members or person == rater):
        return f'"{rule}" has to name a teammate of {rater}.'
    return None


def communication_problem(rule):
    if rule not in COMMUNICATION:
        return f'"{rule}" is not a way to communicate. Take one of these: {", ".join(COMMUNICATION)}.'
    return None
