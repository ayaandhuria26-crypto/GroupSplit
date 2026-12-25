import json
import threading
from http.client import HTTPConnection
from http.server import HTTPServer

import pytest

from api.score import handler

split = {"ask": "split", "tasks": [{"task_id": "a", "complexity": "Simple", "owner": None}], "members": ["Zoë"]}


@pytest.fixture
def ask(monkeypatch):
    """Starts the same server Vercel runs and returns a function that asks it something."""
    monkeypatch.setenv("CRON_SECRET", "secret")
    server = HTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()

    def send(body, **headers):
        connection = HTTPConnection("127.0.0.1", server.server_port, timeout=10)
        connection.request("POST", "/api/score", body, headers)
        response = connection.getresponse()
        return response.status, json.loads(response.read())

    yield send
    server.shutdown()
    server.server_close()


def test_it_answers_the_website(ask):
    assert ask(json.dumps(split), Authorization="Bearer secret") == (200, {"a": "Zoë"})


def test_nobody_else_gets_an_answer(ask, monkeypatch):
    # it says no before it reads the question, so there is no question here
    assert ask("") == (401, {"error": "unauthorized"})
    assert ask("", Authorization="Bearer wrong") == (401, {"error": "unauthorized"})
    # no secret set up means nobody gets in, not everybody
    monkeypatch.setenv("CRON_SECRET", "")
    assert ask("", Authorization="Bearer ") == (401, {"error": "unauthorized"})


def test_a_question_it_does_not_understand(ask):
    assert ask("{}", Authorization="Bearer secret") == (500, {"error": "scoring_failed"})
