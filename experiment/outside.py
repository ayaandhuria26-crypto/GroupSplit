"""The three things that reach outside of these programs: a request, the time, and waiting.

Everything else uses them from here. So the tests can put pretend ones in their place, and
play a week with a pretend Google in less than a second.
"""
import json
import time
from datetime import datetime, timezone
from http.client import HTTPException
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen


def send(method, address, token=None, data=None, form=None):
    """One request. Gives back the status and the answer. Status 0 means that nobody answered."""
    headers = {}
    body = None
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if data is not None:
        headers["Content-Type"] = "application/json"
        body = json.dumps(data).encode()
    if form is not None:
        body = urlencode(form).encode()

    try:
        with urlopen(Request(address, body, headers, method=method), timeout=90) as answer:
            return answer.status, read_answer(answer)
    except HTTPError as refusal:
        return refusal.code, read_answer(refusal)
    except (OSError, HTTPException):
        return 0, {}


def read_answer(answer):
    """The answer as a dictionary. A page that isn't data, like an error page, counts as empty."""
    try:
        return json.loads(answer.read())
    except ValueError:
        return {}


def now():
    return datetime.now(timezone.utc)


def pause(seconds):
    time.sleep(seconds)
