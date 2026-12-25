from pytest import approx

from scoring.Contributions import count_words
from scoring.history import follow, mark_text, words_each
from scoring.slides import count_owners, line_up, slide_starts

title = "Why cities get hotter"  # 4 words
heat = "Where heat comes from\nDark roads\nFewer plants"  # 8 words
trees = "How trees help\nShade\nWater from leaves"  # 7 words
roofs = "White roofs\nLight stays out"  # 5 words


def deck(*slides):
    return "\n\f\n".join(slides)


def wrote(*snapshots):
    return words_each(follow(snapshots)[1])


def test_a_moved_slide_stays_with_its_writer():
    before = deck(title, heat, trees, roofs)
    after = deck(title, trees, roofs, heat)
    changes, owners = follow([(before, ["Ana"]), (after, ["Ben"])])
    assert words_each(owners) == {"Ana": 24}
    assert changes[1] == {"editors": ["Ben"], "added": 0, "changed": 0, "lost": {"Ana": 0}}


def test_a_slide_can_be_moved_and_changed_at_once():
    before = deck(title, heat, trees, roofs)
    after = deck(title, trees, roofs, heat.replace("Dark roads", "Dark roads and walls"))
    assert wrote((before, ["Ana"]), (after, ["Ben"])) == {"Ana": 24, "Ben": 2}
    # The rules for Docs look for 6 words in a row, so they would give Ben two of Ana's words.
    assert count_words([(before, ["Ana"]), (after, ["Ben"])])[0] == {"Ana": 22, "Ben": 4}


def test_a_moved_slide_with_only_a_few_words():
    before = deck(title, "Our plan", trees)
    after = deck("Our plan", title, trees)
    assert wrote((before, ["Ana"]), (after, ["Ben"])) == {"Ana": 13}
    assert count_words([(before, ["Ana"]), (after, ["Ben"])])[0]["Ben"] > 0


def test_only_the_new_slide_is_new():
    before = deck(title, trees)
    assert wrote((before, ["Ana"]), (deck(title, heat, trees), ["Ben"])) == {"Ana": 11, "Ben": 8}


def test_a_bullet_can_go_to_the_next_slide():
    before = deck(title, heat)
    after = deck(title, "Where heat comes from\nDark roads", "Fewer plants\nSo less water")
    assert wrote((before, ["Ana"]), (after, ["Ben"])) == {"Ana": 12, "Ben": 3}


def test_a_deleted_slide_is_gone():
    changes, owners = follow([(deck(title, heat, trees), ["Ana"]), (deck(trees, title), ["Ben"])])
    assert words_each(owners) == {"Ana": 11}
    assert changes[1]["lost"] == {"Ana": 8}


def test_a_new_slide_about_something_else_is_not_the_old_one():
    assert wrote((deck(title, heat), ["Ana"]), (deck(title, roofs), ["Ben"])) == {"Ana": 4, "Ben": 5}


def test_words_typed_together_stay_shared_after_a_move():
    before = deck(title, heat, trees)
    owners = follow([(before, ["Ana", "Ben"]), (deck(title, trees, heat), ["Cy"])])[1]
    wrote, edited, shared = count_owners(owners)
    assert wrote == shared == approx({"Ana": 9.5, "Ben": 9.5})
    assert edited == {}


def test_nothing_changes_while_the_slides_keep_their_order():
    snapshots = [
        (deck(title, heat), ["Ana"]),
        (deck(title, heat.replace("Dark", "Black"), trees), ["Ben"]),
        (deck(title, trees, roofs), ["Ana", "Cy"]),
    ]
    for ours, theirs in zip(count_owners(follow(snapshots)[1]), count_words(snapshots)):
        assert ours == approx(theirs)


def test_a_file_without_slides_is_left_alone():
    text = "One line.\nAnother line."
    assert line_up(text, [1, 2, 3, 4], "Another line.\nOne line.") == (text, [1, 2, 3, 4])
    assert slide_starts(text) == []


def test_slides_without_words():
    # a slide can be one big picture
    before = deck(title, "", heat)
    assert wrote((before, ["Ana"]), (deck("", heat, title, ""), ["Ben"])) == {"Ana": 12}
    assert wrote((deck("", ""), ["Ana"]), (deck("", trees), ["Ben"])) == {"Ben": 7}


def test_the_page_knows_where_each_slide_starts():
    text = deck(title, "", heat, trees)
    starts = slide_starts(text)
    lines = mark_text(text, follow([(text, ["Ana"])])[1])
    assert starts == [0, 1, 1, 4]
    assert [lines[start][0]["text"] for start in starts] == [title, "Where heat comes from", "Where heat comes from", "How trees help"]
