from pytest import approx

from scoring.combining import balanced, combine, fair_range, suggest_deductions
from scoring.signals import peer_shares

pair = ["Ana", "Ben"]
trio = ["Ana", "Ben", "Cy"]
four = ["Jordan", "Maya", "Sam", "Alex"]

all_five = {
    "content": {"Ana": 60, "Ben": 30, "Cy": 10},
    "tasks": {"Ana": 50, "Ben": 30, "Cy": 20},
    "peer": {"Ana": 40, "Ben": 30, "Cy": 30},
    "activity": {"Ana": 30, "Ben": 30, "Cy": 40},
    "communication": {"Ana": 20, "Ben": 40, "Cy": 40},
}


def only(*names):
    return {name: all_five[name] if name in names else None for name in all_five}


# Combining

def test_balanced_weights_add_up_to_100():
    assert sum(balanced.values()) == 100


def test_all_five_signals():
    # Ana 21 + 15 + 8 + 3 + 1, Ben 10.5 + 9 + 6 + 3 + 2, Cy 3.5 + 6 + 6 + 4 + 2
    assert combine(all_five, trio) == approx({"Ana": 48, "Ben": 30.5, "Cy": 21.5})


def test_pair_spreads_the_peer_weight():
    signals = {
        "content": {"Ana": 60, "Ben": 40},
        "tasks": {"Ana": 50, "Ben": 50},
        "peer": peer_shares([], pair),
        "activity": {"Ana": 70, "Ben": 30},
        "communication": {"Ana": 20, "Ben": 80},
    }
    # Ana (2100 + 1500 + 700 + 100) / 80
    assert combine(signals, pair) == approx({"Ana": 55, "Ben": 45})


def test_missing_signals_are_left_out():
    # content 35 and tasks 30, so Ana (2100 + 1500) / 65
    shares = combine(only("content", "tasks"), trio)
    assert shares == approx({"Ana": 3600 / 65, "Ben": 1950 / 65, "Cy": 950 / 65})
    assert sum(shares.values()) == approx(100)


def test_one_signal_counts_fully():
    assert combine(only("communication"), trio) == approx(all_five["communication"])


def test_no_data_yet():
    assert combine(only(), trio) is None


def test_other_weights():
    final_product = {"content": 50, "tasks": 25, "peer": 15, "activity": 5, "communication": 5}
    # Ana 30 + 12.5 + 6 + 1.5 + 1, Ben 15 + 7.5 + 4.5 + 1.5 + 2, Cy 5 + 5 + 4.5 + 2 + 2
    assert combine(all_five, trio, final_product) == approx({"Ana": 51, "Ben": 30.5, "Cy": 18.5})

    assert combine(all_five, trio, {"content": 100}) == approx(all_five["content"])


def test_signals_that_count_for_nothing():
    no_activity = {"content": 60, "tasks": 40, "peer": 0, "activity": 0, "communication": 0}
    assert combine(only("activity"), trio, no_activity) is None


# Fair range

def test_fair_range_for_each_group_size():
    assert fair_range(pair) == approx((35, 65))
    assert fair_range(trio) == approx((70 / 3, 130 / 3))
    assert fair_range(four) == approx((17.5, 32.5))
    assert fair_range(four + ["Dee"]) == approx((14, 26))


# Suggested deductions

def group_with_alex(share):
    others = (100 - share) / 3
    return {"Jordan": others, "Maya": others, "Sam": others, "Alex": share}


def test_only_the_member_below_the_range_loses_points():
    # (17.5 - 7) / 17.5 = 0.6 of 50
    shares = {"Jordan": 38, "Maya": 31, "Sam": 24, "Alex": 7}
    assert suggest_deductions(shares, four) == {"Alex": 30}


def test_deduction_grows_with_the_gap():
    assert suggest_deductions(group_with_alex(17), four) == {"Alex": 1}
    assert suggest_deductions(group_with_alex(14), four) == {"Alex": 10}
    assert suggest_deductions(group_with_alex(0), four) == {"Alex": 50}


def test_inside_the_range_loses_nothing():
    assert suggest_deductions(group_with_alex(25), four) == {}
    assert suggest_deductions(group_with_alex(17.5), four) == {}


def test_tiny_rounding_error_at_the_edge():
    low, high = fair_range(trio)
    assert suggest_deductions({"Ana": low - 0.0000001, "Ben": 40, "Cy": 36}, trio) == {}


def test_most_can_be_changed():
    assert suggest_deductions(group_with_alex(7), four, most=20) == {"Alex": 12}
    assert suggest_deductions(group_with_alex(0), four, most=0) == {}
