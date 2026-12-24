"""Every kind of edit, on a text of three short paragraphs."""
import pytest

from experiment.edits import EditError, go_through, steps_for, use_steps, words_typed

TEXT = "The first line.\nThe second line.\nThe third line."


def after(edit, text=TEXT):
    return use_steps(text, steps_for(text, {"who": "A", **edit}))


@pytest.mark.parametrize("edit, result", [
    # A new paragraph
    ({"write": "New."}, "The first line.\nThe second line.\nThe third line.\nNew."),
    ({"write": "New.", "after": "first"}, "The first line.\nNew.\nThe second line.\nThe third line."),
    ({"write": "New.", "after": "third"}, "The first line.\nThe second line.\nThe third line.\nNew."),
    ({"write": "New.", "before": "first"}, "New.\nThe first line.\nThe second line.\nThe third line."),
    ({"paste": "One.\nTwo.", "before": "third line"}, "The first line.\nThe second line.\nOne.\nTwo.\nThe third line."),
    # More of the same paragraph
    ({"add": "And more.", "to": "second"}, "The first line.\nThe second line. And more.\nThe third line."),
    ({"add": "And more.", "to": "third"}, "The first line.\nThe second line.\nThe third line. And more."),
    # Other words
    ({"change": "second line", "to": "next one"}, "The first line.\nThe next one.\nThe third line."),
    ({"change": " second", "to": ""}, "The first line.\nThe line.\nThe third line."),
    ({"rewrite": "second", "as": "Something else."}, "The first line.\nSomething else.\nThe third line."),
    # Moving
    ({"move": "first", "after": "second"}, "The second line.\nThe first line.\nThe third line."),
    ({"move": "first", "after": "third"}, "The second line.\nThe third line.\nThe first line."),
    ({"move": "third", "before": "first"}, "The third line.\nThe first line.\nThe second line."),
    # Deleting
    ({"delete": "first"}, "The second line.\nThe third line."),
    ({"delete": "second"}, "The first line.\nThe third line."),
    ({"delete": "third"}, "The first line.\nThe second line."),
    # Only the looks
    ({"bold": "first line"}, TEXT),
    ({"italic": "second"}, TEXT),
    ({"underline": "third"}, TEXT),
])
def test_what_an_edit_does(edit, result):
    assert after(edit) == result


def test_the_first_and_the_last_paragraph_of_a_text():
    assert after({"write": "The title."}, text="") == "The title."
    assert after({"delete": "The title"}, text="The title.") == ""


def test_a_quote_that_is_not_there():
    with pytest.raises(EditError, match='"The secnd line" is not in the text at this moment. Did you mean "The second line'):
        after({"delete": "The secnd line"})
    with pytest.raises(EditError, match="Maybe somebody changed or deleted them earlier"):
        after({"delete": "Something completely different"})
    with pytest.raises(EditError, match="not in the text"):
        after({"bold": "a missing word"})


def test_a_quote_that_is_there_more_than_once():
    with pytest.raises(EditError, match='"line" is in the text 3 times. Quote a few more words'):
        after({"change": "line", "to": "row"})


def test_a_paragraph_cannot_be_moved_next_to_itself():
    with pytest.raises(EditError):
        after({"move": "first", "after": "The first line"})


def test_only_typing_takes_time():
    assert words_typed({"who": "A", "write": "Four words to type"}) == 4
    assert words_typed({"who": "A", "add": "Two words", "to": "a quote of five words"}) == 2
    assert words_typed({"who": "A", "change": "a long old quote", "to": "new"}) == 1
    assert words_typed({"who": "A", "rewrite": "quote", "as": "Three new words"}) == 3
    for edit in ({"paste": "a b c"}, {"move": "a b c", "after": "d"}, {"delete": "a b c"}, {"bold": "a b c"}):
        assert words_typed({"who": "A", **edit}) == 0


def test_every_edit_starts_from_the_text_of_the_one_before():
    script = {
        "1": [[{"who": "A", "write": "One."}, {"who": "B", "write": "Two."}], [{"who": "A", "bold": "One"}]],
        "3": [[{"who": "B", "delete": "One"}]],
    }
    edits = list(go_through(script))
    assert [(edit["day"], edit["turn"], edit["number"], edit["who"]) for edit in edits] == [
        (1, 1, 1, "A"), (1, 1, 2, "B"), (1, 2, 1, "A"), (3, 1, 1, "B")]
    assert [(edit["before"], edit["after"]) for edit in edits] == [
        ("", "One."), ("One.", "One.\nTwo."), ("One.\nTwo.", "One.\nTwo."), ("One.\nTwo.", "Two.")]
