"""Signing in, and typing into a pretend Doc that counts the way Google does."""
import socket
import threading
from http.client import HTTPConnection
from urllib.parse import parse_qsl, urlsplit

import pytest

from experiment import google_docs, outside
from experiment.edits import go_through
from experiment.google_docs import (DRIVE_FILE, GoogleError, SignInNeeded, access_token, ask_in_browser, can_edit,
                                    knows_newest_edit, load_tokens, make_doc, read_doc, requests_for, share_doc,
                                    sign_in, type_edit)
from experiment.pretend import World

A = "a@test.example"
B = "b@test.example"
SETTINGS = {"GOOGLE_CLIENT_ID": "the-id", "GOOGLE_CLIENT_SECRET": "the-secret"}
KEY = f"key of {A}"


@pytest.fixture
def world(monkeypatch, tmp_path):
    world = World([A, B])
    world.take_over(monkeypatch, tmp_path)
    return world


@pytest.fixture
def doc(world):
    return make_doc(KEY, "Bees")


def steps(*edits):
    """These edits one after another, as edits.go_through gives them."""
    return list(go_through({"1": [[{"who": "A", **edit}] for edit in edits]}))


def type_all(doc, edits):
    for step in edits:
        assert type_edit(KEY, doc, step) == "typed"
        # Every Doc ends with a line break that nobody typed.
        assert read_doc(KEY, doc)[0] == step["after"]


# From an edit to Google's requests

def test_places_are_counted_in_utf_16():
    _, change, bold = steps({"write": "A 🐝 can dance."}, {"change": "can", "to": "likes to"}, {"bold": "dance"})
    # The bee counts as two, and the first letter is number 1.
    where = {"startIndex": 6, "endIndex": 9}
    assert requests_for(change) == [
        {"deleteContentRange": {"range": where}},
        {"insertText": {"location": {"index": 6}, "text": "likes to"}},
    ]
    assert requests_for(bold) == [{"updateTextStyle": {
        "range": {"startIndex": 15, "endIndex": 20}, "textStyle": {"bold": True}, "fields": "bold"}}]


def test_every_kind_of_edit_ends_with_the_text_of_the_script(world, doc):
    type_all(doc, steps(
        {"write": "Bees 🐝 and flowers\nThey dance."},
        {"paste": "Flowers have a color 🌼 and a smell.", "after": "Bees 🐝"},
        {"write": "The end.", "before": "They dance"},
        {"add": "It shows the way 🧭.", "to": "They dance"},
        {"change": "🐝 and", "to": "(🐝🐝) like"},
        {"change": " like", "to": ""},
        {"rewrite": "Flowers have", "as": "A flower 🌼 calls."},
        {"move": "The end.", "after": "They dance"},
        {"move": "They dance", "before": "A flower"},
        {"italic": "calls"},
        {"underline": "🌼"},
        {"delete": "A flower"},
    ))
    assert world.google.text(doc) == "Bees (🐝🐝) flowers\nThey dance. It shows the way 🧭.\nThe end.\n"
    assert world.google.docs[doc]["looks"] == [("italic", "calls"), ("underline", "🌼")]


def test_the_last_line_break_always_stays(world, doc):
    type_all(doc, steps({"write": "One.\nTwo."}, {"delete": "Two."}, {"delete": "One."}))
    assert world.google.text(doc) == "\n"


# Typing nothing twice, and nothing into a Doc that isn't ours any more

def test_an_edit_that_is_there_already_is_not_typed_again(world, doc):
    step, = steps({"write": "One."})
    assert type_edit(KEY, doc, step) == "typed"
    assert type_edit(KEY, doc, step) == "found"
    assert world.google.text(doc) == "One.\n"


def test_an_answer_that_got_lost(world, doc, monkeypatch):
    def lose_one_answer(method, address, *more):
        status, answer = world.send(method, address, *more)
        if address.endswith(":batchUpdate") and status == 200:
            return 0, {}
        return status, answer

    monkeypatch.setattr(outside, "send", lose_one_answer)
    # Google did type it. The second try is refused, because the Doc has changed, and then it is found.
    assert type_edit(KEY, doc, steps({"write": "One."})[0]) == "found"
    assert world.google.text(doc) == "One.\n"


def test_a_doc_that_somebody_changed(world, doc):
    first, second = steps({"write": "One."}, {"write": "Two."})
    type_edit(KEY, doc, first)
    world.google.type_by_hand(doc, B, "Hello! ")
    with pytest.raises(GoogleError, match="Somebody changed it"):
        type_edit(KEY, doc, second)
    assert world.google.text(doc) == "Hello! One.\n"


def test_a_doc_that_changes_between_reading_and_typing(world, doc, monkeypatch):
    def somebody_is_faster(method, address, *more):
        if address.endswith(":batchUpdate"):
            world.google.type_by_hand(doc, B, "Hello! ")
        return world.send(method, address, *more)

    monkeypatch.setattr(outside, "send", somebody_is_faster)
    with pytest.raises(GoogleError, match="Somebody changed it"):
        type_edit(KEY, doc, steps({"write": "One."})[0])
    assert world.google.text(doc) == "Hello! \n"


def test_a_doc_with_a_picture_in_it(world, doc, monkeypatch):
    document = {"revisionId": "1", "body": {"content": [
        {"endIndex": 1},
        {"endIndex": 7, "paragraph": {"elements": [{"inlineObjectElement": {}}, {"textRun": {"content": "One.\n"}}]}},
    ]}}
    monkeypatch.setattr(world.google, "as_document", lambda doc: document)
    with pytest.raises(GoogleError, match="isn't text"):
        read_doc(KEY, doc)


# When Google has a problem

def test_when_google_is_busy_it_asks_again(world, doc):
    world.google.trouble = [429, 503, 0]
    before = world.now()
    assert read_doc(KEY, doc)[0] == ""
    assert (world.now() - before).total_seconds() >= 2 + 5 + 15


def test_when_google_stays_busy_it_gives_up(world, doc):
    world.google.trouble = [503] * 100
    with pytest.raises(GoogleError, match="503"):
        read_doc(KEY, doc)
    assert len(world.google.trouble) == 94


def test_a_no_is_not_asked_again(world, doc):
    requests = len(world.requests)
    with pytest.raises(GoogleError, match="404 notFound"):
        read_doc(f"key of {B}", doc)
    assert len(world.requests) == requests + 1


# Files

def test_a_shared_doc_stays_closed_until_the_person_picks_it(world, doc):
    share_doc(KEY, doc, B)
    assert not can_edit(f"key of {B}", doc)
    world.google.allow(B, [doc])
    assert can_edit(f"key of {B}", doc)
    world.google.trouble = [403]
    assert not can_edit(f"key of {B}", doc)


def test_the_time_of_a_file_comes_late(world, doc):
    type_edit(KEY, doc, steps({"write": "One."})[0])
    assert not knows_newest_edit(KEY, doc)
    world.pause(world.google.late)
    assert knows_newest_edit(KEY, doc)


# Signing in

def test_it_only_asks_for_the_files_it_made(world, monkeypatch):
    asked = []
    monkeypatch.setattr(google_docs, "ask_in_browser",
                        lambda address: asked.append(address) or world.person_at_the_browser(address))
    first, second = make_doc(KEY, "Bees"), make_doc(KEY, "Owls")
    sign_in(SETTINGS, A)
    sign_in(SETTINGS, B, [first, second])
    plain, picking = [dict(parse_qsl(urlsplit(address).query)) for address in asked]
    assert plain["scope"] == picking["scope"] == DRIVE_FILE
    # Without these two Google gives no key that can be renewed.
    assert plain["access_type"] == "offline" and plain["prompt"] == "consent"
    assert "file_ids" not in plain
    assert picking["file_ids"] == f"{first},{second}" and picking["trigger_onepick"] == "true"


def test_the_key_of_an_account_is_renewed_after_an_hour(world):
    sign_in(SETTINGS, A)
    assert access_token(SETTINGS, A) == KEY
    requests = len(world.requests)
    world.pause(30 * 60)
    access_token(SETTINGS, A)
    assert len(world.requests) == requests
    world.pause(30 * 60)
    access_token(SETTINGS, A)
    assert len(world.requests) == requests + 1
    assert load_tokens()[A]["refresh_token"] == A


def test_an_account_that_has_to_sign_in(world):
    with pytest.raises(SignInNeeded, match="hasn't signed in here yet"):
        access_token(SETTINGS, A)
    sign_in(SETTINGS, A)
    world.google.ended = [A]
    world.pause(7 * 24 * 60 * 60)
    with pytest.raises(SignInNeeded, match="after 7 days"):
        access_token(SETTINGS, A)


@pytest.mark.parametrize("answer, problem", [
    ({"state": "of somebody else", "code": A}, "Nobody signed in"),
    ({"error": "access_denied"}, "Nobody signed in"),
    ({"code": B}, "not a@test.example"),
])
def test_a_sign_in_that_goes_wrong(world, monkeypatch, answer, problem):
    monkeypatch.setattr(google_docs, "ask_in_browser", lambda address: {**state_of(address), **answer})
    with pytest.raises(SignInNeeded, match=problem):
        sign_in(SETTINGS, A)
    assert load_tokens() == {}


def test_a_box_that_was_not_ticked(world, monkeypatch):
    monkeypatch.setattr(world.google, "give_token", lambda form: (200, {"access_token": KEY, "scope": "openid"}))
    with pytest.raises(SignInNeeded, match="not ticked"):
        sign_in(SETTINGS, A)


def state_of(address):
    return {"state": dict(parse_qsl(urlsplit(address).query))["state"]}


def test_the_browser_goes_to_google_and_comes_back(monkeypatch):
    """The one test with a real web server, on this computer only."""
    with socket.socket() as free:
        free.bind(("localhost", 0))
        monkeypatch.setattr(google_docs, "PORT", free.getsockname()[1])
    pages = []

    def browser(address):
        def visit():
            for path in ("/", "/favicon.ico", "/?state=s&code=4%2Fabc"):
                connection = HTTPConnection(address.removeprefix("http://"))
                connection.request("GET", path)
                pages.append(connection.getresponse().getheader("Location"))
        threading.Thread(target=visit).start()

    monkeypatch.setattr(google_docs.webbrowser, "open", browser)
    assert ask_in_browser("https://accounts.google.com/?ask=this") == {"state": "s", "code": "4/abc"}
    assert pages[:2] == ["https://accounts.google.com/?ask=this", None]


def test_nothing_secret_is_printed(world, capsys):
    sign_in(SETTINGS, A)
    printed = capsys.readouterr().out
    assert A in printed and "the-id" not in printed and "the-secret" not in printed and KEY not in printed
