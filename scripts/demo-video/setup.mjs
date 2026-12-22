/**
 * Opens a headed Edge window on the demo's own browser profile with this extension loaded, so a person signs in to
 * IFS once and presses "Enable on this site" in the extension's popup. The recorder then reuses the profile, headless.
 * Nobody types credentials for you: you sign in yourself, in this window.
 *
 *   IFS_URL=https://<your-ifs-host> node scripts/demo-video/setup.mjs
 *
 * The profile and its saved sign-in live outside the repo: %USERPROFILE%\.ifs-sticky-notes-demo\ (see profile.mjs).
 * Close the window when done. Chrome 137+ ignores --load-extension; Edge still honours it, hence msedge.
 */
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { profileDir, keepCookies, restoreCookies } from './profile.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const name = process.argv[2] || 'demo';
const url = process.env.IFS_URL;
if (!url) { console.error('Set IFS_URL to your IFS Cloud address.'); process.exit(1); }
const EXT = path.resolve(here, '../../extension');

const require = createRequire(path.join(process.env.PW_DIR ?? path.join(os.homedir(), '.claude/skills/app-demo-video'), 'package.json'));
const { chromium } = require('playwright-core');
const ctx = await chromium.launchPersistentContext(profileDir(name), {
  channel: 'msedge', headless: false, viewport: null,
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--start-maximized'],
});
await restoreCookies(ctx, name, new URL(url).host);
const stop = keepCookies(ctx, name);
const page = ctx.pages()[0] ?? await ctx.newPage();
await page.goto(new URL('/main/ifsapplications/web/', url).href);
console.log(`Profile "${name}": sign in, then click the extension icon and press "Enable on this site". Close the window when done.`);
// Edge keeps running in the background once its last window closes: close the browser then, so the profile is free.
const watch = (p) => p.on('close', () => { if (!ctx.pages().length) ctx.close().catch(() => {}); });
ctx.pages().forEach(watch); ctx.on('page', watch);
await new Promise((r) => ctx.on('close', r));
stop();
