# Zyron HQ

The crew's private hub: a live task board, team chat with channels, shared files, and Y2K-style character profiles. It's plain HTML/CSS/JS (no build step). Logins, data and files live in **Supabase** (free plan), and the site is hosted on **Netlify**.

Until you add your Supabase details it runs in **demo mode** with sample teammates, so you can click around first. Nothing is saved in demo mode.

```
public/                  the website (Netlify publishes this folder)
  index.html
  assets/app.js          the app: login, board, chat, files, crew, leads, arcade, character creator
  assets/avatar.js       the character builder (hair, fits, kicks, swag)
  assets/app.css         Y2K chrome styling
  assets/config.js       <- your Supabase URL + publishable key go here
  assets/vendor/         Supabase's official JS library (self-hosted)
  _headers               security headers (Netlify reads this)
supabase/schema.sql      database tables, security rules and file storage
supabase/functions/lead-scout/   server code for the Leads tab (Google Maps search + website check)
netlify.toml             tells Netlify to publish /public
```

## Set it up (about 20 minutes, once)

### 1. Supabase (database, logins, files)
1. Sign up at **supabase.com** and create a new project. Pick the region closest to you and save the database password somewhere safe.
2. Open **SQL Editor → New query**. Paste in all of `supabase/schema.sql`.
3. **Before you run it**, replace the three example emails near the top with your crew's real email addresses. Only these emails can see anything in HQ. Then click **Run**.
   > If this repository is public, don't commit your real emails to `schema.sql`. Edit them in the Supabase SQL editor only.
4. Go to **Authentication → URL Configuration**. Set **Site URL** to your HQ's Netlify address (step 2 below), and add the same address under **Redirect URLs**. You can come back and do this after step 2.
5. Go to **Project Settings → API Keys** (or **Data API**). Copy the **Project URL** and the **publishable** key (older projects call it the **anon public** key).
   **Never** use the `secret` / `service_role` key. It bypasses all security.

### 2. Put your keys in and deploy
1. Open `public/assets/config.js` and paste in the URL and publishable key. Commit the change. The publishable key is meant to be public, because the database rules decide what each signed-in person can do.
2. In Netlify, go to **Projects → Add new project → Import an existing project → GitHub** and pick this repository. Leave the build command empty. The publish folder is set to `public` automatically.
3. Make the project **public** (**Project configuration → General → Visitor access**) so your crew can open it. HQ has its own login.
4. Copy the Netlify address back into Supabase (step 1.4).

### 3. Each crew member
Open the HQ link → **Create account** with an email that's on the list → confirm the email Supabase sends → sign in → build your character → you're in.

### 4. Turn on the Leads tab (Google Maps)
The Leads tab searches Google Maps for businesses, flags the ones with no website, checks the websites of the rest, and writes a proposal draft. It needs a Google API key, which stays on the server and never reaches the browser.
1. Go to **console.cloud.google.com**, create a project (e.g. "Zyron Leads") and add a billing account. Google asks for a card, but the free allowance covers normal use (see below).
2. Open **APIs & Services → Library** and enable **Places API (New)** and **PageSpeed Insights API**.
3. Open **APIs & Services → Credentials → Create credentials → API key**. Click the key, and under **API restrictions** choose **Restrict key** and tick only those two APIs. Save.
4. Set a spending cap: **Billing → Budgets & alerts**, create a budget of e.g. R100 with email alerts. Also, in **APIs & Services → Places API (New) → Quotas**, you can cap Text Search requests per day (e.g. 30).
5. In Supabase, go to **Edge Functions → Secrets** and add `GOOGLE_MAPS_API_KEY` with the key. That's it, because the `lead-scout` function is already deployed.

**Cost:** each search page (up to 20 businesses) is one Google "Text Search Enterprise" request. Google gives 1,000 of those free every month, then charges about $35 per 1,000. The website check uses PageSpeed Insights, which is free. If you click **Load more**, that's another request.

**Google's rules:** keep the "Results from Google Maps" label, don't copy Google's data into other lists or spreadsheets, and only keep saved business details for about 30 days before refreshing them. Saved leads keep the Google place ID, which is allowed.

## Day to day
- **Add someone:** in Supabase **SQL Editor**, run `insert into public.allowed_emails values ('new.person@email.com');`
- **Remove someone:** run `delete from public.allowed_emails where email = 'their@email.com';`. They lose access straight away, even if they're still signed in.
- **Tasks:** drag cards between columns, or open a card to change its status, assign it, set a due date, or attach files. Only the person who created a task, or the person it's assigned to, can delete it.
- **Chat:** four channels (#important for announcements, #general, #clients, #ideas). Enter sends, Shift+Enter adds a new line. You can attach images and files.
- **Arcade:** two minigames, Star Catch (your character catches falling stars) and Chrome Snake, with live crew high-score boards.
- **Crew tags:** people listed in `hq_admins` (MrNyangulu to start) can add or remove tags like "Lead dev" on anyone's Crew card. To give someone else tag rights, run `insert into public.hq_admins values ('their@email.com');`
- **Leads:** search e.g. "salons" in "Summerstrand". Businesses without a website get a red border. These are your easiest pitches. Click **Check website** on the others to get speed, Google and mobile scores, a plain-English list of problems, a suggested package and a proposal you can copy and edit. Save leads to the **Pipeline** and move them from New → Contacted → Proposal sent → Won/Lost, with an owner and notes.
- **Files:** drop anything up to 25 MB and link it to a task. Files are private: links expire after an hour and only work for signed-in crew.

## Good to know
- Supabase's built-in email sender only sends a few emails an hour. That's fine for a small crew. If confirmation emails stop arriving, wait a bit, or add your own email provider under **Authentication → Emails (SMTP)**.
- Supabase may pause a free project that hasn't been used for a while. If HQ stops loading, open the project in Supabase and restore it.

## Why it's secure
- **Every** table has row-level security. Even with the public key, nobody outside `allowed_emails` can read or write a single row, file or presence update.
- Emails must be confirmed before they work, so someone can't sign up using a crew member's address.
- People can only post messages as themselves, edit their own profile, and delete their own messages and files.
- The file bucket is private. Each person uploads into their own folder, and downloads use short-lived signed links.
- Everything people type is shown as text, never as code (no HTML injection). Characters are drawn only from a fixed list of options.
- A strict Content Security Policy allows only this site's own scripts and Supabase. There are no trackers or third-party scripts, the site can't be embedded in other sites, and search engines are told not to index it.
- The Google key lives only in a Supabase secret. The `lead-scout` function checks that the caller is signed in and on the crew list before it does anything, and the website check refuses private and internal addresses, so it can't be used to probe other systems.

## Notifications, tagging, voice notes and street cred
- **Notifications:** the first time someone opens HQ they get a "Turn on notifications" bar. Messages, @tags and #important posts notify them whenever HQ is open or in the background. On iPhone, notifications only work after **Share → Add to Home Screen** and opening HQ from the Home Screen (iOS 16.4 or newer).
- **#important** posts pop up for everyone (also for people who were offline, next time they open HQ) and appear in **#general** inside a dark blue box.
- **Tagging:** type `@` in the message box and pick a crew member. They get a "tagged you" notification.
- **Voice notes:** tap the mic in the message box, then Send. Up to 3 minutes.
- **Street cred:** earned on the Tasks board. Start a task +3, send it to review +6, finish it +10. Urgent tasks pay double. The leaderboards sit under the board.
- **Daily nudge:** "Let's make some money" shows once a day from 08:00 to anyone with HQ open.

### Notifications when HQ is closed (optional, ~15 minutes)
Without this, notifications only arrive while HQ is open in a tab or the installed app. To reach closed apps too:
1. Re-run `supabase/schema.sql` (adds the `push_subscriptions` table).
2. Make keys: `npx web-push generate-vapid-keys`. Put the **public** key in `public/assets/config.js` as `vapidPublicKey`.
3. With the Supabase CLI: `supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... HQ_PUSH_SECRET=<any long random text> VAPID_SUBJECT=mailto:you@example.com`, then `supabase functions deploy send-push --no-verify-jwt`.
4. Supabase → **Database → Webhooks → Create**: table `messages`, event `Insert`, type *Supabase Edge Functions* → `send-push`, add header `x-hq-secret` with the same secret.
5. Daily nudge at 08:00 South African time, in the SQL editor (fill in your project ref and secret):
```sql
create extension if not exists pg_cron;
create extension if not exists pg_net;
select cron.schedule('zyron-daily-nudge', '0 6 * * *', $$
  select net.http_post(
    url := 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/send-push',
    headers := '{"Content-Type":"application/json","x-hq-secret":"YOUR-SECRET"}'::jsonb,
    body := '{"type":"daily"}'::jsonb) $$);
```
Everyone then taps "Turn on" once in HQ so their device is registered.
