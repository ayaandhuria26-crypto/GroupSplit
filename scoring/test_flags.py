from scoring.flags import (big_blocks, deleted_others, find_flags, last_day, mostly_deleted, odd_rater,
                           rated_each_other, ratings_differ, tiny_edits)
from scoring.signals import split_points

trio = ["Ana", "Ben", "Cy"]
four = ["Ana", "Ben", "Cy", "Dee"]


def edit(*editors, added=0, changed=0, minutes=2, time="2027-01-10T15:00:00.000Z", **lost):
    return {"file": "essay", "day": time[:10], "time": time, "minutes": minutes,
            "editors": sorted(editors), "added": added, "changed": changed, "lost": lost}


def points(**gave):
    """points(Ana={"Ben": 50, "Cy": 50}, ...)"""
    ratings = [{"rater": rater, "ratee": ratee, "points": amount}
               for rater, given in gave.items() for ratee, amount in given.items()]
    return split_points(ratings, [*gave, *[name for name in four if name not in gave]][:len(gave)])


# Big blocks

def test_a_block_nobody_could_type_that_fast():
    # 300 words in 2 minutes
    assert big_blocks([edit("Ana", added=300)], "Ana") == {
        "blocks": [{"file": "essay", "day": "2027-01-10", "words": 300}]}


def test_fast_typing_is_not_a_block():
    # 80 words a minute is as fast as it gets
    assert big_blocks([edit("Ana", added=160)], "Ana") is None
    assert big_blocks([edit("Ana", added=161)], "Ana") is not None


def test_small_blocks_are_ignored():
    assert big_blocks([edit("Ana", added=99, minutes=0.1)], "Ana") is None


def test_a_long_time_between_two_checks_proves_nothing():
    # the site did not look for an hour
    assert big_blocks([edit("Ana", added=600, minutes=60)], "Ana") is None
    assert big_blocks([edit("Ana", added=600, minutes=None)], "Ana") is None


def test_a_block_counts_against_nobody_when_two_people_were_typing():
    edits = [edit("Ana", "Ben", added=300)]
    assert big_blocks(edits, "Ana") is None
    assert big_blocks(edits, "Ben") is None


def test_every_block_is_listed():
    edits = [edit("Ana", added=300), edit("Ben", added=250), edit("Ana", added=200)]
    assert [block["words"] for block in big_blocks(edits, "Ana")["blocks"]] == [300, 200]


# Tiny edits

def test_many_edits_that_change_almost_nothing():
    edits = [edit("Ana", changed=1)] * 15 + [edit("Ana", added=1, Ben=2)] * 5 + [edit("Ana", added=40)] * 2
    assert tiny_edits(edits, "Ana") == {"tiny": 20, "edits": 22}


def test_a_few_tiny_edits_are_normal():
    assert tiny_edits([edit("Ana", changed=1)] * 19, "Ana") is None
    # 20 tiny ones, but most of the time Ana wrote real text
    assert tiny_edits([edit("Ana", changed=1)] * 20 + [edit("Ana", added=30)] * 10, "Ana") is None


def test_deleting_and_putting_back_are_not_tiny():
    assert tiny_edits([edit("Ana", Ben=30)] * 25, "Ana") is None
    assert tiny_edits([edit("Ana", Ben=-30)] * 25, "Ana") is None


def test_only_the_looks_changed():
    assert tiny_edits([edit("Ana", minutes=None)] * 25, "Ana") == {"tiny": 25, "edits": 25}


# The last 24 hours

start = "2027-01-01T12:00:00.000Z"
deadline = "2027-01-16T05:00:00.000Z"


def test_everything_came_on_the_last_day():
    edits = [edit("Ana", added=50, time="2027-01-15T06:00:00.000Z"), edit("Ben", added=50, time="2027-01-03T06:00:00.000Z")]
    assert last_day(edits, [], start, deadline, "Ana") == {"first": "2027-01-15T06:00:00.000Z"}
    assert last_day(edits, [], start, deadline, "Ben") is None


def test_one_earlier_edit_or_task_is_enough():
    late = edit("Ana", added=50, time="2027-01-15T06:00:00.000Z")
    early = edit("Ana", "Ben", added=5, time="2027-01-15T04:59:00.000Z")
    task = {"owner": "Ana", "finished": "2027-01-09T20:00:00.000Z"}
    assert last_day([late, early], [], start, deadline, "Ana") is None
    assert last_day([late], [task], start, deadline, "Ana") is None


def test_no_deadline_no_work_or_a_short_project():
    late = [edit("Ana", added=50, time="2027-01-15T06:00:00.000Z")]
    unfinished = [{"owner": "Cy", "finished": None}]
    assert last_day(late, [], start, None, "Ana") is None
    assert last_day(late, unfinished, start, deadline, "Cy") is None
    assert last_day(late, [], "2027-01-13T06:00:00.000Z", deadline, "Ana") is None


# Deleted text

def test_most_of_their_words_were_deleted():
    edits = [edit("Ana", added=100), edit("Ben", added=20, Ana=60)]
    assert mostly_deleted(edits, "Ana") == {"deleted": 60, "written": 100}
    assert mostly_deleted(edits, "Ben") is None


def test_less_than_half_or_only_a_few_words():
    assert mostly_deleted([edit("Ana", added=200), edit("Ben", Ana=99)], "Ana") is None
    assert mostly_deleted([edit("Ana", added=60), edit("Ben", Ana=49)], "Ana") is None


def test_deleting_your_own_words():
    edits = [edit("Ana", added=100), edit("Ana", Ana=80)]
    assert mostly_deleted(edits, "Ana") is None
    assert deleted_others(edits, trio, "Ana") is None


def test_words_that_were_put_back():
    deleted = [edit("Ana", added=100), edit("Ben", Ana=80)]
    assert mostly_deleted(deleted + [edit("Ana", Ana=-80)], "Ana") is None
    assert mostly_deleted(deleted + [edit("Cy", Ana=-80)], "Ana") is None
    # Ben did delete them, even though Ana put them back
    assert deleted_others(deleted + [edit("Ana", Ana=-80)], trio, "Ben") == {"whose": {"Ana": 80}}
    assert deleted_others(deleted + [edit("Ben", Ana=-80)], trio, "Ben") is None


def test_whose_words_were_deleted():
    edits = [edit("Cy", Ana=40), edit("Cy", Ben=15.5), edit("Cy", Zed=500, Cy=20)]
    assert deleted_others(edits, trio, "Cy") == {"whose": {"Ana": 40, "Ben": 16}}
    assert deleted_others(edits[:1], trio, "Cy") is None


def test_two_people_editing_when_text_disappeared():
    edits = [edit("Ana", added=100), edit("Ben", "Cy", Ana=100)]
    assert deleted_others(edits, trio, "Ben") is None
    assert mostly_deleted(edits, "Ana") == {"deleted": 100, "written": 100}


# Ratings

even = {"Ana": 25, "Ben": 25, "Cy": 25, "Dee": 25}


def test_friends_who_trade_points():
    given = points(Ana={"Ben": 80, "Cy": 10, "Dee": 10}, Ben={"Ana": 90, "Cy": 5, "Dee": 5},
                   Cy={"Ana": 30, "Ben": 30, "Dee": 40}, Dee={"Ana": 30, "Ben": 30, "Cy": 40})
    assert rated_each_other(given, even, four) == [("Ana", "Ben")]
    # it takes two
    given["Ben"] = {"Ana": 34, "Cy": 33, "Dee": 33}
    assert rated_each_other(given, even, four) == []


def test_two_people_who_really_did_the_work():
    given = points(Ana={"Ben": 80, "Cy": 10, "Dee": 10}, Ben={"Ana": 80, "Cy": 10, "Dee": 10},
                   Cy={"Ana": 45, "Ben": 45, "Dee": 10}, Dee={"Ana": 45, "Ben": 45, "Cy": 10})
    work = {"Ana": 42, "Ben": 42, "Cy": 8, "Dee": 8}
    assert rated_each_other(given, work, four) == []
    # with no record of the work, an even split is the only thing to compare with
    assert rated_each_other(given, {}, four) == [("Ana", "Ben")]


def test_only_one_of_the_two_gave_too_much():
    # Ben did most of the work, so Ana's 80 points are fair. Ben's 80 for Ana are not.
    given = points(Ana={"Ben": 80, "Cy": 10, "Dee": 10}, Ben={"Ana": 80, "Cy": 10, "Dee": 10},
                   Cy={"Ana": 20, "Ben": 60, "Dee": 20}, Dee={"Ana": 20, "Ben": 60, "Cy": 20})
    work = {"Ana": 13, "Ben": 61, "Cy": 13, "Dee": 13}
    assert rated_each_other(given, work, four) == []


def test_one_rater_far_from_everyone_else():
    given = points(Ana={"Ben": 0, "Cy": 50, "Dee": 50}, Ben={"Ana": 33, "Cy": 33, "Dee": 34},
                   Cy={"Ana": 30, "Ben": 40, "Dee": 30}, Dee={"Ana": 30, "Ben": 40, "Cy": 30})
    assert odd_rater(given, four) == ("Ana", 39)


def test_no_odd_rater():
    agree = points(Ana={"Ben": 40, "Cy": 30, "Dee": 30}, Ben={"Ana": 35, "Cy": 35, "Dee": 30},
                   Cy={"Ana": 30, "Ben": 40, "Dee": 30}, Dee={"Ana": 30, "Ben": 40, "Cy": 30})
    assert odd_rater(agree, four) is None
    # with only 3 raters it could be any of them
    three = {"Ana": {"Ben": 100, "Cy": 0, "Dee": 0}, "Ben": {"Ana": 45, "Cy": 10, "Dee": 45},
             "Cy": {"Ana": 45, "Ben": 10, "Dee": 45}}
    assert odd_rater(three, four) is None
    # Ana is far off, but Ben, Cy and Dee don't agree with each other either
    mixed = points(Ana={"Ben": 0, "Cy": 0, "Dee": 100}, Ben={"Ana": 80, "Cy": 20, "Dee": 0},
                   Cy={"Ana": 20, "Ben": 80, "Dee": 0}, Dee={"Ana": 10, "Ben": 10, "Cy": 80})
    assert odd_rater(mixed, four) is None


def test_ratings_that_do_not_match_the_work():
    work = {"Ana": 40, "Ben": 30, "Cy": 20, "Dee": 10}
    assert ratings_differ({"Ana": 24, "Ben": 30, "Cy": 20, "Dee": 26}, work, four) == ["Ana", "Dee"]
    assert ratings_differ({"Ana": 25, "Ben": 30, "Cy": 20, "Dee": 25}, work, four) == []
    assert ratings_differ(None, work, four) == []
    assert ratings_differ(work, None, four) == []


# All together

def test_flags_name_the_member_the_pattern_and_the_evidence():
    ratings = [{"rater": rater, "ratee": ratee, "points": amount} for rater, ratee, amount in
               [("Ana", "Ben", 90), ("Ana", "Cy", 10), ("Ben", "Ana", 90), ("Ben", "Cy", 10)]]
    third = 100 / 3
    flags = find_flags([edit("Cy", added=300)], [], ratings, {"Ana": 45, "Ben": 45, "Cy": 10},
                       {"Ana": third, "Ben": third, "Cy": third}, trio, start, None)
    assert flags == [
        {"member": "Cy", "type": "big_block",
         "evidence": {"blocks": [{"file": "essay", "day": "2027-01-10", "words": 300}]}},
        {"member": "Ana", "type": "rated_each_other", "evidence": {"with": "Ben"}},
        {"member": "Ben", "type": "rated_each_other", "evidence": {"with": "Ana"}},
        {"member": "Cy", "type": "ratings_differ", "evidence": {"ratings": 10, "work": 33}},
    ]


def test_an_ordinary_project_has_no_flags():
    edits = [edit("Ana", added=60, time=start), edit("Ben", added=50, time=start), edit("Cy", added=70, Ana=5, time=start)]
    assert find_flags(edits, [], [], None, {"Ana": 34, "Ben": 30, "Cy": 36}, trio, start, deadline) == []
