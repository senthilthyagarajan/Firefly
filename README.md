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

- **Home (`/`) is Firefly Glow** for ages 4–6 (`src/glow.html`): two books a month, a **Storybook** on the 1st and a **Playbook** on the 15th. The library shows this month's books, a countdown to the next one, and the archive.
- **Earlier monthly issues** (August to November 2026, all ages) live at **`/classic/`** (`src/firefly.html`) and are linked from the archive.
- Every book has a **print edition** (`#print-<book id>`): designed US Letter pages, an answer key, and the same booklet and print-shop files as before.

## Adding a new book (twice a month)

1. In `src/glow.html`, write the pages (a story array like `STORY`, or Playbook pages like `PB`) and a print builder (like `storybookPrint` / `playbookPrint`).
2. Add one entry to `LIBRARY` with its `id` (for example `2027-01a` for the January 1 Storybook), date, title, blurb and cover. Update `NEXT_BOOK`.
3. `npm run serve` and check the reader and `#print-<id>`.
4. `npm run print` builds `print/glow-<id>/` (pages, booklets, print-shop files). The build stops if any page overflows.
5. `npm run ios:sync` for the app, then push to `main` to publish.

## Adding a month to the classic issues

1. In `src/firefly.html`, add a new object to `ISSUES`, then the matching entries
   in `MAKE` (craft and project) and `BOOKS` (three per age group). Update `NEXT`.
2. Run `npm run serve` and check all three age groups and the print view (`#print`).
3. Run `npm run print` for the PDFs.
4. Run `npm run ios:sync` for the app.
5. Push to `main` to publish.

The newest issue whose date has arrived becomes "This month" automatically, and
older issues move to the Archive.
