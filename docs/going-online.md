# Putting GroupSplit online

Do the steps in this order. Every step says how to see that it worked. Nothing here costs money.

`ADDRESS` always means the address Vercel gives you in step 4, for example `groupsplit.vercel.app`.

## 1. GitHub: put the code there

1. On github.com, open **Settings**, then **Emails**, and tick **Keep my email addresses private**.
2. In GitHub Desktop, commit everything.
3. Click **Publish repository**. Keep **Keep this code private** ticked for now.

**It worked when** GroupSplit is listed under your name on github.com.

## 2. Supabase: load the two new SQL files

1. Open [supabase.com/dashboard](https://supabase.com/dashboard), then your project, then **SQL Editor**, then **New query**.
2. Open `supabase/migrations/20261225000000_group_tools.sql` in VS Code. Copy all of it, paste it and press **Run**. If Supabase warns that the query changes a lot, choose **Run this query**.
3. Do the same with `supabase/migrations/20261226000000_planning.sql`.

**It worked when** both say "Success. No rows returned". If one says "This file is loaded already", that is fine too. With any other error nothing was changed: copy the error and ask for help.

## 3. Six more settings

All settings are in the file `.env.local` on your laptop. Git never uploads it.

1. In the VS Code terminal, run `npm run push-keys`. It prints two lines.
2. Add these six lines at the end of `.env.local`. The first two are the ones you just got:

   ```
   PUSH_PUBLIC_KEY=...
   PUSH_PRIVATE_KEY=...
   DEMO_PASSWORD=choose-at-least-12-characters
   DEMO_OPEN=yes
   TESTERS=your-address@gmail.com, a-friend@gmail.com
   GOOGLE_PUBLISHED=yes
   ```

`DEMO_OPEN=yes` lets judges open the demo with one press. Without that line, they have to type the password.

`TESTERS` are the only people who can sign in with Google. Everybody else reads that the site is still being tested, and can open the demo. This keeps the promise in `SPEC.md`, section 10: no public site before the school says yes. To add someone later, change the list in Vercel and redeploy.

`GOOGLE_PUBLISHED=yes` tells the site that you press **Publish app** in step 5. Without it, the site warns everybody that their Drive connection ends after 7 days.

## 4. Vercel: put the site online

1. On [vercel.com](https://vercel.com), choose **Add New**, then **Project**, and **Import** GroupSplit. If it isn't listed, choose **Adjust GitHub App Permissions** and allow it.
2. Leave the framework (Next.js) and everything else as it is.
3. Open **Environment Variables**. Copy the whole `.env.local` and paste it into the first **Key** box. Vercel turns it into one line per setting.
4. Press **Deploy** and wait about two minutes.
5. In the project's **Settings**, under **Environment Variables**, check that **Enable access to System Environment Variables** is ticked. If it wasn't, tick it, then open **Deployments** and choose **Redeploy** on the newest one.

**It worked when** `https://ADDRESS` shows the first page, and **Try the demo** opens a finished report. The report comes from the Python scoring, so that works too.

After changing a setting in Vercel, always redeploy. The site only reads them when it is built.

## 5. Google: let the new address in

Open [console.cloud.google.com](https://console.cloud.google.com) and choose the GroupSplit project.

1. **Google Auth Platform**, then **Clients**, then the web client:
   - Under **Authorized JavaScript origins**, add `https://ADDRESS`
   - Under **Authorized redirect URIs**, add `https://ADDRESS/auth/callback` and `https://ADDRESS/api/google/callback`
   - Save. Google can need a few minutes.
2. **APIs & Services**, then **Library**: search for **Google Slides API** and press **Enable**. The Google Drive, Google Docs and Google Picker APIs should be on already. If one isn't, enable it too.
3. **APIs & Services**, then **Credentials**, then the API key: if it is limited to certain websites, add `https://ADDRESS/*`.
4. **Google Auth Platform**, then **Audience**: press **Publish app**. While it says "Testing", every connection to Drive ends after 7 days. This doesn't open the site to everybody, because `TESTERS` still decides who can sign in. GroupSplit only asks for the smallest permission (`drive.file`), so Google doesn't have to review it first. If you connected Drive before this step, press **Reconnect** once on the site's Connectors page, because the old connection still ends after 7 days.

**It worked when** you can sign in at `https://ADDRESS`, and somebody who isn't in `TESTERS` can't.

## 6. Supabase: look at the files every 2 minutes

On the laptop, `npm run snapshots` does this. Online, the database does.

1. In Supabase, open **SQL Editor**, then **New query**. Paste `supabase/cron/snapshots.sql`.
2. Replace `https://YOUR-SITE.vercel.app` with `https://ADDRESS`, and `YOUR-CRON-SECRET` with the value of `CRON_SECRET` from `.env.local`. Change it only in Supabase and never in the file, because the file goes to GitHub.
3. Press **Run**.

**It worked when** you link a Google Doc in a project, type something in it, and the Files page shows a new check within about 3 minutes.

## 7. GitHub: keep the database awake

Supabase puts a free project to sleep after a week without visitors. A small job on GitHub asks it one question a day.

1. On github.com, open the repository, then **Settings**, **Secrets and variables**, **Actions**, **New repository secret**.
2. Add `SUPABASE_URL` (the value of `NEXT_PUBLIC_SUPABASE_URL`) and `SUPABASE_PUBLISHABLE_KEY` (the value of `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).

**It worked when** you open **Actions**, then **Keep Supabase awake**, press **Run workflow**, and it turns green.

## 8. Five minutes of checking

- [ ] `https://ADDRESS/api/health` says `"status":"ok"`
- [ ] The demo opens on your phone, on mobile data, and not only at home
- [ ] Sign in, make a project, open the invite link on another phone
- [ ] Link a Google Doc and wait for the first check
- [ ] Turn on notifications in **Your account** and send yourself a test
- [ ] In the demo, turn the project in, then open the teacher link in a private window
- [ ] Sign out

## Before you hand it in

1. **Make the code public:** on github.com, **Settings**, at the very bottom **Change visibility**. Check first that you are fine with everyone reading it. Your commits show GitHub's private address and not your real one.
2. **Keep what you handed in:** on github.com, open **Releases** and make a release, for example `genhacks`. That marks exactly this version forever, also when you go on building.
3. **Only push what you have tested.** Every push goes online by itself, and judges may be looking.

## When something goes wrong

| What you see | What to do |
| --- | --- |
| The build on Vercel is red | Open it and read the last lines of the log. The site that was online before stays online. |
| The new version is broken | Vercel, **Deployments**, the last good one, the three dots, **Instant Rollback**. The old one is back in seconds. |
| Google says `redirect_uri_mismatch` | An address in step 5 has a typo or a slash too many at the end. |
| "Only invited testers can sign in" | The address isn't in `TESTERS`, or you didn't redeploy after adding it. |
| "Try the demo" isn't there | `DEMO_PASSWORD` is missing or shorter than 12 characters, or you didn't redeploy. |
| The report says it can't be worked out | System Environment Variables aren't ticked (step 4), or `CRON_SECRET` is missing. |
| Files say that checks are late | Step 6 is missing, or its address or secret has a typo. |
