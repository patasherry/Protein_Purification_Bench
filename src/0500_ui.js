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
  else if (kind === 'workflow') s2 = geo && (geo.widened || geo.taller) ? [geo.widened && `Widened from ${fmt(geo.widened/72, 1)} in`, geo.taller && `traces made taller than ${fmt(geo.taller/72, 1)} in`].filter(Boolean).join(', ').replace(/^t/, 'T') + ' to fit the traces and gels at ' + fontSize() + ' pt' : (n => `${n} step${n === 1 ? '' : 's'}, ${prepSteps().concat(wfList()).filter(r => gelsFor(r).length).length} with gel lanes`)(prepSteps().length + (wfList().length || wfFigList().length));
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
  { const hasSumTbl = runs.some(r => r.inWf && (poolRows(r) || ndForRun(r))) || hasAssaySummaryData() || hasFracYieldData(), showSum = kind === 'workflow' && (hasSumTbl || !!PROJ);
    $('#sumPanel').hidden = !showSum;
    if (showSum) { const sh = $('#sumPanel > .intp-head'), tw = $('#sumTable') && $('#sumTable').parentElement, sb = $('#sumBasis'); if (sh) sh.hidden = !hasSumTbl; if (tw) tw.hidden = !hasSumTbl; if (sb) sb.hidden = !hasSumTbl; renderSumTable(); } }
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
  const parts = PREP_LANE.map(k => { const c = asg.filter(a => a === k).length; return c ? `${PREP_NAME[k]} ×${c}` : ''; }).concat(manSteps().map(m => { const c = asg.filter(a => a === m.id).length, n = c ? manObj(m).name : ''; return c ? `<span title="${esc(n)}">${esc(short(n))}</span> ×${c}` : ''; }), runs.map(r => { const c = asg.filter(a => a === r.id).length; return c ? `<span title="${esc(r.name)}">${esc(short(shortRunName(r)))}</span> ×${c}` : ''; })).filter(Boolean), nm = asg.filter(a => a === 'marker').length;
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
    const am = !(g.assign || [])[i] && a === '' && g._auto && g._auto.amb && g._auto.amb[i], lm = laneMatchHtml(g, i);
    return `<div class="lrow${am ? ' amb' : ''}${lm.st === 'suggested' ? ' sug' : ''}"${am ? ` title="${esc(l)} is a fraction in ${am.length} runs. Pick the run it came from, or set the runs' pooled fractions."` : ''}><span>${i + 1}</span><input type="text" id="ln${i}" data-lane="${i}" data-lk="label" value="${esc(l)}" aria-label="Lane ${i + 1} label"><select id="la${i}" data-lane="${i}" data-lk="assign" aria-label="Lane ${i + 1} belongs to"${(() => { const rk = runs.findIndex(r => r.id === a); if (rk >= 0) return ` title="${esc(runs[rk].name)}"`; if (a === 'marker') return ' title="Ladder"'; if (a === '') return ' title="Not shown with a run"'; const m = (typeof a === 'string' && /^m\d+$/.test(a) && manSteps().some(mx => mx.id === a)) ? manSteps().find(x => x.id === a) : null; return ` title="${esc(PREP_NAME[a] || (m ? m.name || MAN_NAME[m.kind] || 'Other step' : a))}"`; })()}><option value="marker" ${a === 'marker' ? 'selected' : ''}>Ladder</option><option value="" ${a === '' ? 'selected' : ''}>Not shown with a run</option>${PREP_OPT().replace(`value="${esc(a)}"`, `value="${esc(a)}" selected`)}${runs.map((r, k) => `<option value="${esc(r.id)}" title="${esc(r.name)}" ${a === r.id ? 'selected' : ''}>${k + 1}. ${esc(short(shortRunName(r)))}</option>`).join('')}</select>${lm.html}</div>`; }).join('');
  renderLanePrepTable();
}
/* the lane's match state (#2678) in its own span, #lm<i>, so the row can be updated in place: a word, a tooltip, and Confirm on a suggested lane */
const LM_TXT = {confirmed: 'Confirmed', off: 'Not shown with a run', matched: 'Matched', suggested: 'Suggested', unmatched: 'Unmatched', amb: 'Pick a run'};
function laneMatchHtml(g, i){
  const m = laneMatch(g, i), l = String(gelLabels(g)[i] || '').trim() || 'Lane ' + (i + 1), a = laneAssign(g, i);
  const nm = id => { const r = runs.find(x => x.id === id); if (r) return r.name; const s = isManId(id) ? manSteps().find(x => x.id === id) : null; return PREP_NAME[id] || (s ? manObj(s).name : String(id)); };
  const cands = (m.cand || []).map(nm).join(', ');
  const tip = {confirmed: `You chose ${nm(a)} for ${l}.`, off: `You chose not to show ${l} with a run.`, matched: `${l} goes with ${nm(a)}, the only match.`,
    suggested: `The app picked ${nm(a)} for ${l}${m.why === 'ctx' || m.why === 'gel' ? ` from ${cands}` : `, which could come from ${cands}`}. Confirm keeps it, or pick another run.`,
    unmatched: `${l} looks like a fraction, but no run collected it.`, amb: `${l} is a fraction in ${cands}. Pick the run it came from.`}[m.st];
  return {st: m.st, html: `<span class="lmatch${m.st ? ' lm-' + m.st : ''}" id="lm${i}"${tip ? ` title="${esc(tip)}"` : ''}>${m.st ? `<b>${esc(LM_TXT[m.st])}</b>` : ''}${m.st === 'suggested' ? `<button type="button" class="mini lconf" data-lconf="${i}" aria-label="Confirm ${esc(nm(a))} for lane ${i + 1}">Confirm</button>` : ''}</span>`};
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
