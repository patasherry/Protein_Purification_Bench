/* ---------- projects: a project per purification, saved with the page (db + assets) or in this browser ---------- */
let PROJ = null, MODE = 'quick', curStep = 'construct';
const STORE = {mode: 'pending', db: null, assets: null, uid: null, idb: null, ready: null};
/* projects deleted from a Home card, still recoverable with Undo: id -> timer (#2056) */
const pendingProjDel = new Map();
function idbOpen(){ return new Promise((res, rej) => { if (!window.indexedDB) return rej(new Error('no idb')); const q = indexedDB.open('hfb-projects', 2);
  q.onupgradeneeded = () => {
    if (!q.result.objectStoreNames.contains('projects')) q.result.createObjectStore('projects', {keyPath: 'id'});
    if (!q.result.objectStoreNames.contains('blobs')) q.result.createObjectStore('blobs', {keyPath: 'id'});
  }; q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
function idbDo(mode, fn, store = 'projects'){ return new Promise((res, rej) => { const tx = STORE.idb.transaction(store, mode), st = tx.objectStore(store), q = fn(st); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error);
  /* a transaction that fails at commit (a full disk) fires abort without error: without this the save never settled and every later save queued behind it (#1819) */
  tx.onabort = () => rej(tx.error || new DOMException('The save was cancelled by the browser', 'AbortError')); }); }
const newBlobId = () => 'b-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
async function putLocalBlob(id, data){ await idbDo('readwrite', st => st.put({id, data}), 'blobs'); return id; }
async function getLocalBlob(id){ if (!id) return null; const r = await idbDo('readonly', st => st.get(id), 'blobs'); return r ? r.data : null; }
function cloudErrorBanner(){
  if (document.getElementById('cloudError')) return;
  const b = document.createElement('div'); b.id = 'cloudError'; b.className = 'cloud-error'; b.setAttribute('role', 'alert');
  b.innerHTML = `<b>Could not reach your saved projects.</b> Nothing will be saved until they can be reached, so use Export project to keep work. <button type="button" class="btn" id="cloudRetry">Retry</button>`;
  b.querySelector('#cloudRetry').addEventListener('click', () => location.reload());
  const at = document.querySelector('.home-intro'); if (at && at.parentNode) at.parentNode.insertBefore(b, at); else document.body.prepend(b);
}
function storeInit(){
  if (STORE.ready) return STORE.ready;
  STORE.ready = (async () => {
    /* #1820: when the page is hosted with cloud storage, a failure to reach it is shown, not hidden. Falling back to this browser's
       storage made saved projects look deleted and kept new work where the user would not find it again. One retry for a blip. */
    if (window.claude && typeof window.claude.use === 'function') {
      let err = null;
      for (let k = 0; k < 2; k++) { try {
        const [db, user, assets] = await Promise.all([window.claude.use('db'), window.claude.use('user'), window.claude.use('assets')]);
        const uid = user ? await user.id() : null;
        if (db && uid && assets) { Object.assign(STORE, {db, uid, assets, mode: 'cloud'}); return; }
        err = new Error(!uid ? 'not signed in' : 'storage unavailable');
      } catch (e) { err = e; } if (!k) await new Promise(r => setTimeout(r, 1500)); }
      STORE.mode = 'none'; STORE.cloudError = (err && err.message) || 'unavailable'; try { console.warn('Cloud storage unavailable:', err); } catch (e) {}
      cloudErrorBanner(); return;
    }
    try { STORE.idb = await idbOpen(); STORE.mode = 'local'; } catch (e) { STORE.mode = 'none'; }
  })();
  return STORE.ready;
}
const projCol = () => STORE.db.collection('data/users/' + STORE.uid);
async function storeList(){
  await storeInit();
  if (STORE.mode === 'cloud') { const q = await projCol().orderBy('updated', 'desc').limit(200).get(); return q.docs.map(d => Object.assign({id: d.id}, d.data())).filter(p => p.kind === 'project'); }
  if (STORE.mode === 'local') { const all = await idbDo('readonly', st => st.getAll()); return (all || []).map(p => ({id: p.id, name: p.name, protein: p.protein, updated: p.updated, created: p.created, dots: p.dots, structThumb: p.structThumb || null})).sort((a, b) => b.updated - a.updated); }
  return [];
}
const RUN_HEAVY = ['uvs', 'grad', 'cond', 'fracs', 'phases'];
async function upJSON(obj){
  if (STORE.mode === 'local') { const id = newBlobId(); await putLocalBlob(id, obj); return id; }
  return (await STORE.assets.upload(new Blob([JSON.stringify(obj)], {type: 'application/json'}), {type: 'application/json'})).id;
}
async function upRaw(f){
  if (STORE.mode === 'local') { const id = 'raw-' + newBlobId(); await putLocalBlob(id, f); return id; }
  return (await STORE.assets.upload(f, {type: f.type || 'application/octet-stream'})).id;
}
const blobToDataUrl = img => typeof img === 'string' ? Promise.resolve(img) : new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error); fr.readAsDataURL(img); });
function dataUrlToBlob(u){ const i = u.indexOf(','), h = i >= 0 ? u.slice(0, i) : '', b = i >= 0 ? u.slice(i + 1) : '', m = (h.match(/^data:([^;,]+)/) || [])[1] || 'image/png', s = /;base64/i.test(h) ? atob(b) : decodeURIComponent(b), a = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) a[k] = s.charCodeAt(k); return new Blob([a], {type: m}); }
async function upDataUrl(u){ const b = dataUrlToBlob(u); if (STORE.mode === 'local') { const id = 'ag-' + newBlobId(); await putLocalBlob(id, b); return id; } return (await STORE.assets.upload(b, {type: b.type || 'image/png'})).id; }
async function upPNG(canvas){
  if (STORE.mode === 'local') {
    const id = 'img-' + newBlobId();
    const b = await new Promise(res => canvas.toBlob(res, 'image/png'));
    await putLocalBlob(id, b); return id;
  }
  const b = await new Promise(res => canvas.toBlob(res, 'image/png')); return (await STORE.assets.upload(b, {type: 'image/png'})).id;
}
async function upImage16(b64){
  const b = new Blob([b64ToBytes(b64)], {type: 'application/octet-stream'});
  if (STORE.mode === 'local') { const id = 'img16-' + newBlobId(); await putLocalBlob(id, b); return id; }
  return (await STORE.assets.upload(b, {type: 'application/octet-stream'})).id;
}
const blob16ToB64 = async b => typeof b === 'string' ? b : bytesToB64(new Uint8Array(b instanceof Blob ? await b.arrayBuffer() : b));
/* each saved project carries its own upload list, revision and anything that failed to load, so saves never mix projects */
const mkProj = (id, name, created) => ({id, name: String(name || '').trim() || 'Untitled project', created: created || Date.now(), refs: [], rev: 0, sig: '', blocked: '', directory: null, lost: {runs: [], traces: [], gels: [], struct: null, nd: []}});
const lostCount = P => P.lost.runs.length + P.lost.traces.length + P.lost.gels.length + P.lost.nd.length + (P.lost.struct ? 1 : 0);
/* everything a save needs, taken at once, before any wait, so a later switch of project cannot leak into it */
function snapshot(){
  prep.nextUid = uid;
  saveActivePrepState();
  const S = {meta: {kind: 'project', name: PROJ.name, protein: projProtein(), created: PROJ.created, dots: stepDots(), structThumb: struct && Array.isArray(struct.chains) && struct.chains.length ? structThumbMeta(struct) : null}, step: curStep, cur};
  if (STORE.mode === 'cloud' || STORE.mode === 'local') Object.assign(S, {opt: plain(opt), prep: JSON.parse(JSON.stringify(prep)), srcDiag: Object.assign({}, srcDiag), runs: runs.map(r => ({obj: r, o: plain(r)})), traces: traces.filter(t => !t.ex).map(t => ({obj: t, o: plain(t)})),
    gels: gels.map(g => ({obj: g, o: plain(g)})), struct, nd: ndSamples.map(n => ({obj: n, o: Object.assign({}, n)})),
    assays: assays.map(assayClone),
    raw: rawFiles.map(r => ({obj: r, o: {id: r.id, name: r.name, size: r.size, type: r.type, mod: r.mod, time: r.time}})),
    dirFiles: (PROJ.directory && Array.isArray(PROJ.directory.files) ? PROJ.directory.files : []).map(fl => ({obj: fl, o: plain(fl)})),
    inactivePreps: (PROJ.directory && Array.isArray(PROJ.directory.preparations) ? PROJ.directory.preparations : []).filter(p => p && p.id !== PROJ.directory.activePrepId && p.data),
    directory: cleanDirectoryForExport(PROJ.directory, false)});
  return S;
}
/* the project as small JSON, with the heavy parts (run curves, gel images, the structure, spectra) uploaded once and referenced */
async function packCloud(S, P){
  const st = {app: 'HPLC Figure Bench', version: 2, appVersion: APP_VERSION, schemaVersion: SCHEMA_VERSION, cur: S.cur || cur, opt: S.opt, prep: S.prep, step: S.step, srcDiag: S.srcDiag || {}, directory: S.directory || null, runs: [], traces: [], gels: [], struct: null, nanodrop: [], assays: Array.isArray(S.assays) ? S.assays : [], rawFiles: []}, refs = [];
  for (const {obj: r, o} of S.runs) { if (!r.blobId) { const h = {}; RUN_HEAVY.forEach(k => { if (k in r) h[k] = r[k]; }); r.blobId = await upJSON(h); } const c = Object.assign({}, o, {blobId: r.blobId}); RUN_HEAVY.forEach(k => delete c[k]); st.runs.push(c); refs.push(r.blobId); }
  for (const {obj: t, o} of S.traces) { if (!t.blobId) t.blobId = await upJSON({rows: t.rows}); const c = Object.assign({}, o, {blobId: t.blobId}); delete c.rows; st.traces.push(c); refs.push(t.blobId); }
  for (const {obj: g, o} of S.gels) {
    if (!g.imageId) g.imageId = await upPNG(g.src);
    const b16 = typeof (g._image16 || g.image16) === 'string' ? (g._image16 || g.image16) : '';
    if (b16 && !g.image16Id) g.image16Id = await upImage16(b16);
    const c = Object.assign({}, o, {imageId: g.imageId}, g.image16Id ? {image16Id: g.image16Id} : {});
    ['src', 'thumb', 'out', 'pix', 'hist', 'crop', 'cropPrev', 'bandHist', 'image', 'image16'].forEach(k => delete c[k]);
    st.gels.push(c); refs.push(g.imageId); if (g.image16Id) refs.push(g.image16Id);
  }
  if (S.struct) { const x = S.struct; if (!x.blobId) { const c = Object.assign({}, x); delete c.blobId; x.blobId = await upJSON(c); } st.struct = {blobId: x.blobId, ent: x.ent, code: x.code}; refs.push(x.blobId); }
  for (const {obj: n, o} of S.nd) { if (n.spec) { if (!n.specId) n.specId = await upJSON(n.spec); o.specId = n.specId; delete o.spec; refs.push(n.specId); } st.nanodrop.push(o); }
  /* the files exactly as uploaded (ÄKTA, HPLC, NanoDrop exports) go to the same store as the curves: the project keeps only name, size, time and a reference */
  for (const {obj: r, o} of S.raw || []) { if (!r.blobId && r._f) { r.blobId = await upRaw(r._f); delete r._f; } if (r.blobId) { st.rawFiles.push(Object.assign({}, o, {blobId: r.blobId})); refs.push(r.blobId); } }
  /* agarose gel images in cloning stages are offloaded to blobs just like SDS-PAGE gels */
  for (const sg of (st.prep && st.prep.cloning && st.prep.cloning.stages) || []) {
    const g = sg && sg.gel; if (!g) continue;
    delete g.adjImage;
    const lv = PROJ === P && prep && prep.cloning && (prep.cloning.stages || []).find(x => x.id === sg.id);
    if (typeof g.image === 'string' && g.image.startsWith('data:')) {
      if (!g.imageId) { g.imageId = await upDataUrl(g.image); if (lv && lv.gel && lv.gel.image === g.image) lv.gel.imageId = g.imageId; }
      if (g.origImage === g.image && !g.origImageId) { g.origImageId = g.imageId; if (lv && lv.gel && lv.gel.origImage === g.image) lv.gel.origImageId = g.imageId; }
      g.image = '';
    }
    if (g.imageId) refs.push(g.imageId);
    if (typeof g.origImage === 'string' && g.origImage.startsWith('data:')) {
      if (!g.origImageId) { g.origImageId = await upDataUrl(g.origImage); if (lv && lv.gel && lv.gel.origImage === g.origImage) lv.gel.origImageId = g.origImageId; }
      g.origImage = '';
    }
    if (g.origImageId) refs.push(g.origImageId);
  }
  /* directory file attachments and inactive preparations keep their uploaded blobs across preparation switches */
  if (st.directory) {
    if (Array.isArray(S.dirFiles)) {
      st.directory.files = [];
      for (const {obj: fl, o} of S.dirFiles) {
        if (!fl.blobId && (fl._f || fl._dataUrl || o.dataUrl)) {
          const b = fl._f || dataUrlToBlob(fl._dataUrl || o.dataUrl);
          fl.blobId = await upRaw(b); delete fl._f;
        }
        const cf = Object.assign({}, o); delete cf.dataUrl;
        if (fl.blobId) { cf.blobId = fl.blobId; refs.push(fl.blobId); }
        st.directory.files.push(cf);
      }
    }
    for (const ip of (st.directory.preparations || [])) {
      if (!ip || ip.id === st.directory.activePrepId || !ip.data) continue;
      const lp = (S.inactivePreps || []).find(x => x.id === ip.id);
      const keepRef = id => { if (typeof id === 'string' ? id.trim() : id) refs.push(id); };
      for (const d of [ip.data, lp && lp.data]) {
        if (!d || typeof d !== 'object') continue;
        if (Array.isArray(d.runs)) d.runs.forEach(r => { if (r) keepRef(r.blobId); });
        if (Array.isArray(d.traces)) d.traces.forEach(t => { if (t) keepRef(t.blobId); });
        if (Array.isArray(d.gels)) d.gels.forEach(g => { if (g) { keepRef(g.imageId); keepRef(g.image16Id); } });
        if (d.struct) keepRef(d.struct.blobId);
        if (Array.isArray(d.ndSamples)) d.ndSamples.forEach(n => { if (n) keepRef(n.specId); });
        if (Array.isArray(d.nanodrop)) d.nanodrop.forEach(n => { if (n) keepRef(n.specId); });
      }
      if (Array.isArray(ip.data.gels)) {
        for (const ig of ip.data.gels) {
          if (!ig) continue;
          const lg = lp && lp.data && (lp.data.gels || []).find(x => x && x.id === ig.id);
          const b64 = (typeof ig.image16 === 'string' && ig.image16) || (lg && typeof (lg._image16 || lg.image16) === 'string' ? (lg._image16 || lg.image16) : '');
          if (!ig.image16Id && lg && lg.image16Id) ig.image16Id = lg.image16Id;
          if (b64 && !ig.image16Id) { ig.image16Id = await upImage16(b64); if (lg) lg.image16Id = ig.image16Id; }
          delete ig.image16;
          if (ig.image16Id) refs.push(ig.image16Id);
        }
      }
      if (Array.isArray(ip.data.rawFiles)) {
        const outR = [];
        for (const ir of ip.data.rawFiles) {
          const lr = lp && lp.data && (lp.data.rawFiles || []).find(x => x.id === ir.id);
          if (lr && !lr.blobId && lr._f) { lr.blobId = await upRaw(lr._f); delete lr._f; ir.blobId = lr.blobId; }
          if (ir.blobId) { outR.push(Object.assign({}, plain(ir), {blobId: ir.blobId})); refs.push(ir.blobId); }
        }
        ip.data.rawFiles = outR;
      }
      for (const sg of (ip.data.prep && ip.data.prep.cloning && ip.data.prep.cloning.stages) || []) {
        const g = sg && sg.gel; if (!g) continue;
        delete g.adjImage;
        const lsg = lp && lp.data && lp.data.prep && lp.data.prep.cloning && (lp.data.prep.cloning.stages || []).find(x => x.id === sg.id);
        if (typeof g.image === 'string' && g.image.startsWith('data:')) {
          if (!g.imageId) { g.imageId = await upDataUrl(g.image); if (lsg && lsg.gel && lsg.gel.image === g.image) lsg.gel.imageId = g.imageId; }
          if (g.origImage === g.image && !g.origImageId) { g.origImageId = g.imageId; if (lsg && lsg.gel && lsg.gel.origImage === g.image) lsg.gel.origImageId = g.imageId; }
          g.image = '';
        }
        if (g.imageId) refs.push(g.imageId);
        if (typeof g.origImage === 'string' && g.origImage.startsWith('data:')) {
          if (!g.origImageId) { g.origImageId = await upDataUrl(g.origImage); if (lsg && lsg.gel && lsg.gel.origImage === g.origImage) lsg.gel.origImageId = g.origImageId; }
          g.origImage = '';
        }
        if (g.origImageId) refs.push(g.origImageId);
      }
    }
  }
  /* items that did not load this time are kept as they were, so a brief network error never deletes them */
  const L = P.lost; L.runs.forEach(o => { st.runs.push(o); refs.push(o.blobId); }); L.traces.forEach(o => { st.traces.push(o); refs.push(o.blobId); });
  L.gels.forEach(o => { st.gels.push(o); if (o.imageId) refs.push(o.imageId); if (o.image16Id) refs.push(o.image16Id); }); L.nd.forEach(o => { st.nanodrop.push(o); refs.push(o.specId); });
  if (L.struct && !st.struct) { st.struct = L.struct; refs.push(L.struct.blobId); }
  return {st, refs: [...new Set(refs.filter(Boolean))]};
}
async function unpackLocal(st){
  const names = [], lost = {runs: [], traces: [], gels: [], struct: null, nd: []};
  const one = async (o, kind, f) => { try { return await f(); } catch (e) { names.push(o.name || o.code || 'an item'); if (kind === 'struct') lost.struct = o; else lost[kind].push(o); return null; } };
  const runs2 = (await Promise.all((st.runs || []).map(o => one(o, 'runs', async () => {
    if (!o.blobId) return o;
    const b = await getLocalBlob(o.blobId);
    if (!b) throw new Error('missing blob');
    return Object.assign({}, o, b, {blobId: o.blobId});
  })))).filter(Boolean);
  const tr2 = (await Promise.all((st.traces || []).map(o => one(o, 'traces', async () => {
    if (!o.blobId) return o;
    const b = await getLocalBlob(o.blobId);
    if (!b) throw new Error('missing blob');
    return Object.assign({}, o, b, {blobId: o.blobId});
  })))).filter(Boolean);
  const gels2 = (await Promise.all((st.gels || []).map(o => one(o, 'gels', async () => {
    if (!o.imageId && !o.image16Id) return o;
    const c = Object.assign({}, o);
    if (o.imageId) {
      const img = await getLocalBlob(o.imageId);
      if (!img) throw new Error('missing gel image');
      /* older records hold a data URL string (some JPEG); newer ones hold the PNG Blob itself */
      c.image = await blobToDataUrl(img);
      c.imageId = o.imageId;
    }
    if (!c.image16 && o.image16Id) { try { const b16 = await getLocalBlob(o.image16Id); if (b16) c.image16 = await blob16ToB64(b16); } catch (e) {} }
    return c;
  })))).filter(Boolean);
  const s2 = st.struct && st.struct.blobId ? await one(st.struct, 'struct', async () => {
    const b = await getLocalBlob(st.struct.blobId);
    if (!b) throw new Error('missing struct blob');
    return Object.assign(b, {ent: st.struct.ent, blobId: st.struct.blobId});
  }) : st.struct;
  const nd2 = (await Promise.all((st.nanodrop || []).map(async o => o.specId ? await one(o, 'nd', async () => {
    const b = await getLocalBlob(o.specId);
    if (!b) throw new Error('missing nd blob');
    return Object.assign({}, o, {spec: b, specId: o.specId});
  }) : o))).filter(Boolean);
  const unpackAgStages = stages => Promise.all((stages || []).map(async sg => {
    const g = sg && sg.gel; if (!g) return;
    if (!g.image && g.imageId) { try { const b = await getLocalBlob(g.imageId); if (!b) throw new Error('missing'); g.image = await blobToDataUrl(b); } catch (e) { names.push(g.name || 'agarose gel'); } }
    if (!g.origImage && g.origImageId) { if (g.origImageId === g.imageId && g.image) g.origImage = g.image; else { try { const b = await getLocalBlob(g.origImageId); if (!b) throw new Error('missing'); g.origImage = await blobToDataUrl(b); } catch (e) { names.push(g.origName || 'agarose gel'); } } }
  }));
  if (st.prep && st.prep.cloning && Array.isArray(st.prep.cloning.stages)) await unpackAgStages(st.prep.cloning.stages);
  if (st.directory) {
    if (Array.isArray(st.directory.files)) await Promise.all(st.directory.files.map(async fl => {
      if (fl && fl.blobId && !fl.dataUrl && (fl.size || 0) <= 5242880) { try { const b = await getLocalBlob(fl.blobId); if (b) fl.dataUrl = await blobToDataUrl(b); } catch (e) {} }
    }));
    if (Array.isArray(st.directory.preparations)) await Promise.all(st.directory.preparations.map(async ip => {
      if (!ip || !ip.data) return;
      if (ip.data.prep && ip.data.prep.cloning && Array.isArray(ip.data.prep.cloning.stages)) await unpackAgStages(ip.data.prep.cloning.stages);
      if (Array.isArray(ip.data.gels)) await Promise.all(ip.data.gels.map(async ig => {
        if (ig && !ig.image16 && ig.image16Id) { try { const b16 = await getLocalBlob(ig.image16Id); if (b16) ig.image16 = await blob16ToB64(b16); } catch (e) {} }
      }));
    }));
  }
  if (names.length) toast(`Could not load ${names.slice(0, 3).join(', ')}${names.length > 3 ? ' and more' : ''}. They are kept and will load next time.`);
  return {app: 'HPLC Figure Bench', version: 2, appVersion: APP_VERSION, schemaVersion: st.schemaVersion, cur: st.cur || 'overlay', opt: st.opt, prep: st.prep, srcDiag: st.srcDiag || {}, directory: st.directory || null, runs: runs2, traces: tr2, gels: gels2, struct: s2, nanodrop: nd2, assays: Array.isArray(st.assays) ? st.assays : [], step: st.step, rawFiles: Array.isArray(st.rawFiles) ? st.rawFiles : [], _lost: lost};
}
async function unpackCloud(st){
  const get = id => fetch('/_blob/' + id).then(r => { if (!r.ok) throw new Error('missing'); return r.json(); }), names = [], lost = {runs: [], traces: [], gels: [], struct: null, nd: []};
  const load16 = id => fetch('/_blob/' + id).then(r => { if (!r.ok) throw new Error('missing'); return r.arrayBuffer(); }).then(ab => bytesToB64(new Uint8Array(ab)));
  const one = async (o, kind, f) => { try { return await f(); } catch (e) { names.push(o.name || o.code || 'an item'); if (kind === 'struct') lost.struct = o; else lost[kind].push(o); return null; } };
  const runs2 = (await Promise.all((st.runs || []).map(o => one(o, 'runs', async () => o.blobId ? Object.assign({}, o, await get(o.blobId)) : o)))).filter(Boolean);
  const tr2 = (await Promise.all((st.traces || []).map(o => one(o, 'traces', async () => o.blobId ? Object.assign({}, o, await get(o.blobId)) : o)))).filter(Boolean);
  const gels2 = await Promise.all((st.gels || []).map(async o => {
    const c = o.imageId ? Object.assign({}, o, {image: '/_blob/' + o.imageId}) : Object.assign({}, o);
    if (!c.image16 && o.image16Id) { try { c.image16 = await load16(o.image16Id); } catch (e) {} }
    return c;
  }));
  const s2 = st.struct && st.struct.blobId ? await one(st.struct, 'struct', async () => Object.assign(await get(st.struct.blobId), {ent: st.struct.ent, blobId: st.struct.blobId})) : st.struct;
  const nd2 = (await Promise.all((st.nanodrop || []).map(async o => o.specId ? await one(o, 'nd', async () => Object.assign({}, o, {spec: await get(o.specId)})) : o))).filter(Boolean);
  const loadImg = id => fetch('/_blob/' + id).then(r => { if (!r.ok) throw new Error('missing'); return r.blob(); }).then(blobToDataUrl);
  const unpackAgStagesCloud = stages => Promise.all((stages || []).map(async sg => {
    const g = sg && sg.gel; if (!g) return;
    if (!g.image && g.imageId) { try { g.image = await loadImg(g.imageId); } catch (e) { names.push(g.name || 'agarose gel'); } }
    if (!g.origImage && g.origImageId) { if (g.origImageId === g.imageId && g.image) g.origImage = g.image; else { try { g.origImage = await loadImg(g.origImageId); } catch (e) { names.push(g.origName || 'agarose gel'); } } }
  }));
  if (st.prep && st.prep.cloning && Array.isArray(st.prep.cloning.stages)) await unpackAgStagesCloud(st.prep.cloning.stages);
  if (st.directory) {
    if (Array.isArray(st.directory.files)) await Promise.all(st.directory.files.map(async fl => {
      if (fl && fl.blobId && !fl.dataUrl && (fl.size || 0) <= 5242880) { try { fl.dataUrl = await loadImg(fl.blobId); } catch (e) {} }
    }));
    if (Array.isArray(st.directory.preparations)) await Promise.all(st.directory.preparations.map(async ip => {
      if (!ip || !ip.data) return;
      if (ip.data.prep && ip.data.prep.cloning && Array.isArray(ip.data.prep.cloning.stages)) await unpackAgStagesCloud(ip.data.prep.cloning.stages);
      if (Array.isArray(ip.data.gels)) await Promise.all(ip.data.gels.map(async ig => {
        if (ig && !ig.image16 && ig.image16Id) { try { ig.image16 = await load16(ig.image16Id); } catch (e) {} }
      }));
    }));
  }
  if (names.length) toast(`Could not load ${names.slice(0, 3).join(', ')}${names.length > 3 ? ' and more' : ''}. They are kept and will load next time.`);
  return {app: 'HPLC Figure Bench', version: 2, appVersion: APP_VERSION, schemaVersion: st.schemaVersion, cur: st.cur || 'overlay', opt: st.opt, prep: st.prep, srcDiag: st.srcDiag || {}, directory: st.directory || null, runs: runs2, traces: tr2, gels: gels2, struct: s2, nanodrop: nd2, assays: Array.isArray(st.assays) ? st.assays : [], step: st.step, rawFiles: Array.isArray(st.rawFiles) ? st.rawFiles : [], _lost: lost};
}
function projProtein(){ const m = cleanSeq(opt.protSeq) || prep.gb ? constructModel() : null; return String(opt.targetName || '').trim() || (m && m.pn !== 'protein' ? m.pn : ''); }
function stepDots(){ return stepList().filter(s => !s.add).map(s => s.warn ? 2 : s.done ? 1 : 0); }
let saveT = 0, saveChain = Promise.resolve();
function setSaveState(t, err){ const el = $('#saveState'); if (!el) return; el.textContent = t; el.classList.toggle('err', !!err); }
/* edits typed in the last seconds before the tab closes: a small backup kept in this browser, written at once when the page hides */
const PEND = id => 'hfb-pending-' + id, isDirty = P => !!P && (P.editSeq || 0) > (P.savedSeq || 0);
function savedTo(P, seq){ P.savedSeq = Math.max(P.savedSeq || 0, seq || 0); if (!isDirty(P)) { try { localStorage.removeItem(PEND(P.id)); } catch (e) {} } }
function writePending(){ if (!PROJ || !isDirty(PROJ) || PROJ.blocked) return; const light = r => { const o = plain(r); RUN_HEAVY.forEach(k => delete o[k]); delete o.rows; return o; };
  const pLight = JSON.parse(JSON.stringify(prep)); if (pLight && pLight.cloning && Array.isArray(pLight.cloning.stages)) pLight.cloning.stages.forEach(s => { if (s && s.gel) { s.gel.image = ''; s.gel.origImage = ''; delete s.gel.adjImage; } });
  try { localStorage.setItem(PEND(PROJ.id), JSON.stringify({t: Date.now(), rev: PROJ.rev, name: PROJ.name, prep: pLight, o: Object.fromEntries(QKEYS.concat(['tagPreset', 'tagPos']).map(k => [k, opt[k]])), runIds: runs.map(r => r.id), gelIds: gels.map(g => g.id), runNames: runs.map(r => r.name), runs: runs.map(light), gels: gels.map(g => { const o = plain(g); ['src', 'thumb', 'out', 'pix', 'hist', 'crop', 'cropPrev', 'bandHist', 'image', 'image16'].forEach(k => delete o[k]); return o; }), assays: assays.map(assayClone)})); } catch (e) { setSaveState('Local crash-backup full — wait for save or export project', true); } }
function applyPending(P, meta){ let pd = null; try { pd = JSON.parse(localStorage.getItem(PEND(P.id)) || 'null'); } catch (e) {} if (!pd) return false;
  if ((pd.rev || 0) < (P.rev || 0) || pd.t < (meta.updated || 0)) { try { localStorage.removeItem(PEND(P.id)); } catch (e) {} return false; }
  P.name = pd.name || P.name; if (pd.prep && typeof pd.prep === 'object') {
    const oldAg = new Map(((prep && prep.cloning && prep.cloning.stages) || []).filter(s => s && s.gel).map(s => [s.id, s.gel]));
    prep = Object.assign(prep, pd.prep); canonClones(prep); canonCloning(prep);
    if (prep.cloning && Array.isArray(prep.cloning.stages)) prep.cloning.stages.forEach(s => {
      const og = s && s.gel && oldAg.get(s.id); if (!og) return;
      if (!s.gel.image && og.image && (!s.gel.imageId || s.gel.imageId === og.imageId) && (!s.gel.name || s.gel.name === og.name)) { s.gel.image = og.image; s.gel.imageId = s.gel.imageId || og.imageId; }
      else if (!s.gel.image && og.origImage && s.gel.name && s.gel.name === og.origName) { s.gel.image = og.origImage; s.gel.imageId = s.gel.imageId || og.origImageId; }
      if (!s.gel.origImage && og.origImage && (!s.gel.origImageId || s.gel.origImageId === og.origImageId) && (!s.gel.origName || s.gel.origName === og.origName)) { s.gel.origImage = og.origImage; s.gel.origImageId = s.gel.origImageId || og.origImageId; }
    });
  }
  if (pd.o && typeof pd.o === 'object') Object.keys(pd.o).forEach(k => { if (QKEYS.includes(k) || k === 'tagPreset' || k === 'tagPos') opt[k] = pd.o[k]; });
  /* runs and gels removed just before closing stay removed; runs loaded in those seconds were never uploaded and are named so they can be loaded again */
  if (Array.isArray(pd.runIds)) { runs = runs.filter(r => pd.runIds.includes(r.id)); const miss = pd.runIds.map((id, i) => runs.some(r => r.id === id) ? '' : (pd.runNames || [])[i] || id).filter(Boolean); if (miss.length) setTimeout(() => toast(`Load ${miss.join(', ')} again: ${miss.length === 1 ? 'it was' : 'they were'} added just before the page closed`), 400); }
  if (Array.isArray(pd.gelIds)) gels = gels.filter(g => pd.gelIds.includes(g.id));
  (pd.runs || []).forEach(o => { const r = runs.find(x => x.id === o.id); if (r) Object.assign(r, o); }); (pd.gels || []).forEach(o => { const g = gels.find(x => x.id === o.id); if (g) { Object.assign(g, o); processGel(g); } });
  if (Array.isArray(pd.assays)) { assays = pd.assays.filter(a => a && typeof a === 'object' && !Array.isArray(a)); syncUid(); const seenA = new Set(); assays = assays.map(a => { const na = makeAssay(a); if (seenA.has(na.id)) na.id = 'a' + (uid++); seenA.add(na.id); return na; }); }
  P.editSeq = (P.editSeq || 0) + 1; return true; }
['input', 'change'].forEach(t => document.addEventListener(t, e => { if (PROJ && e.target && e.target.closest && e.target.closest('.app, #projBar')) PROJ.editSeq = (PROJ.editSeq || 0) + 1; }, true));
document.addEventListener('click', e => { if (PROJ && e.target && e.target.closest && e.target.closest('.app button, #projBar button') && !e.target.closest('#tl [data-step], #figtabs, #panelToggle, #keysBtn')) PROJ.editSeq = (PROJ.editSeq || 0) + 1; }, true);
addEventListener('pagehide', () => { writePending(); if (PROJ) flushSave(); });
/* Quick mode keeps nothing: data the user loaded (not the built-in example) is lost on close or reload, so warn first (#2051) */
function quickHasWork(){ return MODE === 'quick' && (runs.length > 0 || gels.length > 0 || traces.some(t => !t.ex)); }
addEventListener('beforeunload', e => { if (isDirty(PROJ)) { writePending(); e.preventDefault(); e.returnValue = ''; } else if (quickHasWork()) { e.preventDefault(); e.returnValue = ''; } });
function queueSave(){ if (!PROJ || PROJ.blocked) return; clearTimeout(saveT); saveT = setTimeout(() => flushSave(), 2500); }
/* saves run one after another; each one writes only the project it was taken from */
function flushSave(force){ clearTimeout(saveT); if (!PROJ || PROJ.blocked) return saveChain; const P = PROJ, S = snapshot(); S.seq = P.editSeq || 0; saveChain = saveChain.then(() => saveOne(P, S, force)).catch(() => {}); return saveChain; }
/* what a save would write, and a signature to tell whether anything changed */
async function packFor(P, S){
  if (STORE.mode === 'cloud' || STORE.mode === 'local') {
    const {st, refs} = await packCloud(S, P);
    if (STORE.mode === 'local') {
      const js = JSON.stringify(st), sj = JSON.stringify(Object.assign({}, st, {step: 0, cur: 0}));
      return {sig: JSON.stringify(S.meta) + sj.length + ':' + hashStr(sj), js, refs, st};
    }
    return {sig: JSON.stringify([S.meta, Object.assign({}, st, {step: 0})]), st, refs};
  }
  return null;
}
/* opening a project only reads it: the state as opened becomes the baseline, so a tab that only looks never writes */
async function setBaseline(P){ try { const pk = await packFor(P, snapshot()); if (pk && !P.sig) P.sig = pk.sig; } catch (e) {} }
const docBytes = o => new TextEncoder().encode(JSON.stringify(o)).length;
async function saveOne(P, S, force){
  if (P.blocked) return; const show = (t, e) => { if (PROJ === P) setSaveState(t, e); };
  const stop = why => { P.blocked = why; show(why === 'gone' ? 'Not saved: this project was deleted in another tab. Use Export project to keep this copy' : 'Not saved: this project changed in another tab or device. Reload to see the newer version', true); };
  try { await storeInit();
    const pk = await packFor(P, S); if (!pk) { show('Not saved: this view cannot keep projects. Use Export project', true); return; }
    const sig = pk.sig; if (!force && sig === P.sig) { savedTo(P, S.seq); return; }
    if (STORE.mode === 'cloud') { const {st, refs} = pk;
      show('Saving…'); const ref = projCol().doc(P.id), now = await ref.get();
      if (!now.exists && P.rev > 0) return stop('gone'); if (now.exists && (now.data().rev || 0) !== P.rev) return stop('newer');
      const doc = Object.assign({}, S.meta, {updated: Date.now(), rev: P.rev + 1, state: st, refs});
      if (docBytes(doc) > 200000) { const id = await upJSON(st); doc.state = null; doc.stateBlob = id; doc.refs = refs.concat([id]); }
      await ref.set(doc); P.rev = doc.rev; P.sig = sig; savedTo(P, S.seq);
      /* uploads nothing in this project points at any more (a removed run or gel, an old state) are deleted */
      const keep = new Set(doc.refs); P.refs.filter(id => !keep.has(id)).forEach(id => STORE.assets.delete(id).catch(() => {})); P.refs = doc.refs.slice();
    } else if (STORE.mode === 'local') {
      const js = pk.js; show('Saving…');
      const now = await idbDo('readonly', st => st.get(P.id)); if (!now && P.rev > 0) return stop('gone'); if (now && (now.rev || 0) !== P.rev) return stop('newer');
      await idbDo('readwrite', st => st.put(Object.assign({id: P.id}, S.meta, {updated: Date.now(), rev: P.rev + 1, data: js, refs: pk.refs}))); P.rev++; P.sig = sig; savedTo(P, S.seq);
      /* images and curves this version no longer uses are deleted once no backup needs them either */
      await bkAfterSave(P.id, now, pk.refs || []).catch(() => {});
    }
    const n = lostCount(P); show(n ? `Saved. ${n} item${n === 1 ? '' : 's'} did not load and ${n === 1 ? 'is' : 'are'} kept for next time` : STORE.mode === 'cloud' ? 'Saved' : 'Saved in this browser');
  } catch (e) { const c = e && typeof e.code === 'string' ? e.code : '';
    /* cloud errors carry a string code; a browser storage error is a DOMException whose name says what happened (#1819) */
    const full = c === 'quota_exceeded' || (e && e.name === 'QuotaExceededError');
    /* a full disk: the work in hand comes before old backups */
    if (full && STORE.mode === 'local' && await bkFree().catch(() => false)) { if (PROJ === P) { clearTimeout(saveT); saveT = setTimeout(() => flushSave(force), 100); } return; }
    show(full ? 'Not saved: storage is full. Export a project and delete old projects' : c === 'not_granted' || c === 'invalid_argument' ? 'Not saved: you can view this page but not save to it. Use Export project' : 'Not saved yet, will retry', true);
    if (!full && (!c || c === 'unavailable' || c === 'store_unavailable') && PROJ === P) { clearTimeout(saveT); saveT = setTimeout(() => flushSave(force), 8000); } }
}
/* dated backups of each project in this browser (#2198): up to 3 from today, 1 for each earlier day, 10 in all. They have their own database, because a new
   version of hfb-projects would stop an older copy of the app from opening it. A backup is the version a save replaced, taken when the last one is
   15 minutes old or from another day, and always when the save removed something (a run, a gel) */
const BK = {db: null, last: new Map(), every: 15*60000}, bkDay = t => new Date(t).toDateString();
function bkOpen(){ if (!BK.db) BK.db = new Promise((res, rej) => { const q = indexedDB.open('hfb-backups', 1); q.onupgradeneeded = () => q.result.createObjectStore('backups', {keyPath: 'id'}); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }).catch(e => { BK.db = null; throw e; }); return BK.db; }
async function bkDo(mode, fn){ const db = await bkOpen(); return new Promise((res, rej) => { const tx = db.transaction('backups', mode), q = fn(tx.objectStore('backups')); tx.oncomplete = () => res(q && q.result); tx.onerror = () => rej(tx.error); tx.onabort = () => rej(tx.error || new DOMException('aborted', 'AbortError')); }); }
const bkList = async pid => ((await bkDo('readonly', st => st.getAll(IDBKeyRange.bound(pid + '|', pid + '|\uffff')))) || []).sort((a, b) => b.t - a.t);
const bkRec = (pid, v) => ({id: pid + '|' + String(v.updated || 0).padStart(15, '0'), pid, t: v.updated || 0, data: v.data, refs: v.refs || []});
/* the backups past the limits, from a list with the newest first */
function bkExtra(list){ const n = {}, today = bkDay(Date.now()); let kept = 0; return list.filter(b => { const d = bkDay(b.t); n[d] = (n[d] || 0) + 1; return n[d] > (d === today ? 3 : 1) || ++kept > 10; }); }
/* drop these backups, then delete what neither the project (refs) nor a remaining backup uses */
async function bkTidy(list, drop, refs, more){
  for (const b of drop) await bkDo('readwrite', st => st.delete(b.id));
  const keep = new Set(refs); list.forEach(b => { if (!drop.includes(b)) b.refs.forEach(x => keep.add(x)); });
  for (const x of new Set(drop.flatMap(b => b.refs).concat(more || []))) if (!keep.has(x)) await idbDo('readwrite', st => st.delete(x), 'blobs').catch(() => {});
}
async function bkAfterSave(pid, was, refs){
  if (!was || !was.data) return; const gone = (was.refs || []).filter(x => !refs.includes(x)), t0 = BK.last.get(pid), due = t => !(was.updated - t < BK.every) || bkDay(t) !== bkDay(was.updated);
  if (!gone.length && t0 != null && !due(t0)) return;
  let list = await bkList(pid), drop = [];
  if (gone.length || !list.length || due(list[0].t)) { const b = bkRec(pid, was); try { await bkDo('readwrite', st => st.put(b)); list = [b].concat(list.filter(x => x.id !== b.id)); } catch (e) { drop = list.slice(); } }
  if (!drop.length) drop = bkExtra(list); await bkTidy(list, drop, refs, gone); const top = list.find(b => !drop.includes(b)); if (top) BK.last.set(pid, top.t); else BK.last.delete(pid);
}
/* make room: delete the oldest backup of any project. false when there is none */
async function bkFree(){ const ks = (await bkDo('readonly', st => st.getAllKeys())) || [], at = k => k.slice(k.lastIndexOf('|') + 1); if (!ks.length) return false;
  const k = ks.reduce((a, b) => at(b) < at(a) ? b : a), pid = k.slice(0, k.lastIndexOf('|')), list = await bkList(pid), p = await idbDo('readonly', st => st.get(pid)); await bkTidy(list, list.filter(b => b.id === k), (p && p.refs) || []); return true; }
async function bkRestore(id){
  const P = PROJ; if (!P) return; await flushSave(); await saveChain; if (PROJ !== P) return;
  if (P.blocked || isDirty(P)) { toast('Not restored: this project has changes that could not be saved. Use Export project to keep them first'); return; }
  const b = await bkDo('readonly', st => st.get(id)), now = await idbDo('readonly', st => st.get(P.id)); if (!b || !now) { toast('That backup is no longer there'); return; }
  await bkDo('readwrite', st => st.put(bkRec(P.id, now))); P.blocked = 'restore';
  try { await idbDo('readwrite', st => st.put(Object.assign({}, now, {data: b.data, refs: b.refs, updated: Date.now(), rev: (now.rev || 0) + 1}))); } catch (e) { P.blocked = ''; throw e; }
  const list = await bkList(P.id); await bkTidy(list, bkExtra(list).filter(x => x.id !== id), b.refs, now.refs).catch(() => {}); BK.last.delete(P.id);
  try { localStorage.removeItem(PEND(P.id)); } catch (e) {}
  await openStoredProject(P.id); toast(`Restored the version from ${bkWhen(b.t)}`);
}
const bkWhen = t => new Date(t).toLocaleString([], {weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'});
$('#projBackups').addEventListener('click', async () => { if (!PROJ) return; const pid = PROJ.id; await flushSave(); let L = []; try { L = await bkList(pid); } catch (e) {} if (!PROJ || PROJ.id !== pid) return;
  const n = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
  $('#bkRows').innerHTML = L.map(b => { let d = {}; try { d = JSON.parse(b.data); } catch (e) {} return `<div class="bk-row"><span>${esc(bkWhen(b.t))}<small>${n((d.runs || []).length, 'run')}, ${n((d.gels || []).length, 'gel')}</small></span><button type="button" class="btn mini" data-bk="${esc(b.id)}" aria-label="Restore the version from ${esc(bkWhen(b.t))}">Restore</button></div>`; }).join('') || '<p>No backups yet. One is made as you work, and whenever something is removed.</p>';
  $('#bkModal').showModal(); });
$('#bkClose').addEventListener('click', () => $('#bkModal').close());
$('#bkRows').addEventListener('click', e => { const b = e.target.closest('[data-bk]'); if (!b) return; $('#bkModal').close(); $('#projSettings').open = false; bkRestore(b.dataset.bk).catch(() => toast('Could not restore that backup')); });
function hashStr(s){ let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
async function storeLoad(id){
  await storeInit();
  if (STORE.mode === 'cloud') { const d = await projCol().doc(id).get(); if (!d.exists) throw new Error('gone'); const doc = d.data();
    let st = doc.state; if (!st && doc.stateBlob) st = await fetch('/_blob/' + doc.stateBlob).then(r => { if (!r.ok) throw new Error('state'); return r.json(); });
    return {meta: doc, data: await unpackCloud(st)}; }
  const p = await idbDo('readonly', st => st.get(id)); if (!p) throw new Error('gone');
  let d = JSON.parse(p.data);
  if (isApp(d.app) && d.version >= 2) d = await unpackLocal(d);
  return {meta: p, data: d};
}
async function storeDelete(id){
  await storeInit();
  if (STORE.mode === 'cloud') { const ref = projCol().doc(id), d = await ref.get(); const refs = d.exists ? (d.data().refs || []) : []; await ref.delete(); refs.forEach(x => STORE.assets.delete(x).catch(() => {})); }
  else if (STORE.mode === 'local') {
    const p = await idbDo('readonly', st => st.get(id));
    await idbDo('readwrite', st => st.delete(id));
    if (p && p.refs) p.refs.forEach(x => idbDo('readwrite', st => st.delete(x), 'blobs').catch(() => {}));
    try { const L = await bkList(id); await bkTidy(L, L, []); BK.last.delete(id); } catch (e) {}
  }
  homeSelected.delete('project:' + id);
  if (HOME_ORG.projects && HOME_ORG.projects[id]) { delete HOME_ORG.projects[id]; saveHomeOrg(); }
}
async function storeRenameProject(id, newName){
  const nm = String(newName || '').trim();
  if (!id || !nm) return false;
  await saveChain;
  await storeInit();
  if (STORE.mode === 'cloud') {
    const ref = projCol().doc(id), d = await ref.get();
    if (!d.exists) return false;
    const curD = d.data();
    await ref.set(Object.assign({}, curD, {name: nm, updated: Date.now(), rev: (curD.rev || 0) + 1}));
  } else if (STORE.mode === 'local') {
    const p = await idbDo('readonly', st => st.get(id));
    if (!p) return false;
    p.name = nm; p.updated = Date.now(); p.rev = (p.rev || 0) + 1;
    await idbDo('readwrite', st => st.put(p));
  }
  try { localStorage.removeItem(PEND(id)); } catch (e) {}
  if (Array.isArray(homeProjects)) { const hp = homeProjects.find(x => x.id === id); if (hp) { hp.name = nm; hp.updated = Date.now(); } }
  return true;
}
/* upload ids belong to the project they were uploaded for: a file or quick work uploads again */
function stripBlobIds(){ runs.forEach(r => delete r.blobId); traces.forEach(t => delete t.blobId); gels.forEach(g => { delete g.imageId; delete g.image16Id; }); if (struct) delete struct.blobId; ndSamples.forEach(n => delete n.specId); if (prep && prep.cloning && Array.isArray(prep.cloning.stages)) prep.cloning.stages.forEach(s => { if (s && s.gel) { delete s.gel.imageId; delete s.gel.origImageId; } }); }
function stripDirBlobIds(dir){ if (!dir || typeof dir !== 'object') return; (dir.files || []).forEach(f => { if (f) delete f.blobId; }); (dir.preparations || []).forEach(p => { const d = p && p.data; if (!d) return; (d.runs || []).forEach(r => { if (r) delete r.blobId; }); (d.traces || []).forEach(t => { if (t) delete t.blobId; }); (d.gels || []).forEach(g => { if (g) { delete g.imageId; delete g.image16Id; } }); if (d.struct) delete d.struct.blobId; (d.ndSamples || []).forEach(n => { if (n) delete n.specId; }); if (d.prep && d.prep.cloning && Array.isArray(d.prep.cloning.stages)) d.prep.cloning.stages.forEach(s => { if (s && s.gel) { delete s.gel.imageId; delete s.gel.origImageId; } }); }); }

/* the raw files uploaded into this project: kept in the browser database (or the page's asset store), listed here, and downloadable as they were */
function keepRaw(fs){
  if (MODE !== 'proj' || !PROJ) return; let n = 0;
  fs.forEach(f => { if (rawFiles.some(r => r.name === f.name && r.size === f.size && r.mod === f.lastModified)) return; rawFiles.push({id: 'f-' + newBlobId().slice(2), name: f.name, size: f.size, type: f.type || '', mod: f.lastModified || 0, time: Date.now(), _f: f}); n++; });
  if (n) { PROJ.editSeq = (PROJ.editSeq || 0) + 1; renderRaw(); queueSave(); }
}
const fmtSize = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' kB' : (n / 1048576).toFixed(1) + ' MB';
async function readRawBlob(r){
  let b = r._f;
  if (!b && r.blobId) {
    if (STORE.mode === 'local') b = await getLocalBlob(r.blobId);
    else { const rs = await fetch('/_blob/' + r.blobId); if (!rs.ok) throw new Error('missing'); b = await rs.blob(); }
  }
  if (!b) throw new Error('missing');
  return b;
}
function renderRaw(){
  const box = $('#rawPanel'); if (!box) return; box.hidden = !PROJ || !rawFiles.length; $('#rawSum').textContent = `Raw files (${rawFiles.length})`;
  $('#rawList').innerHTML = `<p class="hint" style="margin:0 0 6px">Stored in this browser only (not embedded in .json project exports).</p>`
    + rawFiles.map(r => `<div class="rawrow" data-raw="${esc(r.id)}"><span class="rawname" title="${esc(r.name)}">${esc(r.name)}</span><span>${fmtSize(r.size || 0)}, ${esc(new Date(r.time || 0).toLocaleDateString())}</span><button type="button" class="mini" data-rawdl="${esc(r.id)}">Download</button><button type="button" class="mini" data-rawrm="${esc(r.id)}">Remove</button></div>`).join('')
    + `<div class="btns" style="margin-top:6px"><button type="button" class="btn mini" data-rawzip="1">Download all (ZIP)</button></div>`;
}
$('#rawList').addEventListener('click', async e => {
  if (e.target.closest('[data-rawzip]')) {
    if (!rawFiles.length) return;
    const entries = [], used = new Set(), missed = [];
    for (const r of rawFiles) {
      try {
        const b = await readRawBlob(r);
        const base = String(r.name || 'file'), dot = base.lastIndexOf('.');
        let nm = base, k = 2;
        while (used.has(nm)) nm = dot > 0 ? `${base.slice(0, dot)}_${k++}${base.slice(dot)}` : `${base}_${k++}`;
        used.add(nm);
        entries.push({name: nm, data: new Uint8Array(await b.arrayBuffer())});
      } catch (err) { missed.push(r.name); }
    }
    if (!entries.length) { toast('Could not read raw files from storage'); return; }
    saveFile(`${safe((PROJ && PROJ.name) || 'project')}_raw_files.zip`, zip(entries));
    if (missed.length) toast(`Bundled ${entries.length} raw file${entries.length === 1 ? '' : 's'} (skipped ${missed.length} unreadable)`);
    return;
  }
  const dl = e.target.closest('[data-rawdl]'), rm = e.target.closest('[data-rawrm]'), id = (dl || rm || {dataset: {}}).dataset.rawdl || (rm || {dataset: {}}).dataset.rawrm, r = rawFiles.find(x => x.id === id); if (!r) return;
  if (rm) { rawFiles = rawFiles.filter(x => x !== r); PROJ.editSeq = (PROJ.editSeq || 0) + 1; renderRaw(); flushSave(); return; }
  try { const b = await readRawBlob(r); const url = URL.createObjectURL(b), a = document.createElement('a'); a.href = url; a.download = r.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); }
  catch (err) { toast(`Could not read ${r.name} from storage`); }
});

