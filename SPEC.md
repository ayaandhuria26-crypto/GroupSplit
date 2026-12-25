# GroupSplit — Project Spec

> Single source of truth for the GroupSplit project. Any Claude (chat, Duet, Claude Code) working on this project reads this whole file first.
> Owner: Ayaan Dhuria · Last updated: Dec 25, 2026 (site finished for the hackathons) · Status: building starts Dec 19, 2026

---

## 0. Quick summary for Claude Code

- **What:** a website (PWA) for school group projects that shows **who did what** using evidence from linked tools, plus tasks, communication and submission.
- **Why it exists:** VJAS / IRP 2026–27 research project. **Paper due Feb 21, 2027.** Also entered in hackathons (section 18).
- **Research core:** the **scoring engine** (section 6) and **Experiment 1** (section 13). Ayaan typed some key parts (section 11) and has to understand all of it.
- **Plan:** build from Dec 19 through winter break → collect data right after break → write the paper in the last 3–4 weeks.
- **First thing to build:** the **Day 1 tech spike** (section 14). Do not start features before it passes.
- **Now (Dec 25):** hackathons first (section 18), then the experiment and the paper. `docs/going-online.md` says how the site goes online.
- **Languages:** **TypeScript** (website, login, connectors, snapshots) and **Python** (scoring). Claude writes what is still to do and explains it. Section 11 says who wrote what.
- **Hard rules:** never send student names or work to an AI API · free tools only · follow the build order · explain code in plain, simple words.

---

## 1. What GroupSplit is

A website (also installable as an app, PWA) that is **the best place to do school group projects**:
- Automatically shows **who did what** in a group project, using evidence from the tools the group works in.
- Gives the group an **easy, reliable way to communicate**, so nobody can say "I didn't know."
- Handles the whole project from start to **submission inside the site**.

**One-line pitch:** Proof of who did what in group projects, plus everything a group needs to finish together.

**Problem it solves:** In group projects, one or two people often do most of the work and everyone gets the same grade. Teachers use opinion-based peer evaluation forms after the fact, which freeloaders and friends can game.

**What makes it different:**
- Existing tools are peer-rating forms (opinion only). This builds an **evidence-based record automatically** as the group works, then combines it with a peer rating.
- Beyond Google Docs version history: gives **percentages of the final surviving work** (not just colors), works **across tools**, combines tasks + peer + activity, **explains itself** in a report, **freezes** the submission, and saves a teacher from reading 30 version histories.

**Name:** **GroupSplit** (chosen Dec 20; may still change).
- **Name clash:** an iOS bill-splitting app called "GroupSplit: Bills & Expenses" already exists. That's fine for a research prototype, but it could matter for a public launch or app-store listing.
- **Domains** (registry lookup, Dec 20; confirm at the registrar):
  - `groupsplit.com` and `groupsplit.app`: taken.
  - `groupsplit.me`, `groupsplit.tech`, `groupsplit.dev`: appear available.
  - The Student Pack has usually included a free first-year `.me` (Namecheap) and `.tech` (get.tech). Check the current offers.

---

## 2. Users

- **Student-led (primary in v1):** any student creates a project and invites their group. Works fully with no teacher.
- **Teacher link (built with submission, feature 8):** one read-only link with the report, files and timeline, so a teacher can use the report before the full teacher view exists.
- **Full teacher view (built last before the fair):** teacher creates a class, makes groups from the roster, sees all reports, sets scoring.
- Ages: high school (13+) and college. Many users are minors, which affects privacy and safety decisions throughout.

---

## 3. Core project flow

1. **Create project** (30 sec): name, class, due date, optional rubric upload, scoring mode.
2. **Invite group:** share a link or code. No phone numbers needed.
3. **Split the work:** members pick tasks or tap **Auto-split** (balances by size + schedule). Each task has an owner, due date and size (S=1, M=2, L=3 points).
   - **Students can't inflate their own tasks:** sizes come from the points in the teacher's rubric, or our own small AI suggests one (feature 16) and somebody in the group proposes it. When a size looks far off, the AI says so before the others agree.
   - The whole group must agree to every size as part of "Agree" below. The report shows the size source (rubric / ai / group-agreed).
   - **Everyone taps "Agree" to the split.**
4. **Connect tools:** link the specific Google Docs, Slides, Sheets, GitHub repos, Microsoft files, or upload files.
5. **Work:** tasks move To do → Doing → Done. Progress bars per person and for the group.
6. **Check-ins:** 2–3 times per project, a 20-second "What did you do? Anything blocking you?"
7. **Submit inside GroupSplit:** checklist → freeze all linked files → contribution report → peer confirmation (with a way to disagree) → submitted.

**Honest limit (shown at project start):** "Work done outside connected files won't be tracked automatically. Log it as a task, add a photo if it's on paper, or tag teammates you worked with, and teammates can confirm it."

---

## 4. Connectors

Works **like Claude's connectors**: a **Connectors page** with a card per tool. Each card has **Connect** (opens that service's sign-in), **Disconnect**, and a short line saying exactly what the app can see. Inside a project, students pick the specific files or repos to link.

**Architecture:** each tool is a separate **connector module** with the same interface:
`connect() → listLinkableItems() → fetchActivity(item) → fetchContentVersions(item) [optional] → standard result`.
The scoring engine never cares which tool data came from. New tools = one new connector.

**Two depth levels:**
- **Level 1, Activity:** who edited, when, how often. Built for every connector.
- **Level 2, Content:** who wrote what, and how much survived into the final version.

| Connector | Level 1 | Level 2 | Notes |
|---|---|---|---|
| Google Docs | Before fair | **Before fair** | Pure text, cleanest. **Main focus of the experiment** |
| Google Slides | Before fair | **Before fair** (built Dec 24) | Words are compared slide by slide. Pictures only count as activity. Most high school group projects are slide decks |
| Google Sheets | Before fair | After fair | Cell-by-cell comparison |
| GitHub | Before fair | After fair | `git blame` on final commit. Few high schoolers use GitHub for group projects |
| Microsoft Word / PowerPoint | Before fair | After fair | Microsoft Graph API. School accounts may block outside apps |
| File upload (photos, video, PDF) | Before fair | Not needed | Who uploaded what + teammate confirmation |

### Google permissions
- **Sign-in and Drive access are separate.** "Sign in with Google" asks only for name and email. Right after the first sign-in, onboarding shows a **"Connect Google Drive"** step that asks for `drive.file`. It's skippable and can be done later from the Connectors page. The Drive refresh token is stored by us, **encrypted**.
- **Each picked file is visible only to the token of the member who picked it** (drive.file works per user). The snapshot job uses that member's token for that file.
- Use the **`drive.file`** scope with **Google Picker**, so the app only gets access to files the user explicitly picks. Never request full Drive access (restricted scope, needs a paid security review).
- Google "testing mode" allows up to 100 test users before verification.
- **Testing-mode token limit:** while the app's publishing status is "Testing," refresh tokens **expire after 7 days** (confirmed in Google's "Manage App Audience" help page; drive.file is not a basic scope, so it applies). So:
  - Experiment 1 scripted projects each run in **under 7 days**.
  - The app shows a **"Reconnect Google"** prompt before tokens expire. Any tracking gap appears in the report as **"not tracked,"** never as inactivity.
  - If the pilot runs longer than a week: apply for Google verification early (can take weeks), or have one owner account (teacher or project creator) link the files so only one token must stay alive.
  - To check: drive.file may be a **non-sensitive** scope. If so, moving the app to "In production" may need only light brand verification (easier with a custom domain), and that would remove the 7-day limit.

### Day 1 spike checks
Run locally on localhost. Needs only the Google Cloud project, not Vercel or Supabase.
1. Google Picker + drive.file → read the picked doc's **revision list** and each revision's `lastModifyingUser`. Does it include the **email**, or only the display name?
2. Does the **Drive Activity API** work under drive.file alone?
3. Export the doc's current text (Docs API or Drive export).
4. Refresh-token behavior in Testing mode (expiry, reconnect).
5. Is drive.file a non-sensitive scope? (Google's scope list + Cloud console.)

**Results (Dec 20, `google-test/`, personal account):**
- ✅ **Revision history readable under drive.file**, and each revision has the editor's name **and email** (own account so far).
- ⚠️ **Google merges edits:** 3 edits a minute apart produced only 2 revisions. This confirms we need our **own ~2-minute snapshots**; Google's history alone is too coarse.
- ⚠️ **Viewers can't see revisions:** on a view-only doc, revisions came back empty. Rule: **whoever links a file must have edit access**; the app checks `canReadRevisions` when linking.
- ❌ **Drive Activity API refused** under drive.file (403, insufficient scopes). Dropped, as the spec allowed.
- ✅ Current text readable (Drive export and Docs API).
- ✅ Refresh token renews access.
- ✅ Only openid, email, profile and drive.file were granted.
- Creating files: use the **Drive API** (`files.create`). The Docs API's own create is refused under drive.file.
- **Live test through the finished site (Dec 23, one account, test Doc):**
  - ✅ The site made a Doc, linked it and saved its first copy. After typing, the saved text matched exactly.
  - ❌ **Drive's text export can't be used for Docs.** It puts comments into the text (`[a]` markers, and the comments at the end), so a 54-letter comment was counted as writing. It also leaves suggestions out until someone accepts them, which would credit the person who pressed "accept".
  - ✅ The **Docs API** has neither problem and reads tables, footnotes and every tab.
  - ⚠️ **A file's changed time (`modifiedTime`) came about 80 seconds late.** The revision list was at most half a second behind the text.
  - ✅ The Docs API can also **write** under drive.file (text, table, footnote, new tab), so the script for Experiment 1 can type into Docs this way.
- **Still to confirm:**
  - A second account edits the doc → does *their* email show? (Needs a test account.)
  - The saved refresh token after 7 days (re-test on or after Dec 27 with "Test saved refresh token").
  - Whether drive.file is non-sensitive (by hand, in the Cloud console).

### Who made each edit (attribution)
- The app takes **its own snapshots** of each linked file every ~2 minutes while it's being edited (Google merges older revisions over time, so we can't rely on Google's history alone).
- The **"who"** comes from the Drive API **revision history** of the picked file (each revision lists its last editor), which should work under drive.file alone.
- If two people edited inside one snapshot window, that change is marked **shared** and split evenly, never guessed. The report shows each person's "co-written" share separately.
- **Which words are read:** Docs are read with the Docs API, as if every suggestion was accepted. Suggested words count for the person who suggested them, and pressing "accept" earns nothing. Comments never count. All tabs, tables and footnotes are included; headers, footers and Google's own table of contents aren't. Slides are read with the Slides API, slide by slide with the speaker notes, and without comments. While that API is switched off in the Google Cloud project, the site uses Drive's text export, which doesn't say where a slide ends.
- **Who counts as an editor:** everyone in the revision list since the last check, read one second after the words. The file's own changed time only tells the job that something changed, because it can be over a minute late.
- The **Drive Activity API** is only a bonus, used if the Day 1 spike shows it works under drive.file without a restricted scope.
- For Experiment 1, test accounts type separately, so attribution by account works either way.

### Background jobs (snapshots)
- Snapshots run from **Supabase pg_cron** (built-in scheduler) calling the site's `/api/jobs/snapshots` route (protected by a secret) every ~2 minutes. Each run first checks the file's last-modified time and only snapshots files that changed.
- Free Supabase projects **pause after about a week of inactivity**, so a free **GitHub Actions** workflow pings the app daily as a keep-alive. It's also the backup scheduler.
- Google push notifications (snapshot only on change) can be added later to save work.
- Check Supabase's current free limits before relying on it.
- **Saving space:** snapshots are only saved when the file changed and are stored **gzip-compressed**. Photos are shrunk in the browser to about 300 KB before upload. One free Supabase account is enough (estimate for Experiment 1: well under 1 GB). Never pool several free accounts.

---

## 5. Features (build in this order)

**🟢 Must have (core)**
1. Google sign-in (one click)
2. Create project + invite link
3. Tasks: create, assign, due dates, sizes (from rubric or AI), mark done, everyone agrees to the split
4. Connectors page + linking files to a project
5. Automatic snapshots + attribution (section 4)
6. Scoring engine (section 6)
7. Contribution report + peer confirmation, rating and disagreement comments
8. Submission inside the site (freezes linked files) + **read-only teacher link**
8b. **Developer mode:** a password-protected login, separate from Google sign-in, for testing and hackathon judges. It opens a ready-made project with a fake group, fake files and a finished report.
   - Fake data only. It never touches real projects or real student data.
   - The password is stored as a server secret (`DEMO_PASSWORD`, 12 characters or more), and login attempts are rate-limited. Without it, developer mode is off.
   - While judges look at the site, `DEMO_OPEN=yes` opens it with one press and without the password.

**🟡 Should have**
9. Project chat + a thread per task (@mentions, file sharing, read receipts "Seen by 3/4"). Optional for students; the score does not depend on it.
10. Nudge ladder (section 7)
11. Check-ins
12. File upload for untracked work + "We worked on this together" tags
13. Full teacher view

**🔵 Stretch**
14. 🚨 Urgent ping in the last 2 days (section 7)
15. Meeting scheduler (everyone marks free times, app picks best time)
16. AI reads the rubric and suggests tasks and sizes
17. Status buttons: "I'm stuck" (pings group), "Busy this week"
18. Help chat with a small AI of our own (added Dec 25): it finds the help answer that fits a question, and only gives answers that a person wrote. In a project it also answers from the board: what is left for me, what is due, how far the group is, who has what. It says no to everybody who wants schoolwork done
19. Questions for the teacher (added Dec 25, optional): when the teacher presses a button, our AI picks a sentence each student wrote and suggests a question about it, to hear if they understand their part. It changes no number

**Built by Dec 24:** all of them, without emails (section 7). Feature 16 has two parts. Simple rules in the browser cut a pasted rubric into tasks. The sizes come from its points, and where there are none from a small AI of our own (since Dec 25, `src/middle/sizes/`). The student corrects them, and the group agrees to the sizes like with any other task.

Build in this order so the most important parts are always done first. **Exception:** if behind schedule by Day 10 of the build, finish the **Experiment 1 minimum** (section 14) before the remaining screens.

---

## 6. Scoring engine — the research core

> Ayaan has to understand all of this part. It is the VJAS research. Section 11 says who wrote what.

### Five signals
| Signal | Measures | Source |
|---|---|---|
| **1. Content share** | Share of the **final submitted work** each person wrote. Only content that **survived** counts | Docs/Slides: snapshots + revision history. GitHub: `git blame` on final version |
| **2. Tasks** | Agreed tasks finished, on time, weighted by size (S=1, M=2, L=3) | Task board |
| **3. Peer rating** | Each member **splits 100 points among their teammates** (not themselves) | End-of-project form |
| **4. Activity** | How often and how consistently someone worked (days active, not just the night before) | Level 1 activity from all connectors |
| **5. Communication** | Check-ins done, task comments, responses to nudges and urgent pings (**not chat**) | Check-ins, task board, nudges |

### Content share rules
- Deleted content doesn't count for content share but still appears in activity.
- **Small rewording keeps original credit:** if an edited sentence is mostly the same words (similarity threshold to tune, like WikiWho's approach), credit stays with the original writer.
- **Wrote vs edited:** the report shows two columns per person, "wrote" (original text that survived) and "edited" (changes to others' text). Editing gets **partial credit** (starting point: half; exact fraction tested in Experiment 1).
- **Shared edits:** changes made by two people in one snapshot window are split evenly.
- **"We worked on this together" tags:** anyone can tag teammates on a section or work session (for example, one person typing while others talk). Once the tagged teammates confirm, that content's credit is split.

### Combining
- Each signal is normalized so the group adds up to 100%, then combined with weights. A signal with no data yet is left out, and its weight is spread across the others in proportion.
- Output: each member's **contribution share** (group totals 100%).
- **Fair share line** = 100% ÷ group size.
- **Fair range:** 0.7× to 1.3× a fair share is fine, same ratio for every group size.
  - Group of 2: 35–65% · 3: about 23–43% · 4: 17.5–32.5% · 5: 14–26%.
- **Below the range:** the app suggests a deduction that grows in a straight line the further below the range someone is: nothing at the edge, up to **50% off the grade** for a 0% share, rounded to a whole percent. The app never applies it itself: the teacher applies the suggestion with **one click**, or ignores it.
  - Example: 7% in a group of 4 is 60% of the way down from 17.5%, so 30% off (a grade of 80 becomes 56).
  - Why a straight line: a small measuring error near the edge costs an honest student almost nothing.
  - Why 50: a starting value. In [Carnegie Mellon's example](https://www.cmu.edu/teaching/assessment/assesslearning/groupWorkGradingMethods.html) one person gets 0.5 to 1.5 times the group's grade. [A Simon Fraser University course](https://coursys.sfu.ca/2019su-cmpt-470-d1/pages/ProjectWeighting) is gentler: 0.85 to 1.15.
- **Above 1.3×:** still to decide whether this earns extra points. Until then nothing is added.
- **Groups of 2:** peer rating is turned off (each person could only give their one teammate all 100 points). Its weight is spread across the other signals in proportion.
- **Members who never joined:** shown clearly as "never joined" / "never connected," not just 0%. Edits on linked files by a Google account matching an invited email are counted, but shown only as totals until they join. Unknown editors show as "unlinked editor."
- **Excused days:** a student (confirmed by the teacher in teacher mode) can mark sick/away days. Nudges pause and those days don't count against activity.

Example (group of 4, fair share 25%, fair range 17.5–32.5%): Jordan 38% · Maya 31% · Sam 24% · Alex 7% (below range, 30% off suggested).

Risk to remember: in bigger groups the fair range is narrow (12 points wide for 5 people), so measuring error could push an honest student out. Experiment 1 tests members near both edges.

### Flags (shown for human review, default: do NOT lower score)
The numbers are starting values in `scoring/flags.py`, to be tested in Experiment 1.
- 📋 **Big block at once:** 100 or more new words that came faster than 80 words a minute
- 🔁 **Many tiny edits:** 20 or more edits of at most 3 words, and at least three quarters of all their edits
- ⏰ **All work in the last 24 hours** of a project that ran for 3 days or longer
- 🗑️ **Most of their writing deleted by others:** at least 50 words, and at least half of what they wrote
- ✂️ **Deleted a teammate's words** and didn't put them back: at least 50
- 🤝 **Rating issues:** two people giving each other most of their points without the work to explain it, one rater far from everyone else (groups of 4 or more), or ratings far from the evidence (15 points in a group of 4)

When two people edited in the same window, nobody can tell who did what, so that is never held against either of them.

Do **not** use AI to "detect AI-written text." Detectors are unreliable and accuse innocent students. Flag patterns only.

### Peer rating privacy
Peer ratings are **private**: teammates never see who gave what. Only totals and flags reach the report.

Totals can still give someone away. In a group of 3, a person who knows the other numbers can work out what a teammate gave them. So the group's shares only include the ratings once **everyone has rated and the group has 4 or more people**. Until then the group sees the shares without ratings, and the page says so. The teacher's version always includes them.

### Who sees what in the report
| | The group | The teacher | Anyone else with the link |
|---|---|---|---|
| Shares, words wrote / edited / together, tasks, the marked text | Yes | Yes | Yes |
| Comments, and who said "looks right" | Yes | Yes | Yes |
| The five signals, words per day, flags, suggested deduction | Only your own | Everyone's | No. Only the whole group's words per day, if 3 or more people wrote |
| Flags about ratings | No | Yes | No |

"The teacher" is whoever is signed in with the email address the group typed in when it turned the project in. The rules are in `src/middle/report/views.ts`.

### Scoring modes
**⚡ Automatic (default, always used for student-led groups):** Balanced weights, 100-point peer split, flags only.

**👆 Teacher's choice (one click):**
| Preset | Content / Tasks / Peer / Activity / Communication |
|---|---|
| **Balanced** (= Automatic) | 35 / 30 / 20 / 10 / 5 |
| **Final product** | 50 / 25 / 15 / 5 / 5 |
| **Effort and teamwork** | 20 / 30 / 20 / 15 / 15 |
| **Peer-trusted** | 20 / 20 / 45 / 10 / 5 |
| **Custom** | Sliders, must total 100% |

**Weights need justification:** cite a source for the Balanced weights, or choose them from Experiment 1 (see section 13: picked on half the projects, tested on the other half).

Teacher switches: **Flags** (flag only / flags lower score), **Peer rating** (on / off).

**Fairness rule:** students see the scoring settings from day one. Settings **lock when the project starts**. Any teacher change mid-project is logged and shown to the group.

**A way to disagree:** before submission, any member can add a comment on the report explaining why they think it's wrong. The teacher sees it with the report.

**The report is evidence + explanation, never an automatic grade.** The teacher (or group) makes the final call.

---

## 7. Communication

**Nudge ladder** (for someone who goes quiet):
1. In-app notification
2. Email to school email
3. Daily summary ("You have 2 tasks due tomorrow")
4. After 3+ days of silence on an overdue task → group gets option to **reassign** it. Silence appears in the report automatically, so nobody has to snitch.

**🚨 Urgent ping** (no voice calls, no phone numbers):
- Unlocks when a task is **≤ 2 days from due and not started**, or overdue. An Urgent ping button appears next to that member for teammates.
- Sends a **loud push notification + email**. **No phone numbers, emails or contact info are ever shared** between students.
- Message: "Your group needs you on 'Slides 4–6,' due in 2 days."
- Rules: only teammates, only about that task; **quiet hours 9pm–8am**; max **2 pings per day** per person; paused on excused days.
- Recipient can tap **"I'm on it"** or **"I need help."**

**What is built (Dec 24):** reminders on the site for tasks that are due soon or late, the urgent ping, both answers, taking over a task of someone who has been silent for 3 days, check-ins, and a chat with a thread for every task. The regular check (section 4) sends the reminders. Whoever turns them on also gets **notifications** on a phone or laptop: a reminder, a ping, a mention, a teammate who is stuck, and a time to meet. None between 9pm and 8am. They use the browser's own free service (Web Push), with our own code in `src/backend/push/`, no package and no sign-up. They only work once `PUSH_PUBLIC_KEY` and `PUSH_PRIVATE_KEY` are set (`npm run push-keys`). **Not built:** emails, because every free email service needs a sign-up and a domain.

**"I'm stuck" and "Busy this week"** (feature 17): on the Overview, with a short note. The group sees it next to the name until it is taken back or the day has passed. The teacher doesn't see it, and it changes no score.

**Finding a time to meet** (feature 15): somebody asks, everyone marks the hours they are free, and the page lists the hours that work for the most people. One of them picks, and everyone can put it in their own calendar (.ics file). One open question at a time. Hours are in New York time.

**Neutral wording everywhere:** for example "No response to 3 pings in the last 2 days," never blaming language.

---

## 8. Screens

**Built (Dec 23 and 24):**
1. **Landing:** what the app is, a finished essay from a made-up group with everyone's share, and **"Try to take the credit"**, where visitors change a sentence and see who still gets the credit. Its rules copy `scoring/`: if 0.8, 6 words or half credit change there, change `src/frontend/landing/credit.ts` and the text on the page too.
2. **Dashboard:** your projects as folders (the one due first comes first), the next thing due, and the next two weeks as a calendar
3. **New project:** name, class, due date, and the honest limit from section 3. Later: rubric upload, scoring mode
4. **Project home**, tabs:
   - **Overview** (first steps, what needs attention, points per person, who is stuck or busy, finding a time to meet, latest changes)
   - **Tasks** (board, filters, assign, agree to split, an **Auto-split** button that shares out the tasks nobody has taken yet, and **Add tasks from a rubric**)
   - **Chat** (the group chat; every task has its own comments too). Only the group can read it
   - **Files** (linked Docs and Slides, whether each one is being tracked, make a new empty Doc or Slides, "We worked on this together", photos and files of work outside Google). Later: repos
   - **Report** (everyone's share, wrote / edited / together, a sentence per person, the text marked with who wrote what, "does this look right?", comments, rating teammates). Section 6 says who sees which part
   - **Submit** (checklist, the teacher's email, turn in, the teacher's link, take it back)
   - **Settings** (details, people, class, days off, invite code, leave or delete the project)
   - Plus an **invite page** with a big QR code and code to show on a screen
5. **Connectors:** Google Drive. Later: GitHub, Microsoft, Upload
6. **Your account:** name, Drive connection, notifications on this device, download my data, delete my account
7. **Help** (with a search box) and **Privacy** (written for students, with a part for school IT offices), plus the feedback form
8. **The teacher's link** (`/t/…`): the finished files as PDFs and the report. Works without an account (section 9)
9. **Developer mode:** a password on the sign-in page opens a made-up project (feature 8b)

10. **Classes** (for teachers): make a class and get a code, choose what counts the most, see every group with its progress, open its report before and after it is turned in, confirm days off, and mark a suggested deduction as used

**Dropped:** a separate Progress tab. The report is live, so it would show the same thing twice.

**Look:** yellow (`#ffd61f`) and near-black, plain white pages, big wide headings. Each group member keeps one colour everywhere (cards, bars, essay highlights), and their name is always written next to it. Colours and shared classes live in `src/app/globals.css` and `src/frontend/shared/styles.ts`. Works in light and dark mode.

---

## 9. Submission

1. The group opens **Submit**. A checklist shows what isn't finished: tasks nobody has, files that aren't tracked, people who haven't said whether the report looks right (or written a comment). **It never stops the group,** because a real deadline doesn't wait. What is still open is written into the report for the teacher.
2. Any member can turn the project in. The teacher's email address is optional. It decides who gets to see the private parts of the report (section 6).
3. The site takes **one last copy** of every file, even if Google says nothing changed (its changed time can be over a minute late), and works out the report one last time.
4. **Freeze:** every Doc and Slides file is saved as a PDF, the report is saved as it is, and the project is closed. The database refuses changes to a closed project too, not just the site. People can still leave it or be removed, and it can still be deleted. That also deletes the teacher's link, the PDFs and the report. Later: the exact GitHub commit.
5. The teacher gets **one read-only link**: the PDFs and the report. It works without an account.
6. If the class doesn't use the app: the report can be printed or saved as a PDF, to turn in anywhere together with the files.
7. The group can **take the project back** for 30 days, change something and turn it in again. The link stays the same. Unfinished tasks of people who left in the meantime are free again. After 30 days the saved copies and the email addresses of outside editors are deleted. The PDFs and the report stay.

---

## 10. Privacy and safety (non-negotiable)

- Only files the group explicitly connects are ever read. Never scan a whole Drive.
- Students see their own data first.
- No phone numbers, no location, nothing beyond name, school email and project data.
- Encrypted in transit and at rest. **Supabase row-level security** so users only see their own projects.
- Teachers only see their own class: the report, how many tasks are done, uploads and days off. They can't read the chat, the check-ins or the reminders (the database refuses it, not just the site).
- **Raw snapshots (full text) are deleted 30 days after submission.** Only counts, attributions and the frozen submission are kept.
- Projects archive after the semester; auto-delete after ~1 year unless kept.
- **Student tokens:** Google tokens for minors are encrypted, only needed scopes are kept, and tokens are deleted when a project is archived or the user deletes their data.
- **No ads, no selling data, no training AI on student work.**
- **Until IRB + school approval:** only Ayaan's test accounts and consented volunteers. The app is labeled a **research prototype** and not opened to the public.
- Real classroom use beyond the pilot only after a **student data privacy agreement** through the school / center director.
- **School accounts may block the app:** Google Workspace for Education likely blocks outside apps for students under 18 unless school IT approves (to verify). Test accounts are fine for Experiment 1; a classroom pilot needs IT approval early.
- Minimum age 13 (COPPA).

### AI usage rule (important)
Free AI APIs may log or train on prompts, so:
- **Never send student names or student work** to any AI API.
- Our own code computes everything. AI only turns **anonymous numbers** into a sentence.
  ✅ Send: "Member A: 42% of final text, 4/4 tasks on time. Member B: 8%, 1/3 tasks, inactive 9 days. Write a short neutral summary."
  ❌ Never: names or essay text.
- Swap "Member A" back to real names on our own server.
- Rubric reading and AI task sizing send nothing at all: the model is our own, part of the site, and has only learned from made-up tasks. It must never learn from what students write.

---

## 11. Tech stack (chosen Dec 20 — the Day 1 spike confirms the Google parts)

Rule: **free forever / open source first, free tiers second, never trials.** If a free tier runs out, the app keeps working (just slightly worse).

### Who writes what
| Part | Language | Written by |
|---|---|---|
| Website pages, server routes, login, connectors, snapshot job | **TypeScript** | Claude (Ayaan reviews) |
| Combining the signals, the t-test (`load_errors` and `compare_methods` in `experiment/stats.py`) | **Python 3.11** | **Ayaan typed** it from Claude's step-by-step explanations |
| Text diff + attribution | **Python 3.11** | Ayaan typed the first version, Claude rewrote most of it |
| Slides comparison (`scoring/slides.py`) | **Python 3.11** | Claude wrote it and explains it |
| Content share, the other four signals, flags, their tests, experiment runner, error calculation, rater agreement and choosing the weights | **Python 3.11** | Claude writes and explains it (check the VJAS AI rules before the experiment parts) |
| Auto-split (balances tasks by size: S=1, M=2, L=3) | **Python** | **Ayaan typed** it |
| Database table definitions (SQL) and row-level security rules | **SQL** | **Claude writes** them. Ayaan reviews each table with Claude's explanation |
| Everything else: website, login, Google connector, snapshots, storage, reports, developer mode | **TypeScript** | **Claude writes** them |

The live app calls the Python scoring engine as a **Vercel Python function** in the same repo. Experiment scripts and stats run locally.

### Code structure: three layers
Every part of the code belongs to one layer, and calls only go downward (frontend → middle → backend):

| Layer | What it does | Rule |
|---|---|---|
| **Frontend** | Pages, components, browser code | Only shows things. Never calls Google or the database directly |
| **Middle** | Handles requests: checks login, validates input, runs app logic, chooses what to show | The only layer that talks to both sides |
| **Backend** | Google API clients, database (Supabase tables + RLS), storage module, snapshot jobs, Python scoring engine | Knows nothing about pages |

Folders:
```
src/app/        Next.js routing only (thin files that point into the layers)
src/frontend/   UI components and page content
src/middle/     route handlers, auth/session, services (projects, tasks, connectors)
src/backend/    Google clients, database access, storage module
supabase/       SQL tables, RLS rules, database tests, the timer for the snapshots (backend)
scoring/        Python scoring engine (backend)
api/            score.py: how the site online asks scoring/ (a Vercel Python function).
                On a laptop the site starts `python -m scoring` itself
experiment/     Experiment 1: scenario files, the programs that run them, the answer keys and the
                error calculation. Its README.md says how to use it. Never part of the website
docs/           how-it-works.md: every part in plain words, for Ayaan to explain it
google-test/    Day 1 Google access test (a separate small program, same three layers)
```

### Stack
| # | Need | Choice | Cost |
|---|---|---|---|
| R1 | Web pages, installable (PWA) | **Next.js** (React, App Router) + TypeScript | Free |
| R2 | Server code (tokens, API routes) | **Next.js server routes** | Free |
| R3 | Run Python scoring in the live app | **Vercel Python function** | Free tier |
| R4 | Database with per-user privacy | **Supabase Postgres** + row-level security. Develop against the cloud project (no local Docker) | Free tier |
| R5 | Login | **Supabase Auth**, Google provider (name + email only). Drive is connected separately (section 4) | Free tier |
| R6 | Snapshots every ~2 min | **Supabase pg_cron + pg_net → site route `/api/jobs/snapshots`** (TypeScript) | Free tier |
| R7 | Hosting | **Vercel** Hobby (free subdomain `[name].vercel.app` to start) | Free tier |
| R8 | File storage | **Supabase Storage** (1 GB) to start. Plan: add **Cloudflare R2** and **Backblaze B2** (~40 GB total) behind one storage module, for a **per-user upload quota of up to 2 GB** | Free tiers |
| R9 | Keep Supabase awake | **GitHub Actions** daily ping (also the backup scheduler) | Free |
| R10 | Google file access | Drive API (revisions), Google Picker, Docs/Slides/Sheets APIs; Drive Activity API only if allowed | Free |
| R11 | Tests | **pytest** (Python) + **Vitest** (TypeScript) | Free |
| — | Text diffing | Python `difflib` (built in) on word lists for attribution; **jsdiff** (`diff` npm) if TypeScript needs a diff (diff-match-patch is archived) | Free |
| — | Stats | `scipy` (paired t-test), `pandas` | Free |
| — | GitHub connector | GitHub API / GitHub App | Free |
| — | Microsoft connector | Microsoft Graph API | Free |
| Later | Email | Brevo (no domain needed) or Resend (needs a domain) | Free tier |
| R12 | Push notifications | Web Push, written ourselves with Node's own `crypto` (iPhones need the site on the home screen) | Free, no sign-up |
| Later | Analytics | PostHog or Umami, only after the pilot is approved (minors' privacy) | Free |
| Later | AI summaries (optional) | Template text first; fallback chain **Groq → Gemini (Flash-Lite) → NVIDIA NIM → template text** | Free tiers |
| — | Site quality check | **Google Lighthouse** (speed, accessibility, best practices) | Free |
| — | Domain | GitHub Student Developer Pack (free first year; check the renewal price). Helps with Google verification and email | ~$0 first year |

**Storage notes:**
- The 2 GB is a **cap per user, not space reserved for each user**. 40 GB fully covers 20 users at the cap; most users will use far less.
- All storage goes through **one storage module**, so the app doesn't care which provider holds a file. It tracks each user's usage against the quota.
- Check each provider's current free limits and terms before relying on them. Cloudflare R2 needs a card on file. Pooling several free accounts with one provider may break that provider's terms.

**AI chain rule:** model names live in **one config setting**, not hard-coded. If every AI fails, use the template: "Jordan wrote 42% of the final doc and finished 4/4 tasks on time." NVIDIA NIM is dev/prototype only; check terms before launch.

**UX rules:** one-click Google sign-in · new project + invite in under 60 seconds · fast on cheap school Chromebooks · works on phones · never a blank screen (always say what to do next) · friendly error messages, never codes · accessible (text size, keyboard, screen readers) · feedback button on every page · test with real groups early. School Chromebooks/Wi-Fi may block unknown sites → get IT to allowlist.

---

## 12. Data model

The exact version is in `supabase/migrations/`. The main tables:

- **users**: id, name, school_email, role (student/teacher), created_at
- **classes**: id, teacher_id, name, roster[], scoring_settings
- **projects**: id, class_id (nullable), name, due_date, rubric, scoring_mode, scoring_weights, peer_rating_enabled, settings_locked_at, status (active / submitted), is_demo
- **members**: project_id, user_id, invited_email, joined_at (null = never joined), google_connected_at
- **tasks**: id, project_id, title, size (S/M/L), size_source (rubric/ai/teacher), owner_id, due_date, status, agreed_by[], completed_at
- **excused_days**: id, project_id, user_id, date, confirmed_by (nullable)
- **connector_accounts**: user_id, provider, tokens (encrypted), connected_at, token_expires_at
- **linked_items**: id, project_id, provider, external_id, linked_by
- **snapshots**: id, linked_item_id, taken_at, previous_check_at, content (compressed), revision_ref, delete_after
- **tracking_gaps**: id, linked_item_id, user_id, from, to, reason
- **activity_events**: id, linked_item_id, user_id (or external_editor_email), type, timestamp, size_of_change
- **together_tags**: id, linked_item_id, section_ref, tagged_by, tagged_user_id, confirmed_at
- **messages**: id, project_id, task_id (nullable), sender_id, text, sent_at, seen_by[]
- **checkins**: id, project_id, user_id, text, blockers, created_at
- **nudges**: id, project_id, from_id, to_id, task_id, type (notification/email/urgent), status, created_at
- **statuses**: project_id, user_id, kind (stuck/busy), note, until_day, set_at
- **meetings**: id, project_id, created_by, topic, first_day, days, first_hour, last_hour, picked (null = still open)
- **meeting_answers**: meeting_id, user_id, free[] (hours like 2027-02-21T16)
- **push_devices**: id, user_id, endpoint, p256dh, auth, created_at. Browsers with notifications turned on
- **peer_ratings** (private): project_id, rater_id, ratee_id, points
- **reports** (server only): project_id, fingerprint, report, made_at. The newest report of an open project, kept until something changes
- **report_confirmations**: project_id, user_id, shares (as they were on the screen), confirmed_at
- **report_comments**: id, project_id, user_id, text, created_at
- **suggested_deductions**: id, project_id, user_id, amount, applied_by (nullable), applied_at
- **submissions**: id, project_id, frozen_files[], report (server only), teacher_link_token, teacher_email, submitted_by, submitted_at, taken_back_at
- **stored_files**: id, project_id, user_id, provider (supabase/r2/b2), object_key, size_bytes, created_at (used to enforce the per-user 2 GB quota)
- **audit_log**: who changed what (scoring settings, reassignments, deductions, turning in)
- **demo_accounts**, **demo_tries** (server only): for developer mode

---

## 13. VJAS research plan (IRP 2026–27)

**Deadline:** Feb 21, 2027.
**Process:** use the **SDLC** as the engineering process and paper structure:
1. Planning (problem, question, goals, IRB) → 2. Requirements → 3. Design → 4. Implementation → 5. Testing → 6. Deployment & maintenance.

**Research question:** Can an automated system measure individual contributions in group projects accurately enough to match what actually happened?

### Hypotheses (set before collecting data)
- **Main 1 (error target):** average error under **10 percentage points per member** against the value key.
- **Main 2 (vs today's method):** the combined evidence-based system has lower error than **peer rating alone**, which is what teachers use today.
- **Supporting 1 (catching):** places at least **90%** of members who are truly below the fair range below it, while wrongly placing under **10%** of members who are truly inside it below it. ("Below range" here is the score result, not the pattern flags in section 6.)
- **Supporting 2 (signals):** all five signals combined beat content share alone.

### Definitions (write down before collecting data)
- **Error** = average percentage points off from the true split, per member.
- **Caught** = a member truly below the fair range lands below it in the system.
- **Wrongly flagged** = a member truly inside the fair range lands below it. This is the worse mistake for a school tool, so both are reported separately.

### Experiment 1 — Accuracy (main data, no human participants)
- Framed as a **controlled lab test**: the claim is "the system matches a known split under controlled conditions." The paper's limits section says the data is scripted and that Experiment 2 is the real-world test.
- 5 test Google accounts controlled by Ayaan. The fifth is only for scenario 21, a group of five. Each project runs in **under 7 days** (token limit).
- **Ground truth comes from a plan, not character counts:** each test account gets a fixed set of tasks, including **non-writing work** (research notes, uploaded images, organizing).
- **Two answer keys** (time alone isn't contribution: someone can spend 3 hours writing 30 words while someone else finishes their whole part in 3 hours). Error is reported against each:
  - **Value key (main):** 2–3 outside raters score each person's finished pieces against the rubric, without seeing the plan or the system's numbers. Their average = true split of what was delivered. Report **inter-rater reliability** (how much raters agree): the intraclass correlation ICC(2,1) of each person's percent, after taking off a fair share.
  - **Effort key (second):** minutes logged per task = true split of how hard each person worked.
  - The app's rubric/AI task sizes are **tested against** these keys, never used as the answer key (otherwise the task signal matches by design). Bonus finding: how close AI sizing gets to real value and effort.
  - Report which signals track value and which track effort.
- **Communication signal in scripted projects:** check-ins (feature 11) and urgent pings (feature 14) may not be built in time. If not, the scenario files script that signal's data (check-ins done, task comments, nudge responses) by a written rule set, like peer ratings. Report this in the limits section.
- **Peer ratings in scripted projects** are made up, so they follow a written rule set before running (for example: friends rate generously, one rater holds a grudge). The real peer rating comparison comes from Experiment 2.
- **Weights without overfitting:** split the scripted projects in half. Pick the best weight set (presets plus variations) on the first half only, then report error on the second half, which the weights never saw. Report the tuned set and the locked Balanced set side by side and say which is the honest number. The sets that are tried: the four presets of section 6, and each of them with 5 or 10 points moved from one signal to another (146 sets, `experiment/stats.py`).
- **Each signal alone vs all five combined** (e.g. content-only error X% vs combined Y%).
- **Scenarios to include:**
  - Members near both edges of the fair range (e.g. 8%, 12%, 15%, 20% in a group of 4), not just 0%.
  - Sneaky freeloaders: very active but adds little; one big paste at the end.
  - One person typing while others talk; pasting from a personal doc.
  - Two people editing at the same time.
  - Gaming: rewording a teammate's text, deleting others' text, tiny-edit padding.
  - Editors who rewrite a weak section.
  - Text later deleted; last-minute work.
- **Data, three layers (tentative: Ayaan may drop some and add others):**
  1. 1–2 projects run by hand for realism.
  2. **WikiWho benchmark** (Wikipedia word-attribution tool with a hand-checked answer key made by other researchers): run the content attribution on its data and compare accuracy. https://www.mediawiki.org/wiki/WikiWho
  3. 20+ scripted projects run automatically (a script types into the docs as each test account via the Google Docs API, following scenario files), plus a simple stats test (e.g. paired t-test).
- **Removing Ayaan's bias (tentative; no certified "contribution grader" exists):**
  1. Outside answer key: WikiWho's.
  2. Blind outside raters + inter-rater reliability.
  3. **Lock the plan first:** scenarios, answer keys and error formula committed to GitHub or emailed to the teacher before running anything (timestamp proof).
  4. Friends write some of the scripted scenarios, sealed before running.
  5. A script compares output to the answer key and computes error, so no number is a judgment call.
- **Optional baseline:** compare the system's error to a person estimating the split from Google Docs version history alone.
- **Site quality (separate, smaller claim, tentative):** Google Lighthouse scores for speed and accessibility.

### Experiment 2 — Real volunteers + classroom pilot (bonus, needs IRB approval FIRST)
- Volunteer groups of Ayaan's friends doing a short real group task, with consent forms (and parent permission for anyone under 18).
- If possible, 1 teacher with a few real groups and one real project.
- Surveys: perceived fairness, teacher time saved, number of disputes vs before.
- Needs review board approval + consent forms + parent permission for minors **before** anyone touches the app.
- Optional early step: talk to 1–2 teachers about what they'd need (a needs conversation, not testing on students; check with the sponsor whether this needs IRB).

### Related work (background section)
- WikiWho (word-level authorship in Wikipedia): https://www.mediawiki.org/wiki/WikiWho
- University of Auckland, Google Docs writing analytics for collaborative writing
- 2025 arXiv paper on AI contribution evaluation for group work: https://arxiv.org/pdf/2511.07667

### AI use and disclosure (ISEF / Form 2A)
- AI-written code is allowed **if disclosed**: cite which portions are AI-generated. Check VJAS's own handbook for stricter rules (for example, whether a prompt log is required).
- AI writes most of the code. Ayaan typed some key parts (section 11) and has to understand all of the **scoring engine, experiment scripts and data model**.
- Data interpretation must be Ayaan's own.
- **No AI marker comments in code files.**
- **No AI log.** Instead, the paper ends with **one paragraph declaring AI use**: how Ayaan got the idea, how he explained it to and worked with Claude, which code he wrote himself, and which code Claude wrote. The "who writes what" table in section 11 says which parts are which.

---

## 14. Timeline

**Overall plan:**
1. **Build from Dec 19** through winter break, finishing the main project.
2. **Collect data right after winter break.** Lock the experiment plan before collecting.
3. **Write the paper in the last 3–4 weeks** before Feb 21, 2027.
- Send the **IRB / consent form request** to the sponsor as early as possible (ideally during break), since volunteer data comes right after break and approvals can take weeks.

**Winter break build:**
| Day | What |
|---|---|
| **Day 1 (Dec 19)** | **Tech spike** (automated test script): sign in with drive.file, pick a doc with Google Picker, read its revision history, try Drive Activity, confirm token behavior. Confirms the stack before anything else |
| Days 2–3 | Next.js + Supabase + Vercel deployed; Google sign-in |
| Days 4–5 | Projects, invites, tasks |
| Days 6–8 | Google Doc linking (Picker, drive.file) + scheduled snapshots (pg_cron) + keep-alive |
| Days 9–11 | Scoring: diff snapshots, attribution (wrote / edited / shared), survival |
| Days 12–13 | Report page + template summary + teacher link |
| Days 14–15 | Scripted-project runner + test accounts; bug fixes |
| Days 16–17 | **Buffer** (holidays) |
| After break | Remaining features in order (section 5), Slides Level 2, Experiment 1, Experiment 2 if approved |
| Last 3–4 weeks | Paper, presentation (check VJAS format: oral talk vs board), practice |
| Hackathons | Dec 25: SLAY HACKS (5 PM ET), Dev Winter of Creativity and Creators AI Winter Challenge. Ayaan checked the age rules of all three. Then GenHacks (Dec 26, 5 PM ET), ConstructEd (Dec 28, 11:45 PM CT). Agora Edtech Sprint (Dec 28, 5 PM ET) only if the organizers allow someone under 18 on the team (section 18) |

**Where it stands (Dec 24):** everything up to Days 14–15 is built, about a week early. Experiment 1 itself hasn't started: it waits for the signed forms and the locked plan (section 18). The program that runs it was only tested with a pretend Google so far. The statistics (Task 29), the Slides comparison and all features from section 5 are done too. Next: the hackathon entries (section 18), then the experiment.

**Experiment 1 minimum** (what must work to collect data): snapshots + attribution + scoring + the scripted-project runner. If behind schedule by Day 10, finish this first and do the screens after.

---

## 15. Still open

- [x] **Tech stack chosen** (Dec 20, section 11). Google parts still confirmed by the Day 1 spike
- [x] Run the Day 1 spike (section 4 checks): main checks passed Dec 20
- [ ] Spike follow-ups: second-account email check; refresh token on/after Dec 27; drive.file sensitivity in the console
- [x] Google Cloud project, OAuth consent screen (Testing), OAuth client, restricted Picker API key (Dec 20, personal account). Keys are in Ayaan's secrets folder, not in the repo
- [x] App skeleton + database schema with privacy tests (Dec 21, run locally only)
- [x] Create the Supabase project and load the schema into it (Dec 22)
- [x] Privacy follow-ups fixed in `20261222000000_privacy_followups.sql` (10 tests pass locally)
- [x] Load `20261222000000_privacy_followups.sql` into Supabase (Dec 22)
- [x] Load the three newer migrations into Supabase: task agreement, snapshot tracking, file storage (Dec 22)
- [x] Load `20261223000000_review_fixes.sql` into Supabase (Dec 23)
- [x] Slides comparison (Task 35, Dec 24): `scoring/slides.py`. Tested with a pretend Google only
- [ ] Switch on the **Google Slides API** in the Google Cloud project (free), then try a real deck: move a slide, add a comment, and look at the report. Do it before a real group links a deck, because the saved text looks a little different from then on
- [x] Scoring settings: a project gets the weights of its class when it joins, and keeps them (Dec 24)
- [x] Report page (Tasks 23 and 24, Dec 24, sections 6 and 8)
- [x] Submission feature and teacher's link (Task 25): a turned-in project can't be changed in the database either, saved copies get a date to be deleted on, and one last copy of every file is taken first (Dec 24, section 9)
- [x] Load `20261224000000_report_and_submission.sql` into Supabase (Dec 24)
- [ ] The "all work in the last 24 hours" flag doesn't know about work from before a file was linked, so it can show up for someone who worked early. Fix before Experiment 1, or name it in the limits
- [x] Uploads feature: up to 4 MB through the site, because Vercel limits request size. Photos are made smaller in the browser first (Dec 24)
- [ ] Load `20261225000000_group_tools.sql` into Supabase. Until then chat, check-ins, reminders, uploads, days off and classes don't work on the real database
- [ ] After it, load `20261226000000_planning.sql`. Until then "I'm stuck", finding a time to meet and notifications don't work on the real database
- [ ] Notifications: run `npm run push-keys` once and put both lines in `.env.local`, later also in Vercel. Then try it on a real phone; so far it was only tested in an invisible browser
- [x] Hide the separate peer-rating number from teammates in small groups (Dec 23, section 6)
- [x] Days off pause reminders right away, and count in the report once a teacher confirms them (Dec 24)
- [ ] Backup scheduler for snapshots (GitHub Actions), once the site is online
- [x] Only chosen testers can sign in when the site is online (Dec 25, the list `TESTERS`)
- [ ] Before Google or a school checks the app: put a contact address on `/privacy` (the feedback form needs sign-in)
- [ ] Ayaan confirms two promises on `/privacy`: work is only used for research with written consent (and a parent's, under 18), and things people can't delete themselves are deleted when they ask
- [ ] Exact times of tasks can be read by teammates through the database directly; the site only shows days. Hide them there too
- [ ] When the site is online: set `DEMO_PASSWORD` (12 characters or more), `DEMO_OPEN`, `TESTERS` and `GOOGLE_PUBLISHED` in Vercel (`docs/going-online.md`)
- [ ] When the site is online: set `CRON_SECRET` in Vercel and run `supabase/cron/snapshots.sql`. Locally, `npm run snapshots` does this job. In Vercel's project settings, also tick "Enable access to System Environment Variables": without it the site can't find the Python scoring
- [ ] Google Cloud: add redirect URIs `http://localhost:3000/auth/callback` and `http://localhost:3000/api/google/callback`, and `http://localhost:8765` for the experiment; add the school account as a test user
- [ ] Create the 5 test Google accounts (the fifth is for scenario 21) and add them as test users
- [x] Experiment runner (Task 27): plays the scripted projects, tested with a pretend Google only (Dec 24, `experiment/README.md`)
- [ ] Try one short scenario with real Google after the forms are signed and the plan is locked, then `drop` it. It isn't data
- [x] Repeat the Google setup test with a school account: blocked by the school admin (Dec 22)
- [ ] Ask the school's IT (with the VJAS sponsor) to trust GroupSplit's OAuth client ID; check whether school Docs can be shared to personal accounts
- [ ] Apply for the GitHub Student Developer Pack (domain)
- [ ] Publish the repo from GitHub Desktop, private at first (`docs/going-online.md`)
- [ ] Set up Cloudflare R2 + Backblaze B2 storage and the per-user 2 GB quota
- [x] **Name:** GroupSplit (may change). Domains checked (section 1)
- [ ] Claim `groupsplit.me` or `groupsplit.tech` through the Student Pack once approved
- [x] Gradual deduction below the fair range: a straight line up to 50% off the grade (Dec 23, section 6)
- [ ] Whether members above 1.3× a fair share earn extra points
- [ ] Members who never joined: decide whether they count in the group size, and whether a deduction is suggested for them (0% may only mean the app couldn't see their work)
- [ ] Partial credit fraction for editing (start at half, test in Experiment 1)
- [ ] Similarity threshold for "small rewording keeps original credit"
- [ ] Source for Balanced weights, or choose from Experiment 1
- [ ] Before the plan is locked: may the best weights give peer rating more? In the scripted projects the ratings are made up from the minutes, so weights that lean on them look too good. Either keep peer at 20 while choosing, or name it in the limits
- [ ] VJAS-specific AI rules (check handbook) and IRB process at school
- [ ] Teacher sponsor / center director for IRB, school IT approval and pilot
- [ ] Verify Google Workspace for Education blocking of outside apps for under-18 students
- [ ] **VJAS:** find the adult sponsor; get the research plan and forms signed **before** any data collection (section 18)
- [ ] **VJAS:** write and timestamp the plan-lock document (section 18)
- [ ] **VJAS:** recruit 2–3 outside raters for the value key
- [ ] **VJAS:** check the judging format (oral talk with slides vs poster board) and the form deadlines
- [ ] **VJAS:** paper outline + citations list
- [ ] **Hackathons:** events are picked (section 14). Ayaan reads the Rules tab of each one before entering, for the "new code" rule, the AI-use rule and the age rule
- [x] **Hackathons:** demo mode (fake group, no Google sign-in): built Dec 24 as developer mode
- [ ] **Hackathons:** decide when the repo goes public
- [ ] Plan B if the Day 1 spike fails (section 18)

---

## 16. Rules for any Claude working on this repo (put in CLAUDE.md)

```markdown
# Project rules
- Read SPEC.md before any task.
- Follow the build order in SPEC.md sections 5 and 14. Don't skip ahead. Day 1 tech spike comes first.
- Don't write code until Ayaan says to start.
- When a decision changes, update SPEC.md and add a dated line to its decisions log (section 17).
- Never send student names or student work to any external AI API.
- Free tools only (free forever / open source first, free tiers second, never trials).
- Only request the drive.file Google scope. Never request full Drive access.
- Claude writes TypeScript, at a professional level, the way an experienced developer would. No "AI-generated" marker comments.
- Code is organized in three layers: frontend (pages/UI), middle (request handling + logic), backend (Google, database, storage, Python scoring). See SPEC.md section 11.
- Claude writes all code that is still to do, Python included, and explains it (changed by Ayaan on Dec 24). Ayaan typed Auto-split (Task 9), the first version of attribution (Task 16), combining (Task 19) and the t-test in the statistics (Task 29).
- Explain new code in plain, simple words so Ayaan can understand every line.
- The scoring engine, experiment scripts and data model are the research core: Ayaan must be able to explain all of it, including the parts Claude writes.
- No AI log files. AI use is declared in one paragraph at the end of the paper (section 13).
```

---

## 17. How the Claudes share this project

There is no live link between Claude chat, Claude Duet and Claude Code. **This file is the shared memory.**
- Whoever changes a decision updates this file and adds a dated line to the decisions log below.
- Claude Code reads it via `CLAUDE.md` every session.
- Note: Claude Duet's promotional credit covers work done in Duet, **not** Claude Code sessions (those use Pro plan limits). Save Pro limits for coding.

### Decisions log
- Dec 18, 2026: Chose this project for VJAS (replacing the SDLC tool); SDLC used as the process.
- Dec 18: Users = student-first; teacher view added last.
- Dec 18: All connectors available as modules like Claude connectors.
- Dec 18: All 17 features included, built in priority order. Scope kept as is; adjust later if needed.
- Dec 18: Scoring = 5 signals, 100-point peer split, flags only by default; Automatic mode + Teacher's-choice presets; settings lock at project start.
- Dec 18: 8 screens approved. Website first (PWA), native app later if needed.
- Dec 18: Free/open-source only; AI fallback chain Groq → Gemini → NVIDIA → template; only anonymous numbers sent to AI.
- Dec 18: ~25–50% hand-typed with full understanding (scoring engine, experiments, data model); all AI use logged and disclosed.
- Dec 18: Ground truth = planned tasks incl. non-writing work, not character counts.
- Dec 18: Peer rating off for groups of 2, weight redistributed.
- Dec 18: In-app calling replaced by urgent ping (push + email); no phone numbers shared.
- Dec 18: Name not decided (tried Fair Share, GroupSplit). Should cover the whole app.
- Dec 18: Added school account blocking, never-joined members, disagreement comments, accuracy definition, token security.
- Dec 19: Experiment 1 framed as a controlled lab test; Experiment 2 adds friend volunteers with consent forms, plus one teacher if possible, all after IRB.
- Dec 19: Weights picked on half the scripted projects, error reported on the other half; tuned and Balanced reported side by side.
- Dec 19: Task sizes come from teacher rubric or AI, not students. Two answer keys: value (blind outside raters, main) and effort (minutes).
- Dec 19 (tentative): Three data layers (by hand, WikiWho benchmark, 20+ automated + stats test); five anti-bias steps; Lighthouse for site quality.
- Dec 19: Fair range 0.7×–1.3× fair share for every group size; below it, a gradual deduction is suggested and the teacher applies it with one click.
- Dec 19: Hypotheses set: error under 10 points; beats peer rating alone; 90%/10% catch targets; combined beats content-only.
- Dec 19: Google testing-mode 7-day token limit confirmed: projects under 7 days, reconnect prompt, gaps shown as "not tracked."
- Dec 19: Attribution = own snapshots + Drive revision history; simultaneous edits shared; Drive Activity only a bonus.
- Dec 19: Snapshots via Supabase pg_cron + GitHub Actions keep-alive.
- Dec 19: Slides Level 2 moved before the fair; GitHub Level 2 after.
- Dec 19: "Worked together" tags; small rewording keeps original credit; wrote vs edited columns with partial editing credit.
- Dec 19: Peer ratings private, with collusion flags. Excused days, photo proof for paper work, neutral wording, detailed timelines visible only to the student and teacher.
- Dec 19: Teacher read-only link built with submission. Communication signal doesn't use chat.
- Dec 19: Research prototype only until approvals; raw snapshots deleted 30 days after submission; row-level security.
- Dec 19: Plan = build from Dec 19 through break, data right after break, paper in last 3–4 weeks. Day 1 tech spike + 2 buffer days; Experiment 1 minimum first if behind by Day 10.
- Dec 20: Tech stack chosen: Next.js + TypeScript on Vercel, Supabase (Postgres + RLS, Auth, Storage, pg_cron), Python scoring as a Vercel Python function, pytest + Vitest, GitHub Actions keep-alive.
- Dec 20: Languages: Claude writes TypeScript; Ayaan hand-types the Python (scoring, attribution, experiments, stats) from Claude's explanations. Three code markers (section 13).
- Dec 20: Google sign-in asks only for name and email; "Connect Google Drive" (drive.file) is the next onboarding step, skippable.
- Dec 20: Storage: start on Supabase Storage. Add Cloudflare R2 + Backblaze B2 (~40 GB) behind one storage module, for a per-user upload quota of up to 2 GB. Snapshots gzip-compressed; photos shrunk before upload.
- Dec 20: Task sizes before AI sizing exists: teacher rubric, or creator-proposed sizes the whole group agrees to.
- Dec 20: Hypothesis "catching" reworded to mean below-range placement, not pattern flags. Communication signal may be scripted in Experiment 1.
- Dec 20: Text diffing with Python difflib (jsdiff for TypeScript); diff-match-patch dropped (archived).
- Dec 20: Apply for the GitHub Student Developer Pack (free domain).
- Dec 20: No AI log files and no separate DECISIONS.md. AI use is declared in one paragraph at the end of the paper; decisions stay in this log.
- Dec 20: No code until Ayaan says to start.
- Dec 20: No AI marker comments in code; disclosure only in the paper's final paragraph. Code organized in three layers (frontend / middle / backend), written at a professional level. Day 1 test lives in `google-test/`.
- Dec 20: Day 1 spike passed (7/8). Revisions + editor emails readable under drive.file; Google merges edits, so own snapshots are required; linking requires edit access; Drive Activity dropped; create files via the Drive API.
- Dec 20: Split confirmed. Ayaan hand-types the Python research core plus one simple feature: Auto-split. Claude writes all TypeScript, the SQL tables, and the row-level security rules.
- Dec 20: Name = GroupSplit (may change). .com/.app taken; .me/.tech/.dev appear free. An iOS bill-splitting app with the same name exists.
- Dec 20: Developer mode (feature 8b) = password-protected test/judge login with fake data only.
- Dec 20: Google Cloud project tested on localhost first; personal (home) account first, then a school account.
- Dec 20: Google Cloud setup finished on the personal account (consent screen in Testing, drive.file scope, OAuth client, Picker API key restricted to localhost). Secrets stay outside the repo.
- Dec 20: The project targets both VJAS and hackathons. Added section 18 (competition plan: VJAS forms and plan lock, hackathon rules, demo mode, shared needs, Plan B).
- Dec 21: App skeleton built (Next.js 16, three layers, landing page, `/api/health`, server-only Supabase clients). GitHub Actions: CI (typecheck + build) and daily Supabase keep-alive.
- Dec 21: Database schema written as one migration (`supabase/migrations/`): all section 12 tables, RLS on every table, `create_project` / `join_project` functions. Privacy tests in `supabase/tests/rls.test.sql` (62 checks, all pass locally).
- Dec 21: Tasks 5–7 built (not yet tried with a real Supabase project): Google sign-in through Supabase Auth (openid/email/profile), onboarding "Connect Google Drive" via our own OAuth flow (drive.file only), connectors page, Google tokens encrypted with AES-256-GCM before storage, create/join projects with invite code and link. Vitest added (60 tests).
- Dec 22: Supabase project created and schema loaded. Google sign-in now runs from our own server (ID token handed to Supabase with `signInWithIdToken` + nonce), so Google's account picker names our site instead of the Supabase project URL. Free alternative to Supabase's paid custom domain.
- Dec 22: Tasks 8, 10, 11 built: task board with agreement, dashboard and project home, linking Google Docs/Slides with the Picker. Changing a task's title, details, size or owner resets agreement; students can only use group-agreed sizes.
- Dec 22: Snapshot job runs as a route in the site instead of a Supabase Edge Function, so it shares the tested Google and encryption code and also runs on a laptop.
- Dec 22: Snapshot rules: text is saved only when it changed; each window's change is split evenly among its editors; edits before linking are recorded as `before_tracking` with size 0. If checks stop for over 15 minutes and the file changed meanwhile, that stretch is "not tracked".
- Dec 22: A linked file can be unlinked only while it has no tracked edits. Reconnect reminder shows 2 days before the 7-day Google limit.
- Dec 22: Storage module built (Supabase first). Limit is 50 MB per person and 20 MB per file until R2/B2 are connected, because the free Supabase plan holds 1 GB in total; the 2 GB goal stays.
- Dec 23: Docs are read with the Docs API instead of Drive's text export, and editors come from the revision list instead of the file's changed time. A live test showed that the old way counted comments as writing and could credit one person with a teammate's words (section 4). No real data had been collected yet.
- Dec 23: Up to 10 files can be linked at once, and members can make an empty Google Doc or Slides from the Files page. It goes in their own Drive, still with only the drive.file scope.
- Dec 23: Fixed a hole where a crafted sign-in link could send someone to another website after signing in. An invite link now also survives a sign-in that failed. "Sign out" only signs out the device it's pressed on, not every device.
- Dec 23: The site can be installed as an app. Without internet it shows its own offline page and stores nothing else on the computer (`public/sw.js`; raise the number in it when the offline page changes).
- Dec 23: New pages: project settings, your account, help, privacy, an invite page with a QR code, and a calendar on the dashboard. `uqr` (free, MIT) makes the QR codes.
- Dec 23: Only the person who started a project, while they are in it, can change its details, remove people, let them back in, replace the invite code or delete the project for everyone. Anyone can leave. The last person in a project can only delete it. Deleting a project or an account needs the word DELETE typed out.
- Dec 23: Deleting an account goes in this order: Google access, stored files, projects nobody else is in, the email in the edit record, then the account. If a step fails it stops, and trying again is safe. Finished tasks, saved copies and the edit record of group projects stay, without the name.
- Dec 23: Website redesigned. The idea: every person in a group is a highlighter colour (checked for colour blindness), and a project is a yellow folder with tabs. Logo: a G made from a ring with one slice cut away, one person's share. Font: Archivo, served from our own site. Google Docs, Slides and Drive logos mark linked files.
- Dec 23: Attribution fixed after a review, at Ayaan's request: Claude rewrote most of `scoring/Contributions.py` from Ayaan's typed version, so Ayaan needs to go through it before the paper. A line break now ends a sentence (bullets, headings); each sentence in a big change is checked on its own; 6 or more words in a row that were moved, or deleted and put back, return to their writer; words already reworded don't count as "the same", so slow rewrites add up; text with no known editor counts as "unknown". Known limits for the paper: moving fewer than 6 words, abbreviations like "Dr." ending a sentence, one shared window split evenly whatever each person typed, Google naming only the last editor of a merged revision.
- Dec 23: Task 19 (combining) done in `scoring/combining.py`, typed by Ayaan; Claude split one joined line and wrote the 14 tests. `combine` mixes the five signals with the weights and leaves out a signal with no data. `fair_range` gives the lowest and highest fair share. `suggest_deductions` gives the percent to take off the grade for anyone below the range: a straight line up to 50% (section 6). Still to connect to the site (Task 22).
- Dec 23: Flags done by Claude (`scoring/flags.py`, section 6). A flag never changes a score.
- Dec 23: Scoring connected to the site (Task 22). The site puts everything that happened in a project into one message, and `scoring/report.py` answers with the whole report. `scoring/history.py` follows who wrote each word, with the same rules as `count_words`, for the marked text. Nobody in the group gets credit for words that were already in a file when it was linked. The report is saved as one document and only made again when something changed, so the tables `attributions` and `flags` are gone.
- Dec 23: Auto-split button connected. It gives the tasks nobody has to the people who have less than an even share so far. Taken tasks stay where they are.
- Dec 23: Tasks 17 and 18 done by Claude (`scoring/content.py`, `scoring/signals.py`). Unlinked editors are outside the group's 100% and shown separately. Files add up by words. Late tasks earn half. Peer rating averages what each rater gave, and needs at least 2 raters and 3 members. Activity = days active / days available. Communication = check-in days + comment days + share of nudges answered.
- Dec 23: Review fixes: "I agree" only counts for the version on screen; a finished task can only be changed by its owner or the project creator, and reassigning, reopening and deleting tasks is logged; leaving frees unfinished tasks; projects and accounts can be deleted; students can't read emails; scoring weights must total 100; each snapshot records its editors; a teammate can link a file again when the person who linked it left or lost access. Site: error, not-found and loading pages, app icons, feedback form, a warning before disconnecting Drive. GitHub now runs the site and scoring tests.
- Dec 23: Task 16 (attribution) done in `scoring/Contributions.py`, 9 tests pass. Ayaan typed the logic; Claude fixed typos, added the co-written count, and wrote the tests. `count_words` takes the saved copies in order as (text, list of editors) and returns words wrote / edited / shared per person. A swap counts as small rewording when the sentence is at least 0.8 alike (starting value, tune in Experiment 1); added words always go to whoever added them. Counts are in words, not characters, so the `attributions` columns need to match when Task 22 connects it.
- Dec 22: Ayaan's hand-typed Python narrowed to the key pieces: Auto-split (done), attribution (16), combining (19), statistics (29) and Slides comparison (35). Claude writes and explains the rest. The paper's AI paragraph must say so.
- Dec 22: Ayaan's Auto-split (`scoring/autosplit.py`, function `AutoSplit`) names sizes Simple / Moderate / Complex (1 / 2 / 3 points). The app and database keep S / M / L; the bridge to Python translates (S = Simple, M = Moderate, L = Complex). Each task is passed as `task_id` + `complexity`; the answer maps task_id to member. Task 9 done, 2 tests pass; still to connect to the Auto-split button (Task 22).
- Dec 22: School account blocked by the Workspace admin, as expected for under-18 accounts. Build and test with personal Gmail accounts; ask the school's IT (with the VJAS sponsor) to mark the OAuth client as Trusted. Plan B: personal accounts only.
- Dec 22: More privacy fixes: creator powers need current membership; members removed by the creator can't rejoin until the creator lifts it (leaving on your own doesn't block rejoining); teachers can only confirm excused days. Next.js AGENTS.md generation turned off.
- Dec 21: Privacy rules tightened after testing: peer ratings can't be moved to another project or person; scoring settings can't change after the lock; only the server can link a project to a teacher's class (needs the teacher's agreement).
- Dec 24: Experiment runner done by Claude (Task 27, `experiment/run.py`). Built and tested with a pretend Google only. One day of a script is played on one real day, with all projects side by side. `setup` asks if the forms are signed and the plan is locked, and stops unless both answers are yes.
- Dec 24: A scripted project counts when the last text on the site is the text of the script, even if the site named the wrong people. The runner logs every difference. Leaving such projects out would make the site look better than it is. Ayaan has to confirm this before the plan is locked.
- Dec 24: `drop` gives up a scripted project that was spoiled, and `setup` starts it again from the beginning. The paper has to say how often that happened. When the site crashes while it makes a project, the next `setup` takes the half-made one out and makes it again.
- Dec 24: `experiment/` isn't packed with the scoring for Vercel (`vercel.json`).
- Dec 24: Once a project is turned in, the site refuses to link, make or unlink files and to open the Google file picker. The site has to check this itself, because it writes linked files with the secret key, and the database's rules don't apply to that.
- Dec 24: Nothing counts on in a turned-in project: unfinished tasks show their due date, not how late they are. The pages say "turned in" everywhere, no longer "submitted". The tab is still called Submit.
- Dec 24: People can still leave a turned-in project or be removed from it. Their tasks and their writing stay in the record. The project can also still be deleted, by the same people as before. That removes the teacher's link, the PDFs and the report. Taking the project back frees the unfinished tasks of people who left.
- Dec 24: Report page: first the shares, then what the student can do (rate, say if it looks right, comment), then the evidence. Words per day are only on the student's own page, because the teacher's page has everyone's days in "When the group worked".
- Dec 24: A report that a student prints leaves out the forms, the buttons and the points they gave their teammates. In a group of 3 only the teacher's shares include the ratings, and the report says so from the start. People who deleted their account are no longer listed with an answer.
- Dec 24: Teacher's link: search engines are told to leave out everything under `/t/`. "When the group worked" is left out when there are no files. Someone who only has the link sees the days of the whole group together there, and only if 3 or more people wrote something.
- Dec 24: The movement of the front page is finished. In the "Move a paragraph" example the colour runs from the old place to the new one, the sentence doesn't fly there. On the help and privacy pages, the title you jump to gets marked.
- Dec 24: A demo visitor can't connect a Google Drive or add files, and the pages say why. Files in a demo have no link, because they don't exist at Google.
- Dec 24: Movement after sign-in: menus, folded parts and messages open quickly, a new file lights up once, and a saved setting is marked where it was changed. Still to do: cards that glide on the task board, the bars on the dashboard and the overview, a direction for every link, the invite page, and loading pages with the size of the real page.
- Dec 24: Task 29 (statistics) done in `experiment/stats.py`. Ayaan typed `load_errors` and `compare_methods` (the t-test); at Ayaan's request Claude fixed the typos and wrote the rest: how much the raters agree, choosing the weights, the summary and the tests. The paper's AI paragraph must say so, and Ayaan has to be able to explain all of it. Only the two comparisons from section 13 are tested (peer only, content only).

- Dec 24: Hackathons come first now, VJAS after them. Claude writes all code that is still to do, Slides comparison included, at Ayaan's request. Ayaan still has to be able to explain it, and the paper's AI paragraph has to say so.
- Dec 24: Features 9 to 14 built (`20261225000000_group_tools.sql`): chat, reminders, check-ins, uploads, "We worked on this together", days off, classes and the teacher view, urgent ping. No emails, because every free service needs a sign-up.
- Dec 24: "We worked on this together" is about one file on one day. Once the teammate confirms it, both share what either of them wrote in that file that day. It goes into the record before the scoring, so nothing in `scoring/` changed.
- Dec 24: Uploads (photo, PDF, Word, PowerPoint) never change a percent. The site can't know who made a poster, so it shows the photo and the words of whoever added it.
- Dec 24: Classes: the teacher makes a class and gives out its code, and the person who started a project types it in. Four presets for the weights, no sliders and no switches for single flags: fewer choices are easier to explain to students. Nobody can be the teacher of their own group.
- Dec 24: A deduction that a teacher marks as used is only a note that this student sees in the report. The site has no grades, so it changes nothing else.
- Dec 24: A teacher can't read a group's chat, check-ins or reminders. Students wouldn't write there honestly otherwise.
- Dec 24: Push notifications built after all. They need no sign-up, unlike emails: the browser's own service is free for everybody. The site only accepts addresses of the four known services, and what a notification says is encrypted for that one device.
- Dec 24: Feature 16 (tasks from a rubric) uses rules instead of AI. A teacher's rubric could have a student's name in it, a free AI service can stop working on the day of a demo, and rules can be explained. The sizes are a guess and count as "agreed by the group", never as "from the rubric".
- Dec 24: Slides are compared slide by slide. The old slides are first put in the order of the new ones, and then the same rules as for Docs apply, so `Contributions.py` didn't change. Two slides belong together when at least half of their words are the same; 0.5 is a starting value. A Doc, and a deck whose slides kept their order, get exactly the same result as before.
- Dec 24: Meetings, "stuck" and "busy" stay in the group and change no score.
- Dec 25: Online, only the Google addresses in `TESTERS` can sign in, until the approvals of section 10 are there. No list means nobody. Whoever isn't on it gets no account, so nothing is saved about them. The demo is open to everyone.
- Dec 25: `DEMO_OPEN=yes` opens the demo with one press, for hackathon judges.
- Dec 25: Auto-split first shows who would get what, and can be undone. Open tasks go through Ayaan's `AutoSplit` one at a time, the biggest first, each to whoever has the fewest points then.
- Dec 25: The chat shows a message right away and sends it in the background. Each message gets its id in the browser, so none is sent twice. Without internet the site says so and sends later.
- Dec 25: The database now says for every table what people may do at all, on top of the rules for single rows. Without an account nothing can be read; the daily job that keeps the database awake only gets an empty answer.
- Dec 25: The first page is made in advance, so it opens at once. Signed-in people go straight to their projects.
- Dec 25: Movement has three ideas: ink in the color of whoever something is about, numbers that roll, and paper that slides. The bar of the report is drawn person by person, and turning in slides the files into a folder. Nobody waits for any of it, and people who turned movement off see the end at once.
- Dec 25: Feature 16 suggests sizes with AI after all, with a model of our own and not a service. It is naive Bayes, learned from 815 made-up tasks, and shows which words made it decide. A test that takes each example out gets 84% right when the model says something (72% of the time). It says nothing when it isn't sure, gives a second opinion when a size is far off, and changes no score by itself. The examples are made up, so its accuracy on real tasks isn't known; the comparison with the answer keys (section 13) can show it.
- Dec 25: Feature 18, a help chat, with a second small model of our own (`src/middle/helpChat/`). It is TF-IDF, learned from 801 made-up example questions, and picks one of 61 answers that people wrote. It can't make things up, sends nothing anywhere, can't see projects and refuses schoolwork. On 120 questions it never learned from, the right answer came first for 82% and among the first three for 98% (measured before the last small change). When it isn't sure, it offers choices.
- Dec 25: The help chat answers questions about the project that is open, from its board (`src/middle/helpChat/facts.ts`). The question itself is never sent. It can't write text, and says no to everybody who wants schoolwork done.
- Dec 25: What counts as schoolwork is learned, not listed. The first version was a list of forbidden orders. A check found that it caught only 19 of 96 polite, rude or tricky requests, and refused 22 of 75 real questions. Now a third small model (`src/middle/helpChat/schoolwork.ts`, naive Bayes, 400 requests against 950 questions about the site) decides, for every part of a question. On 120 questions written by somebody who didn't know the examples, asked once: 53 of 60 requests got a clear no and none got any schoolwork; no real question got a no by mistake, 42 of 60 got the right answer at once and 7 more had it among the choices. Examples for the missed ones were added afterwards.
- Dec 25: Feature 19, questions for the teacher, off until the teacher presses the button. They are made in the teacher's browser with the same AI as the help chat, and nothing is kept. Only the signed-in teacher gets them, not the link.
- Dec 25: The commits show GitHub's private address instead of Ayaan's own, changed before the code was ever published. Dates and code stayed the same.
- Dec 25: The app gets published at Google when the site goes online, so connections to Drive no longer end after 7 days (section 4). The setting `GOOGLE_PUBLISHED=yes` tells the site, and it stops warning people. `TESTERS` still decides who can sign in.

---

## 18. Competitions: VJAS + hackathons

The same app goes to **VJAS** (the research: accuracy of the scoring) and to **hackathons** (the product: a working app and demo). Check every item below against VJAS's handbook and each hackathon's own rules; these are general science-fair and hackathon norms.

### VJAS
1. **Approval before data.** Fairs that follow ISEF rules need the research plan and adult sponsor forms signed **before experimentation starts**, including Experiment 1. Building the app can happen first; data collection waits for the signatures. Experiment 2 also needs IRB approval, consent forms and parent permission (section 13).
2. **Plan-lock document** (before any data). One file containing:
   - the research question and hypotheses (section 13)
   - the error, caught and wrongly flagged definitions
   - the scenario list and scenario files
   - both answer keys and how they're built (value key: blind raters; effort key: minutes)
   - the weight-picking split (first half picks, second half tests)
   - the rule sets for scripted peer ratings and the communication signal
   - the stats test

   Commit it to GitHub and email it to the sponsor for a timestamp.
3. **Outside raters:** recruit 2–3 people early. They must not see the plan or the system's numbers.
4. **Judging format:** check whether VJAS judges by paper plus an oral talk with slides, or by poster board. Prepare for that format in the last weeks.
5. **Paper:** outline it now, using the SDLC structure (section 13). Keep a running citations list (related work in section 13). End with the AI-use paragraph.

### Hackathons
1. **"New code" rule:** many events only accept code written during the event, or need pre-existing work declared. Pick events that allow continuing a project, and state exactly what was built during the event.
2. **AI-use rule:** check each event; some require disclosure.
3. **Developer mode (needed, feature 8b):** in Google testing mode, only the 100 added test users can sign in, so judges would be blocked. Developer mode is a password-protected login into a ready-made project with fake data and no Google sign-in. It also keeps real student data out of demos.
4. **Judge materials:**
   - a 2–3 minute demo video
   - a project page (often Devpost)
   - a README (what it is, how to run it, screenshots)
   - a live link with demo mode
   - a 60-second pitch (problem → demo → what's different)
5. **Public repo:** most hackathons require one. Decide when to switch the repo from private to public, and check for secrets before switching.

### Needed for both
1. **Name** (section 1): needed for Devpost, the domain and the Google consent screen.
2. **Secrets:** API keys, `CRON_SECRET` and `DEMO_PASSWORD` live in a git-ignored `.env.local` locally and in Vercel/Supabase settings. Never commit them.
3. **Dates:** add hackathon dates and VJAS form deadlines to the section 14 timeline. Experiment 1 data collection comes first.
4. **Plan B if the Day 1 spike fails:**
   - Revision history shows no editor email → match editors by display name to invited members, with a "confirm this is you" step. Experiment 1 still works, because each test account types separately.
   - Revision history unusable under drive.file → attribute by which account's token saw each change in our own snapshots (works for Experiment 1). Use one owner account for real groups.
   - Picker or drive.file blocked → students upload exported files (DOCX/PDF) at checkpoints. Coarser, but still evidence.
5. **Two stories from one project:** VJAS = "can a system measure contribution accurately?" (numbers, error, hypotheses). Hackathons = "the best place to do group projects" (working product, demo).
