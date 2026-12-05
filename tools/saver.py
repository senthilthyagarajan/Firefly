"""Paper and ink saver pack for one Firefly Glow book.

    python3 tools/saver.py <story|play> <out-base> <page images in print order...>

Home printers can't switch between color and black-and-white page by page, so the
book is split into two files, each printed with ONE setting:

  <out-base>-saver-1-color.pdf            print in COLOR
      Cover spread (back | front on one sheet), then the story pages two to a sheet.
  <out-base>-saver-2-black-and-white.pdf  print in BLACK AND WHITE
      Activity pages full size (kids need room to write and draw), grown-up pages
      two to a sheet. Converted to grayscale, so even a color setting uses mostly black.

Sheets are US Letter landscape (two pages side by side) or portrait (one page).
Uses the ink-saver page pictures (pale skies, white covers).
"""
import sys
from PIL import Image

DPI = 150
LAND = (int(11 * DPI), int(8.5 * DPI))
PORT = (int(8.5 * DPI), int(11 * DPI))

# Page roles, by position in the print edition (same order for every book).
STORY = dict(spread=(27, 0), color_full=[], two_up=list(range(1, 22)), full=[22, 23, 25], grown=[24, 26])
PLAY = dict(spread=(15, 0), color_full=[], two_up=[2], full=[3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], grown=[1, 14])
# Monthly issues (ages 4-10): pages are text-dense, so they stay full size; the comic and story print in color.
CLASSIC = dict(spread=(19, 0), color_full=[2, 3], two_up=[], full=[1] + list(range(4, 19)), grown=[])
# Wonder Playbooks (from 2027): cover spread; Big Question + comic in color two to a sheet; the rest black and white.
WONDER = dict(spread=(23, 0), color_full=[], two_up=[1, 6], full=[2, 3, 4, 5] + list(range(7, 20)) + [22], grown=[20, 21])
EXPECT = {'story': 28, 'play': 16, 'classic': 20, 'wonder': 24}


def two_up(a, b, gray=False):
    sheet = Image.new('RGB', LAND, 'white')
    half = LAND[0] // 2
    for k, im in enumerate([a, b]):
        if im is None:
            continue
        s = min((half - 30) / im.width, (LAND[1] - 40) / im.height)
        im2 = im.resize((int(im.width * s), int(im.height * s)), Image.LANCZOS)
        sheet.paste(im2, (k * half + (half - im2.width) // 2, (LAND[1] - im2.height) // 2))
    if k == 1 and a is not None and b is not None:  # light fold/cut guide between the pages
        for y in range(20, LAND[1] - 20, 16):
            sheet.paste((205, 213, 226), (half, y, half + 1, y + 8))
    return sheet.convert('L') if gray else sheet


def full(im, gray=False):
    sheet = Image.new('RGB', PORT, 'white')
    im2 = im.resize(PORT, Image.LANCZOS)
    sheet.paste(im2, (0, 0))
    return sheet.convert('L') if gray else sheet


def save(sheets, path):
    sheets[0].save(path, save_all=True, append_images=sheets[1:], resolution=DPI)


def main():
    kind, base, files = sys.argv[1], sys.argv[2], sys.argv[3:]
    if len(files) != EXPECT[kind]:
        sys.exit(f'saver.py: expected {EXPECT[kind]} pages for a {kind} book, got {len(files)}')
    pages = [Image.open(f).convert('RGB') for f in files]
    role = {'story': STORY, 'play': PLAY, 'classic': CLASSIC, 'wonder': WONDER}[kind]

    color = [two_up(pages[role['spread'][0]], pages[role['spread'][1]])]
    color += [full(pages[i]) for i in role['color_full']]
    t = role['two_up']
    for i in range(0, len(t), 2):
        color.append(two_up(pages[t[i]], pages[t[i + 1]] if i + 1 < len(t) else None))

    bw = [full(pages[i], gray=True) for i in role['full']]
    g = role['grown']
    for i in range(0, len(g), 2):
        bw.append(two_up(pages[g[i]], pages[g[i + 1]] if i + 1 < len(g) else None, gray=True))

    save(color, base + '-saver-1-color.pdf')
    save(bw, base + '-saver-2-black-and-white.pdf')
    print(f'saver: {len(pages)} pages -> {len(color)} color + {len(bw)} black-and-white sheets '
          f'({len(pages) - len(color) - len(bw)} fewer sheets)')


main()
