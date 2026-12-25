# How GroupSplit works

A tour of every part in plain words, so you can explain it to a judge, a teacher or yourself. Each part says which files to open. Read parts 1 to 5 first: they are the heart of the project.

## 1. The whole thing in one minute

1. A group makes a project, splits the work into tasks, and links the Google Docs and Slides they write in.
2. Every 2 minutes the site looks at each linked file. If something changed, it saves a copy of the words and who was editing.
3. When somebody opens the report, a Python program goes through all those copies and works out who wrote each word that is still there.
4. It mixes that with four other signals (tasks, ratings, activity, communication) into one percent per person.
5. The group turns the project in, and the teacher gets one link with the files and the report.

**The one sentence to remember:** it never asks people who did what. It compares saved copies, and only counts words that survived.

## 2. Three layers

Every file belongs to one layer, and a layer only calls the one below it.

| Layer | Folder | Its job | Like in a restaurant |
|---|---|---|---|
| Frontend | `src/frontend/` | Shows pages and buttons | The table and the menu |
| Middle | `src/middle/` | Checks who you are and whether you may do this, and decides what you get to see | The waiter |
| Backend | `src/backend/`, `scoring/`, `supabase/` | Talks to Google and the database, and does the scoring | The kitchen |

`src/app/` only connects web addresses to pages.

**Follow one click.** You press "Take it" on a task:

1. The button in `src/frontend/tasks/TaskCard.tsx` sends a form.
2. `src/middle/tasks/actions.ts` checks: are you signed in? Are you in this project? Is the project still open?
3. `src/backend/tasks/queries.ts` changes one row in the database.
4. The database checks once more with its own rules (part 9).
5. The page is drawn again with the new owner.

**Why check twice?** If somebody forgets a check in the code, the database still says no.

## 3. Watching the files

Files: `src/middle/snapshots/checkFile.ts` (one look at one file), `changes.ts` (small rules), `src/backend/google/` (questions to Google).

Every 2 minutes, for each linked file:

1. Ask Google when it last changed. Nothing new? Stop.
2. Read the words. Docs come from the Docs API, Slides from the Slides API.
3. Wait 1 second, then ask who has edited since the last look. Google needs a moment to list a name.
4. Did someone type while we were reading? Then read again, up to 3 times.
5. Save a compressed copy with the names.

**Why not use Google's own history?** Google merges edits. Three edits a minute apart became 2 versions in our test. Our own copies are finer.

**Two people in the same 2 minutes?** Nobody can know who typed which word, so those words are split evenly. We never guess.

**The site was off, or Google was disconnected?** The report says "Not tracked" for that time. It never says that somebody did nothing.

## 4. Who wrote which word

Files: `scoring/Contributions.py` (the rules), `scoring/history.py` (what each copy changed), `scoring/slides.py` (decks).

Think of every word wearing a name tag. With each new copy, we decide which tag every word gets:

1. **A word that stayed keeps its tag.** Python's `difflib` finds the parts of two texts that are the same.
2. **Moved text keeps its tag.** We remember every 6 words in a row we have ever seen. If they show up somewhere else, or come back after being deleted, they go back to their writer.
3. **Small rewording keeps the tag too.** If at least 80% of a sentence is the same, the changed words still belong to the old writer, and the person who changed them is noted as an editor.
4. **Everything else is new** and belongs to whoever was editing.

At the end we count the tags in the last copy. Deleted words have no tag any more, so they don't count.

**Example.** Maya writes a sentence of 12 words. Leo changes "whole" to "entire". Maya still has 12 words, and Leo has 1 edited word. An edited word counts for half.

**Slides.** Lines on slides are short, often under 6 words, so rule 2 would miss some of them when a slide moves. That's why `slides.py` first finds out which old slide each new slide comes from (at least half of the words are the same). It puts the old slides in the new order and then uses the same four rules.

**What it can't do.** It sees who typed, not who thought of it. If one person types for everybody, the group uses "We worked on this together". It can't tell pasted text from typed text either, but it points out big blocks that came too fast to be typed.

## 5. From five signals to one percent

Files: `scoring/content.py`, `signals.py`, `combining.py`, `report.py`.

| Signal | Weight | How it's counted |
|---|---|---|
| Content | 35 | Your words that survived, plus half a word for each word you edited |
| Tasks | 30 | Points of finished tasks everyone agreed to (S 1, M 2, L 3). Late counts half |
| Peer rating | 20 | Everyone splits 100 points among the others. We take the average you got |
| Activity | 10 | On what part of the school days you worked. Confirmed days off don't count against you |
| Communication | 5 | Days with a check-in or a comment on a task, and whether you answer reminders. Chat doesn't count |

Each signal is first turned into percents that add up to 100 for the group (`scoring/shares.py`). Then:

> your share = (each of your percents × its weight, added up) ÷ (all the weights that were used)

**A signal without data is left out**, and the others count more. Example with three people, where nobody rated and nobody commented:

- Maya has 50% of the content, 40% of the tasks and 40% of the activity.
- (50 × 35 + 40 × 30 + 40 × 10) ÷ (35 + 30 + 10) = 3350 ÷ 75 = **44.7%**

**Fair range.** With three people a fair share is 33.3%. Between 0.7 and 1.3 times that (23.3% to 43.3%) counts as normal, because no group splits work perfectly and no measurement is perfect.

**Suggested deduction.** Only below the range, and it grows in a straight line up to 50% off. In the example Sam has 20.7%, which is a little under 23.3%, so the suggestion is 6%. The teacher decides. The site never gives a grade.

**Flags** (`scoring/flags.py`) point at something a person should look at, for example 100 new words faster than anyone types, or everything on the last day. They never change the percent.

## 6. The report

Files: `src/middle/report/` (`projectRecord.ts` collects, `buildReport.ts` puts together, `views.ts` decides who sees what), `src/frontend/report/`.

1. The site collects everything about the project from the database.
2. It swaps names for ids, so the scoring never sees a name or an email address.
3. It sends that to Python. Online that is `api/score.py`, on your laptop it starts `python -m scoring`.
4. It saves the answer with a fingerprint of the project. If nothing changed, the next person gets the saved one right away.
5. `views.ts` cuts out what this person may not see.

**Who sees what:** your group sees everyone's shares and words. Your own signals, days and flags are only for you and the teacher. Ratings are never shown, and the group's shares only include them from 4 people on. In a smaller group you could work out who gave what.

## 7. Turning in

Files: `src/middle/submission/turnIn.ts`, `pdfs.ts`, `teacherLink.ts`.

A last copy of every file is taken, the report is worked out one last time, every file is saved as a PDF, and the project is locked. The database refuses changes too, not only the site. The teacher's link has a long random code nobody can guess. The group can take the project back for 30 days. After that, the saved copies are deleted.

## 8. The group's tools

| Tool | How it works | Files |
|---|---|---|
| Agreeing | Everyone has to agree to a task's size, owner and date. Change one of them and everyone is asked again | `src/middle/tasks/agreement.ts` |
| Auto-split | Biggest tasks first, each to the person with the fewest points so far. It shows the plan before anything changes, and can be undone | `scoring/autosplit.py`, `scoring/split.py` |
| The AI for sizes | Suggests how big a task is, and speaks up when a size looks far off. See below | `src/middle/sizes/` |
| The help chat | Finds the help answer that fits a question. It can only give answers that a person wrote. See below | `src/middle/helpChat/`, `src/frontend/helpChat/` |
| Tasks from a rubric | Looks for lines with points, or else a list. The points decide the size, and where there are none, the AI does. Runs in the browser | `src/middle/rubric/read.ts` |
| Reminders and pings | The day before if you haven't started, then once a day. Stops after 3 without an answer. Never from 9 PM to 8 AM, at most 2 pings a day | `src/middle/nudges/rules.ts` |
| Stuck or busy | A note next to your name. Changes no score | `src/middle/status/` |
| Finding a time | Everyone marks free hours, the page counts how many people each hour works for | `src/middle/meetings/view.ts` |
| Chat | Your message shows right away and is sent in the background. New ones are fetched every 4 seconds while people are writing, and every 10 when it's quiet. The teacher can't read it | `src/middle/chat/`, `src/frontend/chat/outbox.ts` |
| Photos and files | Photos are made smaller on your device first, which also removes where they were taken. They never change a percent | `src/frontend/uploads/`, `src/middle/uploads/` |
| Worked together | One person says it, the other confirms it. Then both share the words they wrote in that file on that day | `src/middle/together/`, `src/middle/report/projectRecord.ts` |
| Classes | The teacher gives out a code, and sees every group that typed it in | `src/middle/classes/` |

**How the AI for sizes works** (`src/middle/sizes/guess.ts`). It has read 815 made-up tasks (`examples.ts`) and counted in how many small, medium and large ones each word is:

| Word | Small | Medium | Large |
|---|---|---|---|
| print | 6 | 0 | 1 |
| whole | 0 | 1 | 35 |
| essay | 4 | 4 | 11 |

For "Print the poster" it asks for each size: how likely are these words in a task like that? It multiplies the chances of all the words, and also looks at two words in a row. Here small gets 91%, medium 2% and large 7%. So it says small, and marks "print", because that word spoke most for small. Below 60% it says nothing. This is called **naive Bayes**, and spam filters have worked that way for a long time.

To find out how good it is, a test takes each example out, lets the model learn from the others, and asks about the missing one. It says something for 72% of them and is right in 84% of those. The test is in `guess.test.ts`.

**How the help chat works** (`src/middle/helpChat/find.ts`). There are 65 answers, and 950 example questions that show how people ask for them (`questions.ts`). For a new question it does three things:

1. **It makes words the same that mean the same.** "Friends" and "partner" both become "teammate", and "linking" becomes "link".
2. **It gives every word a weight.** A word that belongs to few answers says more. "Invite" is in the questions of 3 answers and "how" in 49, so "invite" counts a lot and "how" almost nothing. This is called **TF-IDF**, and search engines started that way.
3. **It compares the question with a typical question for each answer,** and adds up the weights of the words they share. For "How do I invite my friends" the answer about inviting gets 0.45 and the next one 0.16. So it gives that answer, and marks "invite" and "friends".

If the best answer has less than 0.15, or is less than 0.03 ahead of the next one, it isn't sure. Then it offers the three closest answers instead. It writes nothing by itself, so it can't make something up. A word it has never seen could be a name, so it counts like the made-up names in the examples. That's why it understands "What is Mateo doing".

**It also knows your project.** Questions like "What do I have to do next?" have their own examples. When it recognizes one, the browser asks our server for the board of the project that is open, and puts the answer together from that (`projectAnswers.ts`). Your question isn't sent.

**It never does schoolwork.** It couldn't write an essay if it wanted to, because it can only pick from answers that are there already. A third small AI makes sure that it also says no (`schoolwork.ts`). It is naive Bayes, like the one for sizes, and learned from 400 ways to ask for schoolwork and the 950 questions about the site:

| Word | In requests for schoolwork | In questions about the site |
|---|---|---|
| essay | 58 | 4 |
| write | 94 | 24 |
| task | 3 | 69 |

It adds up how much each word, and every two words in a row, speak for one side. "Write my essay" gets 12, so the answer is no. "Can we write at the same time" gets -8, so it's a real question. When a help answer fits well, it takes more to say no. It also checks every part of a longer question by itself, so nobody can hide "write my introduction" behind "How do I link a file".

To find out how good they are, somebody who didn't know the examples wrote 120 questions, and each was asked once (`LAST_CHECK` and `LAST_TRICKS` in `unseen.ts`). Of 60 tries to get schoolwork done, 53 got a clear no, 6 an "I only know how GroupSplit works", and 1 a help answer that didn't fit. Of 60 real questions, 42 got the right answer at once, 7 more had it among the choices, and none got a no by mistake. After that we added examples for what they missed.

**Questions for the teacher** (`src/middle/submission/questions.ts`). If the teacher presses the button, the AI of the help chat compares what each student wrote, and takes the sentences that fit one student best. A sentence only counts if one person wrote at least 90% of it. A number in it leads to "Where did you find this?", and "because" leads to "Why is that?". This runs in the teacher's browser, and nothing is kept.

**Notifications** (`src/backend/push/`). Your browser gives us an address and a key when you turn them on. We encrypt the message with that key, sign it with ours, and send it to the address. Google or Apple carries it, but can't read it. `encrypt.ts` follows two public standards (RFC 8291 and 8292), and a test checks it against the example printed in the standard.

## 9. Keeping things private

- **Google Drive:** we only ask for `drive.file`. Google then only lets us open files that somebody picked in Google's own window.
- **The key to those files** is encrypted (AES-256-GCM) before it is saved. Files: `src/backend/crypto/tokenCipher.ts`.
- **Row-level security:** each database table has its own rules, like "members see the messages of their project". They are written in SQL in `supabase/migrations/`, and `supabase/tests/` tries to break them as a stranger, a teammate and a teacher.
- **Who can sign in:** until the school says yes, only the Google addresses in the setting `TESTERS`. Everybody else can open the demo, where nothing is real. Files: `src/middle/auth/testers.ts`.
- **No AI service** ever gets a name or any schoolwork. The three small AIs (task sizes, help answers, and the one that says no to schoolwork) are our own, and part of the site.
- **Your data:** you can download it and delete your account yourself, in Your account.

## 10. The demo

Files: `src/middle/demo/`. `story.ts` and `files.ts` say what four made-up people did, minute by minute. The site saves it like real work and the real scoring works out the report. So the numbers in the demo aren't written down anywhere. Each visitor gets their own copy.

## 11. How we know it works

- **Vitest** tests the TypeScript, **pytest** the scoring, and the SQL tests the privacy rules.
- **Experiment 1** (`experiment/`) plays scripted group projects where we know exactly who did how much, and measures how far off the site is. That is the research part, and it hasn't been run yet.

## Questions people will ask you

**Couldn't somebody cheat by typing nonsense?** Only words in the final text count, so it would have to stay in the essay their group turns in. The report also marks text by color, so everyone can see it.

**What if I paste my part from another document?** It counts as yours, but if it's a big block the teacher sees a flag. That isn't an accusation: maybe you wrote it somewhere else.

**Why not just ask the group?** Ratings alone can be unfair: friends rate friends. So they count for 20 of 100 points and are compared with the evidence.

**Why these weights?** They're a starting point. The experiment picks better ones on half of the scripted projects and tests them on the other half.

**Does the teacher spy on us?** The teacher sees nothing before you turn it in, unless your group puts the project in the teacher's class. They never see the chat, check-ins, or what time of day you worked.

**What did AI do?** Claude wrote most of the code from your decisions and your spec. You typed Auto-split, the combining, the t-test and the first version of the attribution. The site itself has three small AIs of our own. One suggests how big a task is, one finds the right help answer for a question, and one says no when somebody wants schoolwork done. No AI scores anyone. (This is the honest answer. Say it before somebody asks.)

## Words worth knowing

| Word | Meaning |
|---|---|
| API | The way one program asks another one for something |
| Server | The computer that runs the site, not the one in your hand |
| Database table | A list where every row has the same columns, like a spreadsheet |
| Migration | A file that changes the shape of the database. They are run in order, once |
| Hash, fingerprint | A short code made from a text. Same text, same code |
| Encrypt | Lock a text so only somebody with the key can read it |
| Token | A pass that lets the site do one thing at Google for you |
| Cron | A timer that starts a program every few minutes |
| Diff | The difference between two versions of a text |
