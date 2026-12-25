import Link from "next/link";
import type { ReactNode } from "react";
import { textLink } from "@/frontend/shared/styles";
import { DriveWeek, RewriteExample, SizeExamples, TypoExample } from "./pictures";

export type HelpQuestion = {
  id: string;
  title: string;
  // Other words people might type to find it.
  words: string;
  answer: ReactNode;
};

export type HelpTopic = { id: string; title: string; intro?: string; questions: readonly HelpQuestion[] };

const list = "grid list-disc gap-2 pl-5 marker:text-muted";

export const HELP_TOPICS: readonly HelpTopic[] = [
  {
    id: "begin",
    title: "Getting started",
    questions: [
      {
        id: "start",
        title: "How do we start?",
        words: "begin first steps new project create set up how it works",
        answer: (
          <ol className="grid list-decimal gap-2 pl-5 marker:font-bold">
            <li>
              Press <strong>New project</strong>, and give it a name and a due date.
            </li>
            <li>Send your group the invite link, or let them scan the QR code.</li>
            <li>Put the work on the task board, and agree on who does what.</li>
            <li>Link your Google Doc or Slides before anybody writes in it.</li>
            <li>Work like you always do. At the end, turn everything in with one link for your teacher.</li>
          </ol>
        ),
      },
      {
        id: "free",
        title: "What does it cost, and who makes it?",
        words: "free price pay money subscription ads student research",
        answer: (
          <p>Nothing. GroupSplit is a student research project. It has no ads and no paid version, and it doesn&rsquo;t sell data.</p>
        ),
      },
    ],
  },
  {
    id: "google",
    title: "Signing in and Google Drive",
    questions: [
      {
        id: "unverified",
        title: "Google says this app isn’t verified",
        words: "warning unsafe access blocked error 403 tester unverified continue",
        answer: (
          <>
            <p>
              That&rsquo;s expected for now. GroupSplit is a student research project, and Google hasn&rsquo;t checked it
              yet. Before you continue, read what Google says the app wants. It should only be the files you use with this
              app, never your whole Drive.
            </p>
            <p>
              If it says <strong>Access blocked</strong>, your Google account isn&rsquo;t on our list of testers yet.{" "}
              <Link href="/feedback" className={textLink}>
                Ask us to add you
              </Link>
              . On a school account, it can also mean that{" "}
              <Link href="/help#school" className={textLink}>
                your school blocks it
              </Link>
              . Until then you can still use tasks, and write in files a teammate links.
            </p>
          </>
        ),
      },
      {
        id: "reconnect",
        title: "Why do I have to reconnect Google Drive?",
        words: "expired runs out 7 days connection again reminder",
        answer: (
          <>
            <p>
              You did nothing wrong. While an app is still being tested, Google ends every connection to it after 7 days.
              The Connectors page says how long yours works.
            </p>
            <DriveWeek />
            <p>
              When you see the reminder, press <strong>Reconnect Google Drive</strong>. Your linked files and their saved
              copies stay. If the connection ends first, files you linked aren&rsquo;t tracked until you reconnect.
            </p>
          </>
        ),
      },
      {
        id: "school",
        title: "My school blocks it",
        words: "admin administrator IT office wifi not allowed permission request access chromebook",
        answer: (
          <>
            <p>
              Many schools block apps they haven&rsquo;t checked yet, and only your school can change that. Ask your
              teacher to show the school&rsquo;s IT office our{" "}
              <Link href="/privacy#schools" className={textLink}>
                note for schools
              </Link>
              . It lists exactly what GroupSplit asks Google for.
            </p>
            <p>
              If your teacher is fine with it, you can use a personal Gmail account instead. Then your group&rsquo;s Doc has
              to be shared with that account, and some schools don&rsquo;t allow sharing outside the school.
            </p>
          </>
        ),
      },
      {
        id: "need-drive",
        title: "Does everyone have to connect Google Drive?",
        words: "skip connect required optional teammates",
        answer: (
          <p>
            No, only people who link a file. One person links it for the whole group. Everyone else just signs in here and
            writes in the Doc as usual.
          </p>
        ),
      },
    ],
  },
  {
    id: "files",
    title: "Linking files",
    questions: [
      {
        id: "link-first",
        title: "Why link the file before we start writing?",
        words: "already wrote earlier late before tracking begin new doc",
        answer: (
          <>
            <p>
              GroupSplit can only see who wrote what from the moment a file is linked. Words that were already there
              don&rsquo;t count for anyone, because nobody can tell who typed them.
            </p>
            <p>
              So link it while it&rsquo;s empty, or press <strong>Make a new Google Doc</strong> on the Files page. Already
              started? Link it now, and everything from here on counts.
            </p>
          </>
        ),
      },
      {
        id: "which-files",
        title: "How do I link a file, and which ones work?",
        words: "word docx powerpoint pdf sheets excel type view only edit access choose pick",
        answer: (
          <>
            <p>
              Open <strong>Files</strong> in your project and press <strong>Link a Google file</strong>. It works with
              Google Docs and Google Slides that you can edit. &ldquo;View only&rdquo; isn&rsquo;t enough, because Google
              only shows a file&rsquo;s history to people who can edit it.
            </p>
            <p>
              Word, PowerPoint, PDF and Google Sheets files don&rsquo;t work. Started in Word? Open the file in Google Docs,
              then choose File and <strong>Save as Google Docs</strong>.
            </p>
          </>
        ),
      },
      {
        id: "share",
        title: "My teammates can’t open the file",
        words: "share access denied request permission locked new doc made",
        answer: (
          <p>
            Linking a file here doesn&rsquo;t share it in Google, and a new file starts out private. Whoever owns it opens it
            in Google, presses <strong>Share</strong> and gives everyone in the group edit access.
          </p>
        ),
      },
      {
        id: "which-account",
        title: "Which Google account should I write with?",
        words: "wrong account email personal school two accounts not counted joined late",
        answer: (
          <>
            <p>
              The one you sign in to GroupSplit with. We match writing to people by email address, so words typed from
              another account don&rsquo;t count for you.
            </p>
            <p>
              Join the project before you start writing, too. Edits you made before you joined aren&rsquo;t added to your
              name later.
            </p>
          </>
        ),
      },
      {
        id: "outside",
        title: "I did my part on paper, or in another file",
        words: "notebook notes app handwritten filmed built interview poster offline work not counted",
        answer: (
          <>
            <p>GroupSplit only sees linked Docs and Slides, so bring your part to where it can see it:</p>
            <ul className={list}>
              <li>On paper? Type it into the linked file yourself, from your own account.</li>
              <li>In another Google Doc? Link that one too. A project can have several files.</li>
              <li>
                Not writing at all, like filming or building? Add a task for it with your name on it. Your group sees it and
                agrees on its size.
              </li>
            </ul>
          </>
        ),
      },
      {
        id: "change-file",
        title: "Can GroupSplit change or delete my files?",
        words: "edit permission see create delete safe dangerous google screen",
        answer: (
          <>
            <p>
              It only reads them, and never changes, moves or deletes one. The only thing it can make is a new, empty file in
              your own Drive, and only when you ask for it.
            </p>
            <p>
              Google&rsquo;s screen says &ldquo;see, edit, create, and delete&rdquo; because Google has one permission for all
              four. It only covers files you use with GroupSplit.
            </p>
          </>
        ),
      },
      {
        id: "unlink",
        title: "What happens if I unlink a file?",
        words: "remove link file wrong file mistake",
        answer: (
          <>
            <p>
              GroupSplit stops checking it and deletes the copies it saved. The file itself stays in Google Drive, exactly
              as it was. You&rsquo;ll find <strong>Unlink</strong> under the three dots next to the file.
            </p>
            <p>
              You can only unlink a file until someone has edited it. After that it stays linked, so nobody can erase the
              record of everyone&rsquo;s work. Only the person who linked it, or the person who started the project, can
              unlink it.
            </p>
          </>
        ),
      },
      {
        id: "not-tracked",
        title: "It says “Not tracked”. What do I do?",
        words: "problem red warning gap stopped checks late trash lost access",
        answer: (
          <>
            <p>
              For that time GroupSplit couldn&rsquo;t open the file. Usually the person who linked it needs to reconnect
              Google Drive, or the file is in the trash. The Files page says which one it is.
            </p>
            <p>
              If that person can&rsquo;t fix it, anyone else who can edit the file can link it again. A gap is always shown
              as &ldquo;not tracked&rdquo;, never as someone not working.
            </p>
          </>
        ),
      },
    ],
  },
  {
    id: "writing",
    title: "How writing is counted",
    intro: "These are the rules the report goes by. Everyone in a group is counted the same way.",
    questions: [
      {
        id: "typo",
        title: "Someone fixed a typo in my sentence. Is it theirs now?",
        words: "spelling grammar small edit correct fix word credit half",
        answer: (
          <>
            <p>No. Fixing a word counts as editing, not as writing.</p>
            <TypoExample />
            <p>For now, an edited word is worth half as much as a new one. We&rsquo;re still testing that number.</p>
          </>
        ),
      },
      {
        id: "rewrite",
        title: "What if someone rewrites my sentence?",
        words: "replace reword paraphrase changed take over steal credit",
        answer: (
          <>
            <p>
              Up to about 1 changed word in 5 is still editing. If more changes, the new words count for the person
              who wrote them, and the words they kept stay yours.
            </p>
            <RewriteExample />
            <p>Doing it bit by bit makes no difference. Small changes are added together.</p>
          </>
        ),
      },
      {
        id: "moved",
        title: "I moved a paragraph or a slide. Does it count as mine?",
        words: "slides deck order cut paste copy reorder rearrange put back undo restore",
        answer: (
          <p>
            No. Words that move stay with the person who wrote them. The same goes for text that is deleted and then put
            back. It takes at least 6 words in a row to work, so moving just a few words can still fool it. In Slides you can
            move whole slides around, and every word on them stays with its writer.
          </p>
        ),
      },
      {
        id: "same-time",
        title: "What if two of us type at the same time?",
        words: "together both simultaneously split evenly shared same moment",
        answer: (
          <p>
            That&rsquo;s fine. GroupSplit looks at the file about every 2 minutes. If two of you changed it between two
            looks, it can&rsquo;t tell who typed which word, so the new words are split evenly between you.
          </p>
        ),
      },
      {
        id: "one-typed",
        title: "One of us typed for the whole group",
        words: "worked together same computer dictated shared credit screen share call pair helped tag confirm",
        answer: (
          <p>
            Open <strong>Files</strong> and choose <strong>We worked on something together</strong>. Say which file, which
            day and who was there. Once they confirm it, all of you share the credit for what you wrote in that file that
            day.
          </p>
        ),
      },
      {
        id: "by-hand",
        title: "We made something by hand",
        words: "poster model paper photo picture upload pdf video drawing build notebook work outside google",
        answer: (
          <p>
            Take a photo and add it under <strong>Files</strong>, <strong>Work outside Google</strong>, and say what you did.
            Your group sees it, and your teacher gets it with the report. A photo doesn&rsquo;t change anyone&rsquo;s
            percent, so make a task for the work too. A finished task that everyone agreed to does count.
          </p>
        ),
      },
      {
        id: "comments",
        title: "Do comments and suggestions count?",
        words: "suggesting mode accept reject resolve feedback review",
        answer: (
          <>
            <p>
              Comments in a Doc don&rsquo;t. They&rsquo;re for talking about the work, and GroupSplit doesn&rsquo;t save
              them.
            </p>
            <p>
              Suggestions do, for the person who made them. Pressing &ldquo;accept&rdquo; doesn&rsquo;t move that to someone
              else. If a suggestion is turned down, its words stop counting.
            </p>
          </>
        ),
      },
      {
        id: "pasted",
        title: "Does pasted text count?",
        words: "copy paste website plagiarism from another doc",
        answer: (
          <p>
            Yes, for the person who pasted it. GroupSplit sees who put the words in the file, not where they came from. If a
            teammate wrote something somewhere else, let them paste it in themselves.
          </p>
        ),
      },
      {
        id: "deleted",
        title: "Someone deleted my part",
        words: "removed gone lost erased history bring back",
        answer: (
          <p>
            Only words that are in the file now are counted. If your part should be there, put it back and it&rsquo;s yours
            again. In Google Docs, choose File and then Version history to find the old version.
          </p>
        ),
      },
      {
        id: "ai-check",
        title: "Does it check if someone used AI?",
        words: "chatgpt gemini detector cheating written by ai",
        answer: (
          <p>
            No, and it won&rsquo;t. Tools that claim to spot AI writing get it wrong too often, and that isn&rsquo;t fair to
            people who wrote their own words. Your teacher&rsquo;s rules about AI still count.
          </p>
        ),
      },
      {
        id: "grade",
        title: "Is this a grade?",
        words: "score marks points percent teacher decide",
        answer: (
          <p>
            No. GroupSplit works out everyone&rsquo;s share of the work and shows how it got there. For someone far below a
            fair share it suggests how much to take off, but your teacher decides, and can leave it. The points on a task
            only say how big the task is.
          </p>
        ),
      },
    ],
  },
  {
    id: "report",
    title: "The report and turning in",
    questions: [
      {
        id: "my-share",
        title: "How does GroupSplit work out my share?",
        words: "percent calculate weights signals contribution score writing tasks days active ratings formula",
        answer: (
          <>
            <p>From five things. The number says how much each one counts, out of 100:</p>
            <ul className={list}>
              <li>
                <strong>Writing, 35.</strong> How many of the words that are in your linked files now are yours.
              </li>
              <li>
                <strong>Tasks, 30.</strong> The finished tasks that everyone agreed to. Bigger ones count more. A late one
                counts half.
              </li>
              <li>
                <strong>Teammates&rsquo; ratings, 20.</strong> How your teammates split 100 points.
              </li>
              <li>
                <strong>Days active, 10.</strong> On how many days you worked in a linked file, not how long.
              </li>
              <li>
                <strong>Staying in touch, 5.</strong> Check-ins, answers to reminders and comments on tasks. The group&rsquo;s
                chat doesn&rsquo;t count.
              </li>
            </ul>
            <p>
              When there&rsquo;s nothing to go on for one of them, it&rsquo;s left out and the others count more. These
              numbers are a starting point that the research will test. In a teacher&rsquo;s class, the teacher can choose
              other ones.
            </p>
          </>
        ),
      },
      {
        id: "fair-share",
        title: "What is a fair share?",
        words: "range below above equal even 25 percent deduction points off grade",
        answer: (
          <>
            <p>
              An equal part for everyone: in a group of 4, that&rsquo;s 25%. Nobody does exactly as much as everyone else, so
              anything from 17.5% to 32.5% counts as fair there.
            </p>
            <p>
              If someone&rsquo;s share is below that, the report suggests how much to take off their grade. Only that person
              and your teacher see it, and your teacher decides.
            </p>
          </>
        ),
      },
      {
        id: "ratings",
        title: "Who sees how I rate my teammates?",
        words: "100 points private secret peer rating anonymous who gave what honest",
        answer: (
          <>
            <p>
              Nobody in your group. You split 100 points between your teammates, and they count once everyone has done it.
              The report only shows them added up. If someone&rsquo;s points are very different from everyone
              else&rsquo;s, your teacher is told.
            </p>
            <p>
              In a group of 3 it would be too easy to work out, so only your teacher sees the ratings there. In a group of 2
              there is no rating.
            </p>
          </>
        ),
      },
      {
        id: "report-wrong",
        title: "The report isn’t right. What can I do?",
        words: "wrong unfair mistake disagree comment missing numbers confirm looks right",
        answer: (
          <>
            <p>
              Write a comment under it, like &ldquo;I built the model at home&rdquo;. Your teacher reads it next to the
              numbers. The comment itself doesn&rsquo;t change them.
            </p>
            <p>
              Is a task missing? Add it and ask everyone to agree. The report is worked out again each time you open it, until
              your group turns the project in.
            </p>
          </>
        ),
      },
      {
        id: "turn-in",
        title: "What happens when we turn it in?",
        words: "submit finished done freeze pdf lock deadline take back undo change after",
        answer: (
          <>
            <p>
              GroupSplit saves a PDF of every linked file and the report as it is at that moment, and gives you one link for
              your teacher. From then on nobody can change the project here. You can still write in your Google Docs, but the
              PDFs stay the same.
            </p>
            <p>
              Forgot something? Anyone in the group can take the project back for 30 days. When you turn it in again, your
              teacher&rsquo;s link is still the same.
            </p>
          </>
        ),
      },
      {
        id: "class-code",
        title: "Our teacher gave us a class code",
        words: "join class code teacher period add project settings leave class",
        answer: (
          <>
            <p>
              Whoever started the project opens <strong>Settings</strong>, then <strong>Class</strong>, and types it in. Then
              your teacher can open your project&rsquo;s report while you work, not only at the end. They also see how many
              tasks are done, the photos and files you added, and the days off you wrote down.
            </p>
            <p>They can&rsquo;t read your chat or your check-ins. Everyone in the group sees that the project is in a class.</p>
          </>
        ),
      },
      {
        id: "teachers",
        title: "I’m a teacher. How do I see all my groups?",
        words: "teacher class overview all groups dashboard students weights deduction confirm",
        answer: (
          <>
            <p>
              Sign in, press your initials at the top right and choose <strong>Classes</strong>. Make a class and give your
              students its code. Every group that types it in shows up there.
            </p>
            <p>
              You choose what counts the most, confirm days off, and decide whether to use a suggested deduction. GroupSplit
              never changes a grade by itself.
            </p>
          </>
        ),
      },
      {
        id: "teacher-sees",
        title: "What does my teacher see?",
        words: "teacher link email sign in details account view",
        answer: (
          <>
            <p>
              Nothing, until your group turns the project in, unless the project is in{" "}
              <Link href="/help#class-code" className={textLink}>
                a teacher&rsquo;s class
              </Link>
              . Then your teacher&rsquo;s link shows the files, everyone&rsquo;s share, who wrote which words and your
              comments. Anyone who has the link can open it, so only give it to your teacher.
            </p>
            <p>
              Type in your teacher&rsquo;s school email address when you turn the project in. Whoever signs in with that
              address also sees how each share was worked out, and can get questions to ask you about sentences you wrote.{" "}
              <Link href="/privacy#who-sees-what" className={textLink}>
                Here&rsquo;s the whole list
              </Link>
              .
            </p>
          </>
        ),
      },
      {
        id: "without-teacher",
        title: "My teacher doesn’t use GroupSplit",
        words: "print pdf download package paper classroom canvas schoology no account",
        answer: (
          <p>
            That&rsquo;s fine. The link opens in any browser, without an account. Or open it yourself, press{" "}
            <strong>Print or save as PDF</strong>, and turn that in together with the PDFs of your files.
          </p>
        ),
      },
    ],
  },
  {
    id: "group",
    title: "Tasks and your group",
    questions: [
      {
        id: "invite",
        title: "How do I get my group into the project?",
        words: "invite add teammates members join code link qr scan phone number",
        answer: (
          <p>
            Open the project and send them the link or the code under <strong>Invite your group</strong>. Sitting together?
            Press <strong>Show a QR code</strong> and let them scan it. Anyone with the code can join, so keep it in your
            group.
          </p>
        ),
      },
      {
        id: "change-task",
        title: "How do I change a task, or mark it as done?",
        words: "start finish complete reopen edit rename owner swap give delete add due date",
        answer: (
          <>
            <p>
              On the board, press <strong>Start</strong> when you begin a task, and <strong>Mark done</strong> when it&rsquo;s
              finished.
            </p>
            <p>
              For everything else, open the three dots on the task. There you can delete it, or choose <strong>Edit</strong> to
              change its name, size, due date and who does it. Once a task is done, only the person who did it and whoever
              started the project can change it.
            </p>
          </>
        ),
      },
      {
        id: "sizes",
        title: "What do small, medium and large mean?",
        words: "S M L points size weight how big fair split",
        answer: (
          <>
            <p>How much work a task is. It&rsquo;s about the task, not about how fast you are.</p>
            <SizeExamples />
            <p>GroupSplit adds up everyone&rsquo;s points, so you can see if the split is fair before you start.</p>
          </>
        ),
      },
      {
        id: "size-ai",
        title: "How does the AI pick a size?",
        words: "suggest suggestion guess automatic artificial intelligence machine learning model small medium large",
        answer: (
          <>
            <p>
              It compares the name of your task with about 800 example tasks that we made up. “Whole” and “build” are mostly in
              large ones, “print” and “title” in small ones. It marks the words that made it decide, and says nothing when it
              isn&rsquo;t sure.
            </p>
            <p>
              It can be wrong, so pick another size if that fits better. When a size looks far off, like a large title slide, it
              says so before the others agree. Your group always has the last word.
            </p>
            <p>
              The AI is our own and part of the site, so nothing is sent to an AI company. It has never learned from anything a
              student wrote.
            </p>
          </>
        ),
      },
      {
        id: "auto-split",
        title: "What does Auto-split do?",
        words: "share out divide assign distribute automatic fair undo tasks nobody has taken",
        answer: (
          <p>
            It shares out the tasks nobody has taken. The biggest ones go first, each to whoever has the fewest points at that
            moment. You see who would get what before anything changes, and you can undo it. Everyone still has to agree to
            the tasks.
          </p>
        ),
      },
      {
        id: "agree",
        title: "What does “I agree” mean?",
        words: "agreement approve withdraw change my mind waiting for size fair",
        answer: (
          <>
            <p>
              That the task, its size and the person doing it look fair to you. Only tasks that everyone agreed to count in
              the report.
            </p>
            <p>
              If someone changes the name, the details, the size or who&rsquo;s doing it, everyone is asked again. Changed your
              mind? Open the three dots on the task and choose <strong>Withdraw my agreement</strong>.
            </p>
          </>
        ),
      },
      {
        id: "quiet-teammate",
        title: "Someone in our group isn’t doing anything",
        words: "lazy no work not helping silent ignoring slacking absent freeloader",
        answer: (
          <>
            <p>
              Ask them first, and be kind about it. There&rsquo;s often something you can&rsquo;t see: they&rsquo;re sick,
              their internet is down, or they think someone else has that part.
            </p>
            <ul className={list}>
              <li>Agree on one small task, put their name on it and pick a due date.</li>
              <li>Check that they write in the linked file, from the account they sign in with.</li>
              <li>
                Is their task late, or due in 2 days and not started? Press <strong>Ping</strong> on it. They see it the next
                time they open GroupSplit.
              </li>
              <li>Still stuck? Tell your teacher early, not the night before.</li>
            </ul>
          </>
        ),
      },
      {
        id: "reminders",
        title: "When does GroupSplit remind me?",
        words: "reminder ping nudge notification stop annoying quiet hours sick away day off answer late email",
        answer: (
          <>
            <p>
              The day before a task is due if you haven&rsquo;t started it, and then once a day from the day it&rsquo;s due.
              After 3 reminders without an answer it stops. You see them when you open GroupSplit, or right away if you{" "}
              <Link href="/help#notifications" className={textLink}>
                turn on notifications
              </Link>
              . It doesn&rsquo;t send emails.
            </p>
            <p>
              Nobody can ping you between 9 at night and 8 in the morning, or more than twice a day. Sick or away? Write the
              days down in the project&rsquo;s <strong>Settings</strong>, under <strong>Days off</strong>, and it leaves you
              alone.
            </p>
          </>
        ),
      },
      {
        id: "check-ins",
        title: "What is a check-in?",
        words: "check in how is it going update stuck progress question",
        answer: (
          <p>
            Two short questions: what you did, and whether something is in the way. They come two or three times in a project,
            or once a week when it has no due date. Your group sees your answer. It helps you notice early when someone is
            stuck.
          </p>
        ),
      },
      {
        id: "stuck",
        title: "I’m stuck, or I have no time this week",
        words: "help stuck busy status sick game exam test no time tell group blocked",
        answer: (
          <p>
            Tell your group on the project&rsquo;s <strong>Overview</strong>, under <strong>Meet, or ask for help</strong>.
            Everyone sees it next to your name until you take it back, or until the day you&rsquo;re free again. Your teacher
            doesn&rsquo;t see it, and it doesn&rsquo;t change your share.
          </p>
        ),
      },
      {
        id: "meet",
        title: "How do we find a time to meet?",
        words: "meeting call schedule when free calendar time availability poll when2meet",
        answer: (
          <p>
            Press <strong>Find a time to meet</strong> on the project&rsquo;s <strong>Overview</strong>. Everyone marks the
            hours they&rsquo;re free, GroupSplit shows which hours work for the most people, and one of you picks. Then you can
            put it in your own calendar.
          </p>
        ),
      },
      {
        id: "rubric",
        title: "Can it make tasks from our rubric?",
        words: "rubric assignment sheet instructions criteria import paste tasks automatically",
        answer: (
          <>
            <p>
              Yes. On the task board, choose <strong>Start from a rubric</strong>, or{" "}
              <strong>Add tasks from a rubric</strong> once you have some, and paste the text. You get one task for each part,
              and you can change or leave out any of them before they&rsquo;re added.
            </p>
            <p>
              Your rubric isn&rsquo;t sent anywhere. Only the tasks you add from it are saved. The points decide how big a task
              is. Where there are none,{" "}
              <Link href="/help#size-ai" className={textLink}>
                GroupSplit&rsquo;s AI
              </Link>{" "}
              picks a size. It can miss something, so check the list.
            </p>
          </>
        ),
      },
      {
        id: "chat",
        title: "Who can read our chat?",
        words: "messages group chat private delete teacher mention comment",
        answer: (
          <p>
            Only the people in your group. Your teacher can&rsquo;t, and it doesn&rsquo;t count for your share. Comments on a
            task do count a little, because they show that you stay in touch, but only that you wrote one.
          </p>
        ),
      },
      {
        id: "what-they-see",
        title: "Can my group see when I work?",
        words: "privacy teammates times email late night spying watching hidden",
        answer: (
          <>
            <p>
              Not in GroupSplit. They see your name, your tasks, the files you linked, and in the report which words are yours.
              They don&rsquo;t see your email address, or when you wrote something.{" "}
              <Link href="/privacy#who-sees-what" className={textLink}>
                Here&rsquo;s the whole list
              </Link>
              .
            </p>
            <p>
              Google Docs is different. Anyone who can edit a Doc can open its version history there and see who changed what,
              and when. GroupSplit can&rsquo;t turn that off.
            </p>
          </>
        ),
      },
      {
        id: "leave",
        title: "I joined the wrong project, or I want to leave",
        words: "quit exit remove myself wrong code",
        answer: (
          <>
            <p>
              Open the project, go to <strong>Settings</strong> and choose <strong>Leave this project</strong>. You can come
              back later with the invite code. If you&rsquo;re the last person in it, you can only delete it.
            </p>
            <p>
              Your unfinished tasks go back to the group, and files you linked stop being tracked until someone else links
              them. Finished tasks and your writing stay in the project&rsquo;s record.
            </p>
          </>
        ),
      },
      {
        id: "wrong-person",
        title: "Someone’s in our project who shouldn’t be",
        words: "remove kick stranger member invite code leaked new code",
        answer: (
          <p>
            The person who started the project can remove them: <strong>Settings</strong>, then <strong>People</strong>. They
            can&rsquo;t join again until they&rsquo;re let back in. If the invite code got out, get a new one on the same
            page. The old one stops working right away.
          </p>
        ),
      },
      {
        id: "change-project",
        title: "How do I change or delete our project?",
        words: "rename name class due date deadline details settings delete days off",
        answer: (
          <p>
            Open the project and go to <strong>Settings</strong>. The person who started it can change its name, class and due
            date there, or delete it for everyone. You also find <strong>Days off</strong> there.
          </p>
        ),
      },
      {
        id: "my-data",
        title: "How do I get my data, or delete my account?",
        words: "download export erase remove account forget name change",
        answer: (
          <p>
            Press your initials at the top right and choose <strong>Your account</strong>. There you can press{" "}
            <strong>Download my data</strong> or <strong>Delete my account</strong>. The privacy page says{" "}
            <Link href="/privacy#keeping" className={textLink}>
              what goes and what stays
            </Link>
            .
          </p>
        ),
      },
    ],
  },
  {
    id: "phone",
    title: "On your phone or Chromebook",
    questions: [
      {
        id: "install",
        title: "Can I put it on my home screen?",
        words: "install app store download iphone ipad android chromebook laptop icon shortcut",
        answer: (
          <>
            <p>Yes. GroupSplit is a website, so it isn&rsquo;t in an app store, but you can open it like an app.</p>
            <dl className="grid gap-3">
              <div>
                <dt className="font-bold">Android, Chromebook or computer</dt>
                <dd>
                  Sign in with Chrome or Edge, press your initials at the top right and choose{" "}
                  <strong>Install the app</strong>. Not there? Open the browser&rsquo;s own three-dot menu and look for Install
                  or Add to Home screen. A school Chromebook may not allow it.
                </dd>
              </div>
              <div>
                <dt className="font-bold">iPhone or iPad</dt>
                <dd>In Safari, tap Share and then Add to Home Screen.</dd>
              </div>
            </dl>
          </>
        ),
      },
      {
        id: "notifications",
        title: "Can I get notifications?",
        words: "notification push alert buzz phone turn on off sound message lock screen",
        answer: (
          <>
            <p>
              Yes. Press your initials at the top right, choose <strong>Your account</strong> and look for{" "}
              <strong>Notifications</strong>. Turn them on for each phone or laptop you want them on. You get one when a
              teammate asks about your task, mentions you or is stuck, when a task is due, and when your group looks for a time
              to meet or picks one. Never at night.
            </p>
            <p>
              On an iPhone or iPad, add GroupSplit to your home screen first. On a shared laptop, sign out when you&rsquo;re
              done: that turns them off there.
            </p>
          </>
        ),
      },
      {
        id: "offline",
        title: "Does it work without internet?",
        words: "wifi no connection plane bus offline",
        answer: (
          <p>
            GroupSplit doesn&rsquo;t. Google Docs can, if you turn on offline mode there. GroupSplit sees what you wrote once
            your Doc is back online.
          </p>
        ),
      },
    ],
  },
  {
    id: "not-built",
    title: "Not built yet",
    questions: [
      {
        id: "missing",
        title: "What can’t GroupSplit do yet?",
        words:
          "word powerpoint microsoft excel sheets github video email missing coming soon",
        answer: (
          <>
            <p>If you were looking for one of these, you didn&rsquo;t miss a button:</p>
            <ul className={list}>
              <li>Following who writes what in Word, PowerPoint, Google Sheets or GitHub</li>
              <li>Uploading videos</li>
              <li>Sending emails</li>
            </ul>
          </>
        ),
      },
    ],
  },
];
