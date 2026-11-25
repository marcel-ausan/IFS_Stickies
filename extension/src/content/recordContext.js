'use strict';

/*
 * Record context detection.
 *
 * Aurena is a SPA. A record page URL typically looks like:
 *   https://host/main/ifsapplications/web/page/<Client>/<Page>;record=<b64>;path=<internal>...
 *
 * PRIMARY: the `record=` assignment is base64 of the business key, e.g.
 *   record=KE9yZGVyTm89J1QxMDAyOCcp  ->  (OrderNo='T10028')
 * That is stable and meaningful, so we use it as the binding key. We deliberately
 * ignore `path=` (an internal, volatile navigation path) for binding.
 *
 * FALLBACK (older/edge pages with no record=): harvest every key=value from the inline
 * assignments and any "$filter ... eq '...'" expression, then build a canonical signature.
 *
 * recordKey is the binding key for notes. luName/keyRef are best-effort extras for display.
 *
 * NOTE: This URL scheme is the fragile part of the whole solution — if Aurena
 * changes its routing on upgrade, revisit this file first. See CLAUDE.md.
 */

window.SN = window.SN || {};

(function (SN) {
  function decode(s) {
    try {
      return decodeURIComponent(s);
    } catch (_) {
      return s;
    }
  }

  // The Aurena `record=` assignment is base64 of the business key, e.g.
  // "KE9yZGVyTm89J1QxMDAyOCcp" -> "(OrderNo='T10028')". This is the stable, meaningful key.
  function decodeRecordParam(raw) {
    try {
      let b64 = decode(raw).replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      return atob(b64);
    } catch (_) {
      return '';
    }
  }

  /*
   * Cf_Recordkey and Cf_Keyref are String(500). Most keys are nowhere near that,
   * but a tree page nests them — parent/Array(child)/Array(grandchild) — and each
   * level repeats the whole parent key, so a node two or three levels into a
   * Product Structure overflows the column and the note fails to save.
   *
   * A key that fits is stored VERBATIM, exactly as before, so no existing note
   * moves. Only a key that could never have been stored is replaced, by a
   * readable prefix plus a hash of the full key.
   *
   * Everything here is frozen once a note has been saved under it: KEY_MAX, the
   * prefix length, the '~' separator and the hash itself. Changing any of them
   * orphans the notes on those long-key records.
   *
   * The short form is cut well under 500 (KEY_SHORT) in case the column counts
   * bytes rather than characters and the key holds non-ASCII text.
   */
  const KEY_MAX = 500;
  const KEY_SHORT = 300;

  // Two FNV-1a 32-bit passes with different seeds -> 16 hex chars. Not
  // cryptographic; it only has to tell apart records under the same prefix.
  function hash16(s) {
    let a = 0x811c9dc5;
    let b = 0x01000193;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 0x01000193);
      b = Math.imul(b ^ c, 0x85ebca6b);
    }
    const hex = (n) => (n >>> 0).toString(16).padStart(8, '0');
    return hex(a) + hex(b);
  }

  function fitKey(key) {
    if (key.length <= KEY_MAX) return key;
    const tail = '~' + hash16(key);
    return key.slice(0, KEY_SHORT - tail.length) + tail;
  }

  // Display-only, so a plain cut is enough.
  function clip(s) {
    return s.length <= KEY_MAX ? s : s.slice(0, KEY_MAX - 3) + '...';
  }

  function parse() {
    const result = parseRaw();
    result.recordKey = fitKey(result.recordKey);
    result.keyRef = clip(result.keyRef);
    return result;
  }

  function parseRaw() {
    const result ={ luName: '', keyRef: '', recordKey: '', label: '', isRecord: false };

    // Page segment + inline assignments: /page/<client>/<page>;<assignments>
    const pageMatch = location.pathname.match(/\/page\/([^/]+)\/([^/;?#]+)(;[^?#]*)?/);
    const client = pageMatch ? decode(pageMatch[1]) : '';
    const pageName = pageMatch ? decode(pageMatch[2]) : '';
    const assignmentsStr = pageMatch && pageMatch[3] ? pageMatch[3].slice(1) : '';
    const pagePath = [client, pageName].filter(Boolean).join('/');
    const luHint = client || pageName;
    result.luName = luHint;

    // Preferred: the `record=` business key (stable across sessions, unlike the internal path=).
    const recMatch = location.href.match(/[;&?]record=([^;?#&]*)/);
    if (recMatch) {
      const decoded = decodeRecordParam(recMatch[1]);
      if (decoded) {
        result.keyRef = decoded; // e.g. (OrderNo='T10028')
        result.recordKey = pagePath + '::' + decoded;
        result.label = luHint ? luHint + '  ' + decoded : decoded;
        result.isRecord = true;
        return result;
      }
    }

    // Fallback: harvest key=value from inline assignments and any $filter (skip internal/unstable keys).
    const search = location.search ? location.search.slice(1) : '';
    const haystack = assignmentsStr + '&' + search;
    const pairs = [];

    assignmentsStr.split(/[;,]/).forEach((seg) => {
      const m = seg.match(/^([^=]+)=(.*)$/);
      if (m && !m[1].startsWith('$') && m[1] !== 'record' && m[1] !== 'path') {
        pairs.push([decode(m[1]), decode(m[2])]);
      }
    });

    const filterMatch = haystack.match(/\$filter=([^&;]+)/);
    if (filterMatch) {
      const filter = decode(filterMatch[1]);
      const re = /([A-Za-z0-9_]+)\s+eq\s+'([^']*)'/g;
      let fm;
      while ((fm = re.exec(filter))) pairs.push([fm[1], fm[2]]);
    }

    const seen = Object.create(null);
    const canonical = [];
    pairs.forEach(([k, v]) => {
      if (!(k in seen)) {
        seen[k] = v;
        canonical.push(k + '=' + v);
      }
    });
    canonical.sort();

    if (canonical.length) {
      result.keyRef = canonical.join('^') + '^';
      result.recordKey = luHint + '::' + canonical.join('^');
      result.label = luHint + ' [' + canonical.join(', ') + ']';
      result.isRecord = true;
    } else if (luHint) {
      result.recordKey = luHint + '::' + decode(location.pathname);
      result.label = luHint + ' (no record key)';
      result.isRecord = false;
    } else {
      result.recordKey = decode(location.pathname);
      result.label = 'No record detected';
      result.isRecord = false;
    }

    return result;
  }

  /*
   * Should the button and notes appear on this page at all?
   *
   * This used to be "the page is called Form", which is the name Aurena gives
   * most record pages (CustomerOrder/Form, PurchaseOrder/Form) but by no means
   * all of them: Lead, Product Structure and Configuration Structure are record
   * pages under other names (custom page names, tree pages), and the notes
   * simply never appeared there.
   *
   * What actually marks a record page is the `record=` assignment, so that is
   * the test now, whatever the page is called. `/Form` stays as a second way in
   * because a Form page showed the button before a record was selected, and
   * taking that away would be a regression for the pages that already worked.
   *
   * Deliberately NOT accepted: a bare `$filter`. List pages carry one for every
   * search, and a filter is a query, not a record.
   */
  function isRecordPage() {
    const m = location.pathname.match(/\/page\/[^/]+\/([^/;?#]+)/);
    if (!m) return false;
    if (decode(m[1]) === 'Form') return true;
    const rec = location.href.match(/[;&?]record=([^;?#&]*)/);
    return !!(rec && decodeRecordParam(rec[1]));
  }

  SN.context = { parse, isRecordPage };
})(window.SN);
