from datetime import datetime

from scoring.combining import combine, fair_range, suggest_deductions
from scoring.content import content_share
from scoring.flags import find_flags
from scoring.history import follow, mark_text
from scoring.signals import activity_shares, communication_shares, peer_shares, task_shares
from scoring.slides import count_owners, slide_starts


def read_copies(file):
    """The saved copies of a file as (text, editors).

    To keep the message small, each line of text is sent once
    and a copy only lists the numbers of its lines.
    """
    return [("\n".join(file["lines"][number] for number in copy["lines"]), copy["editors"])
            for copy in file["copies"]]


def minutes_between(start, end):
    if start is None:
        return None
    return (datetime.fromisoformat(end) - datetime.fromisoformat(start)).total_seconds() / 60


def list_edits(project, changes):
    """Every change in every file, with when it was made. changes holds the answer of follow for each file."""
    edits = []
    for file, file_changes in zip(project["files"], changes):
        for copy, change in zip(file["copies"], file_changes):
            edits.append({
                **change,
                "file": file["id"],
                "day": copy["day"],
                "time": copy["time"],
                "minutes": minutes_between(copy["checked_before"], copy["time"]),
            })

    # Changing only the looks of a file doesn't save a copy, but it is still an edit.
    for event in project["events"]:
        if event["type"] == "format_edit":
            edits.append({
                "editors": [event["user"]], "added": 0, "changed": 0, "lost": {},
                "file": event["file"], "day": event["day"], "time": event["time"], "minutes": None,
            })
    return edits


def words_by_day(edits, members):
    """How many words each member typed or changed on each day they worked."""
    days = {member: {} for member in members}
    for edit in edits:
        for person in edit["editors"]:
            if person in days:
                words = (edit["added"] + edit["changed"]) / len(edit["editors"])
                days[person][edit["day"]] = days[person].get(edit["day"], 0) + words
    return days


def make_report(project):
    """Everything the report page needs, worked out from what happened in the project."""
    members = project["members"]
    copies = [read_copies(file) for file in project["files"]]
    followed = [follow(snapshots) for snapshots in copies]
    # count_words gives the same answer for a Doc, but doing both would take twice as long.
    counts = [count_owners(owners) for changes, owners in followed]
    edits = list_edits(project, [changes for changes, owners in followed])

    signals = {
        "content": content_share(counts, members),
        "tasks": task_shares(project["tasks"], members),
        "peer": peer_shares(project["ratings"], members),
        "activity": activity_shares(project["events"], project["excused"], project["days"], members),
        "communication": communication_shares(project["checkins"], project["messages"], project["nudges"], members),
    }
    shares = combine(signals, members, project["weights"])
    # The same without the ratings, which only the teacher may always see.
    evidence = combine({**signals, "peer": None}, members, project["weights"])

    files = []
    for file, snapshots, (wrote, edited, shared), (changes, owners) in zip(project["files"], copies, counts, followed):
        files.append({
            "id": file["id"],
            "wrote": wrote,
            "edited": edited,
            "shared": shared,
            "text": mark_text(snapshots[-1][0], owners) if snapshots else [],
            "slides": slide_starts(snapshots[-1][0]) if snapshots else [],
        })

    return {
        "signals": signals,
        "shares": shares,
        "evidence": evidence,
        "fair_range": fair_range(members),
        "deductions": suggest_deductions(shares, members) if shares else {},
        "evidence_deductions": suggest_deductions(evidence, members) if evidence else {},
        "files": files,
        "days": words_by_day(edits, members),
        "flags": find_flags(edits, project["tasks"], project["ratings"], signals["peer"], evidence,
                            members, project["started"], project["deadline"]),
    }
