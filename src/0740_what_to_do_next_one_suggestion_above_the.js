/* ---------- what to do next: one suggestion above the figure, with a button that takes you there ---------- */
const nextHidden = new Set(), smooth = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
/* in a project, only suggestions about the step on screen show, so the bar never talks about another step */
function nextHere(k){ if (!PROJ) return true; const [a, b] = String(k).split(':');
  if (a === 'start' || a === 'gel' || a === 'prep') return false;
  if (a === 'pool' || a === 'sec') return curStep === 'run:' + b;
  if (['labels', 'amb', 'ladder', 'sat', 'miss', 'order'].includes(a)) { if (cur === b) return true; const lane = STEP_LANE(curStep), g = gels.find(x => x.id === b); return !!(lane && g && lanesFor(g, lane).length); }
  return true; }
function nextStep(){
  const real = traces.filter(t => !t.ex);
  if (projUndo) { const _n = {k: 'undoOpen', t: 'Project opened over your previous work.', go: 'Undo', act: () => { const u = projUndo; projUndo = null; openProject(u, 'previous work', true); }}; if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n; }
  if (!runs.length && !real.length && !gels.length) { const _n = {k: 'start', t: 'Drop ÄKTA or HPLC exports, or a gel image, to begin.', go: 'Choose data files', act: () => $('#file').click()}; if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n; }
  const truncL = G && G.truncTitles || [], trunc = truncL.find(x => !nextHidden.has('trunc:' + x.id + ':' + x.shown));
  if (trunc) {
    const fk0 = (curFig() || {}).kind, who = trunc.letter ? `Panel ${trunc.letter}` : 'Panel';
    const _n = {k: 'trunc:' + trunc.id + ':' + trunc.shown, t: `${who} title ("${trunc.shown}") is cut off because the full name is too long to fit.`, go: 'Edit title', act: () => {
      if (PROJ && fk0 === 'workflow' && wfItem(trunc.id)) { wfSel = trunc.id; wfSelKey = ''; renderWfTool(); const ti = $('#wfT'); if (ti) { ti.scrollIntoView({behavior: smooth(), block: 'nearest'}); ti.focus(); ti.select(); } return; }
      if (PROJ && isManId(trunc.id)) { const mi = $('#man-name'); if (mi) { mi.scrollIntoView({behavior: smooth(), block: 'center'}); mi.focus(); mi.select(); } return; }
      if (PROJ && !runs.some(r => r.id === trunc.id) && wfItem(trunc.id)) { selectStep('figure'); wfSel = trunc.id; wfSelKey = ''; renderWfTool(); const ti = $('#wfT'); if (ti) { ti.focus(); ti.select(); } return; }
      if (PROJ && fk0 === 'passport' && runs.some(r => r.id === trunc.id)) selectStep('run:' + trunc.id);
      const card = document.querySelector(`.trace.run[data-id="${trunc.id}"]`);
      if (card && !trunc.runOnly) { const d = card.querySelector('details[data-fold="figtext"]'); if (d) d.open = true; }
      const inp = document.getElementById((trunc.runOnly ? 'n' : 'sn') + trunc.id) || document.getElementById('n' + trunc.id);
      if (inp) { inp.scrollIntoView({behavior: smooth(), block: 'center'}); setTimeout(() => { inp.focus(); if (inp.select) inp.select(); }, 150); }
    }};
    if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n;
  }
  const steps = runs.filter(r => r.inWf && !isSec(r) && !r.isStd), openGrp = x => { const sec = x && x.closest('.grp'); if (sec) { sec.classList.remove('collapsed'); const h = sec.querySelector(':scope > h2'); if (h) h.setAttribute('aria-expanded', 'true'); } };
  /* a step for the figure on screen comes first, so the button never edits something out of view */
  const noPools = steps.filter(r => !String(r.shade || '').trim() && fracSegments(r, (uvOf(r) && uvOf(r).xs[uvOf(r).xs.length - 1]) || 0).some(s => !s.waste)), noPool = noPools.find(r => r.id === cur && !nextHidden.has('pool:' + r.id)) || (curGel() ? null : noPools.find(r => !nextHidden.has('pool:' + r.id)));
  if (noPool && (noPool.id === cur || cur === 'workflow')) { const _n = {k: 'pool:' + noPool.id, t: `Set the pooled fractions for ${noPool.id === cur ? 'this run' : shortRunName(noPool)}.`, go: 'Suggest fractions', act: () => { const c = document.querySelector(`.trace.run[data-id="${noPool.id}"] [data-act="suggest"]`); if (c) c.click(); }}; if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n; }
  if (noPool) { const _n = {k: 'pool:' + noPool.id, t: `${shortRunName(noPool)} has no pooled fractions.`, go: 'Open run', act: () => { selectFig(noPool.id); const el = $('#sh' + noPool.id); if (el) { el.scrollIntoView({behavior: smooth(), block: 'center'}); setTimeout(() => el.focus(), 250); } }}; if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n; }
  const f0 = curFig(), fk = f0 ? f0.kind : 'overlay', secHere = fk === 'workflow' || fk === 'cal' || fk === 'overlay' || (fk === 'run' && isSec(f0.run));
  const secR = secHere && (fk === 'run' && isSec(f0.run) && !f0.run.isStd ? f0.run : runs.find(r => isSec(r) && !r.isStd)); if (secR && opt.secStds) { const f = secFit(secCalFor(secR)); if (!f || !f.mw) { const _n = {k: 'sec:' + secR.id, t: `Calibrate the column to size the peaks in ${stepTitle(secR) !== secR.name ? stepTitle(secR).toLowerCase() : secR.name}.`, go: 'Open SEC settings', act: () => openSecSettings(secR.id)}; if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n; } }
  if (runs.length && !gels.length && steps.length && (fk === 'workflow' || (fk === 'run' && !isSec(f0.run)))) { const _n = {k: 'gel', t: 'Optional: add a gel to show its lanes under each run.', go: 'Add gel image', act: () => $('#gelFile').click()}; if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n; }
  const gOrder = gels.slice().sort((a, b) => (b.id === cur) - (a.id === cur));
  for (const g of gOrder) { if (fk === 'run' && isSec(f0.run)) break; if (fk === 'gel' && g.id !== cur) continue; const labs = gelLabels(g), dflt = labs[0] === 'M' && labs.slice(1).every((t, i) => t === String(i + 1));
    if (dflt) { const _n = {k: 'labels:' + g.id, t: `Select lane labels in the sidebar for ${g.name}, one per lane.`, go: 'Go to lanes', act: () => { selectFig(g.id); const d = document.querySelector('details[data-sub="glanes"]'); openGrp(d); if (d) d.open = true; const el = $('#g-labels'); openGrp(el); if (el) { el.scrollIntoView({behavior: smooth(), block: 'center'}); setTimeout(() => el.focus(), 300); } }}; if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n; }
    gelLabels(g).forEach((_, i) => laneAssign(g, i)); const ambS = new Set(Object.keys((g._auto && g._auto.amb) || {}).filter(i => !(g.assign || [])[i]).map(Number));
    /* a lane named like a fraction whose run the app picked among several (Suggested, #2678) counts as ambiguous too. Suggested context lanes (Lys, FT) do not */
    labs.forEach((l, i) => { if (ambS.has(i)) return; const m = laneMatch(g, i), parts = String(l).trim().toUpperCase().split(RANGE_SPLIT_RE).filter(Boolean); if (m.st === 'suggested' && m.why !== 'gel' && parts.length && parts.every(t => FRAC_NAME_RE.test(t))) ambS.add(i); }); const amb = ambS.size;
    if (amb) { const _n = {k: 'amb:' + g.id + ':' + amb, t: `${amb} lane${amb === 1 ? '' : 's'} on ${g.name} name${amb === 1 ? 's a fraction' : ' fractions'} found in more than one run. Pick the run for ${amb === 1 ? 'it' : 'them'}, or set each run's pooled fractions.`, go: 'Go to lanes', act: () => { selectFig(g.id); const d = document.querySelector('details[data-sub="glanes"]'); if (d) { openGrp(d); d.open = true; const x = document.getElementById('la' + Math.min(...ambS)) || $('#laneTable'); if (x) { x.scrollIntoView({behavior: smooth(), block: 'center'}); if (x.focus) setTimeout(() => x.focus(), 250); } } }}; if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n; }
    if (lanesFor(g, 'marker').length && g.marks.length < 2) { const _n = {k: 'ladder:' + g.id, t: `Ladder not found on ${g.name}.`, go: 'Go to ladder', act: () => { selectFig(g.id); const d = document.querySelector('details[data-sub="gladder"]'); if (d) { openGrp(d); d.open = true; d.scrollIntoView({behavior: smooth(), block: 'center'}); } }}; if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n; }
    /* lanes that name a fraction the run never collected, and lanes out of elution order (their connectors cross) */
    { const labsG = gelLabels(g), go = () => { selectFig(g.id); const d = document.querySelector('details[data-sub="glanes"]'); if (d) { openGrp(d); d.open = true; $('#g-labels').scrollIntoView({behavior: smooth(), block: 'center'}); } };
      const miss = [], seq = new Map();
      labsG.forEach((l, i) => { const id = laneAssign(g, i), r = runs.find(x => x.id === id); if (!r) return; const tok = String(l).trim().split(RANGE_SPLIT_RE)[0]; if (!/^[A-Z]{0,3}\d{1,3}('|#\d+|\(\d+\))?$|^\d+\.[A-Z]\.\d+$/i.test(tok)) return;
        const k = fracIdx(r, tok, null, shadeSet(r)); if (k < 0) miss.push(laneShow(l)); else { if (!seq.has(id)) seq.set(id, []); seq.get(id).push({k, l: laneShow(l)}); } });
      if (miss.length) { const _n = {k: 'miss:' + g.id + ':' + miss.join(','), t: `${miss.slice(0, 3).join(', ')} on ${g.name} ${miss.length === 1 ? "isn't a fraction" : "aren't fractions"} of its run, so ${miss.length === 1 ? 'it gets' : 'they get'} no connector. Check the label or the run.`, go: 'Go to lanes', act: go}; if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n; }
      for (const [id, q] of seq) { const bad = q.findIndex((v, j) => j && v.k < q[j - 1].k); if (bad > 0) { const _n = {k: 'order:' + g.id + ':' + id, t: `On ${g.name}, ${q[bad].l} comes after ${q[bad - 1].l} but eluted before it, so its connector crosses the others. Reorder the lanes or check the label.`, go: 'Go to lanes', act: go}; if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n; } } }
    const sat = gelSaturated(g); if (sat.length) { const _n = {k: 'sat:' + g.id + ':' + sat.join(','), t: `${sat.slice(0, 3).join(', ')}${sat.length > 3 ? ` and ${sat.length - 3} more` : ''} on ${g.name} ${sat.length === 1 ? 'is' : 'are'} saturated, so bands there can't be read. Load less or use a shorter exposure. Adjust levels for the whole gel, never one lane.`, go: 'Go to levels', act: () => { selectFig(g.id); const d = document.querySelector('details[data-sub="gcrop"]'); if (d) { openGrp(d); d.open = true; d.scrollIntoView({behavior: smooth(), block: 'center'}); } }}; if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n; } }
  const r = noPools.find(x => !nextHidden.has('pool:' + x.id)); if (r) { const _n = {k: 'pool:' + r.id, t: `${shortRunName(r)} has no pooled fractions.`, go: 'Open run', act: () => { selectFig(r.id); const el = $('#sh' + r.id); if (el) { el.scrollIntoView({behavior: smooth(), block: 'center'}); setTimeout(() => el.focus(), 250); } }}; if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n; }
  if (fk === 'workflow' && prep.on && !prepSteps().length) { const _n = {k: 'prep', t: 'Optional: add the plasmid and the expression conditions to show the whole prep.', go: 'Construct and expression', act: () => { const pn = $('#prepPanel'); if (pn) { openGrp(pn); pn.scrollIntoView({behavior: smooth(), block: 'start'}); } }}; if (!nextHidden.has(_n.k) && nextHere(_n.k)) return _n; }
  return null;
}
function renderNext(){ const n = nextStep(), bar = $('#nextBar'); if (!n || nextHidden.has(n.k)) { bar.hidden = true; return; } bar.hidden = false;
  /* how many suggestions are waiting: hide one to see the next */
  let more = 0; { const saved = new Set(nextHidden); nextHidden.add(n.k); for (let q = 0; q < 12; q++) { const m = nextStep(); if (!m) break; more++; nextHidden.add(m.k); } nextHidden.clear(); saved.forEach(x => nextHidden.add(x)); }
  $('#nextText').textContent = n.t + (more ? ` (${more} more: hide this to see the next)` : '');
  const go = $('#nextGo'); go.hidden = !n.go; go.textContent = n.go || ''; go.onclick = n.act || null; bar.dataset.k = n.k; }
$('#nextHide').addEventListener('click', () => { const k = $('#nextBar').dataset.k; if (k === 'undoOpen') projUndo = null; else nextHidden.add(k); renderNext(); fitPreview(); if (wfSel) renderWfTool(); });
