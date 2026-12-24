from pytest import approx

from scoring.signals import activity_shares, communication_shares, peer_shares, split_points, task_shares

trio = ["Ana", "Ben", "Cy"]
ten_days = [f"2027-01-{day:02}" for day in range(1, 11)]


def task(owner, complexity="Simple", completed_day="2027-01-05", due_date="2027-01-05", agreed=True):
    return {"owner": owner, "complexity": complexity, "completed_day": completed_day,
            "due_date": due_date, "agreed": agreed}


def rate(rater, **gave):
    return [{"rater": rater, "ratee": ratee, "points": amount} for ratee, amount in gave.items()]


def edits(user, days, type="edit"):
    return [{"user": user, "day": day, "type": type} for day in days]


def rows(user, days):
    return [{"user": user, "day": day} for day in days]


def comments(user, days, task_id="t1"):
    return [{"user": user, "day": day, "task_id": task_id} for day in days]


def nudges(user, *answers):
    return [{"user": user, "answered": answered} for answered in answers]


# Tasks

def test_tasks_are_weighted_by_size():
    # 3 + 1 = 4 points for Ana, 2 for Ben, 2 for Cy: 8 in total
    tasks = [task("Ana", "Complex"), task("Ana"), task("Ben", "Moderate"), task("Cy", "Moderate")]
    assert task_shares(tasks, trio) == approx({"Ana": 50, "Ben": 25, "Cy": 25})


def test_late_task_earns_half():
    # Ana 3, Ben 2 x 0.5 = 1
    tasks = [task("Ana", "Complex"), task("Ben", "Moderate", completed_day="2027-01-06")]
    assert task_shares(tasks, ["Ana", "Ben"]) == approx({"Ana": 75, "Ben": 25})


def test_late_credit_can_be_changed():
    # Ana 1, Ben 1 x 0.25
    tasks = [task("Ana"), task("Ben", completed_day="2027-02-01")]
    assert task_shares(tasks, ["Ana", "Ben"], late_credit=0.25) == approx({"Ana": 80, "Ben": 20})


def test_no_due_date_counts_as_on_time():
    tasks = [task("Ana"), task("Ben", due_date=None)]
    assert task_shares(tasks, ["Ana", "Ben"]) == approx({"Ana": 50, "Ben": 50})


def test_tasks_that_earn_nothing():
    ignored = [task("Ben", completed_day=None), task("Ben", agreed=False), task(None)]
    assert task_shares([task("Ana")] + ignored, trio) == approx({"Ana": 100, "Ben": 0, "Cy": 0})
    assert task_shares(ignored, trio) is None


def test_no_tasks():
    assert task_shares([], trio) is None


# Peer rating

def test_everyone_rated():
    # Points received: Ana 150, Ben 110, Cy 90, Dee 50, out of 400
    ratings = (rate("Ana", Ben=40, Cy=40, Dee=20) + rate("Ben", Ana=50, Cy=30, Dee=20)
               + rate("Cy", Ana=60, Ben=30, Dee=10) + rate("Dee", Ana=40, Ben=40, Cy=20))
    assert peer_shares(ratings, trio + ["Dee"]) == approx({"Ana": 37.5, "Ben": 27.5, "Cy": 22.5, "Dee": 12.5})


def test_missing_rater_changes_nothing_when_all_are_equal():
    # Cy gets 50 twice, Ana and Ben get 50 once, so every average is 50
    ratings = rate("Ana", Ben=50, Cy=50) + rate("Ben", Ana=50, Cy=50)
    assert peer_shares(ratings, trio) == approx({"Ana": 100 / 3, "Ben": 100 / 3, "Cy": 100 / 3})


def test_missing_rater_with_uneven_ratings():
    # Averages: Ana 60, Ben 80, Cy (20 + 40) / 2 = 30, so 170 in total
    ratings = rate("Ana", Ben=80, Cy=20) + rate("Ben", Ana=60, Cy=40)
    assert peer_shares(ratings, trio) == approx({"Ana": 6000 / 170, "Ben": 8000 / 170, "Cy": 3000 / 170})


def test_self_ratings_are_ignored():
    ratings = rate("Ana", Ana=100, Ben=50, Cy=50) + rate("Ben", Ana=50, Cy=50) + rate("Cy", Ana=50, Ben=50)
    assert peer_shares(ratings, trio) == approx({"Ana": 100 / 3, "Ben": 100 / 3, "Cy": 100 / 3})


def test_points_are_scaled_to_100_per_rater():
    ratings = rate("Ana", Ana=70, Ben=30, Cy=10) + rate("Ben", Ana=50, Zed=50) + rate("Zed", Ana=100)
    assert split_points(ratings, trio) == {"Ana": {"Ben": 75, "Cy": 25}, "Ben": {"Ana": 100, "Cy": 0}}


def test_giving_extra_points_does_not_count_more():
    # Ana gave out 200 points, which are scaled down to 50 and 50
    ratings = rate("Ana", Ben=100, Cy=100) + rate("Ben", Ana=50, Cy=50) + rate("Cy", Ana=50, Ben=50)
    assert peer_shares(ratings, trio) == approx({"Ana": 100 / 3, "Ben": 100 / 3, "Cy": 100 / 3})


def test_member_given_no_points():
    # Ana 200, Ben 100, Cy 0
    ratings = rate("Ana", Ben=100, Cy=0) + rate("Ben", Ana=100, Cy=0) + rate("Cy", Ana=100, Ben=0)
    assert peer_shares(ratings, trio) == approx({"Ana": 200 / 3, "Ben": 100 / 3, "Cy": 0})


def test_peer_rating_is_off_for_two():
    assert peer_shares(rate("Ana", Ben=100) + rate("Ben", Ana=100), ["Ana", "Ben"]) is None


def test_not_enough_raters():
    assert peer_shares([], trio) is None
    assert peer_shares(rate("Ana", Ben=50, Cy=50), trio) is None


# Activity

def test_last_night_burst_scores_low():
    # Ana worked on 4 days. Ben made 50 edits, all on the last day.
    events = edits("Ana", ten_days[:4]) + edits("Ben", ten_days[-1:] * 50)
    assert activity_shares(events, [], ten_days, trio) == approx({"Ana": 80, "Ben": 20, "Cy": 0})


def test_excused_days_do_not_hurt():
    # Ana 5 of 10 days, Ben 4 of the 8 days he was not away: both 0.5
    events = edits("Ana", ten_days[:5]) + edits("Ben", ten_days[:4])
    excused = rows("Ben", ten_days[8:])
    assert activity_shares(events, excused, ten_days, ["Ana", "Ben"]) == approx({"Ana": 50, "Ben": 50})


def test_work_on_an_excused_day_counts_normally():
    # Both worked 1 of 10 days
    events = edits("Ana", ten_days[:1]) + edits("Ben", ten_days[:1])
    excused = rows("Ben", ten_days[:1])
    assert activity_shares(events, excused, ten_days, ["Ana", "Ben"]) == approx({"Ana": 50, "Ben": 50})


def test_excused_the_whole_time_gets_the_average():
    # Ana 0.6, Ben 0.2, so Cy gets 0.4: 1.2 in total
    events = edits("Ana", ten_days[:6]) + edits("Ben", ten_days[:2])
    shares = activity_shares(events, rows("Cy", ten_days), ten_days, trio)
    assert shares == approx({"Ana": 50, "Ben": 100 / 6, "Cy": 100 / 3})


def test_which_events_count():
    # Formatting counts. Edits before linking, outside the project days, or by unknown editors do not.
    events = (edits("Ana", ten_days[:1]) + edits("Ben", ten_days[:1], "format_edit")
              + edits("Cy", ten_days[:3], "before_tracking") + edits("Cy", ["2026-12-01"])
              + edits(None, ten_days))
    assert activity_shares(events, [], ten_days, trio) == approx({"Ana": 50, "Ben": 50, "Cy": 0})


def test_no_activity():
    assert activity_shares([], [], ten_days, trio) is None
    assert activity_shares([], [], [], trio) is None


# Communication

def test_checkins_comments_and_replies():
    # Ana 2 + 1 = 3. Ben 1 + half his nudges answered = 1.5. Cy 0. 4.5 in total.
    shares = communication_shares(
        rows("Ana", ten_days[:2]) + rows("Ben", ten_days[:1]),
        comments("Ana", ten_days[:1]),
        nudges("Ben", True, False),
        trio,
    )
    assert shares == approx({"Ana": 200 / 3, "Ben": 100 / 3, "Cy": 0})


def test_spam_on_one_day_counts_once():
    # Ana 2 days, Ben 1 day, even with 40 comments
    messages = comments("Ana", ten_days[:2]) + comments("Ben", ten_days[:1] * 40)
    assert communication_shares([], messages, [], ["Ana", "Ben"]) == approx({"Ana": 200 / 3, "Ben": 100 / 3})


def test_more_nudges_do_not_earn_more():
    # Both answered everything, so both get 1
    answered = nudges("Ana", True) + nudges("Ben", True, True, True, True)
    assert communication_shares([], [], answered, ["Ana", "Ben"]) == approx({"Ana": 50, "Ben": 50})


def test_project_chat_is_not_scored():
    chat = comments("Ben", ten_days, task_id=None)
    assert communication_shares([], chat, [], trio) is None
    assert communication_shares(rows("Ana", ten_days[:1]), chat, [], trio) == approx({"Ana": 100, "Ben": 0, "Cy": 0})


def test_no_communication():
    assert communication_shares([], [], [], trio) is None
    assert communication_shares([], [], nudges("Ana", False), trio) is None
