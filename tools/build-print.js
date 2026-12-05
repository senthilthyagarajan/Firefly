// Builds the print edition of Firefly for every issue and age group.
//   node tools/build-print.js            -> all issues
//   node tools/build-print.js 2026-11    -> one issue
// Writes print/<issue>/firefly-<issue>-<age>-pages.pdf (US Letter, 20 pages,
// answer key at the back), then run impose.py to make the booklets.
// Fails if any page's content does not fit its page.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'src', 'firefly.html'), 'utf8');
const outDir = path.join(root, 'print');
const wrapper = path.join(outDir, '.render.html');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(wrapper, `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=816,initial-scale=1"></head><body>${src}</body></html>`);

const AGES = ['little', 'mid', 'big'];

// Print-shop files: the same pages with 1/8 in (12 px) bleed on every edge, so
// backgrounds run past the trim line. The content area stays exactly the same.
const BLEED_CSS = `
  .pg{width:840px!important;height:1080px!important;padding:52px 58px 46px!important}
  .pg.cv,.pg.bk{padding:0!important}
  .cv-top{padding:42px 52px 14px!important}
  .cv-bot{padding:18px 52px 42px!important}
  .bk-in{padding:42px 58px!important}
  .pv{gap:0!important;padding:0!important}`;
const setStyle = (page, id, css) => page.evaluate(([id, css]) => {
  let s = document.getElementById(id);
  if (!s) { s = document.createElement('style'); s.id = id; document.head.appendChild(s); }
  s.textContent = css;
}, [id, css]);

async function printShopFiles(page, dir, base) {
  fs.mkdirSync(dir, { recursive: true });
  const out = name => path.join(dir, `${base}-${name}.pdf`);
  await setStyle(page, 'bleed', BLEED_CSS + '@page{size:8.75in 11.25in;margin:0}');
  await page.waitForTimeout(100);

  // 1. All-in-one: every page, cover first, 8.75 x 11.25 in. For Mixam, PrintNinja, local shops.
  await page.pdf({ path: out('all-in-one-bleed'), printBackground: true, preferCSSPageSize: true });
  // 2. Lulu interior: pages 3-18 (the inside covers are printed on the cover sheet).
  const n = await page.evaluate(() => document.querySelectorAll('.pg').length);
  await page.pdf({ path: out('lulu-interior'), printBackground: true, preferCSSPageSize: true, pageRanges: `3-${n - 2}` });
  // 3. Lulu cover: two 17.25 x 11.25 in spreads. Outside = back | front; inside = inside front | inside back.
  await page.evaluate(() => {
    const pgs = [...document.querySelectorAll('.pg')];
    const half = (pg, side) => {
      const h = document.createElement('div');
      h.style.cssText = 'width:828px;height:1080px;overflow:hidden;position:relative;flex:none';
      const c = pg.cloneNode(true);
      Object.assign(c.style, { position: 'absolute', top: '0', left: (side === 'L' ? 0 : -12) + 'px', boxShadow: 'none', breakAfter: 'auto', pageBreakAfter: 'auto' }); // keep the page's own colour variables
      h.appendChild(c);
      return h;
    };
    const spread = (l, r) => {
      const s = document.createElement('div');
      s.style.cssText = 'width:1656px;height:1080px;display:flex;overflow:hidden;break-after:page;page-break-after:always;background:#fff';
      s.append(half(l, 'L'), half(r, 'R'));
      return s;
    };
    const box = document.createElement('div');
    box.append(spread(pgs[pgs.length - 1], pgs[0]), spread(pgs[1], pgs[pgs.length - 2]));
    (document.getElementById('app') || document.getElementById('stage')).replaceChildren(box);
  });
  await setStyle(page, 'bleed', '@page{size:17.25in 11.25in;margin:0}');
  await page.pdf({ path: out('lulu-cover'), printBackground: true, preferCSSPageSize: true });
  await setStyle(page, 'bleed', '');
  console.log('wrote', path.relative(root, dir) + `/${base}-{all-in-one-bleed,lulu-interior,lulu-cover}.pdf`);
}
// Home-printer files: every page flattened to one 150 dpi picture. Inkjets print these much
// faster (nothing to compute), and the ink-saver version uses white covers and pale skies.
const { execFileSync } = require('child_process');
const shots = path.join(outDir, '.home-shots'); // page pictures, overwritten on each build
// hash: the print view to open; base: output file name; kind: story | play | classic.
async function homePrint(browser, file, hash, base, dir, kind) {
  const ctx = await browser.newContext({ viewport: { width: 900, height: 1100 }, deviceScaleFactor: 150 / 96 });
  const p = await ctx.newPage();
  await p.emulateMedia({ colorScheme: 'light' });
  await p.goto('file://' + file + '?preview');
  await p.evaluate(() => document.fonts.ready);
  fs.mkdirSync(shots, { recursive: true });
  let saverFiles = [];
  for (const [name, saver] of [['home-print', false], ['ink-saver', true]]) {
    await p.evaluate(([h, sv]) => {
      inkSave = sv;
      if (typeof compact !== 'undefined') compact = false; // PDFs keep one page per sheet
      if (typeof nav === 'function') nav(h); else { location.hash = h; route(); }
      const pv = document.querySelector('.pv'); pv.style.transform = ''; pv.style.zoom = '';
    }, [hash, saver]);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(200);
    const pgs = await p.$$('.pg');
    const files = [];
    for (let i = 0; i < pgs.length; i++) {
      const f = path.join(shots, `${name}-${String(i).padStart(2, '0')}.jpg`);
      await pgs[i].screenshot({ path: f, type: 'jpeg', quality: 82 });
      files.push(f);
    }
    const out = path.join(dir, `${base}-${name}.pdf`);
    execFileSync('python3', ['-c', 'import sys\nfrom PIL import Image\nims=[Image.open(f).convert("RGB") for f in sys.argv[2:]]\nims[0].save(sys.argv[1], save_all=True, append_images=ims[1:], resolution=150)', out, ...files]);
    console.log('wrote', path.relative(root, out));
    if (saver) saverFiles = files;
  }
  // Paper and ink saver pack: one file to print in color, one in black and white.
  console.log(execFileSync('python3', [path.join(__dirname, 'saver.py'), kind, path.join(dir, base), ...saverFiles]).toString().trim());
  await ctx.close();
}
const only = process.argv[2];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 1100 } });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('file://' + wrapper);
  await page.evaluate(() => document.fonts.ready);
  const issues = await page.evaluate(() => ISSUES.map(i => i.id));
  let problems = 0;

  for (const id of issues.filter(i => !only || only === 'all' || i === only)) {
    const dir = path.join(outDir, id);
    fs.mkdirSync(dir, { recursive: true });
    for (const age of AGES) {
      await page.evaluate(h => { location.hash = h; route(); }, `print-${id}-${age}`);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(200);
      await page.evaluate(() => { fitPrint(); document.querySelector('.pv').style.zoom = ''; });
      const over = await page.evaluate(() => [...document.querySelectorAll('.pg')].map((pg, i) => {
        const pb = pg.querySelector('.pb') || pg;
        const out = pb.scrollHeight - pb.clientHeight;
        const wide = [...pg.querySelectorAll('*')].filter(el => !el.closest('svg') || el.tagName === 'svg').some(el => el.getBoundingClientRect().right > pg.getBoundingClientRect().right + 1);
        return (out > 1 || wide) ? `page ${i + 1}: ${out > 1 ? out + 'px too tall' : ''}${wide ? ' too wide' : ''}` : null;
      }).filter(Boolean));
      if (over.length) { problems += over.length; console.log(`  ! ${id} ${age}: ${over.join('; ')}`); }
      const file = path.join(dir, `firefly-${id}-${age}-pages.pdf`);
      await page.pdf({ path: file, printBackground: true, preferCSSPageSize: true });
      console.log('wrote', path.relative(root, file));
      await printShopFiles(page, path.join(dir, 'print-shop'), `firefly-${id}-${age}`);
      await homePrint(browser, wrapper, `#print-${id}-${age}`, `firefly-${id}-${age}`, dir, 'classic');
      await page.goto('file://' + wrapper); // printShopFiles rearranged the page; reload it
      await page.evaluate(() => document.fonts.ready);
    }
  }

  // Firefly Glow books (two a month): src/glow.html, one print edition per book.
  const gw = path.join(outDir, '.render-glow.html');
  fs.writeFileSync(gw, `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=816,initial-scale=1"></head><body>${fs.readFileSync(path.join(root, 'src', 'glow.html'), 'utf8')}</body></html>`);
  await page.goto('file://' + gw + '?preview'); // preview: build upcoming books too
  await page.evaluate(() => document.fonts.ready);
  const books = await page.evaluate(() => LIBRARY.map(b => b.id));
  for (const id of books.filter(i => !only || only === 'all' || only === 'glow' || i === only)) {
    const dir = path.join(outDir, `glow-${id}`);
    fs.mkdirSync(dir, { recursive: true });
    await page.evaluate(h => { compact = false; location.hash = h; route(); }, `print-${id}`); // booklets need one page per sheet
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
    await page.evaluate(() => { const pv = document.querySelector('.pv'); pv.style.transform = ''; });
    const over = await page.evaluate(() => [...document.querySelectorAll('.pg')].map((pg, i) => {
      const pb = pg.querySelector('.pb') || pg; const out = pb.scrollHeight - pb.clientHeight;
      return out > 1 ? `page ${i + 1}: ${out}px too tall` : null; }).filter(Boolean));
    if (over.length) { problems += over.length; console.log(`  ! glow ${id}: ${over.join('; ')}`); }
    const file = path.join(dir, `firefly-glow-${id}-pages.pdf`);
    await page.pdf({ path: file, printBackground: true, preferCSSPageSize: true });
    console.log('wrote', path.relative(root, file));
    await printShopFiles(page, path.join(dir, 'print-shop'), `firefly-glow-${id}`);
    await homePrint(browser, gw, '#print-' + id, `firefly-glow-${id}`, dir, await page.evaluate(id => bookById(id).fmt || bookById(id).kind, id));
  }
  fs.unlinkSync(gw);

  await browser.close();
  fs.unlinkSync(wrapper);
  if (problems) { console.log(`${problems} page(s) overflow`); process.exit(1); }
})();
