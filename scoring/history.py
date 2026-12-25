from scoring.Contributions import RUN, split_text, update_owners
from scoring.slides import NEXT_SLIDE, line_up

NEW = ["new"]


def words_each(owners):
    """How many words in the text each person wrote."""
    totals = {}
    for writers, _ in owners:
        for person in writers:
            totals[person] = totals.get(person, 0) + 1 / len(writers)
    return totals


def put_names(owner, editors):
    """Turn "new" back into the people who made this change."""
    writers, changers = owner
    if writers == NEW:
        return editors, []
    if changers == NEW:
        return writers, [] if writers == editors else editors
    return owner


def follow(snapshots):
    """Go through the saved copies and note what each one changed.

    The rules are the same as in count_words, which only gives the final counts.
    Only a slide deck is different: a slide that was moved is compared with itself.
    Returns the list of changes, and the owners of every word in the last copy.
    """
    old_text = ""
    words = []
    sentences = []
    owners = []
    remembered = {}
    changes = []

    for text, editors in snapshots:
        editors = sorted(set(editors)) or ["unknown"]
        new_words, new_sentences = split_text(text)
        if NEXT_SLIDE in old_text:
            old_text, owners = line_up(old_text, owners, text)
            words, sentences = split_text(old_text)
        before = words_each(owners)

        # The people who made this change are called "new" for a moment,
        # so their words can be told apart from words they wrote earlier.
        marked = update_owners((words, sentences, owners), new_words, new_sentences, NEW, remembered)
        kept = words_each([owner for owner in marked if owner[0] != NEW])

        changes.append({
            "editors": editors,
            "added": sum(1 for writers, _ in marked if writers == NEW),
            "changed": sum(1 for _, changers in marked if changers == NEW),
            # below zero means that person's words were put back
            "lost": {person: before.get(person, 0) - kept.get(person, 0) for person in sorted({*before, *kept})},
        })

        old_text = text
        words = new_words
        sentences = new_sentences
        owners = [put_names(owner, editors) for owner in marked]
        for i in range(len(words) - RUN + 1):
            remembered[tuple(words[i:i + RUN])] = owners[i:i + RUN]

    return changes, owners


def mark_text(text, owners):
    """Cut each line of the text into pieces that belong to the same people."""
    lines = []
    i = 0
    for line in text.splitlines():
        pieces = []
        for word in line.split():
            writers, changers = owners[i]
            i += 1
            if pieces and pieces[-1]["by"] == writers and pieces[-1]["edited"] == changers:
                pieces[-1]["text"] += " " + word
            else:
                pieces.append({"by": writers, "edited": changers, "text": word})
        if pieces:
            lines.append(pieces)
    return lines
