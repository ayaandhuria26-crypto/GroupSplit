import difflib
import re

SAME_SENTENCE = 0.8
RUN = 6


def split_text(text):
    """Cut the text into words, and note where each sentence starts and ends."""
    words = []
    sentences = []

    for line in text.splitlines():
        start = len(words)
        for word in line.split():
            words.append(word)
            # a sentence can also end like this."  or this.)  or this.[1]
            if re.search(r"[.!?][\"'”’)\]]*(\[\w+\])*$", word):
                sentences.append((start, len(words)))
                start = len(words)
        if start < len(words):
            sentences.append((start, len(words)))

    return words, sentences


def small_change(old_words, old_owners, new_words):
    # Words someone already reworded don't count as the same,
    # so changing a sentence bit by bit adds up.
    original = [word if not editors else None
                for word, (writers, editors) in zip(old_words, old_owners)]
    compare = difflib.SequenceMatcher(None, original, new_words, autojunk=False)
    return compare.ratio() >= SAME_SENTENCE


def find_kept_owners(old, a, b, new_sentence):
    """If a changed sentence is mostly the same as an old one, return the owners of the replaced words."""
    old_words, old_sentences, old_owners = old

    for start, end in old_sentences:
        if start < b and end > a and small_change(old_words[start:end], old_owners[start:end], new_sentence):
            return old_owners[max(start, a):min(end, b)]

    return []


def update_owners(old, new_words, new_sentences, editors, remembered):
    old_words, old_sentences, old_owners = old
    new_owners = [None] * len(new_words)
    changes = []

    # 1. Words that stayed the same keep their owners.
    compare = difflib.SequenceMatcher(None, old_words, new_words, autojunk=False)
    for kind, a, b, c, d in compare.get_opcodes():
        if kind == "equal":
            new_owners[c:d] = old_owners[a:b]
        else:
            changes.append((a, b, c, d))

    # 2. Text that was moved, or deleted and put back, returns to its old owners.
    for i in range(len(new_words) - RUN + 1):
        if None in new_owners[i:i + RUN]:
            for j, owner in enumerate(remembered.get(tuple(new_words[i:i + RUN]), [])):
                if new_owners[i + j] is None:
                    new_owners[i + j] = owner

    # 3. Everything else is a small rewording or new writing. Check each sentence on its own.
    for a, b, c, d in changes:
        for start, end in new_sentences:
            first = max(start, c)
            last = min(end, d)
            if first >= last or None not in new_owners[first:last]:
                continue

            kept = find_kept_owners(old, a, b, new_words[start:end])
            for i in range(first, last):
                if new_owners[i] is not None:
                    continue
                if i - first < len(kept):
                    writers = kept[i - first][0]
                    new_owners[i] = (writers, [] if writers == editors else editors)
                else:
                    new_owners[i] = (editors, [])

    return new_owners


def count_words(snapshots):
    words = []
    sentences = []
    owners = []
    remembered = {}

    for text, editors in snapshots:
        # no known editor still needs a name, or the words would disappear from the totals
        editors = sorted(set(editors)) or ["unknown"]
        new_words, new_sentences = split_text(text)
        owners = update_owners((words, sentences, owners), new_words, new_sentences, editors, remembered)
        words = new_words
        sentences = new_sentences

        for i in range(len(words) - RUN + 1):
            remembered[tuple(words[i:i + RUN])] = owners[i:i + RUN]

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
