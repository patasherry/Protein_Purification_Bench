/* ---------- cloning workflow: the panel, its field and click handlers, and the Include Cloning switch ---------- */
function clPanelHtml(){ const c = CL(), onC = curStep === 'transform', id = curStep.startsWith('clone:') ? curStep.slice(6) : '', s = c.stages.find(x => x.id === id);
  if (onC) {
    if (c.type === 'cloning') {
      const ts = c.stages.find(x => x.kind === 'transfer');
      const ta = ts && !ts.skip ? ts.at.slice().reverse().find(a => CL_OK(a.st)) : null;
      if (!ts) return '';
      /* the transfer to expression is recorded here (#1439): its plasmid, host and marker are this step's own Plasmid, Strain and Selection */
      const fl = ts.skip ? [] : clFlags(ts), rec = `<h3 class="cl-sub">Transfer to expression</h3><p class="hint">Plasmid, strain and selection are the Transformation fields. Record here which clone went into expression and whether it was sequence verified.</p>${fl.map(f => `<p class="cl-flag">${esc(f)}</p>`).join('')}`
        + (ts.skip ? '<p class="hint">Skipped. Its records are kept.</p>' : ts.at.map((a, j) => clAttemptHtml(ts, a, j, CL_TRSYNC)).join(''));
      if (!ta) return `<h2>Cloning record</h2>${rec}${clTypeSel()}`;
      const pl = (ta.f.plasmid || '').trim(), clId = (ta.f.clone || '').trim();
      const verified = c.stages.some(s => s.kind === 'select' && !s.skip && !clFlags(s).length && s.at.some(a => CL_OK(a.st) && a.f.ver === 'Sequence verified'));
      const verStr = ta.f.bypass ? 'verification was not recorded (bypassed)' : (verified ? 'sequence-verified clone recorded' : 'verification was not recorded');
      const parts = [];
      if (pl) parts.push(`plasmid ${pl}`);
      if (clId) parts.push(`clone ${clId}`);
      parts.push(verStr);
      return `<h2>Cloning record</h2><p class="hint cl-ro" id="clTrLine">${esc(parts.join(', ').replace(/^./, x => x.toUpperCase()))}.</p>${rec}${clTypeSel()}`;
    }
    const bad = c.ext.ver === 'yes' && !hasTxt(c.ext.note);
    return `<h2>Where the plasmid came from</h2><p class="hint">Cloning was done outside this workflow, or was not documented here.</p><div class="cl-grid"><label class="f cl-wide">Source of the plasmid or construct<input type="text" data-cext="src" value="${esc(c.ext.src)}"></label>
      <label class="f">Sequence verification<select data-cext="ver"><option value="">Not recorded</option><option value="yes"${c.ext.ver === 'yes' ? ' selected' : ''}>Sequence verified</option><option value="no"${c.ext.ver === 'no' ? ' selected' : ''}>Not verified</option></select></label>
      <label class="f">How it was verified<input type="text" list="clVerOpts" data-cext="note" value="${esc(c.ext.note)}"><datalist id="clVerOpts"><option value="Whole-plasmid sequencing (nanopore)"><option value="Sanger (insert / junctions)"></datalist></label></div>${bad ? '<p class="cl-flag">Say how it was verified. Without that it is not recorded as sequence verified.</p>' : ''}${clTypeSel()}`; }
  const addSel = `<label class="f">Add a stage<select data-cadd="1"><option value="">Choose a stage to add</option><optgroup label="Cloning">${Object.keys(CL_KIND).filter(k => !CL_CC.includes(k)).map(k => `<option value="${esc(k)}">${esc(CL_KIND[k].t)}</option>`).join('')}</optgroup><optgroup label="Mix and Go competent cells"><option value="cc:all">All competent-cell stages</option>${CL_CC.map(k => `<option value="${esc(k)}">${esc(CL_KIND[k].t)}</option>`).join('')}</optgroup></select></label>`;
  if (!s) { const tp = c.tpl && CL_TPL[c.tpl] && !clPickTpl ? `<p class="hint cl-wf">Workflow: <b>${esc(CL_TPL[c.tpl].t)}</b> · <button type="button" class="linkbtn" data-cl="chgwf">Change workflow</button></p>` : `<div class="cl-tpls">${Object.keys(CL_TPL).map(k => `<button type="button" class="btn${c.tpl === k ? ' primary' : ''}" data-cl="tpl" data-v="${k}"${c.tpl === k ? ' aria-pressed="true"' : ''}>${esc(CL_TPL[k].t)}</button>`).join('')}</div>${c.tpl && clPickTpl ? `<p class="hint cl-wf"><button type="button" class="linkbtn" data-cl="chgwf-cancel">Keep ${esc(CL_TPL[c.tpl].t)}</button></p>` : ''}`;
    return `<h2>Cloning workflow</h2>${!c.tpl && !c.stages.length ? '<p class="hint">Choose a workflow. Its stages appear in the step list, every one can be skipped or repeated, and choosing another workflow later only adds stages.</p>' : ''}
      ${tp}${addSel}${c.stages.length ? `<pre class="cl-lin" id="clLineage">${esc(clLineage())}</pre><div class="cl-acts"><button type="button" class="btn" data-cl="copy">Copy the lineage report</button></div>` : ''}${clTypeSel()}`; }
  const d = CL_KIND[s.kind], fl = s.skip ? [] : clFlags(s), i = c.stages.indexOf(s), src = d.from ? clSources(d) : [], agHtml = clAgaroseHtml(s);
  const body = (() => {
    if (s.skip) return '<p class="hint">Skipped. Its records are kept.</p>';
    if (s.at.length === 1) {
      const a = s.at[0], hasMore = hasTxt(a.f._d) || hasTxt(a.f._op) || hasTxt(a.f._dev) || hasTxt(a.f._n), g0 = s.gel;
      const hasLeg = ['lanes', 'obsSize', 'band', 'bands', 'yield'].some(k => hasTxt(a.f[k]));
      const fds = s.kind === 'gel' ? clFields(d).filter(fd => hasTxt(a.f[fd.k]) && !(g0 && (
        (fd.k === 'gel' && (hasTxt(g0.image) || hasTxt(g0.imageId) || a.f.gel === g0.name || a.f.gel === g0.origName)) ||
        (fd.k === 'pct' && hasTxt(g0.pct) && String(a.f.pct) === String(g0.pct)) ||
        (fd.k === 'ladder' && (hasTxt(g0.ladderProduct) || hasTxt(g0.ladderPreset)) && (!hasLeg || String(a.f.ladder) === String(g0.ladderProduct))) ||
        (fd.k === 'expSize' && !hasLeg && g0._legacyExp !== String(a.f.expSize))
      ))) : clFields(d);
      const ck = (d.ck || []).length ? `<div class="cl-wide cl-ck">${d.ck.map((t, j) => `<label class="check"><input type="checkbox" data-cck="${j}" data-at="${esc(a.id)}"${a.ck[j] ? ' checked' : ''}> ${esc(t)}</label>`).join('')}</div>` : '';
      return `<div class="cl-single"><div class="cl-top"><label class="f">Status<select data-cst="${esc(a.id)}">${Object.keys(CL_ST).map(k => `<option value="${esc(k)}"${k === a.st ? ' selected' : ''}>${esc(CL_ST[k])}</option>`).join('')}</select></label>
        ${d.from ? `<label class="f">Comes from<select data-cfrom="${esc(a.id)}"><option value="">${src.length ? 'Not linked' : 'Nothing to link to yet'}</option>${src.map(x => `<option value="${esc(x.a.id)}"${x.a.id === a.from ? ' selected' : ''}>${esc(x.lab)}</option>`).join('')}</select></label>` : ''}</div>
        ${(d.ref || []).map(r => `<p class="hint cl-ref">${esc(r)}</p>`).join('')}${fl.map(f => `<p class="cl-flag">${esc(f)}</p>`).join('')}${agHtml}
        ${ck || fds.length ? `<div class="cl-grid">${ck}${fds.map(fd => clField(a, fd)).join('')}</div>` : ''}
        <details class="more"${hasMore ? ' open' : ''}><summary>Date, operator and notes</summary><div class="morebody">${clField(a, {k: '_d', l: 'Date', ty: 'd'})}${clField(a, {k: '_op', l: 'Operator', ty: 't'})}${clField(a, {k: '_dev', l: 'Deviations', ty: 'a'})}${clField(a, {k: '_n', l: 'Result and notes', ty: 'a'})}</div></details></div>`;
    }
    return `${(d.ref || []).map(r => `<p class="hint cl-ref">${esc(r)}</p>`).join('')}${fl.map(f => `<p class="cl-flag">${esc(f)}</p>`).join('')}${agHtml}${s.at.map((a, j) => clAttemptHtml(s, a, j)).join('')}`;
  })();
  return `${body}
    <div class="cl-acts">${s.skip ? '' : `<button type="button" class="btn" data-cl="addat">Record another attempt</button>`}<button type="button" class="btn quiet" data-cl="dupst">Duplicate this stage</button><button type="button" class="btn quiet" data-cl="skip">${s.skip ? 'Include this stage' : 'Skip this stage'}</button>
      <button type="button" class="btn" data-cl="up"${i > 0 ? '' : ' disabled'}>Move up</button><button type="button" class="btn" data-cl="down"${i < c.stages.length - 1 ? '' : ' disabled'}>Move down</button><span class="sp"></span>
      <button type="button" class="btn danger${clArm === 'st:' + s.id ? ' armed' : ''}" data-cl="rmst">${clArm === 'st:' + s.id ? 'Remove? Click again' : 'Remove this stage'}</button></div>
    <div class="cl-grid"><label class="f">Stage name<input type="text" data-cname="1" value="${esc(s.name)}" placeholder="${esc(d.t)}"></label>${addSel}</div>`; }
/* redrawn only when its content changed, and never under the cursor: typing in a field must not lose the focus */
function renderClone(force){ const el = $('#clonePanel'); if (!el || !PROJ || !(curStep === 'transform' || curStep.startsWith('clone:'))) return; const h = clPanelHtml(), ae = document.activeElement, inside = el.contains(ae);
  if (h === clHtml && !force) return; if (!force && inside && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) return;
  const key = inside ? ['cf', 'at', 'cst', 'cfrom', 'cext', 'cck', 'cadd', 'cname', 'cl', 'v', 'ag', 'agAdj', 'agTool', 'agCal', 'calIdx', 'laneK', 'laneIdx', 'bandK', 'bandIdx'].filter(k => ae.dataset[k] != null).map(k => `[data-${k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${ae.dataset[k]}"]`).join('') : '';
  clHtml = h; el.innerHTML = h; if (key) { const n = el.querySelector(key); if (n) n.focus(); } agPaint(); }
function clChanged(redraw){ syncCloneType(); if (clAutoFill()) renderPrep(); renderSteps(); if (redraw) renderClone(true); if (PROJ && curStep.startsWith('clone:')) { const f = curFig(); if (f) { cur = f.id; const r = buildFig(f, true); G = r.geo; if (r.svg) paper.innerHTML = r.svg; } } queueSave(); }
const clAt = id => { for (const s of CL().stages) { const a = s.at.find(x => x.id === id); if (a) return {s, a}; } return null; };
function onCloneField(e){ const t = e.target, c = CL();
  if (t.classList.contains('cl-gel-file')) {
    if (t.files && t.files.length) {
      const s = c.stages.find(x => 'clone:' + x.id === curStep);
      if (s) handleAgaroseGelUpload(t.files[0], s);
    }
    return;
  }
  if (t.dataset.agTool) {
    const s = agStage();
    if (s && s.gel && t.value !== '') {
      const k = t.dataset.agTool === 'rotN' ? 'rot' : t.dataset.agTool; agSetAdj(s, k, t.value);
      const a = agAdj(s.gel), sync = (sel, v) => { const n = $(sel); if (n && n !== t) n.value = v; };
      if (k === 'rot') { sync('#ag-rot', a.rot); sync('#ag-rot-n', a.rot); }
      else { const o = $(`#ag-${k}-v`); if (o) o.textContent = a[k] + '%'; }
      agPaint(); clChanged(e.type === 'change');
    }
    return;
  }
  if (t.dataset.ag || t.dataset.agAdj) {
    const s = c.stages.find(x => 'clone:' + x.id === curStep);
    if (s) {
      s.gel = s.gel || {};
      const k = t.dataset.ag || t.dataset.agAdj;
      s.gel[k] = (t.type === 'checkbox') ? t.checked : t.value;
      if (k === 'brightness' || k === 'contrast') {
        s.gel.adjustments = s.gel.adjustments || {};
        s.gel.adjustments[k] = t.value;
        if (t.value && t.value !== '100' && t.value !== '0') {
          s.gel.adjBrightnessContrast = true;
          const chk = document.querySelector('#ag-adj-brightness');
          if (chk) chk.checked = true;
        }
      }
      if (k === 'orientation') {
        s.gel.bottomToTop = (t.value === 'bottom-to-top');
      }
      if (k === 'bottomToTop') {
        s.gel.orientation = t.checked ? 'bottom-to-top' : (s.gel.orientation === 'bottom-to-top' ? 'top-to-bottom' : (s.gel.orientation || ''));
      }
      if (k === 'pct' && s.at && s.at[0]) s.at[0].f.pct = t.value;
      if (k === 'ladderPreset') {
        if (t.value === 'custom') {
          s.gel.ladderCat = '';
          const elCat = $('#ag-ladder-cat'); if (elCat) elCat.value = '';
        } else if (AG_LADDERS[t.value]) {
          const p = AG_LADDERS[t.value]; s.gel.ladderProduct = p.name; s.gel.ladderManufacturer = p.manufacturer; s.gel.ladderCat = p.catalog; s.gel.ladderSizes = p.sizes;
          const elProd = $('#ag-ladder-product'); if (elProd) elProd.value = p.name;
          const elMfr = $('#ag-ladder-manufacturer'); if (elMfr) elMfr.value = p.manufacturer;
          const elCat = $('#ag-ladder-cat'); if (elCat) elCat.value = p.catalog;
          const elSizes = $('#ag-ladder-sizes'); if (elSizes) elSizes.value = p.sizes;
        }
      }
      if (k === 'ladderProduct' && s.at && s.at[0]) s.at[0].f.ladder = t.value;
      if (k === 'ladderPreset' || k === 'ladderSizes' || k === 'ladderProduct') {
        const valid = agSizes(s.gel.ladderSizes);
        if (Array.isArray(s.gel.calPoints)) s.gel.calPoints = s.gel.calPoints.filter(q => q && valid.some(bp => Math.abs(bp - +q.bp) < 1e-6));
        agSyncBandSizes(s.gel);
      }
      if (k === 'notes') {
        s.gel.deviations = t.value;
        if (s.at && s.at[0] && !s.at[0].f._n) s.at[0].f._n = t.value;
      }
      if (k === 'date' && s.at && s.at[0] && !s.at[0].f._d) s.at[0].f._d = t.value;
      if (k === 'operator' && s.at && s.at[0] && !s.at[0].f._op) s.at[0].f._op = t.value;
      if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
      clChanged(t.tagName === 'SELECT' || t.type === 'checkbox' || e.type === 'change');
    }
    return;
  }
  if (t.dataset.laneK) {
    const s = c.stages.find(x => 'clone:' + x.id === curStep);
    if (s && s.gel && s.gel.lanes) {
      const idx = +t.dataset.laneIdx;
      if (s.gel.lanes[idx]) {
        s.gel.lanes[idx][t.dataset.laneK] = t.value;
        if (idx === 1 && t.dataset.laneK === 'expected' && s.at && s.at[0]) s.at[0].f.expSize = t.value;
        agSyncBandSizes(s.gel);
        agSyncLaneBands(s.gel);
        clChanged(e.type === 'change');
      }
    }
    return;
  }
  if (t.dataset.agCal) {
    const s = c.stages.find(x => 'clone:' + x.id === curStep), i = +t.dataset.calIdx;
    if (s && s.gel && Array.isArray(s.gel.calPoints) && s.gel.calPoints[i]) {
      s.gel.calPoints[i][t.dataset.agCal] = t.value;
      agSyncBandSizes(s.gel);
      clChanged(e.type === 'change');
    }
    return;
  }
  if (t.dataset.bandK) {
    const s = c.stages.find(x => 'clone:' + x.id === curStep);
    if (s && s.gel && Array.isArray(s.gel.bands)) {
      const idx = +t.dataset.bandIdx;
      const b = s.gel.bands[idx];
      if (b) {
        const k = t.dataset.bandK;
        if (t.type === 'checkbox') {
          b[k] = t.checked;
        } else {
          b[k] = t.value;
          if (k === 'observed') b._userSetObs = hasTxt(t.value);
        }
        if (k === 'lane') {
          b.lane = +t.value;
          b.laneIdx = +t.value;
          const l = s.gel.lanes && s.gel.lanes[b.lane];
          if (l && !hasTxt(b.sampleId)) b.sampleId = l.label || '';
        }
        if (k === 'expected' || k === 'observed') {
          b.diff = agDiffBp(b.observed, b.expected);
          const diffEl = document.querySelector(`#ag-band-diff-${idx}`);
          if (diffEl) diffEl.textContent = b.diff || '—';
        }
        if (k === 'category') {
          agSyncBandSizes(s.gel);
        }
        agSyncLaneBands(s.gel);
        if (s.gel.results) s.gel.results.bands = s.gel.bands;
        if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
        clChanged(e.type === 'change' || t.tagName === 'SELECT' || t.type === 'checkbox');
      }
    }
    return;
  }
  if (t.dataset.cname) { const s = c.stages.find(x => 'clone:' + x.id === curStep); if (s) { s.name = t.value; const h2 = $('#ssTitle'); if (h2) h2.textContent = clTitle(s); clHtml = clPanelHtml(); clChanged(false); } return; }
  if (t.dataset.cext) { c.ext[t.dataset.cext] = t.value; clChanged(t.tagName === 'SELECT' || e.type === 'change'); return; }
  if (t.dataset.cadd) { const v = t.value, cur = c.stages.find(x => 'clone:' + x.id === curStep); if (!v) return; let s = null;
    if (v === 'cc:all') CL_CC.forEach(k => { const x = c.stages.find(q => q.kind === k) || clAddStage(k); s = s || x; }); else if (clHas(CL_KIND, v)) s = clAddStage(v, '', cur && cur.id); if (!s) return;
    selectStep('clone:' + s.id); queueSave(); return; }
  if (t.dataset.cst) { const r = clAt(t.dataset.cst); if (r) { r.a.st = clHas(CL_ST, t.value) ? t.value : 'todo'; clOpen = r.a.id; clChanged(true); } return; }
  if (t.dataset.cfrom) { const r = clAt(t.dataset.cfrom); if (r) { r.a.from = t.value; clOpen = r.a.id; clChanged(true); } return; }
  const r = t.dataset.at ? clAt(t.dataset.at) : null; if (!r) return; clOpen = r.a.id;
  if (t.dataset.cck) { if (t.checked) r.a.ck[t.dataset.cck] = 1; else delete r.a.ck[t.dataset.cck]; clChanged(false); return; }
  if (t.dataset.cf) { const k = t.dataset.cf; if (t.type === 'checkbox') { if (t.checked) r.a.f[k] = true; else delete r.a.f[k]; } else if (t.value === '') delete r.a.f[k]; else r.a.f[k] = t.value;
    if (r.s && r.s.kind === 'gel' && r.s.gel) { if (k === 'pct') r.s.gel.pct = t.value; if (k === 'ladder') r.s.gel.ladderProduct = t.value; }
    clChanged(t.tagName === 'SELECT' || t.type === 'checkbox' || e.type === 'change'); } }
function onCloneClick(e){ const sw = e.target.closest('[data-ctype]'); if (sw) { setCloning(sw.getAttribute('aria-checked') !== 'true'); return; }
  const b = e.target.closest('[data-cl]'); if (!b) return; const c = CL(), w = b.dataset.cl, v = b.dataset.v || '', s = c.stages.find(x => 'clone:' + x.id === curStep), i = s ? c.stages.indexOf(s) : -1;
  const arm = k => { if (clArm === k) { clArm = ''; return true; } clArm = k; renderClone(true); return false; };
  if (w !== 'rmat' && w !== 'rmst') clArm = '';
  if (w === 'ag-pick-band' && s && s.kind === 'gel') {
    s.gel = s.gel || {}; s.gel.calPoints = Array.isArray(s.gel.calPoints) ? s.gel.calPoints : [];
    s.gel.calPoints.push({y:'', bp:+b.dataset.size}); clChanged(true); return;
  }
  if (w === 'ag-add-cal' && s && s.kind === 'gel') {
    const sizes = agSizes(s.gel && s.gel.ladderSizes); s.gel = s.gel || {}; s.gel.calPoints = Array.isArray(s.gel.calPoints) ? s.gel.calPoints : [];
    s.gel.calPoints.push({y:'', bp:sizes[0] || ''}); clChanged(true); return;
  }
  if (w === 'ag-remove-cal' && s && s.kind === 'gel' && s.gel && Array.isArray(s.gel.calPoints)) {
    s.gel.calPoints.splice(+b.dataset.calIdx, 1); clChanged(true); return;
  }
  if (w === 'add-ag-band') {
    if (s && s.kind === 'gel') {
      s.gel = s.gel || {};
      s.gel.bands = Array.isArray(s.gel.bands) ? s.gel.bands : [];
      const rawIdx = b.dataset.laneIdx != null ? +b.dataset.laneIdx : 1;
      const laneIdx = s.gel.lanes && s.gel.lanes.length ? Math.max(0, Math.min(rawIdx, s.gel.lanes.length - 1)) : 0;
      const lane = (s.gel.lanes && s.gel.lanes[laneIdx]) || {};
      const newBand = {
        lane: laneIdx,
        laneIdx: laneIdx,
        sampleId: lane.label || (lane.type === 'DNA ladder' ? 'Ladder' : ('Sample ' + (laneIdx + 1))),
        migration: lane.migration != null ? String(lane.migration) : '',
        observed: '',
        expected: lane.expected || '',
        diff: '',
        category: 'Expected product',
        intensity: '',
        selected: false,
        notes: '',
        confidence: 'Confirmed',
        _userSetObs: false
      };
      s.gel.bands.push(newBand);
      agSyncLaneBands(s.gel);
      agSyncBandSizes(s.gel);
      if (s.gel.results) s.gel.results.bands = s.gel.bands;
      if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
      clChanged(true);
    }
    return;
  }
  if (w === 'rm-ag-band') {
    if (s && s.kind === 'gel' && s.gel && Array.isArray(s.gel.bands)) {
      const idx = +b.dataset.bandIdx;
      s.gel.bands.splice(idx, 1);
      agSyncLaneBands(s.gel);
      agSyncBandSizes(s.gel);
      if (s.gel.results) s.gel.results.bands = s.gel.bands;
      if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
      clChanged(true);
    }
    return;
  }
  if (w === 'gen-ag-fig') {
    if (s && s.kind === 'gel') {
      s.gel = s.gel || {};
      s.gel.figGenerated = true;
      selectStep('clone:' + s.id);
      render();
      toast('Agarose gel figure generated');
    }
    return;
  }
  if (w === 'ag-auto-lanes') {
    if (s && s.kind === 'gel') agAutoDetectLanes(s).then(() => { clChanged(true); toast(`${s.gel.lanes.length} lanes detected`); });
    return;
  }
  if (w === 'ag-publication') {
    if (s && s.kind === 'gel') { s.gel = s.gel || {}; s.gel.publicationView = !s.gel.publicationView; clChanged(true); }
    return;
  }
  if (w === 'add-ag-lane') {
    if (s && s.kind === 'gel') {
      s.gel = s.gel || {};
      s.gel.lanes = s.gel.lanes || [];
      s.gel.lanes.push({label: '', type: '', expected: ''}); agEvenLanes(s.gel.lanes);
      clChanged(true);
    }
    return;
  }
  if (w === 'rm-ag-lane') {
    if (s && s.kind === 'gel' && s.gel && s.gel.lanes) {
      const idx = +b.dataset.laneIdx;
      if (s.gel.lanes.length > 1) {
        s.gel.lanes.splice(idx, 1); agEvenLanes(s.gel.lanes);
        if (Array.isArray(s.gel.bands)) {
          s.gel.bands.forEach(bd => { const bl = bd.lane != null ? +bd.lane : +bd.laneIdx; if (bl > idx) bd.lane = bd.laneIdx = bl - 1; else if (bl === idx) bd.lane = bd.laneIdx = Math.min(idx, s.gel.lanes.length - 1); });
          agSyncLaneBands(s.gel); agSyncBandSizes(s.gel);
        }
        clChanged(true);
      }
    }
    return;
  }
  if (w === 'split-ag-lane') {
    if (s && s.kind === 'gel' && s.gel && s.gel.lanes) {
      const idx = +b.dataset.laneIdx, l = s.gel.lanes[idx];
      if (l) {
        agNormalizeLanes(s.gel); const half = l.w / 2; l.w = half;
        s.gel.lanes.splice(idx + 1, 0, {label:'', type:'', expected:'', x:l.x + half, w:half});
        if (Array.isArray(s.gel.bands)) {
          s.gel.bands.forEach(bd => { const bl = bd.lane != null ? +bd.lane : +bd.laneIdx; if (bl > idx) bd.lane = bd.laneIdx = bl + 1; });
          agSyncLaneBands(s.gel); agSyncBandSizes(s.gel);
        }
        clChanged(true);
      }
    }
    return;
  }
  if (w === 'merge-ag-lane') {
    if (s && s.kind === 'gel' && s.gel && s.gel.lanes) {
      const idx = +b.dataset.laneIdx; agNormalizeLanes(s.gel); const l = s.gel.lanes[idx], n = s.gel.lanes[idx + 1];
      if (l && n) {
        l.w = n.x + n.w - l.x; s.gel.lanes.splice(idx + 1, 1);
        if (Array.isArray(s.gel.bands)) {
          s.gel.bands.forEach(bd => { const bl = bd.lane != null ? +bd.lane : +bd.laneIdx; if (bl > idx) bd.lane = bd.laneIdx = bl - 1; });
          agSyncLaneBands(s.gel); agSyncBandSizes(s.gel);
        }
        clChanged(true);
      }
    }
    return;
  }
  if (w === 'gel-pick') { const box = b.closest('.cl-gel-upload') || $('#clonePanel'), inp = box.querySelector('.cl-gel-file'); if (inp) inp.click(); return; }
  if (w === 'gel-restore') {
    if (s && s.gel && s.gel.origImage) {
      s.gel.image = s.gel.origImage; s.gel.imageId = s.gel.origImageId || ''; s.gel.name = s.gel.origName;
      if (s.gel.origRawId) s.gel.rawId = s.gel.origRawId;
      s.gel.replaced = false;
      s.gel.adj = null; s.gel.adjImage = null; agCropMode = false; agDrag = null;
      if (s.at && s.at.length) s.at.forEach(a => { if (a.f && a.f.gel) a.f.gel = s.gel.name; });
      if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
      clChanged(true); toast('Restored original gel image');
    }
    return;
  }
  if (w === 'ag-crop' || w === 'ag-uncrop' || w === 'ag-rot-dn' || w === 'ag-rot-up' || w === 'ag-reset') {
    if (s && s.kind === 'gel' && s.gel) {
      agDrag = null;
      if (w === 'ag-crop') agCropMode = !agCropMode;
      else if (w === 'ag-uncrop') { agCropMode = false; agSetAdj(s, 'crop', null); }
      else if (w === 'ag-reset') { agCropMode = false; s.gel.adj = null; s.gel.adjImage = null; if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1; }
      else agSetAdj(s, 'rot', Math.round((agAdj(s.gel).rot + (w === 'ag-rot-up' ? 1 : -1)) * 10) / 10);
      clChanged(true);
    }
    return;
  }
  const upZone = e.target.closest('[data-cl-drop="gel"]');
  if (upZone && !upZone.classList.contains('has-img') && !e.target.closest('button, input')) {
    const inp = upZone.querySelector('.cl-gel-file'); if (inp) inp.click(); return;
  }
  if (w === 'chgwf') { clPickTpl = true; renderClone(true); return; }
  if (w === 'chgwf-cancel') { clPickTpl = false; renderClone(true); return; }
  if (w === 'tpl') { clPickTpl = false; clApply(v); clChanged(true); return; }
  if (w === 'copy') { const t = clLineage(); (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => toast('Lineage report copied'), () => toast('Could not copy. Select the text above instead.')); return; }
  if (w === 'dup' || w === 'rmat') { const r = clAt(v); if (!r) return;
    if (w === 'dup') { const n = {id: clNextId('a'), st: 'todo', from: r.a.from, f: JSON.parse(JSON.stringify(r.a.f)), ck: {}}; delete n.f._d; delete n.f._n; delete n.f._dev; r.s.at.push(n); clOpen = n.id; }
    else { if (!arm('at:' + v)) return; r.s.at = r.s.at.filter(x => x !== r.a); }
    clChanged(true); return; }
  if (!s) return;
  if (w === 'addat') { const n = {id: clNextId('a'), st: 'todo', from: '', f: {}, ck: {}}; s.at.push(n); clOpen = n.id; }
  else if (w === 'dupst') { const last = s.at[s.at.length - 1], ns = clAddStage(s.kind, '', s.id), na = ns.at[0];
    if (last) { na.from = last.from; na.f = JSON.parse(JSON.stringify(last.f)); delete na.f._d; delete na.f._n; delete na.f._dev; }
    clOpen = na.id; selectStep('clone:' + ns.id); queueSave(); return; }
  else if (w === 'skip') s.skip = !s.skip;
  else if (w === 'up' && i > 0) c.stages.splice(i - 1, 0, c.stages.splice(i, 1)[0]);
  else if (w === 'down' && i < c.stages.length - 1) c.stages.splice(i + 1, 0, c.stages.splice(i, 1)[0]);
  else if (w === 'rmst') { if (!arm('st:' + s.id)) return; c.stages = c.stages.filter(x => x !== s); clChanged(false); selectStep('clone:setup'); return; }
  clChanged(true); }
/* Include Cloning (#1433). Switching it off never deletes a record: the cloning steps, their validation and the cloning
   lines in the Methods are only hidden until it is switched on again. */
function setCloning(on){ on = !!on; if (on === !!prep.includeCloning) { syncCloneType(); return; }
  const kept = CL().stages.length; prep.includeCloning = on; CL(); syncCloneType(); tlHtml = ''; clHtml = ''; clPickTpl = false; if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
  const modal = $('#cloneArchiveModal');
  if (on) { if (modal && modal.open) modal.close(); if (clAutoFill()) renderPrep(); selectStep('clone:setup'); }
  else { if (curStep.startsWith('clone:')) selectStep('construct'); else { renderSteps(); renderClone(true); render(); }
    if (kept) { if (modal && typeof modal.show === 'function' && !modal.open) modal.show(); }
    else if (modal && modal.open) modal.close(); }
  queueSave(); }
function syncCloneType(){ const el = $('#projType'); if (el) el.setAttribute('aria-checked', prep.includeCloning ? 'true' : 'false'); const rs = $('#projCloneRestore'); if (rs) rs.hidden = !!(prep.includeCloning || !CL().stages.length); }
$('#clonePanel').addEventListener('input', onCloneField);
$('#clonePanel').addEventListener('change', onCloneField);
$('#clonePanel').addEventListener('click', onCloneClick);
$('#clonePanel').addEventListener('pointerdown', e => { const hit = e.target.closest('#ag-canvas, .cl-gel-preview'), cv = $('#ag-canvas'); if (!hit || !cv || !agCropMode) return; e.preventDefault(); const f = agFrac(cv, e); agDrag = {x0: f.x, y0: f.y, x: f.x, y: f.y, w: 0, h: 0}; try { cv.setPointerCapture(e.pointerId); } catch (_) {} });
window.addEventListener('pointermove', e => { const cv = $('#ag-canvas'); if (!cv || !agCropMode || !agDrag) return; const f = agFrac(cv, e);
  agDrag.x = Math.min(agDrag.x0, f.x); agDrag.y = Math.min(agDrag.y0, f.y); agDrag.w = Math.abs(f.x - agDrag.x0); agDrag.h = Math.abs(f.y - agDrag.y0); agPaint(); });
window.addEventListener('pointerup', e => { const cv = $('#ag-canvas'), d = agDrag; if (!cv || !agCropMode || !d) return; agDrag = null; const s = agStage(); if (!s || !s.gel) return;
  if (d.w > 0.01 && d.h > 0.01) { agSetAdj(s, 'crop', {x: d.x, y: d.y, w: d.w, h: d.h}); agCropMode = false; clChanged(true); } else agPaint(); });
$('#clonePanel').addEventListener('dragover', e => {
  const dropZone = e.target.closest('[data-cl-drop="gel"]');
  if (dropZone) { e.preventDefault(); e.stopPropagation(); dropZone.classList.add('over'); }
});
$('#clonePanel').addEventListener('dragleave', e => {
  const dropZone = e.target.closest('[data-cl-drop="gel"]');
  if (dropZone && !dropZone.contains(e.relatedTarget)) dropZone.classList.remove('over');
});
$('#clonePanel').addEventListener('drop', async e => {
  const dropZone = e.target.closest('[data-cl-drop="gel"]');
  if (dropZone) {
    e.preventDefault(); e.stopPropagation(); dropZone.classList.remove('over');
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
      const c = CL(), s = c.stages.find(x => 'clone:' + x.id === curStep);
      if (s) await handleAgaroseGelUpload(e.dataTransfer.files[0], s);
    }
  }
});
$('#projType').addEventListener('click', () => setCloning(!prep.includeCloning));
$('#projCloneRestore').addEventListener('click', () => setCloning(true));
$('#cloneArchiveCancel').addEventListener('click', () => { const m = $('#cloneArchiveModal'); if (m && m.open) m.close(); setCloning(true); });
$('#cloneArchiveConfirm').addEventListener('click', () => { const m = $('#cloneArchiveModal'); if (m && m.open) m.close(); });
$('#cloneArchiveModal').addEventListener('cancel', e => { e.preventDefault(); const m = $('#cloneArchiveModal'); if (m && m.open) m.close(); setCloning(true); });
window.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const m = $('#cloneArchiveModal'); if (m && m.open) { e.preventDefault(); m.close(); setCloning(true); } });
let agLaneDrag = null;
$('#clonePanel').addEventListener('pointerdown', e => { const z = e.target.closest('#ag-lane-editor .ag-lane-zone'); if (!z || !curStep.startsWith('clone:')) return; const s = CL().stages.find(x => 'clone:' + x.id === curStep); if (!s || !s.gel) return;
  const r = z.parentNode.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, i = +z.dataset.agLane, l = agNormalizeLanes(s.gel)[i], edge = Math.min(.035, 9 / r.width);
  agLaneDrag = {s, i, x, l:l.x, w:l.w, mode:x - l.x < edge ? 'left' : l.x + l.w - x < edge ? 'right' : 'move'}; e.preventDefault(); });
window.addEventListener('pointermove', e => { if (!agLaneDrag) return; const d = agLaneDrag, g = d.s.gel, L = agNormalizeLanes(g), l = L[d.i], ed = document.querySelector('#ag-lane-editor .ag-lane-overlay'); if (!l || !ed) return; const r = ed.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), dx = x - d.x, left = d.i ? L[d.i - 1].x + L[d.i - 1].w + .005 : 0, right = d.i < L.length - 1 ? L[d.i + 1].x - .005 : 1;
  if (d.mode === 'move') l.x = Math.max(left, Math.min(right - d.w, d.l + dx)); else if (d.mode === 'left') { const nx = Math.max(left, Math.min(d.l + d.w - .025, d.l + dx)); l.w = d.w + d.l - nx; l.x = nx; } else l.w = Math.max(.025, Math.min(right - d.l, d.w + dx)); agPaintLanes(g); });
window.addEventListener('pointerup', () => { if (!agLaneDrag) return; const d = agLaneDrag; agLaneDrag = null; agNormalizeLanes(d.s.gel); clChanged(true); });
