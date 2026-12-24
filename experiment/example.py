"""A small scenario for the tests, with texts that are easy to count."""

INTRO = "Rain falls on the hills and runs down in small streams."  # 11 words
MIDDLE = "The streams meet and become a river that moves slowly."  # 10 words
END = "At last the river reaches the sea and drops its sand there."  # 12 words


def words(number, name="word"):
    """A text of this many different words, like "word1 word2 word3."."""
    return " ".join(f"{name}{i}" for i in range(1, number + 1)) + "."


def example(**changes):
    """A valid scenario of four days. Every part can be replaced, like example(days=2)."""
    scenario = {
        "id": "99-example",
        "title": "An example",
        "about": "Only used by the tests.",
        "half": "first",
        "days": 4,
        "members": {"A": "Writes the start.", "B": "Writes the middle.", "C": "Writes the end.", "D": "Finds a picture."},
        "tasks": [
            {"id": "T1", "title": "Start", "owner": "A", "size": "Moderate", "writing": True, "minutes": 40, "due_day": 2, "done_day": 1},
            {"id": "T2", "title": "Middle", "owner": "B", "size": "Moderate", "writing": True, "minutes": 30, "due_day": 2, "done_day": 2},
            {"id": "T3", "title": "End", "owner": "C", "size": "Complex", "writing": True, "minutes": 20, "due_day": 3, "done_day": 4},
            {"id": "T4", "title": "Picture", "owner": "D", "size": "Simple", "writing": False, "minutes": 10, "due_day": 4,
             "done_day": 4, "made": "One picture of a river."},
        ],
        "ratings": {"A": "fair", "B": "fair", "C": "fair", "D": "fair"},
        "communication": {"A": "active", "B": "active", "C": "quiet", "D": "silent"},
        "days_script": {
            "1": [[{"who": "A", "write": INTRO}]],
            "2": [[{"who": "B", "write": MIDDLE}], [{"who": "C", "write": END}]],
            "4": [[{"who": "D", "change": "reaches the sea", "to": "meets the sea"}]],
        },
    }
    return {**scenario, **changes}
