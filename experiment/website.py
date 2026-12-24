"""Everything the runner asks the GroupSplit site on this laptop, and checking what the site recorded."""
import os
from datetime import datetime, timedelta
from uuid import NAMESPACE_URL, uuid5

from experiment import outside
from experiment.practice import play
from experiment.runlog import days_played, doc_of, lines, real_dates, write
from scoring.report import read_copies

SITE = os.environ.get("SITE_URL", "http://localhost:3000")
BETWEEN_LOOKS = 105  # seconds. The site looks at a Doc at most every 100 seconds.
MOST_LOOKS = 4  # how often to let the site look again when it doesn't have the newest text


class SiteError(Exception):
    """The site said no or gave no answer, explained in words."""


def ask_site(settings, method, path, data=None):
    """The one door to the site."""
    status, answer = outside.send(method, SITE + path, settings["CRON_SECRET"], data)
    if status == 200:
        return answer
    if status == 0:
        raise SiteError(f"The site doesn't answer at {SITE}. Start it with: npm run dev")
    if status == 401:
        raise SiteError("The site has another CRON_SECRET than this program. Start the site again.")
    if status == 404:
        raise SiteError("The site knows nothing about this. It has to run with npm run dev, and it only reads "
                        "EXPERIMENT_ACCOUNTS when it starts.")
    raise SiteError(f"The site said no: {answer.get('error', status)} The window it runs in says more.")


# Making and changing a project

def site_id(scenario, task=""):
    """The id of the project on the site, or of one of its tasks.

    It is worked out from the id of the Doc, so it is the same every time. Asking the site twice
    for the same project never makes a second one.
    """
    return str(uuid5(NAMESPACE_URL, f"{doc_of(scenario)}/{task}"))


def dates_from(scenario, day, today):
    """The date of every day of the script when this day is played today.

    Days that were played keep their real date. The others follow today one by one, so a day on
    which nobody started the runner moves everything after it.
    """
    dates = {}
    for number in range(1, scenario["days"] + 1):
        later = datetime.fromisoformat(today) + timedelta(days=number - day)
        dates[number] = later.date().isoformat()
    return {**dates, **real_dates(scenario)}


def make_project(settings, scenario, people, today):
    dates = dates_from(scenario, 1, today)
    ask_site(settings, "POST", "/api/experiment/projects", {
        "id": site_id(scenario),
        "name": scenario["title"],
        "due": dates[scenario["days"]],
        "members": [people[member] for member in scenario["members"]],
        "tasks": [{
            "id": site_id(scenario, task["id"]),
            "title": task["title"],
            "owner": people[task["owner"]],
            "size": task["size"],
            "due": dates[task["due_day"]],
        } for task in scenario["tasks"]],
        "doc": {"id": doc_of(scenario), "title": scenario["title"]},
    })


def update_tasks(settings, scenario, dates, day):
    """Gives the site the right due dates, and ticks off every task that is done by the end of this day."""
    ask_site(settings, "PATCH", f"/api/experiment/projects/{site_id(scenario)}", {
        "due": dates[scenario["days"]],
        "tasks": [{
            "id": site_id(scenario, task["id"]),
            "due": dates[task["due_day"]],
            "done": task["done_day"] is not None and task["done_day"] <= day,
        } for task in scenario["tasks"]],
    })


def export(settings, scenario):
    """What the site recorded about this project, ready for the scoring."""
    return ask_site(settings, "GET", f"/api/experiment/projects/{site_id(scenario)}")["project"]


# Letting the site look at the Docs

def wait_for_next_look():
    earlier = lines("look")[-1:]
    if earlier:
        since = outside.now() - datetime.fromisoformat(earlier[0]["time"])
        outside.pause(max(0, BETWEEN_LOOKS - since.total_seconds()))


def let_it_look(settings):
    """Asks the site to look at the Docs until none is left. Gives back how many it looked at."""
    checked = saved = 0
    answer = ask_site(settings, "POST", "/api/jobs/snapshots")
    while answer["checked"] > 0:
        checked += answer["checked"]
        saved += answer["saved"]
        answer = ask_site(settings, "POST", "/api/jobs/snapshots")
    write("look", checked=checked, saved=saved)
    return checked


def newest_text(project):
    """The text of the last copy the site has saved, or None if it has never looked."""
    copies = read_copies(project["files"][0])
    return copies[-1][0] if copies else None


def look_until_saved(settings, texts):
    """Lets the site look until it has the newest text of every Doc.

    texts is a list of scenarios, each with the text it should have now.
    """
    for _ in range(MOST_LOOKS):
        wait_for_next_look()
        checked = let_it_look(settings)
        behind = [scenario["id"] for scenario, text in texts
                  if newest_text(export(settings, scenario)) != text.rstrip()]
        if checked >= len(texts) and not behind:
            return
        print("  The site hasn't seen everything yet. It looks again in two minutes.")

    if checked < len(texts):
        raise SiteError("Something else lets the site look too, probably npm run snapshots. Stop that, and run day again.")
    raise SiteError(f"The site has another text than the script for {', '.join(behind)}. Either it can't read the Doc "
                    "(then its own window says why), or somebody changed the Doc.")


# Comparing with the script
# The practice player says what the site should have recorded.

def differences(scenario, project):
    """What the site recorded differently from the script, as sentences. Only about the days that are over."""
    practice = play(scenario)
    script_days = practice["days"][:days_played(scenario)]
    dates = real_dates(scenario)
    letters = dict(zip(project["members"], scenario["members"]))

    wanted = [copy for copy in read_copies_with_days(practice) if copy["day"] in script_days]
    found = read_copies_with_days(project)
    problems = []

    if [copy["text"] for copy in wanted] != [copy["text"] for copy in found]:
        problems.append(f"The site saved {len(found)} copies, and by the script there are {len(wanted)}. "
                        "The texts are not all the same.")
    else:
        for number, (script, site) in enumerate(zip(wanted, found), start=1):
            typed = sorted(script["editors"])
            named = sorted(letters.get(person, person) for person in site["editors"])
            if typed != named:
                day = script_days.index(script["day"]) + 1
                problems.append(f"Copy {number}, day {day}: {' and '.join(typed)} typed, the site names {' and '.join(named)}.")

    for day, script_day in enumerate(script_days, start=1):
        worked = who_worked(practice, script_day)
        seen = {letters.get(person, person) for person in who_worked(project, dates[day])}
        if worked != seen:
            problems.append(f"Day {day}: {', '.join(sorted(worked)) or 'nobody'} worked, "
                            f"the site saw {', '.join(sorted(seen)) or 'nobody'}.")

    if finished_tasks(practice, script_days, letters) != finished_tasks(project, dates.values(), letters):
        problems.append("The finished tasks are not the same, or not all of them are in time or late as in the script.")
    return problems


def read_copies_with_days(project):
    file, = project["files"]
    return [{"text": text, "editors": editors, "day": copy["day"]}
            for (text, editors), copy in zip(read_copies(file), file["copies"])]


def finished_tasks(project, days, letters):
    """Whose tasks were finished on these days, and whether they were late."""
    return sorted((letters.get(task["owner"], task["owner"]), task["complexity"], task["agreed"],
                   task["completed_day"] > task["due_date"])
                  for task in project["tasks"] if task["completed_day"] in days)


def who_worked(project, day):
    return {event["user"] for event in project["events"] if event["day"] == day and event["type"] != "before_tracking"}
