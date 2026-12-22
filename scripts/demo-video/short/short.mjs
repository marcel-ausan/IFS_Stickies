// A 60-second vertical cut (1080x1920) of the demo video, for YouTube Shorts and LinkedIn.
//   FFMPEG=<ffmpeg.exe> node scripts/demo-video/short/short.mjs [video/ifs-sticky-notes-short.mp4]
// It reads video/ifs-sticky-notes-demo.mp4 and video/.frames/frames.json from the last recording: each scene starts at
// the moment its narration line was laid in, so the cut follows a new take. Silent stretches (dragging, typing) play
// faster. Headline, captions and the link are drawn here (Chrome + playwright-core from the app-demo-video skill).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
const require = createRequire(path.join(os.homedir(), '.claude/skills/app-demo-video/package.json'));
const { chromium } = require('playwright-core');

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const SRC = path.join(root, 'video/ifs-sticky-notes-demo.mp4');
const OUT = path.resolve(process.argv[2] || path.join(root, 'video/ifs-sticky-notes-short.mp4'));
const FF = process.env.FFMPEG || 'ffmpeg';
const { spoken, frames } = JSON.parse(fs.readFileSync(path.join(root, 'video/.frames/frames.json'), 'utf8'));
const said = JSON.parse(fs.readFileSync(path.join(here, '../narration.json'), 'utf8'));
const at = Object.fromEntries(spoken.map((x) => [x.key, x.at - frames[0].t]));

// Parts of the 1920x1080 recording to show (the IFS window spans x 54-1673, y 95-958 there), zoomed in so the note
// reads on a phone: the page with the note button, the note's corner, the notifications panel, a full-width card.
const PAGE = { x: 645, y: 95, w: 1028, h: 863 };
const DRAG = { x: 900, y: 95, w: 773, h: 760 };
const NOTE = { x: 980, y: 250, w: 693, h: 560 };
const BELL = { x: 980, y: 95, w: 693, h: 680 };
const CARD = { x: 360, y: 0, w: 1200, h: 1080 };

// [narration key, from, to (seconds after the line starts), crop, speed, caption, video starts this much later]
const scenes = [
  ['fab', 0, 4.7, PAGE, 1],
  ['newNote', 0, 6.4, DRAG, 1],
  ['newNote', 6.4, 19.6, DRAG, 4, 'Drag it where it covers nothing. It saves as you type.'],
  ['mention', 0, 8.3, NOTE, 1],
  ['notify', 0, 5.6, NOTE, 1],
  ['mail', 0, 6.7, CARD, 1, null, 0.8],
  ['bell', 0, 4.6, BELL, 1, null, 1.6],
  ['annaNote', 0, 5.8, BELL, 1],
  ['reply', 0, 4.6, NOTE, 1],
  ['reply', 4.6, 13.6, NOTE, 3, said.reply],
  ['end', 0, 5.7, CARD, 1],
];

const SLOT = 360; // top of the 1080x1080 video slot
const page = (caption) => `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Montserrat:wght@600;700;800;900&display=block" rel="stylesheet"><style>
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1920px;overflow:hidden;position:relative;font-family:Montserrat,"Segoe UI",Arial,sans-serif;color:#fff;
  background:radial-gradient(1000px 1300px at 50% 40%,#6a3cc4 0%,#41208c 45%,#24104f 100%)}
.top{position:absolute;left:0;right:0;top:70px;text-align:center}
.tag{display:inline-block;background:#fff;color:#3b1a86;font-weight:900;font-size:30px;padding:6px 24px 8px;border-radius:40px;letter-spacing:.5px}
.h{font-weight:900;text-transform:uppercase;font-size:66px;line-height:1.02;letter-spacing:-1px;margin-top:22px;
  text-shadow:0 5px 0 rgba(0,0,0,.28)}
.h b{color:#ffe14d}
.cap{position:absolute;left:60px;right:60px;top:${SLOT + 1080 + 40}px;text-align:center;font-weight:800;font-size:44px;line-height:1.25;
  text-shadow:0 3px 0 rgba(0,0,0,.3)}
.foot{position:absolute;left:0;right:0;top:1760px;text-align:center}
.foot span{display:inline-block;font-weight:800;font-size:32px;background:rgba(255,255,255,.12);border:2px solid rgba(255,255,255,.35);
  border-radius:40px;padding:12px 28px}
.foot b{color:#4ff08f}
</style></head><body>
<div class="top"><span class="tag">FREE CHROME EXTENSION · IFS CLOUD</span>
  <div class="h">Post-it notes are<br><b>back in IFS Cloud</b></div></div>
<div class="cap">${caption}</div>
<div class="foot"><span>▶ <b>diginest.ro/ifs-sticky-notes</b></span></div>
</body></html>`;

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'short-'));
const b = await chromium.launch({ channel: 'chrome', headless: true });
const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const parts = [];
let total = 0;
for (const [i, [key, from, to, c, speed, caption, shift = 0]] of scenes.entries()) {
  const bg = path.join(tmp, `bg${i}.png`);
  const html = path.join(tmp, `bg${i}.html`);
  fs.writeFileSync(html, page(caption ?? said[key]));
  await p.goto(pathToFileURL(html).href);
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: bg });

  const start = at[key] + from, len = (to - from) / speed;
  const h = Math.round((1080 * c.h) / c.w / 2) * 2, y = SLOT + (1080 - h) / 2;
  const video = `[1:v]crop=${c.w}:${c.h}:${c.x}:${c.y},scale=1080:${h},setpts=(PTS-STARTPTS)/${speed},fps=30[v];[0:v][v]overlay=0:${y},format=yuv420p[o]`;
  const audio = speed === 1
    ? `;[2:a]asetpts=PTS-STARTPTS,aresample=48000,afade=t=in:d=0.04,afade=t=out:st=${(len - 0.1).toFixed(2)}:d=0.1[a]`
    : `;anullsrc=r=48000:cl=stereo[a]`;
  const part = path.join(tmp, `p${i}.mp4`);
  execFileSync(FF, ['-y', '-loglevel', 'error', '-loop', '1', '-framerate', '30', '-i', bg, '-ss', (start + shift).toFixed(3), '-t', (to - from).toFixed(3), '-i', SRC,
    '-ss', start.toFixed(3), '-t', (to - from).toFixed(3), '-i', SRC,
    '-filter_complex', video + audio, '-map', '[o]', '-map', '[a]', '-t', len.toFixed(3),
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-r', '30', '-c:a', 'aac', '-b:a', '160k', '-ac', '2', '-ar', '48000', part]);
  parts.push(part);
  total += len;
  console.log(`${total.toFixed(1).padStart(5)} s  ${key} ${from}-${to}${speed > 1 ? ` x${speed}` : ''}`);
}
await b.close();
const list = path.join(tmp, 'list.txt');
fs.writeFileSync(list, parts.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'));
execFileSync(FF, ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', OUT]);
console.log(`${OUT} (${total.toFixed(1)} s)`);
