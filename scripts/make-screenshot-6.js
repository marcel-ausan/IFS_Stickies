/*
 * Builds store-assets/screenshot-6.png - the mention arriving in the IFS
 * notification stream (the bell) - at 1280x800.
 *
 *   node scripts/make-screenshot-6.js --serve
 *   chrome --headless=new --no-sandbox --hide-scrollbars --force-device-scale-factor=1 \
 *     --window-size=1280,800 --virtual-time-budget=4000 \
 *     --screenshot=store-assets\screenshot-6.png http://localhost:8794/
 *
 * The capture is a 3378x705 strip - wide enough that scaled to 1280 nothing is
 * readable - so this shows the right-hand 1788px: the note, the bell, and the
 * open Notifications panel. The record's supplier and site sit left of that
 * crop, which is why they are not masked here.
 *
 * Same patch-don't-blur treatment as shots 4 and 5 for the user id, in three
 * places: the note text, the note footer, and the notification body.
 */
const fs = require('fs');
const path = require('path');

const TILE_W = 1280, SHOT_H = 670, BAND_H = 123, STRIPE = 7;
const SRC_W = 3378, SRC_H = 705;
const CROP_X = 1590, CROP_Y = 3, CROP_W = SRC_W - 1590, CROP_H = SRC_H - 3;
const CARD_W = 1216;
const K = CARD_W / CROP_W;
const CARD_H = Math.round(CROP_H * K);

const S = 1.498;                     // note is 440 CSS px, 659 in the capture
const USER = 'JSMITH';

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
html, body { margin:0; padding:0; }
#tile, #tile * { box-sizing: border-box; }
#tile { width:${TILE_W}px; height:800px; position:relative; overflow:hidden;
        font-family:'Segoe UI',Arial,sans-serif; background:#fff; }
#stage { position:absolute; left:0; top:0; right:0; height:${SHOT_H}px;
   background: radial-gradient(1000px 600px at 70% 30%, #fffdf4 0%, #fbf6e6 48%, #f2ebd6 100%); }
#card { position:absolute; left:${(TILE_W - CARD_W) / 2}px; top:${Math.round((SHOT_H - CARD_H) / 2)}px;
   width:${CARD_W}px; height:${CARD_H}px; overflow:hidden; border-radius:10px;
   box-shadow:0 24px 56px rgba(40,32,0,.26), 0 3px 10px rgba(40,32,0,.12); }
#inner { position:absolute; left:0; top:0; width:${SRC_W}px; height:${SRC_H}px;
   transform: scale(${K}) translate(-${CROP_X}px, -${CROP_Y}px); transform-origin:0 0; }
#inner img { display:block; width:${SRC_W}px; }
.patch { position:absolute; }
/* note text line */
#pNote { left:1748px; top:142px; width:520px; height:30px; }
#pNote span { position:absolute; left:5px; top:2px; font-size:${(13 * S).toFixed(1)}px;
   line-height:${(13 * 1.35 * S).toFixed(1)}px; color:#222; white-space:pre; }
/* note footer, right-aligned, clear of the Delete button */
#pFoot { left:1930px; top:577px; width:322px; height:44px; }
#pFoot span { position:absolute; right:8px; font-size:${(10 * S).toFixed(1)}px;
   line-height:${(10 * 1.33 * S).toFixed(1)}px; color:#222; opacity:.55; white-space:nowrap; }
#pFoot .l2 { top:${(10 * 1.33 * S).toFixed(1)}px; }
/* notification body line */
#pBell { left:2800px; top:307px; width:440px; height:32px; }
#pBell span { position:absolute; left:9px; top:3px; font-size:20px; line-height:26px;
   color:#2b2b2b; font-family:'Open Sans','Segoe UI',Arial,sans-serif; white-space:nowrap; }
#stripe { position:absolute; left:0; right:0; bottom:${BAND_H}px; height:${STRIPE}px; display:flex; }
#stripe i { flex:1; display:block; }
#band { position:absolute; left:0; right:0; bottom:0; height:${BAND_H}px; background:#16181d; padding:26px 56px; }
#band h4 { font-family:Georgia,serif; font-weight:400; font-size:32px; color:#fff; margin:0 0 12px; }
#band p { font-size:19px; color:#a9abb2; margin:0; }
</style></head><body>
<div id="tile">
  <div id="stage"></div>
  <div id="card"><div id="inner">
    <img id="src" src="source-capture-6.png">
    <div class="patch" id="pNote"><span>@${USER}  check this out</span></div>
    <div class="patch" id="pFoot">
      <span class="l1">Created ${USER} &middot; 2026-09-14 21:07</span>
      <span class="l2">Updated ${USER} &middot; 2026-09-14 21:07</span>
    </div>
    <div class="patch" id="pBell"><span>@${USER} check this out</span></div>
  </div></div>
  <div id="stripe"></div>
  <div id="band">
    <h4>Prefer the bell to the inbox? It arrives there too.</h4>
    <p>Every tag also lands in the IFS notification stream, linking straight to the record. No e-mail required.</p>
  </div>
</div>
<script>
document.getElementById('stripe').innerHTML =
  ['#fff7a8','#ffd8a8','#ffd1dc','#e6d5ff','#bfe3ff','#c3f2ef','#c8f7c5','#e4e6ea']
    .map(function (c) { return '<i style="background:' + c + '"></i>'; }).join('');
var img = document.getElementById('src');
function paint() {
  var c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  var g = c.getContext('2d'); g.drawImage(img, 0, 0);
  function at(x, y) { var d = g.getImageData(x, y, 1, 1).data; return 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')'; }
  var note = at(2100, 400), bell = at(3150, 322);
  document.getElementById('pNote').style.background = note;
  document.getElementById('pFoot').style.background = note;
  document.getElementById('pBell').style.background = bell;
  document.title = 'note ' + note + ' / bell ' + bell;
}
if (img.complete) paint(); else img.onload = paint;
</script></body></html>`;

const dir = path.join(__dirname, '..', 'store-assets');
fs.writeFileSync(path.join(dir, '_tile6.html'), html);
console.log('wrote store-assets/_tile6.html  card', CARD_W + 'x' + CARD_H, 'k=' + K.toFixed(3));

if (process.argv.indexOf('--serve') !== -1) {
  const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png' };
  require('http').createServer((q, r) => {
    const name = q.url === '/' ? '_tile6.html' : decodeURIComponent(q.url.slice(1));
    const f = path.join(dir, name);
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end('no'); }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    r.end(fs.readFileSync(f));
  }).listen(8794, () => console.log('serving on :8794'));
}
