"""The one function that really sends something, with a small web server on this computer."""
import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from experiment.outside import send


class Echo(BaseHTTPRequestHandler):
    """Sends back what it got. /no is a refusal, and /page is a page instead of data."""

    def answer(self):
        body = self.rfile.read(int(self.headers["Content-Length"] or 0)).decode()
        self.send_response(404 if self.path == "/no" else 200)
        self.end_headers()
        got = {"method": self.command, "key": self.headers["Authorization"], "type": self.headers["Content-Type"], "body": body}
        self.wfile.write(b"<h1>Hello</h1>" if self.path == "/page" else json.dumps(got).encode())

    do_GET = do_POST = do_PATCH = answer

    def log_message(self, *details):
        pass


@pytest.fixture
def address():
    with HTTPServer(("localhost", 0), Echo) as server:
        threading.Thread(target=server.serve_forever).start()
        yield f"http://localhost:{server.server_port}"
        server.shutdown()


def test_what_is_sent(address):
    status, got = send("PATCH", f"{address}/", token="key", data={"text": "🐝"})
    assert status == 200
    assert (got["method"], got["key"], got["type"]) == ("PATCH", "Bearer key", "application/json")
    assert json.loads(got["body"]) == {"text": "🐝"}
    assert send("POST", f"{address}/", form={"code": "4/a b"})[1]["body"] == "code=4%2Fa+b"


def test_answers_that_are_not_what_was_asked_for(address):
    status, got = send("GET", f"{address}/no")
    assert (status, got["method"]) == (404, "GET")
    assert send("GET", f"{address}/page") == (200, {})


def test_nobody_there(address):
    port = int(address.rpartition(":")[2])
    assert send("GET", f"http://localhost:{port + 1}/") == (0, {})
