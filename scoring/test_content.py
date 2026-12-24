import pytest

from scoring.content import content_amounts, content_share, unlinked_amounts
from scoring.Contributions import count_words

members = ["Ana", "Ben"]
roots = "The roots take in water from the soil every day."  # 10 words
reworded = roots.replace("take", "pull")  # 1 word changed

# Ana writes 10 words. Ben changes 1 of them and adds 2 new ones.
edited_file = [(roots, ["Ana"]), (reworded + " Bees help.", ["Ben"])]


def counts(*files):
    return [count_words(file) for file in files]


def test_one_file():
    # Ana 10, Ben 10
    file = [(roots, ["Ana"]), (roots + " Bees carry pollen between flowers so new seeds can grow.", ["Ben"])]
    assert content_share(counts(file), members) == {"Ana": 50, "Ben": 50}


def test_files_are_added_by_words():
    # Ana 10 + 2 = 12, Ben 4
    report = [(roots, ["Ana"])]
    notes = [("Leaves turn towards light.", ["Ben"]), ("Leaves turn towards light. Bees help.", ["Ana"])]
    assert content_share(counts(report, notes), members) == {"Ana": 75, "Ben": 25}


def test_edits_get_half_credit():
    # Ana 10, Ben 2 + 0.5 = 2.5
    assert content_share(counts(edited_file), members) == pytest.approx({"Ana": 80, "Ben": 20})


def test_edit_credit_can_change():
    assert content_amounts(counts(edited_file), edit_credit=0) == {"Ana": 10, "Ben": 2}
    assert content_amounts(counts(edited_file), edit_credit=1) == {"Ana": 10, "Ben": 3}
    # 10 of 13 and 3 of 13
    share = content_share(counts(edited_file), members, edit_credit=1)
    assert share == pytest.approx({"Ana": 1000 / 13, "Ben": 300 / 13})


def test_shared_words_are_not_counted_twice():
    # the 2 new words are split, 1 each
    file = [(roots, ["Ana"]), (roots + " Bees help.", ["Ana", "Ben"])]
    assert content_amounts(counts(file)) == {"Ana": 11, "Ben": 1}


def test_no_data():
    assert content_share([], members) is None
    assert content_share(counts([]), members) is None
    assert content_share(counts([("", ["Ana"])]), members) is None


def test_member_with_no_words_gets_zero():
    assert content_share(counts([(roots, ["Ana"])]), members) == {"Ana": 100, "Ben": 0}


def test_unlinked_editor_is_kept_separate():
    # Zed changes 1 word and adds 2
    file = [(roots, ["Ana"]), (reworded + " Bees help.", ["Zed"])]
    assert content_share(counts(file), members) == {"Ana": 100, "Ben": 0}
    assert unlinked_amounts(counts(file), members) == {"Zed": 2.5}
    assert unlinked_amounts(counts(file), members, edit_credit=1) == {"Zed": 3}


def test_only_unlinked_editors():
    file = [(roots, ["Zed"])]
    assert content_share(counts(file), members) is None
    assert unlinked_amounts(counts(file), members) == {"Zed": 10}


def test_no_unlinked_editors():
    assert unlinked_amounts(counts(edited_file), members) == {}


def test_text_from_before_tracking_gives_no_credit():
    assert content_share(counts([(roots, [])]), members) is None

    # only Ben's 2 new words count for the group, the other 10 are shown separately
    file = [(roots, []), (roots + " Bees help.", ["Ben"])]
    assert content_share(counts(file), members) == {"Ana": 0, "Ben": 100}
    assert unlinked_amounts(counts(file), members) == {"unknown": 10}


def test_editing_text_from_before_tracking():
    # Ben changes 1 of the 10 words nobody was seen writing
    assert content_amounts(counts([(roots, []), (reworded, ["Ben"])])) == {"unknown": 10, "Ben": 0.5}
