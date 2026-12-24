"""What people do to the text of a Doc, worked out on plain text.

Every edit becomes steps like (start, end, new): take out what is between start and end,
and put the new text there. The practice player uses the steps on a piece of text, and
google_docs.py sends the same steps to a real Doc.
"""
import difflib

# An edit reads like a sentence: A writes ... after ..., B changes ... to ...
# The first word says what happens. Next to it are the words that may follow.
KINDS = {
    "write": ["after", "before"],
    "paste": ["after", "before"],
    "add": ["to"],
    "change": ["to"],
    "rewrite": ["as"],
    "move": ["after", "before"],
    "delete": [],
    "bold": [],
    "italic": [],
    "underline": [],
}
LOOKS = ["bold", "italic", "underline"]


class EditError(ValueError):
    """A mistake in an edit, explained to the person who wrote it."""


def kind_of(edit):
    return next(kind for kind in KINDS if kind in edit)


# Finding a place in the text

def closest(text, quote):
    """The words in the text that look most like the quote, to help with a typing mistake."""
    size = len(quote.split())
    places = []
    for paragraph in text.split("\n"):
        words = paragraph.split()
        for start in range(max(1, len(words) - size + 1)):
            places.append(" ".join(words[start:start + size]))
    found = difflib.get_close_matches(quote, places, n=1)
    return found[0] if found else None


def find(text, quote):
    """Where the quoted words start and end. They have to be in the text exactly once."""
    times = text.count(quote)
    if times == 1:
        start = text.index(quote)
        return start, start + len(quote)

    if times > 1:
        raise EditError(f'"{quote}" is in the text {times} times. Quote a few more words, so it is clear which place you mean.')
    similar = closest(text, quote)
    hint = f'Did you mean "{similar}"?' if similar else "Maybe somebody changed or deleted them earlier."
    raise EditError(f'"{quote}" is not in the text at this moment. {hint}')


def paragraph_with(text, quote):
    """Where the paragraph with the quoted words starts and ends. The line break after it is not part of it."""
    start, end = find(text, quote)
    first = text.rfind("\n", 0, start) + 1
    last = text.find("\n", end)
    return first, last if last != -1 else len(text)


# From an edit to steps

def put_in(text, new, edit):
    """The step that adds a new paragraph: after another one, before another one, or at the end."""
    if "after" in edit:
        end = paragraph_with(text, edit["after"])[1]
        return end, end, "\n" + new
    if "before" in edit:
        start = paragraph_with(text, edit["before"])[0]
        return start, start, new + "\n"
    return len(text), len(text), "\n" + new if text else new


def take_out(text, start, end):
    """The step that removes a paragraph, together with the line break that kept it apart."""
    if end < len(text):
        return start, end + 1, ""
    return max(0, start - 1), end, ""


def steps_for(text, edit):
    """What has to happen to the text for this edit. Changing only the looks needs no steps."""
    kind = kind_of(edit)

    if kind in ("write", "paste"):
        return [put_in(text, edit[kind], edit)]
    if kind == "add":
        end = paragraph_with(text, edit["to"])[1]
        return [(end, end, " " + edit["add"])]
    if kind == "change":
        start, end = find(text, edit["change"])
        return [(start, end, edit["to"])]
    if kind == "rewrite":
        start, end = paragraph_with(text, edit["rewrite"])
        return [(start, end, edit["as"])]
    if kind == "delete":
        return [take_out(text, *paragraph_with(text, edit["delete"]))]
    if kind == "move":
        start, end = paragraph_with(text, edit["move"])
        out = take_out(text, start, end)
        # The new place is looked up in the text without the paragraph.
        return [out, put_in(use_steps(text, [out]), text[start:end], edit)]

    find(text, edit[kind])
    return []


def use_steps(text, steps):
    for start, end, new in steps:
        text = text[:start] + new + text[end:]
    return text


def words_typed(edit):
    """How many words somebody has to type for this edit. Pasting, moving and deleting take no typing."""
    kind = kind_of(edit)
    typed = {"write": "write", "add": "add", "change": "to", "rewrite": "as"}
    return len(edit[typed[kind]].split()) if kind in typed else 0


def go_through(days_script):
    """Every edit of a project in order, each with the text just before and just after it."""
    text = ""
    for day in sorted(days_script, key=int):
        for turn, together in enumerate(days_script[day], start=1):
            for number, edit in enumerate(together, start=1):
                steps = steps_for(text, edit)
                after = use_steps(text, steps)
                yield {"day": int(day), "turn": turn, "number": number, "who": edit["who"],
                       "edit": edit, "steps": steps, "before": text, "after": after}
                text = after
