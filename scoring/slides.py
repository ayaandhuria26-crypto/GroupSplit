import difflib

NEXT_SLIDE = "\f"  # stands between two slides in the saved text of a deck
SAME_SLIDE = 0.5


def find_old_slides(old, new):
    """For each new slide, find the old slide it comes from. Slides without one are left out."""
    old = [slide.split() for slide in old]
    new = [slide.split() for slide in new]
    found = {}

    # 1. Most slides didn't change at all.
    for j, slide in enumerate(new):
        for i, old_slide in enumerate(old):
            if slide == old_slide and i not in found.values():
                found[j] = i
                break

    # 2. For the others, the two that are most alike belong together, then the next two, and so on.
    alike = []
    for j, slide in enumerate(new):
        for i, old_slide in enumerate(old):
            if j not in found and i not in found.values():
                compare = difflib.SequenceMatcher(None, old_slide, slide, autojunk=False)
                alike.append((compare.ratio(), i, j))
    for likeness, i, j in sorted(alike, reverse=True):
        if likeness >= SAME_SLIDE and j not in found and i not in found.values():
            found[j] = i

    return found


def line_up(old_text, owners, new_text):
    """Put the old slides in the order of the new ones, so a slide that was moved is compared with itself.

    Returns the old text and the owners of its words, both in that order.
    """
    old = old_text.split(NEXT_SLIDE)
    found = find_old_slides(old, new_text.split(NEXT_SLIDE))
    order = [found[j] for j in sorted(found)]

    # A slide that is gone stays behind the one it came after.
    for i in range(len(old)):
        if i not in order:
            order.insert(order.index(i - 1) + 1 if i > 0 else 0, i)

    owners_of = []
    start = 0
    for slide in old:
        end = start + len(slide.split())
        owners_of.append(owners[start:end])
        start = end

    lined_up = [owner for i in order for owner in owners_of[i]]
    return NEXT_SLIDE.join(old[i] for i in order), lined_up


def count_owners(owners):
    """Add up who wrote and who edited the words, with the same rules as count_words."""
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


def slide_starts(text):
    """The line of the marked text that each slide starts at. Marked text has no empty lines."""
    if NEXT_SLIDE not in text:
        return []
    starts = []
    lines = 0
    for slide in text.split(NEXT_SLIDE):
        starts.append(lines)
        lines += sum(1 for line in slide.splitlines() if line.strip())
    return starts
