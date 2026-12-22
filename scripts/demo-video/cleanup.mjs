/**
 * Deletes the notes the demo user wrote on the demo record (mask.local.json: user, recordText), the same way the
 * extension's own Delete does: a DELETE on CStickyNotesSet with the signed-in session. Run it before a recording
 * (the story expects a record without notes) and once the video is done.
 *
 *   IFS_URL=https://<your-ifs-host> node scripts/demo-video/cleanup.mjs [--dry]
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { profileDir, restoreCookies } from './profile.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const M = JSON.parse(fs.readFileSync(path.join(here, 'mask.local.json'), 'utf8'));
const url = process.env.IFS_URL;
if (!url) { console.error('Set IFS_URL to your IFS Cloud address.'); process.exit(1); }
const dry = process.argv.includes('--dry');

const require = createRequire(path.join(process.env.PW_DIR ?? path.join(os.homedir(), '.claude/skills/app-demo-video'), 'package.json'));
const { chromium } = require('playwright-core');
const ctx = await chromium.launchPersistentContext(profileDir('demo'), { channel: 'msedge', headless: true });
await restoreCookies(ctx, 'demo', new URL(url).host);
const page = await ctx.newPage();
await page.goto(new URL('/main/ifsapplications/web/', url).href, { waitUntil: 'domcontentloaded' });
const out = await page.evaluate(async ({ user, recordText, dry }) => {
  const svc = '/main/ifsapplications/projection/v1/CustomProjectionCStickyNotes.svc/CStickyNotesSet';
  const filter = `Cf_Createdby eq '${user}' and contains(Cf_Keyref,'${recordText}')`;
  const r = await fetch(`${svc}?$select=Objkey,Cf_Keyref,Cf_Notetext&$filter=${encodeURIComponent(filter)}`, { headers: { Accept: 'application/json' } });
  if (!r.ok) return [`list failed: ${r.status} (signed out? run setup.mjs)`];
  const rows = (await r.json()).value;
  const xsrf = decodeURIComponent((document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]*)/) || [])[1] || '');
  const log = [];
  for (const row of rows) {
    let status = 'kept (--dry)';
    if (!dry) {
      const d = await fetch(`${svc}(Objkey='${row.Objkey}')`, { method: 'DELETE', headers: { Accept: 'application/json', 'If-Match': '*', ...(xsrf ? { 'X-XSRF-TOKEN': xsrf } : {}) } });
      status = d.ok ? 'deleted' : `DELETE failed: ${d.status}`;
    }
    log.push(`${status}  ${row.Cf_Keyref}  ${JSON.stringify(row.Cf_Notetext).slice(0, 60)}`);
  }
  return log.length ? log : ['no demo notes'];
}, { user: M.user, recordText: M.recordText, dry });
console.log(out.join('\n'));
await ctx.close();
