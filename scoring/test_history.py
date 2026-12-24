from pytest import approx

from scoring.Contributions import count_words
from scoring.history import follow, mark_text, words_each

roots = "The roots take in water from the soil every day."  # 10 words
bees = "Bees carry pollen between flowers so new seeds can grow."  # 10 words


def changes(*snapshots):
    return follow(snapshots)[0]


def test_every_change_is_written_down():
    first, second, third = changes(
        (roots, ["Ana"]),
        (roots.replace("take", "pull"), ["Ben"]),
        (roots.replace("take", "pull") + " " + bees, ["Cy"]),
    )
    assert first == {"editors": ["Ana"], "added": 10, "changed": 0, "lost": {}}
    assert second == {"editors": ["Ben"], "added": 0, "changed": 1, "lost": {"Ana": 0}}
    assert third == {"editors": ["Cy"], "added": 10, "changed": 0, "lost": {"Ana": 0}}


def test_deleted_words_are_noted_under_their_writer():
    last = changes((roots + "\n" + bees, ["Ana"]), (roots, ["Ben"]))[-1]
    assert last["lost"] == {"Ana": 10}
    assert last["added"] == 0


def test_text_that_is_put_back_is_not_new():
    last = changes((roots + "\n" + bees, ["Ana"]), (roots, ["Ben"]), (roots + "\n" + bees, ["Cy"]))[-1]
    assert last["added"] == 0
    assert last["lost"] == {"Ana": -10}


def test_moving_text_adds_and_loses_nothing():
    last = changes((roots + "\n" + bees, ["Ana"]), (bees + "\n" + roots, ["Ben"]))[-1]
    assert last["added"] == 0
    assert last["lost"] == {"Ana": 0}


def test_changing_your_own_words():
    snapshots = [(roots, ["Ana"]), (roots.replace("take", "pull"), ["Ana"])]
    history, owners = follow(snapshots)
    assert history[-1]["changed"] == 1
    # it is work, but not an edit of someone else's words
    assert owners == [(["Ana"], [])] * 10


def test_words_written_together_are_split():
    history, owners = follow([(roots, ["Ben", "Ana"]), (bees, ["Cy"])])
    assert history[0]["editors"] == ["Ana", "Ben"]
    assert history[1]["lost"] == approx({"Ana": 5, "Ben": 5})
    assert words_each(owners) == {"Cy": 10}


def test_the_end_result_matches_count_words():
    snapshots = [
        (roots, ["Ana"]),
        (roots + "\n" + bees, ["Ben"]),
        (bees + "\n" + roots, ["Cy"]),
        (bees + "\n" + roots.replace("every", "each"), ["Cy"]),
        (bees + "\n" + roots.replace("every", "each") + " It rains.", ["Ana", "Cy"]),
    ]
    wrote, edited, shared = count_words(snapshots)
    owners = follow(snapshots)[1]
    assert words_each(owners) == approx(wrote)
    assert sum(1 for writers, editors in owners if editors == ["Cy"]) == edited["Cy"]


def test_an_empty_file():
    assert follow([]) == ([], [])
    assert follow([("", ["Ana"])])[1] == []


# Marking the text

def test_each_piece_belongs_to_one_writer():
    text = roots.replace("take", "pull") + " " + bees + "\n\nThe end."
    owners = follow([(roots, ["Ana"]), (text, ["Ben"])])[1]
    assert mark_text(text, owners) == [
        [
            {"by": ["Ana"], "edited": [], "text": "The roots"},
            {"by": ["Ana"], "edited": ["Ben"], "text": "pull"},
            {"by": ["Ana"], "edited": [], "text": "in water from the soil every day."},
            {"by": ["Ben"], "edited": [], "text": bees},
        ],
        [{"by": ["Ben"], "edited": [], "text": "The end."}],
    ]


def test_no_words_go_missing():
    text = "  One   two.\tThree\n\n four "
    owners = follow([(text, ["Ana"])])[1]
    assert [[piece["text"] for piece in line] for line in mark_text(text, owners)] == [["One two. Three"], ["four"]]
