// The demo's browser profile and its saved sign-in, shared by setup.mjs and story.mjs.
// IFS keeps the sign-in in session cookies, which a browser drops when it closes normally, so they are saved to a
// file next to the profile (outside the repo: it is a live session) and put back when the recorder starts.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const ROOT = path.join(os.homedir(), '.ifs-sticky-notes-demo');
export const profileDir = (name) => path.join(ROOT, name);
const cookieFile = (name) => path.join(ROOT, `${name}.cookies.json`);

/** Puts back the saved cookies of the IFS host only (the profile's browser also collects others). */
export async function restoreCookies(context, name, host) {
  if (!fs.existsSync(cookieFile(name))) return;
  const all = JSON.parse(fs.readFileSync(cookieFile(name), 'utf8'));
  await context.addCookies(host ? all.filter((c) => c.domain === host) : all);
}

/** Saves the cookies every few seconds while the browser runs; returns a function that stops it. */
export function keepCookies(context, name) {
  const save = async () => {
    try { fs.writeFileSync(cookieFile(name), JSON.stringify(await context.cookies())); } catch { /* closing */ }
  };
  const t = setInterval(save, 3000);
  t.unref?.();   // never keeps the process alive
  return () => clearInterval(t);
}
