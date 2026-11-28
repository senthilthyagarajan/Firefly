# Firefly: print editions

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

Tips: 24 lb paper or heavier keeps crayon from showing through. If your printer
can't print double-sided, print the odd pages, flip the stack and print the even pages.
