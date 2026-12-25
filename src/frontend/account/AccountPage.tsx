import Link from "next/link";
import { AppShell, PageTitle } from "@/frontend/shared/AppShell";
import { GoogleDriveIcon } from "@/frontend/shared/brandIcons";
import { formatDay } from "@/frontend/shared/formatDate";
import { Notice } from "@/frontend/shared/Notice";
import { SettingsSection } from "@/frontend/shared/SettingsSection";
import { secondaryButton, smallButton, textLink } from "@/frontend/shared/styles";
import type { Account } from "@/middle/account/service";
import { connectionHealth } from "@/middle/google/connectionAge";
import { DownloadDataForm } from "./DownloadDataForm";
import { NameForm } from "./NameForm";
import { NotificationSwitch } from "./NotificationSwitch";

export function AccountPage({ account, downloadFailed }: { account: Account; downloadFailed: boolean }) {
  return (
    <AppShell
      band={<PageTitle title="Your account" lead="What your group sees, what GroupSplit keeps, and how to delete it." />}
    >
      {downloadFailed && (
        <div className="mb-10">
          <Notice tone="error">Your data couldn&rsquo;t be downloaded. Try again in a moment.</Notice>
        </div>
      )}

      <SettingsSection id="name-settings" title="Your name">
        <NameForm name={account.name} />
        <p className="mt-5">
          You sign in with <span className="font-semibold break-all">{account.email}</span>. Your group never sees this
          address.
        </p>
      </SettingsSection>

      <SettingsSection id="drive" title="Google Drive">
        <DriveSummary isDemo={account.isDemo} drive={account.drive} />
      </SettingsSection>

      {account.pushKey && (
        <SettingsSection id="notifications" title="Notifications">
          <NotificationSwitch publicKey={account.pushKey} />
        </SettingsSection>
      )}

      <SettingsSection id="data" title="Your data">
        <KeptData />
        <div className="mt-8">
          <DownloadDataForm />
        </div>
      </SettingsSection>

      <SettingsSection id="delete" title="Delete your account">
        <p>
          This takes your name, email and Google access out of GroupSplit for good. You&rsquo;ll see what goes and what
          stays before anything happens.
        </p>
        <Link href="/settings/delete" className={`${secondaryButton} mt-5 text-bad`}>
          Delete my account
        </Link>
      </SettingsSection>
    </AppShell>
  );
}

const DRIVE_DETAILS = {
  ok: "GroupSplit can open the files you picked, and nothing else in your Drive.",
  expiring: "This connection runs out soon. Reconnect to keep your files tracked.",
  expired: "This connection has probably run out. Reconnect to keep your files tracked.",
};

function DriveSummary({ isDemo, drive }: Pick<Account, "isDemo" | "drive">) {
  let status = "We couldn’t check this right now";
  let detail = "Try again in a moment, or look on the Connectors page.";
  if (drive?.connected) {
    status = `Connected since ${formatDay(drive.connectedAt)}`;
    detail = DRIVE_DETAILS[connectionHealth(drive.connectedAt)];
  } else if (drive) {
    status = "Not connected";
    detail = isDemo
      ? "Your project is made up, so there is no Google Drive to connect."
      : "You need it to link a Google file to a project.";
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <GoogleDriveIcon className="h-11 w-11 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-lg font-bold">{status}</p>
        <p className="text-muted">{detail}</p>
      </div>
      {!isDemo && (
        <Link href="/connectors" className={`${smallButton} shrink-0`}>
          Open Connectors
        </Link>
      )}
    </div>
  );
}

const KEPT = [
  {
    who: "Your group can see",
    what: [
      "Your name",
      "Your tasks, and what you agree to, pass on, reopen or delete",
      "Files you link, and photos and files you add",
      "Which words in linked files are yours, and your share of the work",
      "What you write in the chat, in check-ins and about a report",
      "When you’re free to meet, and that you’re stuck or busy",
    ],
  },
  {
    who: "Only you and your teacher can see",
    what: [
      "How your share was worked out, and how much you wrote on each day",
      "Your days off, if the project is in a class",
    ],
  },
  {
    who: "Only you can see",
    what: [
      "Your email address",
      "The points you gave each teammate",
      "What time you edited a linked file (it’s in your download)",
    ],
  },
  {
    who: "Kept, but never shown on the site",
    what: [
      "The key to the Google files you picked, encrypted",
      "Older versions of the text in linked files, to work out who wrote what",
      "The ID number and picture link Google sends when you sign in",
      "Feedback you send us",
    ],
  },
];

function KeptData() {
  return (
    <>
      <dl className="grid gap-6">
        {KEPT.map(({ who, what }) => (
          <div key={who}>
            <dt className="text-lg font-bold">{who}</dt>
            {what.map((item) => (
              <dd key={item} className="mt-1 ml-5 list-item list-disc marker:text-input">
                {item}
              </dd>
            ))}
          </div>
        ))}
      </dl>
      <p className="mt-6 text-pretty text-muted">
        The people who run GroupSplit read your feedback, and can open the database when something needs fixing. Your data
        is never sold, used for ads or used to train AI. The{" "}
        <Link href="/privacy" className={`${textLink} text-foreground`}>
          privacy page
        </Link>{" "}
        explains all of it.
      </p>
    </>
  );
}
