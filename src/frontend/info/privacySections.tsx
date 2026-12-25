import Link from "next/link";
import type { ReactNode } from "react";
import { CheckIcon } from "@/frontend/shared/icons";
import { textLink } from "@/frontend/shared/styles";
import { FactTable } from "./FactTable";
import { DrivePicture } from "./pictures";

export type PrivacySection = { id: string; title: string; body: ReactNode };

// Newest first. Every change to what this page says gets a line here.
const CHANGES = [
  {
    date: "December 24, 2026",
    what: "Added the report, turning in, classes, the chat, check-ins, reminders, notifications, finding a time to meet, days off, photos and files, and a part for parents. Saved copies are now deleted 30 days after a project is turned in.",
  },
  { date: "December 23, 2026", what: "First version." },
];

export const LAST_CHANGED = CHANGES[0].date;

const list = "grid list-disc gap-2 pl-5 marker:text-muted";

const YES = (
  <span className="flex items-center gap-1.5 font-semibold">
    <CheckIcon className="h-4 w-4 text-good" />
    Yes
  </span>
);
const NO = <span className="text-muted">No</span>;

// What most people want to know, at the top of the page.
export const SHORT_VERSION: readonly { fact: string; detail: ReactNode }[] = [
  {
    fact: "It can’t look around in your Google Drive.",
    detail: "GroupSplit only opens the Docs and Slides your group links.",
  },
  {
    fact: "It saves the words in those files while your group writes.",
    detail: "That’s how it can tell who wrote what.",
  },
  {
    fact: "Your group sees your name, your tasks and which words you wrote.",
    detail: "Not your email address, not what time you worked on a file, and not the points you gave them.",
  },
  {
    fact: "Your teacher sees the work, but not your chat.",
    detail: "That starts when your group turns the project in, or earlier if the project is in your teacher’s class.",
  },
  {
    fact: "No ads, nothing sold, nothing sent to an AI company.",
    detail: "Nobody’s schoolwork is used to train anything. The small AIs on this site are our own. They suggest task sizes, answer questions, and can pick sentences your teacher may ask you about.",
  },
  {
    fact: "You can download your data or delete your account at any time.",
    detail: (
      <>
        Both are in{" "}
        <Link href="/settings" className={textLink}>
          Your account
        </Link>
        .
      </>
    ),
  },
];

// Everything here has to match what the code does. Check this page whenever
// something new is saved, shown to someone, or sent to another company.
export const PRIVACY_SECTIONS: readonly PrivacySection[] = [
  {
    id: "saved",
    title: "What we save",
    body: (
      <>
        <FactTable
          caption="What GroupSplit saves"
          columns={["Where it comes from", "What we save"]}
          rows={[
            {
              name: "Signing in with Google",
              cells: [
                "Your name and email address. Google also sends an ID number, so we know it’s you next time, and a link to your profile picture, which we don’t use.",
              ],
            },
            {
              name: "Projects and tasks",
              cells: [
                "What you type in, who joined or was removed, who does which task, who agreed, and when it was finished. Also who passed on, reopened or deleted a task.",
              ],
            },
            {
              name: "Docs and Slides your group links",
              cells: [
                <div key="files" className="grid gap-2">
                  <p>
                    A copy of all the words in it, each time they change. That includes suggestions and speaker notes, but no
                    comments and no pictures.
                  </p>
                  <p>Its name, who linked it, who edited it, when, and roughly how much changed.</p>
                </div>,
              ],
            },
            {
              name: "The report",
              cells: ["The newest one, the points you give your teammates, and what you say about it."],
            },
            {
              name: "Turning in",
              cells: [
                "A PDF of every linked file, the report of that moment, who turned it in and when, and your teacher’s email address if your group typed it in.",
              ],
            },
            {
              name: "What you tell your group",
              cells: [
                "Chat messages, comments on tasks, check-ins, that you’re stuck or busy, and when you’re free to meet. For messages, also who has seen them.",
              ],
            },
            {
              name: "Photos and files you add",
              cells: [
                "The file, and what you wrote about it. Photos are made smaller on your device first, and that also takes out where they were taken.",
              ],
            },
            {
              name: "Working together, and days off",
              cells: [
                "Which file you worked on with whom, on which day, and who confirmed it. The days you’re off, the reason if you give one, and whether your teacher confirmed them.",
              ],
            },
            {
              name: "Reminders and notifications",
              cells: [
                "Which ones you got or sent, and whether they were answered. If you turn on notifications, also an address your browser makes for that, and two keys so that only your device can read them.",
              ],
            },
            {
              name: "Classes",
              cells: [
                "Which class a project is in. For teachers: the name of the class, what counts the most in it, and which suggested deductions they used.",
              ],
            },
            { name: "Feedback you send", cells: ["What you wrote, which page it’s about, and that it came from you."] },
          ]}
        />
        <p>
          We look at linked files about every 2 minutes. When a file is first linked, we also save who edited it before that,
          and when. Google keeps that list, but it doesn&rsquo;t say what they changed.
        </p>
        <p>
          If someone outside your group edits a linked file, we save their email address with that edit. Otherwise their words
          could count for one of you.
        </p>
      </>
    ),
  },
  {
    id: "never",
    title: "What we never touch",
    body: (
      <>
        <DrivePicture />
        <ul className={list}>
          <li>
            <strong>The rest of your Drive.</strong> Google only lets GroupSplit open files that someone picked for it. We
            can&rsquo;t see, search or list anything else.
          </li>
          <li>
            <strong>Changing your files.</strong> We read linked files, but never write in them, move them or delete them.
            If you ask for a new Doc or Slides, we make an empty one in your own Drive.
          </li>
          <li>
            <strong>Your Google password.</strong> You only type it on Google&rsquo;s own page.
          </li>
          <li>
            <strong>Your phone number, location and contacts.</strong> We don&rsquo;t ask for them.
          </li>
          <li>
            <strong>What you do on other sites.</strong> There are no ads and no trackers here.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "who-sees-what",
    title: "Who can see what",
    body: (
      <>
        <FactTable
          caption="What your group and your teacher can see in GroupSplit"
          columns={["In GroupSplit", "Your group", "Your teacher"]}
          shortCells
          rows={[
            { name: "Your name", cells: [YES, YES] },
            { name: "Which words in linked files are yours", cells: [YES, YES] },
            { name: "Your share of the work", cells: [YES, YES] },
            { name: "How it was worked out, and what stands out", cells: [NO, YES] },
            { name: "How much you wrote on each day", cells: [NO, YES] },
            { name: "Your tasks, and what you agreed to", cells: [YES, "How many"] },
            { name: "Who passed on, reopened or deleted a task", cells: [YES, NO] },
            { name: "The points you gave your teammates", cells: [NO, "Added up"] },
            { name: "What you said about the report", cells: [YES, YES] },
            { name: "Photos and files you add", cells: [YES, YES] },
            { name: "The chat and comments on tasks", cells: [YES, NO] },
            { name: "Your check-ins, and that you’re stuck or busy", cells: [YES, NO] },
            { name: "When you’re free to meet", cells: [YES, NO] },
            { name: "Your days off, and why", cells: [NO, "In a class"] },
            { name: "A deduction your teacher decided to use", cells: [NO, YES] },
            { name: "Your email address", cells: [NO, NO] },
            { name: "What time you edited a file", cells: [NO, NO] },
          ]}
        />
        <p>
          You can see all of your own yourself, in the project or in your download. There&rsquo;s one exception: if the points
          in your group look unusual, only your teacher is told.
        </p>
        <p>
          <strong>When does your teacher see it?</strong> When your group turns the project in and gives them the link. If the
          project is in a class, your teacher can look while you&rsquo;re still working. That only happens when the person who
          started the project types in a code from your teacher, and the project&rsquo;s settings always say so.
        </p>
        <ul className={list}>
          <li>
            <strong>Google Docs shows more than we do.</strong> Anyone who can edit a Doc can see in its version history who
            changed what, and when. GroupSplit can&rsquo;t turn that off.
          </li>
          <li>
            <strong>Your invite code lets people in,</strong> so only share it with your group.
          </li>
          <li>
            <strong>Your teacher&rsquo;s link opens for anyone who has it,</strong> so only give it to your teacher. It
            shows your files and photos, everyone&rsquo;s share, who wrote which words, your comments, and on which days the
            group worked. For the rest, your teacher has to sign in with the email address your group typed in.
          </li>
          <li>
            <strong>Everyone else sees nothing.</strong> To them, your project looks like it doesn&rsquo;t exist.
          </li>
          <li>
            <strong>The people who run GroupSplit</strong> can open the database when something needs fixing. That includes
            saved words, the chat and feedback.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "companies",
    title: "Who helps run it",
    body: (
      <>
        <p>These companies, and nobody else. No AI service gets your name or your work.</p>
        <FactTable
          caption="Companies that help run GroupSplit"
          columns={["Company", "What it does for GroupSplit"]}
          rows={[
            {
              name: "Google",
              cells: ["Signs you in, shows the window where you pick files, and gives us the words and history of linked files."],
            },
            {
              name: "Supabase",
              cells: [
                "Keeps the database, the PDFs of projects that were turned in, the photos and files you add, and your sign-in. It encrypts what it stores and what it sends.",
              ],
            },
            { name: "Vercel", cells: ["Runs the website, and works out the report on its computers."] },
            {
              name: "The company behind your browser (Google, Apple, Microsoft or Mozilla)",
              cells: [
                "Only if you turn on notifications: brings them to your device. They’re locked, so it can’t read what they say. It can see that one was sent, and when.",
              ],
            },
          ]}
        />
        <p>
          Like with every website, their computers also see the internet address (IP address) your device uses. The key that
          lets us open your linked files is encrypted once more before we save it.
        </p>
        <p className="font-semibold">
          What we get from Google is only used to show who did what in your group&rsquo;s project. We never use it for ads,
          never sell it, and never use it to develop, improve or train AI.
        </p>
      </>
    ),
  },
  {
    id: "keeping",
    title: "Keeping and deleting",
    body: (
      <>
        <p>
          30 days after your group turns a project in, the saved copies of its files are deleted by themselves, and so are
          the email addresses of people outside your group who edited them. Everything else stays until someone deletes it. A
          project that is never turned in keeps its saved copies.
        </p>
        <FactTable
          caption="What is deleted and what stays"
          columns={["If you", "This is deleted", "This stays"]}
          rows={[
            {
              name: "Unlink a file",
              cells: [
                "Its saved copies and the list of edits. This only works until someone has edited it.",
                "The file, in Google Drive.",
              ],
            },
            {
              name: "Disconnect Google Drive",
              cells: [
                "Our key to your files. We also ask Google to cancel it.",
                "Copies we already saved. The files you linked stop being tracked.",
              ],
            },
            {
              name: "Delete a message, a photo or a file you added",
              cells: ["All of it, right away. You can do that until your group turns the project in.", "Nothing."],
            },
            {
              name: "Turn off notifications, or sign out",
              cells: ["The address of this device, at the latest when we next try to use it.", "Nothing."],
            },
            {
              name: "Turn in a project",
              cells: [
                "The saved copies of its files, 30 days later.",
                "Everything else, like the report, the PDFs and the chat.",
              ],
            },
            {
              name: "Take a project back",
              cells: [
                "The PDFs and the report you turned in.",
                "Everything else. Your teacher’s link works again once you turn it in the next time.",
              ],
            },
            {
              name: "Leave a project",
              cells: [
                "Your name on unfinished tasks. They go back to the group.",
                "Your finished tasks and your writing. The files you linked stop being tracked until someone else links them.",
              ],
            },
            {
              name: "Delete a project",
              cells: ["All of it, for everyone.", "The files, in Google Drive."],
            },
            {
              name: "Delete your account",
              cells: [
                "Your name, your email address, our key to your files, points you gave and got, photos and files you added, check-ins, days off, reminders, notifications, who you worked together with, when you were free to meet, your classes, and projects only you are in.",
                <div key="account" className="grid gap-2">
                  <p>
                    Without your name: finished tasks, edits, chat messages, reports, what you wrote about them, and feedback
                    you sent.
                  </p>
                  <p>
                    Copies and PDFs of your group&rsquo;s files. A name you typed in one, like on a title page, is still in
                    there.
                  </p>
                  <p>A project in a teacher&rsquo;s class, even if you were the only one in it.</p>
                </div>,
              ],
            },
          ]}
        />
        <p>
          Only the person who started a project can delete it, or the last person left in it. You can delete your account in{" "}
          <Link href="/settings" className={textLink}>
            Your account
          </Link>
          . If something should be gone and you can&rsquo;t delete it yourself,{" "}
          <Link href="/feedback" className={textLink}>
            ask us
          </Link>
          .
        </p>
      </>
    ),
  },
  {
    id: "cookies",
    title: "Cookies",
    body: (
      <>
        <p>
          A cookie is a small note your browser keeps for a website. GroupSplit only uses ones it needs to work. None are for
          ads or for following you around.
        </p>
        <FactTable
          caption="Cookies GroupSplit uses"
          columns={["What it remembers", "How long"]}
          rows={[
            { name: "That you’re signed in", cells: ["Until you sign out, or about 13 months"] },
            { name: "That you’re halfway through signing in or connecting Google Drive", cells: ["10 minutes"] },
            { name: "That you chose “Skip for now” instead of connecting Google Drive", cells: ["1 year"] },
            { name: "Which task you just saved, so the board can say so", cells: ["5 seconds"] },
          ]}
        />
        <p>When you pick a file, Google&rsquo;s own window opens. Google may use its own cookies in there.</p>
      </>
    ),
  },
  {
    id: "research",
    title: "Age and research",
    body: (
      <>
        <p>
          GroupSplit is for people who are 13 or older. It&rsquo;s a research prototype made by a high school student, not a
          company&rsquo;s finished product.
        </p>
        <p>
          <strong>Using GroupSplit doesn&rsquo;t put you in a study.</strong> We only use someone&rsquo;s work for research if
          they said yes in writing first, and a parent or guardian too if they&rsquo;re under 18. If you say no, GroupSplit
          works exactly the same for you.
        </p>
      </>
    ),
  },
  {
    id: "parents",
    title: "For parents",
    body: (
      <>
        <p>
          Your child&rsquo;s group uses GroupSplit to show who did what in a school project. It&rsquo;s free, and there are no
          ads.
        </p>
        <ul className={list}>
          <li>
            <strong>What it knows.</strong> Your child&rsquo;s name and email address, and what they do in the project. Not
            their phone number, where they are, or what else is in their Google Drive.
          </li>
          <li>
            <strong>Who they can talk to.</strong> Only the people in their own group. Nobody can look your child up here or
            write to them without the project&rsquo;s invite code.
          </li>
          <li>
            <strong>Nobody checks the chat.</strong> If someone is mean there, your child can show it to you or to their
            teacher. The person who started the project can remove someone from it.
          </li>
          <li>
            <strong>You can look at it together.</strong> In{" "}
            <Link href="/settings" className={textLink}>
              Your account
            </Link>
            , your child can download what we keep about them, or delete it.
          </li>
          <li>
            <strong>Research needs your yes.</strong> If your child is under 18, we don&rsquo;t use their work in a study
            unless you both agreed in writing.
          </li>
        </ul>
        <p>Do you have a question? Your child can send it to us on the feedback page.</p>
      </>
    ),
  },
  {
    id: "schools",
    title: "For schools and IT offices",
    body: (
      <>
        <p>These are all the Google permissions GroupSplit asks for:</p>
        <FactTable
          caption="Google permissions GroupSplit asks for"
          columns={["Permission", "What it’s for"]}
          rows={[
            {
              name: "openid, email, profile",
              cells: ["Signing in: the person’s name, email address, Google ID number and picture link."],
            },
            {
              name: "drive.file",
              cells: [
                "Asked for when someone connects Google Drive. It covers the files that person picks in Google’s own window or lets GroupSplit make, and nothing else in their Drive.",
              ],
            },
          ]}
        />
        <p>
          If Google ever gives us more than that, GroupSplit refuses it and cancels the connection. When someone disconnects,
          we delete our copy of the key and ask Google to cancel the permission.
        </p>
      </>
    ),
  },
  {
    id: "changes",
    title: "Changes and questions",
    body: (
      <>
        <p>
          If we start saving something new, or showing it to someone new, we change this page first and put the date here.
        </p>
        <ul className={list}>
          {CHANGES.map(({ date, what }) => (
            <li key={date}>
              <strong>{date}.</strong> {what}
            </li>
          ))}
        </ul>
        <p>
          The people who make GroupSplit wrote this page, not a lawyer. If something in it is unclear,{" "}
          <Link href="/feedback" className={textLink}>
            tell us on the feedback page
          </Link>
          . You need to be signed in to send it.
        </p>
      </>
    ),
  },
];
