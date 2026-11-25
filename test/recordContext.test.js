'use strict';
/*
 * Unit-tests recordContext.js: which Aurena URLs count as a record page, and
 * what key the notes bind to.
 *
 * The binding-key assertions matter as much as the gating ones: changing the
 * recordKey scheme orphans every note already stored in IFS.
 *
 *   node test/recordContext.test.js
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(
  path.join(__dirname, '..', 'extension', 'src', 'content', 'recordContext.js'),
  'utf8'
);

const BASE = 'https://host/main/ifsapplications/web';
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64').replace(/=+$/, '');

function contextFor(url) {
  const u = new URL(url);
  const sandbox = {
    window: {},
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    decodeURIComponent,
    location: { href: u.href, pathname: u.pathname, search: u.search }
  };
  vm.createContext(sandbox);
  vm.runInContext(src, sandbox);
  return sandbox.window.SN.context;
}

let failed = 0;
const check = (label, cond, extra) => {
  console.log((cond ? 'PASS  ' : 'FAIL  ') + label + (extra ? '  [' + extra + ']' : ''));
  if (!cond) failed++;
};

const FROZEN_HASH = '29a6baad0a689d17';
const ORDER =b64("(OrderNo='T10028')");
const PART = b64("(Contract='1',PartNo='P-1',EngChgLevel='1')");

// --- gating ---------------------------------------------------------------

check('Form page with a record shows',
  contextFor(`${BASE}/page/CustomerOrder/Form;record=${ORDER};path=0.163`).isRecordPage());

check('Form page with no record selected still shows (unchanged behaviour)',
  contextFor(`${BASE}/page/CustomerOrder/Form`).isRecordPage());

// Shape taken from a real Lead URL: path= comes BEFORE record= here.
{
  const lead = contextFor(
    `${BASE}/page/BusinessLead/BusinessLeadDetailPage;path=0.279000411.615228976.1142250054.2103100803;record=KExlYWRJZD0nOScp`
  );
  check('record page NOT called Form shows (Lead)', lead.isRecordPage());
  check('Lead binds to its LeadId',
    lead.parse().recordKey === "BusinessLead/BusinessLeadDetailPage::(LeadId='9')", lead.parse().recordKey);
}

// Shape taken from a real Product Structure URL (values replaced): a $filter
// first, then record=, then a treeviewrec= that must NOT be mistaken for it,
// and an enumeration literal inside the key.
{
  const key = "(Contract='S1',PartNo='P-1',EngChgLevel='1',BomType=IfsApp.ProductStructureHandling.ShopOrdCode'Purchase')";
  const root = b64("(Contract='S1',PartNo='ROOT',EngChgLevel='1',BomType=IfsApp.ProductStructureHandling.ShopOrdCode'Purchase')");
  const ps = contextFor(
    `${BASE}/page/ProductStructure/ProdStructureHeadPage;$filter=Contract%20eq%20'S1'%20and%20PartNo%20eq%20'P-1'` +
    `;record=${b64(key)};treeviewrec=${root};treeview=Tree;treeclient=ProductStructure;treenodeid=QUJD%3D;path=0.31.33.eyJhIjoi%3D`
  );
  check('Product Structure head page shows', ps.isRecordPage());
  check('it binds to record=, not treeviewrec= or $filter',
    ps.parse().recordKey === 'ProductStructure/ProdStructureHeadPage::' + key, ps.parse().recordKey);
}

// Shape taken from a real URL after clicking a child node in that tree: the page
// name changes and record= becomes a NESTED key, parent/Array(child), while
// treeviewrec= stays on the root. So notes are per node, not per structure.
{
  const head = "(Contract='S1',PartNo='P-1',EngChgLevel='1',BomType=IfsApp.ProductStructureHandling.ShopOrdCode'Purchase')";
  const alt = head + "/ProductStructureAlternateArray(Contract='S1',PartNo='P-1',EngChgLevel='1'," +
    "BomType=IfsApp.ProductStructureHandling.ShopOrdCode'Purchase',AlternativeNo='%2A')";
  const tail = `;treeviewrec=${b64(head)};treeview=Tree;treeclient=ProductStructure;treenodeid=QUJD%3D;path=0.31.33.eyJhIjoi%3D%3D`;
  const headCtx = contextFor(`${BASE}/page/ProductStructure/ProdStructureHeadPage;record=${b64(head)}${tail}`);
  const altCtx = contextFor(
    `${BASE}/page/ProductStructure/ProdStructAlternatePage;$filter=AlternativeNo%20eq%20'*';record=${b64(alt)}${tail}`
  );
  check('child node page shows', altCtx.isRecordPage());
  check('child node binds to the nested key, kept verbatim',
    altCtx.parse().recordKey === 'ProductStructure/ProdStructAlternatePage::' + alt, altCtx.parse().recordKey);
  check('a child node has its own notes, separate from the head',
    altCtx.parse().recordKey !== headCtx.parse().recordKey);
}

check('tree page with a record shows',
  contextFor(`${BASE}/page/ProdStructure/Tree;record=${PART};path=0.1.2`).isRecordPage());

check('record= in the query string counts too',
  contextFor(`${BASE}/page/ConfigStructure/Tree?record=${PART}`).isRecordPage());

check('non-Form page without a record stays hidden',
  !contextFor(`${BASE}/page/BusinessLead/BusinessLeadDetailPage`).isRecordPage());

check('list page with a search filter stays hidden',
  !contextFor(`${BASE}/page/CustomerOrders/List;$filter=OrderNo%20eq%20'T10028'`).isRecordPage());

check('an empty record= does not count',
  !contextFor(`${BASE}/page/CustomerOrders/List;record=`).isRecordPage());

check('home / lobby stays hidden',
  !contextFor(`${BASE}/lobby/abc`).isRecordPage() && !contextFor(`${BASE}/`).isRecordPage());

// --- binding key ----------------------------------------------------------

{
  const c = contextFor(`${BASE}/page/CustomerOrder/Form;record=${ORDER};path=0.163`).parse();
  check('Form key is <client>/<page>::<decoded record> (must never change)',
    c.recordKey === "CustomerOrder/Form::(OrderNo='T10028')", c.recordKey);
  check('path= is not part of the key', !/path|0\.163/.test(c.recordKey), c.recordKey);
}

{
  const a = contextFor(`${BASE}/page/ProdStructure/Tree;record=${PART};path=0.1.2`).parse();
  const b = contextFor(`${BASE}/page/ProdStructure/Tree;record=${PART};path=0.7`).parse();
  check('non-Form key follows the same scheme',
    a.recordKey === "ProdStructure/Tree::(Contract='1',PartNo='P-1',EngChgLevel='1')", a.recordKey);
  check('moving around a tree does not change the key', a.recordKey === b.recordKey);
  check('non-Form record is flagged isRecord', a.isRecord === true);
}

// --- keys too long for the String(500) column -------------------------------

{
  const head = "(Contract='S1',PartNo='P-1',EngChgLevel='1',BomType=IfsApp.ProductStructureHandling.ShopOrdCode'Purchase')";
  const level = (name, extra) => `/${name}(Contract='S1',PartNo='P-1',EngChgLevel='1',` +
    `BomType=IfsApp.ProductStructureHandling.ShopOrdCode'Purchase',AlternativeNo='%2A'${extra})`;
  const deep = (line) => head + level('ProductStructureAlternateArray', '') +
    level('ProductStructureComponentArray', `,LineItemNo=${line}`) +
    level('ProductStructureComponentDetailArray', `,LineItemNo=${line},Seq=1`);
  const url = (rec) => `${BASE}/page/ProductStructure/ProdStructComponentPage;record=${b64(rec)}`;

  const full = 'ProductStructure/ProdStructComponentPage::' + deep(1);
  const one = contextFor(url(deep(1))).parse();
  const again = contextFor(url(deep(1))).parse();
  const two = contextFor(url(deep(2))).parse();

  check('test key really is over the limit', full.length > 500, String(full.length));
  check('over-long key is shortened to fit', one.recordKey.length === 300, String(one.recordKey.length));
  check('shortened key keeps a readable prefix',
    one.recordKey.startsWith("ProductStructure/ProdStructComponentPage::(Contract='S1'"));
  check('shortened key is stable', one.recordKey === again.recordKey);
  check('records differing only past the cut stay separate', one.recordKey !== two.recordKey);
  check('keyRef fits its column too', one.keyRef.length <= 500, String(one.keyRef.length));
  // Frozen: notes are stored under this exact string. If this fails, the hash,
  // the separator or the lengths changed and those notes are orphaned.
  check('shortened form is frozen', /~[0-9a-f]{16}$/.test(one.recordKey) &&
    one.recordKey.slice(-16) === FROZEN_HASH, one.recordKey.slice(-16));

  const edge = "(Id='" + 'x'.repeat(500 - "A/Form::(Id='')".length) + "')";
  const atLimit = contextFor(`${BASE}/page/A/Form;record=${b64(edge)}`).parse();
  check('a key of exactly 500 is stored verbatim',
    atLimit.recordKey === 'A/Form::' + edge && atLimit.recordKey.length === 500, String(atLimit.recordKey.length));
}

console.log(failed ?`\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
