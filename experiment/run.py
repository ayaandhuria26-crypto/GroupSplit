"""Plays the scenarios for real: the test accounts type into real Docs, and the site watches.

README.md explains every step, and what has to be signed before the first one.

    .venv/Scripts/python.exe -m experiment.run check            what is ready and what is missing
    .venv/Scripts/python.exe -m experiment.run setup 01 02      signs in, makes the Docs and the projects
    .venv/Scripts/python.exe -m experiment.run day --dry-run    shows what the next day will be, without doing it
    .venv/Scripts/python.exe -m experiment.run day              plays the next day of every project
    .venv/Scripts/python.exe -m experiment.run finish           saves the records for compare.py
    .venv/Scripts/python.exe -m experiment.run status           where every project is
    .venv/Scripts/python.exe -m experiment.run drop 03          gives up a project that went wrong

Every command can be for some scenarios only, by their numbers. When something goes wrong, start the
same command again: the log (runlog.py) says what is done, and it goes on from there.
"""
import argparse
import sys
from datetime import timedelta

from experiment import google_docs, outside
from experiment.edits import go_through, kind_of
from experiment.google_docs import GoogleError, SignInNeeded
from experiment.record import RecordError, records_folder, save_record
from experiment.runlog import (LogError, days_played, doc_of, is_played, is_saved, is_set_up, lines, open_turn,
                               real_dates, story, write)
from experiment.scenario import MOST_TURNS, ScenarioError, fingerprint, load_scenarios
from experiment.settings import SettingsError, accounts, load_settings
from experiment.website import (SiteError, ask_site, dates_from, differences, export, look_until_saved,
                                make_project, newest_text, update_tasks)

QUESTIONS = [
    "Is the research plan approved, and are all the forms signed?",
    "Is the plan locked: scenarios, rules, answer keys and formulas, with a date somebody else can check?",
]
FRESH = timedelta(days=1)  # an older sign-in could end in the middle of the projects
SETTLE = 5  # seconds until Google has an edit in its list
BETWEEN_WAITS = 10  # seconds until asking again whether Google's time has caught up
MOST_WAITS = 30  # so five minutes at most

DOES = {
    "write": "writes", "paste": "pastes", "add": "adds", "change": "changes", "rewrite": "rewrites", "move": "moves",
    "delete": "deletes the paragraph with", "bold": "makes bold", "italic": "makes italic", "underline": "underlines",
}


class RunError(Exception):
    """Why the runner stops, explained in words."""


def pick(scenarios, wanted):
    """The scenarios with these numbers or ids, or all of them."""
    names = {name: scenario for scenario in scenarios for name in (scenario["id"], scenario["id"].split("-")[0])}
    unknown = [name for name in wanted if name not in names]
    if unknown:
        raise RunError(f"There is no scenario {', '.join(unknown)}.")
    chosen = [names[name]["id"] for name in wanted]
    return [scenario for scenario in scenarios if not wanted or scenario["id"] in chosen]


# check

def missing_accounts(settings, scenarios):
    """Everything about the test accounts that Ayaan still has to do, as sentences."""
    people = accounts(settings)
    group = max((scenario["members"] for scenario in scenarios), key=len)
    problems = [f"EXPERIMENT_ACCOUNTS needs a test account for {member}." for member in group if member not in people]

    on_site = ask_site(settings, "GET", "/api/experiment")["accounts"]
    signed_in = [person["email"] for person in on_site if person["signedIn"]]
    with_drive = [person["email"] for person in on_site if person["driveConnected"]]
    for member in group:
        if member in people and people[member] not in signed_in:
            problems.append(f"{member} ({people[member]}) has to sign in to the site once.")
    if people["A"] not in with_drive:
        problems.append(f"A ({people['A']}) has to connect Google Drive on the site.")
    return problems


def check(settings, scenarios):
    problems = missing_accounts(settings, scenarios)
    print("The settings are there and the site answers.")
    for problem in problems:
        print(f"  {problem}")
    print("Do these things first, then run check again." if problems else "The accounts are ready. Next: setup.")


# setup

def confirm():
    """Nothing runs for real before the forms are signed and the plan is locked (SPEC.md, section 18)."""
    if lines("confirmed"):
        return
    for question in QUESTIONS:
        if input(f"{question} Type yes or no: ").strip().lower() != "yes":
            raise RunError("Then it is too early. Nothing was set up. Practice is always fine.")
    write("confirmed", questions=QUESTIONS)


def has_fresh_sign_in(settings, email):
    since = google_docs.signed_in_since(email)
    if since is None or outside.now() - since > FRESH:
        return False
    try:
        google_docs.access_token(settings, email)
    except SignInNeeded:
        return False
    return True


def make_docs(settings, scenario, people):
    """A makes the Doc and shares it with the others, one after another, because Google doesn't like it all at once."""
    token = google_docs.access_token(settings, people["A"])
    if not story(scenario, "doc"):
        doc = google_docs.make_doc(token, scenario["title"])
        write("doc", scenario=scenario["id"], doc=doc, fingerprint=fingerprint(scenario))
    for member in scenario["members"]:
        if member != "A" and not story(scenario, "shared", who=member):
            google_docs.share_doc(token, doc_of(scenario), people[member])
            write("shared", scenario=scenario["id"], who=member)


def closed_docs(settings, email, scenarios):
    """The scenarios whose Docs this account hasn't allowed us to change yet."""
    token = google_docs.access_token(settings, email)
    return [scenario for scenario in scenarios if not google_docs.can_edit(token, doc_of(scenario))]


def allow_docs(settings, member, email, scenarios):
    """Lets a teammate sign in and pick the Docs. A Doc that is only shared with them stays closed for a program."""
    if has_fresh_sign_in(settings, email) and not closed_docs(settings, email, scenarios):
        return
    print(f"{member} picks the Docs now, {len(scenarios)} in all. Tick every one on Google's page.")
    google_docs.sign_in(settings, email, [doc_of(scenario) for scenario in scenarios])
    closed = closed_docs(settings, email, scenarios)
    if closed:
        raise RunError(f"{member} still can't change the Docs of {', '.join(scenario['id'] for scenario in closed)}. "
                       "Run setup again and tick every Doc.")


def setup(settings, scenarios):
    confirm()
    problems = missing_accounts(settings, scenarios)
    if problems:
        raise RunError("\n".join(["Not everything is ready:", *problems]))
    for scenario in scenarios:
        check_unchanged(scenario)

    people = accounts(settings)
    if not has_fresh_sign_in(settings, people["A"]):
        google_docs.sign_in(settings, people["A"])
    for scenario in scenarios:
        print(f"{scenario['id']}: the Doc")
        make_docs(settings, scenario, people)
    for member, email in people.items():
        theirs = [scenario for scenario in scenarios if member in scenario["members"]]
        if member != "A" and theirs:
            allow_docs(settings, member, email, theirs)

    today = ask_site(settings, "GET", "/api/experiment")["today"]
    for scenario in scenarios:
        if not is_set_up(scenario):
            make_project(settings, scenario, people, today)
            write("project", scenario=scenario["id"])
    print("Everything is set up. Next, still today: day")


def check_unchanged(scenario):
    """The scenario has to stay as it was when its Doc was made."""
    if any(line["fingerprint"] != fingerprint(scenario) for line in story(scenario, "doc")):
        raise RunError(f"{scenario['id']} was changed after setup. Put its files back as they were.")


# day

def next_day(scenario):
    """The day that is played now. It counts up when a day is over."""
    return days_played(scenario) + 1


def turns_today(scenario):
    """The edits of this day by turn, like {1: [edit], 2: [edit, edit]}."""
    turns = {}
    for step in go_through(scenario["days_script"]):
        if step["day"] == next_day(scenario):
            turns.setdefault(step["turn"], []).append(step)
    return turns


def text_so_far(scenario):
    """The text after the last turn that is saved on the site."""
    text = ""
    for step in go_through(scenario["days_script"]):
        if step["day"] < next_day(scenario) or is_saved(scenario, step["day"], step["turn"]):
            text = step["after"]
    return text


def can_play(scenario, today):
    """Whether there is a day to play today. If not, says why."""
    day = next_day(scenario)
    if is_played(scenario):
        print(f"{scenario['id']}: every day is played. Next: finish")
        return False
    if day > 1 and real_dates(scenario)[day - 1] >= today:
        print(f"{scenario['id']}: day {day - 1} was today, so day {day} is for tomorrow.")
        return False
    return True


def play_day(settings, scenarios):
    """The next day of every project, side by side: turn 1 in all of them, then turn 2, and so on."""
    today = ask_site(settings, "GET", "/api/experiment")["today"]
    playing = [scenario for scenario in scenarios if is_set_up(scenario) and can_play(scenario, today)]
    if not playing:
        raise RunError("There is no project to play right now. status shows where they are.")
    for scenario in playing:
        check_unchanged(scenario)
    # A sign-in that has ended should stop the day before anybody types.
    for member in max((scenario["members"] for scenario in playing), key=len):
        google_docs.access_token(settings, accounts(settings)[member])

    names = [scenario["id"] for scenario in playing]
    if not set(open_turn()) <= set(names):
        raise RunError(f"The last turn isn't over. First run day for these together: {', '.join(open_turn())}")

    for scenario in playing:
        begin_day(settings, scenario, today)
    if not open_turn():
        print("The site looks at the Docs before anybody types.")
        look_until_saved(settings, [(scenario, text_so_far(scenario)) for scenario in playing])

    for turn in range(1, MOST_TURNS + 1):
        play_turn(settings, turn, [scenario for scenario in playing
                                   if turn in turns_today(scenario) and not is_saved(scenario, next_day(scenario), turn)])
    for scenario in playing:
        end_day(settings, scenario, today)


def begin_day(settings, scenario, today):
    day = next_day(scenario)
    if real_dates(scenario).get(day) != today:
        if day in real_dates(scenario):
            print(f"{scenario['id']}: day {day} began on another date and goes on today. Write that down for the paper.")
        write("day", scenario=scenario["id"], day=day, date=today)
    update_tasks(settings, scenario, dates_from(scenario, day, today), day - 1)


def play_turn(settings, turn, scenarios):
    """Everybody types what they type in this turn, in every project. Then the site looks once."""
    if not scenarios:
        return
    print(f"Turn {turn}")
    if not open_turn():
        write("turn", turn=turn, scenarios=[scenario["id"] for scenario in scenarios])

    for scenario in scenarios:
        for step in turns_today(scenario)[turn]:
            type_step(settings, scenario, step)
    wait_for_google(settings, scenarios)
    look_until_saved(settings, [(scenario, turns_today(scenario)[turn][-1]["after"]) for scenario in scenarios])
    for scenario in scenarios:
        write("saved", scenario=scenario["id"], day=next_day(scenario), turn=turn)


def type_step(settings, scenario, step):
    where = {name: step[name] for name in ("day", "turn", "number", "who")}
    if story(scenario, "edit", **where):
        return
    token = google_docs.access_token(settings, accounts(settings)[step["who"]])
    try:
        result = google_docs.type_edit(token, doc_of(scenario), step)
    except GoogleError as problem:
        raise RunError(f"{scenario['id']}, day {step['day']}, turn {step['turn']}: {in_words(step)}\n{problem}")
    write("edit", scenario=scenario["id"], **where, result=result)
    print(f"  {scenario['id']}: {in_words(step)}")


def wait_for_google(settings, scenarios):
    """The site only reads a Doc again when its time at Google has moved, and that can take over a minute."""
    outside.pause(SETTLE)
    token = google_docs.access_token(settings, accounts(settings)["A"])
    for scenario in scenarios:
        waits = 0
        while not google_docs.knows_newest_edit(token, doc_of(scenario)):
            if waits == MOST_WAITS:
                raise RunError(f"Google still shows an old time for the Doc of {scenario['id']}. Run day again in a few minutes.")
            outside.pause(BETWEEN_WAITS)
            waits += 1


def end_day(settings, scenario, today):
    """Ticks off the tasks that are done now, and says what the site saw differently."""
    day = next_day(scenario)
    update_tasks(settings, scenario, dates_from(scenario, day, today), day)
    write("over", scenario=scenario["id"], day=day)
    print(f"{scenario['id']}: day {day} of {scenario['days']} is over.")
    show_differences(differences(scenario, export(settings, scenario)))


def show_differences(problems):
    for problem in problems:
        print(f"  Not like the script: {problem}")


# day --dry-run

def in_words(step):
    """One edit as a short sentence, like: B writes "The streams meet and become a river that …" """
    kind = kind_of(step["edit"])
    words = step["edit"][kind].split()
    dots = " …" if len(words) > 8 else ""
    return f'{step["who"]} {DOES[kind]} "{" ".join(words[:8])}{dots}"'


def show_day(scenarios):
    """The next day of every project, only on the screen. Needs no settings, no site and no Google."""
    print("Dry run: nobody types, and nothing is saved.")
    most = 0
    for scenario in scenarios:
        if is_played(scenario):
            continue
        day = next_day(scenario)
        turns = turns_today(scenario)
        most = max(most, len(turns))
        print(f"\n{scenario['id']}, day {day} of {scenario['days']}")
        for turn in turns:
            for step in turns[turn]:
                print(f"  turn {turn}: {in_words(step)}")
        for task in scenario["tasks"]:
            if task["done_day"] == day:
                print(f"  then {task['owner']} ticks off: {task['title']}")
    print(f"\nThe longest has {most} turns. With 3 minutes for each, that is about {3 * (most + 1)} minutes.")


# finish

def finish(settings, scenarios):
    """Saves what the site recorded about every project that is over, for compare.py."""
    done = [scenario for scenario in scenarios if is_set_up(scenario) and is_played(scenario)]
    if not done:
        raise RunError("No project is over yet. status shows where they are.")
    for scenario in done:
        check_unchanged(scenario)
        project = export(settings, scenario)
        if newest_text(project) != text_so_far(scenario).rstrip():
            print(f"{scenario['id']}: NOT saved, because the last text on the site is not the text of the script.")
            continue

        # What the site saw differently is a result, not a reason to leave a project out.
        problems = differences(scenario, project)
        save_record(scenario, "site", dict(zip(scenario["members"], project["members"])), project)
        write("finished", scenario=scenario["id"], differences=problems)
        print(f"{scenario['id']}: saved.")
        show_differences(problems)


# status and drop

def status(scenarios):
    for scenario in scenarios:
        played = days_played(scenario)
        if story(scenario, "finished"):
            where = "saved. Next: compare.py"
        elif not is_set_up(scenario):
            where = "setup has started, but isn't done" if story(scenario, "doc") else "not set up yet"
        elif is_played(scenario):
            where = "every day is played. Next: finish"
        elif played:
            where = f"day {played} of {scenario['days']} is over, played on {real_dates(scenario)[played]}"
        else:
            where = f"set up, {scenario['days']} days to play"
        print(f"{scenario['id']}: {where}")
    if open_turn():
        print(f"The last turn isn't over in {', '.join(open_turn())}. Next: day")


def drop(scenarios):
    """Forgets these projects. A record that was saved gets another name, so compare.py doesn't count it."""
    for scenario in scenarios:
        saved = records_folder("site") / f"{scenario['id']}.json"
        if saved.exists():
            saved.replace(saved.with_suffix(".dropped"))
        write("dropped", scenario=scenario["id"])
        print(f"{scenario['id']} is given up. setup makes a new Doc and a new project for it. The old ones stay "
              "where they are.")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description="Plays the scenarios for real, with the test accounts")
    parser.add_argument("command", choices=["check", "setup", "day", "finish", "status", "drop"])
    parser.add_argument("scenarios", nargs="*", help="numbers like 01 02, or nothing for all")
    parser.add_argument("--dry-run", action="store_true", help="only show what day would do")
    chosen = parser.parse_args()

    try:
        scenarios = pick(load_scenarios(), chosen.scenarios)
        if chosen.command == "status":
            status(scenarios)
        elif chosen.command == "drop":
            if not chosen.scenarios:
                raise RunError("Say which project to give up, like: drop 03")
            drop(scenarios)
        elif chosen.command == "day" and chosen.dry_run:
            show_day(scenarios)
        else:
            command = {"check": check, "setup": setup, "day": play_day, "finish": finish}[chosen.command]
            command(load_settings(), scenarios)
    except (GoogleError, LogError, RecordError, RunError, ScenarioError, SettingsError, SiteError) as problem:
        raise SystemExit(str(problem))
    except KeyboardInterrupt:
        raise SystemExit("\nStopped. Run the same command again, and it goes on from here.")


if __name__ == "__main__":
    main()
