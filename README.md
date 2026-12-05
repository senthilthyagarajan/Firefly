# Firefly

A monthly magazine for curious kids ages 4–10 (Pre-K to 5th grade), with three
ways to get it:

- **Web app (PWA):** installable on iPhone, iPad, Android and desktop. Works offline.
- **iOS app:** the same app in a native shell (Capacitor), with native AirPrint.
- **Print edition:** 20 designed US Letter pages per issue and age group, plus
  fold-and-staple booklets.

Every issue has a comic, a story with questions, writing, math, science, a craft
and a project, history, puzzles, coloring, three books to read and an answer
key. Content adapts to three age groups. Each issue's puzzles and math problems
are generated for that issue, so they're new every month.

## Project layout

| Path | What it is |
|---|---|
| `src/firefly.html` | **The magazine.** All content, layout and logic. Add each new month to `ISSUES` (plus `MAKE` and `BOOKS`). |
| `public/` | Manifest, icons and self-hosted fonts (SIL Open Font License). |
| `tools/build-web.mjs` | Builds the PWA into `www/`, including the offline service worker. |
| `tools/build-print.js`, `tools/impose.py` | Build the print PDFs and booklets into `print/`. |
| `tools/build-icons.js` | Renders the app icon, PWA icons, iOS icon and splash, and the share image. |
| `ios/` | Xcode project (Capacitor 8, Swift Package Manager; no CocoaPods). |
| `.github/workflows/pages.yml` | Publishes the web app to GitHub Pages on every push to `main`. |

## Web app (PWA)

```
npm run serve        # builds www/ and serves it at http://localhost:8080
```

**Publishing with GitHub Pages.** In the repo, go to **Settings → Pages → Source**
and pick **GitHub Actions**. After that, every push to `main` publishes to
`https://<user>.github.io/<repo>/`.

**Installing:**
- iPhone/iPad: open the site in Safari, then Share → Add to Home Screen. The app
  shows this hint itself.
- Android, and Chrome or Edge on desktop: use the Install button.

Once installed, the whole magazine works offline.

## iOS app

Requirements: a Mac with Xcode 16 or later, **Node 22 or later** (Capacitor 8 needs it;
check with `node -v`, download from nodejs.org), and an Apple Developer account
for devices and the App Store.

```
npm install
npm run ios          # builds the web app, copies it into ios/, opens Xcode
```

In Xcode:
1. Select the **App** target. Under **Signing & Capabilities**, choose your Team.
2. Change the **Bundle Identifier** from `app.fireflymonthly.magazine` to one you
   own. Also change `appId` in `capacitor.config.json` to match.
3. Pick an iPhone or iPad simulator, or a connected device, and press Run.

After editing `src/firefly.html`, run `npm run ios:sync` and Run again.

**Native printing.** The Print tab's **Print this edition** button calls the
`FireflyPrint` plugin (`ios/App/App/FireflyBridge.swift`). It opens the iOS print
sheet for AirPrint or Save to Files as PDF.

**App Store.** In Xcode, use Product → Archive → Distribute App. Kids apps go in
the **Kids Category** and must follow Apple's kids guidelines. This app has no
ads, no accounts, no tracking and no third-party network requests, which helps.
You'll still need a privacy policy URL and screenshots.

## Print edition

```
npm run print        # all issues; or: node tools/build-print.js 2026-11
```

For each issue and age group this writes `print/<issue>/firefly-<issue>-<age>-pages.pdf`,
`-booklet-mini.pdf` (home, 5½ × 8½ in) and `-booklet-tabloid.pdf` (print shop,
full size on 11 × 17 in). The build fails if any page's content doesn't fit.
Printing instructions are in [`print/README.md`](print/README.md).

Print builds need Playwright with Chromium (`npx playwright install chromium`)
and Python with `pypdf`.

## How Firefly is organized now

- **Home (`/`) is Firefly Wonder** for ages 4–6 (`src/glow.html`), September 2026 to February 2027 so far: two books a month, a **Storybook** on the 1st and a **Playbook** on the 15th. The library shows this month's books, a countdown to the next one, and the archive.
- **Earlier monthly issues** (August to November 2026, all ages) live at **`/classic/`** (`src/firefly.html`) and are linked from the archive.
- Every book has a **print edition** (`#print-<book id>`): designed US Letter pages, an answer key, and the same booklet and print-shop files as before.

## Adding a new book (twice a month)

Books are plain data. Copy the newest pair in `src/glow.html` (for example `FEB_A` and `FEB_B`) and change the words:

1. **Storybook (the 1st):** `story` (12 pages), `tale` (a world folktale, 6 pages), `poem`, 4 `questions` with picture choices and answers, 3 `words`, `tips`. Each page is `{art:{bg, props, ch}, text:[...]}`.
2. **Playbook (the 15th):** `comic` (4 panels), `science`, `craft`, `project`, `math`, `maze`, `hunt`, `trace`, `color`, `design` and two `books`.
3. Add both to `BOOKS_2027` with ids like `2027-03a` / `2027-03b`. Screen pages, the 28- and 16-page print editions and the library card are generated for you.
4. Any book you recommend must first be added to `evals/verified-books.json` with its author, year and a library or publisher source.
5. `npm test` must pass, then push to `main`.

Books open on their date. To check upcoming books early, open the site with `?preview` (or `#preview`); `#nopreview` turns it off.

## Evals and guardrails

`npm test` builds the app and runs `tools/eval.js` in Chromium against every book and every page. It writes `evals/report.md` and fails on any problem. GitHub Pages only deploys when it passes.

| Area | What it checks |
|---|---|
| Safety | No banned words (violence, insults, adult topics) and no web links on kids' pages. Reviewed exceptions live in `ALLOWED_PHRASES`. |
| Reading level | Story sentences stay short for read-aloud (none over 30 words, average 14 or fewer). Every story page has narration text. |
| Facts | Every recommended book matches `evals/verified-books.json` (title, author, year). |
| Games | Each question has exactly one right answer, matching pairs pair up, 6 hidden items. |
| Release dates | Unreleased books never show in the library and can't be opened by link. Storybooks fall on the 1st, Playbooks on the 15th. |
| Privacy | No requests to outside servers, no fields that collect personal data, only two local storage keys (reading position, preview). |
| Layout | Nothing spills off the screen on iPhone or iPad. |
| Print | 28 or 16 US Letter pages (multiples of 4, for booklets) and every page fits. |
| Quality | Diverse cast in every story, pictures described for screen readers, buttons named, no broken template text, no script errors. |

## Adding a month to the classic issues

1. In `src/firefly.html`, add a new object to `ISSUES`, then the matching entries
   in `MAKE` (craft and project) and `BOOKS` (three per age group). Update `NEXT`.
2. Run `npm run serve` and check all three age groups and the print view (`#print`).
3. Run `npm run print` for the PDFs.
4. Run `npm run ios:sync` for the app.
5. Push to `main` to publish.

The newest issue whose date has arrived becomes "This month" automatically, and
older issues move to the Archive.
