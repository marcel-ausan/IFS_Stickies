// YouTube thumbnail (1280x720) for the IFS Sticky Notes demo video, in the purple style of the other DigiNest videos.
// node scripts/demo-video/thumbnail/thumbnail.mjs video/thumb-ifs-sticky-notes.png
// Uses playwright-core from the app-demo-video skill and the installed Chrome. Everything on it is drawn here.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const require = createRequire(path.join(os.homedir(), '.claude/skills/app-demo-video/package.json'));
const { chromium } = require('playwright-core');
const out = path.resolve(process.argv[2] || 'video/thumb-ifs-sticky-notes.png');

const swatches = ['#fff7a8', '#ffd8a8', '#ffd1dc', '#e6d5ff', '#bfe3ff', '#c3f2ef', '#c8f7c5', '#e4e6ea']
  .map((c, i) => `<i style="background:${c}${i === 0 ? ';outline:3px solid #6b5a00' : ''}"></i>`).join('');

const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800;900&display=block" rel="stylesheet"><style>
*{box-sizing:border-box;margin:0}
body{width:1280px;height:720px;overflow:hidden;position:relative;font-family:Montserrat,"Segoe UI",Arial,sans-serif;
  background:radial-gradient(900px 620px at 78% 45%,#8a5be0 0%,#5a2fb0 38%,#341672 78%,#24104f 100%)}
body::before{content:"";position:absolute;inset:0;opacity:.09;
  background:repeating-linear-gradient(0deg,#fff 0 1px,transparent 1px 48px),repeating-linear-gradient(90deg,#fff 0 1px,transparent 1px 48px)}
.copy{position:absolute;left:52px;top:120px;z-index:5;width:620px}
.tag{display:inline-block;background:#fff;color:#3b1a86;font-weight:900;font-size:28px;padding:6px 22px 8px;border-radius:40px;letter-spacing:.5px}
.h{font-weight:900;text-transform:uppercase;line-height:1;letter-spacing:-1px;white-space:nowrap;
  text-shadow:0 5px 0 rgba(0,0,0,.28),0 0 40px rgba(0,0,0,.25);transform-origin:left center}
.h1{color:#fff;font-size:96px;margin-top:26px}
.h2{color:#ffe14d;font-size:96px;margin-top:6px}
.h3{color:#c9b6ff;font-size:58px;margin-top:14px}
.sub{margin-top:34px;display:inline-block;font-weight:800;font-size:27px;color:#fff;letter-spacing:.5px;
  background:rgba(255,255,255,.12);border:2px solid rgba(255,255,255,.35);border-radius:40px;padding:12px 26px}
.sub b{color:#4ff08f}
.page{position:absolute;left:700px;top:96px;width:540px;height:430px;background:#fff;border-radius:16px;transform:rotate(2deg);
  box-shadow:0 30px 60px rgba(10,0,40,.55);border:3px solid rgba(255,255,255,.8);overflow:hidden}
.page .bar{height:46px;background:#3b2a85}
.page .t{font-weight:800;font-size:24px;color:#1d2433;margin:22px 26px 6px}
.page .row{height:14px;border-radius:7px;background:#e5e7eb;margin:14px 26px}
.note{position:absolute;left:660px;top:250px;width:470px;height:330px;background:#fff7a8;border-radius:6px;transform:rotate(-4deg);z-index:6;
  box-shadow:0 30px 60px rgba(30,10,0,.5);padding:0 26px}
.note .head{height:42px;margin:0 -26px;padding:0 18px;background:rgba(0,0,0,.06);display:flex;align-items:center;justify-content:flex-end;gap:7px}
.note .head i{width:16px;height:16px;border-radius:50%;display:block;border:1px solid rgba(0,0,0,.15)}
.note p{font-family:"Segoe UI",Arial,sans-serif;font-weight:600;font-size:27px;line-height:1.35;color:#2b2610;margin-top:22px}
.note .at{color:#7a5a00;font-weight:800}
.note .notify{position:absolute;left:24px;bottom:22px;background:#f5b301;color:#2b2000;font-weight:800;font-size:24px;border-radius:10px;padding:10px 20px;
  box-shadow:0 4px 0 rgba(0,0,0,.18)}
.fab{position:absolute;left:1150px;top:206px;width:104px;height:104px;border-radius:50%;background:#f5b301;z-index:7;display:grid;place-items:center;
  font-size:52px;box-shadow:0 14px 30px rgba(0,0,0,.45);border:4px solid #fff}
.badge{position:absolute;z-index:9;white-space:nowrap;font-weight:900;color:#fff;border-radius:16px;border:3px solid rgba(255,255,255,.9);
  box-shadow:0 14px 30px rgba(0,0,0,.4)}
.free{left:820px;top:30px;font-size:32px;background:#16a34a;padding:8px 22px 10px;transform:rotate(-4deg)}
</style></head><body>
<div class="page"><div class="bar"></div><div class="t">Inventory Part</div>
  <div class="row" style="width:70%"></div><div class="row" style="width:52%"></div><div class="row" style="width:80%"></div><div class="row" style="width:40%"></div></div>
<div class="note"><div class="head">${swatches}</div>
  <p>Two of these are promised to a customer. Do not issue them to other jobs.<br>Please check stock, <span class="at">@ANNA</span></p>
  <div class="notify">✉ Notify 1</div></div>
<div class="fab">📝</div>
<div class="badge free">FREE · OPEN SOURCE</div>
<div class="copy"><span class="tag">IFS CLOUD · CHROME EXTENSION</span>
  <div class="h h1" data-fit>Post-it</div>
  <div class="h h2" data-fit>notes</div>
  <div class="h h3" data-fit>are back in IFS</div>
  <div class="sub">▶ ON ANY RECORD · <b>@MENTIONS</b></div></div>
</body></html>`;

const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'thumb-')), 'thumb.html');
fs.writeFileSync(f, html);
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
await p.goto(pathToFileURL(f).href);
await p.evaluate(() => document.fonts.ready);
// Shrink a headline line that would run into the note (left column ends at 650 px).
const fit = await p.evaluate(() => [...document.querySelectorAll('[data-fit]')].map((e) => {
  const r = e.getBoundingClientRect(), room = 640 - r.left;
  if (r.width > room) e.style.transform = `scale(${room / r.width})`;
  return `${e.textContent}: ${Math.round(r.right)}`;
}));
await p.waitForTimeout(300);
await p.screenshot({ path: out });
await b.close();
console.log('right edges', fit.join(', '), '->', out);
