from scoring.autosplit import points
from scoring.shares import to_shares

# Every day here is text like "2027-01-15", already in New York time.
# Written this way, a later day is always the bigger text.


def task_shares(tasks, members, late_credit=0.5):
    earned = {}

    for task in tasks:
        owner = task["owner"]
        finished = task["completed_day"]
        due = task["due_date"]

        if owner is None or finished is None or not task["agreed"]:
            continue

        credit = points[task["complexity"]]
        if due is not None and finished > due:
            credit *= late_credit
        earned[owner] = earned.get(owner, 0) + credit

    return to_shares(earned, members)


def split_points(ratings, members):
    """What each person gave their teammates, scaled so everyone gives out 100 points in total."""
    given = {member: {} for member in members}
    for rating in ratings:
        rater = rating["rater"]
        ratee = rating["ratee"]
        if rater in members and ratee in members and rater != ratee:
            given[rater][ratee] = rating["points"]

    points = {}
    for rater in members:
        shares = to_shares(given[rater], [member for member in members if member != rater])
        if shares is not None:
            points[rater] = shares
    return points


def peer_shares(ratings, members):
    # With 2 people, each could only give the other all 100 points.
    if len(members) < 3:
        return None

    # A lone rater would have no score of their own, since nobody rated them.
    points = split_points(ratings, members)
    if len(points) < 2:
        return None

    averages = {}
    for member in members:
        received = [given[member] for rater, given in points.items() if rater != member]
        averages[member] = sum(received) / len(received)

    return to_shares(averages, members)


def activity_shares(events, excused, days, members):
    rates = {}

    for member in members:
        active = set()
        for event in events:
            if event["user"] == member and event["day"] in days and event["type"] != "before_tracking":
                active.add(event["day"])

        away = {row["day"] for row in excused if row["user"] == member}
        # Working on an excused day still counts, so only the unused ones are removed.
        available = set(days) - (away - active)
        if available:
            rates[member] = len(active) / len(available)

    if not rates:
        return None

    # Someone excused the whole time gets the average, so it neither helps nor hurts.
    average = sum(rates.values()) / len(rates)
    for member in members:
        if member not in rates:
            rates[member] = average

    return to_shares(rates, members)


def communication_shares(checkins, messages, nudges, members):
    scores = {}

    for member in members:
        # Sets keep each day once, so posting more on the same day adds nothing.
        checkin_days = {row["day"] for row in checkins if row["user"] == member}
        # A message with no task is project chat, which is not scored.
        comment_days = {row["day"] for row in messages
                        if row["user"] == member and row["task_id"] is not None}
        scores[member] = len(checkin_days) + len(comment_days)

        # Replies add at most 1 point, so being nudged often is not an advantage.
        answers = [row["answered"] for row in nudges if row["user"] == member]
        if answers:
            scores[member] += answers.count(True) / len(answers)

    return to_shares(scores, members)
