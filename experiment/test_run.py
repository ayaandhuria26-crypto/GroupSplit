"""The whole real run, with a pretend Google, a pretend site and a clock that jumps."""
import json

import pytest

from experiment import outside, record, run, runlog
from experiment.example import END, INTRO, MIDDLE, example
from experiment.google_docs import signed_in_since
from experiment.practice import play
from experiment.pretend import Crash, World
from experiment.record import complete, load_records
from experiment.run import RunError, check, drop, finish, pick, play_day, setup, show_day, status
from experiment.website import SiteError
from scoring.report import make_report, read_copies

EMAILS = [f"{letter}@test.example" for letter in "abcd"]
SETTINGS = {"GOOGLE_CLIENT_ID": "the-id", "GOOGLE_CLIENT_SECRET": "the-secret", "CRON_SECRET": "the secret",
            "EXPERIMENT_ACCOUNTS": ",".join(EMAILS)}

# Several people in one turn, one person twice, looks only, and an emoji.
BUSY = example(id="98-busy", days=2, tasks=[
    {"id": "T1", "title": "Write", "owner": "A", "size": "Moderate", "writing": True, "minutes": 30, "due_day": 1, "done_day": 1},
    {"id": "T2", "title": "More", "owner": "B", "size": "Complex", "writing": True, "minutes": 40, "due_day": 1, "done_day": 2},
], days_script={
    "1": [[{"who": "A", "write": f"The river 🌊\n{INTRO}"}],
          [{"who": "B", "write": MIDDLE}, {"who": "C", "write": END}, {"who": "B", "change": "slowly", "to": "very slowly"}],
          [{"who": "D", "bold": "🌊"}]],
    "2": [[{"who": "D", "move": "At last", "before": "Rain falls"}, {"who": "A", "italic": "river 🌊"}]],
})


@pytest.fixture
def world(monkeypatch, tmp_path):
    return new_world(monkeypatch, tmp_path)


def new_world(monkeypatch, folder):
    world = World(EMAILS)
    world.take_over(monkeypatch, folder)
    monkeypatch.setattr("builtins.input", lambda question: "yes")
    return world


def play_all(world, scenarios):
    """Setup, every day on its own date, and finish."""
    setup(SETTINGS, scenarios)
    for _ in range(max(scenario["days"] for scenario in scenarios)):
        play_day(SETTINGS, scenarios)
        world.next_day()
    finish(SETTINGS, scenarios)


def saved_record(monkeypatch, scenario):
    monkeypatch.setattr(record, "load_scenarios", lambda: [scenario])
    saved, = load_records("site")
    return saved.project


def practice_record(scenario):
    letters = {member: member for member in scenario["members"]}
    return complete(scenario, {"members": letters, "project": play(scenario)})


def copies(project):
    return [(text, sorted(editors)) for text, editors in read_copies(project["files"][0])]


def printed(capsys):
    return capsys.readouterr().out


# From the beginning to the end

@pytest.mark.parametrize("scenario", [example(), BUSY], ids=["example", "busy"])
def test_the_site_ends_up_with_the_same_record_as_practice(world, monkeypatch, scenario):
    play_all(world, [scenario])
    site, practice = saved_record(monkeypatch, scenario), practice_record(scenario)
    assert site["members"] == ["A", "B", "C", "D"]
    assert copies(site) == copies(practice)
    assert site["days"][:scenario["days"]] == practice["days"]
    assert make_report(site)["shares"] == pytest.approx(make_report(practice)["shares"])
    assert runlog.lines("finished")[0]["differences"] == []


def test_nobody_types_before_the_site_has_looked(world):
    setup(SETTINGS, [BUSY])
    play_day(SETTINGS, [BUSY])
    project, = world.site.projects.values()
    first, second = project["copies"][:2]
    assert (first["text"], first["editors"]) == ("", ["before"])
    assert second["before"] == first["time"]


def test_turns_are_side_by_side_in_all_projects(world):
    setup(SETTINGS, [BUSY, example()])
    play_day(SETTINGS, [BUSY, example()])
    typed = [(line["scenario"], line["turn"]) for line in runlog.lines("edit")]
    assert typed == [("98-busy", 1), ("99-example", 1), ("98-busy", 2), ("98-busy", 2), ("98-busy", 2), ("98-busy", 3)]


def test_tasks_are_ticked_off_when_their_day_is_over(world):
    setup(SETTINGS, [example()])
    play_day(SETTINGS, [example()])
    project, = world.site.projects.values()
    tasks = {task["title"]: task for task in project["tasks"].values()}
    assert tasks["Start"]["finished"] > project["copies"][-1]["time"]
    assert tasks["Middle"]["finished"] is None


# After a crash

def test_a_crash_at_any_moment_changes_nothing(monkeypatch, tmp_path):
    """The laptop dies after request 1, then after request 2, and so on. Then the same command runs again."""
    world = new_world(monkeypatch, tmp_path / "without")
    play_all(world, [BUSY])
    wanted = copies(saved_record(monkeypatch, BUSY))

    for number in range(1, len(world.requests) + 1):
        world = new_world(monkeypatch, tmp_path / str(number))
        world.crash_after = number
        for command in (setup, play_day, play_day, finish):
            run_until_done(world, command)
            if command is play_day:
                world.next_day()
        assert world.google.text(runlog.doc_of(BUSY)) == wanted[-1][0] + "\n", number
        assert copies(saved_record(monkeypatch, BUSY)) == wanted, number
        assert runlog.lines("finished")[-1]["differences"] == [], number


def run_until_done(world, command):
    try:
        command(SETTINGS, [BUSY])
    except Crash:
        world.pause(60)
        try:
            command(SETTINGS, [BUSY])
        except RunError as problem:
            # It died after the last line in the log, so nothing was left to do.
            assert "no project to play right now" in str(problem)


def test_an_unfinished_turn_needs_the_same_projects_again(world):
    both = [BUSY, example()]
    setup(SETTINGS, both)
    world.google.late = 10_000  # Google's time doesn't move, so the runner gives up in turn 1
    with pytest.raises(RunError, match="Google still shows an old time for the Doc of 98-busy"):
        play_day(SETTINGS, both)
    with pytest.raises(RunError, match="The last turn isn't over. First run day for these together: 98-busy, 99-example"):
        play_day(SETTINGS, [BUSY])
    world.google.late = 80
    play_day(SETTINGS, both)
    assert runlog.days_played(BUSY) == runlog.days_played(example()) == 1


# When somebody changes a Doc

def test_the_runner_stops_when_somebody_else_typed(world):
    setup(SETTINGS, [example()])
    play_day(SETTINGS, [example()])
    world.next_day()
    doc = runlog.doc_of(example())
    world.google.type_by_hand(doc, EMAILS[2], "Hello! ")
    world.pause(200)
    with pytest.raises(SiteError, match="another text than the script for 99-example"):
        play_day(SETTINGS, [example()])
    assert world.google.text(doc) == f"Hello! {INTRO}\n"


def test_the_runner_stops_in_the_middle_of_a_turn_too(world, monkeypatch):
    setup(SETTINGS, [BUSY])
    doc = runlog.doc_of(BUSY)
    before = run.type_step

    def somebody_types_first(settings, scenario, step):
        if step["turn"] == 2 and step["who"] == "C":
            world.google.type_by_hand(doc, EMAILS[3], "Hello! ")
        before(settings, scenario, step)

    monkeypatch.setattr(run, "type_step", somebody_types_first)
    with pytest.raises(RunError, match="98-busy, day 1, turn 2: C writes .*\n.*Somebody changed it"):
        play_day(SETTINGS, [BUSY])


def test_giving_up_a_project_and_starting_it_again(world, monkeypatch):
    setup(SETTINGS, [example()])
    play_day(SETTINGS, [example()])
    world.google.type_by_hand(runlog.doc_of(example()), EMAILS[2], "Hello! ")
    drop([example()])
    assert not runlog.is_set_up(example()) and runlog.days_played(example()) == 0
    play_all(world, [example()])
    assert copies(saved_record(monkeypatch, example())) == copies(practice_record(example()))
    assert len(world.site.projects) == 2


def test_a_project_that_was_given_up_is_not_in_the_results(world, monkeypatch):
    play_all(world, [BUSY])
    monkeypatch.setattr(record, "load_scenarios", lambda: [BUSY])
    assert len(load_records("site")) == 1
    drop([BUSY])
    assert load_records("site") == []


# The calendar

def test_one_day_of_the_script_per_real_day(world, capsys):
    setup(SETTINGS, [example()])
    play_day(SETTINGS, [example()])
    with pytest.raises(RunError, match="no project to play right now"):
        play_day(SETTINGS, [example()])
    assert "day 1 was today, so day 2 is for tomorrow" in printed(capsys)


def test_days_on_which_nobody_started_the_runner(world, monkeypatch):
    setup(SETTINGS, [example()])
    project, = world.site.projects.values()
    assert project["due"] == "2027-01-14"
    for wait in (1, 3, 1, 1):  # days until the runner is started again
        play_day(SETTINGS, [example()])
        world.next_day(wait)
        if runlog.days_played(example()) == 3:
            assert project["due"] == "2027-01-16"
    finish(SETTINGS, [example()])

    site = saved_record(monkeypatch, example())
    # Days 1 and 2 stay where they were. Every date after them moved by two days, so only C is late, as in the script.
    assert [(task["owner"], task["due_date"], task["completed_day"]) for task in site["tasks"]] == [
        ("A", "2027-01-12", "2027-01-11"), ("B", "2027-01-12", "2027-01-12"),
        ("C", "2027-01-15", "2027-01-16"), ("D", "2027-01-16", "2027-01-16")]
    assert site["deadline"] == "2027-01-17T05:00:00.000Z"
    assert make_report(site)["shares"] == pytest.approx(make_report(practice_record(example()))["shares"])
    assert runlog.lines("finished")[0]["differences"] == []


# What the site saw differently

def test_google_names_only_the_last_of_several_people(world, monkeypatch, capsys):
    world.google.names_only_the_last = True
    play_all(world, [BUSY])
    # This is how good the site really is, so the project counts. But it is written down.
    assert copies(saved_record(monkeypatch, BUSY))[2][1] == ["B"]
    problems = runlog.lines("finished")[0]["differences"]
    assert "Copy 3, day 1: B and C typed, the site names B." in problems
    assert "Day 1: A, B, C, D worked, the site saw A, B, D." in problems
    assert "Not like the script: Copy 3, day 1" in printed(capsys)


def test_a_project_with_the_wrong_text_is_not_saved(world, capsys):
    setup(SETTINGS, [example()])
    for _ in range(4):
        play_day(SETTINGS, [example()])
        world.next_day()
    world.google.type_by_hand(runlog.doc_of(example()), EMAILS[2], "Hello! ")
    world.pause(200)
    world.site.look()
    finish(SETTINGS, [example()])
    assert "99-example: NOT saved" in printed(capsys)
    assert not (record.DATA / "records").exists()


def test_a_task_that_counts_as_late(world):
    setup(SETTINGS, [BUSY])
    play_day(SETTINGS, [BUSY])
    project, = world.site.projects.values()
    for task in project["tasks"].values():
        task["due"] = "2027-01-10"
    problem, = run.differences(BUSY, world.site.export(project))
    assert problem.startswith("The finished tasks are not the same")


def test_a_second_timer_is_noticed(world, monkeypatch):
    setup(SETTINGS, [example()])

    def pause_while_the_timer_runs(seconds):
        world.pause(seconds)
        world.site.look()

    monkeypatch.setattr(outside, "pause", pause_while_the_timer_runs)
    with pytest.raises(SiteError, match="npm run snapshots"):
        for _ in range(4):
            play_day(SETTINGS, [example()])
            world.next_day()


# Before anything is typed

def test_nothing_is_set_up_before_the_forms_are_signed(world, monkeypatch):
    answers = iter(["yes", "no"])
    monkeypatch.setattr("builtins.input", lambda question: next(answers))
    with pytest.raises(RunError, match="too early"):
        setup(SETTINGS, [example()])
    assert world.requests == [] and not runlog.LOG.exists()


def test_accounts_that_are_missing(world, capsys):
    world.site.has_drive = False
    two = {**SETTINGS, "EXPERIMENT_ACCOUNTS": ",".join(EMAILS[:2])}
    check(two, [example()])
    assert "a test account for C." in (text := printed(capsys)) and "connect Google Drive" in text
    with pytest.raises(RunError, match="a test account for D"):
        setup(two, [example()])
    assert world.google.docs == {}


def test_a_site_that_is_not_running(world):
    world.site.is_down = True
    with pytest.raises(SiteError, match="npm run dev"):
        check(SETTINGS, [example()])


def test_docs_that_were_not_ticked(world, monkeypatch):
    monkeypatch.setattr(world.google, "allow", lambda email, docs: None)
    with pytest.raises(RunError, match="B still can't change the Docs of 99-example"):
        setup(SETTINGS, [example()])


def test_setting_up_twice_makes_nothing_twice(world):
    setup(SETTINGS, [example()])
    setup(SETTINGS, [example(), BUSY])
    assert len(world.google.docs) == len(world.site.projects) == 2


def test_an_old_sign_in_is_not_good_enough_for_new_projects(world):
    setup(SETTINGS, [example()])
    world.next_day(2)
    setup(SETTINGS, [example(), BUSY])
    assert {signed_in_since(email).day for email in EMAILS} == {13}


def test_a_sign_in_that_ended_stops_the_day_before_anybody_types(world):
    setup(SETTINGS, [example()])
    world.next_day()
    world.google.ended = [EMAILS[3]]
    with pytest.raises(run.SignInNeeded, match="d@test.example has ended"):
        play_day(SETTINGS, [example()])
    assert runlog.lines("edit") == []


def test_a_scenario_that_changed_after_setup(world):
    setup(SETTINGS, [example()])
    with pytest.raises(RunError, match="99-example was changed after setup"):
        play_day(SETTINGS, [example(title="Another title")])


# The commands that need no settings

def test_a_dry_run_and_the_status_ask_nobody(world, capsys):
    show_day([BUSY])
    text = printed(capsys)
    assert 'turn 2: B writes "The streams meet and become a river that …"' in text
    assert 'turn 3: D makes bold "🌊"' in text
    assert "then A ticks off: Write" in text
    status([BUSY])
    assert "98-busy: not set up yet" in printed(capsys)
    assert world.requests == [] and not runlog.LOG.exists()


def test_picking_scenarios_by_number():
    scenarios = [example(id="01-one"), example(id="02-two"), example(id="03-three")]
    assert pick(scenarios, []) == scenarios
    assert pick(scenarios, ["03", "01-one"]) == [scenarios[0], scenarios[2]]
    with pytest.raises(RunError, match="no scenario 04, x"):
        pick(scenarios, ["04", "01", "x"])


def test_a_broken_line_in_the_log(world):
    runlog.write("confirmed")
    with open(runlog.LOG, "a", encoding="utf-8") as file:
        file.write(json.dumps({"what": "edit"})[:8])
    with pytest.raises(runlog.LogError, match="Delete that line"):
        runlog.read_log()
