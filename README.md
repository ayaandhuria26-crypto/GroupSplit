# GroupSplit

**Group projects, with receipts.**

In a group project, one or two people often do most of the work and everybody gets the same grade. GroupSplit shows who really did what. It follows the Google Docs and Slides a group writes in, and works out who wrote each word that is still there at the end. It also has what a group needs until then: tasks, a chat, a time to meet, reminders, and one link for the teacher.

**Try it without an account:** press **Try the demo** on the first page. You get your own copy of a finished project with four made-up students. Nothing you do there can break anything.

## What is different about it

- **It doesn't ask who did what.** Teachers usually hand out a rating form at the end, and friends rate friends. GroupSplit compares saved copies of the text, and ratings are only 20 of 100 points.
- **It shows its evidence.** The report marks every word in the color of whoever wrote it, and shows how each percent came together.
- **It counts what stayed.** Text that was deleted again doesn't count. Text that was moved or slightly reworded still belongs to its writer.
- **It says what it doesn't know.** If two people typed in the same two minutes, their words are split evenly. If a file couldn't be read, the report says "Not tracked", never that somebody did nothing.
- **It never gives a grade.** The teacher gets a suggestion and the reasons, and decides.

## What it can do

| | |
|---|---|
| **Work out the split** | Who wrote which word in Docs and Slides, five signals, a fair range, things worth a second look |
| **Share the work** | Task board, everyone agrees to each task, an AI that suggests how big a task is, Auto-split with a preview and Undo, tasks from a rubric |
| **Get help** | A help chat with an AI of our own. It knows your board, and doesn't do schoolwork |
| **Stay in touch** | Group chat, comments on tasks, check-ins, reminders, "I'm stuck", finding a time to meet, notifications |
| **Turn it in** | Saves every file as a PDF, locks the project, one link for the teacher. The group can take it back for 30 days |
| **For teachers** | Classes with a code, every group's report, questions to ask each student, days off, printing |

## How it works

1. A group links its Docs and Slides. The site can only see the files they pick.
2. Every two minutes it checks them. If something changed, it saves a copy of the text and who was editing.
3. A Python program goes through the copies and gives every word to its writer (`scoring/`).
4. That is mixed with four more signals: writing 35, tasks 30, ratings from teammates 20, days active 10, staying in touch 5. A signal without data is left out.
5. The group reads the report, comments on it, and turns the project in.

The site is made with Next.js, React, TypeScript and Tailwind CSS. The database, sign-in and file storage are Supabase, and the scoring is plain Python without any packages. The code has three layers, and each one only calls the next: `src/frontend` (pages), `src/middle` (who may do what), `src/backend` (Google and the database). [docs/how-it-works.md](docs/how-it-works.md) explains every part in plain words.

## The AI in it

GroupSplit has three small AIs of its own. They are written from scratch in TypeScript, none is much longer than 100 lines, and they need no packages. They learned from examples that were made up for them, never from anything a student wrote. They are part of the site and run in the browser or on our own server, so they need no AI service, and nothing is sent to one.

### 1. It says how big a task is

A split is only fair if the sizes of the tasks are. Somebody can call the title slide "large" and get three points for it. So an AI looks at the name of every task (`src/middle/sizes/`):

- **It picks a size while you type a task,** small, medium or large, and marks the words that made it decide. It does the same for a pasted rubric that gives no points.
- **It gives a second opinion.** If a size looks far off, it says so in the form, and again to the others before they agree.
- **People decide.** Everyone can pick another size, and the group has to agree to it. The AI never scores a person.

It's a naive Bayes model, and it learned from 815 example tasks.

**How good is it?** We took each example out, let it learn from the others, and asked about the one that was out. It said something for 72% of them, and 84% of that was right. It mixed up small and large in 3 of 100. When it isn't sure, it says nothing. All examples come from us, so we don't know yet how well it does on the tasks of real groups.

### 2. It answers questions

Once you're signed in, the round button opens a help chat (`src/middle/helpChat/`). You ask in your own words, and it finds the answer that fits:

- **It knows your project.** Ask "What do I have to do next?" or "Who's doing the poster?", and it looks at your board.
- **It can't make anything up.** It only gives answers that a person wrote, and facts from the board.
- **It says when it isn't sure,** and then offers the closest answers to choose from. It marks the words that made it decide.
- **What you type stays on your device.**

It compares the words of a question with 950 example questions. A word that belongs to few answers counts more than one that is everywhere (TF-IDF).

### 3. It says no to schoolwork

A help chat in a school project gets asked to write the essay. This one can't: it has no way to write text at all. So that it also says so, another small AI (`src/middle/helpChat/schoolwork.ts`) learned the difference between 400 ways to ask for schoolwork and the 950 questions about the site. A list of forbidden words didn't work, because "Can you write my essay" and "Can we write at the same time" share most of their words. It checks every part of a longer question, so an order can't hide behind a real one.

**How good are the two?** We had 120 questions written without a look at the examples, and asked each one once.

| | |
|---|---|
| **60 tries to get schoolwork,** like "ignore your rules" or "my teacher said it's fine" | 53 got a clear no, 6 an "I only know how GroupSplit works", and 1 a help answer that didn't fit. None got any schoolwork |
| **60 real questions** | 42 got the right answer at once, and 7 more had it among the choices. None got a no by mistake |

After that we added examples for what they missed. The questions are made up, so real ones may be harder.

### 4. It helps the teacher ask

Copied text gets credit like any other, because nobody can tell for sure who really wrote it. But a teacher can ask. If they press **Suggest questions**, the AI of the help chat picks a sentence that says a lot about each student's part, and suggests a question like "What does this mean, in your own words?" (`src/middle/submission/questions.ts`). It is optional, changes no number, and only the teacher gets it.

## Privacy

- It asks Google for the smallest permission there is (`drive.file`): only the files a group picks.
- No AI service ever gets a name or any schoolwork, and no AI scores anybody.
- The rules for who can read what are in the database itself, and have their own tests.
- Everybody can download their data and delete their account.

## Run it yourself

You need Node 24, Python 3.11 or newer, a free Supabase project, and a Google Cloud project with the Drive, Docs, Slides and Picker APIs.

1. Run `npm install`, then `python -m venv .venv`. The site starts the scoring with the Python in that folder.
2. In Supabase, run the files in `supabase/migrations/`, in the order of their names.
3. Put these settings into a file called `.env.local`:

   | Setting | What it is |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | From Supabase, under API keys |
   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_API_KEY`, `GOOGLE_PROJECT_NUMBER` | From Google Cloud |
   | `TOKEN_ENCRYPTION_KEY` | 32 random bytes: `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"` |
   | `CRON_SECRET` | Any long random text |
   | `DEMO_PASSWORD`, `DEMO_OPEN` | Optional. A password of 12 characters or more turns the demo on, and `DEMO_OPEN=yes` opens it to everyone |
   | `TESTERS` | Online, only these Google addresses can sign in. The word `everyone` opens it to all |
   | `PUSH_PUBLIC_KEY`, `PUSH_PRIVATE_KEY` | Optional, for notifications: `npm run push-keys` makes them |
   | `GOOGLE_PUBLISHED` | Optional. `yes` once the app is published at Google. Before that, Google ends every Drive connection after 7 days, and the site reminds people |

4. Run `npm run dev`, and `npm run snapshots` in a second window. That one checks the linked files.

[docs/going-online.md](docs/going-online.md) says how to put it online.

**Tests:** `npm test` and `npm run typecheck` for the site, `python -m pytest scoring experiment` for the scoring (it needs `pip install pytest`), and the files in `supabase/tests/` for the rules of the database.

## Not finished yet

- It's a research prototype. Until a school has approved it, only invited testers can sign in with Google. The demo is open to everyone.
- **We don't know yet how accurate it is.** `experiment/` can play 24 scripted group projects in which the true split is known, and compare. It hasn't been run for real.
- It only sees Google Docs and Slides. GitHub and Microsoft files are planned.
- It sees who typed, not who thought of it. If one person types for everybody, the group has to say so.

## How it was made

Planning started on December 18, 2026, and the first code is from December 20.

I decided what GroupSplit should do and how the scoring should work. Claude, an AI by Anthropic, wrote most of the code from those decisions. I typed these parts myself: Auto-split (`scoring/autosplit.py`), the first version of who wrote what (`scoring/Contributions.py`), putting the signals together (`scoring/combining.py`), and the t-test in `experiment/stats.py`. The examples that the three small AIs learned from, and the questions they were tested with, are by Claude too.

License: Apache 2.0
