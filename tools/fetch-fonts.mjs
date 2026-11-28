// Downloads the three typefaces (all SIL Open Font License) into public/fonts so the
// app works offline and makes no third-party requests. Run once: node tools/fetch-fonts.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.join(root, 'public', 'fonts');
const URL_CSS = 'https://fonts.googleapis.com/css2?family=Baloo+2:wght@500;700;800&family=Lexend:wght@400;500;600&family=Comic+Neue:wght@700&display=swap';
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const KEEP = new Set(['latin', 'latin-ext']);

fs.mkdirSync(out, { recursive: true });
const css = await (await fetch(URL_CSS, { headers: { 'User-Agent': UA } })).text();
const blocks = css.split('/* ').slice(1).map(b => ({ subset: b.slice(0, b.indexOf(' */')), body: b.slice(b.indexOf('@font-face')) }));
let result = '/* Baloo 2, Lexend and Comic Neue: SIL Open Font License 1.1 */\n';
for (const { subset, body } of blocks) {
  if (!KEEP.has(subset)) continue;
  const family = body.match(/font-family: '([^']+)'/)[1];
  const weight = body.match(/font-weight: (\d+)/)[1];
  const url = body.match(/url\((https:[^)]+)\)/)[1];
  const file = `${family.replace(/\s+/g, '')}-${weight}-${subset}.woff2`;
  if (!fs.existsSync(path.join(out, file))) {
    const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
    fs.writeFileSync(path.join(out, file), buf);
  }
  result += body.replace(url, file).trim() + '\n';
}
fs.writeFileSync(path.join(out, 'fonts.css'), result);
console.log('fonts:', fs.readdirSync(out).length - 1, 'files');
