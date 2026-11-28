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
const only = process.argv[2];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 900, height: 1100 } });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('file://' + wrapper);
  await page.evaluate(() => document.fonts.ready);
  const issues = await page.evaluate(() => ISSUES.map(i => i.id));
  let problems = 0;

  for (const id of issues.filter(i => !only || i === only)) {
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
    }
  }
  await browser.close();
  fs.unlinkSync(wrapper);
  if (problems) { console.log(`${problems} page(s) overflow`); process.exit(1); }
})();
