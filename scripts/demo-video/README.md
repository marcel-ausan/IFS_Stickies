# Demo video

The IFS Sticky Notes demo video, recorded with the `app-demo-video` skill (`~/.claude/skills/app-demo-video`).
The output goes to `../../video/`.

Unlike the other demo videos, this one runs on a **real IFS Cloud test environment**: the extension is the real one,
loaded unpacked, and the note, the mention, the e-mail and the IFS notification really happen. Everything that would
name the environment is repainted in the recorder's own browser only (`mask.mjs`); nothing changes in IFS.

## Story (`story.mjs`)

1. **John Smith (sales)** opens an inventory part. He adds a note, drags it aside, picks a colour, types `@Ann`,
   picks Anna Berg and presses **Notify**.
2. **The e-mail** Anna receives, drawn in `mailHtml()` in the shipped event's layout with the demo's names (a real
   mailbox screenshot would show the environment's sender and the real recipient).
3. **Anna Berg (warehouse)** finds the mention under the bell, opens the part, finds John's note and answers on it.
4. Notes stay in your own IFS; one configuration package, then one switch per user.

`narration.json` holds one line per caption; `narration/` holds the audio (Eric, vidIQ), so a new recording costs
nothing.

## How the real environment is kept out of the picture

- **One IFS user plays both people.** `mask.mjs` shows the signed-in user as John Smith / JSMITH in part 1 and as
  Anna Berg / ANNA in part 3 (`window.top.__demo.phase`); a note's "Created" line always reads JSMITH.
- **The @ picker** gets an answer from the recorder, not from IFS: one person, "Anna Berg", whose user id is the
  signed-in user's. No real colleague is listed, and the mention mails nobody but that user. The token is shown as
  `@ANNA`, and Notify saves the note with that text, so the e-mail and the notification read `@ANNA` too.
- **Theme and logo**: the `--fnd-branding-*` colours become a neutral purple and the branding images are removed.
- **Values** in `mask.local.json` → `replace` (the site id) are swapped wherever they show, inputs included.
- **Notifications**: only the newest mention of the demo record is shown; older ones (other people's data) are hidden.
- **URL bar**: `--url-bar acme.ifs.cloud`.
- **The e-mail** is not a screenshot of the real one (that shows the mail server, the real name and the site): the
  story redraws it as a card with the same layout and the masked values.
- **Stage colour**: `story.mjs` exports `stageCss`, which makes the recorder's stage purple. Its default green is close
  to the customer's brand colour. (The recorder in the app-demo-video skill appends `stageCss` to its stage style.)

`mask.local.json` holds the record, the user id, the user's name and initials and the values to replace. It names the
environment's data, so it is **not committed** (`.gitignore`). Shape:

```json
{
  "record": "page/InventoryPart/Form;$filter=Contract eq '<site>' and PartNo eq '<part>'",
  "recordText": "<part>",
  "user": "<FND user id>",
  "name": "<user's full name>",
  "initials": "<avatar initials>",
  "replace": { "<site>": "WH-01" }
}
```

Check every frame before publishing (contact sheet, then zoom in): a new IFS page can show a value the mask does not
know yet.

## Why Edge, a profile and a frame name

- **Chrome 137+ ignores `--load-extension`.** Edge still loads an unpacked extension, also headless:
  `PW_CHANNEL=msedge`.
- **Sign-in**: you sign in yourself, once, in a headed window (`setup.mjs`); the recorder reuses the profile. IFS keeps
  the sign-in in session cookies, which a browser drops when it closes normally, so `profile.mjs` saves them every few
  seconds to `%USERPROFILE%\.ifs-sticky-notes-demo\demo.cookies.json` and puts them back. Profile and cookies live
  outside the repo. When the IFS session has expired, run `setup.mjs` again.
- **The extension in a frame**: it registers its content script for the top frame only, and the recorder shows IFS in a
  frame on its stage. `story.mjs` (`prepare`) switches the registration to all frames in the recording browser only.
- **Aurena in a frame** assumes it is inside MS Teams and stops, unless the parent's `lobby-web-content` frame is
  itself (the IFS Lobby case). The story gives the stage's desktop frame that name.

## Record again

1. Sign in, if the saved session has expired (a window opens; sign in, close it):

   ```
   IFS_URL=https://<ifs-host> node scripts/demo-video/setup.mjs
   ```

   On a fresh profile, also click the extension icon and press **Enable on this site**.
2. Remove the demo notes from earlier runs (only notes by the demo user on the demo record):

   ```
   IFS_URL=https://<ifs-host> node scripts/demo-video/cleanup.mjs
   ```

3. Record (about 4 minutes). It writes a note to IFS and sends one mention e-mail to the signed-in user:

   ```
   FFMPEG=<ffmpeg.exe> PW_CHANNEL=msedge node ~/.claude/skills/app-demo-video/scripts/recorder.mjs \
     --story scripts/demo-video/story.mjs --base https://<ifs-host> --out video/ifs-sticky-notes-demo.mp4 \
     --url-bar acme.ifs.cloud --profile ~/.ifs-sticky-notes-demo/demo --extension extension \
     --voice scripts/demo-video/narration
   ```

   `DEMO_DRY=1` leaves out the Notify press (no e-mail; part 3 then has no notification to open).
4. Captions: `node scripts/demo-video/vtt.mjs video/.frames/frames.json video/ifs-sticky-notes.en.vtt`
5. Run `cleanup.mjs` again.

After a change to `narration.json`, make the audio again (`voice.mjs`, see the skill).

## Thumbnail

`node scripts/demo-video/thumbnail/thumbnail.mjs video/thumb-ifs-sticky-notes.png` draws the 1280×720 YouTube
thumbnail in the installed Chrome. Everything on it is drawn in the script.

## Short (YouTube Shorts, LinkedIn)

`FFMPEG=<path to ffmpeg.exe> node scripts/demo-video/short/short.mjs video/ifs-sticky-notes-short.mp4` cuts the
59-second 1080×1920 short from the demo video, starting at 0:20. It takes scene times from
`video/.frames/frames.json` and `narration.json`, so record the demo first. The `SCENES` list in the script
says which lines go in, the crop zoomed into the IFS window, and which silent parts play faster. Headline,
captions and the link are drawn in Chrome. With `--linkedin` it renders `video/ifs-sticky-notes-linkedin.mp4` instead: 1080×1350 (4:5,
LinkedIn's feed shape), with wider crops that show whole parts of the IFS window, so no label is cut at the edge.
The Shorts and LinkedIn text is in `video/youtube.md`.
