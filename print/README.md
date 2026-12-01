# Firefly: print editions

Firefly Glow books are in `print/glow-<book id>/` (for example `glow-2026-12a` is the December 1 Storybook, `glow-2026-12b` the December 15 Playbook), with files named `firefly-glow-<book id>-…`. The earlier monthly issues are in `print/<issue>/`.

Each issue has a 20-page print edition for each age group. The PDFs aren't kept
in git because they're large. Build them with:

```
node tools/build-print.js          # all issues, or pass one id, e.g. 2026-12
python3 tools/impose.py            # makes the booklets
```

You can also see any edition on screen with the "See the print edition" button
on the website, or the address `#print-<issue>-<age>`, for example `#print-2026-11-mid`.

| Age group | File name part |
|---|---|
| Ages 4–6 (Pre-K–1st) | `little` |
| Ages 7–8 (Grades 2–3) | `mid` |
| Ages 9–10 (Grades 4–5) | `big` |

The pages are: cover, welcome and contents, comic, story, story questions,
writing, math, science, craft, project, history, word search, maze, two coloring
pages, books to read, make-your-own comic, sketch page, answer key and back cover.

| File | What it is | How to print |
|---|---|---|
| `…-pages.pdf` | 20 full-size US Letter pages | At home, one- or two-sided. Staple, or use a binder or spiral binding. |
| `…-booklet-mini.pdf` | A 5½ × 8½ in digest on letter paper | At home: double-sided, **flip on short edge**, **actual size**. Fold the stack in half and staple twice on the fold. |
| `…-booklet-tabloid.pdf` | Full-size magazine on 11 × 17 in sheets | At a print shop (FedEx Office, Staples, a local printer): double-sided, folded and saddle-stitched. |

**Every Glow book and monthly issue** also comes in faster home-printer versions (monthly issues keep every page full size, so their saver pack mostly saves ink):

| File | What it is | When to use it |
|---|---|---|
| `…-home-print.pdf` | The same pages flattened to pictures (150 dpi) | Inkjets start printing these much sooner: there's nothing for the printer to work out. |
| `…-ink-saver.pdf` | White covers, pale night skies and dark rooms | Everyday printing. Uses a fraction of the ink and prints faster. |
| `…-booklet-mini.pdf` / `…-booklet-mini-ink-saver.pdf` | Home digest booklets, made from the files above | Same instructions as the booklet above. |
| `…-saver-1-color.pdf` | **Saver pack, part 1.** Cover spread (fold it around the stack), then the story two pages to a sheet | Print with your printer set to **Color**. |
| `…-saver-2-black-and-white.pdf` | **Saver pack, part 2.** Activities full size in grayscale; grown-up pages two to a sheet | Print with your printer set to **Black and white**. |

**The saver pack is the cheapest way to print a book at home.** Most printers can't switch between color and black and white page by page, so each file needs only one setting. A Storybook drops from 28 sheets to 16 and a Playbook from 16 to 14, and the black-and-white file uses almost no color ink.

On screen, the print view's **Ink saver** is on by default and does the same when you print from the browser or app. Each book's print view also links to its saver pack on the website.

Faster printing on any inkjet: choose **Normal** or **Draft** quality (not Best), print activity pages in **black and white**, and print only the pages you need.

Tips: 24 lb paper or heavier keeps crayon from showing through. If your printer
can't print double-sided, print the odd pages, flip the stack and print the even pages.

## Ordering printed magazines online

`npm run print` also writes `print/<issue>/print-shop/` for every age group:

| File | Size | Use it for |
|---|---|---|
| `…-lulu-cover.pdf` | 2 pages, 17.25 × 11.25 in | **Lulu**: the cover sheet. Page 1 is the outside (back + front); page 2 is the inside covers. |
| `…-lulu-interior.pdf` | 16 pages, 8.75 × 11.25 in | **Lulu**: the inside pages (3–18). |
| `…-all-in-one-bleed.pdf` | 20 pages, 8.75 × 11.25 in | **Mixam, PrintNinja, local print shops**: one file, cover first. |
| `…-pages.pdf` | 20 pages, 8.5 × 11 in | **MagCloud**: it trims to 8.25 × 10.75 itself. |

All print-shop files have 1/8 in bleed on every edge and keep text at least 1/4 in inside the trim.

### Lulu (single copies, ships anywhere)
1. lulu.com → **Create → Print Book** (or **Magazine**).
2. Size **US Letter (8.5 × 11 in)**, binding **Saddle Stitch**, interior **Premium Color**, paper **80# coated white**, cover **glossy**.
3. Upload `…-lulu-interior.pdf` as the interior and `…-lulu-cover.pdf` as the cover. Turn on **printing on the inside covers** if Lulu asks.
4. Check the preview, then order one copy as a proof.
