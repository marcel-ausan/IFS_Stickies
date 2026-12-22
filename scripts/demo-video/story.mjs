/**
 * Demo video story for IFS Sticky Notes, recorded with the app-demo-video skill's recorder.mjs in a signed-in Edge
 * profile with this extension loaded (see README.md here). It runs on a real IFS Cloud test environment: the note,
 * the mention and its notification are real. What would identify the environment is repainted in the recorder's own
 * browser only (mask.mjs); the record and the values to hide come from mask.local.json, which is not committed.
 *
 *   1. John (sales) puts a note on an inventory part, picks a colour and @mentions Anna, then presses Notify.
 *   2. Anna (warehouse) finds the mention under the bell, opens the part, finds the note and answers on it.
 *   3. Notes stay in your own IFS; how it is set up.
 *
 * One IFS user plays both people (mask.mjs renames them). DEMO_DRY=1 leaves out the Notify press (no mail).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { restoreCookies, keepCookies } from './profile.mjs';
import { mask } from './mask.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const M = JSON.parse(fs.readFileSync(path.join(here, 'mask.local.json'), 'utf8'));
const RECORD = `/main/ifsapplications/web/${M.record}`;
const HOME = '/main/ifsapplications/web/';
const DRY = process.env.DEMO_DRY === '1';
const JOHN = 'Sales · John Smith';
const ANNA = 'Warehouse · Anna Berg';
const NOTE_1 = 'Two of these are promised to a customer. Do not issue them to other jobs.';
const NOTE_2 = 'Please check stock, @';

/**
 * The mention e-mail as it arrives (the shipped event's layout: who, which record, a link back, the note), drawn here
 * with the demo's names rather than shown as a screenshot of a real mailbox, whose sender and recipient would name the
 * environment.
 */
function mailHtml(noteText) {
  const site = Object.values(M.replace || {})[0] ?? '';
  const record = `InventoryPart ${M.recordText}${site ? ' / ' + site : ''}`;
  return `<div style="width:1180px;margin:26px auto 0;text-align:left;border-radius:14px;overflow:hidden;
      box-shadow:0 30px 80px rgba(0,0,0,.5);font-family:'Segoe UI',Arial,sans-serif;color:#1b1b1b;background:#fff">
    <div style="background:#5f5f5f;color:#fff;padding:22px 34px 20px">
      <div style="font-size:34px;font-weight:300">You were mentioned on ${record}</div>
      <div style="display:flex;align-items:center;gap:20px;margin-top:18px">
        <div style="width:66px;height:66px;border-radius:50%;background:#0f6cbd;display:flex;align-items:center;justify-content:center;font-size:28px">IN</div>
        <div style="font-size:24px;line-height:1.45">IFS Notifications &lt;ifs-notifications@acme.example&gt;<br>
          <span style="color:#ddd">To</span>&nbsp; Anna Berg</div>
      </div>
    </div>
    <div style="padding:26px 34px 34px;font-size:27px;line-height:1.5">
      <p style="margin:0 0 22px;color:#1b1b1b;font-size:27px">JSMITH mentioned you in a note on <b>${record}</b>.</p>
      <p style="margin:0 0 22px;font-size:27px"><a style="color:#b07d00;font-weight:600;text-decoration:underline">See the record in IFS &rarr;</a></p>
      <p style="margin:0 0 10px;font-weight:700;color:#1b1b1b;font-size:27px">Note:</p>
      <div style="border-left:5px solid #f5b301;background:#fffbe8;padding:12px 22px">${noteText}</div>
    </div></div>`;
}

// A purple stage, like the thumbnail: the recorder's default green is close to a customer's brand colour.
export const stageCss = `
  body{background:radial-gradient(1200px 800px at 20% 20%,#5a2fb0 0%,#341672 55%,#1a0b3a 100%)}
  #card{background:radial-gradient(1200px 800px at 50% 40%,#5a2fb0 0%,#341672 60%,#1a0b3a 100%)}
  #part,#card .who{color:#c9b6ff} #sub,#card p{color:#e4dcff}`;

export async function prepare(context, { base }) {
  await restoreCookies(context, 'demo', new URL(base).host);
  keepCookies(context, 'demo');
  // The extension injects into the top frame only; the recorder shows IFS in a frame on its stage. In this browser
  // only, its content script is switched to all frames. Its sticky button goes next to the page title.
  const sw = context.serviceWorkers().find((w) => w.url().startsWith('chrome-extension://'))
    ?? await context.waitForEvent('serviceworker', { timeout: 15000 });
  await sw.evaluate(async () => {
    const id = 'sticky-notes';
    for (let i = 0; i < 50 && !(await chrome.scripting.getRegisteredContentScripts({ ids: [id] })).length; i++) {
      await new Promise((r) => setTimeout(r, 200));
    }
    await chrome.scripting.updateContentScripts([{ id, allFrames: true }]);
    await chrome.storage.local.set({ snFabPos: { x: 560, y: 66 } });
  });
  // The @ picker's person search answers with one made-up person, "Anna Berg", who is the signed-in user: no real
  // colleague is listed, and the mention mails nobody else.
  await context.route((u) => u.pathname.endsWith('/PersonHandling.svc/PersonInfoSet'), (r) => r.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({ value: [{ PersonId: 'ABERG', Name: 'Anna Berg', UserId: M.user }] }),
  }));
  await context.addInitScript(mask, M);
}

const host = (s) => s.f().locator('#ifs-sticky-notes-host');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** Drags a note by its header, the pointer following (stage pixels). */
async function drag(page, handle, dx, dy) {
  const b = await handle.boundingBox();
  const x = b.x + b.width * 0.3, y = b.y + b.height / 2;
  await page.evaluate(([a, c]) => window.cursorTo(a, c), [x, y]);
  await wait(800);
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 24; i++) {
    const [a, c] = [x + (dx * i) / 24, y + (dy * i) / 24];
    await page.mouse.move(a, c);
    await page.evaluate(([p, q]) => { const el = document.getElementById('cur'); el.style.transition = 'none'; window.cursorTo(p, q); }, [a, c]);
    await wait(30);
  }
  await page.mouse.up();
  await page.evaluate(() => { document.getElementById('cur').style.transition = ''; });
  await wait(600);
}
async function ready(s) {
  await host(s).locator('.fab').waitFor({ timeout: 60000 });
}

export const parts = [
  // 1. John: a note, a colour, a mention, Notify ---------------------------------------------------------------
  async (s, { page }) => {
    await page.evaluate(() => {
      window.__demo = { phase: 'john' };
      // Aurena in a frame assumes it runs inside MS Teams (and fails) unless the parent's "lobby-web-content" frame
      // is itself, as in the IFS Lobby: give the stage's desktop frame that name.
      Object.defineProperty(window, 'lobby-web-content', { get: () => document.getElementById('appDesk').contentWindow });
    });
    await s.card('Free · open source · Chrome extension', 'IFS Sticky Notes', 'Post-it notes on any IFS Cloud record.', 'intro');
    await s.mode('desk');
    await s.open(RECORD);
    await ready(s);
    await s.voDone(600);
    await s.card(JOHN, 'A customer call', 'Two of these inverters are promised to a customer.', 'johnCard');
    await s.voDone(300);
    await s.uncard();
    const h = host(s);
    await s.say(JOHN, 'On every record', 'The sticky-note button sits on the page.', 'fab');
    await s.point(h.locator('.fab'), 2600);
    await s.say(JOHN, 'A note on the part', 'Dragged where it covers nothing.', 'newNote');
    await s.tap(h.locator('.addbtn'), 1400);
    const note = h.locator('.note').last();
    await drag(page, note.locator('.head'), -110, 230);
    const ta = note.locator('textarea');
    await s.tap(ta, 200);
    await ta.pressSequentially(NOTE_1, { delay: 35 });
    await page.waitForTimeout(400);
    await s.say(JOHN, 'Any colour', 'Saved as he types, on this record.', 'colour');
    await s.tap(note.getByRole('button', { name: 'Green' }), 1200);
    await s.voDone(200);
    await s.say(JOHN, '@mention a colleague', 'Type @ and pick from the IFS users.', 'mention');
    await s.point(ta, 300);
    await ta.press('End');
    await ta.pressSequentially(`\n${NOTE_2}Ann`, { delay: 60 });
    const item = h.locator('.mention-item').first();
    await item.waitFor();
    await page.waitForTimeout(500);
    await s.tap(item, 1000);
    await s.say(JOHN, 'Nothing is sent yet', 'Notify sends the note as it reads now.', 'notify');
    const notify = note.locator('.notify');
    await s.point(notify, 2200);
    await s.voDone(200);
    if (!DRY) await s.tap(notify, 1400);
    await s.say(JOHN, 'Anna is told', 'By e-mail, and in IFS.', 'sent');
    await s.voDone(700);
    await page.evaluate(() => window.cursorTo(-60, -60));
    await s.card(ANNA, 'The e-mail', mailHtml(`${NOTE_1}<br>${NOTE_2.trim()}ANNA`), 'mail');
    // Anna's IFS loads behind the card, so her part starts without a wait.
    await page.evaluate(() => { window.__demo = { ...(window.__demo || {}), phase: 'anna' }; });
    await s.open(HOME);
    await s.f().getByRole('button', { name: /^Notifications/ }).waitFor({ timeout: 60000 });
    await s.voDone(1200);
  },
  // 2. Anna: the bell, the record, the answer -----------------------------------------------------------------
  async (s, { page }) => {
    await s.card(ANNA, 'Later that morning', 'Anna, in the warehouse, signs in to IFS.', 'annaCard');
    await s.voDone(300);
    const f = s.f();
    await s.say(ANNA, 'A mention for her', 'In her IFS notifications, linking to the part.', 'bell');
    await s.uncard();
    await s.tap(f.getByRole('button', { name: /^Notifications/ }), 2200);
    const link = f.getByText(/^You were mentioned on /).filter({ hasText: M.recordText }).first();
    await link.waitFor({ timeout: 30000 });
    await page.waitForTimeout(600);
    await s.point(link, 1800);
    await s.voDone(300);
    await s.say(ANNA, 'The note is on the part', 'Right where she needs it.', 'annaNote');
    await s.tap(link, 800);
    await ready(s);
    const note = host(s).locator('.note').last();
    await note.waitFor({ timeout: 30000 });
    await page.waitForTimeout(600);
    await s.tap(f.getByRole('button', { name: /^Notifications/ }), 900);   // the panel closes, the part is in view
    await s.point(note.locator('textarea'), 1200);
    await s.voDone(300);
    await s.say(ANNA, 'She answers on the note', 'It shows who changed it, and when.', 'reply');
    await page.evaluate(() => { window.__demo.annaEdited = true; });
    // The extension re-renders a note when Aurena settles the record's URL; typing into a re-rendered note would send
    // the keys to Aurena's shortcuts. Type only into a focused textarea, and check that the text arrived.
    const reply = '\n\nChecked: 2 in stock, now reserved. Anna';
    const ta = host(s).locator('.note').last().locator('textarea');
    await s.point(ta, 300);
    await ta.click();
    await ta.press('Control+End');
    for (const part of reply.match(/[\s\S]{1,8}/g)) {
      if (!(await ta.evaluate((el) => el.getRootNode().activeElement === el))) { await ta.click(); await ta.press('Control+End'); }
      await page.keyboard.type(part, { delay: 40 });
    }
    if (!(await ta.inputValue()).includes('now reserved. Anna')) throw new Error('the reply did not reach the note');
    await page.waitForTimeout(1500);
    await s.point(note.locator('.foot'), 2200);
    await s.voDone(600);
  },
  // 3. Your own IFS, the setup ----------------------------------------------------------------------------------
  async (s, { page }) => {
    await page.evaluate(() => window.cursorTo(-60, -60));
    await s.card('No server · no tracking', 'Stays in your own IFS',
      'Notes are stored in your IFS Cloud environment. Uninstall the extension, and they are still there.', 'ownIfs');
    await s.voDone(500);
    await s.card('Set up once', 'One package, one switch',
      'Your IFS administrator imports the configuration package.<br>Each user switches the extension on for your IFS site.', 'setup');
    await s.voDone(500);
  },
];

export async function end(s, { page }) {
  await page.evaluate(() => window.cursorTo(-60, -60));
  await s.card('Free · open source', 'IFS Sticky Notes', 'diginest.ro/ifs-sticky-notes', 'end');
  await s.voDone(2500);
}
