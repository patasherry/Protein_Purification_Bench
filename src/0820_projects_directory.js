/* ---------- projects: directory, folders, preparations, explorer and file attachments ---------- */
let dirCurrentFolder = 'root';
let dirShowArchive = false;
let dirViewMode = 'list';
let dirSortBy = 'name-asc';
let dirSearchTerm = '';
let dirPromptAction = null;
let dirMoveTarget = null;
let dirTreeExpanded = new Set(['root']);

function cleanDirectory(d){
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  const isO = o => o && typeof o === 'object' && !Array.isArray(o), hasXY = c => isO(c) && Array.isArray(c.xs) && Array.isArray(c.ys);
  const normStr = v => typeof v === 'string' ? v.trim() : (typeof v === 'number' && Number.isFinite(v) ? String(v) : '');
  const rawFs = Array.isArray(d.folders) ? d.folders.filter(isO) : [];
  const rawPs = Array.isArray(d.preparations) ? d.preparations.filter(isO) : [];
  const rawFls = Array.isArray(d.files) ? d.files.filter(isO) : [];
  const reserved = new Set(['root']);
  [rawFs, rawPs, rawFls].forEach(L => L.forEach(x => { const k = normStr(x.id); if (k) reserved.add(k); }));
  const seen = new Set();
  let seq = 1;
  const allocList = (list, pfx, defName, allowRoot) => list.map(x => {
    const c = Object.assign({}, x);
    let id = normStr(c.id);
    if (!id || (!allowRoot && id === 'root') || seen.has(id)) {
      do { id = `${pfx}-${seq++}`; } while (seen.has(id) || reserved.has(id));
    }
    seen.add(id);
    c.id = id;
    c.name = normStr(c.name) || defName;
    c.archived = id === 'root' ? false : !!c.archived;
    return c;
  });
  const folders = allocList(rawFs, 'f', 'Untitled Folder', true);
  seen.add('root');
  const fMap = new Map();
  folders.forEach(f => { if (f.id !== 'root') fMap.set(f.id, f); });
  folders.forEach(f => {
    if (f.id === 'root') { f.parentId = null; return; }
    const pid = normStr(f.parentId);
    f.parentId = pid && pid !== f.id && (pid === 'root' || fMap.has(pid)) ? pid : 'root';
  });
  folders.forEach(f => {
    if (f.id === 'root') return;
    const vis = new Set([f.id]); let curF = f.parentId === 'root' ? null : fMap.get(f.parentId);
    while (curF) { if (vis.has(curF.id)) { f.parentId = 'root'; break; } vis.add(curF.id); curF = curF.parentId === 'root' ? null : fMap.get(curF.parentId); }
  });
  const normFolderRef = v => { const fid = normStr(v); return fid === 'root' || fMap.has(fid) ? fid : 'root'; };
  const preparations = allocList(rawPs, 'prep', 'Untitled Prep', false).map(p => {
    p.folderId = normFolderRef(p.folderId);
    if (p.data && isO(p.data)) {
      const pd = p.data;
      pd.runs = Array.isArray(pd.runs) ? pd.runs.filter(r => isO(r) && r.id && Array.isArray(r.uvs) && pd.runs && r.uvs.length && r.uvs.every(hasXY)) : [];
      pd.traces = Array.isArray(pd.traces) ? pd.traces.filter(t => isO(t) && Array.isArray(t.rows)) : [];
      pd.gels = Array.isArray(pd.gels) ? pd.gels.filter(isO) : [];
      pd.ndSamples = Array.isArray(pd.ndSamples) ? pd.ndSamples.filter(isO) : [];
      pd.assays = Array.isArray(pd.assays) ? pd.assays.filter(isO) : [];
      pd.rawFiles = Array.isArray(pd.rawFiles) ? pd.rawFiles.filter(isO) : [];
      if (!isO(pd.struct)) pd.struct = null;
      if (!isO(pd.opt)) pd.opt = null;
      if (isO(pd.prep)) { canonClones(pd.prep); canonCloning(pd.prep); canonGrowth(pd.prep); }
    } else if (p.data != null) {
      p.data = null;
    }
    return p;
  });
  const files = allocList(rawFls, 'file', 'Untitled File', false).map(fl => { fl.folderId = normFolderRef(fl.folderId); return fl; });
  const livePreps = preparations.filter(p => !p.archived && typeof p.id === 'string' && p.id.trim());
  const reqAct = normStr(d.activePrepId);
  const activePrepId = reqAct && livePreps.some(p => p.id === reqAct) ? reqAct : (livePreps[0] ? livePreps[0].id : '');
  const reqCur = normStr(d.currentFolderId);
  const curF = reqCur && reqCur !== 'root' ? fMap.get(reqCur) : null;
  const currentFolderId = reqCur === 'root' ? 'root' : (curF && !curF.archived ? reqCur : 'root');
  return {
    folders,
    preparations,
    files,
    activePrepId,
    currentFolderId
  };
}

function packDirGel(g, forFile){
  const o = ENTITY_CODECS.Gel.toJSON(g, true);
  if (!forFile && g) { if (g.imageId) o.imageId = g.imageId; if (g.image16Id) o.image16Id = g.image16Id; }
  return o;
}

function cleanDirectoryForExport(dir, forFileExport){
  if (!dir) return null;
  saveActivePrepState(true);
  const isO = o => o && typeof o === 'object';
  const noId = (o, k) => { const c = plain(o); delete c[k]; return c; };
  const c = {
    folders: (dir.folders || []).filter(isO).map(f => plain(f)),
    preparations: (dir.preparations || []).filter(isO).map(p => {
      const o = plain(p);
      if (p.id === dir.activePrepId) {
        o.data = null;
      } else if (p.data && typeof p.data === 'object') {
        const d = p.data;
        o.data = {
          schemaVersion: SCHEMA_VERSION,
          runs: (d.runs || []).map(r => ENTITY_CODECS.Run.toJSON(r, forFileExport)),
          traces: (d.traces || []).filter(t => !t.ex).map(t => ENTITY_CODECS.Trace.toJSON(t, forFileExport)),
          gels: (d.gels || []).map(g => packDirGel(g, forFileExport)),
          struct: d.struct ? (forFileExport ? noId(d.struct, 'blobId') : plain(d.struct)) : null,
          ndSamples: (d.ndSamples || d.nanodrop || []).map(n => ENTITY_CODECS.NanoDrop.toJSON(n, forFileExport)),
          assays: (d.assays || []).map(assayClone),
          rawFiles: forFileExport ? [] : (d.rawFiles || []).map(r => plain(r)),
          srcDiag: d.srcDiag ? Object.assign({}, d.srcDiag) : {},
          prep: ENTITY_CODECS.Prep.toJSON(d.prep, forFileExport),
          curStep: d.curStep || 'construct',
          cur: d.cur || 'overlay',
          opt: d.opt ? plain(d.opt) : null
        };
      }
      return o;
    }),
    files: (dir.files || []).filter(isO).map(f => {
      const cf = plain(f);
      if (forFileExport) { delete cf.blobId; if (f._dataUrl || f.dataUrl) cf.dataUrl = f._dataUrl || f.dataUrl; }
      else delete cf.dataUrl;
      return cf;
    }),
    activePrepId: dir.activePrepId,
    currentFolderId: dir.currentFolderId || 'root'
  };
  return c;
}

function initProjectDirectory(proj, savedDir){
  if (!proj) return;
  if (savedDir && Array.isArray(savedDir.folders) && Array.isArray(savedDir.preparations)) {
    proj.directory = {
      folders: savedDir.folders.map(f => Object.assign({}, f)),
      preparations: savedDir.preparations.map(p => Object.assign({}, p)),
      files: Array.isArray(savedDir.files) ? savedDir.files.map(f => {
        const cf = Object.assign({}, f);
        if (f._dataUrl || f.dataUrl) cf._dataUrl = f._dataUrl || f.dataUrl;
        delete cf.dataUrl;
        return cf;
      }) : [],
      activePrepId: typeof savedDir.activePrepId === 'string' ? savedDir.activePrepId : ((savedDir.preparations[0] && savedDir.preparations[0].id) || 'prep-1'),
      currentFolderId: savedDir.currentFolderId || 'root'
    };
    const rootF = proj.directory.folders.find(f => f.id === 'root');
    if (!rootF) {
      proj.directory.folders.unshift({ id: 'root', name: proj.name || 'Project', parentId: null, created: proj.created || Date.now(), updated: Date.now(), archived: false });
    } else if (proj.name) {
      rootF.name = proj.name;
    }
  } else {
    const rootF = { id: 'root', name: proj.name || 'Project', parentId: null, created: proj.created || Date.now(), updated: Date.now(), archived: false };
    const initP = {
      id: 'prep-' + newBlobId().slice(2),
      name: (prep && prep.name) || opt.targetName || 'Prep 001',
      folderId: 'root',
      created: Date.now(),
      updated: Date.now(),
      archived: false,
      data: null
    };
    proj.directory = {
      folders: [rootF],
      preparations: [initP],
      files: [],
      activePrepId: initP.id,
      currentFolderId: 'root'
    };
  }
  dirCurrentFolder = proj.directory.currentFolderId || 'root';
  renderProjDirBar();
}

function saveActivePrepState(keepTime){
  if (!PROJ || !PROJ.directory) return;
  const p = PROJ.directory.preparations.find(x => x.id === PROJ.directory.activePrepId);
  if (!p) return;
  prep.nextUid = uid;
  p.data = {
    schemaVersion: SCHEMA_VERSION,
    runs: runs.slice(),
    traces: traces.slice(),
    gels: gels.slice(),
    struct: struct,
    ndSamples: ndSamples.slice(),
    assays: assays.map(assayClone),
    rawFiles: rawFiles.slice(),
    srcDiag: Object.assign({}, srcDiag),
    prep: JSON.parse(JSON.stringify(prep)),
    curStep: curStep,
    cur: cur,
    opt: plain(opt)
  };
  p.updated = ((keepTime || !isDirty(PROJ)) && p.updated) ? p.updated : Date.now();
}

async function switchActivePrep(prepId){
  if (!PROJ || !PROJ.directory) return;
  if (PROJ.directory.activePrepId === prepId) return;
  const sharedTraces = traces.filter(t => t && t.overlayShared && !t.ex);
  saveActivePrepState();
  const target = PROJ.directory.preparations.find(x => x.id === prepId);
  if (!target) return;
  PROJ.directory.activePrepId = prepId;
  wfSel = null; marking = null; tagMode = ''; nextHidden.clear(); projUndo = null; undoStack.length = 0;
  clAll = false; clDoneOpen = false; tlHtml = '';
  if (target.data) {
    const d = migrateProject(Object.assign({app: 'HPLC Figure Bench'}, target.data));
    runs = d.runs.map(r => makeRun(r));
    traces = d.traces.map((t, i, a) => ENTITY_CODECS.Trace.fromJSON(t, i, a.length, paletteColor));
    const ng = [];
    for (const sg of d.gels) {
      if (sg && sg.src) {
        const g = Object.assign(makeGel(sg.name || 'Gel', sg.src, sg.id), sg);
        delete g.image16;
        g._prepA = null; g._auto = null; ng.push(g);
      } else if (sg && sg.image) {
        try {
          const img = new Image();
          await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = sg.image; });
          const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
          if (typeof sg.image16 === 'string' && sg.image16) {
            const r16 = await decodeImage16(sg.image16, c.width, c.height);
            if (r16) { c._raw16 = r16.raw16; c._ceil16 = r16.ceil16; c._image16 = sg.image16.trim(); }
            else delete sg.image16Id;
          }
          const pngCache = typeof sg.image === 'string' && sg.image.startsWith('data:image/png') ? sg.image : '';
          const g = Object.assign(makeGel(sg.name || 'Gel', c, sg.id), sg); delete g.image; delete g.image16; if (pngCache) g._img = pngCache;
          processGel(g); g._prepA = null; g._auto = null; ng.push(g);
        } catch (e) {}
      }
    }
    gels = ng;
    struct = d.struct ? Object.assign({}, d.struct) : null;
    ndSamples = d.nanodrop.slice();
    assays = d.assays.map(a => makeAssay(a));
    rawFiles = (d.rawFiles || []).map(r => Object.assign({}, r));
    srcDiag = Object.assign({}, d.srcDiag);
    prep = d.prep; prep.on = true;
    hydrateProjectOpt(d.opt, true);
    customTagSeq = opt.tagPreset === 'custom' ? (opt.tagSeq || '') : '';
    syncUid();
    curStep = d.curStep || d.step || 'construct';
    cur = d.cur || 'overlay';
    await agEnsureAdjImage();
  } else {
    resetWorkspace();
    syncUid();
    curStep = 'construct';
    cur = 'overlay';
  }
  sharedTraces.forEach(st => { if (!traces.some(t => t.id === st.id)) traces.push(ENTITY_CODECS.Trace.fromJSON(plain(st), traces.length, traces.length + 1, paletteColor)); });
  clHtml = ''; clPickTpl = false;
  const ks = stepList().map(s => s.k); if (!ks.includes(curStep)) curStep = (stepList().find(s => !s.done && !s.add && s.k !== 'figure') || {k: 'construct'}).k;
  PROJ.editSeq = (PROJ.editSeq || 0) + 1;
  renderList();
  syncControls();
  render();
  selectStep(curStep);
  applyProjUI();
  renderProjDirBar();
  renderExplorer();
  saveOpt();
  toast(`Active preparation: ${target.name}`);
  queueSave();
}

function isFolderDescendant(folderId, potentialAncestorId){
  if (!PROJ || !PROJ.directory) return false;
  let curF = PROJ.directory.folders.find(f => f.id === folderId);
  const visited = new Set();
  while (curF && curF.parentId && !visited.has(curF.id)) {
    visited.add(curF.id);
    if (curF.parentId === potentialAncestorId) return true;
    curF = PROJ.directory.folders.find(f => f.id === curF.parentId);
  }
  return false;
}

function createDirFolder(name, parentId){
  if (!PROJ || !PROJ.directory) return;
  const nm = String(name || '').trim() || 'New folder';
  const pid = parentId || dirCurrentFolder || 'root';
  const f = {
    id: 'f-' + newBlobId().slice(2),
    name: nm,
    parentId: pid,
    created: Date.now(),
    updated: Date.now(),
    archived: false
  };
  PROJ.directory.folders.push(f);
  dirTreeExpanded.add(pid);
  PROJ.editSeq = (PROJ.editSeq || 0) + 1;
  renderExplorer();
  renderProjDirBar();
  queueSave();
  toast(`Created folder "${nm}"`);
}

async function createDirPrep(name, folderId){
  if (!PROJ || !PROJ.directory) return;
  const nm = String(name || '').trim() || 'New Prep';
  const fid = folderId || dirCurrentFolder || 'root';
  const freshOpt = plain(opt);
  QKEYS.forEach(k => { freshOpt[k] = DEF[k]; });
  const freshPrep = JSON.parse(JSON.stringify(PREP_DEF));
  freshPrep.on = true;
  canonClones(freshPrep); canonCloning(freshPrep);
  const p = {
    id: 'prep-' + newBlobId().slice(2),
    name: nm,
    folderId: fid,
    created: Date.now(),
    updated: Date.now(),
    archived: false,
    data: {
      runs: [],
      traces: [],
      gels: [],
      struct: null,
      ndSamples: [],
      assays: [],
      rawFiles: [],
      srcDiag: {},
      prep: freshPrep,
      curStep: 'construct',
      cur: 'overlay',
      opt: freshOpt
    }
  };
  PROJ.directory.preparations.push(p);
  dirTreeExpanded.add(fid);
  PROJ.editSeq = (PROJ.editSeq || 0) + 1;
  const curAct = PROJ.directory.preparations.find(x => x.id === PROJ.directory.activePrepId && !x.archived);
  if (!curAct) await switchActivePrep(p.id);
  renderExplorer();
  renderProjDirBar();
  queueSave();
  toast(`Created preparation "${nm}"`);
}

function moveDirItem(type, id, targetFolderId){
  if (!PROJ || !PROJ.directory) return false;
  const targetF = PROJ.directory.folders.find(f => f.id === targetFolderId);
  if (!targetF) return false;
  if (type === 'folder') {
    if (id === targetFolderId || id === 'root') return false;
    if (isFolderDescendant(targetFolderId, id)) {
      toast('Cannot move a folder into itself or one of its subfolders');
      return false;
    }
    const f = PROJ.directory.folders.find(x => x.id === id);
    if (!f) return false;
    f.parentId = targetFolderId;
    f.updated = Date.now();
  } else if (type === 'prep') {
    const p = PROJ.directory.preparations.find(x => x.id === id);
    if (!p) return false;
    p.folderId = targetFolderId;
    p.updated = Date.now();
  } else if (type === 'file') {
    const fl = PROJ.directory.files.find(x => x.id === id);
    if (!fl) return false;
    fl.folderId = targetFolderId;
    fl.updated = Date.now();
  }
  dirTreeExpanded.add(targetFolderId);
  PROJ.editSeq = (PROJ.editSeq || 0) + 1;
  renderProjDirBar();
  renderExplorer();
  queueSave();
  toast(`Moved to ${targetF.name}`);
  return true;
}

function duplicatePrep(prepId){
  if (!PROJ || !PROJ.directory) return;
  saveActivePrepState();
  const orig = PROJ.directory.preparations.find(x => x.id === prepId);
  if (!orig) return;
  const newId = 'prep-' + newBlobId().slice(2);
  const srcD = orig.data || { runs, traces, gels, struct, ndSamples, assays, rawFiles, srcDiag, prep, curStep, cur, opt: plain(opt) };
  const noId = (o, k) => { const c = plain(o); delete c[k]; return c; };
  const copyPrepObj = srcD.prep ? JSON.parse(JSON.stringify(srcD.prep)) : JSON.parse(JSON.stringify(PREP_DEF));
  if (copyPrepObj && copyPrepObj.cloning && Array.isArray(copyPrepObj.cloning.stages)) copyPrepObj.cloning.stages.forEach(s => { if (s && s.gel) { delete s.gel.imageId; delete s.gel.origImageId; delete s.gel.adjImage; } });
  const copyData = {
    runs: JSON.parse(JSON.stringify((srcD.runs || []).map(r => noId(r, 'blobId')))),
    traces: JSON.parse(JSON.stringify((srcD.traces || []).filter(t => !t.ex).map(t => noId(t, 'blobId')))),
    gels: JSON.parse(JSON.stringify((srcD.gels || []).map(g => packDirGel(g, true)))),
    struct: srcD.struct ? JSON.parse(JSON.stringify(noId(srcD.struct, 'blobId'))) : null,
    ndSamples: JSON.parse(JSON.stringify((srcD.ndSamples || []).map(n => noId(n, 'specId')))),
    assays: (srcD.assays || []).map(assayClone),
    rawFiles: (srcD.rawFiles || []).map(r => Object.assign({}, r)),
    srcDiag: srcD.srcDiag ? JSON.parse(JSON.stringify(srcD.srcDiag)) : {},
    prep: copyPrepObj,
    curStep: srcD.curStep || 'construct',
    cur: srcD.cur || 'overlay',
    opt: srcD.opt ? JSON.parse(JSON.stringify(plain(srcD.opt))) : plain(opt)
  };
  const copyPrep = {
    id: newId,
    name: `${orig.name} (Copy)`,
    folderId: orig.folderId,
    created: Date.now(),
    updated: Date.now(),
    archived: false,
    data: copyData
  };
  PROJ.directory.preparations.push(copyPrep);
  PROJ.editSeq = (PROJ.editSeq || 0) + 1;
  renderExplorer();
  renderProjDirBar();
  queueSave();
  toast(`Duplicated ${orig.name}`);
}

function renameDirItem(type, id, newName){
  if (!PROJ || !PROJ.directory) return;
  const nm = String(newName || '').trim();
  if (!nm) return;
  let it;
  if (type === 'folder') {
    it = PROJ.directory.folders.find(x => x.id === id);
    if (it && id === 'root') { PROJ.name = nm; const pn = $('#projName'); if (pn && pn !== document.activeElement) pn.value = nm; syncProjSum(); }
  } else if (type === 'prep') {
    it = PROJ.directory.preparations.find(x => x.id === id);
  } else if (type === 'file') {
    it = PROJ.directory.files.find(x => x.id === id);
  }
  if (!it) return;
  it.name = nm;
  it.updated = Date.now();
  PROJ.editSeq = (PROJ.editSeq || 0) + 1;
  renderExplorer();
  renderProjDirBar();
  queueSave();
  toast(`Renamed to "${nm}"`);
}

async function archiveDirItem(type, id){
  if (!PROJ || !PROJ.directory) return;
  let it;
  const now = Date.now();
  if (type === 'folder') {
    if (id === 'root') return;
    it = PROJ.directory.folders.find(x => x.id === id);
    if (it) {
      saveActivePrepState();
      it.archived = true;
      it.archivedAt = now;
      delete it.archivedWith;
      const archiveKids = pId => {
        PROJ.directory.folders.filter(f => f.parentId === pId).forEach(f => {
          if (!f.archived) { f.archived = true; f.archivedAt = now; f.archivedWith = id; }
          archiveKids(f.id);
        });
        PROJ.directory.preparations.filter(p => p.folderId === pId).forEach(p => {
          if (!p.archived) { p.archived = true; p.archivedAt = now; p.archivedWith = id; }
        });
        PROJ.directory.files.filter(f => f.folderId === pId).forEach(f => {
          if (!f.archived) { f.archived = true; f.archivedAt = now; f.archivedWith = id; }
        });
      };
      archiveKids(id);
      if (dirCurrentFolder === id || isFolderDescendant(dirCurrentFolder, id)) dirCurrentFolder = 'root';
      const curP = PROJ.directory.preparations.find(p => p.id === PROJ.directory.activePrepId);
      if (curP && curP.archived) {
        const alt = PROJ.directory.preparations.find(p => !p.archived);
        if (alt) await switchActivePrep(alt.id);
        else { PROJ.directory.activePrepId = ''; wfSel = null; resetWorkspace(); renderList(); syncControls(); render(); applyProjUI(); }
      }
    }
  } else if (type === 'prep') {
    it = PROJ.directory.preparations.find(x => x.id === id);
    if (it) {
      if (PROJ.directory.activePrepId === id) saveActivePrepState();
      it.archived = true;
      it.archivedAt = now;
      delete it.archivedWith;
    }
    if (PROJ.directory.activePrepId === id) {
      const alt = PROJ.directory.preparations.find(p => !p.archived);
      if (alt) await switchActivePrep(alt.id);
      else { PROJ.directory.activePrepId = ''; wfSel = null; resetWorkspace(); renderList(); syncControls(); render(); applyProjUI(); }
    }
  } else if (type === 'file') {
    it = PROJ.directory.files.find(x => x.id === id);
    if (it) {
      it.archived = true;
      it.archivedAt = now;
      delete it.archivedWith;
    }
  }
  PROJ.editSeq = (PROJ.editSeq || 0) + 1;
  renderExplorer();
  renderProjDirBar();
  queueSave();
  if (it) toast(`Archived "${it.name}"`);
}

async function restoreDirItem(type, id){
  if (!PROJ || !PROJ.directory) return;
  let it;
  if (type === 'folder') {
    it = PROJ.directory.folders.find(x => x.id === id);
    if (it) {
      it.archived = false;
      delete it.archivedWith;
      const par = PROJ.directory.folders.find(f => f.id === it.parentId);
      if (!par || par.archived) it.parentId = 'root';
      PROJ.directory.folders.filter(f => f.archivedWith === id).forEach(f => { f.archived = false; delete f.archivedWith; });
      PROJ.directory.preparations.filter(p => p.archivedWith === id).forEach(p => { p.archived = false; delete p.archivedWith; });
      PROJ.directory.files.filter(f => f.archivedWith === id).forEach(f => { f.archived = false; delete f.archivedWith; });
      if (!PROJ.directory.activePrepId || !PROJ.directory.preparations.some(p => p.id === PROJ.directory.activePrepId && !p.archived)) {
        const firstRestored = PROJ.directory.preparations.find(p => !p.archived);
        if (firstRestored) await switchActivePrep(firstRestored.id);
      }
    }
  } else if (type === 'prep') {
    it = PROJ.directory.preparations.find(x => x.id === id);
    if (it) {
      it.archived = false;
      delete it.archivedWith;
      const par = PROJ.directory.folders.find(f => f.id === it.folderId);
      if (!par || par.archived) it.folderId = 'root';
      if (!PROJ.directory.activePrepId || !PROJ.directory.preparations.some(p => p.id === PROJ.directory.activePrepId && !p.archived)) {
        await switchActivePrep(it.id);
      }
    }
  } else if (type === 'file') {
    it = PROJ.directory.files.find(x => x.id === id);
    if (it) {
      it.archived = false;
      delete it.archivedWith;
      const par = PROJ.directory.folders.find(f => f.id === it.folderId);
      if (!par || par.archived) it.folderId = 'root';
    }
  }
  PROJ.editSeq = (PROJ.editSeq || 0) + 1;
  renderExplorer();
  renderProjDirBar();
  queueSave();
  if (it) toast(`Restored "${it.name}"`);
}

let dirDelArm = '', dirDelAt = 0;
function deleteDirItemPerm(type, id){
  if (!PROJ || !PROJ.directory) return;
  if (type === 'folder') {
    if (id === 'root') return;
    const f = PROJ.directory.folders.find(x => x.id === id);
    if (!f || !f.archived) return;
    const ids = new Set([id]);
    const collect = pId => { PROJ.directory.folders.filter(x => x.parentId === pId).forEach(x => { if (!ids.has(x.id)) { ids.add(x.id); collect(x.id); } }); };
    collect(id);
    PROJ.directory.folders = PROJ.directory.folders.filter(x => !ids.has(x.id));
    PROJ.directory.preparations = PROJ.directory.preparations.filter(p => !ids.has(p.folderId));
    PROJ.directory.files = PROJ.directory.files.filter(fl => !ids.has(fl.folderId));
  } else if (type === 'prep') {
    const p = PROJ.directory.preparations.find(x => x.id === id);
    if (!p || !p.archived) return;
    PROJ.directory.preparations = PROJ.directory.preparations.filter(x => x.id !== id);
  } else if (type === 'file') {
    const fl = PROJ.directory.files.find(x => x.id === id);
    if (!fl || !fl.archived) return;
    PROJ.directory.files = PROJ.directory.files.filter(x => x.id !== id);
  }
  PROJ.editSeq = (PROJ.editSeq || 0) + 1;
  renderExplorer();
  renderProjDirBar();
  queueSave();
  toast('Item deleted permanently');
}

function renderProjDirBar(){
  const el = $('#projDirCrumbs');
  if (!el) return;
  if (!PROJ || !PROJ.directory) { el.innerHTML = ''; return; }
  const livePreps = PROJ.directory.preparations.filter(p => !p.archived);
  const curP = livePreps.find(p => p.id === PROJ.directory.activePrepId);
  const pName = curP ? curP.name : 'No active prep';
  const fPath = [];
  if (curP && curP.folderId && curP.folderId !== 'root') {
    let cf = PROJ.directory.folders.find(x => x.id === curP.folderId);
    const seen = new Set();
    while (cf && cf.id !== 'root' && !seen.has(cf.id)) {
      seen.add(cf.id);
      fPath.unshift(cf);
      cf = PROJ.directory.folders.find(x => x.id === cf.parentId);
    }
  }
  const fIco = `<svg width="13" height="13" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;margin-right:3px"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h4.1c.4 0 .78.16 1.06.44L10.2 5H16.5A1.5 1.5 0 0 1 18 6.5v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 2 14.5v-10Z" fill="currentColor" fill-opacity=".15"/></svg>`;
  const pIco = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-2px;margin-right:3px"><path d="M6 2h4M6.5 2v4.2L3.2 12.2A1.4 1.4 0 0 0 4.4 14h7.2a1.4 1.4 0 0 0 1.2-1.8L9.5 6.2V2"/><path d="M4.8 10.5h6.4"/></svg>`;
  const fCrumbs = fPath.length
    ? fPath.map((f, idx) => `<span class="dir-bar-crumb" data-dir-jump="${esc(f.id)}">${idx === 0 ? fIco : ''}${esc(f.name)}</span>`).join(' <span class="crumb-sep">/</span> ')
    : `<span class="dir-bar-crumb" data-dir-jump="root">${fIco}Top level</span>`;
  /* #1826: one word for the top folder everywhere ("Top level", as on Home), no emoji (they render differently on every system and
     screen readers read "test tube"), and no preparation crumb while the project has only one, so a new project shows no name the user never typed */
  let prepCrumb = livePreps.length > 1 ? `<span class="dir-bar-crumb active-prep">${pIco}${esc(pName)}</span>` : '';
  if (livePreps.length > 1) {
    const counts = {}; livePreps.forEach(p => { counts[p.name] = (counts[p.name] || 0) + 1; });
    const opts = livePreps.map(p => {
      let lab = p.name;
      if (counts[p.name] > 1) {
        const f = p.folderId && p.folderId !== 'root' ? PROJ.directory.folders.find(x => x.id === p.folderId) : null;
        lab = `${p.name} (${f ? f.name : 'Top level'})`;
      }
      return `<option value="${esc(p.id)}"${curP && p.id === curP.id ? ' selected' : ''}>${esc(lab)}</option>`;
    }).join('');
    prepCrumb = `<span class="dir-bar-crumb active-prep">${pIco}<select class="crumb-prep-sel" aria-label="Active preparation">${opts}</select></span>`;
  }
  el.innerHTML = prepCrumb ? `${fCrumbs} <span class="crumb-sep">/</span> ${prepCrumb}` : fCrumbs;
  document.title = `${(PROJ && PROJ.name) || 'Project'} - Protein Purification Bench`;
}

function summarizePrepWorkspace(nGels){
  const nR = runs.length, nG = nGels != null ? nGels : gels.length, nT = traces.filter(t => !t.ex && !t.overlayShared).length, nN = ndSamples.length, nA = assays.length;
  if (!nR && !nG && !nT && !nN && !nA && !hasTxt(prep && prep.name) && !hasTxt(opt.protSeq)) return 'Empty';
  const rows = sumRows(), disp = sumDisplay(rows);
  let lastMg = null, lastArea = null;
  for (let i = disp.length - 1; i >= 0; i--) {
    const d = disp[i], m = d.man || d.conc ? d.mg : (d.run ? (rows.mgOf(d.run) ?? d.run.p.mg ?? (d.run.nd && d.run.nd.mg)) : null);
    if (m > 0) { lastMg = m; break; }
  }
  if (!(lastMg > 0)) {
    for (let i = rows.length - 1; i >= 0; i--) { if (rows[i].p && rows[i].p.area > 0) { lastArea = rows[i].p.area; break; } }
  }
  const cL = prep && prep.on ? numOr(prep.cultureL, 0) : 0, parts = [];
  if (nR) parts.push(`${nR} run${nR === 1 ? '' : 's'}`);
  else if (nG) parts.push(`${nG} gel${nG === 1 ? '' : 's'}`);
  else if (nT) parts.push(`${nT} trace${nT === 1 ? '' : 's'}`);
  if (lastMg > 0) parts.push(`${sig2(lastMg)} mg${cL > 0 ? ` (${sig2(lastMg / cL)} mg/L)` : ''}`);
  else if (lastArea > 0) parts.push(`pooled (${fmtAuto(lastArea)} mAU·mL)`);
  return parts.length ? parts.join(' · ') : 'In progress';
}

function prepDirSummary(item, dir){
  if (!item || item.itemType !== 'prep') return '—';
  if (item.id === dir.activePrepId) return summarizePrepWorkspace(gels.length);
  const d = item.data;
  if (!d || typeof d !== 'object') return 'Empty';
  const sR = runs, sT = traces, sG = gels, sN = ndSamples, sA = assays, sP = prep, sOpt = plain(opt);
  try {
    const isLive = Array.isArray(d.runs) && d.runs.every(r => r && Object.prototype.hasOwnProperty.call(r, 'secAuto')) && Array.isArray(d.ndSamples);
    if (isLive) {
      runs = d.runs; traces = d.traces || []; gels = []; ndSamples = d.ndSamples; assays = d.assays || [];
      prep = Object.assign({on: true}, d.prep || {});
      if (d.opt) { Object.keys(opt).forEach(k => delete opt[k]); Object.assign(opt, JSON.parse(JSON.stringify(DEF)), d.opt); }
      return summarizePrepWorkspace((d.gels || []).length);
    }
    const md = migrateProject(Object.assign({app: 'HPLC Figure Bench'}, d));
    runs = md.runs.map(r => makeRun(r)); traces = md.traces || []; gels = []; ndSamples = md.nanodrop || []; assays = md.assays || [];
    prep = Object.assign({on: true}, md.prep || {});
    if (md.opt) { Object.keys(opt).forEach(k => delete opt[k]); Object.assign(opt, JSON.parse(JSON.stringify(DEF)), md.opt); }
    return summarizePrepWorkspace((md.gels || []).length);
  } finally {
    runs = sR; traces = sT; gels = sG; ndSamples = sN; assays = sA; prep = sP;
    Object.keys(opt).forEach(k => delete opt[k]); Object.assign(opt, sOpt);
  }
}

const DIR_ICONS = {
  folder: '<svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M1.5 2A1.5 1.5 0 0 0 0 3.5v9A1.5 1.5 0 0 0 1.5 14h13a1.5 1.5 0 0 0 1.5-1.5v-7A1.5 1.5 0 0 0 14.5 4H7.414l-1.707-1.707A1 1 0 0 0 5 2H1.5z"/></svg>',
  prep: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2h4M6.5 2v4.2L3.2 12.2A1.4 1.4 0 0 0 4.4 14h7.2a1.4 1.4 0 0 0 1.2-1.8L9.5 6.2V2"/><path d="M4.8 10.5h6.4"/></svg>',
  file: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 1.8h5.2L13 5.6v8.6H4z"/><path d="M9.2 1.8v3.8H13"/></svg>',
  trash: '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4"/></svg>'
};
function renderExplorer(){
  if (!PROJ || !PROJ.directory) return;
  const dir = PROJ.directory;
  if (dirCurrentFolder !== 'root' && !dir.folders.some(f => !f.archived && f.id === dirCurrentFolder)) dirCurrentFolder = 'root';
  dir.currentFolderId = dirCurrentFolder;

  // Breadcrumbs
  const bcEl = $('#dirBreadcrumbs');
  if (dirShowArchive) {
    bcEl.innerHTML = `<span class="crumb-sep dir-ico">${DIR_ICONS.trash}</span> <strong>Archive / Recycle Bin</strong>`;
  } else {
    const pathList = [];
    let curF = dir.folders.find(f => f.id === dirCurrentFolder);
    const seen = new Set();
    while (curF && !seen.has(curF.id)) {
      seen.add(curF.id);
      pathList.unshift(curF);
      curF = dir.folders.find(f => f.id === curF.parentId);
    }
    if (!pathList.length || pathList[0].id !== 'root') {
      const rootF = dir.folders.find(f => f.id === 'root');
      if (rootF && !pathList.some(p => p.id === 'root')) pathList.unshift(rootF);
    }
    bcEl.innerHTML = pathList.map((f, i) => `<button type="button" class="btn quiet dir-crumb" data-crumb-id="${esc(f.id)}">${esc(String(f.name || ''))}</button>${i < pathList.length - 1 ? '<span class="crumb-sep">/</span>' : ''}`).join(' ');
  }

  // Tree Navigation
  const treeEl = $('#dirTree');
  const buildTree = (pId, depth) => {
    const subFs = dir.folders.filter(f => !f.archived && f.id !== 'root' && (f.parentId === pId || (pId === 'root' && !f.parentId)));
    const subPreps = dir.preparations.filter(p => !p.archived && p.folderId === pId);
    let html = '';
    subFs.forEach(f => {
      const isExpanded = dirTreeExpanded.has(f.id);
      const isCur = f.id === dirCurrentFolder && !dirShowArchive;
      const hasKids = dir.folders.some(x => !x.archived && x.parentId === f.id) || dir.preparations.some(x => !x.archived && x.folderId === f.id);
      html += `<div class="dir-tree-node ${isCur ? 'active' : ''}" style="padding-left:${depth * 14 + 6}px" data-folder-id="${esc(f.id)}" data-dir-type="folder" data-dir-id="${esc(f.id)}" draggable="${f.id !== 'root'}">`;
      html += `<span class="dir-tree-toggle" data-tree-toggle="${esc(f.id)}">${hasKids ? (isExpanded ? '▾' : '▸') : '•'}</span>`;
      html += `<span class="dir-ico">${DIR_ICONS.folder}</span> <span class="dir-tree-name">${esc(String(f.name || ''))}</span>`;
      html += `</div>`;
      if (isExpanded) {
        html += buildTree(f.id, depth + 1);
      }
    });
    subPreps.forEach(p => {
      const isCurPrep = p.id === dir.activePrepId;
      html += `<div class="dir-tree-node ${isCurPrep ? 'active-prep' : ''}" style="padding-left:${depth * 14 + 18}px" data-dir-type="prep" data-dir-id="${esc(p.id)}" draggable="true">`;
      html += `<span class="dir-ico">${DIR_ICONS.prep}</span> <span class="dir-tree-name">${esc(String(p.name || ''))}</span>${isCurPrep ? ' <span class="dir-badge">Active</span>' : ''}`;
      html += `</div>`;
    });
    return html;
  };
  const rootFolder = dir.folders.find(f => f.id === 'root') || { id: 'root', name: PROJ.name || 'Project' };
  let treeHtml = `<div class="dir-tree-node ${dirCurrentFolder === 'root' && !dirShowArchive ? 'active' : ''}" data-folder-id="root" data-dir-type="folder" data-dir-id="root">`;
  treeHtml += `<span class="dir-tree-toggle" data-tree-toggle="root">${dirTreeExpanded.has('root') ? '▾' : '▸'}</span><span class="dir-ico">${DIR_ICONS.folder}</span> <span class="dir-tree-name">${esc(String(rootFolder.name || ''))}</span></div>`;
  if (dirTreeExpanded.has('root')) {
    treeHtml += buildTree('root', 1);
  }
  treeEl.innerHTML = treeHtml;

  // Folder Contents
  let items = [];
  if (dirShowArchive) {
    const archFs = dir.folders.filter(f => f.archived && f.id !== 'root').map(f => Object.assign({}, f, { itemType: 'folder' }));
    const archPs = dir.preparations.filter(p => p.archived).map(p => Object.assign({}, p, { itemType: 'prep' }));
    const archFls = dir.files.filter(f => f.archived).map(f => Object.assign({}, f, { itemType: 'file' }));
    items = [...archFs, ...archPs, ...archFls];
  } else {
    let rawFs = dir.folders.filter(f => !f.archived && f.parentId === dirCurrentFolder && f.id !== 'root').map(f => Object.assign({}, f, { itemType: 'folder' }));
    let rawPs = dir.preparations.filter(p => !p.archived && p.folderId === dirCurrentFolder).map(p => Object.assign({}, p, { itemType: 'prep' }));
    let rawFls = dir.files.filter(f => !f.archived && f.folderId === dirCurrentFolder).map(f => Object.assign({}, f, { itemType: 'file' }));
    if (dirSearchTerm) {
      const q = dirSearchTerm.toLowerCase();
      rawFs = dir.folders.filter(f => !f.archived && f.id !== 'root' && String(f.name || '').toLowerCase().includes(q)).map(f => Object.assign({}, f, { itemType: 'folder' }));
      rawPs = dir.preparations.filter(p => !p.archived && String(p.name || '').toLowerCase().includes(q)).map(p => Object.assign({}, p, { itemType: 'prep' }));
      rawFls = dir.files.filter(f => !f.archived && String(f.name || '').toLowerCase().includes(q)).map(f => Object.assign({}, f, { itemType: 'file' }));
    }
    items = [...rawFs, ...rawPs, ...rawFls];
  }

  // Sorting
  items.sort((a, b) => {
    const an = String(a.name || ''), bn = String(b.name || '');
    if (dirSortBy === 'type') {
      const rank = { folder: 1, prep: 2, file: 3 };
      if (rank[a.itemType] !== rank[b.itemType]) return rank[a.itemType] - rank[b.itemType];
      return an.localeCompare(bn, undefined, { sensitivity: 'base' });
    }
    if (dirSortBy === 'name-asc') return an.localeCompare(bn, undefined, { sensitivity: 'base' });
    if (dirSortBy === 'name-desc') return bn.localeCompare(an, undefined, { sensitivity: 'base' });
    if (dirSortBy === 'date-desc') return (b.updated || b.created || 0) - (a.updated || a.created || 0);
    if (dirSortBy === 'date-asc') return (a.updated || a.created || 0) - (b.updated || b.created || 0);
    return 0;
  });

  const contentEl = $('#dirContent');
  contentEl.className = `dir-content dir-${dirViewMode}`;

  const fileStatusInfo = item => {
    if (item.itemType !== 'file') return {badge: '', hollow: false};
    const hollow = !(item._f instanceof Blob) && !item.blobId && !item._dataUrl && !item.dataUrl;
    if (hollow) return {badge: ' <span class="status-badge st-review">Not in .json (&gt;5 MB)</span>', hollow: true};
    if (item.localOnly || (item.size || 0) > 5242880) return {badge: ' <span class="status-badge st-review">Browser only (&gt;5 MB)</span>', hollow: false};
    return {badge: '', hollow: false};
  };
  if (!items.length) {
    contentEl.innerHTML = `<p class="empty-p" style="padding:24px;text-align:center">${dirShowArchive ? 'No archived items in this project.' : dirSearchTerm ? 'No items match your search.' : 'This folder is empty. Create a folder, preparation, or upload a file above.'}</p>`;
  } else if (dirViewMode === 'grid') {
    contentEl.innerHTML = items.map(item => {
      const icon = item.itemType === 'folder' ? DIR_ICONS.folder : item.itemType === 'prep' ? DIR_ICONS.prep : DIR_ICONS.file;
      const isCurPrep = item.itemType === 'prep' && item.id === dir.activePrepId;
      const typeLabel = item.itemType === 'folder' ? 'Folder' : item.itemType === 'prep' ? 'Preparation' : 'File';
      const fsInfo = fileStatusInfo(item);
      const sumTxt = item.itemType === 'prep' ? prepDirSummary(item, dir) : '';
      const nm = String(item.name || '');
      return `<div class="dir-card ${isCurPrep ? 'active-prep' : ''}" draggable="true" data-dir-type="${esc(item.itemType)}" data-dir-id="${esc(item.id)}" data-dir-name="${esc(nm)}" ${item.itemType === 'folder' ? `data-folder-id="${esc(item.id)}"` : ''}>
        <div class="dir-card-icon">${icon}</div>
        <div class="dir-card-name" title="${esc(nm)}">${esc(nm)}${isCurPrep ? ' <span class="dir-badge">Active</span>' : ''}${fsInfo.badge}</div>
        <div class="dir-card-meta">${typeLabel}${sumTxt ? ' · ' + esc(sumTxt) : ''}</div>
        <div class="dir-card-acts">
          <button type="button" class="mini" data-dir-open="${esc(item.id)}" data-dir-type="${esc(item.itemType)}"${fsInfo.hollow ? ' disabled title="Files over 5 MB are not embedded in .json exports"' : ''}>Open</button>
          ${item.itemType === 'prep' && !dirShowArchive ? `<button type="button" class="mini" data-dir-dup="${esc(item.id)}">Duplicate</button>` : ''}
          ${!dirShowArchive ? `
            <button type="button" class="mini" data-dir-rename="${esc(item.id)}" data-dir-type="${esc(item.itemType)}">Rename</button>
            <button type="button" class="mini" data-dir-move="${esc(item.id)}" data-dir-type="${esc(item.itemType)}">Move</button>
            <button type="button" class="mini danger" data-dir-archive="${esc(item.id)}" data-dir-type="${esc(item.itemType)}">Archive</button>
          ` : `
            <button type="button" class="mini" data-dir-restore="${esc(item.id)}" data-dir-type="${esc(item.itemType)}">Restore</button>
            <button type="button" class="mini danger" data-dir-del-perm="${esc(item.id)}" data-dir-type="${esc(item.itemType)}">Delete</button>
          `}
        </div>
      </div>`;
    }).join('');
  } else {
    // List view table
    contentEl.innerHTML = `<table>
      <thead>
        <tr><th>Name</th><th>Type</th><th>Summary</th><th>Modified</th><th style="text-align:right">Actions</th></tr>
      </thead>
      <tbody>
        ${items.map(item => {
          const icon = item.itemType === 'folder' ? DIR_ICONS.folder : item.itemType === 'prep' ? DIR_ICONS.prep : DIR_ICONS.file;
          const isCurPrep = item.itemType === 'prep' && item.id === dir.activePrepId;
          const typeLabel = item.itemType === 'folder' ? 'Folder' : item.itemType === 'prep' ? 'Preparation' : 'File';
          const fsInfo = fileStatusInfo(item);
          const sumTxt = item.itemType === 'prep' ? prepDirSummary(item, dir) : (item.itemType === 'file' && item.size ? fmtSize(item.size) : '—');
          const nm = String(item.name || '');
          return `<tr class="dir-row ${isCurPrep ? 'active-prep' : ''}" draggable="true" data-dir-type="${esc(item.itemType)}" data-dir-id="${esc(item.id)}" data-dir-name="${esc(nm)}" ${item.itemType === 'folder' ? `data-folder-id="${esc(item.id)}"` : ''}>
            <td><div class="dir-name-cell"><span class="dir-ico">${icon}</span> <span>${esc(nm)}</span>${isCurPrep ? ' <span class="dir-badge">Active</span>' : ''}${fsInfo.badge}</div></td>
            <td>${typeLabel}</td>
            <td class="dir-summary-cell">${esc(sumTxt)}</td>
            <td>${fmtWhen(item.updated || item.created)}</td>
            <td>
              <div class="dir-acts-cell">
                <button type="button" class="mini" data-dir-open="${esc(item.id)}" data-dir-type="${esc(item.itemType)}"${fsInfo.hollow ? ' disabled title="Files over 5 MB are not embedded in .json exports"' : ''}>Open</button>
                ${item.itemType === 'prep' && !dirShowArchive ? `<button type="button" class="mini" data-dir-dup="${esc(item.id)}">Duplicate</button>` : ''}
                ${!dirShowArchive ? `
                  <button type="button" class="mini" data-dir-rename="${esc(item.id)}" data-dir-type="${esc(item.itemType)}">Rename</button>
                  <button type="button" class="mini" data-dir-move="${esc(item.id)}" data-dir-type="${esc(item.itemType)}">Move</button>
                  <button type="button" class="mini danger" data-dir-archive="${esc(item.id)}" data-dir-type="${esc(item.itemType)}">Archive</button>
                ` : `
                  <button type="button" class="mini" data-dir-restore="${esc(item.id)}" data-dir-type="${esc(item.itemType)}">Restore</button>
                  <button type="button" class="mini danger" data-dir-del-perm="${esc(item.id)}" data-dir-type="${esc(item.itemType)}">Delete</button>
                `}
              </div>
            </td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>`;
  }

  // Status bar
  $('#dirStatusCount').textContent = `${items.length} item${items.length === 1 ? '' : 's'}`;
  const curP = dir.preparations.find(p => p.id === dir.activePrepId);
  $('#dirStatusActive').textContent = curP ? `Active: ${String(curP.name || '')}` : '';

  // Drag-and-drop setup
  contentEl.querySelectorAll('[draggable="true"]').forEach(el => {
    el.addEventListener('dragstart', e => {
      e.dataTransfer.setData('application/json', JSON.stringify({
        type: el.dataset.dirType,
        id: el.dataset.dirId
      }));
    });
  });
  treeEl.querySelectorAll('[draggable="true"]').forEach(el => {
    el.addEventListener('dragstart', e => {
      e.dataTransfer.setData('application/json', JSON.stringify({
        type: el.dataset.dirType,
        id: el.dataset.dirId
      }));
    });
  });
  const dropTargets = [...contentEl.querySelectorAll('[data-folder-id]'), ...treeEl.querySelectorAll('[data-folder-id]')];
  dropTargets.forEach(el => {
    el.addEventListener('dragover', e => {
      e.preventDefault();
      el.classList.add('dir-drag-over');
    });
    el.addEventListener('dragleave', () => {
      el.classList.remove('dir-drag-over');
    });
    el.addEventListener('drop', e => {
      e.preventDefault();
      el.classList.remove('dir-drag-over');
      try {
        const d = JSON.parse(e.dataTransfer.getData('application/json'));
        if (d && d.type && d.id) {
          moveDirItem(d.type, d.id, el.dataset.folderId);
        }
      } catch (err) {}
    });
  });
}

$('#openDirBtn').addEventListener('click', () => {
  if (!PROJ) return;
  if (!PROJ.directory) initProjectDirectory(PROJ);
  const curP = PROJ.directory.preparations.find(p => p.id === PROJ.directory.activePrepId);
  dirCurrentFolder = (curP && curP.folderId) ? curP.folderId : 'root';
  dirShowArchive = false;
  dirSearchTerm = '';
  $('#dirSearch').value = '';
  renderExplorer();
  $('#projExplorerModal').showModal();
});
$('#projDirCrumbs').addEventListener('click', e => {
  if (e.target.closest('.crumb-prep-sel')) return;
  if (!PROJ) return;
  if (!PROJ.directory) initProjectDirectory(PROJ);
  const jmp = e.target.closest('[data-dir-jump]');
  if (jmp) {
    dirCurrentFolder = jmp.dataset.dirJump || 'root';
  } else {
    const curP = PROJ.directory.preparations.find(p => p.id === PROJ.directory.activePrepId);
    dirCurrentFolder = (curP && curP.folderId) ? curP.folderId : 'root';
  }
  dirShowArchive = false;
  dirSearchTerm = '';
  $('#dirSearch').value = '';
  renderExplorer();
  $('#projExplorerModal').showModal();
});
$('#projDirCrumbs').addEventListener('change', e => {
  const sel = e.target.closest('.crumb-prep-sel');
  if (sel && sel.value) switchActivePrep(sel.value);
});
$('#projExplorerClose').addEventListener('click', () => $('#projExplorerModal').close());

$('#dirGoUp').addEventListener('click', () => {
  if (!PROJ || !PROJ.directory || dirCurrentFolder === 'root') return;
  const f = PROJ.directory.folders.find(x => x.id === dirCurrentFolder);
  dirCurrentFolder = (f && f.parentId) || 'root';
  renderExplorer();
});

$('#dirBreadcrumbs').addEventListener('click', e => {
  const btn = e.target.closest('[data-crumb-id]');
  if (btn) {
    dirCurrentFolder = btn.dataset.crumbId;
    dirShowArchive = false;
    renderExplorer();
  }
});

$('#dirTree').addEventListener('click', async e => {
  const toggle = e.target.closest('[data-tree-toggle]');
  if (toggle) {
    e.stopPropagation();
    const id = toggle.dataset.treeToggle;
    if (dirTreeExpanded.has(id)) dirTreeExpanded.delete(id);
    else dirTreeExpanded.add(id);
    renderExplorer();
    return;
  }
  const node = e.target.closest('.dir-tree-node');
  if (node) {
    if (node.dataset.dirType === 'folder') {
      dirCurrentFolder = node.dataset.folderId;
      dirShowArchive = false;
      renderExplorer();
    } else if (node.dataset.dirType === 'prep') {
      await switchActivePrep(node.dataset.dirId);
      $('#projExplorerModal').close();
    }
  }
});

$('#dirContent').addEventListener('click', async e => {
  const op = e.target.closest('[data-dir-open]');
  if (op) {
    if (op.disabled) return;
    const id = op.dataset.dirOpen, typ = op.dataset.dirType;
    if (typ === 'folder') {
      dirCurrentFolder = id;
      dirShowArchive = false;
      renderExplorer();
    } else if (typ === 'prep') {
      await switchActivePrep(id);
      $('#projExplorerModal').close();
    } else if (typ === 'file') {
      const fl = (PROJ.directory.files || []).find(f => f.id === id);
      if (fl) {
        try {
          let b = fl._f instanceof Blob ? fl._f : null;
          if (!b && fl.blobId) {
            if (STORE.mode === 'local') b = await getLocalBlob(fl.blobId);
            else if (STORE.mode === 'cloud') { const rs = await fetch('/_blob/' + fl.blobId); if (rs.ok) b = await rs.blob(); }
          }
          if (!b && (fl._dataUrl || fl.dataUrl)) b = dataUrlToBlob(fl._dataUrl || fl.dataUrl);
          if (!b) throw new Error('missing');
          const url = URL.createObjectURL(b), a = document.createElement('a');
          a.href = url; a.download = fl.name; document.body.appendChild(a); a.click(); a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 4000);
        } catch (err) { toast(`Could not read ${fl.name}`); }
      }
    }
    return;
  }
  const dup = e.target.closest('[data-dir-dup]');
  if (dup) {
    duplicatePrep(dup.dataset.dirDup);
    return;
  }
  const ren = e.target.closest('[data-dir-rename]');
  if (ren) {
    const id = ren.dataset.dirRename, typ = ren.dataset.dirType;
    const it = typ === 'folder' ? PROJ.directory.folders.find(x => x.id === id) : typ === 'prep' ? PROJ.directory.preparations.find(x => x.id === id) : PROJ.directory.files.find(x => x.id === id);
    if (!it) return;
    dirPromptAction = { action: 'rename', type: typ, id };
    $('#dirPromptTitle').textContent = `Rename ${typ === 'folder' ? 'Folder' : typ === 'prep' ? 'Preparation' : 'File'}`;
    $('#dirPromptInput').value = it.name;
    $('#dirPromptModal').showModal();
    $('#dirPromptInput').select();
    return;
  }
  const mv = e.target.closest('[data-dir-move]');
  if (mv) {
    const id = mv.dataset.dirMove, typ = mv.dataset.dirType;
    const it = typ === 'folder' ? PROJ.directory.folders.find(x => x.id === id) : typ === 'prep' ? PROJ.directory.preparations.find(x => x.id === id) : PROJ.directory.files.find(x => x.id === id);
    if (!it) return;
    dirMoveTarget = { type: typ, id };
    $('#dirMoveTitle').textContent = `Move "${it.name}" to folder`;
    const sel = $('#dirMoveSelect');
    sel.innerHTML = '';
    const validFs = (PROJ.directory.folders || []).filter(f => !f.archived && !(typ === 'folder' && (f.id === id || isFolderDescendant(f.id, id))));
    validFs.forEach(f => {
      const optEl = document.createElement('option');
      optEl.value = f.id;
      optEl.textContent = f.name;
      sel.appendChild(optEl);
    });
    $('#dirMoveModal').showModal();
    return;
  }
  const arch = e.target.closest('[data-dir-archive]');
  if (arch) {
    await archiveDirItem(arch.dataset.dirType, arch.dataset.dirArchive);
    return;
  }
  const rest = e.target.closest('[data-dir-restore]');
  if (rest) {
    await restoreDirItem(rest.dataset.dirType, rest.dataset.dirRestore);
    return;
  }
  const delP = e.target.closest('[data-dir-del-perm]');
  if (delP) {
    /* arm twice, as the home list does (#1822): one misclick beside Restore must not destroy a folder or preparation for good */
    const id = delP.dataset.dirDelPerm;
    if (dirDelArm !== id || Date.now() - dirDelAt < 600) { if (dirDelArm !== id) { dirDelArm = id; dirDelAt = Date.now(); } delP.textContent = 'Delete? Click again'; setTimeout(() => { if (dirDelArm === id) { dirDelArm = ''; if (delP.isConnected) delP.textContent = 'Delete'; } }, 4000); return; }
    dirDelArm = ''; deleteDirItemPerm(delP.dataset.dirType, id);
    return;
  }
});

$('#dirNewFolder').addEventListener('click', () => {
  dirPromptAction = { action: 'new-folder' };
  $('#dirPromptTitle').textContent = 'New folder';
  $('#dirPromptInput').value = 'New folder';
  $('#dirPromptModal').showModal();
  $('#dirPromptInput').select();
});

$('#dirNewPrep').addEventListener('click', () => {
  dirPromptAction = { action: 'new-prep' };
  $('#dirPromptTitle').textContent = 'New protein preparation';
  $('#dirPromptInput').value = 'New Prep';
  $('#dirPromptModal').showModal();
  $('#dirPromptInput').select();
});

$('#dirUploadFile').addEventListener('click', () => $('#dirFileInput').click());
$('#dirFileInput').addEventListener('change', async e => {
  const fs = Array.from(e.target.files || []);
  e.target.value = '';
  if (!fs.length || !PROJ || !PROJ.directory) return;
  const bigNames = [];
  for (const f of fs) {
    let dUrl = '';
    const over5mb = (f.size || 0) > 5242880;
    if (!over5mb) { try { dUrl = await blobToDataUrl(f); } catch (err) {} }
    else bigNames.push(f.name);
    PROJ.directory.files.push({
      id: 'file-' + newBlobId().slice(2),
      name: f.name,
      size: f.size,
      type: f.type || '',
      mod: f.lastModified || 0,
      time: Date.now(),
      folderId: dirCurrentFolder,
      archived: false,
      localOnly: over5mb,
      _f: f,
      _dataUrl: dUrl
    });
  }
  PROJ.editSeq = (PROJ.editSeq || 0) + 1;
  renderExplorer();
  queueSave();
  if (bigNames.length) toast(`Added ${bigNames.join(', ')} (stored in this browser only; files over 5 MB are not embedded in .json exports)`);
  else toast(`Added ${fs.length} file attachment${fs.length === 1 ? '' : 's'}`);
});

$('#dirViewList').addEventListener('click', () => {
  dirViewMode = 'list';
  $('#dirViewList').setAttribute('aria-pressed', 'true');
  $('#dirViewGrid').setAttribute('aria-pressed', 'false');
  renderExplorer();
});

$('#dirViewGrid').addEventListener('click', () => {
  dirViewMode = 'grid';
  $('#dirViewList').setAttribute('aria-pressed', 'false');
  $('#dirViewGrid').setAttribute('aria-pressed', 'true');
  renderExplorer();
});

$('#dirSort').addEventListener('change', e => {
  dirSortBy = e.target.value;
  renderExplorer();
});

$('#dirToggleArchive').addEventListener('click', () => {
  dirShowArchive = !dirShowArchive;
  $('#dirToggleArchive').innerHTML = (dirShowArchive ? DIR_ICONS.folder + ' Folders' : DIR_ICONS.trash + ' Archive');
  $('#dirToggleArchive').classList.toggle('primary', dirShowArchive);
  renderExplorer();
});

$('#dirSearch').addEventListener('input', e => {
  dirSearchTerm = e.target.value.trim();
  renderExplorer();
});

$('#dirPromptForm').addEventListener('submit', async e => {
  e.preventDefault();
  const val = $('#dirPromptInput').value.trim();
  $('#dirPromptModal').close();
  if (!dirPromptAction) return;
  if (dirPromptAction.action === 'new-folder') {
    createDirFolder(val, dirCurrentFolder);
  } else if (dirPromptAction.action === 'new-prep') {
    await createDirPrep(val, dirCurrentFolder);
  } else if (dirPromptAction.action === 'rename') {
    renameDirItem(dirPromptAction.type, dirPromptAction.id, val);
  }
});
$('#dirPromptCancel').addEventListener('click', () => $('#dirPromptModal').close());

$('#dirMoveConfirm').addEventListener('click', () => {
  const destId = $('#dirMoveSelect').value;
  $('#dirMoveModal').close();
  if (!dirMoveTarget) return;
  moveDirItem(dirMoveTarget.type, dirMoveTarget.id, destId);
});
$('#dirMoveCancel').addEventListener('click', () => $('#dirMoveModal').close());

