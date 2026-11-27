# Using NetDocuPrint on a phone (online or offline)

A phone can't run `node server.js`, and opening the HTML files straight from storage doesn't work well
(no server, no libraries, no saved videos). Instead, the site is published once as a web page and the phone
saves a full copy of it. After that it works with no internet.

## One-time setup (about 5 minutes)

1. On your PC, in this folder, run:  `npm run build:static`  (it refreshes the `docs/` folder).
2. Create a GitHub repository and upload this project (**do not upload `node_modules`** – `.gitignore` already skips it).
3. GitHub repo > **Settings > Pages** > Source: *Deploy from a branch* > Branch: `main`, folder: `/docs` > Save.
4. After a minute GitHub shows your link, e.g. `https://YOURNAME.github.io/netdocuprint/`.

## On the phone

1. Open the link **while online**, and wait ~10 seconds on the first page (it saves everything in the background).
2. Android (Chrome): menu > **Install app** / **Add to Home screen**.
   iPhone (Safari): Share > **Add to Home Screen**.
3. Turn on airplane mode and open it from the home screen to check that it works.

## Good to know

- Records are saved **on that phone's browser** (localStorage), not shared with your PC. The server version (`start.bat`)
  keeps its own records in `data/records.json`.
- Phone storage for records is about 5 MB. Large logo/signature images use it up faster.
- Offline you can create documents, use calculators and view saved records. Map tiles you haven't viewed before,
  and address search, need internet.
- After you change the site: `npm run build:static`, upload, then open the link online once to refresh the phone copy.
  If a phone still shows an old version, change `CACHE_VERSION` in `public/sw.js` (e.g. `ndp-v2`) and rebuild.
- The PC server still works the same: `start.bat` then http://localhost:3000, or http://YOUR-PC-IP:3000 from a phone on the same Wi-Fi.
