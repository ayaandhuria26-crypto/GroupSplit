"""A pretend Google, a pretend site and a clock that jumps, only for the tests.

They take the place of the three functions in outside.py. The site works like the snapshot job in
src/middle/snapshots: it looks at a Doc at most every 100 seconds, and it only reads a Doc again
when Google's time for it has moved.
"""
from datetime import datetime, timedelta, timezone
from urllib.parse import parse_qsl, urlsplit

from experiment import google_docs, outside, record, runlog
from experiment.google_docs import DOCS, DRIVE, DRIVE_FILE, TOKENS
from experiment.practice import NEW_YORK, written
from scoring.combining import balanced

HOUR = 3600


class Crash(Exception):
    """The laptop dies at this moment."""


class PretendGoogle:
    """Docs are kept as UTF-16, because that is how Google counts."""

    def __init__(self, clock):
        self.clock = clock
        self.docs = {}
        self.late = 80  # seconds until the time of a file shows an edit
        self.ended = []  # accounts whose sign-in has ended
        self.trouble = []  # statuses for the next requests, instead of an answer
        self.names_only_the_last = False  # when several people type at almost the same time

    def make(self, doc, email):
        self.docs[doc] = {"text": "\n".encode("utf-16-le"), "version": 1, "made": self.clock.moment, "looks": [],
                          "shared": [email], "allowed": [email], "edits": [(self.clock.moment, email)]}

    def allow(self, email, docs=None):
        """The person picks these Docs on Google's page, or all of them."""
        for doc in docs or self.docs:
            if email in self.docs[doc]["shared"]:
                self.docs[doc]["allowed"].append(email)

    def text(self, doc):
        return self.docs[doc]["text"].decode("utf-16-le")

    def type_by_hand(self, doc, email, text):
        """Somebody opens the Doc and types at the start of it."""
        self.docs[doc]["text"] = text.encode("utf-16-le") + self.docs[doc]["text"]
        self.note_edit(doc, email)

    def note_edit(self, doc, email):
        self.docs[doc]["version"] += 1
        self.docs[doc]["edits"].append((self.clock.moment, email))

    def revisions(self, doc):
        edits = self.docs[doc]["edits"]
        if not self.names_only_the_last:
            return edits
        # An edit disappears when the next one comes within a minute.
        times = [time for time, _ in edits[1:]] + [None]
        return [edit for edit, following in zip(edits, times)
                if following is None or following - edit[0] > timedelta(minutes=1)]

    def modified(self, doc):
        known = [time for time, _ in self.docs[doc]["edits"] if self.clock.moment - time >= timedelta(seconds=self.late)]
        return max(known, default=self.docs[doc]["made"])

    def answer(self, method, address, token, data, form):
        if self.trouble:
            return self.trouble.pop(0), {}
        if address == TOKENS:
            return self.give_token(form)
        email = (token or "").removeprefix("key of ")
        path = urlsplit(address).path
        if address.startswith(f"{DRIVE}/about"):
            return 200, {"user": {"emailAddress": email}}
        if method == "POST" and path.endswith("/files"):
            doc = f"doc-{len(self.docs) + 1}"
            self.make(doc, email)
            return 200, {"id": doc}

        rest = path.removeprefix(urlsplit(DOCS).path if address.startswith(DOCS) else urlsplit(DRIVE).path + "/files")
        doc, _, action = rest.removeprefix("/").replace(":", "/").partition("/")
        if doc not in self.docs or email not in self.docs[doc]["allowed"]:
            return 404, {"error": {"errors": [{"reason": "notFound"}]}}
        if action == "permissions":
            self.docs[doc]["shared"].append(data["emailAddress"])
            return 200, {"id": "1"}
        if action == "revisions":
            return 200, {"revisions": [{"modifiedTime": exactly(time)} for time, _ in self.revisions(doc)]}
        if action == "batchUpdate":
            return self.change(doc, email, data)
        if address.startswith(DOCS):
            return 200, self.as_document(doc)
        return 200, {"modifiedTime": exactly(self.modified(doc)), "capabilities": {"canEdit": True}}

    def give_token(self, form):
        email = form.get("code") or form["refresh_token"]
        if email in self.ended:
            return 400, {"error": "invalid_grant"}
        given = {"access_token": f"key of {email}", "expires_in": HOUR, "scope": DRIVE_FILE}
        return 200, {**given, "refresh_token": email} if "code" in form else given

    def as_document(self, doc):
        content = [{"endIndex": 1}]
        for line in self.text(doc).splitlines(keepends=True):
            end = content[-1]["endIndex"] + len(line.encode("utf-16-le")) // 2
            content.append({"endIndex": end, "paragraph": {"elements": [{"textRun": {"content": line}}]}})
        return {"revisionId": str(self.docs[doc]["version"]), "body": {"content": content}}

    def change(self, doc, email, data):
        if data["writeControl"]["requiredRevisionId"] != str(self.docs[doc]["version"]):
            return 400, {"error": {"status": "FAILED_PRECONDITION"}}
        text = self.docs[doc]["text"]
        for request in data["requests"]:
            text = self.do(text, doc, request)
            if text is None:
                return 400, {"error": {"status": "INVALID_ARGUMENT"}}
        self.docs[doc]["text"] = text
        self.note_edit(doc, email)
        return 200, {}

    def do(self, text, doc, request):
        """The text after one request, or None if Google wouldn't accept it. Two bytes are one unit."""
        (kind, what), = request.items()
        last = len(text) // 2  # the place of the last line break, which has to stay
        if kind == "insertText":
            place = what["location"]["index"]
            return text[:2 * place - 2] + what["text"].encode("utf-16-le") + text[2 * place - 2:] if 1 <= place <= last else None
        start, end = what["range"]["startIndex"], what["range"]["endIndex"]
        if not 1 <= start < end <= last:
            return None
        if kind == "updateTextStyle":
            self.docs[doc]["looks"].append((what["fields"], text[2 * start - 2:2 * end - 2].decode("utf-16-le")))
            return text
        return text[:2 * start - 2] + text[2 * end - 2:]


class PretendSite:
    def __init__(self, clock, google, emails):
        self.clock = clock
        self.google = google
        self.emails = emails
        self.projects = {}
        self.has_drive = True
        self.is_down = False

    def answer(self, method, address, token, data):
        path = urlsplit(address).path
        if self.is_down:
            return 0, {}
        if token != "the secret":
            return 401, {"error": "unauthorized"}
        if path == "/api/jobs/snapshots":
            return 200, self.look()
        if path == "/api/experiment":
            return 200, {"today": day_of(self.clock.moment), "accounts": [
                {"email": email, "signedIn": True, "driveConnected": self.has_drive} for email in self.emails]}
        if method == "POST":
            return 200, self.make(data)
        project = self.projects.get(path.rpartition("/")[2])
        if project is None:
            return 404, {"error": "not_found"}
        if method == "PATCH":
            return 200, self.change(project, data)
        return 200, {"project": self.export(project)}

    def make(self, data):
        if data["id"] in self.projects:
            return {"made": False}
        self.projects[data["id"]] = {
            "made": self.clock.moment, "due": data["due"], "members": data["members"],
            "tasks": {task["id"]: {**task, "finished": None} for task in data["tasks"]}, "doc": data["doc"]["id"],
            "copies": [], "events": [], "looked": None, "knows": None,
        }
        return {"made": True}

    def change(self, project, data):
        project["due"] = data["due"]
        for task in data["tasks"]:
            known = project["tasks"][task["id"]]
            known["due"] = task["due"]
            if task["done"] and known["finished"] is None:
                known["finished"] = self.clock.moment
        return {"changed": True}

    def look(self):
        done = {"checked": 0, "saved": 0}
        for project in self.projects.values():
            if project["looked"] is None or self.clock.moment - project["looked"] >= timedelta(seconds=100):
                done["checked"] += 1
                done["saved"] += self.look_at(project)
        return done

    def look_at(self, project):
        """One look at one Doc. Gives back whether a new copy was saved."""
        before, project["looked"] = project["looked"], self.clock.moment
        modified = self.google.modified(project["doc"])
        if project["knows"] and modified <= project["knows"]:
            return False

        text = self.google.text(project["doc"]).rstrip()
        edits = self.google.revisions(project["doc"])
        people = [email for time, email in edits if project["knows"] is None or time > project["knows"]]
        people = list(dict.fromkeys(people))
        is_new = not project["copies"] or project["copies"][-1]["text"] != text
        kind = "before_tracking" if project["knows"] is None else "edit" if is_new else "format_edit"
        project["events"] += [{"user": email, "type": kind, "time": self.clock.moment} for email in people]
        if is_new:
            editors = people if project["copies"] else ["before"]
            project["copies"].append({"text": text, "editors": editors, "time": self.clock.moment, "before": before})
        project["knows"] = max(modified, edits[-1][0])
        return is_new

    def export(self, project):
        lines = list(dict.fromkeys(line for copy in project["copies"] for line in copy["text"].split("\n")))
        first, today = project["made"], self.clock.moment
        days = [day_of(first + timedelta(days=number)) for number in range(30)]
        return {
            "members": project["members"],
            "weights": balanced,
            "days": [day for day in days if day <= day_of(today)],
            "started": written(first),
            "deadline": written(datetime.fromisoformat(f"{project['due']}T00:00:00").replace(tzinfo=NEW_YORK)
                                + timedelta(days=1)),
            "files": [{"id": project["doc"], "lines": lines, "copies": [{
                "lines": [lines.index(line) for line in copy["text"].split("\n")],
                "editors": copy["editors"],
                "day": day_of(copy["time"]),
                "time": written(copy["time"]),
                "checked_before": copy["before"] and written(copy["before"]),
            } for copy in project["copies"]]}],
            "events": [{"user": event["user"], "day": day_of(event["time"]), "type": event["type"],
                        "file": project["doc"], "time": written(event["time"])} for event in project["events"]],
            "tasks": [{
                "owner": task["owner"],
                "complexity": task["size"],
                "completed_day": task["finished"] and day_of(task["finished"]),
                "due_date": task["due"],
                "agreed": True,
                "finished": task["finished"] and written(task["finished"]),
            } for task in project["tasks"].values()],
            "ratings": [], "checkins": [], "messages": [], "nudges": [], "excused": [],
        }


class World:
    """Everything outside of the programs. It begins on the first practice day, at four in the afternoon."""

    def __init__(self, emails):
        self.moment = datetime(2027, 1, 11, 21, 0, tzinfo=timezone.utc)
        self.google = PretendGoogle(self)
        self.site = PretendSite(self, self.google, emails)
        self.requests = []
        self.crash_after = None  # the laptop dies after this many requests

    def take_over(self, monkeypatch, folder):
        """From now on the programs talk to this world, and keep their files in this folder."""
        for name in ("send", "now", "pause"):
            monkeypatch.setattr(outside, name, getattr(self, name))
        monkeypatch.setattr(google_docs, "ask_in_browser", self.person_at_the_browser)
        monkeypatch.setattr(google_docs, "DATA", folder)
        monkeypatch.setattr(record, "DATA", folder)
        monkeypatch.setattr(runlog, "LOG", folder / "run" / "log.jsonl")

    def now(self):
        return self.moment

    def pause(self, seconds):
        self.moment += timedelta(seconds=seconds)

    def send(self, method, address, token=None, data=None, form=None):
        self.requests.append((method, address))
        self.pause(0.2)
        if "googleapis.com" in address:
            answer = self.google.answer(method, address, token, data, form)
        else:
            answer = self.site.answer(method, address, token, data)
        if len(self.requests) == self.crash_after:
            raise Crash
        return answer

    def next_day(self, days=1):
        """Four in the afternoon, one or more days later."""
        self.moment = self.moment.replace(hour=21, minute=0, second=0, microsecond=0) + timedelta(days=days)

    def person_at_the_browser(self, address):
        """Signs in as the account the address asks for and picks the Docs. Gives back Google's answer."""
        asked = dict(parse_qsl(urlsplit(address).query))
        if "file_ids" in asked:
            self.google.allow(asked["login_hint"], asked["file_ids"].split(","))
        return {"state": asked["state"], "code": asked["login_hint"]}


def exactly(moment):
    """The way Google writes a time, like 2027-01-11T21:00:05.200Z."""
    return moment.strftime("%Y-%m-%dT%H:%M:%S.") + f"{moment.microsecond // 1000:03}Z"


def day_of(moment):
    return moment.astimezone(NEW_YORK).date().isoformat()
