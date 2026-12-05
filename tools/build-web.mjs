// Builds the installable web app (PWA) into www/. Home = src/glow.html (Firefly Wonder);
// the earlier monthly issues (src/firefly.html) live at /classic/.
//   node tools/build-web.mjs
// www/ is what GitHub Pages serves and what Capacitor copies into the iOS app.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const www = path.join(root, 'www');
const src = fs.readFileSync(path.join(root, 'src', 'glow.html'), 'utf8');

// Everything before the first <style> is head material (title, meta, font links).
const cut = src.indexOf('<style>');
let headBits = src.slice(0, cut);
const body = src.slice(cut);
headBits = headBits
  .replace(/<meta name="claude:[^>]*>\s*/g, '')
  .replace(/<link rel="preconnect"[^>]*>\s*/g, '')
  .replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>\s*/g, '<link rel="stylesheet" href="fonts/fonts.css">\n');

const description = 'Firefly Wonder: two new picture books a month for kids ages 4–6. A Storybook to read together and a Playbook full of science, crafts, puzzles and coloring. Read aloud on screen or print at home.';
const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
${headBits.trim()}
<meta name="description" content="${description}">
<meta name="theme-color" content="#1D2A44">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icons/icon.svg" type="image/svg+xml">
<link rel="icon" href="icons/favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Firefly">
<meta property="og:type" content="website">
<meta property="og:title" content="Firefly: a monthly magazine for curious kids">
<meta property="og:description" content="${description}">
<meta property="og:image" content="icons/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<style>
:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);color-scheme:light}
body{margin:0;font:14px/1.4 system-ui,-apple-system,sans-serif;-webkit-tap-highlight-color:transparent}
img{max-width:100%}
[hidden]{display:none!important}
</style>
</head>
<body>
${body}
</body>
</html>
`;

fs.rmSync(www, { recursive: true, force: true });
fs.mkdirSync(www, { recursive: true });
fs.cpSync(path.join(root, 'public'), www, { recursive: true });
fs.writeFileSync(path.join(www, 'index.html'), html);

// Extra editions: each src/<name>.html becomes www/<folder>/index.html, one level down.
const EXTRA = { 'firefly.html': 'classic' };
for (const [file, folder] of Object.entries(EXTRA)) {
  const raw = fs.readFileSync(path.join(root, 'src', file), 'utf8');
  const at = raw.indexOf('<style>');
  const head = raw.slice(0, at)
    .replace(/<meta name="claude:[^>]*>\s*/g, '')
    .replace(/<link rel="preconnect"[^>]*>\s*/g, '')
    .replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>\s*/g, '<link rel="stylesheet" href="../fonts/fonts.css">\n');
  const page = html
    .replace(headBits.trim(), head.trim())
    .replace(body, raw.slice(at))
    .replace('href="manifest.webmanifest"', 'href="../manifest.webmanifest"')
    .replace(/href="icons\//g, 'href="../icons/')
    .replace('content="icons/og-image.png"', 'content="../icons/og-image.png"');
  fs.mkdirSync(path.join(www, folder), { recursive: true });
  fs.writeFileSync(path.join(www, folder, 'index.html'), page);
}

// /glow/ was the first address of Firefly Wonder; send it home.
fs.mkdirSync(path.join(www, 'glow'), { recursive: true });
fs.writeFileSync(path.join(www, 'glow', 'index.html'), '<!doctype html><meta charset="utf-8"><title>Firefly Wonder</title><meta http-equiv="refresh" content="0; url=../"><link rel="canonical" href="../"><a href="../">Firefly Wonder has moved. Open it here.</a>');

// Service worker: precache the whole app so it works offline; version = content hash.
const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p);
    else if (!/og-image|maskable|favicon/.test(f)) files.push(path.relative(www, p).split(path.sep).join('/'));
  }
})(www);
const hash = crypto.createHash('sha256');
for (const f of files.sort()) hash.update(fs.readFileSync(path.join(www, f)));
const version = hash.digest('hex').slice(0, 12);
const sw = fs.readFileSync(path.join(root, 'tools', 'sw.template.js'), 'utf8')
  .replace('__VERSION__', version)
  .replace('__FILES__', JSON.stringify(['./', ...files], null, 2));
fs.writeFileSync(path.join(www, 'sw.js'), sw);
fs.writeFileSync(path.join(www, '.nojekyll'), '');
console.log(`www/ built: ${files.length} files, cache ${version}`);
