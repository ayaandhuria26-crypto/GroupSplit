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
        title: "Why do I have to reconnect Google Drive every week?",
        words: "expired runs out 7 days connection again reminder",
        answer: (
          <>
            <p>
              You did nothing wrong. While GroupSplit is still a test app, Google ends every connection to it after 7 days.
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
        title: "Which files can I link?",
        words: "word docx powerpoint pdf sheets excel type view only edit access",
        answer: (
          <>
            <p>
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
        title: "I moved a paragraph. Does it count as mine?",
        words: "cut paste copy reorder rearrange put back undo restore",
        answer: (
          <p>
            No. Words that move stay with the person who wrote them. The same goes for text that is deleted and then put
            back. It takes at least 6 words in a row to work, so moving just a few words can still fool it.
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
                <strong>Staying in touch, 5.</strong> Check-ins and comments on tasks. Those aren&rsquo;t built yet.
              </li>
            </ul>
            <p>
              When there&rsquo;s nothing to go on for one of them, it&rsquo;s left out and the others count more. These
              numbers are a starting point that the research will test.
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
        id: "teacher-sees",
        title: "What does my teacher see?",
        words: "teacher link email sign in details account view",
        answer: (
          <>
            <p>
              Nothing, until your group turns the project in. Then your teacher&rsquo;s link shows the files, everyone&rsquo;s
              share, who wrote which words and your comments. Anyone who has the link can open it, so only give it to your
              teacher.
            </p>
            <p>
              Type in your teacher&rsquo;s school email address when you turn the project in. Whoever signs in with that
              address also sees how each share was worked out.{" "}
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
              <li>Still stuck? Tell your teacher early, not the night before.</li>
            </ul>
            <p>GroupSplit doesn&rsquo;t message anyone for you.</p>
          </>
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
          "teacher class overview chat message check-in reminder notification upload photo github missing coming soon",
        answer: (
          <>
            <p>It&rsquo;s still being built. If you were looking for one of these, you didn&rsquo;t miss a button:</p>
            <ul className={list}>
              <li>A page where teachers see all their groups</li>
              <li>Group chat, check-ins and reminders</li>
              <li>Uploading photos, videos or PDFs</li>
              <li>Writing down days you were sick or away</li>
              <li>Word, PowerPoint, Google Sheets and GitHub</li>
            </ul>
          </>
        ),
      },
    ],
  },
];
