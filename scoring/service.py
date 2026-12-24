from scoring.report import make_report
from scoring.split import split_open_tasks


def answer(question):
    """The two things the website can ask for."""
    if question["ask"] == "report":
        return make_report(question["project"])
    if question["ask"] == "split":
        return split_open_tasks(question["tasks"], question["members"])
    raise ValueError(f"Unknown question: {question['ask']}")
