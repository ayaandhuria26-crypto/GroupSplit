from scoring.shares import to_shares


def content_amounts(counts, edit_credit=0.5):
    """Add up each person's words over all files. An edited word counts as edit_credit of a word.

    counts holds the answer of count_words for each file.
    """
    amounts = {}
    # shared words are already counted inside wrote
    for wrote, edited, shared in counts:
        for person, words in wrote.items():
            amounts[person] = amounts.get(person, 0) + words
        for person, words in edited.items():
            amounts[person] = amounts.get(person, 0) + words * edit_credit

    return amounts


def content_share(counts, members, edit_credit=0.5):
    """Each member's percent of the words the members wrote, or None if there are none."""
    return to_shares(content_amounts(counts, edit_credit), members)


def unlinked_amounts(counts, members, edit_credit=0.5):
    """Words from people who are not members, so the report can show them separately."""
    amounts = content_amounts(counts, edit_credit)
    return {person: words for person, words in amounts.items() if person not in members}
