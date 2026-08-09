# Kayak Logbook — Netlify deployment

## What changed from the Claude-artifact version
- `window.storage` (only exists inside Claude.ai) is replaced by **Netlify Blobs**,
  accessed through two serverless functions in `netlify/functions/`.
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

3. **Set the teacher PIN** — Site configuration → Environment variables → add
   `TEACHER_PIN` with whatever code you want your students' teacher to use.
   This is what `list-responses.js` checks against. Nothing works without this step.

4. **Deploy**. Netlify installs `@netlify/blobs` from `package.json` automatically
   and provisions the blob store the first time a function runs — no separate
   database signup, no connection string.

5. Your student link is `https://<your-site>.netlify.app/` and the teacher link is
   `https://<your-site>.netlify.app/teacher.html`.

## Local testing (optional)
```
npm install -g netlify-cli
netlify dev
```
This runs the functions and emulates Blobs locally. Without `netlify dev`,
opening `index.html` directly as a file won't work — the save calls need the
`/.netlify/functions/...` routes, which only exist once Netlify (or `netlify dev`)
is serving the site.

## Files
```
netlify.toml                        — build config
package.json                        — declares @netlify/blobs dependency
netlify/functions/save-response.js  — writes one student's logbook (called after
                                       every cutscene, and again on final submit)
netlify/functions/list-responses.js — PIN-gated, returns all logbooks + aggregate counts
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
