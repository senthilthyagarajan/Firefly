// Renders the Firefly app icon, PWA icons, iOS app icon + splash and the social share image.
//   node tools/build-icons.js
// Needs Playwright with Chromium (npx playwright install chromium).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const icons = path.join(root, 'public', 'icons');
fs.mkdirSync(icons, { recursive: true });

// The mark: a firefly with a glowing tail on a night sky. Drawn on a 1024 grid.
const mark = (scale = 1) => `
  <g transform="translate(512 512) scale(${scale}) translate(-512 -512)">
    <circle cx="512" cy="640" r="360" fill="url(#glow)"/>
    <path d="M470 300 Q430 200 370 190" fill="none" stroke="#0F1630" stroke-width="18" stroke-linecap="round"/>
    <path d="M554 300 Q594 200 654 190" fill="none" stroke="#0F1630" stroke-width="18" stroke-linecap="round"/>
    <circle cx="370" cy="190" r="20" fill="#FFD43B"/><circle cx="654" cy="190" r="20" fill="#FFD43B"/>
    <ellipse cx="380" cy="440" rx="170" ry="88" fill="#EAF2FF" opacity=".92" transform="rotate(-28 380 440)"/>
    <ellipse cx="644" cy="440" rx="170" ry="88" fill="#EAF2FF" opacity=".92" transform="rotate(28 644 440)"/>
    <ellipse cx="380" cy="440" rx="170" ry="88" fill="none" stroke="#0F1630" stroke-width="12" opacity=".35" transform="rotate(-28 380 440)"/>
    <ellipse cx="644" cy="440" rx="170" ry="88" fill="none" stroke="#0F1630" stroke-width="12" opacity=".35" transform="rotate(28 644 440)"/>
    <ellipse cx="512" cy="470" rx="78" ry="120" fill="#0F1630"/>
    <ellipse cx="512" cy="660" rx="104" ry="132" fill="#FFD43B" stroke="#0F1630" stroke-width="16"/>
    <path d="M430 640 Q512 664 594 640 M436 700 Q512 724 588 700" fill="none" stroke="#F4A000" stroke-width="12" stroke-linecap="round"/>
    <circle cx="512" cy="330" r="74" fill="#0F1630"/>
    <circle cx="484" cy="322" r="22" fill="#fff"/><circle cx="540" cy="322" r="22" fill="#fff"/>
    <circle cx="489" cy="326" r="11" fill="#0F1630"/><circle cx="545" cy="326" r="11" fill="#0F1630"/>
    <path d="M490 362 Q512 380 534 362" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/>
  </g>`;
const defs = `<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B3A7A"/><stop offset="1" stop-color="#141B33"/></linearGradient>
  <radialGradient id="glow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#FFE48A" stop-opacity=".95"/><stop offset=".4" stop-color="#F4B400" stop-opacity=".45"/><stop offset="1" stop-color="#F4B400" stop-opacity="0"/></radialGradient>
</defs>`;
const stars = [[150,170,7],[860,150,9],[780,300,5],[210,820,6],[880,780,7],[120,520,5],[700,90,5],[300,110,4],[920,520,5]]
  .map(([x,y,r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#FFF3C4" opacity=".85"/>`).join('');
const iconSVG = (scale = 1, round = false) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">${defs}<rect width="1024" height="1024" ${round ? 'rx="224"' : ''} fill="url(#sky)"/>${stars}${mark(scale)}</svg>`;

const FONT = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@800&family=Lexend:wght@500&display=swap">';
const page = (w, h, body) => `<!doctype html><html><head><meta charset="utf-8">${FONT}<style>html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}svg{display:block}</style></head><body>${body}</body></html>`;

(async () => {
  const browser = await chromium.launch();
  const shot = async (w, h, body, file) => {
    const p = await browser.newPage({ viewport: { width: w, height: h } });
    await p.setContent(page(w, h, body));
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(150);
    await p.screenshot({ path: file, omitBackground: false });
    await p.close();
    console.log('wrote', path.relative(root, file));
  };
  const sq = (n, svg) => `<div style="width:${n}px;height:${n}px">${svg.replace('<svg ', `<svg width="${n}" height="${n}" `)}</div>`;

  fs.writeFileSync(path.join(icons, 'icon.svg'), iconSVG(1, true));
  await shot(192, 192, sq(192, iconSVG()), path.join(icons, 'icon-192.png'));
  await shot(512, 512, sq(512, iconSVG()), path.join(icons, 'icon-512.png'));
  await shot(512, 512, sq(512, iconSVG(0.78)), path.join(icons, 'maskable-512.png'));
  await shot(180, 180, sq(180, iconSVG()), path.join(icons, 'apple-touch-icon.png'));
  await shot(32, 32, sq(32, iconSVG()), path.join(icons, 'favicon-32.png'));

  // Social share image (1200 x 630)
  await shot(1200, 630, `<div style="width:1200px;height:630px;background:linear-gradient(#2B3A7A,#141B33);position:relative;font-family:'Baloo 2',sans-serif;color:#FFF6D8">
    <svg width="560" height="560" viewBox="0 0 1024 1024" style="position:absolute;left:640px;top:40px">${defs}${mark(1)}</svg>
    <div style="position:absolute;left:80px;top:120px;font-weight:800;font-size:150px;line-height:.8;letter-spacing:-5px;text-shadow:6px 6px 0 #0F1630">firefly</div>
    <div style="position:absolute;left:84px;top:270px;font:500 34px/1.35 Lexend,sans-serif;max-width:560px">A monthly magazine for curious kids ages 4–10. Comics, stories, puzzles, science and crafts, ready to print.</div>
    <div style="position:absolute;left:84px;top:470px;display:flex;gap:12px;font:500 22px Lexend,sans-serif">${['Pre-K–1st','Grades 2–3','Grades 4–5'].map(t=>`<span style="background:#FFE14D;color:#1D2A44;border-radius:999px;padding:8px 18px">${t}</span>`).join('')}</div></div>`,
    path.join(icons, 'og-image.png'));

  // iOS native assets, if the Capacitor iOS project exists
  const xc = path.join(root, 'ios', 'App', 'App', 'Assets.xcassets');
  if (fs.existsSync(xc)) {
    const appIconDir = path.join(xc, 'AppIcon.appiconset');
    const iconFile = fs.readdirSync(appIconDir).find(f => f.endsWith('.png')) || 'AppIcon-512@2x.png';
    await shot(1024, 1024, sq(1024, iconSVG()), path.join(appIconDir, iconFile));
    const splashDir = path.join(xc, 'Splash.imageset');
    const splashSVG = `<div style="width:2732px;height:2732px;background:linear-gradient(#2B3A7A,#141B33);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px">
      <svg width="900" height="900" viewBox="0 0 1024 1024">${defs}${mark(1)}</svg>
      <div style="font:800 240px/1 'Baloo 2',sans-serif;color:#FFF6D8;letter-spacing:-8px;text-shadow:10px 10px 0 #0F1630">firefly</div></div>`;
    for (const f of fs.readdirSync(splashDir).filter(f => f.endsWith('.png'))) {
      await shot(2732, 2732, splashSVG, path.join(splashDir, f));
    }
  }
  await browser.close();
})();
