# ENGIE Annual Picnic — Registration Portal

Employees register on the page; every registration is saved to a Postgres
database and appears instantly in the **Who's coming** table below the form
(it also auto-refreshes every 30 seconds).

```
public/          the website (index.html, css, js)   <- served as static files
  js/config.js   dropdown options + event details (edit this!)
api/             Vercel serverless functions
  register.js        POST /api/register        save a registration
  registrations.js   GET  /api/registrations   list for the table
lib/             database + validation helpers
database.sql     optional - the app creates the table by itself
```

## What was wrong with the old version

1. `api/*.js` imported `../lib/db`, but the file was named `lib/lib.js`, so every API call crashed.
2. `vercel.json` served the `public/` folder, which only contained JS. `index.html` and the CSS sat in the
   project root, so the deployed site had nothing to show.
3. The table was hidden behind an organizer password, so visitors never saw their data.
4. Nothing created the database table or told you which environment variable to set.

## Deploy on Vercel (about 5 minutes)

### 1. Put the code on GitHub
Unzip, then in a terminal inside the folder:

```bash
git init
git add .
git commit -m "ENGIE picnic portal v4"
git branch -M main
git remote add origin https://github.com/<your-user>/engie_picnic.git
git push -u origin main --force
```

(`--force` replaces the old broken code if you reuse your existing repo. Not needed for a brand-new repo.)

### 2. Import into Vercel
1. Vercel dashboard -> **Add New... -> Project** -> pick the repo -> **Import**.
2. Leave all settings as they are (Framework Preset **Other**; output folder comes from `vercel.json`).
3. Click **Deploy**. The page will load, but registrations will not save until step 3.

### 3. Connect a database (this is what makes registration work)
1. Project -> **Storage** tab -> **Create Database** -> choose **Neon (Postgres)** -> create.
2. Connect it to this project for **Production, Preview and Development**.
   Vercel adds `DATABASE_URL` automatically. You do **not** need to run any SQL: the table is created on first use.

### 4. (Optional) Organizer key
Project -> **Settings -> Environment Variables** -> add `ADMIN_API_KEY` = a long random string
(for example the output of `openssl rand -hex 24`).
On the live page click **Organizer access** and enter it: you get full mobile numbers and **Export CSV**.
Public visitors only ever see masked numbers like `98•••••210`.

### 5. Redeploy
New environment variables only apply to new deployments:
**Deployments -> ... on the latest one -> Redeploy**.

### 6. Test
Open your URL, fill the form, press **Confirm my seat**. Your row appears in the table immediately.
To see the raw data: Storage -> your Neon database -> **Open in Neon** -> Tables -> `picnic_registrations`.

## Things to edit before the event
Open `public/js/config.js` and change the event `date`, `venue`, `departure`, `year`, routes, pickup points
(the two "South Stop ... update location" entries are placeholders), shifts and travel days.
Push to GitHub and Vercel redeploys automatically.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Table says **Setup not finished** | No database connected. Do step 3, then redeploy. |
| Build error "No Output Directory" | Make sure `public/index.html` exists and `vercel.json` is in the repo root. |
| Form says "Server error (500)" | Vercel -> project -> **Logs** (filter `/api/register`) shows the exact error. |
| Organizer key rejected | It must match `ADMIN_API_KEY` exactly; redeploy after adding it. |
| You already created the table earlier | Fine. The new code works with the existing table and data. |

## Local development (optional)

```bash
npm install
npm i -g vercel
vercel link && vercel env pull .env.local
npm run dev        # http://localhost:3000
npm test           # validation unit tests
```
