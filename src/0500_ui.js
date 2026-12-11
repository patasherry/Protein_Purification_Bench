/* ---------- UI ---------- */
const paper = $('#paper'), list = $('#list');
function showWorkflowFull(){
  const f = curFig(), modal = $('#wfFullModal'), body = $('#wfFullModalFig');
  if (!f || f.kind !== 'workflow' || !modal || !body) return;
  const res = withOpt({wfFull: true}, () => buildWorkflow());
  if (!res.svg) return toast('Nothing to show yet');
  body.innerHTML = res.svg;
  if (!modal.open) modal.showModal();
}
$('#wfFullView').addEventListener('click', showWorkflowFull);
$('#wfFullModalClose').addEventListener('click', () => $('#wfFullModal').close());
$('#wfFullModal').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('#moreOpts').addEventListener('click', e => { const b = e.target.closest('[data-more-sec]'); if (b) { document.body.classList.add('moreopen'); render(); const sec = [...document.querySelectorAll('#panel > .grp')].find(g => { const h = g.querySelector(':scope > h2'); return h && h.firstChild && h.firstChild.textContent.trim() === b.dataset.moreSec; }); if (sec) { sec.classList.remove('collapsed'); const h = sec.querySelector(':scope > h2'); if (h) h.setAttribute('aria-expanded', 'true'); scrollPanelTo(sec); } } });
$('#moreBtn').addEventListener('click', () => { const sc = $('#panel'), st = sc ? sc.scrollTop : 0, open = document.body.classList.toggle('moreopen'); render(); if (sc) sc.scrollTop = open ? st : Math.min(st, Math.max(0, sc.scrollHeight - sc.clientHeight)); });
/* the ladder is detected automatically whenever the crop, lanes or ladder sizes change, until you mark it by hand */
function ensureLadder(g){
  if (!g || !g.pix || g.marksManual || marking || g._live) return;
  const key = [g.cl, g.cr, g.ct, g.cb, g.rot, g.fine, g.nLanes, g.labels, g.ladder, lanesFor(g, 'marker').join(','), JSON.stringify(DET)].join('|');
  if (g._ladKey === key) return; g._ladKey = key;
  if (!lanesFor(g, 'marker').length || ladderVals(g).length < 2) { g.marks = g.marks.filter(m => !m.auto); g._bands = null; g.ladderMsg = lanesFor(g, 'marker').length ? '' : 'No ladder lane yet. Label it M or pick Ladder in the lane list.'; return; }
  const r = autoLadder(g); g._bands = null;
  if (r.err) { g.marks = g.marks.filter(m => !m.auto); g.ladderMsg = r.err; }
  else { const q = ladderFitErr(g); g.ladderMsg = `Ladder found: ${r.n} of ${r.of} sizes matched.${q != null && q > 25 ? ` One mark is off a smooth curve by ${Math.round(q)}%, so check the ladder choice and the marks.` : ''}`; }
}
/* one-line status on each collapsed gel step, so closed steps still show what they hold */
function stepStatus(g){
  const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  const trimmed = g.cl || g.cr || g.ct || g.cb;
  set('st-crop', (g.autoCropped && !g.trimTouched ? 'auto cropped' : trimmed ? 'trimmed' : 'full image') + (g.rot ? `, rotated ${g.rot}°` : ''));
  const labs = gelLabels(g), used = new Set(labs.map((_, i) => laneAssign(g, i)).filter(a => a && a !== 'marker'));
  set('st-lanes', `${labs.length} lanes` + (used.size ? `, ${used.size} run${used.size > 1 ? 's' : ''}` : ', no runs'));
  const nm = g.marks.length, nv = ladderVals(g).length;
  set('st-ladder', !lanesFor(g, 'marker').length ? 'no ladder lane' : nm >= 2 ? `${nm} of ${nv} marked${g.marksManual ? ' by hand' : ''}` : 'not found');
  const tg = g.tags || [], nt = tg.filter(t => isProt(t.kind)).length, nc = tg.filter(t => t.kind === 'contam').length, ed = g.edits || {added: [], removed: []};
  set('st-bands', (nt ? 'target marked' : 'no target yet') + (nc ? `, ${nc} contaminant${nc > 1 ? 's' : ''}` : '') + (ed.added.length + ed.removed.length ? `, ${ed.added.length + ed.removed.length} edits` : ''));
  set('st-cleave', opt.cleaveDetect ? 'on' : 'off');
  { const g0 = curGel(); let nf = 0; if (opt.knownOn && g0 && g0.pix) gelBands(g0).forEach(ln => { if (!ln.marker) ln.bands.forEach(b => { if (!tagOf(g0, ln.i, b) && knownShown(g0, ln.i, b).length) nf++; }); });
    set('st-known', opt.knownOn ? `${(opt.known || []).filter(k => k.on).length} active${g0 && g0.pix ? `, ${nf} flagged` : ''}` : 'off'); }
  { const ko = $('#knownOpts'), kc = $('#o-knownCount'), d = document.querySelector('details[data-sub="gknown"]'); if (ko) ko.hidden = !opt.knownOn; if (kc) kc.closest('label').hidden = !opt.knownOn; if (d) d.classList.toggle('koff', !opt.knownOn); }
  syncGelLoadStatus(g);
}
function render(){ RENDER_ID++; RENDERING++; try { return renderPass(); } finally { RENDERING--; } }
function renderPass(){
  syncUndo();
  { const qn = document.getElementById('quickNote'); if (qn) qn.hidden = !quickHasWork(); }
  document.body.classList.toggle('secstds', !!opt.secStds);
  gels.forEach(ensureLadder);
  if (PROJ && curStep === 'hplc' && !traces.some(t => !t.ex)) { curStep = 'construct'; cur = 'step:construct'; }  /* the last plain trace was removed, and its step with it */
  if (PROJ && (curStep.startsWith('cal:') || curStep.startsWith('assay:')) && !figures().some(f => f.id === curStep)) { const sr = curStep.startsWith('cal:') && runs.find(isSec); curStep = sr ? 'run:' + sr.id : 'construct'; cur = sr ? sr.id : 'step:construct'; }
  if (PROJ && curStep === 'final' && cur === 'step:construct' && FIN_KEYS.some(k => hasTxt(prep[k])) && !finHasPlot()) cur = 'step:final';
  const f = curFig(); if (f) cur = f.id;
  const {svg, geo} = buildFig(f, true); G = geo;
  paper.innerHTML = svg || '<div class="empty"><p>Load a CSV or ASCII export to start.</p><button type="button" class="btn primary" id="paperPick">Choose data files</button></div>';
  { const ps = svg && paper.querySelector('svg'); if (ps) { ps.setAttribute('role', 'img'); ps.setAttribute('aria-label', figLabel(f)); } }
  const kind = f ? f.kind : 'overlay';
  if (kind === 'cal') $('#panel').dataset.cal = '1'; else delete $('#panel').dataset.cal;
  document.body.classList.toggle('stepfig', kind === 'step'); document.body.classList.toggle('onhplc', !!PROJ && kind === 'overlay');
  { const g = curGel(), ls = $('#ladderStatus'), dh = $('#g-darkHint'), dc = document.querySelector('details[data-sub="gcrop"]'); const isDark = !!(g && !g.invert && gelRawMedian(g) < 64);
    if (ls) { let msg = g ? (g.ladderMsg || '') : ''; if (isDark) msg = (msg ? msg + ' ' : '') + 'Dark background: check Invert (#g-invert) under Crop and contrast.'; ls.textContent = msg; }
    if (dh) { dh.hidden = !isDark; }
    if (g) stepStatus(g);
    if (dc && !($('#panelSearch') && $('#panelSearch').value.trim())) { let sv = null; try { sv = localStorage.getItem('hfb-sub-gcrop'); } catch (e) {}
      const setDc = want => { dc._usr = 0; if (dc.open !== want) dc.open = want; };
      if (MODE === 'proj' && g) { dc._projAuto = 1; setDc(isDark ? true : (opt.gelAutoCrop && g.autoCropped && !g.trimTouched) ? sv === '1' : sv !== '0'); }
      else if (MODE !== 'proj' && dc._projAuto) { dc._projAuto = 0; setDc(sv !== '0'); } } }
  document.querySelectorAll('[data-for]').forEach(el => { el.hidden = !el.dataset.for.split(' ').includes(kind); });
  /* in a project the panel shows only what the current step needs */
  if (PROJ) { const sk = curStep.startsWith('clone:') ? 'clone' : (curStep === 'construct' && kind === 'struct') ? 'construct' : (curStep === 'expr' && kind === 'growth') ? 'expr' : curStep.startsWith('btw:') && (kind === 'run' || kind === 'conc') ? 'btw' : kind === 'cal' ? 'cal' : kind === 'assay' ? 'assay' : kind === 'step' ? (curStep === 'final' && f.step !== 'final' ? 'final' /* no run yet: the figure falls back to another step's, but the panel is the Final sample's (#2048) */ : isManId(f.step) ? 'man' : f.step) : kind === 'run' ? 'run' : kind === 'gel' ? 'gel' : kind === 'overlay' ? 'hplc' : curStep === 'final' ? 'final' : 'figure';
    document.querySelectorAll('#panel [data-step]').forEach(el => { if (el.closest('#stepsPanel, #stepSheet')) return; el.hidden = !el.dataset.step.split(' ').includes(sk); });
    document.querySelectorAll('#prepPanel details.sub').forEach(d => { d.hidden = ({pcon: 'construct', ptr: 'transform', pexp: 'expr', plys: 'lysis', pclv: 'cleave', pbtw: 'btw', pman: 'man', pfin: 'final'})[d.dataset.sub] !== sk; if (!d.hidden) d.open = true; });
    if (sk === 'btw') syncBtw(); if (sk === 'man') syncMan(); document.querySelectorAll('#prepPanel > p.hint, #prepPanel > details.tip').forEach(x => { x.hidden = true; }); }
  else { document.querySelectorAll('#panel > [data-step]:not([data-for])').forEach(el => { el.hidden = false; }); document.querySelectorAll('#prepPanel details.sub').forEach(d => { d.hidden = d.dataset.sub === 'ptr' || d.dataset.sub === 'pbtw' || d.dataset.sub === 'pman'; }); }
  /* More options shows when this step has settings to offer */
  renderSec(); renderProt(); renderPrep(); renderND(); syncAssayDerived(); syncQcPassportData(); renderAssays(); grpStatus(); moreSync(); renderNext(); renderWfTool();
  { const mo = $('#moreOpts'), mw = $('#moreWhat'), secs = [...document.querySelectorAll('#panel > .optsec')], any = PROJ && secs.some(x => !x.hidden); mo.hidden = !any;
    if (mw) { const bs = mw._bs || (mw._bs = [...mw.querySelectorAll('[data-more-sec]')]), on = bs.filter(b => secs.some(g => { const h = g.querySelector(':scope > h2'); return !g.hidden && h && h.firstChild && h.firstChild.textContent.trim() === b.dataset.moreSec; })), k = on.map(b => b.dataset.moreSec).join('|');
      if (mw._k !== k) { mw._k = k; const ch = []; on.forEach((b, i) => { if (i) ch.push(i === on.length - 1 ? ' and ' : ', '); ch.push(b); }); mw.replaceChildren(...ch); }
      mw.hidden = document.body.classList.contains('moreopen') || !on.length; }
    $('#moreBtn').textContent = document.body.classList.contains('moreopen') ? 'Fewer options' : 'More options'; $('#moreBtn').setAttribute('aria-expanded', document.body.classList.contains('moreopen')); }
  { const gh = $('#wfGridHint'); if (gh) gh.hidden = opt.wfLayout !== 'grid'; }
  { const lab = id => { const e = $(id); return e && e.closest('label'); }, side = opt.gelPos === 'right', full = opt.gelView === 'full' || (kind === 'workflow' && opt.wfGelFull);
    [['#o-gelAlign', side], ['#o-wfGelAlign', side], ['#o-gelSide', !side], ['#o-wfGelSide', !side], ['#o-gelFocusKda', full], ['#o-gelSpan', full]].forEach(([id, hide]) => { const l = lab(id); if (l) l.hidden = hide; }); }
  { const fi = $('#gelFocusInfo'), r0 = kind === 'run' && f ? f.run : null, gl = r0 ? gelsFor(r0) : kind === 'workflow' ? gels : [], g0 = gl.find(x => x._focus), fullHere = opt.gelView !== 'focus' || (kind === 'workflow' && opt.wfGelFull);
    fi.textContent = fullHere || !g0 ? '' : g0._focus.mw ? `Centered on ${kdaRound(g0._focus.mw)} kDa, ${g0._focus.why}.` : g0._focus.why === 'none' ? 'Showing the whole gel. Set the protein size or Center on (kDa) to zoom on your band.' : ''; }
  document.querySelectorAll('details.tip').forEach(d => { d.hidden = ![...d.querySelectorAll('p')].some(p => !p.hidden); });
  const fs = numOr(opt.fs, 8), fontName = opt.font === 'Times' ? 'Times New Roman' : opt.font;
  $('#spec').textContent = geo ? `${fmt(geo.W/72, 2)} × ${fmt(geo.H/72, 2)} in, ${fs} pt ${fontName}, ${numOr(opt.lw,0.75)} pt lines` : '';
  let s2 = '';
  if (kind === 'run' && f) { const a = runAuto(f.run), r = f.run; const lo = numOr(r.xmin, a.lo), hi = numOr(r.xmax, a.hi);
    const segs = fracSegments(r, uvOf(r).xs[uvOf(r).xs.length-1]).filter(sg => !sg.waste && sg.b > lo && sg.a < hi);
    s2 = `window ${fmt(lo,2)}–${fmt(hi,2)} ${xUnit(r)}, ${segs.length} fractions${segs.length ? ` (${segs[0].label}–${segs[segs.length-1].label})` : ''}`; }
  else if (kind === 'workflow' && geo && geo.fitted && geo.H <= 9.5*72) s2 = `Fitted to a 9.5 in page: traces and gels at ${Math.round(geo.fitted*100)}%. Untick Fit to page to keep your sizes`;
  else if (kind === 'workflow' && geo && geo.H > 9.5*72) s2 = `Taller than a journal page (9.5 in). Try ${opt.wfLayout === 'stack' ? 'the Grid layout, ' : ''}a shorter chromatogram, smaller gels (All gels %), or fewer steps`;
  else if (kind === 'workflow') s2 = geo && (geo.widened || geo.taller) ? [geo.widened && `Widened from ${fmt(geo.widened/72, 1)} in`, geo.taller && `traces made taller than ${fmt(geo.taller/72, 1)} in`].filter(Boolean).join(', ').replace(/^t/, 'T') + ' to fit the traces and gels at ' + fontSize() + ' pt' : (n => `${n} step${n === 1 ? '' : 's'}, ${prepSteps().concat(wfList()).filter(r => gelsFor(r).length).length} with gel lanes`)(prepSteps().length + wfList().length);
  else if (kind === 'gel' && f) s2 = `${gelLabels(f.gel).length} lanes, ${f.gel.marks.length} ladder bands marked`;
  else if (kind === 'nd') s2 = `${ndSamples.filter(x => x.spec && !x.hide).length} spectra plotted, absorbance at 10 mm path`;
  else if (kind === 'conc') s2 = 'NanoDrop readings of the concentrated pool, 10 mm path';
  else if (kind === 'struct' && struct) s2 = [struct.method ? struct.method.toLowerCase().replace(/^./, c => c.toUpperCase()) : (struct.pred || (struct.src === 'file' && !/^[0-9][A-Z0-9]{3}$/.test(struct.code || ''))) ? 'Predicted model' : '', struct.res && `${struct.res} Å`, struct.title].filter(Boolean).join(', ').slice(0, 140);
  else if (kind === 'overlay' && traces.length) s2 = 'Click a peak to label it'; else s2 = '';
  const lblOff = kind === 'overlay' && geo && geo.lblLeft || [], truncOff = geo && geo.truncTitles || [];
  if (lblOff.length) s2 = `${lblOff.length} peak label${lblOff.length === 1 ? '' : 's'} left off for lack of room (${lblOff.slice(0, 4).join(', ')}${lblOff.length > 4 ? ', …' : ''}). Try a lower Max per trace, fewer decimals, a wider figure or a higher Y to`;
  if (truncOff.length) { const tNames = truncOff.slice(0, 3).map(t => (t.letter ? `panel ${t.letter} ` : '') + `"${t.shown}"`).join(', ') + (truncOff.length > 3 ? `, +${truncOff.length - 3} more` : '');
    const tMsg = `${truncOff.length} panel title${truncOff.length === 1 ? '' : 's'} cut off (${tNames}) — ${PROJ && kind === 'workflow' ? 'click the panel to shorten its title or widen the figure' : 'shorten the title or widen the figure'}`;
    s2 = s2 ? `${s2}. ${tMsg}` : tMsg; }
  /* a workflow figure wider than a journal page is shrunk by the journal: say how small its text becomes at 183 mm (#2062) */
  const tooWide = kind === 'workflow' && geo && geo.W > 7.25*72;
  if (tooWide) { const wMsg = `Wider than a journal page (7.2 in): at 183 mm its ${fs} pt text prints at ${fmt(fs*7.2*72/geo.W, 1)} pt. Try the ${opt.wfLayout === 'row' ? 'Grid or Stack' : opt.wfLayout === 'grid' ? 'Stack' : 'Grid'} layout or fewer steps`; s2 = s2 ? `${s2}. ${wMsg}` : wMsg; }
  if (kind === 'workflow' && PROJ) s2 += '. Click a panel to edit it; drag the selected panel to move it';
  if (kind === 'workflow' && opt.runCond === 'full' && opt.wfLayout === 'row') s2 += '. Full run conditions read better in the Grid layout';
  const hasWarn = !!(lblOff.length || truncOff.length || tooWide);
  $('#spec2').textContent = s2; $('#spec2').classList.toggle('warn', hasWarn); $('#spec2').title = hasWarn ? s2 : '';
  $('#exNote').hidden = !(traces.length && traces.every(t => t.ex));
  const figs = figures(), tabs = $('#figtabs');
  tabs.hidden = figs.length < 2;
  /* run tabs drop the words every run name starts with ("Human NADK ..."), the full name stays in the tooltip */
  const tabName = x => { if (x.kind !== 'run') return x.name; if (!PROJ || !x.run.inWf) return shortRunName(x.run); const t = stepTitle(x.run), dup = runs.filter(r => r.inWf && stepTitle(r) === t).length > 1; return dup ? `${t} ${runs.filter(r => r.inWf && stepTitle(r) === t).indexOf(x.run) + 1}` : t; };
  const tabHtml = figs.map(x => `<button type="button" role="tab" class="figtab" data-fig="${x.id}" aria-selected="${x.id === cur}" tabindex="${x.id === cur ? 0 : -1}" title="${esc(x.name)}">${esc(tabName(x))}</button>`).join('');
  if (tabs._h !== tabHtml) { tabs._h = tabHtml; tabs.innerHTML = tabHtml; }
  tabs.classList.toggle('ovf', !tabs.hidden && tabs.scrollWidth > tabs.clientWidth + 2);
  if (tabs._cur !== cur && !tabs.hidden) { tabs._cur = cur; const at = tabs.querySelector('[aria-selected="true"]');
    if (at) { const l = at.offsetLeft - tabs.offsetLeft, r = l + at.offsetWidth; if (l < tabs.scrollLeft) tabs.scrollLeft = l - 8; else if (r > tabs.scrollLeft + tabs.clientWidth) tabs.scrollLeft = r - tabs.clientWidth + 8; } }
  $('#saveAll').hidden = figs.length < 2;
  { const pb = $('#savePassportSvg'); if (pb) pb.hidden = !runs.some(r => r && r.inWf && !r.isStd); }
  list.querySelectorAll('.run,.gelc').forEach(el => el.classList.toggle('sel', el.dataset.id === cur));
  list.classList.toggle('focus', kind !== 'overlay' && kind !== 'workflow');
  $('#panel').dataset.kind = kind;
  gels.forEach(g => { const m = list.querySelector(`.gelc[data-id="${g.id}"] .meta`); if (m) { const t = gelMeta(g); if (m.innerHTML !== t) m.innerHTML = t; } });
  /* W2: the settings that matter for this figure come first */
  $('#panel').dataset.sec = kind === 'run' && f && isSec(f.run) ? '1' : '';
  { const rg = document.querySelector('details[data-sub="rgel"]'); if (rg) rg.hidden = kind === 'run' && f && !gelsFor(f.run).length; }
  const r = curRun();
  if (r) { const a = runAuto(r); $('#o-xmin').placeholder = fmt(a.lo, 2); $('#o-xmax').placeholder = fmt(a.hi, 2); }
  else { $('#o-xmin').placeholder = 'auto'; $('#o-xmax').placeholder = 'auto'; }
  if (kind === 'gel' && f) { const cp = cleavePlan(f.gel), el = $('#cleaveInfo'); $('#o-tagKda').placeholder = (TAG_PRESETS[opt.tagPreset] || [])[1] ? String(TAG_PRESETS[opt.tagPreset][1]) : 'kDa';
    el.textContent = cp ? `Looking for cleaved ${fmt(cp.P, 1)} kDa, uncleaved ${fmt(cp.P + cp.T, 1)} kDa and free ${cp.tagName} ${fmt(cp.T, 1)} kDa (±${numOr(opt.knownTol, 7)}%). Tags often run off their calculated size, so adjust the tag size to what you see on your gels.` : 'Enter the protein size, or mark its band as the target, and the expected sizes appear here.'; }
  $('#sumPanel').hidden = kind !== 'workflow' || (!runs.some(r => r.inWf && (poolRows(r) || ndForRun(r))) && !hasAssaySummaryData() && !hasFracYieldData()); if (kind === 'workflow') renderSumTable();
  const ovPeaks = kind === 'overlay' && traces.some(t => t.visible && t.peaks && t.peaks.length);
  const ip = $('#intPanel'); ip.hidden = kind !== 'run' && !ovPeaks; if (kind === 'run' && f) renderIntTable(f.run); else { renderUcCheck(null); if (ovPeaks) renderOverlayPeakTable(); }
  $('#bandPanel').hidden = kind !== 'gel'; if (kind === 'gel' && f) renderBandTable(f.gel);
  updatePrompt();
  fitPreview(); if (wfSel) renderWfTool();
  clearTimeout(render._s); render._s = setTimeout(saveOpt, 300);
  { const mt = $('#methodsText'); if (mt) { const t = methodsText(); if (mt.value !== t) mt.value = t; } }
  if (PROJ) { renderSteps(); queueSave(); }
}
function fitPreview(){
  if (!paper) return; const ps = paper.querySelector(':scope > svg');
  if (!ps || innerWidth <= 880) { paper.style.removeProperty('--pv-mw'); paper.style.removeProperty('--pv-mh'); return; }
  const vb = (ps.getAttribute('viewBox') || '').trim().split(/\s+/).map(Number);
  if (vb.length !== 4 || !(vb[2] > 0 && vb[3] > 0)) { paper.style.removeProperty('--pv-mw'); paper.style.removeProperty('--pv-mh'); return; }
  const cs = getComputedStyle(paper), padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) + (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
  const foot = document.querySelector('.canvas-foot'), footH = foot ? foot.offsetHeight : 54;
  const topDoc = Math.max(0, paper.getBoundingClientRect().top + scrollY);
  const maxH = Math.max(220, Math.min(innerHeight * 0.52, innerHeight - topDoc - padY - footH - 20));
  paper.style.setProperty('--pv-mh', Math.round(maxH) + 'px');
  paper.style.setProperty('--pv-mw', (Math.round(maxH * (vb[2] / vb[3]) * 10) / 10) + 'px');
}
addEventListener('resize', () => { fitPreview(); if (wfSel) renderWfTool(); });
function selectFig(id){ if (marking && marking.gelId !== id) marking = null; if (!gels.some(g => g.id === id)) tagMode = ''; cur = id; if (PROJ && id === 'overlay' && traces.some(t => !t.ex)) curStep = 'hplc'; if (PROJ && (id.startsWith('cal:') || id.startsWith('assay:'))) curStep = id; if (PROJ && id.startsWith('step:')) { const sk = id.slice(5); if (sk.startsWith('clone:')) curStep = sk; } syncControls(); render(); }
$('#figtabs').addEventListener('click', e => { const b = e.target.closest('[data-fig]'); if (b) selectFig(b.dataset.fig); });
$('#figtabs').addEventListener('keydown', e => { const k = {ArrowRight: 1, ArrowLeft: -1, Home: -1e9, End: 1e9}[e.key]; if (!k) return; e.preventDefault();
  const ids = figures().map(x => x.id), i = Math.max(0, Math.min(ids.length - 1, ids.indexOf(cur) + k)); selectFig(ids[i]); const b = $(`.figtab[data-fig="${ids[i]}"]`); if (b) b.focus(); });

function gelMeta(g){
  const asg = gelLabels(g).map((_, i) => laneAssign(g, i)), short = t => t.length > 18 ? t.slice(0, 17) + '…' : t;
  const parts = PREP_LANE.map(k => { const c = asg.filter(a => a === k).length; return c ? `${PREP_NAME[k]} ×${c}` : ''; }).concat(runs.map(r => { const c = asg.filter(a => a === r.id).length; return c ? `<span title="${esc(r.name)}">${esc(short(shortRunName(r)))}</span> ×${c}` : ''; })).filter(Boolean), nm = asg.filter(a => a === 'marker').length;
  return (parts.length ? parts.join(', ') : 'No lanes assigned to a run') + (nm ? `, ladder ×${nm}` : ''); }
function gelCardBody(g){
  const labs = gelLabels(g), asg = labs.map((_, i) => laneAssign(g, i)), samp = new Set(asg.filter(a => a !== 'marker'));
  const mixed = samp.size > 1, curA = mixed ? '__mixed' : ([...samp][0] || '');
  return `<div class="meta">${gelMeta(g)}</div>
      <label class="f">Sample lanes go with<select id="lk${g.id}" data-k="runId">${mixed ? '<option value="__mixed" selected disabled>Split across runs (set per lane)</option>' : ''}<option value="" ${curA === '' ? 'selected' : ''}>No run (gel on its own)</option>${PREP_OPT().replace(`value="${esc(curA)}"`, `value="${esc(curA)}" selected`)}${runs.map(r => `<option value="${esc(r.id)}" ${curA === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></label>`;
}
function renderKnown(){
  const el = $('#knownList'); if (!el) return; const L = Array.isArray(opt.known) ? opt.known : (opt.known = []);
  el.innerHTML = L.map((k, i) => `<div class="krow" title="${esc(k.src || 'added by you')}">
    <input type="checkbox" id="kn-on${i}" data-known="${i}" data-kf="on" ${k.on ? 'checked' : ''} aria-label="Use ${esc(k.name)}">
    <input type="text" id="kn-nm${i}" data-known="${i}" data-kf="name" value="${esc(k.name)}" aria-label="Name">
    <input type="number" step="0.1" min="1" id="kn-kd${i}" data-known="${i}" data-kf="kda" value="${esc(k.kda)}" aria-label="Size in kDa">
    <select id="kn-kind${i}" data-known="${i}" data-kf="kind" aria-label="Type"><option value="contam" ${k.kind === 'contam' ? 'selected' : ''}>Contaminant</option><option value="label" ${k.kind === 'label' ? 'selected' : ''}>Label only</option></select>
    <button type="button" class="xbtn" data-kdel="${i}" aria-label="Remove ${esc(k.name)}">×</button></div>`).join('') || '<p class="hint">No known proteins. Add one below.</p>';
}
function renderLaneTable(){
  const g = curGel(), el = $('#laneTable'); if (!g) { el.innerHTML = ''; renderLanePrepTable(); return; }
  const labs = gelLabels(g), short = t => t.length > 24 ? t.slice(0, 23) + '…' : t;
  el.innerHTML = labs.map((l, i) => { const a = laneAssign(g, i);
    const am = !(g.assign || [])[i] && a === '' && g._auto && g._auto.amb && g._auto.amb[i];
    return `<div class="lrow${am ? ' amb' : ''}"${am ? ` title="${esc(l)} is a fraction in ${am.length} runs. Pick the run it came from, or set the runs' pooled fractions."` : ''}><span>${i + 1}</span><input type="text" id="ln${i}" data-lane="${i}" data-lk="label" value="${esc(l)}" aria-label="Lane ${i + 1} label"><select id="la${i}" data-lane="${i}" data-lk="assign" aria-label="Lane ${i + 1} belongs to"${(() => { const rk = runs.findIndex(r => r.id === a); if (rk >= 0) return ` title="${esc(runs[rk].name)}"`; if (a === 'marker') return ' title="Ladder"'; if (a === '') return ' title="Not shown with a run"'; const m = (typeof a === 'string' && /^m\d+$/.test(a) && manSteps().some(mx => mx.id === a)) ? manSteps().find(x => x.id === a) : null; return ` title="${esc(PREP_NAME[a] || (m ? m.name || MAN_NAME[m.kind] || 'Other step' : a))}"`; })()}><option value="marker" ${a === 'marker' ? 'selected' : ''}>Ladder</option><option value="" ${a === '' ? 'selected' : ''}>Not shown with a run</option>${PREP_OPT().replace(`value="${esc(a)}"`, `value="${esc(a)}" selected`)}${runs.map((r, k) => `<option value="${esc(r.id)}" title="${esc(r.name)}" ${a === r.id ? 'selected' : ''}>${k + 1}. ${esc(short(shortRunName(r)))}</option>`).join('')}</select></div>`; }).join('');
  renderLanePrepTable();
}
function renderLanePrepTable(){
  const g = curGel(), el = $('#lanePrepTable'); if (!el) return;
  if (!g) { el._sk = ''; el.innerHTML = ''; return; }
  const labs = gelLabels(g), samp = labs.map((l, i) => ({l, i})).filter(x => laneAssign(g, x.i) !== 'marker');
  const sKey = g.id + '|' + samp.map(x => x.i + ':' + x.l).join('\x00');
  if (el._sk !== sKey) {
    el._sk = sKey;
    el.innerHTML = samp.length ? `<div class="lprow lprow-h"><span>#</span><span>Lane</span><span>Frac vol (mL)</span><span>Load (µL)</span><span>Neat / %</span></div>` + samp.map(({l, i}) => `<div class="lprow" data-lprow="${i}"><span>${i + 1}</span><span class="lplab" title="${esc(l || 'Lane ' + (i + 1))}">${esc(l || 'Lane ' + (i + 1))}</span><input type="number" min="0" step="any" id="glp-vfrac-${i}" data-glane="${i}" data-glk="vFracMl" aria-label="Lane ${i + 1} fraction volume (mL)"><input type="number" min="0" step="any" id="glp-vload-${i}" data-glane="${i}" data-glk="vLoad" aria-label="Lane ${i + 1} loaded volume (µL)"><span class="lprow-h" id="glp-info-${i}"></span></div>`).join('') : '';
  }
  const def = g.prepDef || {}, lp = g.lanePrep || {};
  samp.forEach(({i}) => {
    const ld = laneLoadInfo(g, i), ov = lp[i] || {};
    const vf = document.getElementById('glp-vfrac-' + i), vl = document.getElementById('glp-vload-' + i), inf = document.getElementById('glp-info-' + i);
    if (vf) { vf.placeholder = ld.autoFracMl > 0 ? `${fmtAuto(+ld.autoFracMl.toFixed(3))} (auto)` : 'mL'; const wv = ov.vFracMl != null ? String(ov.vFracMl) : ''; if (vf !== document.activeElement && vf.value !== wv) vf.value = wv; }
    if (vl) { vl.placeholder = def.vLoad > 0 ? String(def.vLoad) : 'µL'; const wv = ov.vLoad != null ? String(ov.vLoad) : ''; if (vl !== document.activeElement && vl.value !== wv) vl.value = wv; }
    if (inf) inf.textContent = [ld.vEff != null ? fmtAuto(+ld.vEff.toFixed(2)) + ' µL' : '', ld.fracLoadedPct != null ? fmtAuto(+ld.fracLoadedPct.toFixed(3)) + '%' : ''].filter(Boolean).join(' · ');
  });
}
function gelLoadWarnings(g){
  if (!g) return [];
  const ws = new Set(); let anySamp = false;
  gelLabels(g).forEach((_, i) => { if (laneAssign(g, i) === 'marker') return; anySamp = true; laneLoadInfo(g, i).warns.forEach(w => ws.add(w)); });
  if (!anySamp) laneLoadInfo(g, -1, null, null, cleanSeq(opt.protSeq)).warns.forEach(w => ws.add(w));
  return [...ws];
}
function syncGelLoadStatus(g){
  renderLanePrepTable();
  const sumEl = $('#gloadSummary'), warnEl = $('#gloadWarns'), stEl = $('#st-load');
  if (!g) { if (sumEl) sumEl.hidden = true; if (warnEl) warnEl.hidden = true; return; }
  const ld0 = laneLoadInfo(g, -1, null, null, ''), warns = gelLoadWarnings(g);
  if (sumEl) {
    const parts = [];
    if (ld0.vMix != null) parts.push(`Mix ${fmtAuto(+ld0.vMix.toFixed(2))} µL (${ld0.cBufFinal != null ? ld0.cBufFinal.toFixed(2) + 'X final, ' : ''}${(ld0.fSamp * 100).toFixed(0)}% sample)`);
    if (ld0.vEff != null) parts.push(`V_eff = ${ld0.vEff.toFixed(2)} µL neat sample/lane`);
    sumEl.textContent = parts.join(' → '); sumEl.hidden = !parts.length;
  }
  if (warnEl) {
    warnEl.innerHTML = warns.map(w => `<span class="delta-badge warn">${esc(w)}</span>`).join('');
    warnEl.hidden = !warns.length;
  }
  if (stEl) {
    const stName = g.stain && g.stain !== 'other' && STAIN_CFG[g.stain] ? STAIN_CFG[g.stain].name : (effGelSigMode(g) === 'od' ? 'Beer-Lambert OD' : 'linear');
    stEl.textContent = stName + (ld0.vEff != null ? `, V_eff ${fmtAuto(+ld0.vEff.toFixed(2))} µL` : '') + (warns.length ? `, ${warns.length} warning${warns.length > 1 ? 's' : ''}` : '');
  }
}
function onLane(el){
  const g = curGel(); if (!g) return; const i = +el.dataset.lane;
  if (el.dataset.lk === 'label') { const labs = gelLabels(g); labs[i] = el.value.replace(/,/g, ' '); g.labels = labs.join(', '); $('#g-labels').value = g.labels; render(); return; }
  g.assign = g.assign || []; g.assign[i] = el.value; { const r = runs.find(x => x.id === el.value); if (r) el.title = r.name; else { const m = (typeof el.value === 'string' && /^m\d+$/.test(el.value) && manSteps().some(mx => mx.id === el.value)) ? manSteps().find(x => x.id === el.value) : null; el.title = PREP_NAME[el.value] || (m ? m.name || MAN_NAME[m.kind] || 'Other step' : (el.value === 'marker' ? 'Ladder' : 'Not shown with a run')); } } renderList(); render();
}
const runFolds = new WeakMap(), traceFolds = new WeakMap(), MORE_COND_KEYS = ['mCV', 'mFrac', 'mPh', 'mTemp', 'mLoad', 'mWash', 'mInst', 'mOther'], hasMoreCond = r => MORE_COND_KEYS.some(k => (k !== 'mWash' || !isSec(r)) && hasTxt(r[k])) || (r.mPh == null && hasTxt(r.mPH)); function renderList(){
  if (!document.body.classList.contains('searching')) {
    list.querySelectorAll('.trace.run').forEach(card => { const r = runs.find(x => x.id === card.dataset.id), st = r && runFolds.get(r); if (st && st.proj === !!PROJ) card.querySelectorAll('details[data-fold]').forEach(d => { st.open[d.dataset.fold] = d.open; }); });
    list.querySelectorAll('.trace[data-kind="trace"]').forEach(card => { const t = traces.find(x => x.id === +card.dataset.id), d = t && card.querySelector('details[data-fold="sliders"]'); if (d) traceFolds.set(t, d.open); });
  }
  const runCards = runs.map((r, idx) => {
    const segs = fracSegments(r, uvOf(r).xs[uvOf(r).xs.length-1]).filter(s => !s.waste);
    const curves = ['UV', r.cond ? 'conductivity' : '', r.grad ? '%B' : ''].filter(Boolean).join(', ');
    const uvSel = r.uvs.length > 1 ? `<label class="f">UV curve<select data-k="uvi" id="uvi${r.id}">${r.uvs.map((u,i)=>`<option value="${esc(i)}" ${r.uvi===i?'selected':''}>${esc(u.name)}</option>`).join('')}</select></label>` : '';
    const hasDual260 = !!dualUvCurves(r);
    const secAxField = `<label class="f">Right axis<select id="sa${r.id}" data-k="secAxis" title="Right axis for this run alone. Auto follows the figure-wide Right axis setting"><option value=""${!r.secAxis ? ' selected' : ''}>Auto</option><option value="grad"${r.secAxis === 'grad' ? ' selected' : ''}>Buffer B (%)</option><option value="cond"${r.secAxis === 'cond' ? ' selected' : ''}>Conductivity</option><option value="none"${r.secAxis === 'none' ? ' selected' : ''}>None</option></select></label>`;
    const nGel = gels.filter(g => lanesFor(g, r.id).length).length;
    const wfOpt = `<label class="eye"><input type="checkbox" id="wf${r.id}" data-k="inWf" ${r.inWf ? 'checked' : ''}>In workflow</label>`, secOpt = `<label class="eye" title="Treat this run as size exclusion: peaks are found and labelled by elution volume"><input type="checkbox" id="sec${r.id}" data-k="secOn" ${isSec(r) ? 'checked' : ''}>Size exclusion</label>`;
    const bi = blankInfo(r), c = runCond(r), filled = COND_KEYS.some(k => hasTxt(r[k])) || (r.mPh == null && hasTxt(r.mPH)) || !!r.blankId, moreFilled = hasMoreCond(r), miss = runNeeds(r).filter(n => !/UV path/.test(n));
    const autoFolds = {runcond: (PROJ ? !!(miss.length || moreFilled) : filled) || !!r.blankId, more: moreFilled, figtext: !!(r.poolCap || r.note), layout: false};
    const prev = runFolds.get(r), keep = prev && prev.proj === !!PROJ, openMap = {}, foldOpen = k => { const a = !!autoFolds[k], v = keep && k in prev.open ? ((!prev.auto[k] && a) ? true : prev.open[k]) : a; openMap[k] = v; return v ? ' open' : ''; };
    const html = `<div class="trace run" data-id="${r.id}" data-kind="run">
      <div class="thead r">
        <input type="color" id="c${r.id}" data-k="color" value="${esc(r.color)}" aria-label="UV trace color">
        <input type="text" id="n${r.id}" data-k="name" value="${esc(r.name)}" aria-label="Run name" title="${esc(r.name)}">
      </div>
      <div class="meta"><span class="mk">${r.inWf ? `Step ${runs.filter(x => x.inWf).indexOf(r) + 1}` : r.isStd ? 'Standards' : 'Not in workflow'}</span>${r.timeStr ? `<span>${esc(r.timeStr)}</span>` : ''}<br>${segs.length ? `${segs.length} fractions, ${esc(segs[0].label)} to ${esc(segs[segs.length-1].label)}` : 'No fractions collected'}${r.shift || r.injShift ? `, ${xUnit(r) === 'min' ? 'times' : 'volumes'} from injection` : ''}${nGel ? `, ${nGel} gel${nGel > 1 ? 's' : ''}` : ''}${fracRepeats(r) ? `<br>Tube names repeat after a full rack, so write T5#2 for the second T5.` : ''}${fracNotes(r)}</div>
      ${renderSourceDiag(getSourceDiag(r.source) || getSourceDiag(r.file) || getSourceDiag(r.name))}
      ${segs.length ? '' : '<!--'}<label class="f">Pooled fractions<span class="joined"><input type="text" id="sh${r.id}" data-k="shade" value="${esc(r.shade)}" placeholder="${isPlate(r) ? 'e.g. E6-F9, plate 2: #2A1' : 'e.g. T3-T6'}"${isPlate(r) ? ' title="Plate 1 wells by name (E6-F9). Another plate with # and its number: #2A1-#2A6"' : ''}><button type="button" class="btn" data-act="suggest" title="Pick the fractions under the main peak. You can edit the result.">Suggest fractions</button></span></label>${segs.length ? '' : '-->'}
      ${segs.length && r.inWf ? (pr0 => (ms => ms.src !== 'card' ? (pr0 && pr0.measured ? `<p class="hint">${sig2(pr0.mg)} mg after concentrating (${fmt(pr0.conc, 2)} mg/mL × ${fmtAuto(pr0.measVol)} mL, from ${fmt(pr0.vol, 1)} ${xUnit(r)}; edit on Concentrated step).</p>` : '') : `<div class="row"><label class="f" title="Your NanoDrop reading. If you concentrated the pool first, this is the reading of the concentrated protein">NanoDrop (mg/mL)<input type="number" step="any" min="0" id="pc${r.id}" data-k="poolConc" value="${esc(ms.src === 'card' || (ms.src === 'btw' && !ms.nd) ? ms.c : '')}" placeholder="${ms.nd ? `${fmt(ms.nd.m, 2)}, from NanoDrop file` : 'mg/mL'}"></label><label class="f" title="The volume the reading was taken in. After concentrating, the volume left in the concentrator. Empty means the pool volume from the fractions">Volume after concentrating (mL)<input type="number" step="any" min="0" id="pv${r.id}" data-k="poolFinalVol" value="${esc((ms.src === 'card' || ms.src === 'btw') && ms.v > 0 ? ms.v : '')}" placeholder="${pr0 && xUnit(r) === 'mL' && pr0.vol > 0 ? `not concentrated: ${fmt(pr0.vol, 1)}` : 'pool volume'}"></label></div>${pr0 && pr0.measured ? `<p class="hint">Measured ${sig2(pr0.mg)} mg (${fmtAuto(pr0.conc)} mg/mL × ${fmtAuto(pr0.measVol)} mL${pr0.concentrated ? `, from ${fmt(pr0.vol, 1)} ${xUnit(r)}` : ''})${pr0.mgArea > 0 ? `, ${fmt(100*pr0.mg/pr0.mgArea, 0)}% of ${sig2(pr0.mgArea)} mg UV area` : ''} — pooled peaks scaled to match.${pr0.src === 'nd' ? ' (Final NanoDrop)' : ''}</p>` : ''}`)(poolMeas(r)))(poolRows(r)) : ''}
      ${uvSel}
      ${segs.length > 12 ? `<div class="row"><label class="f">Show<select id="cr${r.id}" data-k="crop" title="Crop the chromatogram to the fractions that matter. A window dragged on the plot still wins"><option value="">All fractions</option><option value="peaks"${r.crop === 'peaks' ? ' selected' : ''}>Near peaks</option><option value="pool"${r.crop === 'pool' ? ' selected' : ''}>Near pool</option></select></label>${secAxField}</div>` : secAxField}
      <div class="cardopts">
        ${PROJ ? '' : wfOpt}${secOpt}${hasDual260 ? `<label class="eye" title="Draw the 260 nm curve as a 0.65 pt dashed secondary trace while keeping the primary UV curve on 280 nm for Beer–Lambert mass"><input type="checkbox" id="s260${r.id}" data-k="show260" ${r.show260 ? 'checked' : ''}>Overlay 260 nm</label>` : ''}
        <label class="eye" title="UV flow cell path of the instrument this run was on (ÄKTA usually 2 mm, HPLC often 10 mm). Used for mg from the A280 area">UV path (mm)<input type="number" step="any" min="0.1" id="up${r.id}" data-k="path" value="${esc(r.path ?? '')}" placeholder="assumed: ${esc(String(effPathMm()))}" class="tiny autoval" title="Not in the file. ÄKTA monitors are usually 2 mm, HPLC flow cells often 10 mm"></label>
        ${isSec(r) ? `<button type="button" class="btn quiet" data-open-sec="1">SEC calibration &amp; sizing…</button>` : ''}
        <button type="button" class="mini" data-act="copyTrace" title="Copy this run's UV curve into HPLC traces for overlay comparison across preparations">Copy as overlay trace</button>
      </div>
      ${r.inWf && !(poolRows(r) || {}).measured ? (massWhy(r) ? `<p class="hint uvhint">No mg from the UV area: ${esc(massWhy(r))}.</p>` : !hasTxt(r.path) ? `<p class="hint uvhint">UV path assumed ${esc(fmtAuto(effPathMm()))} mm (not in the file); set above for UV area mg.</p>` : '') : ''}
      ${(() => { const imacWarn = imacCondWarnings(r), f = (k, lab, ph, extra) => { const warn = imacWarn[k] || '', wid = `cw-${k}${r.id}`, val = r[k] == null ? (k === 'mPh' && r.mPH != null ? r.mPH : (k === 'mBufA' && r.bufA != null ? r.bufA : (k === 'mBufB' && r.bufB != null ? r.bufB : (k === 'mCol' && r.col != null ? r.col : '')))) : r[k]; const isBuf = k === 'mBufA' || k === 'mBufB', badge = isBuf ? chargeBadgeHtml(r, k) : ''; return `<label class="f${warn ? ' condmissing' : ''}"><span class="flab">${lab}${badge}</span><input type="${extra && extra.num ? 'number' : 'text'}"${extra && extra.num ? ' step="any" min="0"' : ''} id="${k}${r.id}" data-k="${k}" value="${esc(val)}" placeholder="${esc(c.auto[k] ? 'auto: ' + c.auto[k] : ph)}"${c.auto[k] ? ` class="autoval" title="Read from the run: ${esc(c.auto[k])}. This is what the figure and methods use until you type your own."` : ''}${imacWarn && Object.prototype.hasOwnProperty.call(imacWarn, k) ? ` aria-describedby="${wid}" aria-invalid="true"` : ''}>${guessStep(r) === 'IMAC' ? `<span class="condwarn" id="${wid}" data-condwarn="${k}" aria-live="polite"${warn ? '' : ' hidden'}>${esc(warn)}</span>` : ''}</label>`; };
        const sumT = [c.mCol, c.mFlow ? `${c.mFlow} mL/min` : ''].filter(Boolean).join(', ');
        const defP = effPathMm(), cellV = uvCellKey(r);
        return `<details class="cardtext runcond" data-fold="runcond"${foldOpen('runcond')}><summary>Run conditions${PROJ && sumT ? `<span class="muted">: ${esc(sumT)}${miss.length ? `, needs ${esc(miss.join(', '))}` : ''}</span>` : ''}</summary>
        ${f('mCol', 'Column', 'e.g. HisTrap FF 5 mL')}
        ${isSec(r) ? f('mBufA', 'Running buffer', 'e.g. 20 mM HEPES pH 7.5, 150 mM NaCl, 1 mM TCEP') : f('mBufA', 'Buffer A', 'e.g. 50 mM Tris pH 8.0, 300 mM NaCl, 20 mM imidazole') + f('mBufB', 'Buffer B', 'e.g. buffer A with 500 mM imidazole')}
        ${f('mFlow', 'Flow (mL/min)', isSec(r) ? 'e.g. 0.5' : 'e.g. 1')}
        ${f('mGrad', isSec(r) ? 'Elution' : 'Gradient or elution', isSec(r) ? 'e.g. isocratic, 1.2 CV' : 'e.g. linear 0 to 100% B over 20 CV')}
        <label class="f">UV optical cell<select id="uc${r.id}" data-k="pathCell" title="Choose the UV flow cell optical path length (standard ÄKTA U9-M / U9-L is 2 mm / 0.2 cm). Sets this run's UV path"><option value=""${cellV === '' ? ' selected' : ''}>Default (${esc(fmtAuto(defP))} mm / ${esc(fmtAuto(defP/10))} cm, assumed)</option>${UV_CELLS.map(o => `<option value="${esc(o.mm)}"${cellV === String(o.mm) ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}${cellV === 'custom' ? `<option value="custom" selected>Custom (${esc(fmtAuto(numOr(r.path, 0)))} mm / ${esc(fmtAuto(numOr(r.path, 0)/10))} cm)</option>` : ''}</select></label>
        <label class="f">Subtract blank run<select id="blk${r.id}" data-k="blankId" title="Subtract another run's UV curve by volume or time before integrating peaks, pools and protein mass"><option value=""${!r.blankId ? ' selected' : ''}>None</option>${runs.filter(x => x.id !== r.id).map(x => `<option value="${esc(x.id)}"${r.blankId === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>${bi && bi.warn ? `<span class="condwarn blank-warn">${esc(bi.warn)}</span>` : ''}</label>
        <details class="cardtext runcond-more" data-fold="more"${foldOpen('more')}><summary>More protocol details (optional)</summary>
        <div class="row">${f('mCV', 'Column volume (mL)', 'e.g. 5', {num: 1})}${f('mFrac', 'Fraction size (mL)', 'e.g. 1')}</div>
        ${f('mPh', 'Measured buffer pH', 'e.g. 7.5')}
        ${f('mTemp', 'Temperature (°C)', 'e.g. 4')}
        ${f('mLoad', 'Sample loaded', steps0(r) ? 'e.g. 80 mL clarified lysate' : isSec(r) ? 'e.g. 0.5 mL at 10 mg/mL' : 'e.g. the dialyzed pool, 30 mL')}
        ${isSec(r) ? '' : f('mWash', 'Wash', 'e.g. 10 CV buffer A with 40 mM imidazole')}
        ${f('mInst', 'Instrument', 'e.g. ÄKTA pure 25')}
        ${f('mOther', 'Other details', 'e.g. 0.22 µm filtered')}</details></details>`; })()}
      ${r.inWf ? `<details class="cardtext" data-fold="figtext"${foldOpen('figtext')}><summary>Figure text</summary><label class="f">Title in figure<input type="text" id="sn${r.id}" data-k="stepName" value="${esc(r.stepName || '')}" placeholder="${esc(opt.wfTitle === 'name' ? r.name : guessStep(r) || r.name)}"></label>${r.grad && r.grad.xs && r.grad.xs.length ? `<label class="f">Right axis as concentration<input type="text" id="bb${r.id}" data-k="bufB" value="${esc(r.bufB || '')}" placeholder="${esc((a => a ? `auto: ${fmtAuto(a.a)} to ${fmtAuto(a.c)} ${a.u} ${a.name}` : 'e.g. 500 mM imidazole')(axisConc(Object.assign({}, r, {bufB: ''}))))}" title="Buffer B's strength, e.g. 500 mM imidazole. Left empty, it is read from the buffers under Run conditions"></label>` : ''}<label class="f">Pool caption<input type="text" id="pcap${r.id}" data-k="poolCap" value="${esc(r.poolCap || '')}" placeholder="${esc(poolCaption(Object.assign({}, r, {poolCap: ''})) || 'none')}" title="Printed over the pooled fractions. Leave empty for the automatic one, type - for none"></label>${runs.filter(x => x.inWf).slice(-1)[0] !== r ? `<label class="f">Note on the arrow to the next step<input type="text" id="nt${r.id}" data-k="note" value="${esc(r.note || '')}" placeholder="e.g. SUMO protease, 4 °C overnight"></label>` : ''}</details>` : ''}
      ${PROJ ? `<details class="cardtext" data-fold="layout"${foldOpen('layout')}><summary>Layout</summary><div class="cardopts">${wfOpt}</div>${r.inWf ? `<div class="cardopts wfsize"><label class="eye" title="Width of this run's panel in the workflow figure, relative to the others">Width in figure ×<input type="number" step="0.1" min="0.2" id="pw${r.id}" data-k="wfW" value="${esc(numOr(r.wfW, 1))}" class="tiny"></label>${gelsFor(r).length ? `<label class="eye" title="Size of this run's gel in the workflow figure. It keeps the photo's proportions, and widens the panel if it needs room">Gel scale ×<input type="number" step="0.1" min="0.3" max="3" id="gz${r.id}" data-k="gelZ" value="${esc(numOr(r.gelZ, 1))}" class="tiny"></label>` : ''}</div>` : ''}</details>` : r.inWf ? `<div class="cardopts wfsize"><label class="eye" title="Width of this run's panel in the workflow figure, relative to the others">Width in figure ×<input type="number" step="0.1" min="0.2" id="pw${r.id}" data-k="wfW" value="${esc(numOr(r.wfW, 1))}" class="tiny"></label>${gelsFor(r).length ? `<label class="eye" title="Size of this run's gel in the workflow figure. It keeps the photo's proportions, and widens the panel if it needs room">Gel scale ×<input type="number" step="0.1" min="0.3" max="3" id="gz${r.id}" data-k="gelZ" value="${esc(numOr(r.gelZ, 1))}" class="tiny"></label>` : ''}</div>` : ''}
      ${opt.secStds && isSec(r) && secCals().length > 1 ? `<label class="f">Column calibration<select id="scal${r.id}" data-k="secCal">${secCals().map(c => `<option value="${esc(c.id)}" ${secCalFor(r).id === c.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.unit)})</option>`).join('')}</select></label>` : ''}
      <div class="cardopts runacts"${PROJ ? ' hidden' : ''}><button type="button" class="mini" data-act="up" title="Move this run earlier in the workflow"${idx === 0 ? ' disabled' : ''}>Move earlier</button><button type="button" class="mini danger" data-act="del">Remove run</button></div>
    </div>`;
    runFolds.set(r, {proj: !!PROJ, auto: autoFolds, open: openMap});
    return html;
  }).join('');
  const gelCards = gels.map(g => `<div class="trace gelc" data-id="${g.id}" data-kind="gel">
      <div class="thead g">
        <img class="thumb" src="${g.thumb}" alt="">
        <input type="text" id="n${g.id}" data-k="name" value="${esc(g.name)}" aria-label="Gel name" title="${esc(g.name)}">
        <button type="button" class="icon" data-act="del" title="Remove gel" aria-label="Remove gel">✕</button>
      </div>
      ${gelCardBody(g)}
    </div>`).join('');
  const traceBulk = traces.length >= 3 ? `<div class="btns trace-bulk"><button type="button" class="mini" data-bulk="showAll">Show all</button><button type="button" class="mini" data-bulk="hideAll">Hide all</button><span class="hint">${traces.filter(t => t.visible).length} of ${traces.length} shown</span></div>` : '';
  const traceCards = traces.map((t, idx) => {
    const colSel = k => `<select data-k="${k}" id="${k}${t.id}">${t.cols.map((c,i)=>`<option value="${esc(i)}" ${t[k]===i?'selected':''}>${esc(c)}</option>`).join('')}</select>`;
    const sh = +t.xshift || 0;
    const chips = t.peaks.map((p,i) => `<span class="chip"><input id="pk${t.id}-${i}" data-k="plabel" data-p="${i}" value="${esc(p.label)}" placeholder="${fmt(p.x+sh, numOr(opt.peakDec,2))}" aria-label="Label for peak at ${fmt(p.x+sh,2)}"><button type="button" data-act="pdel" data-p="${i}" aria-label="Remove label">×</button></span>`).join('');
    const peakStr = (t.peaks || []).map(p => fmt(p.x+sh, numOr(opt.peakDec,2))).join(', ');
    const slRow = `<div class="row3">
        <label class="f">Y offset<input type="number" step="any" id="off${t.id}" data-k="offset" value="${esc(t.offset)}"></label>
        <label class="f">Y scale ×<input type="number" step="any" id="sc${t.id}" data-k="scale" value="${esc(t.scale)}"></label>
        <label class="f">X shift<input type="number" step="any" id="xs${t.id}" data-k="xshift" value="${esc(t.xshift)}"></label>
      </div>`;
    const slAuto = numOr(t.offset, 0) !== 0 || numOr(t.scale, 1) !== 1 || numOr(t.xshift, 0) !== 0, slPrev = traceFolds.get(t), slOpen = slPrev !== undefined ? slPrev : slAuto;
    if (traces.length > 4) traceFolds.set(t, slOpen);
    return `<div class="trace" data-id="${t.id}" data-kind="trace">
      <div class="thead">
        <input type="color" id="c${t.id}" data-k="color" value="${esc(t.color)}" aria-label="Trace color">
        <input type="text" id="n${t.id}" data-k="name" value="${esc(t.name)}" aria-label="Trace name" title="${esc(t.name)}">
        <label class="eye"><input type="checkbox" id="v${t.id}" data-k="visible" ${t.visible?'checked':''}>Show</label>
        <button type="button" class="icon" data-act="up" title="Move up" aria-label="Move up" ${idx === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="icon" data-act="down" title="Move down" aria-label="Move down" ${idx === traces.length - 1 ? 'disabled' : ''}>↓</button>
        <button type="button" class="icon" data-act="del" title="Remove trace" aria-label="Remove trace">✕</button>
      </div>
      ${renderSourceDiag(getSourceDiag(t.source) || getSourceDiag(t.name) || getSourceDiag(t.file))}
      ${t.cols.length > 2 ? `<div class="row"><label class="f">X column${colSel('xc')}</label><label class="f">Y column${colSel('yc')}</label></div>` : ''}
      ${traces.length > 4 ? `<details class="cardtext" data-fold="sliders"${slOpen ? ' open' : ''}><summary>Offset, scale &amp; shift</summary>${slRow}</details>` : slRow}
      <div class="peaks"><span class="plabel">Peaks</span>
        <input type="text" id="pkf${t.id}" data-k="peaks" class="pkin" placeholder="e.g. 5.2, 8.4" value="${esc(peakStr)}" aria-label="Peaks" title="Peak positions separated by commas (e.g. 5.2, 8.4)">
        ${chips}
        <button type="button" class="mini" data-act="detect">Detect peaks</button>
        <button type="button" class="mini" data-act="clear">Clear</button></div>
    </div>`;
  }).join('');
  list.innerHTML = runCards + gelCards + traceBulk + traceCards;
}
const itemOf = el => { const c = el.closest('.trace'); if (!c) return null; const k = c.dataset.kind;
  return k === 'run' ? runs.find(r => r.id === c.dataset.id) : k === 'gel' ? gels.find(g => g.id === c.dataset.id) : traces.find(t => t.id === +c.dataset.id); };
list.addEventListener('input', e => {
  const el = e.target, t = itemOf(el), k = el.dataset.k; if (!t || !k) return;
  const was = runs.includes(t) && ['shade', 'path', 'pathCell', 'blankId'].includes(k) ? pickOf(t, RUN_UNDO) : null;
  if (k === 'plabel') t.peaks[+el.dataset.p].label = el.value;
  else if (k === 'peaks') { const sh = +t.xshift || 0; t.peaks = parsePeaks(el.value).map(p => ({x: p.x - sh, label: p.label})); if (!opt.showPeaks && t.peaks.length) { opt.showPeaks = true; syncControls(); } }
  else if (k === 'visible' || k === 'inWf') t[k] = el.checked;
  else if (k === 'show260') { t.show260 = el.checked; if (el.checked && t.uvs) { const i280 = t.uvs.findIndex(u => uvWl(u) === '280' || /280/.test(u.name)); if (i280 >= 0 && t.uvi !== i280) { t.uvi = i280; renderList(); } } }
  else if (k === 'secOn') { t.secMode = el.checked ? 'on' : 'off'; applyInjShift(t); if (el.checked && !t.integ.length) autoIntegrate(t); renderList(); renderSec(); if (document.body.classList.contains('searching') && $('#panelSearch')) $('#panelSearch').dispatchEvent(new Event('input')); }
  else if (k === 'secCal') { t.secCal = el.value; renderSec(); }
  else if (k === 'xc' || k === 'yc' || k === 'uvi') t[k] = +el.value;
  else if (k === 'offset' || k === 'xshift') t[k] = numOr(el.value, 0);
  else if (k === 'wfW') t[k] = Math.min(10, Math.max(0.2, numOr(el.value, 1)));
  else if (k === 'gelZ') t[k] = Math.min(3, Math.max(0.3, numOr(el.value, 1)));
  else if (k === 'scale') t[k] = numOr(el.value, 1);
  else if (k === 'runId' && t.src) { const asg = gelLabels(t).map((_, i) => laneAssign(t, i)); t.runId = el.value; t.assign = asg.map(a => a === 'marker' ? 'marker' : el.value); if (curGel() === t) renderLaneTable(); }
  else if (k === 'pathCell') { if (el.value === 'custom') return; t.path = el.value; delete t.pathFromFile; const pi = el.closest('.trace') && el.closest('.trace').querySelector('[data-k="path"]'); if (pi) pi.value = t.path; }
  else if (k === 'blankId') { t.blankId = el.value; if (t.integ && t.integ.length && t.integ.every(g => g.auto)) autoIntegrate(t); }
  else { t[k] = el.value; if (k === 'mPh') delete t.mPH; if (!document.body.classList.contains('searching') && MORE_COND_KEYS.includes(k)) { const st = runFolds.get(t); if (st) { st.auto.more = hasMoreCond(t); if (PROJ && st.auto.more) st.auto.runcond = true; } } if (k === 'path') { delete t.pathFromFile; const cs = el.closest('.trace') && el.closest('.trace').querySelector('[data-k="pathCell"]'); if (cs) { const ck = uvCellKey(t); if (ck !== 'custom') cs.value = ck; } } }
  if (runs.includes(t) && (k === 'name' || COND_KEYS.includes(k))) { syncImacCondWarnings(t, el.closest('.trace')); syncChargeWarnings(t, el.closest('.trace')); }
  if (k === 'crop') { t.xmin = t.xmax = ''; }
  if (k === 'name') { const tb = $('#figtabs'); tb._h = null; const sn = runs.includes(t) && document.getElementById('sn' + t.id); if (sn) sn.placeholder = opt.wfTitle === 'name' ? t.name : guessStep(t) || t.name; }
  if (k === 'runId' || k === 'inWf' || k === 'blankId') { const af = k === 'blankId' && document.activeElement === el ? el.id : ''; renderList(); if (document.body.classList.contains('searching') && $('#panelSearch')) $('#panelSearch').dispatchEvent(new Event('input')); if (af) { const nf = document.getElementById(af); if (nf) nf.focus(); } }
  if (was) recordSet(t, was, 'run:' + k + ':' + t.id, k === 'shade' ? 'pooled fractions' : k === 'blankId' ? 'blank run' : 'UV path');
  render();
});
list.addEventListener('change', e => {
  if (e.target.dataset.k === 'peaks') { const t = itemOf(e.target); if (t) { const sh = +t.xshift || 0; t.peaks = parsePeaks(e.target.value).map(p => ({x: p.x - sh, label: p.label})); renderList(); render(); return; } }
  if (['poolConc', 'poolFinalVol'].includes(e.target.dataset.k)) { const t = itemOf(e.target); if (t) measToStep(t); }
  if (e.target.dataset.k === 'pathCell') { const t = itemOf(e.target); if (t && e.target.value !== 'custom') { t.path = e.target.value; delete t.pathFromFile; } setTimeout(() => { const f = document.activeElement && document.activeElement.id, ps = $('#panelSearch'); renderList(); render(); if (ps && ps.value.trim()) ps.dispatchEvent(new Event('input')); const n = f && document.getElementById(f); if (n && n !== document.activeElement) n.focus(); }, 0); return; }
  if (['poolConc', 'poolFinalVol', 'path'].includes(e.target.dataset.k)) { setTimeout(() => { const f = document.activeElement && document.activeElement.id, ps = $('#panelSearch'); renderList(); render(); if (ps && ps.value.trim()) ps.dispatchEvent(new Event('input')); const n = f && document.getElementById(f); if (n && n !== document.activeElement) n.focus(); }, 0); return; } if (e.target.dataset.k === 'xc' || e.target.dataset.k === 'yc') { const t = itemOf(e.target); if (t) { t.peaks = []; renderList(); render(); } } });
{ const ps = $('#panelSearch'); let sf = null; if (ps) ps.addEventListener('input', () => { const q = ps.value.trim();
  if (sf) { sf.forEach(x => { const d = x.el.isConnected ? x.el : list.querySelector(`.trace[data-id="${x.id}"] details[data-fold="${x.fold}"]`), o = x.open || !!(x.r && (x.fold === 'more' || (x.fold === 'runcond' && PROJ)) && !x.hadMore && hasMoreCond(x.r)), st = x.r && runFolds.get(x.r); if (d) d.open = o; if (st) { st.open[x.fold] = o; if (!q && x.fold === 'more' && o) { st.auto.more = hasMoreCond(x.r); if (PROJ && st.auto.more) st.auto.runcond = true; } } });
    if (q) list.querySelectorAll('.trace details[data-fold]').forEach(d => { const c = d.closest('.trace'); if (!sf.some(x => x.id === c.dataset.id && x.fold === d.dataset.fold)) { const r = runs.find(x => x.id === c.dataset.id); sf.push({el: d, id: c.dataset.id, r, fold: d.dataset.fold, open: d.open, hadMore: !!(r && hasMoreCond(r))}); } }); }
  if (!q) { sf = null; return; }
  if (!sf) sf = [...list.querySelectorAll('.trace details[data-fold]')].map(d => { const c = d.closest('.trace'), r = runs.find(x => x.id === c.dataset.id), st = r && runFolds.get(r); if (st) st.open[d.dataset.fold] = d.open; return {el: d, id: c.dataset.id, r, fold: d.dataset.fold, open: d.open, hadMore: !!(r && hasMoreCond(r))}; }); }); }
list.addEventListener('click', e => {
  const bulk = e.target.closest('[data-bulk]');
  if (bulk) { const on = bulk.dataset.bulk === 'showAll'; traces.forEach(t => { t.visible = on; }); renderList(); render(); return; }
  const c = e.target.closest('.trace'); if (!c) return;
  const openSec = e.target.closest('[data-open-sec]');
  if (openSec) { const r = itemOf(openSec); if (r) openSecSettings(r.id); return; }
  const b = e.target.closest('[data-act]');
  if (!b) { if (!e.target.closest('input,select,label')) selectFig(c.dataset.kind === 'trace' ? 'overlay' : c.dataset.id); return; }
  const t = itemOf(b); if (!t) return; const a = b.dataset.act, kind = c.dataset.kind;
  if (kind === 'run') { const i = runs.indexOf(t);
    if (a === 'del') {
      const savedIdx = i, savedRun = t;
      const savedBtw = prep.btw ? JSON.parse(JSON.stringify(prep.btw)) : null;
      const savedNdSamples = ndSamples.map(x => Object.assign({}, x));
      const savedCleaveAfter = prep.cleaveAfter;
      const savedGels = gels.map(g => ({g, runId: g.runId, assign: g.assign ? g.assign.slice() : null, _auto: g._auto, _prepA: g._prepA}));
      const savedSrcDiag = Object.assign({}, srcDiag);
      const savedManualAfter = (prep.manual || []).map(m => ({m, after: m.after, wfFrom: m.wfFrom}));
      const savedWfFrom = runs.map(r => ({r, wfFrom: r.wfFrom})), savedBlanks = runs.map(r => ({r, blankId: r.blankId}));
      const savedStepMeta = prep.stepMeta ? JSON.parse(JSON.stringify(prep.stepMeta)) : null;
      const savedCurStep = (typeof curStep !== 'undefined') ? curStep : null;
      const savedCur = cur;
      wfUnlink(t.id); relinkAfter(t.id);
      /* a Concentrated step after this column moves to the column before it, with its readings; with nowhere to go it is removed with them */
      if (prep.btw && prep.btw[t.id]) { const wf = runs.filter(r => r.inWf), k = wf.indexOf(t), to = wf.slice(0, Math.max(0, k)).reverse().find(r => !prep.btw[r.id]);
        if (to) { prep.btw[to.id] = prep.btw[t.id]; ndSamples.forEach(x => { if (x.stage === 'conc' && x.runId === t.id) x.runId = to.id; }); const mv = o => { if (o && o.wfFrom === 'nc:' + t.id) o.wfFrom = 'nc:' + to.id; }; runs.forEach(mv); (prep.manual || []).forEach(mv); Object.keys(prep.btw).forEach(q => mv(prep.btw[q])); }
        else { wfUnlink('nc:' + t.id); ndSamples = ndSamples.filter(x => !(x.stage === 'conc' && x.runId === t.id)); } }
      runs.splice(i, 1); runs.forEach(r => { if (r.blankId === t.id) r.blankId = ''; }); const srcK = t.source || t.file; if (srcK && !runs.some(r => (r.source || r.file) === srcK)) clearSourceDiag(srcK); gels.forEach(g => { if (g.runId === t.id) g.runId = ''; if (g.assign) g.assign = g.assign.map(a => a === t.id ? '' : a); g._auto = g._prepA = null; }); ndSamples.forEach(x => { if (x.runId === t.id) x.runId = ''; }); if ($('#ndList')) $('#ndList')._n = -1; if (prep.btw) delete prep.btw[t.id]; delete prepObj['nc:' + t.id]; if (prep.cleaveAfter === t.id) prep.cleaveAfter = ''; if (prep.stepMeta) { delete prep.stepMeta['run:' + t.id]; delete prep.stepMeta['btw:' + t.id]; } if (PROJ && (curStep === 'run:' + t.id || curStep === 'btw:' + t.id)) curStep = 'figure';
      toast(`Removed ${t.name}`, {label: 'Undo', fn: () => {
        const insIdx = Math.min(runs.length, Math.max(0, savedIdx));
        runs.splice(insIdx, 0, savedRun);
        if (savedBtw) prep.btw = JSON.parse(JSON.stringify(savedBtw));
        else if (prep.btw) delete prep.btw[t.id];
        ndSamples = savedNdSamples.map(x => Object.assign({}, x));
        if ($('#ndList')) $('#ndList')._n = -1;
        prep.cleaveAfter = savedCleaveAfter;
        savedGels.forEach(({g, runId, assign, _auto, _prepA}) => {
          g.runId = runId;
          if (assign) g.assign = assign.slice(); else delete g.assign;
          g._auto = _auto; g._prepA = _prepA;
        });
        for (const k of Object.keys(srcDiag)) delete srcDiag[k];
        Object.assign(srcDiag, savedSrcDiag);
        savedManualAfter.forEach(({m, after, wfFrom}) => {
          m.after = after;
          if (wfFrom != null) m.wfFrom = wfFrom; else delete m.wfFrom;
        });
        savedWfFrom.forEach(({r, wfFrom}) => {
          if (wfFrom != null) r.wfFrom = wfFrom; else delete r.wfFrom;
        });
        savedBlanks.forEach(({r, blankId}) => {
          if (blankId != null) r.blankId = blankId; else delete r.blankId;
        });
        if (savedStepMeta) prep.stepMeta = JSON.parse(JSON.stringify(savedStepMeta));
        if (PROJ && savedCurStep) curStep = savedCurStep;
        if (savedCur) cur = savedCur;
        renderList(); syncControls(); render();
      }}); }
    else if (a === 'up' && i > 0) { runs.splice(i, 1); runs.splice(i-1, 0, t); }
    else if (a === 'suggest') { let sg = suggestPool(t); if (!sg) { toast('No clear peak in the collected fractions'); return; } if (isPlate(t)) sg = sg.split(/\s*([,;–-])\s*/).map(x => /^[,;–-]$/.test(x) ? x : plateShort(x)).join(''); const was = pickOf(t, RUN_UNDO); t.shade = sg; recordSet(t, was, 'run:suggest:' + t.id, 'pooled fractions'); toast(`Pooled ${sg} (suggested)`); }
    else if (a === 'copyTrace') {
      const uv = uvOf(t); if (!uv || !uv.xs || !uv.xs.length) { toast('No UV trace to copy'); return; }
      const sh = isSec(t) && t.injX && !t.injShift ? +t.injX : 0, xu = xUnit(t), yu = uv.yu || 'mAU';
      const cols = [`${xu === 'min' ? 'Time' : 'Volume'} (${xu})`, `${uv.name || 'UV'} (${yu})`], rows = Array.from(uv.xs, (x, idx) => [x - sh, uv.ys[idx]]);
      traces = traces.filter(tr => !tr.ex);
      const pName = PROJ && PROJ.directory ? ((PROJ.directory.preparations.find(p => p.id === PROJ.directory.activePrepId) || {}).name || '') : '';
      const baseNm = pName && !t.name.includes(pName) ? `${t.name} (${pName})` : t.name;
      let nm = baseNm, n = 2; while (traces.some(tr => tr.name === nm)) nm = `${baseNm} #${n++}`;
      const tr = makeTrace(nm, {rows, cols, xc: 0, yc: 1, uvWl: uvWl(uv) || undefined, source: t.source || t.file || null});
      tr.overlayShared = true; traces.push(tr); detectPeaks(tr);
      toast(`Copied "${tr.name}" to HPLC traces`, PROJ ? {label: 'View overlay', fn: () => selectStep('hplc')} : undefined);
    } }
  else if (kind === 'gel') {
    if (a === 'del') {
      const savedIdx = gels.indexOf(t), savedGel = t;
      const savedMarking = (marking && marking.gelId === t.id) ? marking : null;
      const savedSrcDiag = Object.assign({}, srcDiag);
      const savedCur = cur;
      gels.splice(savedIdx, 1);
      if (marking && marking.gelId === t.id) marking = null;
      toast(`Removed ${t.name}`, {label: 'Undo', fn: () => {
        const insIdx = Math.min(gels.length, Math.max(0, savedIdx));
        gels.splice(insIdx, 0, savedGel);
        if (savedMarking) marking = savedMarking;
        for (const k of Object.keys(srcDiag)) delete srcDiag[k];
        Object.assign(srcDiag, savedSrcDiag);
        if (savedCur) cur = savedCur;
        renderList(); syncControls(); render();
      }}); } }
  else {
    const i = traces.indexOf(t);
    if (a === 'del') {
      const savedIdx = i, savedTrace = t;
      const savedSrcDiag = Object.assign({}, srcDiag);
      const savedCur = cur;
      const savedCurStep = (typeof curStep !== 'undefined') ? curStep : null;
      traces.splice(i, 1);
      if (t.overlayShared && PROJ && PROJ.directory) PROJ.directory.preparations.forEach(p => { if (p.data && Array.isArray(p.data.traces)) p.data.traces = p.data.traces.filter(tr => tr.id !== t.id); });
      const srcK = t.source || t.file;
      if (srcK && !traces.some(tr => (tr.source || tr.file) === srcK)) clearSourceDiag(srcK);
      toast(`Removed ${t.name}`, {label: 'Undo', fn: () => {
        const insIdx = Math.min(traces.length, Math.max(0, savedIdx));
        traces.splice(insIdx, 0, savedTrace);
        for (const k of Object.keys(srcDiag)) delete srcDiag[k];
        Object.assign(srcDiag, savedSrcDiag);
        if (savedCur) cur = savedCur;
        if (PROJ && savedCurStep) curStep = savedCurStep;
        renderList(); syncControls(); render();
      }}); }
    else if (a === 'up' && i > 0) { traces.splice(i, 1); traces.splice(i-1, 0, t); }
    else if (a === 'down' && i >= 0 && i < traces.length - 1) { traces.splice(i, 1); traces.splice(i+1, 0, t); }
    else if (a === 'detect') detectPeaks(t);
    else if (a === 'clear') t.peaks = [];
    else if (a === 'pdel') t.peaks.splice(+b.dataset.p, 1);
    if (a !== 'del' && a !== 'up') cur = 'overlay';
  }
  renderList(); syncControls(); render();
});

function clampPanelW(w){ return Math.max(260, Math.min(520, Math.round(numOr(w, 368)))); }
function applyPanelLayout(){
  const app = document.querySelector('.app'), pn = $('#panel'), tog = $('#panelToggle'), rz = $('#panelResize');
  if (!app || !pn) return;
  const w = clampPanelW(opt.panelW), hid = !!opt.panelHidden;
  opt.panelW = w; opt.panelHidden = hid;
  app.style.setProperty('--panel-w', w + 'px');
  app.classList.toggle('panel-collapsed', hid);
  pn.classList.toggle('is-collapsed', hid);
  if (tog) { tog.setAttribute('aria-expanded', String(!hid)); const lbl = hid ? 'Expand side menu' : 'Collapse side menu'; tog.setAttribute('aria-label', lbl); tog.title = lbl; }
  if (rz) rz.setAttribute('aria-valuenow', String(w));
}
{ const tog = $('#panelToggle'), rz = $('#panelResize'); let pDrag = null;
  if (tog) tog.addEventListener('click', () => { opt.panelHidden = !opt.panelHidden; applyPanelLayout(); saveOpt(); if (wfSel) renderWfTool(); });
  if (rz) {
    rz.addEventListener('pointerdown', e => {
      if (e.button !== 0 || opt.panelHidden) return;
      e.preventDefault();
      const pn = $('#panel'), w0 = pn ? Math.round(pn.getBoundingClientRect().width) : clampPanelW(opt.panelW);
      pDrag = {id: e.pointerId, x0: e.clientX, w0: clampPanelW(w0)};
      rz.classList.add('dragging');
      if (rz.setPointerCapture) try { rz.setPointerCapture(e.pointerId); } catch (_) {}
    });
    const endDrag = e => { if (!pDrag || e.pointerId !== pDrag.id) return; rz.classList.remove('dragging'); pDrag = null; saveOpt(); if (wfSel) renderWfTool(); };
    addEventListener('pointermove', e => { if (!pDrag || e.pointerId !== pDrag.id) return; opt.panelW = clampPanelW(pDrag.w0 + e.clientX - pDrag.x0); applyPanelLayout(); saveOpt(); if (wfSel) renderWfTool(); });
    addEventListener('pointerup', endDrag);
    addEventListener('pointercancel', endDrag);
    rz.addEventListener('keydown', e => {
      const step = e.shiftKey ? 40 : 16;
      const next = e.key === 'ArrowLeft' ? opt.panelW - step : e.key === 'ArrowRight' ? opt.panelW + step : e.key === 'Home' ? 260 : e.key === 'End' ? 520 : null;
      if (next === null) return;
      e.preventDefault(); opt.panelW = clampPanelW(next); applyPanelLayout(); saveOpt(); if (wfSel) renderWfTool();
    });
  }
  applyPanelLayout(); }
function syncControls(){
  applyUiTheme();
  applyPanelLayout();
  setTimeout(rangeVals);
  const ro = rangeObj(), g = curGel();
  document.querySelectorAll('[data-opt]').forEach(el => {
    const k = el.dataset.opt, v = RANGE.includes(k) ? ro[k] : opt[k];
    if (el.type === 'checkbox') el.checked = !!v;
    else if (el.type === 'radio') el.checked = el.value === String(v);
    else el.value = v;
  });
  renderKnown();
  if (g) {
    document.querySelectorAll('[data-gel]').forEach(el => { const k = el.dataset.gel, v = k === 'stain' ? (g.stain || 'other') : k === 'sigMode' ? (g.sigMode || '') : g[k]; if (el.type === 'checkbox') el.checked = !!v; else el.value = v != null ? v : ''; });
    const pd = g.prepDef || {}; document.querySelectorAll('[data-gprep]').forEach(el => { const v = pd[el.dataset.gprep]; el.value = v != null ? v : ''; });
    renderLaneTable();
  } else {
    document.querySelectorAll('[data-gprep]').forEach(el => { el.value = ''; });
    renderLanePrepTable();
  }
}
let gelRaf = 0;
function onGel(el){
  const g = curGel(); if (!g) return; const k = el.dataset.gel;
  let v = el.type === 'checkbox' ? el.checked : el.dataset.type === 'num' ? +el.value : el.value;
  if (el.type === 'number') { if (el.value === '') return; v = saneNum(el, +el.value, k); if (v === null) return; if (k === 'nLanes') v = Math.round(v); }
  if (k === 'rot' && g.marks.length) { g.marks = []; toast('Ladder marks cleared because the gel was rotated'); }
  g[k] = v;
  if (k === 'preset') { if (LADDERS[v] && LADDERS[v].v) { g.ladder = LADDERS[v].v; $('#g-ladder').value = g.ladder; } opt.ladder = v; }
  if (k === 'black' && g.white <= v) { g.white = Math.min(255, v + 1); $('#g-white').value = g.white; }
  if (k === 'white' && g.black >= v) { g.black = Math.max(0, v - 1); $('#g-black').value = g.black; }
  if (k === 'black' || k === 'white') g.autoLv = false;
  if (k === 'labels' || k === 'nLanes') { renderLaneTable(); renderList(); }
  if (['rot','fine','cl','cr','ct','cb'].includes(k)) g.trimTouched = true;
  /* after an auto crop, typing one label per lane re-fits the crop to that many lanes (until the trims are moved by hand) */
  if (k === 'labels' && g.autoCropped && !g.trimTouched) { clearTimeout(g._recrop); g._recrop = setTimeout(() => {
    const n = String(g.labels || '').split(',').map(t => t.trim()).filter(Boolean).length; if (n < 2 || n === +g.nLanes) return;
    if (!applyAutoCrop(g, true).err) { ['cl','cr','ct','cb','nLanes'].forEach(q => { const f = document.querySelector(`[data-gel="${q}"]`); if (f) f.value = g[q]; }); renderLaneTable(); renderList(); render(); toast(`Crop refitted to ${g.nLanes} lanes.`); } }, 700); }
  if (k === 'srgbLin') { processGel(g); render(); }
  else if (k === 'stain' || k === 'sigMode') { g._bands = null; render(); }
  else if (['rot','fine','cl','cr','ct','cb','black','white','invert','color'].includes(k)) {
    const geom = ['rot','fine','cl','cr','ct','cb'].includes(k);
    /* while a slider moves, redraw the image only and keep the last bands and ladder; the full analysis runs once it stops */
    g._live = true; cancelAnimationFrame(gelRaf); gelRaf = requestAnimationFrame(() => { processGel(g); render(); });
    clearTimeout(g._settle); g._settle = setTimeout(() => { g._live = false; if (geom && g.autoLv) { autoContrast(g); processGel(g); syncControls(); } render(); }, 240);
  } else render();
}
/* numbers typed into a field are held to its min and max, and to a sensible ceiling, so a stray 1e6 cannot freeze the page */
const SANE_MAX = {w: 40, h: 40, wfW: 40, wfH: 20, wfPad: 72, wfGelH: 20, fs: 72, lw: 10, stack: 1000, runPad: 500, gelGap: 400, peakMax: 200, peakDec: 4, prom: 100, intProm: 100, path: 100, tagTol: 10, knownTol: 25, knownMin: 50, bandSens: 60, gelSide: 90, tagKda: 500, protKda: 2000, sbValue: 1e6, nLanes: 30, vSamp: 1e5, vBuf: 1e5, cBuf: 100, vLoad: 1e4, preDil: 1e6, vFracMl: 1e6};
function saneNum(el, v, key){
  if (v === '' || !isFinite(v)) return v === '' ? '' : null;
  const lo = el.min !== '' ? +el.min : -Infinity, hi = Math.min(el.max !== '' ? +el.max : Infinity, SANE_MAX[key] != null ? SANE_MAX[key] : Infinity);
  return Math.min(hi, Math.max(lo, v));
}
/* settings read from a project file or this browser (#2202): a value of the wrong type, below zero or absurdly large, or not among its control's choices goes
   back to the default. The app itself can set a size a little past a control's limits (by dragging), so those limits are not applied. Unknown settings are kept, for a file from a newer version. Returns the names of the settings put back */
function checkOpt(o){
  const bad = [], num = v => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && isFinite(+v);
  Object.keys(DEF).forEach(k => { if (!(k in o)) return; const v = o[k], d = DEF[k], els = [...document.querySelectorAll(`[data-opt="${k}"]`)], el = els[0], blank = v === '' || v == null;
    if (v === d || (d !== null && typeof d === 'object') || (blank && (d === '' || d === null))) return;
    const pick = els.flatMap(e => e.tagName === 'SELECT' ? [...e.options].map(q => q.value) : e.type === 'radio' ? [e.value] : []); let ok = true;
    if (pick.length) ok = pick.includes(String(v));
    else if (typeof d === 'boolean') ok = typeof v === 'boolean' || v === 0 || v === 1;
    else if (typeof d === 'number' || (el && el.type === 'number')) { ok = blank ? v === '' : num(v); if (ok && !blank && el && !RANGE.includes(k)) ok = !(el.min !== '' && +el.min >= 0 && (+v < 0 || (+el.min > 0 && +v === 0))) && !(SANE_MAX[k] != null && +v > SANE_MAX[k]); }
    else if (el && el.type === 'color') ok = /^#[0-9a-f]{6}$/i.test(v);
    else if (typeof d === 'string') ok = typeof v === 'string' || typeof v === 'number';
    if (ok) return;
    o[k] = d; const l = el && el.closest('label'); bad.push((l ? [...l.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim() : '') || k); });
  return bad;
}
const saneOptMsg = bad => bad.length ? `${bad.length === 1 ? 'A saved setting was' : `${bad.length} saved settings were`} not usable and ${bad.length === 1 ? 'is' : 'are'} back to the default: ${bad.slice(0, 6).join(', ')}${bad.length > 6 ? ' and more' : ''}` : '';
checkOpt(opt);
document.addEventListener('change', e => { const el = e.target; if (!el || el.type !== 'number' || el.value === '') return; const key = el.dataset.opt || el.dataset.gel || el.dataset.k || el.dataset.gprep || el.dataset.glk; if (!key) return;
  const v = saneNum(el, +el.value, key); if (v !== null && v !== +el.value) el.value = v; }, true);
/* a change to a figure or analysis setting, or to a run's pool or UV path, can be undone (#2200). It is recorded here, where every such change passes:
   the values before it are kept, then whatever differs afterwards is what Undo puts back. Changes to one control within a moment are one step */
const UNDO_NOT = new Set(['uiTheme', 'panelW', 'panelHidden', 'npSkip', 'npClone', 'qcPassport', 'dpi']), RUN_UNDO = ['shade', 'path', 'pathFromFile', 'blankId'];
let setUndo = null;
const pickOf = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]]));
const ctlName = el => { const l = el.closest('label') || (el.id && document.querySelector(`label[for="${el.id}"]`)), t = el.getAttribute('aria-label') || (l ? [...l.childNodes].filter(n => n.nodeType === 3 || (n.nodeType === 1 && n !== el && !n.matches('select, input, .joined, output') && !n.querySelector('select, input'))).map(n => n.textContent).join(' ') : ''); return t.replace(/\s+/g, ' ').trim().slice(0, 40) || 'a setting'; };
function putBack(o, v){ Object.keys(v).forEach(k => { if (v[k] === undefined) delete o[k]; else o[k] = v[k]; }); if ('palette' in v) applyPalette(); renderList(); syncControls(); render(); saveOpt(); if (PROJ) { PROJ.editSeq = (PROJ.editSeq || 0) + 1; queueSave(); } }
function recordSet(o, was, key, name){
  const diff = Object.keys(was).filter(k => was[k] !== o[k] && (was[k] === null || typeof was[k] !== 'object')); if (!diff.length) return;
  const top = undoStack[undoStack.length - 1];
  if (setUndo && top && setUndo.e === top && setUndo.o === o && top.key === key && Date.now() - (top.at || 0) < 1200) { diff.forEach(k => { if (!(k in setUndo.prev)) setUndo.prev[k] = was[k]; }); top.at = Date.now(); redoStack.length = 0; syncUndo(); return; }
  const prev = pickOf(was, diff);
  pushUndo({label: 'change to ' + name, now: () => { const v = pickOf(o, Object.keys(prev)); return () => putBack(o, v); }, fn: () => putBack(o, prev)});
  const e = undoStack[undoStack.length - 1]; e.key = key; setUndo = {e, o, prev};
}
function onOpt(e){
  const k = e.target.dataset && e.target.dataset.opt; if (!k || UNDO_NOT.has(k)) return setOpt(e);
  const o = RANGE.includes(k) ? rangeObj() : opt, was = pickOf(o, RANGE.includes(k) ? RANGE : Object.keys(DEF).filter(q => !UNDO_NOT.has(q) && !RANGE.includes(q)));
  setOpt(e); recordSet(o, was, 'set:' + k, ctlName(e.target));
}
function setOpt(e){
  const el = e.target;
  if (el.dataset && el.dataset.known !== undefined) { const k = opt.known[+el.dataset.known]; if (!k) return; const f = el.dataset.kf;
    k[f] = f === 'on' ? el.checked : f === 'kda' ? numOr(el.value, k.kda) : el.value; if (f !== 'on' && f !== 'kind') k.src = k.src && !/edited/.test(k.src) ? k.src + ', edited' : (k.src || 'added by you'); render(); return; }
  if (el.dataset && el.dataset.lane !== undefined) { onLane(el); return; }
  if (el.dataset && el.dataset.gprep) { const g = curGel(); if (!g) return; g.prepDef = g.prepDef || {}; const k = el.dataset.gprep; if (el.value === '') delete g.prepDef[k]; else { const v = saneNum(el, +el.value, k); if (v === null) return; g.prepDef[k] = v; } g._bands = null; render(); return; }
  if (el.dataset && el.dataset.glane !== undefined) { const g = curGel(); if (!g) return; const i = +el.dataset.glane, k = el.dataset.glk; g.lanePrep = g.lanePrep || {}; if (el.value === '') { if (g.lanePrep[i]) { delete g.lanePrep[i][k]; if (!Object.keys(g.lanePrep[i]).length) delete g.lanePrep[i]; } } else { const v = saneNum(el, +el.value, k); if (v === null) return; (g.lanePrep[i] || (g.lanePrep[i] = {}))[k] = v; } g._bands = null; render(); return; }
  if (el.dataset && el.dataset.sec !== undefined) { onSec(el); return; }
  if (el.dataset && el.dataset.gel) { onGel(el); return; }
  const k = el.dataset && el.dataset.opt; if (!k) return;
  let v;
  if (el.type === 'checkbox') v = el.checked;
  else if (el.type === 'radio') { if (!el.checked) return; v = el.value; }
  else if (el.type === 'number') { v = el.value === '' ? '' : +el.value; if (!RANGE.includes(k)) { v = saneNum(el, v, k); if (v === null) return; } else if (v !== '' && !isFinite(v)) return; }
  else if (el.dataset.type === 'num') v = +el.value;
  else v = el.value;
  if (RANGE.includes(k)) { rangeObj()[k] = v; render(); return; }
  if (k === 'tagPreset' && opt.tagPreset === 'custom' && v !== 'custom' && opt.tagSeq) customTagSeq = opt.tagSeq;
  opt[k] = v;
  if (k === 'tagSeq' && (opt.tagPreset === 'custom' || !v)) customTagSeq = v;
  if (k === 'tagPreset') { opt.tagSeq = v === 'custom' ? customTagSeq : ''; syncControls(); saveOpt(); }
  if (k === 'preset' && PRESETS[opt.preset]) { Object.assign(opt, PRESETS[opt.preset]); syncControls(); }
  if (['w','h','fs','lw'].includes(k)) { opt.preset = 'custom'; $('#o-preset').value = 'custom'; }
  if (k === 'palette') { applyPalette(); renderList(); }
  if (k === 'mode' && e.type === 'change') {
    if (opt.mode === 'stack') { opt.showY = false; opt.scalebar = true; if (opt.legend !== 'none') opt.legend = 'direct'; }
    else { opt.showY = true; opt.scalebar = false; if (opt.legend === 'direct') opt.legend = 'inside'; }
    syncControls();
  }
  if (['zoomInsetPos', 'zoomInsetSize'].includes(k)) { insetClear(opt); runs.forEach(insetClear); }
  if (['peakDec', 'path', 'eps', 'extinction', 'protSeq', 'tagSeq', 'tagPreset', 'tagPos'].includes(k)) { renderList(); syncAllChargeWarnings(); }
  if (k === 'uiTheme') { applyUiTheme(); syncControls(); saveOpt(); }
  if (k === 'qcPassport') cur = v && runs.some(r => r && r.inWf && !r.isStd) ? 'passport' : 'workflow';
  if (['intMethod', 'intBase'].includes(k)) runs.forEach(r => { if (r && r.integ && r.integ.length && r.integ.every(g => g.auto)) autoIntegrate(r); });
  if (['runCond', 'gelPos', 'gelAlign', 'gelSide', 'gelGap', 'connectors'].includes(k)) syncControls();
  render();
}
$('#panel').addEventListener('input', onOpt);
['#homeSettingsModal', '#projSettings'].forEach(s => { const e = $(s); if (e) { e.addEventListener('input', onOpt); e.addEventListener('change', onOpt); } });
/* the list of shortcuts: the ? button by the settings search, or the ? key anywhere but in a field (#2177) */
$('#keysBtn').addEventListener('click', () => $('#keysModal').showModal());
$('#keysClose').addEventListener('click', () => $('#keysModal').close());
document.addEventListener('keydown', e => { if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey || isFormFocus(document.activeElement) || document.querySelector('dialog[open]')) return; e.preventDefault(); $('#keysModal').showModal(); });
/* static guidance folds into one Tips line per section, live status lines stay visible */
document.querySelectorAll('#panel .grp, #panel details.sub, #bandPanel, #sumPanel').forEach(box => {
  const ps = [...box.querySelectorAll(':scope > p.hint')].filter(p => !p.id || p.id === 'sec-intro'); if (!ps.length) return;
  const d = document.createElement('details'); d.className = 'tip'; d.innerHTML = '<summary>Tips</summary>'; ps.forEach(p => d.appendChild(p)); box.appendChild(d); });
/* every slider shows its value beside its label */
const RANGE_FMT = {fine: v => `${fmt(v, 1)}°`, cl: v => `${fmt(v, 1)}%`, cr: v => `${fmt(v, 1)}%`, ct: v => `${fmt(v, 1)}%`, cb: v => `${fmt(v, 1)}%`, black: v => String(Math.round(v)), white: v => String(Math.round(v)),
  gelScale: v => `${Math.round(v)}%`, laneAlpha: v => `${Math.round(v*100)}%`};
document.querySelectorAll('label.f > input[type=range]').forEach(r => { const o = document.createElement('output'); o.className = 'val'; o.setAttribute('aria-hidden', 'true'); r.parentNode.classList.add('rng'); r.parentNode.insertBefore(o, r); });
function rangeVals(){ document.querySelectorAll('label.rng > input[type=range]').forEach(r => { const k = r.dataset.gel || r.dataset.opt, f = RANGE_FMT[k] || (v => fmt(v, 2)); r.previousElementSibling.textContent = f(+r.value); }); }
$('#panel').addEventListener('input', e => { if (e.target.type === 'range') rangeVals(); });
$('#gelSizeReset').addEventListener('click', () => { opt.gelScale = 100; saveOpt(); syncControls(); rangeVals(); render(); });
document.querySelectorAll('details.sub[data-sub]').forEach(d => { try { const v = localStorage.getItem('hfb-sub-' + d.dataset.sub); if (v === '1') d.open = true; else if (v === '0') d.open = false; } catch (e) {}
  d.addEventListener('toggle', () => { if (d.dataset.sub === 'gcrop') { if (!d._usr) return; d._usr = 0; } try { localStorage.setItem('hfb-sub-' + d.dataset.sub, d.open ? '1' : '0'); } catch (e) {} }); });
$('#panel').addEventListener('change', e => { if (e.target.type === 'radio' || e.target.id === 'o-cysOx' || e.target.id === 'o-secAutoMono' || e.target.id === 'g-stain' || e.target.id === 'g-sigMode') onOpt(e); });
$('#panel').addEventListener('click', e => { const b = e.target.closest('[data-epsconv]'); if (!b) return; const man = manEps(), mw = epsMwDa(); if (!(man > 100) || !(mw > 0)) return; const v = +(man/mw).toFixed(3); if (numOr(opt.eps, 0) > 100) opt.eps = v; if (numOr(opt.extinction, 0) > 100) opt.extinction = v; saveOpt(); syncControls(); renderList(); render(); });
$('#o-dpi').addEventListener('change', onOpt);
$('#resetRange').addEventListener('click', () => { const ro = rangeObj(); RANGE.forEach(k => ro[k] = ''); ro.zoomWinA = ''; ro.zoomWinB = ''; syncControls(); render(); });
$('#zoomPeak').addEventListener('click', () => { const ro = rangeObj(); const rs = curRun() ? [curRun()] : traces; for (const r of rs) { let pk = null; if (r.integ && r.integ.length) { const q = r.integ[r.integ.length-1]; pk = {a: q.a, b: q.b}; } else if (r.peaks && r.peaks.length) { const p = r.peaks.find(x => x.label) || r.peaks.slice().sort((p1,p2)=>p2.prom-p1.prom)[0]; if (p) { const pr = processTrace(r); const idx = peakApex(pr.xs, pr.ys, p.x); let l = idx, r_idx = idx; while(l > 0 && pr.ys[l] > pr.ys[idx]*0.1) l--; while(r_idx < pr.ys.length-1 && pr.ys[r_idx] > pr.ys[idx]*0.1) r_idx++; pk = {a: pr.xs[l], b: pr.xs[r_idx]}; } } if (pk && pk.a != null && pk.b != null) { const w = pk.b - pk.a; ro.xmin = pk.a - w*0.1; ro.xmax = pk.b + w*0.1; syncControls(); render(); return; } } });
$('#zoomInsetHide').addEventListener('click', () => { const z = insetSource(), l = insetLayout(z, true), zi = allInsets().find(q => q.zObj === z); if (zi) l.lastVisible = {x:zi.x, y:zi.y, w:zi.w, h:zi.h}; else if (l.x != null) l.lastVisible = {x:l.x, y:l.y, w:l.w, h:l.h}; l.visible = false; saveOpt(); render(); });
$('#zoomInsetRestore').addEventListener('click', () => { const z = insetSource(), l = insetLayout(z, true); if (l.lastVisible) Object.assign(l, l.lastVisible); l.visible = true; saveOpt(); render(); });
$('#zoomInsetReset').addEventListener('click', () => { const z = insetSource(); insetClear(z); saveOpt(); render(); });
$('#detectAll').addEventListener('click', () => { traces.forEach(detectPeaks); renderList(); render(); });
$('#clearAll').addEventListener('click', () => { traces.forEach(t => t.peaks = []); renderList(); render(); });

/* gel buttons */
function renderBandTable(g){
  const lanes = gelBands(g), cal = calib(g), el = $('#bandTable');
  $('#g-bandUndo').disabled = !(g && g.bandHist && g.bandHist.length);
  if (!g.pix) { el.innerHTML = ''; renderRecoveryMatrix(g); return; }
  const LLt = laneLinks(), anyT = (g.tags || []).some(t => isProt(t.kind)), anyG = (g.tags || []).some(t => t.kind === 'tagged') || !!cleavePlan(g), anyC = (g.tags || []).some(t => t.kind === 'contam'), fys = lanes.map(ln => ln.marker ? null : laneFracYield(g, ln.i)), anyFY = fys.some(Boolean);
  const head = `<tr><th>Lane</th><th>Label</th><th>Goes with</th><th>Target (kDa)</th>${anyG ? '<th>Tagged (kDa)</th><th>Cleaved</th>' : ''}<th>Purity</th>${anyFY ? '<th>Fraction (mg)</th><th>Fraction yield</th>' : ''}<th>Bands, strongest first: apparent MW (kDa) and % of lane</th></tr>`;
  const rows = lanes.map((ln, idx) => { const a = laneAssign(g, ln.i), r = runs.find(x => x.id === a), fy = fys[idx];
    const who = a === 'marker' ? 'Ladder' : r ? `<span title="${esc(r.name)}">${esc(shortRunName(r))}</span>` : '';
    if (ln.marker) { const mk = g.marks.slice().sort((p, q) => p.y - q.y).map(m => m.kda).join(', '); return `<tr><td>${ln.i + 1}</td><td>${esc(ln.label)}</td><td>${who}</td><td></td>${anyG ? '<td></td><td></td>' : ''}<td></td>${anyFY ? '<td></td><td></td>' : ''}<td style="text-align:left">${mk ? 'marked: ' + mk : 'not marked yet'}</td></tr>`; }
    const pu = lanePurity(g, ln);
    const bs = ln.bands.slice().sort((p, q) => q.area - p.area).map(b => { const t = tagOf(g, ln.i, b), txt = `${esc(mwText(g, b.mw))} (${fmt(b.pct, 0)}%${b.sat ? ', saturated' : ''})`;
      const kn = t ? [] : knownShown(g, ln.i, b);
      const cls = (t ? (t.kind === 'target' ? ' t' : t.kind === 'tagged' ? ' g' : ' c') : kn.length ? ({contam: ' k', freetag: ' k', cleaved: ' kc', uncleaved: ' ku'})[kn[0].kind] || ' kl' : '') + (b.manual ? ' m' : '') + (b.sat ? ' sat' : '');
      const kt = kn.length ? ` <em class="kn">${kn[0].kind === 'label' ? '' : '≈ '}${esc(kn.slice(0, 2).map(k => k.name).join(' or '))}</em>` : '';
      return `<span class="bchip${cls}" role="button" tabindex="0" data-bl="${ln.i}" data-by="${b.yRot}" title="${b.sat ? 'Saturated: stain reached pixel minimum, intensity reading is low. ' : ''}${kn.length ? esc('Size matches ' + kn.map(k => k.name + ' (' + k.kda + ' kDa' + (k.app ? ', runs near ' + k.app : '') + ', ' + (k.src || 'your list') + ')').join(' or ') + ` within ±${fmt(kn.tol, 0)}%. A size match is not an identification. `) : ''}Click to cycle: unmarked, untagged target, tagged form, contaminant${b.manual ? ' (added by hand)' : ''}">${txt}${kt}<span class="bx" data-bdel="1" role="button" aria-label="Remove this band">×</span></span>`; }).join('');
    return `<tr><td>${ln.i + 1}</td><td>${esc(ln.label)}</td><td>${who}</td><td>${pu && pu.mws.length ? pu.mws.map(m => esc(mwText(g, m))).join(', ') : ''}</td>${anyG ? `<td>${pu && pu.tmws.length ? pu.tmws.map(m => esc(mwText(g, m))).join(', ') : ''}</td><td${pu && pu.cleavedEst ? ' title="Estimated from bands matching the expected cleaved and uncleaved sizes"' : ''}>${pu && pu.cleaved != null ? (pu.cleavedEst ? '~' : '') + fmt(pu.cleaved, 0) + '%' : ''}</td>` : ''}<td><strong${LLt.get(g.id + ':' + ln.i) ? ` style="color:${lerpHex(LLt.get(g.id + ':' + ln.i).color, '#000000', 0.2)}"` : ''}>${pu && pu.purity != null ? fmt(pu.purity, 1) + '%' : ''}</strong>${pu && pu.needCon && anyC ? '<span title="No contaminant is marked for this lane">–</span>' : ''}</td>${anyFY ? `<td>${fy && fy.mg != null ? fmt(fy.mg, 2) : ''}</td><td>${fy && fy.yield != null ? fmt(fy.yield, 1) + '%' : ''}</td>` : ''}<td style="text-align:left;white-space:normal">${bs || 'none detected'}</td></tr>`; }).join('');
  const hint = `<tr><td colspan="6" class="empty-row">Click a band chip to cycle it through unmarked, untagged target, tagged form and contaminant for that lane only. × (or Delete) removes the band. Dashed chips were added by hand.</td></tr>`;
  const cols = (anyG ? 8 : 6) + (anyFY ? 2 : 0);
  const anySat = lanes.some(ln => !ln.marker && ln.bands.some(b => b.sat));
  const isDark = !!(g && !g.invert && gelRawMedian(g) < 64);
  const darkHint = isDark ? 'Dark background: check Invert (#g-invert) under Crop and contrast. ' : '';
  const note = darkHint + (anySat ? 'Saturated bands read low, so a shorter exposure gives truer percentages. ' : '') + (!cal ? (g.marks.length >= 2 ? 'Check the ladder: ' + (calibBad(g).length ? 'marks ' + calibBad(g).join(', ') + ' kDa are at the same position or out of order. ' : '') + 'Each band must have a distinct position, with sizes decreasing from top to bottom.' : 'Find or mark the ladder to get sizes in kDa.') : !anyT ? 'Mark the target band to estimate purity.' : !anyC && opt.purBase === 'tagged' ? 'Mark one contaminant band to calculate purity.' : '');
  const r2 = ladderRSquared(g), fit = r2 == null ? '' : `<tr><td colspan="${cols}" class="empty-row">Ladder calibration linear fit R&sup2;: ${fmt(r2, 3)}</td></tr>`;
  const loadWarns = gelLoadWarnings(g), warnRow = loadWarns.length ? `<tr><td colspan="${cols}" class="empty-row warnc">${esc(loadWarns.join(' · '))}</td></tr>` : '';
  el.innerHTML = head + rows + fit + warnRow + (note ? `<tr><td colspan="${cols}" class="empty-row">${note}</td></tr>` : '');
  const bdh = $('#bandDarkHint'); if (bdh) bdh.hidden = !isDark;
  renderLaneProfiles(g);
  renderRecoveryMatrix(g);
}
/* lane profiles (#2187): the curve behind each lane's band percentages. One lane shows the stain measured, the background taken off and the bands;
   several overlay what is left after their backgrounds. Display only: it reads laneProfile and gelBands and changes neither */
const lpName = l => String(l.label || '').trim() || String(l.i + 1), lpPick = new WeakMap(), lpDash = ['', '6 3', '2 2', '8 3 2 3'];
function laneProfileSvg(g, pick, W){
  const P = g.pix, all = gelBands(g), L = 46, R = W - 12, leg = pick.length > 1 ? pick.map(i => ({i, w: 34 + lpName(all[i]).length*7})) : []; let lx = L, ly = 14; leg.forEach(q => { if (lx + q.w > R && lx > L) { lx = L; ly += 16; } q.x = lx; q.y = ly; lx += q.w + 8; });
  const T = leg.length ? ly + 34 : 34, H = T + 226, Bt = H - 40, one = pick.length === 1, n = P.h, X = y => r2(L + (R - L)*(y + 0.5)/n), pal = growthPalette();
  const D = pick.map((i, k) => ({i, k, ln: all[i], q: laneProfile(g, i, true), col: pal[k % pal.length], dash: lpDash[Math.floor(k/pal.length) % lpDash.length]}));
  const mx = Math.max(1e-6, ...D.map(d => arrMax(one ? d.q.sm : d.q.sig)))*1.06, Y = v => r2(Bt - (Bt - T)*v/mx), path = a => Array.from(a, (v, y) => (y ? 'L' : 'M') + X(y) + ' ' + Y(v)).join('');
  const t = (x, y, s, o) => `<text x="${r2(x)}" y="${r2(y)}" font-size="11" fill="#1a1a1a" ${o || 'text-anchor="middle"'}>${esc(s)}</text>`, s = [], c = g.crop;
  s.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
  if (calib(g)) { let last = -99; g.marks.filter(m => m.kda > 0).sort((a, b) => a.y - b.y).forEach(m => { const x = X((m.y - c.t)/(c.b - c.t)*n - 0.5); if (x < L || x > R) return; s.push(`<line x1="${x}" x2="${x}" y1="${T}" y2="${Bt}" stroke="#d0d0d0" stroke-width="0.7"/>`); if (x - last > 24 && x > L + 22) { s.push(t(x, T - 6, fmtAuto(m.kda))); last = x; } }); s.push(t(L - 4, T - 6, 'kDa', 'text-anchor="start"')); }
  leg.forEach((q, k) => { const d = D[k]; s.push(`<line x1="${r2(q.x)}" x2="${r2(q.x + 22)}" y1="${q.y - 4}" y2="${q.y - 4}" stroke="${d.col}" stroke-width="2"${d.dash ? ` stroke-dasharray="${d.dash}"` : ''}/>`, t(q.x + 27, q.y, lpName(d.ln), 'class="lp-leg" text-anchor="start"')); });
  D.forEach(d => { if (one) { s.push(`<path d="${path(d.q.sm)}${Array.from(d.q.bg, (v, y) => [y, v]).reverse().map(([y, v]) => 'L' + X(y) + ' ' + Y(v)).join('')}Z" fill="${d.col}" fill-opacity="0.15"/>`, `<path class="lp-bg" d="${path(d.q.bg)}" fill="none" stroke="#8C564B" stroke-width="1.2" stroke-dasharray="4 3"/>`); }
    s.push(`<path class="lp-curve" data-lane="${d.i}" d="${path(one ? d.q.sm : d.q.sig)}" fill="none" stroke="${d.col}" stroke-width="1.5"${d.dash ? ` stroke-dasharray="${d.dash}"` : ''}/>`);
    if (one) { let last = -99; d.ln.bands.slice().sort((a, b) => a.row - b.row).forEach(b => { const x = X(b.row), y = Y(d.q.sm[b.row]); s.push(`<path class="lp-band" data-row="${b.row}" d="M${r2(x - 4)} ${r2(y - 9)}h8L${x} ${r2(y - 2)}Z" fill="#1a1a1a"/>`); if (x - last > 19) { s.push(t(Math.min(R - 12, x), y - 12 < T + 4 ? y + 14 : y - 12, fmt(b.pct, 0) + '%', y - 12 < T + 4 ? 'text-anchor="start" dx="8"' : 'text-anchor="middle"')); last = x; } }); } });
  s.push(`<path d="M${L} ${T}V${Bt}H${R}" fill="none" stroke="#1a1a1a" stroke-width="1.2"/>`, t(L, Bt + 15, 'top of gel', 'text-anchor="start"'), t(R, Bt + 15, 'bottom', 'text-anchor="end"'), t((L + R)/2, H - 8, 'Distance run'));
  s.push(`<text transform="translate(16 ${(T + Bt)/2}) rotate(-90)" text-anchor="middle" font-size="11" fill="#1a1a1a">Stain (arbitrary units)</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="${esc('Stain along ' + D.map(d => 'lane ' + (d.i + 1)).join(', '))}">${s.join('')}</svg>`;
}
function lpLanesOf(g){ const all = gelBands(g); let p = lpPick.get(g); if (!p) { const f = all.find(l => l.bands.length) || all.find(l => !l.marker) || all[0]; lpPick.set(g, p = new Set(f ? [f.i] : [])); } return all.map(l => l.i).filter(i => p.has(i)); }
function renderLaneProfiles(g){
  const box = $('#laneProf'); box.hidden = !(g && g.pix); if (box.hidden || !box.open) return;
  const pick = lpLanesOf(g), pal = growthPalette(), had = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.lp : null;
  $('#lpLanes').innerHTML = gelBands(g).map(l => { const k = pick.indexOf(l.i); return `<label><input type="checkbox" data-lp="${l.i}"${k < 0 ? '' : ' checked'}>${k < 0 ? '' : `<svg width="22" height="8" aria-hidden="true"><line x2="22" y1="4" y2="4" stroke="${pal[k % pal.length]}" stroke-width="2.5" stroke-dasharray="${lpDash[Math.floor(k/pal.length) % lpDash.length] || 'none'}"/></svg>`}${esc(lpName(l))}</label>`; }).join('');
  if (had != null) { const f = $(`#lpLanes [data-lp="${had}"]`); if (f) f.focus(); }
  $('#lpPlot').innerHTML = pick.length ? laneProfileSvg(g, pick, Math.max(300, Math.round(box.clientWidth) || 640)) : '';
  $('#lpSave').disabled = !pick.length;
  $('#lpNote').textContent = !pick.length ? 'Select a lane to plot.' : pick.length > 1 ? 'Background taken off each lane.' : 'Solid: stain measured. Dashed: background taken off. Triangles: bands, with % of lane.';
}
$('#laneProf').addEventListener('toggle', () => renderLaneProfiles(curGel()));
$('#lpLanes').addEventListener('change', e => { const g = curGel(), i = e.target.dataset.lp; if (!g || i == null) return; lpLanesOf(g); const p = lpPick.get(g); if (e.target.checked) p.add(+i); else p.delete(+i); renderLaneProfiles(g); });
$('#lpSave').addEventListener('click', () => { const g = curGel(), pick = g ? lpLanesOf(g) : []; if (pick.length) saveFile('lane_profiles.svg', laneProfileSvg(g, pick, 640)); });
window.addEventListener('resize', () => { if ($('#laneProf').open && !$('#bandPanel').hidden) renderLaneProfiles(curGel()); });
document.querySelectorAll('[data-tagmode]').forEach(b => b.addEventListener('click', () => { tagMode = b.dataset.tagmode; if (tagMode) marking = null; render(); }));
function chipAct(e){
  const ch = e.target.closest('.bchip'); if (!ch) return; const g = curGel(); if (!g) return;
  const i = +ch.dataset.bl, y = +ch.dataset.by, ln = gelBands(g)[i], b = ln && ln.bands.find(x => Math.abs(x.yRot - y) < 1e-9); if (!b) return;
  const ed = g.edits || (g.edits = {added: [], removed: []});
  if (e.target.closest('[data-bdel]')) { bandSnap(g); removeBand(g, i, b); render(); return; }
  bandSnap(g);
  const cyc = ['none', 'target', 'tagged', 'contam'], curK = (tagOf(g, i, b) || {}).kind || 'none', next = cyc[(cyc.indexOf(curK) + 1) % cyc.length];
  const tol = numOr(opt.tagTol, 2)/100*(g.crop.b - g.crop.t);
  g.tags = (g.tags || []).filter(t => !(t.lane === i && Math.abs(t.y - b.yRot) <= tol));
  g.tags.push({kind: next, y: b.yRot, lane: i}); render();
}
$('#bandTable').addEventListener('click', chipAct);
$('#bandTable').addEventListener('keydown', e => { const ch = e.target.closest('.bchip'); if (!ch) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); chipAct(e); }
  else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); const bx = ch.querySelector('[data-bdel]'); if (bx) chipAct({target: bx}); } });
$('#cleaveApply').addEventListener('click', () => {
  const g = curGel(); if (!g) return; const cp = cleavePlan(g); if (!cp) { toast('Enter the protein size, or mark its band as the target first.'); return; }
  const med = a => { const q = a.slice().sort((u, v) => u - v), k = q.length >> 1; return q.length % 2 ? q[k] : (q[k-1] + q[k])/2; };
  const hits = {cleaved: [], uncleaved: []};
  gelBands(g).forEach(ln => { if (!ln.marker) ln.bands.forEach(b => { if (b.pct < numOr(opt.knownMin, 5)) return; const k = knownFor(g, ln.i, b).find(x => hits[x.kind]); if (k) hits[k.kind].push(b.yRot); }); });
  g.tags = g.tags || []; let n = 0;
  if (hits.uncleaved.length && !String(opt.taggedName || '').trim()) { opt.taggedName = `${cp.tagName}-${String(opt.targetName || '').trim() || 'protein'}`; syncControls(); }
  bandSnap(g);
  if (hits.cleaved.length && !g.tags.some(t => t.kind === 'target' && t.lane == null)) { g.tags.push({kind: 'target', y: med(hits.cleaved), lane: null}); n++; }
  if (hits.uncleaved.length && !g.tags.some(t => t.kind === 'tagged' && t.lane == null)) { g.tags.push({kind: 'tagged', y: med(hits.uncleaved), lane: null}); n++; }
  render(); toast(n ? 'Marked the suggested bands. Check them on the gel and adjust with the band chips.' : 'No new strong matches to mark.');
});
$('#knownList').addEventListener('click', e => { const b = e.target.closest('[data-kdel]'); if (!b) return; opt.known.splice(+b.dataset.kdel, 1); renderKnown(); render(); });
$('#knownAdd').addEventListener('click', () => { opt.known.unshift({name: 'New protein', kda: 50, kind: 'label', on: true, src: 'added by you'}); renderKnown(); render(); const f = $('#kn-nm0'); if (f) { f.focus(); f.select(); } });
$('#knownReset').addEventListener('click', () => { opt.known = KNOWN_DEFAULT.map(k => Object.assign({}, k)); renderKnown(); render(); });
$('#g-editReset').addEventListener('click', () => { const g = curGel(); if (!g) return; bandSnap(g); g.edits = {added: [], removed: []}; g.tags = (g.tags || []).filter(t => t.kind !== 'none'); render(); });
$('#g-tagClear').addEventListener('click', () => { const g = curGel(); if (!g) return; bandSnap(g); g.tags = []; render(); });
$('#g-bandReset').addEventListener('click', () => { const g = curGel(); if (!g) return; bandSnap(g); g.edits = {added: [], removed: []}; g.tags = []; g._bands = null; tagMode = ''; render(); toast('Bands reset to what detection found. Undo brings your edits back.'); });
$('#g-bandUndo').addEventListener('click', () => { const g = curGel(); if (!g) return; if (bandUndo(g)) render(); else toast('Nothing to undo.'); });
$('#g-autoLadder').addEventListener('click', () => {
  const g = curGel(); if (!g) return; marking = null; g.marksManual = false; g._ladKey = null;
  const r = autoLadder(g); g._ladKey = null; if (r.err) { g.ladderMsg = r.err; toast(r.err); render(); return; }
  render(); toast(`Matched ${r.n} of ${r.of} ladder sizes to ${r.found} detected bands. Check the kDa marks against the gel.`);
});
function buildBandCsvString(g){
  if (!g) return '';
  const q = csvQuote, bl = gelBands(g), fys = bl.map(ln => ln.marker ? null : laneFracYield(g, ln.i)), anyFY = fys.some(Boolean), sigM = effGelSigMode(g);
  const lines = [['Gel','Lane','Label','Goes with','Band','Estimated size (kDa)','% of lane','Saturated','Marked as','Possible identity (size match)','Lane purity (%)','Purity basis','Cleaved in lane (%)','Position (fraction of trimmed height)'].concat(anyFY ? ['Fraction protein (mg)','Fraction yield (%)'] : []).concat(['v_eff_uL','c_buf_final_X','v_frac_mL','frac_loaded_pct','area_per_uL','area_total_frac','est_load_ug','signal_mode']).join(',')];
  bl.forEach((ln, idx) => { if (ln.marker) return; const a = laneAssign(g, ln.i), r = runs.find(x => x.id === a), fy = fys[idx], ld = ln.load || laneLoadInfo(g, ln.i);
    const pu = lanePurity(g, ln), basis = opt.purBase === 'tagged' ? 'target + marked contaminants' : 'all stain in lane';
    ln.bands.forEach((b, k) => { const t = tagOf(g, ln.i, b);
      lines.push([q(g.name), ln.i + 1, q(ln.label), q(r ? r.name : ''), k + 1, b.mw == null ? '' : mwText(g, b.mw), b.pct.toFixed(2), b.sat ? 'yes' : '', t ? ({target: 'target (untagged)', tagged: 'tagged form', contam: 'contaminant'})[t.kind] : '', q(t ? '' : knownFor(g, ln.i, b).map(k => k.name).join(' / ')), pu && pu.purity != null ? pu.purity.toFixed(1) : '', pu && pu.purity != null ? q(basis) : '', pu && pu.cleaved != null ? pu.cleaved.toFixed(1) : '', ((b.yRot - g.crop.t)/(g.crop.b - g.crop.t)).toFixed(4)].concat(anyFY ? [fy && fy.mg != null ? fy.mg.toFixed(4) : '', fy && fy.yield != null ? fy.yield.toFixed(2) : ''] : []).concat([ld.vEff != null && isFinite(ld.vEff) ? ld.vEff.toFixed(3) : '', ld.cBufFinal != null && isFinite(ld.cBufFinal) ? ld.cBufFinal.toFixed(2) : '', ld.vFracMl != null && isFinite(ld.vFracMl) ? ld.vFracMl.toFixed(3) : '', ld.fracLoadedPct != null && isFinite(ld.fracLoadedPct) ? ld.fracLoadedPct.toFixed(4) : '', b.areaConc != null && isFinite(b.areaConc) ? b.areaConc.toFixed(2) : '', b.areaPool != null && isFinite(b.areaPool) ? b.areaPool.toFixed(1) : '', b.estUg != null && isFinite(b.estUg) ? b.estUg.toFixed(3) : '', sigM]).join(',')); }); });
  return lines.length < 2 ? '' : lines.join('\r\n');
}
$('#bandCsv').addEventListener('click', () => {
  const g = curGel(); if (!g) return;
  const csv = buildBandCsvString(g);
  if (!csv) return toast('No bands detected yet');
  saveFile(`bands_${safe(g.name)}.csv`, csv);
});
$('#g-autoCrop').addEventListener('click', () => { const g = curGel(); if (!g) return; const r = applyAutoCrop(g); if (!r.err) { $('#g-cropUndo').hidden = false; g.autoCropped = true; g.trimTouched = false; } syncControls(); render(); });
$('#g-cropUndo').addEventListener('click', () => { const g = curGel(); if (!g || !g.cropPrev) return; Object.assign(g, g.cropPrev); g.cropPrev = null; processGel(g); if (g.autoLv) { autoContrast(g); processGel(g); } $('#g-cropUndo').hidden = true; syncControls(); render(); });
$('#g-auto').addEventListener('click', () => { const g = curGel(); if (!g) return; g.autoLv = true; autoContrast(g); processGel(g); syncControls(); render(); });
$('#g-match').addEventListener('click', () => { const g = curGel(); if (!g) return; g.assign = []; g._auto = null; renderLaneTable(); renderList(); render();
  const n = gelLabels(g).filter((_, i) => { const a = laneAssign(g, i); return a && a !== 'marker'; }).length, na = Object.keys((g._auto && g._auto.amb) || {}).length;
  toast((n ? `Matched ${n} lane${n === 1 ? '' : 's'} to runs from their labels.` : 'No lane labels match a fraction name.') + (na ? ` ${na} lane${na === 1 ? ' names a fraction' : 's name fractions'} found in more than one run, so pick ${na === 1 ? 'its run' : 'their runs'} in the lane list or set each run's pooled fractions.` : n ? '' : ' Pick runs in the lane list.')); });
$('#g-fill').addEventListener('click', () => {
  const g = curGel(); if (!g) return; const labs = gelLabels(g); let used = 0, short = 0;
  runs.forEach(r => { const idx = lanesFor(g, r.id); if (!idx.length) return; used++;
    const set = shadeSet(r); let fr;
    if (set.size) fr = [...set].sort((a,b)=>a-b).map(i => fracName(r, i));
    else { const a = runAuto(r), lo = numOr(r.xmin, a.lo), hi = numOr(r.xmax, a.hi); fr = fracSegments(r, uvOf(r).xs[uvOf(r).xs.length-1]).filter(s => !s.waste && s.b > lo && s.a < hi).map(s => fracName(r, s.i)); }
    const tgt = idx.filter(li => !labs[li] || /^\d+$/.test(labs[li])); tgt.forEach((li, k) => { if (fr[k]) labs[li] = fr[k]; }); if (fr.length > tgt.length) short++; });
  if (!used) { toast('Assign lanes to runs in the lane list first'); return; }
  lanesFor(g, 'marker').forEach(i => { if (!labs[i]) labs[i] = 'M'; });
  g.labels = labs.join(', '); syncControls(); renderList(); render();
  toast(short ? 'Filled the blank and numbered lanes. Some runs have more pooled fractions than lanes, so check the labels.' : 'Filled the blank and numbered lanes from each run. Named lanes like Lysate were kept.');
});
function updatePrompt(){
  const el = $('#markPrompt'), g = marking && gels.find(x => x.id === marking.gelId);
  $('#g-skip').hidden = !g; $('#g-mark').textContent = g ? 'Stop marking' : 'Mark ladder bands';
  document.querySelectorAll('[data-tagmode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tagmode === tagMode)));
  if (!g && (tagMode === 'add' || tagMode === 'remove') && curGel()) { el.hidden = false; el.textContent = tagMode === 'add'
    ? 'Click in a lane where a band is missing to add it. It snaps to the darkest point nearby.'
    : 'Click a band to remove it from the table, labels and purity.'; $('#toast').classList.toggle('overlap', !el.hidden); return; }
  if (!g && tagMode === 'tagged' && curGel()) { el.hidden = false; el.textContent = 'Click a band to mark it as the tagged form of your protein (purple). It is marked at that position in every lane. Shift-click marks one lane only. Click again to unmark.'; $('#toast').classList.toggle('overlap', !el.hidden); return; }
  if (!g && tagMode && curGel()) { el.hidden = false; el.textContent = tagMode === 'target'
    ? 'Click a band to mark it as your untagged protein (green). It is marked at that position in every lane. Shift-click marks one lane only. Click again to unmark.'
    : 'Click a band to mark it as a contaminant (red). It is marked at that position in every lane. Shift-click marks one lane only. Click again to unmark.'; $('#toast').classList.toggle('overlap', !el.hidden); return; }
  if (!g || cur !== g.id) { el.hidden = true; $('#toast').classList.remove('overlap'); return; }
  const vals = ladderVals(g);
  if (marking.idx >= vals.length) { marking = null; el.hidden = true; $('#g-skip').hidden = true; $('#g-mark').textContent = 'Mark ladder bands'; toast('Ladder marked'); $('#toast').classList.remove('overlap'); return; }
  el.hidden = false; el.textContent = `Click the ${vals[marking.idx]} kDa band in the marker lane (${marking.idx + 1} of ${vals.length})`;
  $('#toast').classList.toggle('overlap', !el.hidden);
}
$('#g-mark').addEventListener('click', () => {
  const g = curGel(); if (!g) return;
  if (marking) { if (g.marks.length < 2 && marking.prev && marking.prev.length) { g.marks = marking.prev; g.marksManual = marking.prevMan; g.ladderMsg = marking.prevMsg; } g._bands = null; marking = null; render(); return; }
  if (!ladderVals(g).length) { toast('Enter the ladder band sizes first'); return; }
  marking = {gelId: g.id, idx: 0, prev: g.marks.slice(), prevMan: g.marksManual, prevMsg: g.ladderMsg}; g.marks = []; g.marksManual = true; g._bands = null; g.ladderMsg = 'Marked by hand. Auto-detect ladder switches back to automatic.'; tagMode = ''; render();
});
$('#g-skip').addEventListener('click', () => { if (marking) { marking.idx++; render(); } });
$('#g-undo').addEventListener('click', () => { const g = curGel(); if (!g) return; if (marking && marking.gelId === g.id) { if (!marking.idx) return; marking.idx--; if (g.marks.length && g.marks[g.marks.length - 1].idx === marking.idx) { g.marks.pop(); g._bands = null; } render(); return; } if (!g.marks.length) return; g.marksManual = true; g.marks.pop(); g._bands = null; render(); });
$('#g-clear').addEventListener('click', () => { const g = curGel(); if (!g) return; g.marksManual = true; g.ladderMsg = 'Marks cleared. Auto-detect ladder switches back to automatic.'; g.marks = []; if (marking) marking.idx = 0; render(); });

/* figure clicks: peak labels, ladder marking, hover readout */
/* what the run recorded at x (#2178): UV as recorded (before any baseline or smoothing of the picture), the fraction, and %B.
   Interpolated between points, and left out past the end of a curve */
function runReadout(run, x){
  const at = cv => { if (!cv || !cv.xs || cv.xs.length < 2) return null; const X = cv.xs, k = lowerBound(X, x); if (x < X[0] || k >= X.length) return null; if (X[k] === x || k === 0) return cv.ys[k]; const f = (x - X[k-1])/((X[k] - X[k-1]) || 1); return cv.ys[k-1] + (cv.ys[k] - cv.ys[k-1])*f; };
  const uv = run.uvs && run.uvs.length ? uvOf(run) : null, u = at(uv), b = at(run.grad), s = uv && (run.fracs || []).length ? fracSegments(run, uv.xs[uv.xs.length - 1]).find(q => x >= q.a && x < q.b) : null;
  return [`${x.toFixed(2)} ${xUnit(run)}`, u != null && isFinite(u) ? `UV ${fmtAuto(u)} mAU` : '', s ? s.label : '', b != null && isFinite(b) ? `${fmt(b, 0)} %B` : ''].filter(Boolean).join('   '); }
function svgPoint(e){ const svg = paper.querySelector('svg'); if (!svg || !G) return null; const m = svg.getScreenCTM(); if (!m) return null; return new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); }
function chartAt(){ if (!G || G.cal) return null; if (G.run && G.L !== undefined) return {g: G, ox: 0, oy: G.oyMain || 0, run: curRun()}; if (G.chart) return G.chart; if (G.L !== undefined) return {g: G, ox: 0, oy: G.oyMain || 0, run: null}; return null; }
const invx = X => G.xlo + (X - G.L)/(G.R - G.L)*(G.xhi - G.xlo);
function allInsets(){ return !G ? [] : G.zoomInsets && G.zoomInsets.length ? G.zoomInsets : G.zoomInset ? [Object.assign({ox: 0, oy: 0}, G.zoomInset)] : []; }
paper.addEventListener('mousemove', e => {
  const ro = $('#readout'), zs = allInsets();
  if (zs.length) {
    const p = svgPoint(e);
    for (let i = 0; p && i < zs.length; i++) {
      const zi = zs[i], act = insetHit({x: p.x - (zi.ox || 0), y: p.y - (zi.oy || 0)}, zi);
      if (act && act !== 'move') { ro.textContent = 'drag to resize inset (Shift to unlock aspect ratio)'; return; }
      if (act === 'move') { ro.textContent = 'drag inset to position'; return; }
    }
  }
  const c = chartAt(); if (!c) { ro.textContent = ''; return; }
  const p = svgPoint(e); if (!p) return; const g = c.g, lx = p.x - c.ox, ly = p.y - c.oy;
  if (lx < g.L || lx > g.R || ly < g.T || ly > g.B) { ro.textContent = ''; return; }
  const xv = g.xlo + (lx - g.L)/(g.R - g.L)*(g.xhi - g.xlo), yv = g.y0 + (g.B - ly)/(g.B - g.T)*(g.y1 - g.y0);
  if (c.run) { ro.textContent = runReadout(c.run, xv) + (drag ? '' : '   drag to integrate'); return; }
  ro.textContent = `x ${xv.toFixed(g.run ? 2 : 3)}` + (g.run || opt.mode === 'overlay' ? `   y ${fmtAuto(yv)}` : '') + (c.run ? '   drag to integrate' : '');
});
