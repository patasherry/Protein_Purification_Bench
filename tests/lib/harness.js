// Shared harness for the synthetic stress suite.
// Point it at any build with APP=/path/to/app.html. Every suite uses only the page's UI and DOM, never its internals,
// so the same tests run unchanged against a rewritten app as long as the element ids below still exist.
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const http = require('http');
const ROOT = path.resolve(__dirname, '..'), DATA = path.join(ROOT, 'data'), RES = path.join(ROOT, 'results');
/* default: the app in the repository root */
const APP = require('./app');
/* Inputs that were first real lab files. The real files are private (unpublished data) and never go in the repository.
   With PPB_PRIVATE_DATA (or legacy HFB_PRIVATE_DATA) set to the folder that holds them, the suites use the real file; otherwise a synthetic stand-in
   from data/standins (gen_standins.py), in the same format, with the same fraction labels. */
const PRIV_ENV = process.env.PPB_PRIVATE_DATA || process.env.HFB_PRIVATE_DATA;
const PRIV = PRIV_ENV ? path.resolve(PRIV_ENV) : null;
const SOURCES = {
  his: ['imac_step.csv', 'standins/imac_histrap_1ml_step.csv'],
  ortho: ['imac_ortho.csv', 'standins/imac_histrap_1ml_ortho.csv'],
  q: ['iex_q.csv', 'standins/iex_q_6ml.csv'],
  s200: ['sec_s200.csv', 'chrom/sec_S200_Increase_minutes_u7.csv'],
  secZip: ['sec_run.zip', 'chrom/sec_Sup6_basic_unicorn7.zip'],
  nd: ['ndc/conc.csv', 'nd/nd_one_protein_a280.csv'],
  ndSpec: ['ndc/conc_spec.csv', 'nd/nd_one_with_spectra.csv'],
  gb: ['plasmid.gb', 'standins/pET28-SUMO-standin.gb'],
  gel: ['gel.jpg', 'standins/gel_photo.jpg']};
/* The names above are the ones looked for in the private folder. A names.json there, {"his": "path/in/that/folder.csv", ...}, points a key at a
   file with another name, so the real file names stay out of the repository too. */
if (PRIV && fs.existsSync(path.join(PRIV, 'names.json'))) { const nm = JSON.parse(fs.readFileSync(path.join(PRIV, 'names.json'), 'utf8')); for (const k of Object.keys(SOURCES)) if (nm[k]) SOURCES[k][0] = nm[k]; }
const real = k => !!(PRIV && fs.existsSync(path.join(PRIV, SOURCES[k][0])));
const src = k => real(k) ? path.join(PRIV, SOURCES[k][0]) : path.join(DATA, SOURCES[k][1]);
fs.mkdirSync(RES, {recursive: true});
const blobs = new Map(), docs = new Map();
const server = http.createServer((req, res) => { const u = decodeURIComponent(req.url.split('?')[0]);
  if (u.startsWith('/_blob/')) { const b = blobs.get(u.slice(7)); if (!b) { res.writeHead(404); return res.end(); } res.writeHead(200, {'content-type': b.type}); return res.end(b.buf); }
  if (u === '/' || u === '/index.html') { res.writeHead(200, {'content-type': 'text/html'}); return res.end(fs.readFileSync(APP)); }
  res.writeHead(404); res.end(); });
const MOCK = `(() => { let n = 0; const docs = {};
  const snap = (id, d) => ({id, exists: !!d, data: () => d ? JSON.parse(JSON.stringify(d)) : undefined, metadata: {fromCache: false, hasPendingWrites: false}});
  const docRef = p => ({id: p.split('/').pop(), path: p, get: async () => { const d = await window.__getDoc(p); return snap(p.split('/').pop(), d); }, set: async d => { const js = JSON.stringify(d); if (js.length > 262144) throw {code: 'invalid_argument', message: 'too big'}; await window.__setDoc(p, js); }, update: async d => {}, delete: async () => window.__delDoc(p)});
  const col = p => ({path: p, doc: id => docRef(p + '/' + id), orderBy(f, dir) { this._o = [f, dir]; return this; }, limit() { return this; }, where() { return this; },
    get: async function() { const all = JSON.parse(await window.__listDocs(p)); const o = this._o; if (o) all.sort((a, b) => (o[1] === 'desc' ? -1 : 1)*((a.d[o[0]] || 0) - (b.d[o[0]] || 0))); const ds = all.map(x => snap(x.id, x.d)); return {docs: ds, size: ds.length, empty: !ds.length, docChanges: () => [], metadata: {}}; }});
  const db = {doc: docRef, collection: col};
  const assets = {upload: async (blob, o) => { const id = 'a' + (Date.now().toString(16) + (n++).toString(16)).padStart(31, '0').slice(-31); const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode.apply(null, buf.subarray(i, i + 32768));
      await window.__putBlob(id, btoa(s), (o && o.type) || blob.type); return {id, url: '/_blob/' + id, sizeBytes: buf.length, contentType: (o && o.type) || blob.type}; }, delete: async id => window.__delBlob(id), list: async () => ({assets: [], usage: {}})};
  const user = {id: async () => 'u_test', me: async () => ({id: 'u_test'}), isOwner: async () => true, canEdit: async () => true, can: async () => true};
  window.claude = {use: async name => name === 'db' ? db : name === 'assets' ? assets : name === 'user' ? user : null}; })();`;
let serverPort = 0; const ready = new Promise(r => server.listen(0, () => { serverPort = server.address().port; r(); }));
const liveBrowsers = new Set(); let sharedBrowser = null, sharedBrowserP = null, exiting = false;
async function launchBrowser(){ const b = await chromium.launch(); liveBrowsers.add(b); b.on('disconnected', () => liveBrowsers.delete(b)); return b; }
async function getSharedBrowser(){
  if (sharedBrowser && sharedBrowser.isConnected()) return sharedBrowser;
  if (!sharedBrowserP) sharedBrowserP = launchBrowser().then(b => { sharedBrowser = b; sharedBrowserP = null; return b; }, e => { sharedBrowserP = null; throw e; });
  return sharedBrowserP;
}
function closeAllBrowsers(){ sharedBrowser = null; sharedBrowserP = null; return Promise.all([...liveBrowsers].map(b => b.close().catch(() => {}))); }
function onFatal(e){ if (exiting) return; exiting = true; console.error(e && e.stack ? e.stack : e);
  try { server.close(); } catch (_) {}
  const t = setTimeout(() => process.exit(1), 2000); if (t.unref) t.unref();
  closeAllBrowsers().finally(() => process.exit(1)); }
process.on('uncaughtException', onFatal); process.on('unhandledRejection', onFatal);
/* open the app. opts: {cloud: bool, width, height, isMobile, hasTouch, freshBrowser: bool} (hasTouch makes (pointer: coarse) match) */
async function open(opts = {}){ await ready; const cloud = !!opts.cloud, own = !!opts.freshBrowser;
  const b = own ? await launchBrowser() : await getSharedBrowser();
  const ctx = await b.newContext({viewport: {width: opts.width || 1500, height: opts.height || 1000}, deviceScaleFactor: 1, acceptDownloads: true, ...(opts.hasTouch ? {hasTouch: true} : {}), ...(opts.isMobile ? {isMobile: true} : {})});
  await ctx.route('https://fonts.googleapis.com/**', r => r.fulfill({contentType: 'text/css', body: ''}));
  const docCalls = []; let holdSetDoc = null;
  const deferSetDoc = () => {
    let release, startedRes, path = null;
    const promise = new Promise(r => { release = r; });
    const started = new Promise(r => { startedRes = r; });
    const gate = {promise, started: p => { if (path == null) { path = p; startedRes(p); } }};
    holdSetDoc = gate;
    return {started, release: () => { if (holdSetDoc === gate) holdSetDoc = null; release(); }, get path() { return path; }};
  };
  if (cloud) { await ctx.exposeFunction('__putBlob', (id, b64, type) => { blobs.set(id, {buf: Buffer.from(b64, 'base64'), type}); }); await ctx.exposeFunction('__delBlob', id => { blobs.delete(id); });
    await ctx.exposeFunction('__setDoc', async (p, js) => { docCalls.push(p); if (holdSetDoc) { const gate = holdSetDoc; gate.started(p); await gate.promise; } docs.set(p, JSON.parse(js)); }); await ctx.exposeFunction('__getDoc', p => docs.get(p) || null); await ctx.exposeFunction('__delDoc', p => { docs.delete(p); });
    await ctx.exposeFunction('__listDocs', p => JSON.stringify([...docs].filter(([k]) => k.startsWith(p + '/') && k.split('/').length === p.split('/').length + 1).map(([k, d]) => ({id: k.split('/').pop(), d})))); await ctx.addInitScript(MOCK); }
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/font|ERR_|404|favicon/.test(m.text())) errs.push('console: ' + m.text()); });
  await p.goto(cloud ? `http://localhost:${serverPort}/` : 'file://' + APP);
  await until(p, () => { const w = document.getElementById('homeWhere'), l = document.getElementById('projList');
    return !!(w && w.textContent.trim() && l && l.children.length > 0 && !/Loading projects/.test(l.textContent)); }, null, 900);
  const storage = cloud ? {deferSetDoc, get docCalls() { return docCalls.length; }} : null;
  return {b, ctx, p, errs, storage, close: async () => { if (holdSetDoc) { const g = holdSetDoc; holdSetDoc = null; } try { if (own) await b.close(); else await ctx.close(); } catch (_) {} }};
}
/* ---------- UI helpers. Selectors live here only, so a renamed id is fixed in one place ---------- */
/* #1833: wait for something the page shows instead of a fixed sleep. The cap is the sleep it replaces, so a helper never waits
   longer than it used to, only shorter when the app is quick. Resolves true when the state appeared, false when the cap ran out. */
const until = (p, fn, arg, ms) => p.waitForFunction(fn, arg, {timeout: ms, polling: 50}).then(() => true, () => false);
/* what the page shows after a file load: a new toast, or a new card or step */
const loadMark = p => p.evaluate(() => [...document.querySelectorAll('.toast, #toast')].map(x => x.textContent).join('|') + '#' + document.querySelectorAll('#tl .tl-i, #list .trace').length);
const loaded = async (p, before) => { await until(p, b => ([...document.querySelectorAll('.toast, #toast')].map(x => x.textContent).join('|') + '#' + document.querySelectorAll('#tl .tl-i, #list .trace').length) !== b, before, 1900); await p.waitForTimeout(300); };
const H = p => ({
  wait: ms => p.waitForTimeout(ms),
  /* the new-project form has a Cloning switch (#1433), off by default, so every suite written before it keeps
     starting the project it always started; pass 'cloning' to switch it on. Older copies asked with two radio buttons
     (#1402), and compare.js runs these suites on main too, so both forms are handled. */
  newProject: async (name, type) => { await p.fill('#npName', name);
    const sw = await p.$('#npCloning');
    /* the Cloning switch sits in the Choose steps menu; older copies show it on the form, so open the menu only when it hides the switch */
    if (sw && (await sw.getAttribute('aria-checked') === 'true') !== (type === 'cloning')) { if (!(await sw.isVisible())) { const sm = await p.$('#npSteps > summary'); if (sm) await sm.click(); } await sw.click(); }
    else { const r = await p.$(type === 'cloning' ? '#npTypeC' : '#npTypeE'); if (r) await r.check(); }
    await p.click('#newProj button[type=submit]'); await until(p, () => document.body.classList.contains('proj') && !!document.querySelector('#tl .tl-i'), null, 550); await p.waitForTimeout(150); },
  /* the Cloning group folds its stages (#1436): a stage not in view is reached through "Show all stages", as a person would */
  allSteps: async () => { const b = await p.$('#tl [data-clall="1"]'); if (b) { await b.click(); await p.waitForTimeout(250); } },
  step: async k => { if (!(await p.$(`#tl [data-step="${k}"]`))) { const b = await p.$('#tl [data-clall="1"]'); if (b) { await b.click(); await p.waitForTimeout(250); } }
    await p.click(`#tl [data-step="${k}"]`); await until(p, k => !!document.querySelector(`#tl li.cur [data-step="${k}"]`), k, 350); await p.waitForTimeout(100); },
  timeline: () => p.$$eval('#tl .tl-i', els => els.map(e => ({k: e.dataset.step, t: (e.querySelector('.tt') || {}).textContent, s: (e.querySelector('.ts') || {}).textContent, warn: !!e.closest('li.warn'), done: !!e.closest('li.done')}))),
  addRun: async files => { await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=run]'); const m = await loadMark(p); await p.setInputFiles('#file', [].concat(files)); await loaded(p, m); },
  /* files go in through the picker; a very long or non-ASCII name goes in as a drag and drop, which the picker in the test browser cannot pass */
  dropFiles: async files => { const L = [].concat(files), m = await loadMark(p); if (L.some(f => path.basename(f).length > 120)) { for (const f of L) { const b64 = fs.readFileSync(f).toString('base64');
      await p.evaluate(([n, b]) => { const u = Uint8Array.from(atob(b), c => c.charCodeAt(0)), dt = new DataTransfer(); dt.items.add(new File([u], n)); document.dispatchEvent(new DragEvent('drop', {dataTransfer: dt, bubbles: true})); }, [path.basename(f), b64]); } }
    else await p.setInputFiles('#file', L); await loaded(p, m); },
  pool: async t => { await p.locator('.trace.run.sel [data-k=shade]').fill(t); await p.waitForTimeout(400); },
  suggest: async () => { await p.click('.trace.run.sel [data-act=suggest]'); await p.waitForTimeout(500); return p.locator('.trace.run.sel [data-k=shade]').inputValue(); },
  addConc: async (ndFile, vol) => { await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=conc]'); await p.waitForTimeout(400);
    if (ndFile && await p.isVisible('#btwNdAdd')) { await p.setInputFiles('#btwNdFile', ndFile); await p.waitForTimeout(700); }
    if (vol != null) { const sel = (await p.isVisible('#btw-vOut')) ? '#btw-vOut' : '#man-vol';
      if (await p.isVisible(sel)) { await p.fill(sel, String(vol)); await p.dispatchEvent(sel, 'change'); await p.waitForTimeout(600); } } },
  gb: async f => { await p.click('#tl [data-step=construct]'); await p.waitForTimeout(300); await p.setInputFiles('#gbFile', f); await p.waitForTimeout(1200); },
  toasts: () => p.$$eval('.toast, #toast', e => e.map(x => x.textContent)),
  peakTable: () => p.$$eval('#intTable tr', rs => rs.filter(r => r.offsetParent !== null).map(r => [...r.cells].filter(c => getComputedStyle(c).display !== 'none').map(c => (c.querySelector('input') ? c.querySelector('input').value : c.textContent).trim()))),
  sumTable: () => p.$$eval('#sumTable tr', rs => rs.map(r => [...r.cells].map(c => c.textContent.trim()))),
  methods: () => p.$eval('#methodsText', e => e.value),
  status: () => p.$eval('#spec', e => e.parentElement.innerText),
  svgTexts: () => p.$$eval('#paper svg text', ts => ts.map(t => { const b = t.getBoundingClientRect(); return {t: t.textContent, x: b.x, y: b.y, w: b.width, h: b.height}; })),
  /* pairs of figure texts whose boxes overlap by more than 25% of the smaller one */
  overlaps: () => p.$$eval('#paper svg text', ts => { const B = ts.map(t => ({t: t.textContent, r: t.getBoundingClientRect()})).filter(x => x.r.width > 0 && x.t.trim()); const out = [];
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) { const a = B[i].r, b = B[j].r, w = Math.min(a.right, b.right) - Math.max(a.left, b.left), h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 0 && h > 0 && w*h > 0.25*Math.min(a.width*a.height, b.width*b.height)) out.push(`${B[i].t} × ${B[j].t}`); } return out; }),
  /* the SAVED figure, not the on-screen one: no screen-only furniture, and the geometry is final.
     Use this for any check about where figure text lands, because the preview carries handles the export does not. */
  exportSvg: async () => { const d = p.waitForEvent('download', {timeout: 20000}); await p.click('#saveSvg');
    const f = path.join(RES, 'export-' + Date.now() + '.svg'); await (await d).saveAs(f); return fs.readFileSync(f, 'utf8'); },
  /* measure a saved SVG by rendering it in the test browser, so no XML parser and no new dependency is needed.
     Boxes are CSS pixels of the rendered SVG, which is all a containment check needs. `sel` names one extra rect to return. */
  svgBoxes: async (svg, sel, tol) => { const pg = await p.context().newPage();
    try { await pg.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0;padding:0">' + svg + '</body>');
      await pg.waitForSelector('svg', {timeout: 5000});
      return await pg.evaluate(([s, tol]) => { const root = document.querySelector('svg');
        const b = e => { const r = e.getBoundingClientRect(); return {t: e.textContent || '', x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom}; };
        const fits = (r, o, tol) => r.x >= o.x - tol && r.y >= o.y - tol && r.right <= o.right + tol && r.bottom <= o.bottom + tol;
        const rb = b(root), texts = [...root.querySelectorAll('text')].filter(t => t.textContent.trim()).map(b);
        const one = s ? root.querySelector(s) : null, ob = one ? b(one) : null;
        return {root: rb, texts, box: ob,
          /* text drawn outside the figure, so it is clipped away in the saved file.
             The default 2px slack is deliberate: rotated axis titles overhang their own edge by well under a
             pixel from text metrics alone (the main Y title measures x = -0.9), which is invisible and not a
             defect, while a real escape is several pixels (the zoom inset's title measures y = -4.1). */
          clipped: texts.filter(t => !fits(t, rb, tol)).map(t => t.t)}; }, [sel || null, tol == null ? 2 : tol]);
    } finally { await pg.close(); } },
  hScroll: () => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
  shot: async file => { await p.screenshot({path: file, fullPage: true}); },
  paperShot: async file => { const bx = await p.$eval('#paper svg', e => { const r = e.getBoundingClientRect(); return {x: r.x, y: r.y, width: Math.max(1, r.width), height: Math.max(1, r.height)}; }); await p.screenshot({path: file, clip: bx}); },
});
/* ---------- results ---------- */
function suite(name){ const res = {suite: name, app: APP, started: new Date().toISOString(), checks: []};
  /* a repeated id gets " #2", " #3"... (#1832): compare.js keys results by id, so a repeat used to overwrite an earlier
     failure with a later pass and hide it from the regression comparison */
  const seen = new Map();
  const check = (id, ok, detail) => { const n = (seen.get(id) || 0) + 1; seen.set(id, n); if (n > 1) id = `${id} #${n}`; res.checks.push({id, ok: !!ok, detail: detail == null ? '' : String(detail).slice(0, 600)}); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}/${id}${detail != null && !ok ? ' :: ' + String(detail).slice(0, 300) : ''}`); return !!ok; };
  const near = (a, b, tol) => Math.abs(+a - +b) <= tol;
  const done = () => { res.finished = new Date().toISOString(); fs.writeFileSync(path.join(RES, name + '.json'), JSON.stringify(res, null, 1));
    try { server.close(); } catch (_) {}
    closeAllBrowsers(); return res; };
  /* wrap a test so a thrown error is a failed check, not a crashed suite */
  const t = async (id, fn) => { try { await fn(); } catch (e) { check(id + ':threw', false, e.message.split('\n')[0]); } };
  return {check, near, done, t, res};
}
/* does box a sit inside box b, allowing tol px of slack: the containment test figure-layout checks need */
const fits = (a, b, tol) => a.x >= b.x - (tol||0) && a.y >= b.y - (tol||0) && a.right <= b.right + (tol||0) && a.bottom <= b.bottom + (tol||0);
/* the 200k-point UNICORN-style CSV (UV, %B and fractions) for the performance and robustness suites, written to results/ on
   first use (#1843). At 6.4 MB it was the largest file in the repository, and every regeneration added a copy to history.
   Same content as the block that used to be in data/qa/gen_qa.py. */
function bigCsv(){
  const f = path.join(RES, 'akta_200k_HisTrap_5mL.csv'); if (fs.existsSync(f) && fs.statSync(f).size > 6e6) return f;
  const N = 200000, dx = 100 / N, out = ['Chrom.1,,Chrom.1,,Chrom.1,', 'UV,,Gradient Concentration,,Fraction,', 'ml,mAU,ml,%B,ml,Fraction'];
  for (let i = 0; i < N; i++) { const x = i * dx, uv = 2 + 800 * Math.exp(-0.5 * ((x - 50) / 3) ** 2), g = x < 20 ? 0 : Math.min(100, 100 * (x - 20) / 60);
    const fr = i < 30 ? `${(20 + 2 * i).toFixed(3)},"A${i + 1}"` : ',';
    out.push(`${x.toFixed(4)},${uv.toFixed(3)},${x.toFixed(4)},${g.toFixed(2)},${fr},`); }
  fs.writeFileSync(f + '.tmp', out.join('\r\n') + '\r\n'); fs.renameSync(f + '.tmp', f); return f;
}
module.exports = {open, H, suite, APP, ROOT, DATA, RES, path, fs, src, real, PRIV, fits, bigCsv};
