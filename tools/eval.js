// Firefly Glow evals and guardrails. Run before every publish:
//   npm test            (builds www/ first)
// Loads the built app in Chromium and checks every book, every page, on phone, iPad and print.
// Writes evals/report.md and exits 1 if any guardrail fails. CI runs this before deploying.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const www = path.join(root, 'www');
const VERIFIED = JSON.parse(fs.readFileSync(path.join(root, 'evals', 'verified-books.json'), 'utf8')).books;
const quick = process.argv.includes('--quick'); // phone only, skips iPad pass

// ---- Guardrail settings ------------------------------------------------------
// Words that should never appear in a book for 4–6 year olds.
const BANNED = /\b(kill(s|ed|ing)?|dead|death|die[ds]?|dying|blood(y)?|guns?|weapons?|knife|stupid|dumb|idiot|hate[ds]?|shut up|ugly|loser|beer|wine|drunk|cigarette|devil|hell|damn|crap|sexy|gambl\w*)\b/i;
// Reviewed exceptions: phrases where a banned word is fine (science facts).
const ALLOWED_PHRASES = [/pumps blood/gi, /been drunk by a dinosaur/gi, /dies in indiana/gi]; // heart science; water cycle; Johnny Appleseed timeline
// Firefly is festival-free and non-religious: no holidays or faith content in the books.
const FESTIVAL = /\b(christmas|xmas|santa|easter|halloween|trick-or-treat\w*|jack-o'?-lantern|diwali|deepavali|holi|hanukkah|chanukah|kwanzaa|ramadan|eid|thanksgiving|valentines?|lunar new year|god|gods|goddess|prayers?|pray(ed|ing)?|worship|church|temple|mosque|synagogue|bible|quran|scripture|heaven|angels?|saints?)\b/i;
const MAX_SENTENCE_WORDS = 30;   // longest single sentence on a story page (read-aloud)
const MAX_AVG_SENTENCE = 14;     // average words per sentence across a book's story pages
const ALLOWED_STORAGE = ['glow-pos', 'glow-preview', 'glow-inksave', 'glow-compact'];
const KIDS = ['pari', 'bablu', 'gajju'];

const results = []; // {book, check, ok, detail}
const add = (book, check, ok, detail = '') => results.push({ book, check, ok: !!ok, detail });

function serve() {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
  return new Promise(res => {
    const srv = http.createServer((req, resp) => {
      let f = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (f.endsWith('/')) f += 'index.html';
      const p = path.join(www, f);
      if (!p.startsWith(www) || !fs.existsSync(p)) { resp.writeHead(404); return resp.end(); }
      resp.writeHead(200, { 'content-type': types[path.extname(p)] || 'application/octet-stream' });
      fs.createReadStream(p).pipe(resp);
    }).listen(0, () => res(srv));
  });
}

(async () => {
  if (!fs.existsSync(path.join(www, 'index.html'))) { console.error('Run npm run build first.'); process.exit(1); }
  const srv = await serve();
  const base = `http://localhost:${srv.address().port}/`;
  const browser = await chromium.launch();

  // ---- 1. Privacy: no outside requests, no data-entry fields, only known storage keys --
  {
    const page = await browser.newPage();
    const outside = [];
    page.on('request', r => { const u = new URL(r.url()); if (!['localhost', '127.0.0.1'].includes(u.hostname) && u.protocol.startsWith('http')) outside.push(u.host); });
    await page.goto(base + '?preview');
    await page.waitForTimeout(600);
    const ids = await page.evaluate(() => LIBRARY.map(b => b.id));
    for (const id of ids) { await page.evaluate(h => nav(h), '#read-' + id); await page.evaluate(() => go(1)); }
    await page.evaluate(() => nav('#library'));
    add('App', 'Privacy: no requests to outside servers', outside.length === 0, [...new Set(outside)].join(', '));
    const fields = await page.evaluate(() => document.querySelectorAll('input,textarea,select,form').length);
    add('App', 'Privacy: no fields that collect personal data', fields === 0, fields ? `${fields} found` : '');
    const keys = await page.evaluate(() => Object.keys(localStorage));
    const extra = keys.filter(k => !ALLOWED_STORAGE.includes(k));
    add('App', 'Privacy: only known storage keys (reading position, preview)', extra.length === 0, extra.join(', '));
    await page.close();
    var IDS = ids;
  }

  // ---- 2. Release dates: future books stay locked ------------------------------
  {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.clock.setFixedTime(new Date('2026-12-02T12:00:00'));
    await page.goto(base);
    await page.waitForTimeout(500);
    const lib = await page.evaluate(() => {
      const home = [...document.querySelectorAll('a.cv2')].map(a => a.getAttribute('href'));
      const now = [...document.querySelectorAll('.shelf.now a.cv2')].map(a => a.getAttribute('href'));
      nav('#books');
      const all = [...document.querySelectorAll('a.cv2')].map(a => a.getAttribute('href'));
      return { links: [...home, ...all], now, future: LIBRARY.filter(b => b.date > '2026-12-02').map(b => b.id) };
    });
    const leaked = lib.links.filter(h => lib.future.some(id => h === '#book-' + id));
    add('App', 'Dates: unreleased books are not on the home page or in All books', leaked.length === 0, leaked.join(', '));
    add('App', 'Dates: "This month" shows the newest released book', lib.now.includes('#book-2026-12a') && !lib.now.includes('#book-2026-12b'), lib.now.join(', '));
    const blocked = await page.evaluate(() => ['#read-2027-02a', '#book-2027-02a', '#print-2027-02a'].every(h => { nav(h); return state.view === 'library'; }));
    add('App', 'Dates: opening an unreleased book by link is blocked', blocked);
    // Site structure: a book opens as one scrolling page with every section, and old reader links still work
    const flow = await page.evaluate(() => {
      nav('#library'); document.querySelector('.shelf.now a.cv2').click();
      const b = bookById(state.book);
      const all = state.view === 'book' && document.querySelectorAll('.scrollbook > .sbpage').length === b.pages().length - 1 && !!document.querySelector('.mag-hero .tiles [data-jump]') && !!document.querySelector('.readbar [href^="#print-"]');
      nav('#read-' + b.id);
      return all && state.view === 'book' && document.querySelector('.nav').hidden;
    });
    add('App', 'Structure: magazine layout (cover, intro, section tiles) and every section on one scrolling page', flow);
    await ctx.close();
  }

  // ---- 3. Every book: structure, content, games, layout, print ------------------
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const errors = [];
  phone.on('pageerror', e => errors.push(e.message));
  phone.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await phone.goto(base + '?preview');
  await phone.waitForTimeout(600);
  const ipad = quick ? null : await browser.newPage({ viewport: { width: 820, height: 1180 }, deviceScaleFactor: 1 });
  if (ipad) { await ipad.goto(base + '?preview'); await ipad.waitForTimeout(600); }

  for (const id of IDS) {
    const meta = await phone.evaluate(id => { const b = bookById(id); return { id: b.id, kind: b.kind, fmt: b.fmt || '', date: b.date, month: b.month, dateLabel: b.dateLabel, title: b.title, blurb: b.blurb, data: b.data ? JSON.stringify(b.data) : null, n: b.pages().length, np: b.print(b).length }; }, id);
    const B = `${id} ${meta.title}`;

    // Schema and schedule
    const d = new Date(meta.date + 'T12:00:00');
    const label = d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    // Two books a month: the 1st (id "a", a Storybook until 2026, a Playbook from 2027) and the 15th (id "b", always a Playbook)
    const okSched = ((d.getDate() === 1 && id.endsWith('a')) || (d.getDate() === 15 && id.endsWith('b') && meta.kind === 'play')) && id.startsWith(meta.date.slice(0, 7));
    add(B, 'Schedule: books on the 1st and 15th, id matches date', okSched, meta.date);
    add(B, 'Schedule: date label and month match the date', meta.dateLabel === label && meta.month === d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }), `${meta.dateLabel} / ${meta.month}`);
    // Puzzles: every word in a word search must be in the grid exactly where the answer key says
    if (meta.data) { const dd = JSON.parse(meta.data); if (dd.wordsearch) { const ws = dd.wordsearch;
      const miss = ws.words.filter(([w, r, c, dir]) => [...w].some((ch, k) => (dir === 'a' ? (ws.rows[r] || '')[c + k] : (ws.rows[r + k] || '')[c]) !== ch));
      add(B, 'Puzzles: every word-search word is where the answer key says', miss.length === 0, miss.map(x => x[0]).join(', ')); } }
    if (meta.data) { const dd = JSON.parse(meta.data); if (dd.math && dd.math.add) { const [, ans, ch, , x, y] = dd.math.add;
      add(B, 'Math: the addition picture adds up to the answer, and the answer is a choice', (x == null || x + y === ans) && ch.filter(c => c === ans).length === 1, `${x}+${y}=${ans}`); } }
    add(B, 'Has title and blurb', meta.title && meta.blurb && meta.blurb.length > 30);
    const wantP = meta.fmt === 'wonder' ? 24 : meta.kind === 'story' ? 28 : 16;
    add(B, `Print: ${wantP} pages, a multiple of 4 for booklets`, meta.np === wantP, `${meta.np} pages`);
    if (meta.data && meta.kind === 'story') {
      const cast = KIDS.filter(k => meta.data.includes(`"w":"${k}"`));
      add(B, 'Cast: Pia, Ben and Gus all appear (diverse cast)', cast.length === 3, cast.join(', '));
    }

    // Walk every screen page
    let text = [], storySentences = [], bad = [], a11y = [], quiz = [], layout = [], templ = [], says = [];
    for (const pg of [phone, ipad].filter(Boolean)) {
      await pg.evaluate(id => nav('#book-' + id), id);
      const over = await pg.evaluate(() => { const w = document.documentElement.clientWidth; const wide = [...document.querySelectorAll('#stage *')].filter(el => { const r = el.getBoundingClientRect(); return r.width && r.right > w + 2 && !el.closest('.drawwrap,svg'); }); return wide.map(el => { const s = el.closest('[data-pg]'); return `p${s ? Number(s.dataset.pg) + 1 : '?'}: ${el.tagName.toLowerCase()}.${el.className}`; }).slice(0, 2).join(', '); });
      if (over) layout.push(`${pg === phone ? 'phone' : 'iPad'}: ${over}`);
    }
    for (let i = 0; i < meta.n; i++) {
      const info = await phone.evaluate(([id, i]) => {
        const p = bookById(id).pages()[i];
        const st = document.getElementById('pg-' + i) || document.querySelector('.mag-hero'); // the cover is shown in the top section
        return {
          label: p.label, say: p.say, html: p.html, story: !!st.querySelector('.page:not(.act):not(.cover):not(.title-page) .read'),
          text: st.querySelector('article') ? st.querySelector('article').innerText : '',
          readText: [...st.querySelectorAll('.read')].map(e => e.innerText).join(' '),
          svgNoLabel: [...st.querySelectorAll('svg[role="img"]')].filter(s => !s.getAttribute('aria-label')).length,
          btnNoName: [...st.querySelectorAll('button')].filter(b => !(b.getAttribute('aria-label') || b.innerText.trim())).length,
          qps: [...st.querySelectorAll('.qp')].map(q => q.querySelectorAll('[data-ok="1"]').length),
          counts: [...st.querySelectorAll('.choices')].map(c => c.querySelectorAll('[data-count="1"]').length),
          mitts: [...st.querySelectorAll('[data-mitt]')].map(m => m.dataset.mitt),
          hunt: st.querySelectorAll('.hunt [data-hm]').length
        };
      }, [id, i]);
      text.push(info.text, info.say);
      if (/\$\{|undefined|NaN|\[object /.test(info.html + info.say)) templ.push(`p${i + 1}`);
      if (info.story) {
        if (!info.say || info.say.length < 10) says.push(`p${i + 1}`);
        storySentences.push(...info.readText.split(/(?<=[.!?…])["”’]?\s+/).map(s => s.trim()).filter(Boolean));
      }
      if (info.svgNoLabel) a11y.push(`p${i + 1}: ${info.svgNoLabel} image(s) without a description`);
      if (info.btnNoName) a11y.push(`p${i + 1}: ${info.btnNoName} button(s) without a name`);
      info.qps.forEach((k, q) => { if (k !== 1) quiz.push(`p${i + 1} question ${q + 1}: ${k} right answers`); });
      info.counts.forEach((k, q) => { if (k !== 1) quiz.push(`p${i + 1} count ${q + 1}: ${k} right answers`); });
      if (info.mitts.length) { const c = {}; info.mitts.forEach(m => c[m] = (c[m] || 0) + 1); if (Object.values(c).some(v => v !== 2)) quiz.push(`p${i + 1}: matching pairs don't pair up`); }
      if (info.hunt && info.hunt !== 6) quiz.push(`p${i + 1}: ${info.hunt} hidden items (expected 6)`);
    }
    const all = ALLOWED_PHRASES.reduce((t, re) => t.replace(re, ''), text.join('\n'));
    const m = all.match(new RegExp(BANNED.source, 'gi'));
    add(B, 'Safety: no banned words', !m, m ? [...new Set(m)].join(', ') : '');
    const fest = all.match(new RegExp(FESTIVAL.source, 'gi'));
    add(B, 'Festival-free: no holidays or religious content', !fest, fest ? [...new Set(fest.map(w => w.toLowerCase()))].join(', ') : '');
    const urls = (all.match(/https?:\/\/\S+|www\.\S+/g) || []);
    add(B, 'Safety: no web links in kids’ pages', urls.length === 0, urls.join(' '));
    if (storySentences.length) {
      const wc = s => s.split(/\s+/).filter(w => /\w/.test(w)).length;
      const longest = storySentences.reduce((a, s) => wc(s) > wc(a) ? s : a, '');
      const avg = storySentences.reduce((a, s) => a + wc(s), 0) / storySentences.length;
      add(B, `Reading level: no sentence over ${MAX_SENTENCE_WORDS} words`, wc(longest) <= MAX_SENTENCE_WORDS, `longest ${wc(longest)}: “${longest.slice(0, 80)}…”`);
      add(B, `Reading level: average sentence ≤ ${MAX_AVG_SENTENCE} words`, avg <= MAX_AVG_SENTENCE, `average ${avg.toFixed(1)}`);
      add(B, 'Read-aloud: every story page has narration text', says.length === 0, says.join(', '));
    }
    add(B, 'Games: one right answer per question, pairs match, 6 hidden items', quiz.length === 0, quiz.join('; '));
    add(B, 'Accessibility: pictures described, buttons named', a11y.length === 0, a11y.slice(0, 4).join('; '));
    add(B, `Layout: nothing spills off the screen (phone${ipad ? ' and iPad' : ''})`, layout.length === 0, layout.slice(0, 4).join('; '));
    add(B, 'No broken template text (undefined, NaN, ${…})', templ.length === 0, templ.join(', '));

    // Book picks are on the verified list (screen and print)
    await phone.evaluate(id => { compact = false; nav('#print-' + id); }, id);
    await phone.waitForTimeout(150);
    const picks = await phone.evaluate(() => [...document.querySelectorAll('.pv .book')].map(b => ({ t: b.querySelector('h3').innerText.trim(), by: b.querySelector('.by').innerText.trim() })));
    const wrong = picks.filter(p => { const v = VERIFIED.find(v => v.title === p.t); return !v || !p.by.includes(v.author) || !p.by.includes(String(v.year)); });
    // The 15th's Playbook carries the month's two book picks; any book named anywhere must be verified
    if (picks.length || id.endsWith('b')) add(B, 'Facts: book picks match the verified list (title, author, year)', (id.endsWith('b') ? picks.length >= 2 : true) && wrong.length === 0, wrong.map(w => `${w.t} (${w.by})`).join('; ') || `${picks.length} picks`);

    // Print pages fit
    await phone.setViewportSize({ width: 900, height: 1100 });
    await phone.evaluate(() => { const pv = document.querySelector('.pv'); pv.style.transform = ''; });
    const over = await phone.evaluate(() => [...document.querySelectorAll('.pg')].map((pg, i) => { const pb = pg.querySelector('.pb') || pg; const o = pb.scrollHeight - pb.clientHeight; return o > 1 ? `page ${i + 1}: ${o}px` : null; }).filter(Boolean));
    add(B, 'Print: every page fits on US Letter', over.length === 0, over.join('; '));
    // "Fewer sheets" layout (the default for the Print button) must also fit, and save paper on Storybooks
    await phone.evaluate(() => { compact = true; render(); document.querySelector('.pv').style.transform = ''; });
    const comp = await phone.evaluate(() => ({ n: document.querySelectorAll('.pv .pg').length, over: [...document.querySelectorAll('.pv .pg .pb, .pv .half')].map((el, i) => { const o = el.scrollHeight - el.clientHeight; return o > 1 ? `${el.className} ${i}: ${o}px` : null; }).filter(Boolean) }));
    add(B, 'Print, fewer-sheets layout: every page fits' + (meta.kind === 'story' ? ' and uses fewer sheets' : ''), comp.over.length === 0 && (meta.kind !== 'story' || comp.n < meta.np), `${comp.n} sheets${comp.over.length ? '; ' + comp.over.join('; ') : ''}`);
    await phone.evaluate(() => { compact = false; });
    await phone.setViewportSize({ width: 390, height: 844 });
    console.log(`checked ${B}`);
  }
  add('App', 'No script errors while reading every page', errors.length === 0, [...new Set(errors)].slice(0, 3).join(' | '));

  // ---- 4. Monthly issues (/classic/): every issue and age opens and prints cleanly, festival-free --
  {
    const page = await browser.newPage({ viewport: { width: 900, height: 1100 } });
    const errs = [];
    page.on('pageerror', e => errs.push(e.message));
    await page.goto(base + 'classic/');
    await page.waitForTimeout(500);
    const views = await page.evaluate(() => ISSUES.flatMap(i => Object.keys(AGES).flatMap(a => [`#issue-${i.id}`, `#print-${i.id}-${a}`])));
    let text = '';
    for (const v of views) {
      await page.evaluate(h => { location.hash = h; route(); }, v);
      text += await page.evaluate(() => document.getElementById('app').innerText);
    }
    add('Monthly issues', `All ${views.length} issue and print views open without script errors`, errs.length === 0, [...new Set(errs)].slice(0, 3).join(' | '));
    const fest = text.match(new RegExp(FESTIVAL.source, 'gi'));
    add('Monthly issues', 'Festival-free: no holidays or religious content', !fest, fest ? [...new Set(fest.map(w => w.toLowerCase()))].join(', ') : '');
    const bad = ALLOWED_PHRASES.reduce((t, re) => t.replace(re, ''), text).match(new RegExp(BANNED.source, 'gi'));
    add('Monthly issues', 'Safety: no banned words', !bad, bad ? [...new Set(bad)].join(', ') : '');
    await page.close();
  }

  await browser.close();
  srv.close();

  // ---- Report -------------------------------------------------------------------
  const failed = results.filter(r => !r.ok);
  const groups = [...new Set(results.map(r => r.book))];
  let md = `# Firefly Glow eval report\n\n${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · ${results.length} checks · **${failed.length ? failed.length + ' failed' : 'all passed'}**\n\n`;
  if (failed.length) md += `## Failures\n\n${failed.map(r => `- **${r.book}**: ${r.check}. ${r.detail}`).join('\n')}\n\n`;
  md += `## All checks\n\n| Book | Check | Result | Detail |\n|---|---|---|---|\n` + groups.map(g => results.filter(r => r.book === g).map(r => `| ${r.book} | ${r.check} | ${r.ok ? 'pass' : '**FAIL**'} | ${String(r.detail).replace(/\|/g, '/').replace(/\n/g, ' ')} |`).join('\n')).join('\n') + '\n';
  fs.writeFileSync(path.join(root, 'evals', 'report.md'), md);
  console.log(`\n${results.length} checks, ${failed.length} failed. Report: evals/report.md`);
  failed.forEach(r => console.log(`  FAIL ${r.book}: ${r.check}. ${r.detail}`));
  process.exit(failed.length ? 1 : 0);
})();
