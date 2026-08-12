# Kayak Logbook — Netlify deployment

## What changed from the Claude-artifact version
- `window.storage` (only exists inside Claude.ai) is replaced by a **Google Sheet**,
  written to and read from via a small **Google Apps Script Web App**, accessed
  through three serverless functions in `netlify/functions/`.
- The teacher view is now its own page (`teacher.html`), not a hidden panel in the
  student page, and the PIN is checked **on the server** — it's no longer sitting in
  plain sight in the page's JavaScript.
- The layout now has a desktop treatment: on screens wider than 760px the student
  app sits in a centered "phone frame" instead of stretching edge-to-edge.

## Deploy steps

1. **Push this folder to a GitHub repo** (Netlify deploys from git).
   ```
   git init
   git add .
   git commit -m "kayak logbook"
   git branch -M main
   git remote add origin <your-empty-github-repo-url>
   git push -u origin main
   ```

2. **Connect it on Netlify**: netlify.com → Add new site → Import an existing
   project → pick the repo. Build settings are already defined in `netlify.toml`
   (publish = `public`, functions = `netlify/functions`) — Netlify should detect
   them automatically; you don't need to type anything into the build command box.

3. **Set up the Google Sheet backend**:
   - Create a new Google Sheet (any Google account — a personal account is a safe
     fallback if your school Workspace account restricts Apps Script deployments).
   - Extensions → Apps Script, delete the placeholder code, and paste in the
     contents of `google-apps-script/Code.gs` from this repo.
   - Edit the `SHARED_SECRET` constant near the top of the script to a long random
     string (anything unguessable — this is what stops strangers who somehow get
     the script URL from writing to your sheet directly).
   - Deploy → New deployment → type **Web app** → Execute as **Me**, who has
     access **Anyone** → Deploy. Copy the `.../exec` URL it gives you.

4. **Set environment variables** — Netlify site → Site configuration →
   Environment variables:
   - `TEACHER_PIN` — whatever code you want your students' teacher to use to view
     results. Nothing works without this step.
   - `SHEETS_WEBAPP_URL` — the `/exec` URL from step 3.
   - `SHEETS_SHARED_SECRET` — the same string you put in `SHARED_SECRET` in the
     script.

5. **Deploy**. No dependencies to install — the functions call the Apps Script
   Web App over plain `fetch`.

6. Your student link is `https://<your-site>.netlify.app/` and the teacher link is
   `https://<your-site>.netlify.app/teacher.html`.

## Local testing (optional)
```
npm install -g netlify-cli
netlify dev
```
Set `TEACHER_PIN`, `SHEETS_WEBAPP_URL`, and `SHEETS_SHARED_SECRET` in a local
`.env` file (gitignored) first — `netlify dev` loads it automatically and will
talk to your real Sheet. Without `netlify dev`, opening `index.html` directly as
a file won't work — the save calls need the `/.netlify/functions/...` routes,
which only exist once Netlify (or `netlify dev`) is serving the site.

## Files
```
netlify.toml                        — build config
package.json                        — no runtime dependencies
google-apps-script/Code.gs          — Apps Script source; paste into the Sheet's
                                       script editor and deploy as a Web App
netlify/functions/save-response.js  — writes one student's logbook (called after
                                       every cutscene, and again on final submit)
netlify/functions/list-responses.js — PIN-gated, returns all logbooks + aggregate counts
netlify/functions/reset-responses.js— PIN-gated, clears all logbook rows
public/index.html                   — student app
public/teacher.html                 — teacher dashboard (stats, bar chart, per-student list, CSV)
public/assets.js                    — shared base64 image data for both pages
```

## Known limitation carried over
Same as before: there's still no way for a student to resume an exact half-finished
session after fully closing the tab (no localStorage/cookie tracking a session id).
Progressive autosave means partial answers aren't lost from the *teacher's* side —
they just can't resume it themselves mid-flow. Fixable later with a short code
students note down, if it turns out to matter in practice.
