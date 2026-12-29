/* ---------- home ---------- */
const fmtWhen = t => { if (!t) return ''; const d = new Date(t), now = new Date(), same = d.toDateString() === now.toDateString();
  return same ? `today, ${d.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})}` : d.toLocaleDateString([], {month: 'short', day: 'numeric', year: d.getFullYear() === now.getFullYear() ? undefined : 'numeric'}); };
const HOME_ORG_KEY = 'hfb-home-org', HOME_ORG_BLOB = 'home-org-v1', HOME_SORTS = ['updated-desc', 'updated-asc', 'name-asc', 'name-desc', 'created-desc'];
let HOME_ORG = {version: 1, folders: [], projects: {}, expanded: ['root'], currentFolderId: 'root', view: 'list', sort: 'updated-desc', savedAt: 0};
let delArm = '', delAt = 0, fdelArm = '', fdelAt = 0, homeSeq = 0, homeOrgReady = null, homeOrgSaveChain = Promise.resolve();
let homeCurFolder = 'root', homeShowArchive = false, homeSearchTerm = '', homeSelected = new Set(), homeProjects = null, homePromptAct = null, homeMoveItemsList = [], homeDragItems = null;

function normHomeOrg(raw){
  const d = raw && typeof raw === 'object' ? raw : {};
  const seen = new Set();
  const folders = (Array.isArray(d.folders) ? d.folders : []).filter(f => f && typeof f === 'object' && typeof f.id === 'string' && f.id && f.id !== 'root' && f.id !== '__archive__' && !seen.has(f.id) && seen.add(f.id)).map(f => ({
    id: f.id,
    name: String(f.name || '').trim() || 'Untitled Folder',
    parentId: typeof f.parentId === 'string' && f.parentId && f.parentId !== f.id ? f.parentId : 'root',
    created: +f.created || Date.now(),
    updated: +f.updated || +f.created || Date.now(),
    archived: !!f.archived,
    archivedAt: +f.archivedAt || 0,
    archivedWith: typeof f.archivedWith === 'string' ? f.archivedWith : ''
  }));
  const fMap = new Map(folders.map(f => [f.id, f]));
  folders.forEach(f => {
    if (f.parentId !== 'root' && !fMap.has(f.parentId)) f.parentId = 'root';
    const vis = new Set([f.id]); let curF = fMap.get(f.parentId);
    while (curF) { if (vis.has(curF.id)) { f.parentId = 'root'; break; } vis.add(curF.id); curF = curF.parentId === 'root' ? null : fMap.get(curF.parentId); }
  });
  const projects = {};
  if (d.projects && typeof d.projects === 'object' && !Array.isArray(d.projects)) {
    Object.keys(d.projects).forEach(pid => {
      const pm = d.projects[pid];
      if (!pm || typeof pm !== 'object') return;
      projects[pid] = {
        folderId: typeof pm.folderId === 'string' && pm.folderId ? pm.folderId : 'root',
        archived: !!pm.archived,
        archivedAt: +pm.archivedAt || 0,
        archivedWith: typeof pm.archivedWith === 'string' ? pm.archivedWith : ''
      };
    });
  }
  const expanded = Array.isArray(d.expanded) ? [...new Set(d.expanded.filter(x => typeof x === 'string'))] : ['root'];
  const curId = typeof d.currentFolderId === 'string' && (d.currentFolderId === 'root' || fMap.has(d.currentFolderId)) ? d.currentFolderId : 'root';
  const curF = curId === 'root' ? null : fMap.get(curId);
  return {
    version: 1,
    folders,
    projects,
    expanded,
    currentFolderId: curF && curF.archived ? 'root' : curId,
    view: d.view === 'grid' ? 'grid' : 'list',
    sort: HOME_SORTS.includes(d.sort) ? d.sort : 'updated-desc',
    savedAt: +d.savedAt || 0
  };
}
function ensureHomeOrg(){
  if (homeOrgReady) return homeOrgReady;
  homeOrgReady = (async () => {
    await storeInit();
    let loaded = null;
    if (STORE.mode === 'cloud') {
      try { const d = await projCol().doc('_home_org').get(); if (d.exists && d.data() && d.data().org) loaded = d.data().org; } catch (e) {}
    } else {
      let idbOrg = null, lsOrg = null;
      if (STORE.mode === 'local') { try { idbOrg = await getLocalBlob(HOME_ORG_BLOB); } catch (e) {} }
      try { lsOrg = JSON.parse(localStorage.getItem(HOME_ORG_KEY) || 'null'); } catch (e) {}
      if (idbOrg && lsOrg) loaded = (+lsOrg.savedAt || 0) >= (+idbOrg.savedAt || 0) ? lsOrg : idbOrg;
      else loaded = idbOrg || lsOrg;
    }
    if (loaded && typeof loaded === 'object') {
      HOME_ORG = normHomeOrg(loaded);
      homeCurFolder = HOME_ORG.currentFolderId || 'root';
    }
  })();
  return homeOrgReady;
}
function saveHomeOrg(){
  HOME_ORG.currentFolderId = homeShowArchive ? 'root' : (homeCurFolder || 'root');
  HOME_ORG.savedAt = Date.now();
  const snap = normHomeOrg(HOME_ORG);
  HOME_ORG = snap;
  if (STORE.mode !== 'cloud') { try { localStorage.setItem(HOME_ORG_KEY, JSON.stringify(snap)); } catch (e) {} }
  homeOrgSaveChain = homeOrgSaveChain.then(async () => {
    await storeInit();
    if (STORE.mode === 'cloud') { try { await projCol().doc('_home_org').set({kind: 'home_org', updated: snap.savedAt, org: snap}); } catch (e) {} }
    else if (STORE.mode === 'local') { try { await putLocalBlob(HOME_ORG_BLOB, snap); } catch (e) {} }
  }).catch(() => {});
  return homeOrgSaveChain;
}
async function assignProjectHomeFolder(pid, fid){
  await ensureHomeOrg();
  const f = HOME_ORG.folders.find(x => x.id === fid && !x.archived);
  if (!f) return;
  HOME_ORG.projects[pid] = {folderId: f.id, archived: false, archivedAt: 0, archivedWith: ''};
  saveHomeOrg();
}
const homeFolderById = id => HOME_ORG.folders.find(f => f.id === id) || null;
function isHomeDescendant(folderId, ancestorId){
  let curF = homeFolderById(folderId); const seen = new Set();
  while (curF && curF.parentId && curF.parentId !== 'root' && !seen.has(curF.id)) {
    seen.add(curF.id);
    if (curF.parentId === ancestorId) return true;
    curF = homeFolderById(curF.parentId);
  }
  return false;
}
function homeFolderPath(fid){
  const out = [], seen = new Set(); let curF = homeFolderById(fid);
  while (curF && !seen.has(curF.id)) { seen.add(curF.id); out.unshift(curF); curF = curF.parentId === 'root' ? null : homeFolderById(curF.parentId); }
  return out;
}
function homeProjPlacement(pid){
  const pm = HOME_ORG.projects[pid];
  const archived = !!(pm && pm.archived);
  let folderId = (pm && pm.folderId) || 'root';
  if (folderId !== 'root') {
    const f = homeFolderById(folderId);
    if (!f || (!archived && f.archived)) folderId = 'root';
  }
  return {folderId, archived, archivedWith: (pm && pm.archivedWith) || ''};
}
const parseHomeKey = k => { const i = String(k || '').indexOf(':'); return i > 0 ? {type: k.slice(0, i), id: k.slice(i + 1)} : null; };
function sortHomeItems(arr, sortKey){
  return arr.slice().sort((a, b) => {
    const an = String(a.name || ''), bn = String(b.name || '');
    if (sortKey === 'name-asc') return an.localeCompare(bn, undefined, {sensitivity: 'base'});
    if (sortKey === 'name-desc') return bn.localeCompare(an, undefined, {sensitivity: 'base'});
    if (sortKey === 'updated-asc') return (a.updated || a.created || 0) - (b.updated || b.created || 0);
    if (sortKey === 'created-desc') return (b.created || b.updated || 0) - (a.created || a.updated || 0);
    return (b.updated || b.created || 0) - (a.updated || a.created || 0);
  });
}
function syncHomeSelUI(){
  const bar = $('#homeSelBar'), cnt = $('#homeSelCount');
  const n = homeSelected.size, eff = n || (!homeShowArchive && homeCurFolder !== 'root' ? 1 : 0);
  const mv = $('#homeMove'), rn = $('#homeRename');
  if (mv) mv.disabled = eff === 0;
  if (rn) rn.disabled = eff !== 1;
  if (!bar || !cnt) return;
  bar.hidden = n === 0;
  cnt.textContent = n ? `${n} selected` : '';
}
function homeVisItems(projs){
  let visFolders = [], visProjs = [];
  const q = homeSearchTerm.toLowerCase();
  if (homeShowArchive) {
    visFolders = HOME_ORG.folders.filter(f => f.archived);
    visProjs = projs.filter(p => homeProjPlacement(p.id).archived);
    if (q) {
      visFolders = visFolders.filter(f => f.name.toLowerCase().includes(q));
      visProjs = visProjs.filter(p => String(p.name || '').toLowerCase().includes(q) || String(p.protein || '').toLowerCase().includes(q));
    }
  } else if (q) {
    visFolders = HOME_ORG.folders.filter(f => !f.archived && f.name.toLowerCase().includes(q));
    visProjs = projs.filter(p => !homeProjPlacement(p.id).archived && (String(p.name || '').toLowerCase().includes(q) || String(p.protein || '').toLowerCase().includes(q)));
  } else {
    visFolders = HOME_ORG.folders.filter(f => !f.archived && (f.parentId || 'root') === homeCurFolder);
    visProjs = projs.filter(p => { const pl = homeProjPlacement(p.id); return !pl.archived && pl.folderId === homeCurFolder; });
  }
  return {visFolders: sortHomeItems(visFolders, HOME_ORG.sort), visProjs: sortHomeItems(visProjs, HOME_ORG.sort)};
}
function paintHome(){
  const projs = Array.isArray(homeProjects) ? homeProjects : [];
  if (homeCurFolder !== 'root') { const cf = homeFolderById(homeCurFolder); if (!cf || cf.archived) homeCurFolder = 'root'; }
  const validIds = new Set([...HOME_ORG.folders.map(f => 'folder:' + f.id), ...projs.map(p => 'project:' + p.id)]);
  [...homeSelected].forEach(k => { if (!validIds.has(k)) homeSelected.delete(k); });

  const sortEl = $('#homeSort'); if (sortEl && sortEl.value !== HOME_ORG.sort) sortEl.value = HOME_ORG.sort;
  const vList = $('#homeViewList'), vGrid = $('#homeViewGrid'), el = $('#projList');
  if (vList && vGrid) { vList.setAttribute('aria-pressed', HOME_ORG.view === 'list' ? 'true' : 'false'); vGrid.setAttribute('aria-pressed', HOME_ORG.view === 'grid' ? 'true' : 'false'); }
  if (el) el.className = `projlist home-${HOME_ORG.view}`;
  const upBtn = $('#homeGoUp'); if (upBtn) upBtn.disabled = !homeShowArchive && homeCurFolder === 'root';
  const restBtn = $('#homeRestore'), archBtn = $('#homeArchive');
  if (restBtn) restBtn.hidden = !homeShowArchive;
  if (archBtn) { archBtn.setAttribute('aria-pressed', homeShowArchive ? 'true' : 'false'); archBtn.textContent = homeShowArchive ? 'Back to projects' : 'Archive'; }
  const destHint = $('#npDestHint');
  if (destHint) {
    if (!homeShowArchive && homeCurFolder !== 'root') {
      const pNames = homeFolderPath(homeCurFolder).map(f => f.name);
      destHint.textContent = pNames.length ? `Creates in folder: ${pNames.join(' / ')}` : '';
      destHint.hidden = !pNames.length;
    } else destHint.hidden = true;
  }
  syncHomeSelUI();

  const bcEl = $('#homeBreadcrumbs');
  if (bcEl) {
    let bc = `<button type="button" class="home-crumb${!homeShowArchive && homeCurFolder === 'root' ? ' active' : ''}" data-crumb-id="root" data-drop-folder="root">Top level</button>`;
    if (homeShowArchive) bc += ` <span class="crumb-sep">/</span> <span class="home-crumb active">Archive</span>`;
    else if (homeCurFolder !== 'root') {
      const path = homeFolderPath(homeCurFolder);
      bc += path.map((f, i) => ` <span class="crumb-sep">/</span> <button type="button" class="home-crumb${i === path.length - 1 ? ' active' : ''}" data-crumb-id="${esc(f.id)}" data-drop-folder="${esc(f.id)}">${esc(f.name)}</button>`).join('');
    }
    bcEl.innerHTML = bc;
  }

  const treeEl = $('#homeTree');
  if (treeEl) {
    const expSet = new Set(HOME_ORG.expanded);
    const activeProjs = projs.filter(p => !homeProjPlacement(p.id).archived);
    const rootProjsCnt = activeProjs.filter(p => homeProjPlacement(p.id).folderId === 'root').length;
    const rootSubCnt = HOME_ORG.folders.filter(f => !f.archived && (f.parentId || 'root') === 'root').length;
    const fIconSvg = `<svg class="home-tree-icon" width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h4.1c.4 0 .78.16 1.06.44L10.2 5H16.5A1.5 1.5 0 0 1 18 6.5v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 2 14.5v-10Z" fill="currentColor" fill-opacity=".15"/></svg>`;
    const rootIconSvg = `<svg class="home-tree-icon" width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9.5 10 3l7 6.5V17a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9.5Z"/><path d="M7 18v-7h6v7"/></svg>`;
    const archIconSvg = `<svg class="home-tree-icon" width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="16" height="4" rx="1"/><path d="M4 7v9a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1V7"/><line x1="8" y1="11" x2="12" y2="11"/></svg>`;
    const chevSvg = isExp => isExp
      ? `<svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3 6l5 5 5-5z"/></svg>`
      : `<svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M6 3l5 5-5 5z"/></svg>`;
    const buildNodes = (pId, depth) => {
      const kids = sortHomeItems(HOME_ORG.folders.filter(f => !f.archived && (f.parentId || 'root') === pId), 'name-asc');
      return kids.map(f => {
        const subK = HOME_ORG.folders.some(x => !x.archived && (x.parentId || 'root') === f.id);
        const isExp = expSet.has(f.id);
        const fCnt = activeProjs.filter(p => homeProjPlacement(p.id).folderId === f.id).length + HOME_ORG.folders.filter(x => !x.archived && (x.parentId || 'root') === f.id).length;
        const isCur = !homeShowArchive && homeCurFolder === f.id;
        return `<div class="home-tree-node${isCur ? ' active' : ''}" role="treeitem" tabindex="0" style="padding-left:${depth * 14 + 8}px" data-folder-id="${esc(f.id)}" data-drop-folder="${esc(f.id)}" draggable="true"><span class="home-tree-toggle" data-htree-toggle="${esc(f.id)}">${subK ? chevSvg(isExp) : '•'}</span>${fIconSvg}<span class="home-tree-name">${esc(f.name)}</span><span class="home-tree-cnt">${fCnt}</span></div>${subK && isExp ? buildNodes(f.id, depth + 1) : ''}`;
      }).join('');
    };
    const rootExp = expSet.has('root');
    const archCnt = HOME_ORG.folders.filter(f => f.archived).length + projs.filter(p => homeProjPlacement(p.id).archived).length;
    let th = `<div class="home-tree-node${!homeShowArchive && homeCurFolder === 'root' ? ' active' : ''}" role="treeitem" tabindex="0" data-folder-id="root" data-drop-folder="root"><span class="home-tree-toggle" data-htree-toggle="root">${rootSubCnt ? chevSvg(rootExp) : '•'}</span>${rootIconSvg}<span class="home-tree-name">Top level</span><span class="home-tree-cnt">${rootProjsCnt + rootSubCnt}</span></div>`;
    if (rootExp) th += buildNodes('root', 1);
    th += `<div class="home-tree-sep" role="separator"></div><div class="home-tree-node${homeShowArchive ? ' active' : ''}" role="treeitem" tabindex="0" data-folder-id="__archive__"><span class="home-tree-toggle">•</span>${archIconSvg}<span class="home-tree-name">Archive</span><span class="home-tree-cnt">${archCnt}</span></div>`;
    treeEl.innerHTML = th;
  }

  if (!el) return;
  const {visFolders, visProjs} = homeVisItems(projs);
  if (!visFolders.length && !visProjs.length) {
    el.innerHTML = `<p class="empty-p">${homeShowArchive ? 'No archived folders or projects.' : homeSearchTerm ? 'No folders or projects match your search.' : (!projs.length && !HOME_ORG.folders.length) ? 'No projects yet. Name one above and click Start project.' : 'Empty folder. Drag projects here, or select some and click Move.'}</p>`;
    return;
  }
  const headerHtml = HOME_ORG.view === 'list'
    ? `<div class="proj-header" role="row" aria-hidden="true"><span class="ph-cb"></span><span class="ph-name">Name</span><span class="ph-type">Type</span><span class="ph-prot">Protein</span><span class="ph-stage">Stage</span><span class="ph-status">Status</span><span class="ph-mod">Modified</span><span class="ph-acts">Actions</span></div>`
    : '';
  const fHtml = visFolders.map(f => {
    const sel = homeSelected.has('folder:' + f.id);
    const subCnt = HOME_ORG.folders.filter(x => !x.archived && (x.parentId || 'root') === f.id).length;
    const prjCnt = projs.filter(p => { const pl = homeProjPlacement(p.id); return !pl.archived && pl.folderId === f.id; }).length;
    const parts = [];
    if (subCnt) parts.push(`${subCnt} subfolder${subCnt === 1 ? '' : 's'}`);
    if (prjCnt) parts.push(`${prjCnt} project${prjCnt === 1 ? '' : 's'}`);
    if (!parts.length && !homeShowArchive) parts.push('Empty');
    if (homeSearchTerm && f.parentId && f.parentId !== 'root') { const pp = homeFolderPath(f.parentId).map(x => x.name); if (pp.length) parts.push(`in ${pp.join(' / ')}`); }
    const stageSummary = parts.slice(0, 3).join(', ') || 'Empty';
    const modSummary = f.updated ? fmtWhen(f.updated) : '—';
    const statusText = f.archived ? 'Archived' : '', statusCls = 'st-archived';
    return `<div class="fcard${sel ? ' is-selected' : ''}" role="button" tabindex="0" draggable="${!homeShowArchive}" data-fid="${esc(f.id)}"${!homeShowArchive ? ` data-drop-folder="${esc(f.id)}"` : ''}><label class="home-cb-wrap" data-hsel-stop><input type="checkbox" class="home-cb" data-hsel="folder:${esc(f.id)}"${sel ? ' checked' : ''} aria-label="Select folder ${esc(f.name)}"></label><span class="fn-col"><span class="ficon" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 4.5A1.5 1.5 0 0 1 3.5 3h4.1c.4 0 .78.16 1.06.44L10.2 5H16.5A1.5 1.5 0 0 1 18 6.5v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 2 14.5v-10Z" fill="currentColor" fill-opacity=".15"/></svg></span><span class="fn">${esc(f.name)}</span></span><span class="col-type"><span class="home-kind-badge is-folder">Folder</span></span><span class="col-prot is-none">—</span><span class="col-stage fm">${esc(stageSummary)}</span><span class="col-status">${statusText ? `<span class="status-badge ${statusCls}">${statusText}</span>` : ''}</span><span class="col-mod">${esc(modSummary)}</span><span class="facts">${!homeShowArchive ? `<button type="button" class="btn" data-fopen="${esc(f.id)}">Open</button>` : `<button type="button" class="btn" data-hrestore="folder:${esc(f.id)}">Restore</button><button type="button" class="btn danger" data-hfdel="${esc(f.id)}">${fdelArm === f.id ? 'Delete? Click again' : 'Delete'}</button>`}</span></div>`;
  }).join('');
  const pHtml = visProjs.map(p => {
    const sel = homeSelected.has('project:' + p.id);
    const pl = homeProjPlacement(p.id);
    const d = p.dots || [];
    const doneCnt = d.filter(x => x === 1).length;
    const warnCnt = d.filter(x => x === 2).length;
    const stageText = d.length ? `${doneCnt} of ${d.length} steps done${warnCnt ? `, ${warnCnt} need details` : ''}` : 'Setup';
    const metaParts = [stageText];
    if (homeSearchTerm && pl.folderId !== 'root') { const pp = homeFolderPath(pl.folderId).map(x => x.name); if (pp.length) metaParts.push(`in ${pp.join(' / ')}`); }

    let statusText = 'Planned', statusCls = 'st-planned';
    if (pl.archived) {
      statusText = 'Archived'; statusCls = 'st-archived';
    } else if (warnCnt > 0) {
      statusText = 'Requires review'; statusCls = 'st-review';
    } else if (d.length > 0 && doneCnt === d.length) {
      statusText = 'Completed'; statusCls = 'st-completed';
    } else if (doneCnt > 0) {
      statusText = 'In progress'; statusCls = 'st-progress';
    } else {
      statusText = 'Planned'; statusCls = 'st-planned';
    }

    const hasThumb = !!(p.structThumb && Array.isArray(p.structThumb.segs) && p.structThumb.segs.length);
    const stTitle = hasThumb ? ([p.structThumb.code && 'PDB ' + p.structThumb.code, p.structThumb.chains && `${p.structThumb.chains} chain${p.structThumb.chains === 1 ? '' : 's'}`, p.structThumb.kda && p.structThumb.kda + ' kDa'].filter(Boolean).join(' · ') || '3D structure') : '';
    const pIcon = hasThumb ? `<span class="pstruct-thumb" title="${esc(stTitle)}">${buildStructThumb(p.structThumb, HOME_ORG.view === 'grid' ? 48 : 34, HOME_ORG.view === 'grid' ? 34 : 24)}</span>`
      : `<svg class="picon-svg" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 2.5h7l3 3V13.5A1 1 0 0 1 12 14.5H3A1 1 0 0 1 2 13.5V3.5A1 1 0 0 1 3 2.5Z"/><path d="M10 2.5V5.5H13"/></svg>`;
    const protCol = `${p.protein ? esc(p.protein) : hasThumb && p.structThumb.code ? '' : '—'}${hasThumb && p.structThumb.code ? `<span class="pdb-badge">${esc(p.structThumb.code)}</span>` : ''}`;
    return `<div class="pcard p-card has-del${sel ? ' is-selected' : ''}" role="button" tabindex="0" draggable="${!homeShowArchive}" data-pid="${esc(p.id)}"><label class="home-cb-wrap" data-hsel-stop><input type="checkbox" class="home-cb" data-hsel="project:${esc(p.id)}"${sel ? ' checked' : ''} aria-label="Select project ${esc(p.name || 'Untitled project')}"></label><span class="pn-col">${pIcon}<span class="pn p-name">${esc(p.name || 'Untitled project')}</span></span><span class="col-type"><span class="home-kind-badge is-proj">Project</span></span><span class="col-prot${protCol === '—' ? ' is-none' : ''}">${protCol}</span><span class="col-stage pm">${esc(metaParts.join(', '))}<span class="pd" aria-hidden="true">${d.map(x => `<i class="pdot${x === 2 ? ' warn' : x ? ' done' : ''}"></i>`).join('')}</span></span><span class="col-status"><span class="status-badge ${statusCls}">${statusText}</span></span><span class="col-mod">${esc(fmtWhen(p.updated || p.created))}</span><span class="pacts">${!homeShowArchive ? `<button type="button" class="btn danger pdel" data-pdel="${esc(p.id)}">${delArm === p.id ? 'Delete? Click again' : 'Delete'}</button><button type="button" class="btn" tabindex="-1" aria-hidden="true">Open</button>` : `<button type="button" class="btn" data-hrestore="project:${esc(p.id)}">Restore</button><button type="button" class="btn danger pdel" data-pdel="${esc(p.id)}">${delArm === p.id ? 'Delete? Click again' : 'Delete'}</button>`}</span></div>`;
  }).join('');
  el.innerHTML = headerHtml + fHtml + pHtml;
}
async function renderHome(){
  const my = ++homeSeq, el = $('#projList');
  if (homeProjects === null && el) el.innerHTML = '<p class="empty-p">Loading projects…</p>';
  await storeInit();
  await ensureHomeOrg();
  if (my !== homeSeq) return;
  $('#homeWhere').textContent = STORE.mode === 'cloud' ? 'Saved with this page, run data and gel images included. Only people you share the page with can open them.'
    : STORE.mode === 'local' ? 'Saved in this browser. Open a project, then choose Export project to back it up or move it.'
    : 'This view cannot save projects. Open a project, then choose Export project to keep your work.';
  let list = []; try { list = await storeList(); } catch (e) { if (my === homeSeq && el) el.innerHTML = '<p class="empty-p">Could not load your projects. Reload the page to try again.</p>'; return; }
  if (my !== homeSeq) return;
  homeProjects = list.filter(x => !pendingProjDel.has(x.id));
  paintHome();
}
function homeOpenFolder(fid){
  if (fid === '__archive__') { homeShowArchive = true; homeSelected.clear(); paintHome(); return; }
  homeShowArchive = false;
  homeCurFolder = fid === 'root' || homeFolderById(fid) ? fid : 'root';
  if (homeCurFolder !== 'root') {
    const exp = new Set(HOME_ORG.expanded); exp.add('root');
    homeFolderPath(homeCurFolder).forEach(f => { if (f.parentId) exp.add(f.parentId); });
    HOME_ORG.expanded = [...exp];
  }
  homeSelected.clear();
  saveHomeOrg();
  paintHome();
}
function createHomeFolder(name, parentId){
  const nm = String(name || '').trim() || 'New folder';
  const pid = parentId && parentId !== 'root' && homeFolderById(parentId) ? parentId : 'root';
  const f = {id: 'hf-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: nm, parentId: pid, created: Date.now(), updated: Date.now(), archived: false, archivedAt: 0, archivedWith: ''};
  HOME_ORG.folders.push(f);
  const exp = new Set(HOME_ORG.expanded); exp.add('root'); exp.add(pid); HOME_ORG.expanded = [...exp];
  homeShowArchive = false;
  saveHomeOrg();
  paintHome();
  toast(`Created folder "${nm}"`);
}
function moveHomeItems(items, targetFolderId){
  const dest = targetFolderId === 'root' ? 'root' : (homeFolderById(targetFolderId) && !homeFolderById(targetFolderId).archived ? targetFolderId : null);
  if (!dest) return false;
  for (const it of items) {
    if (it.type === 'folder') {
      if (it.id === dest || isHomeDescendant(dest, it.id)) {
        toast('Cannot move a folder into itself or one of its subfolders');
        return false;
      }
    }
  }
  let moved = 0;
  items.forEach(it => {
    if (it.type === 'folder') {
      const f = homeFolderById(it.id);
      if (f && !f.archived) { f.parentId = dest; f.updated = Date.now(); moved++; }
    } else if (it.type === 'project') {
      const cur = HOME_ORG.projects[it.id] || {folderId: 'root', archived: false, archivedAt: 0, archivedWith: ''};
      cur.folderId = dest; cur.archived = false; cur.archivedWith = '';
      HOME_ORG.projects[it.id] = cur;
      moved++;
    }
  });
  if (!moved) return false;
  const exp = new Set(HOME_ORG.expanded); exp.add('root'); if (dest !== 'root') exp.add(dest); HOME_ORG.expanded = [...exp];
  homeSelected.clear();
  saveHomeOrg();
  paintHome();
  const destName = dest === 'root' ? 'Top level' : (homeFolderById(dest) || {name: 'folder'}).name;
  toast(`Moved ${moved === 1 ? '1 item' : `${moved} items`} to ${destName}`);
  return true;
}
function archiveHomeItems(items){
  const now = Date.now(); let cnt = 0;
  const archSubtree = (fid, rootId) => {
    HOME_ORG.folders.filter(x => (x.parentId || 'root') === fid).forEach(sub => {
      if (!sub.archived) { sub.archived = true; sub.archivedAt = now; sub.archivedWith = rootId; }
      archSubtree(sub.id, rootId);
    });
    (homeProjects || []).forEach(p => {
      const pl = HOME_ORG.projects[p.id];
      if (pl && pl.folderId === fid && !pl.archived) { pl.archived = true; pl.archivedAt = now; pl.archivedWith = rootId; }
    });
  };
  items.forEach(it => {
    if (it.type === 'folder') {
      const f = homeFolderById(it.id);
      if (f && !f.archived) {
        f.archived = true; f.archivedAt = now; f.archivedWith = ''; cnt++;
        archSubtree(f.id, f.id);
        if (homeCurFolder === f.id || isHomeDescendant(homeCurFolder, f.id)) homeCurFolder = f.parentId || 'root';
      }
    } else if (it.type === 'project') {
      const cur = HOME_ORG.projects[it.id] || {folderId: 'root', archived: false, archivedAt: 0, archivedWith: ''};
      if (!cur.archived) { cur.archived = true; cur.archivedAt = now; cur.archivedWith = ''; HOME_ORG.projects[it.id] = cur; cnt++; }
    }
  });
  if (!cnt) return;
  homeSelected.clear();
  saveHomeOrg();
  paintHome();
  toast(`Archived ${cnt === 1 ? '1 item' : `${cnt} items`}`);
}
function restoreHomeItems(items){
  let cnt = 0;
  items.forEach(it => {
    if (it.type === 'folder') {
      const f = homeFolderById(it.id);
      if (f && f.archived) {
        f.archived = false; f.archivedWith = ''; f.updated = Date.now();
        if (f.parentId !== 'root') { const pf = homeFolderById(f.parentId); if (!pf || pf.archived) f.parentId = 'root'; }
        HOME_ORG.folders.filter(x => x.archivedWith === f.id).forEach(x => { x.archived = false; x.archivedWith = ''; });
        Object.keys(HOME_ORG.projects).forEach(pid => { const pm = HOME_ORG.projects[pid]; if (pm && pm.archivedWith === f.id) { pm.archived = false; pm.archivedWith = ''; } });
        cnt++;
      }
    } else if (it.type === 'project') {
      const pm = HOME_ORG.projects[it.id];
      if (pm && pm.archived) {
        pm.archived = false; pm.archivedWith = '';
        if (pm.folderId !== 'root') { const pf = homeFolderById(pm.folderId); if (!pf || pf.archived) pm.folderId = 'root'; }
        cnt++;
      }
    }
  });
  if (!cnt) return;
  homeSelected.clear();
  saveHomeOrg();
  paintHome();
  toast(`Restored ${cnt === 1 ? '1 item' : `${cnt} items`}`);
}
function populateHomeFolderSelect(selEl, excludeFolderIds, selectedVal){
  if (!selEl) return;
  selEl.innerHTML = '';
  const rootOpt = document.createElement('option');
  rootOpt.value = 'root'; rootOpt.textContent = 'Top level (All projects)';
  selEl.appendChild(rootOpt);
  const excl = new Set(excludeFolderIds || []);
  const addLevel = (pId, prefix) => {
    sortHomeItems(HOME_ORG.folders.filter(f => !f.archived && (f.parentId || 'root') === pId), 'name-asc').forEach(f => {
      if (excl.has(f.id)) return;
      const o = document.createElement('option');
      o.value = f.id;
      o.textContent = prefix ? `${prefix} / ${f.name}` : f.name;
      selEl.appendChild(o);
      addLevel(f.id, o.textContent);
    });
  };
  addLevel('root', '');
  if (selectedVal && [...selEl.options].some(o => o.value === selectedVal)) selEl.value = selectedVal;
}

$('#projList').addEventListener('change', e => {
  const cb = e.target.closest('[data-hsel]');
  if (!cb) return;
  if (cb.checked) homeSelected.add(cb.dataset.hsel);
  else homeSelected.delete(cb.dataset.hsel);
  const card = cb.closest('.fcard, .pcard');
  if (card) card.classList.toggle('is-selected', cb.checked);
  syncHomeSelUI();
});
$('#projList').addEventListener('click', async e => {
  if (e.target.closest('[data-hsel-stop]')) return;
  const rest = e.target.closest('[data-hrestore]');
  if (rest) { e.stopPropagation(); const it = parseHomeKey(rest.dataset.hrestore); if (it) restoreHomeItems([it]); return; }
  const fdel = e.target.closest('[data-hfdel]');
  if (fdel) {
    e.stopPropagation();
    const fid = fdel.dataset.hfdel;
    if (fdelArm !== fid || Date.now() - fdelAt < 600) { if (fdelArm !== fid) { fdelArm = fid; fdelAt = Date.now(); } fdel.textContent = 'Delete? Click again'; setTimeout(() => { if (fdelArm === fid) { fdelArm = ''; paintHome(); } }, 4000); return; }
    fdelArm = '';
    const dropIds = new Set([fid]);
    const collect = pId => { HOME_ORG.folders.filter(x => x.parentId === pId).forEach(x => { if (!dropIds.has(x.id)) { dropIds.add(x.id); collect(x.id); } }); };
    collect(fid);
    HOME_ORG.folders = HOME_ORG.folders.filter(x => !dropIds.has(x.id));
    Object.keys(HOME_ORG.projects).forEach(pid => { const pm = HOME_ORG.projects[pid]; if (pm && dropIds.has(pm.folderId)) pm.folderId = 'root'; });
    dropIds.forEach(id => homeSelected.delete('folder:' + id));
    saveHomeOrg(); paintHome(); toast('Folder deleted'); return;
  }
  const del = e.target.closest('[data-pdel]');
  if (del) { e.stopPropagation(); const id = del.dataset.pdel; if (delArm !== id || Date.now() - delAt < 600) { if (delArm !== id) { delArm = id; delAt = Date.now(); } del.textContent = 'Delete? Click again'; setTimeout(() => { if (delArm === id) { delArm = ''; renderHome(); } }, 4000); return; }
    /* the record is kept until the Undo toast has had its time, then deleted for good (#2056) */
    delArm = ''; const tm = setTimeout(async () => { pendingProjDel.delete(id); try { await storeDelete(id); } catch (err) { toast('Could not delete the project'); } renderHome(); }, 15000);
    pendingProjDel.set(id, tm); toast('Project deleted', {label: 'Undo', fn: () => { clearTimeout(pendingProjDel.get(id)); pendingProjDel.delete(id); renderHome(); }}); renderHome(); return; }
  const fop = e.target.closest('[data-fopen]');
  if (fop) { e.stopPropagation(); homeOpenFolder(fop.dataset.fopen); return; }
  const fc = e.target.closest('[data-fid]');
  if (fc) {
    if (e.ctrlKey || e.metaKey) { const k = 'folder:' + fc.dataset.fid; if (homeSelected.has(k)) homeSelected.delete(k); else homeSelected.add(k); paintHome(); return; }
    if (!homeShowArchive) homeOpenFolder(fc.dataset.fid);
    return;
  }
  const c = e.target.closest('[data-pid]');
  if (c) {
    if (e.ctrlKey || e.metaKey) { const k = 'project:' + c.dataset.pid; if (homeSelected.has(k)) homeSelected.delete(k); else homeSelected.add(k); paintHome(); return; }
    openStoredProject(c.dataset.pid);
  }
});
$('#projList').addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const fc = e.target.closest('[data-fid]'); if (fc && e.target === fc && !homeShowArchive) { e.preventDefault(); homeOpenFolder(fc.dataset.fid); return; }
  const c = e.target.closest('[data-pid]'); if (c && e.target === c) { e.preventDefault(); openStoredProject(c.dataset.pid); }
});

$('#homeTree').addEventListener('click', e => {
  const tgl = e.target.closest('[data-htree-toggle]');
  if (tgl) {
    e.stopPropagation();
    const id = tgl.dataset.htreeToggle, s = new Set(HOME_ORG.expanded);
    if (s.has(id)) s.delete(id); else s.add(id);
    HOME_ORG.expanded = [...s]; saveHomeOrg(); paintHome(); return;
  }
  const node = e.target.closest('[data-folder-id]');
  if (node) homeOpenFolder(node.dataset.folderId);
});
$('#homeTree').addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const node = e.target.closest('[data-folder-id]');
  if (node && e.target === node) { e.preventDefault(); homeOpenFolder(node.dataset.folderId); }
});
$('#homeBreadcrumbs').addEventListener('click', e => {
  const b = e.target.closest('[data-crumb-id]');
  if (b) homeOpenFolder(b.dataset.crumbId);
});
$('#homeGoUp').addEventListener('click', () => {
  if (homeShowArchive) { homeOpenFolder('root'); return; }
  if (homeCurFolder === 'root') return;
  const cf = homeFolderById(homeCurFolder);
  homeOpenFolder((cf && cf.parentId) || 'root');
});
$('#homeSelAll').addEventListener('click', () => {
  const {visFolders, visProjs} = homeVisItems(homeProjects || []);
  visFolders.forEach(f => homeSelected.add('folder:' + f.id));
  visProjs.forEach(p => homeSelected.add('project:' + p.id));
  paintHome();
});
$('#homeSelClear').addEventListener('click', () => { homeSelected.clear(); paintHome(); });

$('#homeNewProj').addEventListener('click', () => {
  const inp = $('#npName');
  if (inp) { inp.scrollIntoView({block: 'nearest'}); inp.focus(); inp.select(); }
});
$('#homeNewFolder').addEventListener('click', async () => {
  await ensureHomeOrg();
  homePromptAct = {action: 'new-folder'};
  $('#homePromptTitle').textContent = 'New folder';
  $('#homePromptLabel').textContent = 'Folder name';
  $('#homePromptInput').value = 'New folder';
  $('#homePromptParentWrap').hidden = false;
  populateHomeFolderSelect($('#homePromptParent'), [], homeShowArchive ? 'root' : homeCurFolder);
  $('#homePromptModal').showModal();
  $('#homePromptInput').select();
});
$('#homeMove').addEventListener('click', async () => {
  await ensureHomeOrg();
  let items = [...homeSelected].map(parseHomeKey).filter(Boolean);
  if (!items.length && !homeShowArchive && homeCurFolder !== 'root') items = [{type: 'folder', id: homeCurFolder}];
  if (!items.length) { toast('Select one or more folders or projects to move'); return; }
  homeMoveItemsList = items;
  const excl = [];
  items.filter(x => x.type === 'folder').forEach(x => {
    excl.push(x.id);
    HOME_ORG.folders.forEach(f => { if (isHomeDescendant(f.id, x.id)) excl.push(f.id); });
  });
  let singleName = '';
  if (items.length === 1) {
    if (items[0].type === 'folder') singleName = (homeFolderById(items[0].id) || {}).name || '';
    else singleName = ((homeProjects || []).find(p => p.id === items[0].id) || {}).name || '';
  }
  $('#homeMoveTitle').textContent = items.length === 1 && singleName ? `Move "${singleName}"` : `Move ${items.length} items`;
  const allInSub = items.every(it => it.type === 'project' ? homeProjPlacement(it.id).folderId !== 'root' : ((homeFolderById(it.id) || {}).parentId || 'root') !== 'root');
  populateHomeFolderSelect($('#homeMoveSelect'), excl, allInSub ? 'root' : undefined);
  $('#homeMoveModal').showModal();
});
$('#homeRename').addEventListener('click', async () => {
  await ensureHomeOrg();
  let items = [...homeSelected].map(parseHomeKey).filter(Boolean);
  if (!items.length && !homeShowArchive && homeCurFolder !== 'root') items = [{type: 'folder', id: homeCurFolder}];
  if (!items.length) { toast('Select a folder or project to rename'); return; }
  if (items.length > 1) { toast('Select a single folder or project to rename'); return; }
  const it = items[0];
  let curName = '';
  if (it.type === 'folder') { const f = homeFolderById(it.id); if (!f) return; curName = f.name; }
  else { const p = (homeProjects || []).find(x => x.id === it.id); if (!p) return; curName = p.name || 'Untitled project'; }
  homePromptAct = {action: 'rename', type: it.type, id: it.id};
  $('#homePromptTitle').textContent = it.type === 'folder' ? 'Rename Folder' : 'Rename Project';
  $('#homePromptLabel').textContent = 'New name';
  $('#homePromptInput').value = curName;
  $('#homePromptParentWrap').hidden = true;
  $('#homePromptModal').showModal();
  $('#homePromptInput').select();
});
$('#homeArchive').addEventListener('click', async () => {
  await ensureHomeOrg();
  const items = [...homeSelected].map(parseHomeKey).filter(Boolean);
  if (!homeShowArchive && items.length) { archiveHomeItems(items); return; }
  homeShowArchive = !homeShowArchive;
  homeSelected.clear();
  paintHome();
});
$('#homeRestore').addEventListener('click', async () => {
  await ensureHomeOrg();
  const items = [...homeSelected].map(parseHomeKey).filter(Boolean);
  if (!items.length) { toast('Select archived items to restore'); return; }
  restoreHomeItems(items);
});
$('#homeSearch').addEventListener('input', e => { homeSearchTerm = e.target.value.trim(); paintHome(); });
$('#homeSort').addEventListener('change', e => {
  if (HOME_SORTS.includes(e.target.value)) { HOME_ORG.sort = e.target.value; saveHomeOrg(); paintHome(); }
});
$('#homeViewList').addEventListener('click', () => { HOME_ORG.view = 'list'; saveHomeOrg(); paintHome(); });
$('#homeViewGrid').addEventListener('click', () => { HOME_ORG.view = 'grid'; saveHomeOrg(); paintHome(); });
$('#homeSettings').addEventListener('click', () => {
  const storeLabel = $('#homeSettingsStorage');
  if (storeLabel) storeLabel.value = STORE.mode === 'cloud' ? 'Cloud database (synced across sessions)' : STORE.mode === 'local' ? 'Local browser database (IndexedDB)' : 'None (in-memory)';
  const descEl = $('#homeSettingsDesc'), whereEl = $('#homeWhere');
  if (descEl && whereEl) descEl.textContent = whereEl.textContent;
  syncControls();
  const modal = $('#homeSettingsModal');
  if (modal && modal.showModal) modal.showModal();
});
$('#homeSettingsClose').addEventListener('click', () => {
  const modal = $('#homeSettingsModal');
  if (modal && modal.close) modal.close();
});

$('#homePromptForm').addEventListener('submit', async e => {
  e.preventDefault();
  const val = $('#homePromptInput').value.trim();
  const parentVal = $('#homePromptParent').value || 'root';
  const act = homePromptAct; homePromptAct = null;
  $('#homePromptModal').close();
  if (!act || !val) return;
  if (act.action === 'new-folder') createHomeFolder(val, parentVal);
  else if (act.action === 'rename') {
    if (act.type === 'folder') {
      const f = homeFolderById(act.id);
      if (f) { f.name = val; f.updated = Date.now(); homeSelected.clear(); saveHomeOrg(); paintHome(); toast(`Renamed folder to "${val}"`); }
    } else if (act.type === 'project') {
      const ok = await storeRenameProject(act.id, val);
      if (ok) { homeSelected.clear(); paintHome(); toast(`Renamed project to "${val}"`); }
      else toast('Could not rename project');
    }
  }
});
$('#homePromptCancel').addEventListener('click', () => { homePromptAct = null; $('#homePromptModal').close(); });
$('#homeMoveConfirm').addEventListener('click', () => {
  const dest = $('#homeMoveSelect').value || 'root';
  const items = homeMoveItemsList.slice(); homeMoveItemsList = [];
  $('#homeMoveModal').close();
  if (items.length) moveHomeItems(items, dest);
});
$('#homeMoveCancel').addEventListener('click', () => { homeMoveItemsList = []; $('#homeMoveModal').close(); });

$('#homeOrg').addEventListener('dragstart', e => {
  const row = e.target.closest('#projList .pcard[data-pid], #projList .fcard[data-fid], #homeTree .home-tree-node[data-folder-id]');
  if (!row) return;
  let key = '';
  if (row.dataset.pid) key = 'project:' + row.dataset.pid;
  else if (row.dataset.fid) key = 'folder:' + row.dataset.fid;
  else if (row.dataset.folderId && row.dataset.folderId !== 'root' && row.dataset.folderId !== '__archive__') key = 'folder:' + row.dataset.folderId;
  if (!key) { e.preventDefault(); return; }
  const keys = homeSelected.has(key) ? [...homeSelected] : [key];
  const items = keys.map(parseHomeKey).filter(Boolean);
  homeDragItems = items;
  if (e.dataTransfer) {
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('application/json', JSON.stringify(items)); } catch (err) {}
    try { e.dataTransfer.setData('text/plain', JSON.stringify(items)); } catch (err) {}
  }
});
$('#homeOrg').addEventListener('dragend', () => {
  homeDragItems = null;
  document.querySelectorAll('#homeOrg .home-drag-over').forEach(el => el.classList.remove('home-drag-over'));
});
$('#homeOrg').addEventListener('dragover', e => {
  if (e.dataTransfer && e.dataTransfer.types && [...e.dataTransfer.types].includes('Files') && !homeDragItems) return;
  const dropT = e.target.closest('[data-drop-folder]');
  if (!dropT) return;
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'move';
  document.querySelectorAll('#homeOrg .home-drag-over').forEach(el => { if (el !== dropT) el.classList.remove('home-drag-over'); });
  dropT.classList.add('home-drag-over');
});
$('#homeOrg').addEventListener('dragleave', e => {
  const dropT = e.target.closest('[data-drop-folder]');
  if (dropT && (!e.relatedTarget || !dropT.contains(e.relatedTarget))) dropT.classList.remove('home-drag-over');
});
$('#homeOrg').addEventListener('drop', e => {
  if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) return;
  const dropT = e.target.closest('[data-drop-folder]');
  document.querySelectorAll('#homeOrg .home-drag-over').forEach(el => el.classList.remove('home-drag-over'));
  if (!dropT) return;
  e.preventDefault();
  e.stopPropagation();
  let items = homeDragItems;
  homeDragItems = null;
  if (!items && e.dataTransfer) {
    const raw = e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
    if (raw) { try { const parsed = JSON.parse(raw); if (Array.isArray(parsed)) items = parsed; else if (parsed && parsed.type && parsed.id) items = [parsed]; } catch (err) {} }
  }
  if (items && items.length) moveHomeItems(items, dropT.dataset.dropFolder || 'root');
});

/* quick-mode work is kept aside while projects are open, and comes back with Quick figure */
const QKEYS = ['pdbCode', 'protSeq', 'protSrc', 'tagSeq', 'targetName', 'taggedName', 'protKda', 'tagKda', 'eps', 'epsMode', 'secMono', 'secAutoMono'];
let QUICK = null;
/* the tutorial keeps #tutorial in the address while it is open (#2465), so a reload or a bookmark reopens it at the saved module.
   Leaving it for Home, a project or a quick figure takes the hash away again. replaceState adds no Back step */
function tutHash(on){ if ((location.hash === '#tutorial') === on) return; try { history.replaceState(history.state, '', location.href.split('#')[0] + (on ? '#tutorial' : '')); } catch (e) { try { location.hash = on ? 'tutorial' : ''; } catch (_) {} } }
function leaveWorkspace(){ tutHash(false);
  if (MODE === 'trainer') {
    hidePracticeNewConfirm(false);
    $('#trainer').hidden = true;
    if (/^#trainer(?:[?-]|$)/.test(location.hash)) history.replaceState(history.state, '', location.href.split('#')[0]);
  }
  if (MODE === 'instrument') leaveInstrument();
  ['#cloneArchiveModal', '#projExplorerModal', '#dirPromptModal', '#dirMoveModal', '#homePromptModal', '#homeMoveModal', '#homeSettingsModal', '#tutGlossaryModal', '#keysModal'].forEach(sel => { const m = $(sel); if (m && m.open) m.close(); });
  if (MODE === 'quick' && (runs.length || gels.length || struct || assays.length || (prep.growth && prep.growth.length) || traces.some(t => !t.ex))) { QUICK = {runs, traces, gels, struct, ndSamples, assays, prep, cur, customTagSeq, o: {}}; QKEYS.forEach(k => { QUICK.o[k] = opt[k]; }); }
  const p = PROJ ? flushSave() : saveChain; PROJ = null; MODE = 'home'; return p;
}
function showHome(){ document.title = 'Protein Purification Bench'; leaveWorkspace().then(() => { if (MODE === 'home') renderHome(); }); setSaveState(''); document.body.classList.remove('proj'); $('#home').hidden = false; $('#tutorial').hidden = true; document.querySelector('.app').hidden = true; window.scrollTo(0, 0); applyProjUI(); renderHome(); paintHomeTut(); }
/* the Resume line under Home's Tutorial button (#2465): shown once a module is done, and opens the saved module */
function paintHomeTut(){ const b = $('#homeTutResume'); if (!b) return; const N = TUT_MODS.length, n = new Set((tutState.done || []).filter(i => Number.isInteger(i) && i >= 0 && i < N)).size, i = Math.max(0, Math.min(N - 1, tutState.idx || 0));
  b.hidden = !n; b.textContent = `${n} / ${N} modules done · Resume`; b.title = `Resume the tutorial at Module ${i + 1}: ${TUT_MODS[i].short}`; }  /* #2560: 1-based, like the kicker this opens */
function showTutorial(modIdx){ document.title = 'Tutorial — Protein Purification Bench'; leaveWorkspace().then(() => { if (MODE === 'home') renderHome(); }); MODE = 'tutorial'; tutHash(true); setSaveState(''); document.body.classList.remove('proj'); $('#home').hidden = true; document.querySelector('.app').hidden = true; $('#tutorial').hidden = false; window.scrollTo(0, 0); applyProjUI(); if (typeof renderTutorial === 'function') renderTutorial(modIdx); }
function enterApp(){ $('#home').hidden = true; $('#tutorial').hidden = true; document.querySelector('.app').hidden = false; window.scrollTo(0, 0); }
function resetWorkspace(){ rawFiles = []; runs = []; traces = []; gels = []; struct = null; ndSamples = []; assays = []; srcDiag = {}; uid = 1; ndUid = 1; prep = JSON.parse(JSON.stringify(PREP_DEF)); prep.on = true;
  if (Array.isArray(opt.secCals) && opt.secCals.some(c => c && (c.ex || c.id === 'sc-example'))) { opt.secCals = opt.secCals.filter(c => c && !c.ex && c.id !== 'sc-example'); if (!opt.secCals.length) opt.secStds = DEF.secStds; saveOpt(); }
  QKEYS.forEach(k => { opt[k] = DEF[k]; }); customTagSeq = ''; cur = 'overlay'; marking = null; tagMode = ''; nextHidden.clear(); projUndo = null; undoStack.length = 0; clAll = false; clDoneOpen = false; tlHtml = ''; }
const newPid = () => 'p-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
/* skip: the upstream steps to start skipped (#2126), from Choose steps. None skipped writes no prep.skip, as before */
/* adds: purification steps to add at the start (#2128), 'man:<kind>' or 'cleave', exactly as Add a step would add them */
async function newProject(name, protein, include, skip, adds){
  const targetHomeFolder = MODE === 'home' && !homeShowArchive && homeCurFolder && homeCurFolder !== 'root' ? homeCurFolder : 'root';
  await leaveWorkspace(); resetWorkspace(); opt.targetName = String(protein || '').trim(); PROJ = mkProj(newPid(), name, Date.now());
  if (targetHomeFolder !== 'root') await assignProjectHomeFolder(PROJ.id, targetHomeFolder);
  initProjectDirectory(PROJ);
  prep.includeCloning = include === true || include === 'cloning'; CL();
  const sk = [].concat(skip || []).filter(k => SKIPPABLE.includes(k)); if (sk.length) prep.skip = Object.fromEntries(sk.map(k => [k, true]));
  const ad = [].concat(adds || []); ad.forEach(w => { if (w === 'cleave') prep.cleave = true; else if (w === 'assay') { const a = makeAssay({name: `Assay ${assays.length + 1}`, mode: 'steps', runId: '', display: {placement: 'panel'}}); assays.push(a); activeAssayId = a.id; } else if (/^man:/.test(w) && MAN_KINDS[w.slice(4)]) pushMan(w.slice(4)); });
  MODE = 'proj'; enterApp(); applyProjUI(); renderList(); selectStep(CL().type === 'cloning' ? 'clone:setup' : (stepList().find(x => !x.skip && !x.add) || {k: 'construct'}).k); await flushSave(true);
}
let opening = 0;
async function openStoredProject(id){
  const my = ++opening;
  toast('Opening the project…'); try { await leaveWorkspace(); setSaveState(''); const {meta, data} = await storeLoad(id); if (my !== opening) return;
    resetWorkspace(); await openProject(data, meta.name, true); if (my !== opening) return;
    const P = mkProj(id, meta.name, meta.created); P.refs = (meta.refs || []).slice(); P.rev = meta.rev || 0;
    if (data._lost) Object.assign(P.lost, data._lost);
    if (failedGels.length) P.lost.gels = failedGels.map(g => { const c = Object.assign({}, g); if (c.imageId) delete c.image; if (c.image16Id) delete c.image16; return c; });
    PROJ = P; prep.on = true; MODE = 'proj'; enterApp(); applyProjUI(); renderList();
    initProjectDirectory(PROJ, data.directory);
    const ks = stepList().map(s => s.k); selectStep(ks.includes(data.step) ? data.step : (stepList().find(s => !s.done && !s.add && s.k !== 'figure') || {k: 'figure'}).k);
    await setBaseline(P);
    if (applyPending(P, meta)) { applyProjUI(); renderList(); syncControls(); render(); flushSave(true); toast('Recovered the edits made just before the page closed'); }
    const n = lostCount(P); setSaveState(n ? `${n} item${n === 1 ? '' : 's'} did not load. ${n === 1 ? 'It is' : 'They are'} kept, so reopen the project later` : STORE.mode === 'cloud' ? 'Saved' : 'Saved in this browser', !!n); }
  catch (e) { if (my !== opening) return; console.warn('open failed', e); toast('Could not open that project'); showHome(); }
}
const npSw = on => { const b = $('#npCloning'); b.setAttribute('aria-checked', on ? 'true' : 'false');
  $('#npCloningHint').textContent = on ? 'On: starts with the cloning stages' : 'Off: starts at Construct'; if ($('#npStepsHint')) npStepsHint(); };
$('#npCloning').addEventListener('click', () => npSw($('#npCloning').getAttribute('aria-checked') !== 'true'));
/* Choose steps (#2126): an unticked box starts that step skipped */
const npBoxes = () => [...document.querySelectorAll('#npSteps [data-npstep]')];
const npAdds = () => [...document.querySelectorAll('#npSteps [data-npadd]')];
const npExtras = () => [...document.querySelectorAll('#npSteps [data-npextra]')];
const npStepsHint = () => { const off = npBoxes().filter(b => !b.checked).map(b => PREP_NAME[b.dataset.npstep]), on = npAdds().concat(npExtras()).filter(b => b.checked).map(b => b.parentElement.textContent.trim());
  $('#npStepsHint').textContent = [$('#npCloning').getAttribute('aria-checked') === 'true' ? 'Cloning' : '', off.length ? `Leaving out ${off.join(', ')}` : 'All steps', on.length ? `adding ${on.join(', ')}` : ''].filter(Boolean).join(', '); };
$('#npSteps').addEventListener('change', npStepsHint);
/* the last choice is the next project's default (#2127): kept in opt (npSkip, npClone), so it survives a reload */
const npSet = (skip, clone) => { const sk = Array.isArray(skip) ? skip : []; npBoxes().forEach(b => { b.checked = !sk.includes(b.dataset.npstep); }); npSw(!!clone); npStepsHint(); };
$('#npStepsReset').addEventListener('click', () => { opt.npSkip = []; saveOpt(); npAdds().concat(npExtras()).forEach(b => { b.checked = false; }); npSet([], $('#npCloning').getAttribute('aria-checked') === 'true'); });
npSet(opt.npSkip, opt.npClone);
$('#newProj').addEventListener('submit', e => { e.preventDefault(); const on = $('#npCloning').getAttribute('aria-checked') === 'true', skip = npBoxes().filter(b => !b.checked).map(b => b.dataset.npstep), adds = npAdds().filter(b => b.checked).map(b => b.dataset.npadd).concat(npExtras().filter(b => b.checked).map(b => b.dataset.npextra));
  opt.npSkip = skip; opt.npClone = on; saveOpt();
  newProject($('#npName').value, $('#npProt').value, on, skip, adds); $('#npName').value = ''; $('#npProt').value = ''; npAdds().concat(npExtras()).forEach(b => { b.checked = false; }); npSet(skip, on); });
function enterQuickFromHome(){
  MODE = 'quick'; enterApp();
  if (QUICK) { ({runs, traces, gels, struct, ndSamples, assays, prep} = QUICK); assays = Array.isArray(assays) ? assays : []; QKEYS.forEach(k => { opt[k] = QUICK.o[k]; }); customTagSeq = QUICK.customTagSeq || ''; cur = QUICK.cur; QUICK = null; }
  else { if (runs.length || gels.length || struct || assays.length || traces.some(t => !t.ex)) resetWorkspace(); if (!traces.length) exampleTraces(); cur = figures()[0] ? figures()[0].id : 'overlay'; }
  applyProjUI(); renderList(); syncControls(); render();
}
let instrumentToken = 0, instrumentBooted = false;
function renderInstrumentEngine(){ const t = $('#instrumentEngine'); if (!t) return; const p = PROTEIN_LIBRARY[0]; t.querySelector('caption').textContent = 'Net charge of ' + p.name + ' at pH 7.5: Z = ' + pbFmt(netCharge(p.mw, p.pI, 7.5), 1); const tb = t.querySelector('tbody'); tb.textContent = ''; COLUMN_LIBRARY.forEach(c => { const tr = document.createElement('tr'), a = document.createElement('td'), b = document.createElement('td'); a.textContent = c.name; b.textContent = String(c.cv); tr.append(a, b); tb.append(tr); }); }
async function showInstrument(){ const my = ++instrumentToken; await leaveWorkspace(); if (my !== instrumentToken || MODE !== 'home') return; MODE = 'instrument'; applyProjUI(); $('#home').hidden = true; $('#tutorial').hidden = true; $('.app').hidden = true; $('#instrument').hidden = false; if (!instrumentBooted) { instrumentBooted = true; boot(false); window.addEventListener('storage', instrumentStorageSync); registerInstrumentListeners(); } else instrumentResume(); renderInstrumentEngine(); if (location.hash !== '#instrument') history.replaceState(history.state, '', location.href.split('#')[0] + '#instrument'); $('#instrumentHome').focus(); }
function leaveInstrument(){ instrumentTeardown(); $('#instrument').hidden = true; if (location.hash === '#instrument') history.replaceState(history.state, '', location.href.split('#')[0]); }
document.addEventListener('click', e => { if (e.target && e.target.closest && e.target.closest('#homeQuick,#homeExample,#homeTutorial,#homeTutResume,#homeImport,#practice,[data-tut-practice],#projList [data-pid]')) instrumentToken++; }, true);
$('#newProj').addEventListener('submit', () => { instrumentToken++; });
$('#homeInstrument').addEventListener('click', showInstrument);
$('#instrumentHome').addEventListener('click', showHome);
$('#homeQuick').addEventListener('click', async () => { await leaveWorkspace(); enterQuickFromHome(); });
$('#homeExample').addEventListener('click', () => openExampleProject().catch(e => toast('Could not open the example project: ' + (e && e.message || e))));
$('#homeTutorial').addEventListener('click', () => showTutorial());
$('#homeTutResume').addEventListener('click', () => showTutorial());
$('#projTutorial').addEventListener('click', () => showTutorial());
$('#homeImport').addEventListener('click', () => $('#projFile').click());
$('#homeBtn').addEventListener('click', showHome);
$('#quickSave').addEventListener('click', async () => { stripBlobIds(); traces = traces.filter(t => !t.ex); QUICK = null;
  const nm = (runs[0] && shortRunName(runs[0])) || (gels[0] && gels[0].name) || 'Untitled project'; PROJ = mkProj(newPid(), nm, Date.now()); initProjectDirectory(PROJ); prep.on = true; MODE = 'proj';
  applyProjUI(); renderList(); selectStep(runs.length ? 'run:' + runs[0].id : 'construct'); await flushSave(true); toast('Saved as a project. Rename it at the top.'); });
/* the project's name heads the Project settings menu, so the header always says which project is open */
function syncProjSum(){ const s = $('#projSettingsName'); if (!s || !PROJ) return; const n = (PROJ.name || '').trim() || 'Untitled project'; if (s.textContent !== n) s.textContent = n; s.parentElement.setAttribute('aria-label', `${n}, project settings`); }
$('#projName').addEventListener('input', e => { if (!PROJ) return; PROJ.name = e.target.value; syncProjSum(); if (PROJ.directory && Array.isArray(PROJ.directory.folders)) { const rf = PROJ.directory.folders.find(f => f.id === 'root'); if (rf) rf.name = PROJ.name || 'Project'; } queueSave(); });
function applyProjUI(){
  const inP = !!PROJ, inT = MODE === 'tutorial', inOv = MODE === 'trainer' || MODE === 'instrument'; $('#projBackups').hidden = !inP || STORE.mode !== 'local'; $('#projBar').hidden = !inP; $('#homeBtn').hidden = MODE === 'home' || inOv; $('#quickSave').hidden = MODE !== 'quick'; if ($('#quickNote')) $('#quickNote').hidden = !quickHasWork();
  $('#projOpen').hidden = MODE === 'home' || inT || inOv; $('#projSave').hidden = MODE === 'home' || inT || inOv;
  $('#stepsPanel').hidden = !inP; $('#stepSheet').hidden = !inP; $('#stepFoot').hidden = !inP;
  if (inP) { const n = $('#projName'); if (n !== document.activeElement) n.value = PROJ.name; syncProjSum(); syncCloneType(); clHtml = ''; clPickTpl = false; renderProjDirBar(); } document.body.classList.toggle('proj', inP); renderRaw();
}
/* the project bar opens with a "/" after the app name; when the bar wraps under the name (a phone, a narrow window) that
   slash would start a line on its own, so it is hidden while the bar sits on a line of its own */
{ const bar = $('#projBar'), hd = bar.closest('header'), h1 = hd.querySelector('h1');
  const chk = () => { if (bar.hidden) return; const own = bar.getBoundingClientRect().top >= h1.getBoundingClientRect().bottom - 1; if (bar.classList.contains('own-line') !== own) bar.classList.toggle('own-line', own); };
  addEventListener('resize', chk); if (window.ResizeObserver) new ResizeObserver(chk).observe(hd); new MutationObserver(chk).observe(bar, {attributes: true, attributeFilter: ['hidden']}); }
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && PROJ) { writePending(); flushSave(); } });
/* Project settings is a menu: a click in the page below it, or Escape, closes it. Header buttons (Export project and the
   rest) and dialogs leave it open, so a change made from the menu can be saved or confirmed without reopening it */
document.addEventListener('pointerdown', e => { const d = $('#projSettings'); if (d && d.open && !d.contains(e.target) && e.target.closest('.app') && !e.target.closest('dialog, .modal, [role=dialog], .toast')) d.open = false; });
document.addEventListener('keydown', e => { const d = $('#projSettings'); if (e.key === 'Escape' && d && d.open && d.contains(document.activeElement)) { d.open = false; d.querySelector('summary').focus(); } });
/* keep the menu inside the window on a phone: shift it left by however much it would run past the right edge */
{ const d = $('#projSettings'), b = d && d.querySelector('.proj-settings-body'); if (d && b) d.addEventListener('toggle', () => { b.style.left = ''; if (!d.open) return; const r = b.getBoundingClientRect(), over = r.right - (innerWidth - 16); if (over > 0) b.style.left = `${Math.max(-r.left + 16, -over)}px`; }); }

