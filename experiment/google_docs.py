"""Everything the runner asks Google: signing in the test accounts, and making, sharing and changing Docs.

The only permission it ever asks for is drive.file. With that, a program can only open the Docs it
made itself, and the ones the person at Google's page picks for it.

What Google gives an account to work with is kept in experiment/.data/google.json. That folder is
never in git. Every request goes through ask_google.
"""
import json
import secrets
import webbrowser
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qsl, urlencode, urlsplit

from experiment import outside
from experiment.edits import LOOKS, find, kind_of, use_steps
from experiment.record import DATA

DRIVE_FILE = "https://www.googleapis.com/auth/drive.file"
SIGN_IN = "https://accounts.google.com/o/oauth2/v2/auth"
TOKENS = "https://oauth2.googleapis.com/token"
DRIVE = "https://www.googleapis.com/drive/v3"
DOCS = "https://docs.googleapis.com/v1/documents"
GOOGLE_DOC = "application/vnd.google-apps.document"

PORT = 8765  # where the browser comes back to after signing in
WAITS = [2, 5, 15, 30, 60]  # seconds before asking again when Google is busy
TRIES = 3  # how often to type an edit when the Doc turns out to be newer than we thought


class GoogleError(Exception):
    """Google said no, explained in words. status is Google's number for it."""

    def __init__(self, sentence, status=None):
        super().__init__(sentence)
        self.status = status


class SignInNeeded(GoogleError):
    """This account has to sign in (again)."""


# Asking Google

def ask_google(method, address, token=None, data=None, form=None, **questions):
    """The one door to Google. When Google is busy, it waits and asks again."""
    if questions:
        address = f"{address}?{urlencode(questions)}"
    for wait in [*WAITS, None]:
        status, answer = outside.send(method, address, token, data, form)
        if 200 <= status < 300:
            return answer
        reason = reason_of(answer)
        if wait is None or not is_busy(status, reason):
            raise GoogleError(f"Google said no ({status} {reason}).", status)
        outside.pause(wait)


def reason_of(answer):
    """The word Google uses for what went wrong. Its services put it in different places."""
    error = answer.get("error", "")
    if type(error) is str:
        return error
    return error["errors"][0]["reason"] if "errors" in error else error.get("status", "")


def is_busy(status, reason):
    """Whether it makes sense to ask the same thing again. 0 is no answer at all."""
    return status in (0, 429) or status >= 500 or (status == 403 and "ratelimit" in reason.lower())


# Signing in

def sign_in_address(settings, email, state, docs):
    questions = {
        "client_id": settings["GOOGLE_CLIENT_ID"],
        "redirect_uri": f"http://localhost:{PORT}",
        "response_type": "code",
        "scope": DRIVE_FILE,
        "access_type": "offline",
        "prompt": "consent",
        "include_granted_scopes": "false",
        "login_hint": email,
        "state": state,
    }
    if docs:
        # Then Google also shows these Docs, and asks whether we may open them as this person.
        questions |= {"trigger_onepick": "true", "allow_multiple": "true", "file_ids": ",".join(docs)}
    return f"{SIGN_IN}?{urlencode(questions)}"


class SignInPage(BaseHTTPRequestHandler):
    """A tiny web page on this computer. It sends the browser to Google, and Google sends it back here.

    Google puts its answer in the address.
    """

    def do_GET(self):
        answer = dict(parse_qsl(urlsplit(self.path).query))
        if "state" in answer:
            self.server.answer = answer
        elif self.path == "/":
            self.send_response(302)
            self.send_header("Location", self.server.google)
            self.end_headers()
            return
        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.end_headers()
        self.wfile.write("Done. Close this tab and go back to the program.".encode())

    def log_message(self, *details):
        """Says nothing, because the address has a secret in it."""


def ask_in_browser(address):
    """Shows this page of Google, and waits until the browser comes back with the answer."""
    with HTTPServer(("localhost", PORT), SignInPage) as server:
        server.google = address
        server.answer = None
        server.timeout = 1  # looks up every second, so that Ctrl+C works on Windows
        webbrowser.open(f"http://localhost:{PORT}")
        while server.answer is None:
            server.handle_request()
        return server.answer


def sign_in(settings, email, docs=()):
    """Lets the person sign in with this account, and keeps what Google gives us for it."""
    state = secrets.token_urlsafe(16)
    address = sign_in_address(settings, email, state, docs)
    print(f"Sign in as {email}. If the wrong browser window opened, open http://localhost:{PORT} in the right one.")
    answer = ask_in_browser(address)
    if answer["state"] != state or "code" not in answer:
        raise SignInNeeded(f"Nobody signed in as {email}. Try again.")

    given = ask_google("POST", TOKENS, form={
        "code": answer["code"],
        "client_id": settings["GOOGLE_CLIENT_ID"],
        "client_secret": settings["GOOGLE_CLIENT_SECRET"],
        "redirect_uri": f"http://localhost:{PORT}",
        "grant_type": "authorization_code",
    })
    if DRIVE_FILE not in given["scope"].split():
        raise SignInNeeded(f"The box for Google Drive was not ticked for {email}. Try again and tick it.")
    person = ask_google("GET", f"{DRIVE}/about", given["access_token"], fields="user(emailAddress)")["user"]
    if person["emailAddress"].lower() != email:
        raise SignInNeeded(f"That was {person['emailAddress']}, not {email}. Try again with the right account.")

    keep_tokens(email, {
        "refresh_token": given["refresh_token"],
        "signed_in": outside.now().isoformat(),
        **works_until(given),
    })


def works_until(given):
    """The key that opens the Docs, and when it stops working (after about an hour)."""
    end = outside.now() + timedelta(seconds=given["expires_in"])
    return {"access_token": given["access_token"], "until": end.isoformat()}


def load_tokens():
    path = DATA / "google.json"
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}


def keep_tokens(email, tokens):
    DATA.mkdir(exist_ok=True)
    (DATA / "google.json").write_text(json.dumps({**load_tokens(), email: tokens}, indent=1), encoding="utf-8")


def signed_in_since(email):
    """When this account signed in here, or None. Google ends a sign-in after 7 days."""
    tokens = load_tokens().get(email)
    return datetime.fromisoformat(tokens["signed_in"]) if tokens else None


def access_token(settings, email):
    """A key for this account that works right now. An old one is traded for a new one."""
    tokens = load_tokens().get(email)
    if tokens is None:
        raise SignInNeeded(f"{email} hasn't signed in here yet. Run setup.")
    if datetime.fromisoformat(tokens["until"]) > outside.now() + timedelta(minutes=5):
        return tokens["access_token"]

    try:
        given = ask_google("POST", TOKENS, form={
            "refresh_token": tokens["refresh_token"],
            "client_id": settings["GOOGLE_CLIENT_ID"],
            "client_secret": settings["GOOGLE_CLIENT_SECRET"],
            "grant_type": "refresh_token",
        })
    except GoogleError as problem:
        if problem.status == 400:
            raise SignInNeeded(f"The sign-in of {email} has ended. Google does that after 7 days. Run setup again.")
        raise
    keep_tokens(email, {**tokens, **works_until(given)})
    return given["access_token"]


# Files

def make_doc(token, title):
    """Makes an empty Doc in the Drive of this account and gives back its id."""
    return ask_google("POST", f"{DRIVE}/files", token, {"name": title, "mimeType": GOOGLE_DOC}, fields="id")["id"]


def share_doc(token, doc, email):
    """Lets one more person edit the Doc. Asking twice is harmless."""
    ask_google("POST", f"{DRIVE}/files/{doc}/permissions", token,
               {"type": "user", "role": "writer", "emailAddress": email}, sendNotificationEmail="false", fields="id")


def can_edit(token, doc):
    """Whether we may change this Doc as this person. For a Doc that they didn't pick for us, Google says no."""
    try:
        file = ask_google("GET", f"{DRIVE}/files/{doc}", token, fields="capabilities(canEdit)")
    except GoogleError as problem:
        if problem.status in (403, 404):
            return False
        raise
    return file["capabilities"]["canEdit"]


def knows_newest_edit(token, doc):
    """Whether the time of the file has caught up with its list of edits. It can be over a minute late.

    Google writes all its times the same way, so the later one is always the bigger text.
    """
    file = ask_google("GET", f"{DRIVE}/files/{doc}", token, fields="modifiedTime")
    edits = ask_google("GET", f"{DRIVE}/files/{doc}/revisions", token, fields="revisions(modifiedTime)", pageSize=1000)
    return file["modifiedTime"] >= max(edit["modifiedTime"] for edit in edits["revisions"])


# The text of a Doc

def units(text):
    """How long Google thinks a text is. It counts in UTF-16, where an emoji is two and most letters are one."""
    return len(text.encode("utf-16-le")) // 2


def place(text, offset):
    """The number Google uses for a place in the text. Its first letter is number 1."""
    return units(text[:offset]) + 1


def read_doc(token, doc):
    """The text of a Doc, and the name of the version we have read."""
    answer = ask_google("GET", f"{DOCS}/{doc}", token,
                        fields="revisionId,body(content(endIndex,paragraph(elements(textRun(content)))))")
    parts = answer["body"]["content"]
    text = ""
    for part in parts:
        for element in part.get("paragraph", {}).get("elements", []):
            text += element.get("textRun", {}).get("content", "")

    if parts[-1]["endIndex"] != place(text, len(text)):
        raise GoogleError("There is something in the Doc that isn't text, like a picture or a table. Take it out.")
    # Every Doc ends with a line break that nobody typed.
    return text.removesuffix("\n"), answer["revisionId"]


def requests_for(step):
    """What Google has to do for one edit of edits.go_through."""
    text = step["before"]
    kind = kind_of(step["edit"])
    if kind in LOOKS:
        start, end = find(text, step["edit"][kind])
        where = {"startIndex": place(text, start), "endIndex": place(text, end)}
        return [{"updateTextStyle": {"range": where, "textStyle": {kind: True}, "fields": kind}}]

    requests = []
    for start, end, new in step["steps"]:
        if end > start:
            where = {"startIndex": place(text, start), "endIndex": place(text, end)}
            requests.append({"deleteContentRange": {"range": where}})
        if new:
            requests.append({"insertText": {"location": {"index": place(text, start)}, "text": new}})
        text = use_steps(text, [(start, end, new)])
    return requests


def type_edit(token, doc, step):
    """Makes one edit in the Doc as this person. Gives back "typed", or "found" if it was there already.

    The Doc is always read first, so nothing is typed twice when the runner starts again after a crash.
    """
    for _ in range(TRIES):
        text, version = read_doc(token, doc)
        if step["steps"] and text == step["after"]:
            return "found"
        if text != step["before"]:
            raise GoogleError("The text in the Doc is not the text of the script. Somebody changed it.")
        try:
            # Google refuses this if the Doc has changed since we read it. Then we read it again.
            ask_google("POST", f"{DOCS}/{doc}:batchUpdate", token,
                       {"requests": requests_for(step), "writeControl": {"requiredRevisionId": version}})
            return "typed"
        except GoogleError as problem:
            if problem.status != 400:
                raise
    raise GoogleError("Google doesn't accept this edit. Try again in a minute.")
