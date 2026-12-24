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
    what: "Added the report, rating your teammates, and turning in: what they save, what your teacher sees, and that saved copies are deleted 30 days after a project is turned in.",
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

// The five things most people want to know, at the top of the page.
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
    detail: "Not your email address, not when you wrote something, and not how you rated them.",
  },
  {
    fact: "No ads, nothing sold, no AI.",
    detail: "Nobody’s schoolwork is used to train anything.",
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
              name: "Your projects",
              cells: ["The name, class, due date and invite code, who is in it, when they joined, and who was removed."],
            },
            {
              name: "Tasks",
              cells: [
                "The title, details, size, due date, who’s doing it, who agreed, and when it was finished. If a task changes hands, is reopened or is deleted, we write down who did that and when.",
              ],
            },
            {
              name: "Docs and Slides your group links",
              cells: [
                <div key="files" className="grid gap-2">
                  <p>The file&rsquo;s name, who linked it and when.</p>
                  <p>
                    A copy of all the words in it, each time they change. That includes suggestions in a Doc and speaker
                    notes in Slides, but no pictures, and no comments from a Doc.
                  </p>
                  <p>Who edited it, when, and roughly how much changed.</p>
                </div>,
              ],
            },
            {
              name: "The report",
              cells: [
                "The newest one, the points you give your teammates, whether you said it looks right, and what you wrote about it.",
              ],
            },
            {
              name: "Turning in",
              cells: [
                "A PDF of every linked file, the report as it was at that moment, who turned it in and when, and your teacher’s email address if your group typed it in.",
              ],
            },
            { name: "Feedback you send", cells: ["What you wrote, which page it’s about, and that it came from you."] },
          ]}
        />
        <p>
          We look at linked files about every 2 minutes. When a file is first linked, we also save who edited it before that
          and when, because Google keeps that list. We can&rsquo;t see what they changed back then.
        </p>
        <p>
          If someone who isn&rsquo;t in the project edits a linked file, we save their email address with that edit.
          Otherwise their words could be counted for someone in the group.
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
            <strong>What&rsquo;s in your files.</strong> We read linked files, but never change, move or delete them. If you
            ask for a new Doc or Slides, we make an empty one in your own Drive.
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
          caption="What you, your group and your teacher can see in GroupSplit"
          columns={["In GroupSplit", "You", "Your group", "Your teacher"]}
          shortCells
          rows={[
            { name: "Your name", cells: [YES, YES, YES] },
            { name: "Which words in the linked files are yours", cells: [YES, YES, YES] },
            { name: "Your share of the work", cells: [YES, YES, YES] },
            { name: "How the share was worked out, and what stands out", cells: [YES, NO, YES] },
            { name: "How much you wrote on each day", cells: [YES, NO, YES] },
            { name: "Your tasks, and what you agreed to", cells: [YES, YES, "How many"] },
            { name: "Who passed on, reopened or deleted a task", cells: [YES, YES, NO] },
            { name: "What you wrote about the report", cells: [YES, YES, YES] },
            { name: "The points you gave your teammates", cells: [YES, NO, "Added up"] },
            { name: "Your email address", cells: [YES, NO, NO] },
            { name: "The time of day you edited a file", cells: ["In your download", NO, NO] },
          ]}
        />
        <p>
          Your teacher sees nothing until your group turns the project in. Then your group gets one link to give to your
          teacher.
        </p>
        <ul className={list}>
          <li>
            <strong>Google Docs shows more than we do.</strong> Anyone who can edit a Doc can open its version history and
            see who changed what, and when. GroupSplit can&rsquo;t turn that off.
          </li>
          <li>
            <strong>Your invite code lets people in.</strong> Anyone who signs in and has it can join your project, so only
            share it with your group.
          </li>
          <li>
            <strong>Your teacher&rsquo;s link opens for anyone who has it.</strong> It shows the PDFs, everyone&rsquo;s
            share, who wrote which words, your comments, and on which days the group worked, so only give it to your
            teacher. How each share was worked out, what stands out and each person&rsquo;s days are only there for someone
            who signs in with the teacher&rsquo;s email address that your group typed in.
          </li>
          <li>
            <strong>Everyone else sees nothing.</strong> To them, your project looks like it doesn&rsquo;t exist.
          </li>
          <li>
            <strong>The people who run GroupSplit</strong> can open the database when something needs fixing. That includes
            saved words and feedback.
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
        <p>Three companies, and nobody else. No AI service gets your name or your work.</p>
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
                "Keeps the database, the PDFs of projects that were turned in, and your sign-in. It encrypts what it stores and what it sends.",
              ],
            },
            { name: "Vercel", cells: ["Runs the website when it’s online."] },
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
          30 days after your group turns a project in, we delete the saved copies of its files by ourselves, and the email
          addresses of people outside your group who edited them. Everything else stays until someone deletes it. A project
          that is never turned in keeps its saved copies.
        </p>
        <FactTable
          caption="What is deleted and what stays"
          columns={["If you", "This is deleted", "This stays"]}
          rows={[
            {
              name: "Unlink a file",
              cells: [
                "Its saved copies and the list of edits. You can only do this until someone has edited the file.",
                "The file, in Google Drive.",
              ],
            },
            {
              name: "Disconnect Google Drive",
              cells: [
                "Our key to your files, here and at Google.",
                "Copies we already saved. Files you linked stop being tracked.",
              ],
            },
            {
              name: "Turn in a project",
              cells: [
                "The saved copies of its files, 30 days later.",
                "The report, the PDFs, the tasks and your teacher’s link.",
              ],
            },
            {
              name: "Take a project back",
              cells: [
                "The PDFs and the report you turned in.",
                "Everything else. Your teacher’s link works again when you turn it in the next time.",
              ],
            },
            {
              name: "Leave a project",
              cells: [
                "Your name on unfinished tasks. They go back to the group.",
                "Your finished tasks and your writing, in the project’s record. Files you linked stop being tracked until someone else links them.",
              ],
            },
            {
              name: "Delete a project",
              cells: [
                "All of it, for everyone: tasks, saved copies and the record of who wrote what.",
                "The files, in Google Drive.",
              ],
            },
            {
              name: "Delete your account",
              cells: [
                "Your name, your email address, our key to your files, the points you gave, and projects only you are in.",
                "In group projects: finished tasks, saved copies, edits, reports and what you wrote about them, without your name. Feedback you sent, without your name.",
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
          we cancel the permission at Google and delete our copy of the key.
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
