# Experiment 1: the scripted projects

GroupSplit says who did how much of a group project. This folder checks how close it gets. It plays 24 made-up group projects in which the true split is known, because it is written down before anybody types. Then it compares that split with what the site measured. The plan behind it is in `SPEC.md`, section 13.

> **Nothing runs for real before the forms are signed and the plan is locked** (`SPEC.md`, section 18). `setup` asks you about both and stops if one is missing. Practice is always fine, because it touches neither Google nor the site.

Run every command in the project folder (`C:\Ayaan Dhuria\GroupSplit`).

## Practice

```
.venv/Scripts/python.exe -m experiment.scenario                     checks every scenario file
.venv/Scripts/python.exe -m experiment.practice                     plays all of them in two seconds
.venv/Scripts/python.exe -m experiment.practice 03-one-big-paste    plays one, and shows who wrote what
.venv/Scripts/python.exe -m experiment.compare practice             the tables, with practice numbers
.venv/Scripts/python.exe -m experiment.stats practice               the t-test and the weights, with practice numbers
.venv/Scripts/python.exe -m experiment.run day --dry-run            what the real run would type on day 1
```

Practice numbers show that the programs work. They are never results, and no scenario or weight may be changed because of them.

## The files

| File | What it does |
|---|---|
| `scenarios/`, `texts/` | the 24 projects, and the paragraphs that get typed |
| `scenario.py`, `edits.py`, `rules.py` | check a scenario, work out its edits, make up ratings and communication by fixed rules |
| `practice.py` | plays without Google and without the site |
| `run.py` | the real run, with `google_docs.py` (Google), `website.py` (the site), `runlog.py` (its memory) and `settings.py` |
| `outside.py` | sending, the time and waiting. The tests replace these three with `pretend.py` |
| `record.py` | saves and loads what was recorded about a project |
| `keys.py`, `keys/` | the two answer keys, and how the raters work |
| `errors.py`, `compare.py` | how far off every method is |
| `stats.py` | whether a difference could be luck, whether the raters agree, and which weights are best. It needs `scipy` and `pandas` (`pip install scipy pandas`) |

## Writing a scenario

Copy a file in `scenarios/`, give it a new number, and run `experiment.scenario`. It names the line of every mistake. A scenario has:

- `id` (the same as the file name), `title`, `about`, `half` (`"first"` picks the weights, `"second"` tests them)
- `days`: 1 to 6, because Google ends the sign-ins after 7 days
- `members`: `A`, `B`, `C` and so on, 3 to 5 people, each with a sentence about them
- `tasks`: who does what, its `size` (Simple, Moderate, Complex), the `minutes` it took, `due_day`, and `done_day` (`null` if it was never finished). Work that isn't writing (`"writing": false`) needs `made`, a sentence about what exists now, so the raters have something to judge. The minutes are the effort key.
- `ratings` and `communication`: one rule for each person. `rules.py` lists them.
- `days_script`: the edits, by day, then by turn. Edits in the same turn happen at the same time.

```json
"days_script": {
  "1": [ [{ "who": "A", "write": ["@bees/title", "@bees/intro"] }] ],
  "2": [ [{ "who": "B", "write": "They dance.", "after": "find flowers" }, { "who": "D", "bold": "Bees" }],
         [{ "who": "C", "change": "find", "to": "look for" }] ]
}
```

Day 2 has two turns. B and D work at the same time in the first one, and C comes after them.

| Edit | What happens |
|---|---|
| `"write": "text"` | types a new paragraph at the end. Several paragraphs are a list: `["First.", "Second."]` |
| `"paste": "text"` | the same, but all at once, so it may be long |
| `"write"` or `"paste"` with `"after": "words"` or `"before": "words"` | puts it next to the paragraph with these words |
| `"add": "text", "to": "words"` | goes on writing at the end of the paragraph with these words |
| `"change": "old words", "to": "new words"` | replaces words. `""` takes them out |
| `"rewrite": "words", "as": "text"` | replaces the whole paragraph with these words in it |
| `"move": "words", "after": "words"` (or `before`) | moves a paragraph |
| `"delete": "words"` | takes out a paragraph |
| `"bold"`, `"italic"`, `"underline": "words"` | changes only how the words look |

- Words you quote have to be in the text exactly once at that moment. If they are there twice, quote a few more.
- `@bees/intro` takes the paragraph called `[intro]` from `texts/bees.txt`.
- Nobody types more than 80 words in one turn, because a turn is about two minutes. Pasting has no limit. A day has at most 10 turns.

Write everything yourself, and never use the text of a real student. After the plan is locked, no scenario may change.

## The real run

One day of the script is played on one real day. All projects are played side by side, turn by turn. The runner types as the test accounts, and after every turn it lets the site look at the Docs. A turn takes about three minutes, so a day takes about 15 minutes, and 25 with scenario 17.

You can do all 24 at once, or some now and some next week: `setup 01 02 03` only takes these. If you name none, a command is for all of them.

### Once, before the first run

1. **Forms and plan.** Everything in `SPEC.md`, section 18, is signed, and the plan is locked with a date.
2. **Accounts.** Make 4 test Google accounts, and a fifth one for scenario 21. In the [Google Cloud console](https://console.cloud.google.com), open **Google Auth Platform**, then **Audience**, and add them as test users.
3. **Return address.** In the console, open **Clients**, then the web client of GroupSplit. Under **Authorized redirect URIs**, add `http://localhost:8765` and save.
4. **Settings.** Add one line to `.env.local`, with your own test accounts. The first one is A, then B, and so on:
   ```
   EXPERIMENT_ACCOUNTS=first@gmail.com,second@gmail.com,third@gmail.com,fourth@gmail.com,fifth@gmail.com
   ```
   The runner also takes `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `CRON_SECRET` from there. It reads nothing else from that file and never shows a value.
5. **Database.** All migrations have to be loaded, also `20261224000000_report_and_submission.sql`.

### On the first day

1. Start the site with `npm run dev`, and leave that window open. Don't run `npm run snapshots`. If the site is already online, turn off its job in the Supabase SQL Editor: `select cron.unschedule('take-snapshots');`. Two timers would cut the turns in pieces.
2. Open `http://localhost:3000` and sign in once with each test account. As A, also press **Connect** for Google Drive on the Connectors page. If it says **Reconnect**, press that, so that it lasts the whole week.
3. In a second window, see if anything is missing:
   ```
   .venv/Scripts/python.exe -m experiment.run check
   ```
4. Set everything up:
   ```
   .venv/Scripts/python.exe -m experiment.run setup
   ```
   It asks about the forms and the plan. Then the browser opens Google's page for one account after the other. Sign in with the account it names. From B on, Google also shows the Docs: tick **all** of them. If the page opens in the wrong browser window, open `http://localhost:8765` in the right one.
5. Play day 1, still on the same day:
   ```
   .venv/Scripts/python.exe -m experiment.run day
   ```

### On every other day

1. Plug in the laptop and turn off sleep. Start the site with `npm run dev`.
2. Run `experiment.run day`. Start before 10 in the evening: work that is ticked off after midnight counts for the next day.
3. Read the end of what it prints. "Not like the script" means that the site saw something else than what was typed.

If you miss a day, just go on the day after. The runner moves all later due dates. But each project has to be over within 7 days, because then the sign-ins end.

Nobody may type in these Docs, not even one letter.

### When all days are played

```
.venv/Scripts/python.exe -m experiment.run finish       saves the records
.venv/Scripts/python.exe -m experiment.compare site     makes the tables
.venv/Scripts/python.exe -m experiment.stats site       the statistics
```

`finish` first compares the last text on the site with the script. If they are different, that project isn't saved. If only the names are different, for example because Google named one person and two were typing, it is saved, and the difference is written down. That is a mistake the site really makes, so leaving the project out would make the site look better than it is.

### When something goes wrong

Run the same command again. The log knows what is done, and the runner reads every Doc before it types, so nothing is typed twice.

| It says | What to do |
|---|---|
| The site doesn't answer | Start it with `npm run dev`. |
| The sign-in of … has ended | Run `setup` again. Everybody signs in once more, and nothing else is made twice. Then run `day`. |
| The text in the Doc is not the text of the script | Somebody changed the Doc. Undo that in the Doc (version history), wait two minutes, and run `day` again. If that can't be done, give the project up with `drop 03`, and `setup 03` starts it from the beginning. Write down in the paper that you did. |
| Something else lets the site look too | Stop `npm run snapshots`, or the job of the online site. |
| The site has another text than the script | Look at the window of the site. If it says something about Google, A has to connect Google Drive again on the Connectors page. If it says nothing, somebody changed the Doc: see above. |

`experiment.run status` shows where every project is, at any time.

## Where everything is

All of this is in `experiment/.data`, which is never in git. Make a copy of it when the runs are over, but without `google.json`.

| | |
|---|---|
| `run/log.jsonl` | the log: one line for every edit, every look, and every difference |
| `records/site/` | what the site recorded, one file for each project |
| `results/site/projects.csv` | the error of every method in every project. The t-test (task 29) reads this one. |
| `results/site/members.csv` | the same for every single person |
| `records/practice/`, `results/practice/` | the same from practice, kept apart |
| `google.json` | the sign-ins of the test accounts. Never give it to anybody, and delete it at the end. |

## What this can't show

- **Real people.** Everything is scripted. The claim is only that the site finds a known split under controlled conditions. Experiment 2 is the test with real groups.
- **How good real ratings are.** The made-up ratings start from the minutes, and the minutes are also the effort key. So ratings do well against that key by design. The value key from the outside raters is the one that counts, and real ratings come in Experiment 2.
- **How good task sizes are.** Whoever writes a scenario chooses both the sizes and the minutes, so tasks do well by design too.
- **Real check-ins and comments.** They follow the rules in `rules.py`, too.
- **Typing speed.** The runner puts in a whole paragraph at once, like a paste. The site only compares copies that are two minutes apart, so it can't tell, but it doesn't see half a sentence either.

## Where talking and working don't go together

On purpose, some people talk a lot and do little, and some are the other way round.

- **Talk a lot, do little:** 05 D, 14 C, 18 D, 24 C
- **Quiet or silent, do a lot:** 02 A, 10 C, 12 C, 14 B, 16 C, 19 A, 24 A

## What practice showed

These numbers come from `experiment.practice`, against the effort key. **They are not results.**

| | Who | Minutes | Measured |
|---|---|---|---|
| Below the range, but not placed below it | 04 C | 16.0% | 18.3% |
| | 05 D | 6.7% | 20.6% |
| | 19 D | 8.3% | 24.5% |
| Inside the range, but placed below it | 10 C and D | 23.8% and 24.2% | 14.6% and 15.6% |
| | 11 B, C and D | 25.5%, 24.5% and 23.4% | 13.9%, 13.7% and 12.4% |
| | 15 D | 20.0% | 15.3% |

- 12 of the 15 people below the range were placed below it. 6 of the 72 inside it were too.
- Whoever only makes a word bold while a teammate types counts as an editor of that copy, and gets half of the new words. Google names who was there, not who did what, so the real site does the same. That explains 05 and 19.
- A big paste only gets a flag when more than 80 words a minute appeared. The pastes in 03 (182 words) and 16 (176 words) are just above that when a turn takes two minutes. In the real run a turn can take longer, and then the flag may be missing. A flag never changes a score.

## Still to be tried with real Google

All of this was only tested with a pretend Google. When the forms are signed and the plan is locked, try **one** short scenario before all the others. Such a try is not data: `drop` it afterwards, and it is in no table.

1. Does Google accept `http://localhost:8765` for the web client? If not, make a client of the type "Desktop app" in the same console project, and put its id and secret in the environment for the runner only. Then also look whether the site can still read the Docs.
2. Does Google show the Docs right after the sign-in with this client? Its help pages describe that for desktop and phone apps.
3. Does that work with 24 Docs at once? If not, set up fewer at a time.
4. Does A's connection see the email addresses of the others in the list of edits? If not, the site can't name them, and `day` shows it as "Not like the script".
5. Are two people who type in the same turn both in that list? If not, scenarios 05, 07 and 19 show how much that changes.
6. How late is Google's time for a file on a normal day? About 80 seconds was seen once.
