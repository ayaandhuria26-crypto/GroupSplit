import difflib

def update_owners(old_words, old_owners, new_words, editor):
    new_owners = []
    compare = difflib.SequenceMatcher(None, old_words, new_words, autojunk=False)

    for kind, a, b, c, d in compare.get_opcodes():
        if kind == "equal":
            new_owners += old_owners[a:b]
        elif kind == "replace" and small_change(find_sentence(old_words, a), find_sentence(new_words, c)):
            kept = [(writer, editor) for writer, old_editor in old_owners[a:b][:d - c]]
            new_owners += kept + [(editor, [])] * (d - c - len(kept))
        else:
            new_owners += [(editor, [])] * (d - c)

    return new_owners

def count_words(snapshots):
    words = []
    owners = []

    for text, editors in snapshots:
        new_words = text.split()
        owners = update_owners(words, owners, new_words, editors)
        words = new_words

    wrote = {}
    edited = {}
    shared = {}
    for writers, changers in owners:
        for person in writers:
            wrote[person] = wrote.get(person, 0) + 1 / len(writers)
            if len(writers) > 1:
                shared[person] = shared.get(person, 0) + 1 / len(writers)
        for person in changers:
            if person not in writers:
                edited[person] = edited.get(person, 0) + 1 / len(changers)

    return wrote, edited, shared

def find_sentence(words, spot):
    start = spot
    while start > 0 and words[start - 1][-1] not in ".!?":
        start -= 1

    end = spot
    while end < len(words) - 1 and words[end][-1] not in ".!?":
        end += 1

    return words[start:end + 1]

def small_change(old_sentence, new_sentence):
    compare = difflib.SequenceMatcher(None, old_sentence, new_sentence, autojunk=False)
    return compare.ratio() >= 0.8

