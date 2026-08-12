# Kayak Logbook — static, on-device deployment

A fully static site — no backend, no database, no build step. Everything runs
in the browser.

## How it works
- **Student app** (`public/index.html`) walks a student through the logbook
  flow (pick a persona, choose 3 feelings, reflect on each) and, on submit,
  writes the response straight to the browser's `localStorage` — no network
  call, nothing sent anywhere.
- **Teacher view** (`public/teacher.html`) reads that same `localStorage` key
  and lists the logbooks submitted on that device. It only shows what's in
  the browser it's opened in — if students used a shared classroom device,
  the teacher opens `teacher.html` on that same device to see their entries.
  There's no PIN, no export, and no way to reset/clear the data from the
  page — it's just a plain read-only view.
- `public/assets.js` holds the shared base64 image data used by both pages.

## Deploy on Vercel
1. Push this repo to GitHub.
2. On vercel.com → Add New → Project → import the repo. `vercel.json` sets
   `outputDirectory` to `public`, so Vercel serves the site as static files
   with no build command needed.
3. Your student link is `https://<your-project>.vercel.app/` and the teacher
   link is `https://<your-project>.vercel.app/teacher.html`.

## Local testing
Any static file server works, e.g.:
```
npx serve public
```

## Known limitations
- Data lives only in that browser's `localStorage` — it isn't synced across
  devices, isn't backed up, and is lost if the browser's site data is
  cleared.
- There's still no way for a student to resume an exact half-finished
  session after fully closing the tab (no session id carried across visits).
  Progressive autosave means partial answers aren't lost from the teacher's
  side — they just can't be resumed by the student mid-flow.
