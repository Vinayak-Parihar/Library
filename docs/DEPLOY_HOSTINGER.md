# Deploying PCMCS Library to Hostinger

The app runs as **one Node.js web app**: the Express server in `server/` serves the API under
`/api` and the built React app from `client/dist`. Hostinger builds it from GitHub and redeploys
on every push to `main`.

Works on Hostinger **web hosting** (Business recommended) and Cloud plans.
Target address: **https://pcmcs.in**

---

## Before updating a site that is already live

The version with admin-created student accounts changes the `users` table on its first start.
It adds columns and a unique index on the Library Number. It does not delete any rows.

1. **Back up the database first:** hPanel → Databases → **phpMyAdmin** → select the database → **Export**.
2. Set the `SMTP_*` variables below. Without email, new students cannot get a password.
3. Deploy, then check the runtime log for `✅ MySQL Connected Successfully`.
4. If the log warns that some Library Numbers are used by more than one account, correct them in
   **User Base**. The unique index is added on the next start.

## 1. Create the MySQL database

hPanel → **Websites** → (any site on the plan) → **Databases → MySQL Databases**:

1. Create a database and a database user with a strong password.
2. Note the database name, user name, password and **MySQL host** shown on that page.

Alternatively use **Connect a database** on the Node.js app dashboard after step 2; it creates
the database and sets `DATABASE_URL` for you.

Tables, default categories and indexes are created automatically on the first start.

## 2. Create the Node.js app

hPanel → **Websites → Add Website → Node.js app** → **Import Git repository** → connect GitHub and
pick `Vinayak-Parihar/Library`, branch `main`.

Build settings:

| Setting | Value |
|---|---|
| Framework | Express |
| Root directory | `/` (leave empty) |
| Node.js version | 22 |
| Package manager | npm |
| Build script | `build` |
| Output directory | leave empty |
| Entry file | `server/server.js` |

The root `package.json` build script installs `server/` and `client/` and builds the client:
`npm --prefix server ci --omit=dev && npm --prefix client ci && npm --prefix client run build`.

## 3. Environment variables

Hostinger pre-fills the keys from `.env.example`. Fill in:

| Key | Value |
|---|---|
| `NODE_ENV` | `production` |
| `FRONTEND_URL` | `https://pcmcs.in,https://www.pcmcs.in` |
| `JWT_SECRET` | a long random string (32+ characters) |
| `JWT_EXPIRES` | `90d` (how long a login lasts) |
| `COOKIE_EXPIRES` | `90` (days; keep it the same as `JWT_EXPIRES`) |
| `DATABASE_URL` | `mysql://USER:PASSWORD@HOST:3306/DBNAME` (or set `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) |
| `BOOTSTRAP_ADMIN_EMAIL` | the first admin's email (first deploy only) |
| `BOOTSTRAP_ADMIN_PASSWORD` | at least 8 characters (first deploy only) |
| `BOOTSTRAP_ADMIN_NAME` | e.g. `Library Admin` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_EMAIL`, `SMTP_PASSWORD` | **required**: password setup and reset emails |

Optional: `APP_URL` (address used in emailed links), `INVITE_DAILY_LIMIT` (setup emails per 24
hours, default 400; keep it below your email provider's limit), `CLOUDINARY_*` (book covers,
admin photos), `GROQ_API_KEY` (AI picks).

In production nothing is sent, and no link is written to the log, until SMTP is set.

If the database password contains `@ : / ? #`, URL-encode it in `DATABASE_URL`, or use the
`DB_*` variables instead.

## 4. Deploy and check

1. Click **Deploy** and watch the build log (install + build must finish within 15 minutes).
2. Open **Runtime logs**. A good start shows:
   `📚 Seeded 9 default categories`, `👤 Admin account ready: …`, `✅ MySQL Connected Successfully`, `🚀 Server running on port …`
3. Open the temporary Hostinger address and sign in with the bootstrap admin.
4. **Remove `BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD`** from the environment variables (this redeploys). They are ignored once an admin exists, but should not stay stored.

## 5. Connect pcmcs.in

Website dashboard → **Connect domain** → `pcmcs.in`.

- If the domain is registered elsewhere, point its nameservers (or A record) to Hostinger as hPanel shows.
- Connection can take up to 24 hours; SSL is installed automatically.
- Check both `https://pcmcs.in` and `https://www.pcmcs.in`.
- If `pcmcs.in` is already attached to another website on the plan, remove it there first.

## 6. After go-live

- Sign in as admin → **Library Visits** → download/print the door QR **from https://pcmcs.in**
  (the QR contains the address the page was opened from).
- Add holidays, then create or import students (**User Base** → **Add Student** / **Import**).
- Create one test student with your own email first, and check that the setup link arrives and works.
- After an import, click **Send invites**. Emails go out a few at a time, up to the daily limit.
- The in-app QR scanner works now (HTTPS).
- Students can add the scanner to their home screen: the dashboard on a phone shows how.
  Check it on one Android phone and one iPhone.

## Moving existing local data (optional)

Export from the local XAMPP database and import with phpMyAdmin on Hostinger:

```bash
C:/xampp/mysql/bin/mysqldump -uroot --single-transaction --no-create-db shelfsync > shelfsync.sql
```

hPanel → Databases → **phpMyAdmin** → select the database → **Import** → `shelfsync.sql`.
Import into an empty database (before the first deploy, or drop the tables first). Remove demo
data and test accounts before importing if they are not wanted.

## Notes and limits

- **Background jobs** (auto check-out every minute, due-date reminders, setup-email queue)
  run inside the Node process with `node-cron`. Hostinger stops them while the app is
  redeploying or restarting. Library visits stay correct anyway: open visits are closed at the
  right closing time on start-up and whenever visits are read.
- Requests time out after 120 seconds; inbound WebSockets are not available (the app does not use them).
- Uploads go through the system temp folder and then to Cloudinary; nothing is stored in the build folder.
- Every push to `main` redeploys. Turn off **Auto-deployment** in the app settings if you want to deploy by hand.
- Old ShelfSync URLs in `server/app.js` CORS list (`shelf-sync-1.vercel.app`) can be removed once the
  Hostinger site is live.
