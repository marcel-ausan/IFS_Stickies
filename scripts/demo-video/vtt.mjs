// Writes English captions (WebVTT) for the recorded video: each narration line at the moment the recorder laid it in.
//   node scripts/demo-video/vtt.mjs video/.frames/frames.json video/ifs-sticky-notes.en.vtt
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const [framesJson, out] = process.argv.slice(2);
const { spoken, frames } = JSON.parse(fs.readFileSync(framesJson, 'utf8'));
const text = JSON.parse(fs.readFileSync(path.join(here, 'narration.json'), 'utf8'));
const lengths = JSON.parse(fs.readFileSync(path.join(here, 'narration', 'lines.json'), 'utf8'));
const t0 = frames[0].t;
const ts = (s) => {
  const ms = Math.max(0, Math.round(s * 1000));
  const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`;
};
const cues = spoken.filter((x) => x.at >= t0).map((x, i) => {
  const start = x.at - t0, end = start + lengths[x.key].seconds;
  return `${i + 1}\n${ts(start)} --> ${ts(end)}\n${text[x.key]}\n`;
});
fs.writeFileSync(out, `WEBVTT\n\n${cues.join('\n')}`);
console.log(spoken.filter((x) => x.at >= t0).map((x) => `${ts(x.at - t0).slice(3, 8)} ${x.key}`).join('\n'));
