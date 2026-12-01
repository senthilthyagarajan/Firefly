"""Make saddle-stitch booklets from the US Letter print edition.

    python3 tools/impose.py      # every *-pages.pdf under print

For each *-pages.pdf it writes:
  *-booklet-tabloid.pdf  11 x 17 in sheets, two full-size pages per side.
                         For a print shop: double-sided, fold, saddle-stitch.
                         Makes a full-size 8.5 x 11 in magazine.
  *-booklet-mini.pdf     8.5 x 11 in sheets for a home printer, pages shrunk
                         to a 5.5 x 8.5 in digest. Print double-sided,
                         flip on SHORT edge, fold and staple.
"""
import glob, os, sys
from pypdf import PdfReader, PdfWriter, PageObject, Transformation

def order(n):
    o = []
    for i in range(n // 4):
        o += [(n - 1 - 2 * i, 2 * i), (2 * i + 1, n - 2 - 2 * i)]
    return o

def impose(src, dst, sheet_w, sheet_h):
    pages = list(PdfReader(src).pages)
    while len(pages) % 4:
        pages.append(None)
    half = sheet_w / 2
    out = PdfWriter()
    for left, right in order(len(pages)):
        sheet = PageObject.create_blank_page(width=sheet_w, height=sheet_h)
        for idx, x0 in ((left, 0), (right, half)):
            pg = pages[idx]
            if pg is None:
                continue
            pw, ph = float(pg.mediabox.width), float(pg.mediabox.height)
            s = min(half / pw, sheet_h / ph)
            dx = x0 + (half - pw * s) / 2
            dy = (sheet_h - ph * s) / 2
            sheet.merge_transformed_page(pg, Transformation().scale(s, s).translate(dx, dy))
        out.add_page(sheet)
    out.compress_identical_objects(remove_duplicates=True, remove_unreferenced=True)
    with open(dst, 'wb') as f:
        out.write(f)
    return len(pages)

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'print')
files = sys.argv[1:] or sorted(glob.glob(os.path.join(root, '*', '*-pages.pdf')))
for src in files:
    n = impose(src, src.replace('-pages.pdf', '-booklet-tabloid.pdf'), 1224, 792)
    # Home booklets use the flattened home-print files when they exist: inkjets print them much faster.
    home = src.replace('-pages.pdf', '-home-print.pdf')
    impose(home if os.path.exists(home) else src, src.replace('-pages.pdf', '-booklet-mini.pdf'), 792, 612)
    saver = src.replace('-pages.pdf', '-ink-saver.pdf')
    if os.path.exists(saver):
        impose(saver, src.replace('-pages.pdf', '-booklet-mini-ink-saver.pdf'), 792, 612)
    print(f'{os.path.relpath(src, root)}: {n} pages -> {n // 4} sheets')
