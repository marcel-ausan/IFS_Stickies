/**
 * Runs in every IFS frame of the recording browser (context.addInitScript) and keeps the environment's own identity out
 * of the picture. Nothing changes in IFS: this only repaints the recorder's own copy of the page.
 *
 * - The theme (--fnd-branding-* colours and logo images) becomes a neutral purple, with no logo.
 * - The signed-in user plays two people: John Smith (JSMITH) and Anna Berg (ANNA), switched by window.top.__demo.phase.
 *   A note's "Created" line always reads JSMITH; "Updated" reads ANNA once Anna has edited (__demo.annaEdited).
 * - Values listed in mask.local.json "replace" (site ids and the like) are swapped wherever they show.
 * - The note's textarea shows @ANNA for the user's own id, painted before every frame (requestAnimationFrame).
 * - The notification panel shows only the newest mention of the demo record.
 *
 * M is mask.local.json: { user, name, initials, recordText, replace }.
 */
export function mask(M) {
  if (!location.pathname.startsWith('/main/ifsapplications/web')) return;
  const demo = () => { try { return window.top.__demo || {}; } catch { return {}; } };
  const PEOPLE = { john: ['John Smith', 'JS'], anna: ['Anna Berg', 'AB'] };
  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const U = esc(M.user);
  const reCreated = new RegExp(`Created(\\s+)${U}`, 'g');
  const reUpdated = new RegExp(`Updated(\\s+)${U}`, 'g');
  const reAt = new RegExp(`@${U}`, 'g');
  const reUser = new RegExp(U, 'g');
  const reSender = new RegExp(`${esc(M.name)}(\\s+on\\s)`, 'g');
  const reName = new RegExp(esc(M.name), 'g');

  function fix(t, el) {
    const d = demo();
    const me = PEOPLE[d.phase || 'john'];
    let s = t
      .replace(reCreated, 'Created$1JSMITH')
      .replace(reUpdated, (_, sp) => `Updated${sp}${d.annaEdited ? 'ANNA' : 'JSMITH'}`)
      .replace(reAt, '@ANNA')
      .replace(reUser, 'ANNA')
      .replace(reSender, 'John Smith$1')          // "… on 12/21/26": the sender of a notification
      .replace(reName, me[0]);
    for (const [k, v] of Object.entries(M.replace || {})) s = s.split(k).join(v);
    if (s.trim() === M.initials && el) s = el.closest('.user-dropdown') ? me[1] : 'JS';   // avatars
    return s;
  }

  function sweep(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const v = n.nodeValue;
      if (!v || !v.trim()) continue;
      const f = fix(v, n.parentElement);
      if (f !== v) n.nodeValue = f;
    }
  }

  // Notifications: the newest mention of the demo record only (older, unrelated ones are someone's real data).
  function notifications() {
    const xp = (q) => { const r = document.evaluate(q, document, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
      return Array.from({ length: r.snapshotLength }, (_, i) => r.snapshotItem(i)); };
    const titles = xp("//*[starts-with(normalize-space(text()),'You were mentioned on ')]");
    let kept = false;
    for (const t of titles) {
      if (!t.getClientRects().length && !t.closest('[data-demo-hidden]')) continue;   // panel closed
      let card = t.closest('[data-demo-card]');
      if (!card) {
        card = t;
        while (card.parentElement && card.parentElement !== document.body && card.offsetHeight < 70) card = card.parentElement;
        if (card.offsetHeight > 400) continue;   // not a card: never hide a whole panel
        card.dataset.demoCard = '1';
      }
      const ours = t.textContent.includes(M.recordText) && !kept;
      if (ours) kept = true;
      card.style.display = ours ? '' : 'none';
      if (!ours) card.dataset.demoHidden = '1'; else delete card.dataset.demoHidden;
    }
    for (const e of xp("//*[starts-with(normalize-space(text()),'Unread (')]")) {
      const want = `Unread (${kept ? 1 : 0})`;
      if (e.childElementCount === 0 && e.textContent.trim() !== want) e.textContent = want;
    }
  }

  const css = `:root{--fnd-branding-w-100-color:#3b2a85!important;--fnd-branding-w-700-color:#3b2a85!important;
    --fnd-branding-w-120-color:#5140a6!important;--fnd-branding-w-701-color:#eeecf8!important;
    --fnd-branding-w-502-color:#f5f6f8!important;--fnd-branding-w-600-color:#f5f6f8!important;--fnd-branding-w-503-color:#e4e6ea!important;
    --fnd-branding-w-510-color:#1f2430!important;--fnd-branding-w-410-color:#1f2430!important;
    --fnd-branding-w-200-image:none!important;--fnd-branding-w-210-image:none!important;--fnd-branding-w-300-image:none!important}`;
  const observed = new WeakSet();
  const watch = (root) => {
    if (observed.has(root)) return;
    observed.add(root);
    sweep(root);
    new MutationObserver((ms) => {
      for (const m of ms) {
        if (m.type === 'characterData') { const f = fix(m.target.nodeValue, m.target.parentElement); if (f !== m.target.nodeValue) m.target.nodeValue = f; }
        for (const n of m.addedNodes) {
          if (n.nodeType === 3) { const f = fix(n.nodeValue, n.parentElement); if (f !== n.nodeValue) n.nodeValue = f; } else if (n.nodeType === 1) sweep(n);
        }
      }
    }).observe(root, { subtree: true, childList: true, characterData: true });
  };
  const start = () => {
    const st = document.createElement('style');
    st.textContent = css;
    document.head.appendChild(st);
    watch(document);
  };
  if (document.head) start(); else document.addEventListener('DOMContentLoaded', start);

  // Every frame, before paint: the sticky-notes shadow root (open), form inputs and the note's textarea.
  const tick = () => {
    const host = document.getElementById('ifs-sticky-notes-host');
    if (host && host.shadowRoot) {
      watch(host.shadowRoot);
      for (const ta of host.shadowRoot.querySelectorAll('textarea')) {
        if (ta.value.includes(M.user)) {
          const atEnd = ta.selectionStart === ta.value.length;
          ta.value = ta.value.split(M.user).join('ANNA');
          if (atEnd) ta.selectionStart = ta.selectionEnd = ta.value.length;
        }
      }
    }
    for (const i of document.querySelectorAll('input')) {
      const f = fix(i.value);
      if (i.value && f !== i.value) i.value = f;
    }
    if (document.body) notifications();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
