/* ---------- SEC panel ---------- */
/* the calibration the panel edits: the current SEC run's, the overlay's, or the calibration figure's */
function activeCal(){
  const f = curFig(), L = secCals();
  if (f && f.kind === 'run' && isSec(f.run)) return secCalFor(f.run);
  if (f && f.kind === 'cal') return f.cal;
  if (f && f.kind === 'overlay') { let c = L.find(x => x.id === opt.ovSecCal); if (!c || (c.unit !== 'min' && c.unit !== 'mL')) { const tr = traces.filter(t => !t.ex), u = tr.length && tr.every(t => secTraceUnit(t) === 'mL') ? 'mL' : 'min'; c = L.find(x => x.unit === u) || null; if (!c) { c = newSecCal('custom', u); c.name = 'Analytical SEC'; L.push(c); } opt.ovSecCal = c.id; saveOpt(); } return c; }
  return null;
}
let lastSecRunId = '';
function scrollPanelTo(el){
  if (!el) return; const sc = $('#panel');
  if (sc && getComputedStyle(sc).overflowY !== 'visible' && sc.scrollHeight > sc.clientHeight + 4) sc.scrollTo({top: Math.max(0, el.offsetTop - 8), behavior: smooth()});
  else el.scrollIntoView({behavior: smooth(), block: 'nearest'});
}
function openSecSettings(runId){
  if (runId) { if (PROJ) { if (curStep !== 'run:' + runId) selectStep('run:' + runId); else if (cur !== runId) selectFig(runId); } else selectFig(runId); }
  if (PROJ) document.body.classList.add('moreopen');
  /* asking for SEC calibration means the standards controls are wanted, not hidden behind a checkbox (#2072) */
  if (!opt.secStds) { opt.secStds = true; saveOpt(); syncControls(); }
  const pn = $('#secPanel'); if (pn) { pn.classList.remove('collapsed'); const h = pn.querySelector(':scope > h2'); if (h) h.setAttribute('aria-expanded', 'true'); }
  render(); scrollPanelTo(pn);
}
function renderSec(){
  const panel = $('#secPanel'); if (!panel) return; const f = curFig(), kind = f ? f.kind : 'overlay';
  if (kind === 'run' && f.run && isSec(f.run)) lastSecRunId = f.run.id;
  const show = kind === 'cal' || (kind === 'overlay' && traces.some(t => !t.ex)) || (kind === 'run' && isSec(f.run));
  panel.hidden = !show; if (!show) return;
  const c = activeCal(); if (!c) return; const L = secCals();
  $('#sec-cal').innerHTML = L.map(x => `<option value="${esc(x.id)}" ${x.id === c.id ? 'selected' : ''}>${esc(x.name)} (${esc(x.unit)})</option>`).join('');
  $('#sec-col').innerHTML = Object.entries(SEC_COLUMNS).map(([k, v]) => `<option value="${esc(k)}" ${k === c.col ? 'selected' : ''}>${esc(v.name)}</option>`).join('');
  $('#sec-calname').textContent = c.name;
  $('#sec-set').innerHTML = Object.entries(SEC_STD_SETS).map(([k, v]) => `<option value="${esc(k)}" ${k === c.set ? 'selected' : ''}>${esc(v.name)}</option>`).join('');
  const put = (sel, v) => { const e = $(sel); if (e !== document.activeElement) e.value = v; }; put('#sec-unit', c.unit); put('#sec-v0', c.v0); put('#sec-vt', c.vt);
  put('#sec-flow', c.flow != null && c.flow !== '' ? c.flow : (f && f.kind === 'run' && f.run && f.run.mFlow ? f.run.mFlow : ''));
  $('#sec-v0note').textContent = c.v0est && c.v0 !== '' ? 'Typical V₀ for this column. Measure yours with blue dextran.' : '';
  const lst = $('#secStdList'), lkey = c.id + '|' + c.unit + '|' + (c.stds || []).length + '|' + c.set;
  if (!(lst._k === lkey && lst.contains(document.activeElement))) { lst._k = lkey; lst.innerHTML = (c.stds || []).map((q, i) => `<div class="krow sec${q.off ? ' off' : ''}">
    <input type="checkbox" id="ss-u${i}" data-sec="std" data-i="${i}" data-f="use" ${q.off ? '' : 'checked'} aria-label="Use ${esc(q.name)} in the fit" title="Use in the fit">
    <input type="text" id="ss-n${i}" data-sec="std" data-i="${i}" data-f="name" value="${esc(q.name)}" aria-label="Standard name">
    <input type="number" step="any" min="0" id="ss-k${i}" data-sec="std" data-i="${i}" data-f="kda" value="${esc(q.kda)}" aria-label="Size in kDa" title="kDa">
    <input type="number" step="0.01" id="ss-v${i}" data-sec="std" data-i="${i}" data-f="ve" value="${esc(q.ve)}" placeholder="${c.unit === 'min' ? 'min' : 'Ve, mL'}" aria-label="Elution volume" title="Elution volume or time">
    <button type="button" class="xbtn" data-sdel="${i}" aria-label="Remove ${esc(q.name)}">×</button></div>`).join('') || '<p class="hint">No standards yet. Add one, or pick a standard set above.</p>'; }
  /* a trace counts in mL when its x column says so ("ml", "(mL)", "Volume"), else in minutes as before; overlay traces in the calibration's units are offered too (#2069) */
  const src = runs.filter(r => xUnit(r) === c.unit).map(r => [r.id, r.name]).concat(traces.filter(t => !t.ex && secTraceUnit(t) === c.unit).map(t => ['t' + t.id, t.name]));
  /* standards runs first, then traces, then other runs; the run being sized comes last, so it is never the default */
  const rank = id => { const r = runs.find(x => x.id === id); return !r ? 1 : r.isStd ? 0 : r.id === lastSecRunId ? 3 : 2; }; src.sort((p, q) => rank(p[0]) - rank(q[0]));
  const fromEl = $('#sec-from'), prevFrom = fromEl.value, fromHtml = src.length ? src.map(([id, nm]) => `<option value="${esc(id)}">${esc(nm)}${rank(id) === 0 ? ' (standards)' : rank(id) === 3 ? ' (this sample run)' : ''}</option>`).join('') : '<option value="">No runs in these units</option>';
  if (fromEl._h !== fromHtml) { fromEl._h = fromHtml; fromEl.innerHTML = fromHtml; if (rank(prevFrom) < 3 && src.some(x => x[0] === prevFrom)) fromEl.value = prevFrom; }
  const fit = secFit(c);
  const vc = $('#sec-viewCal'); if (vc) { vc.hidden = !(fit && fit.mw); vc.textContent = kind === 'cal' ? 'Back to SEC run' : 'View calibration plot'; }
  const fitEl = $('#sec-fit'); fitEl.classList.toggle('warnc', !!(fit && fit.badSlope));
  fitEl.textContent = !fit || (!fit.mw && !fit.badSlope) ? `Enter elution volumes for at least two standards (${fit ? fit.n : 0} so far), or read them from a standards run.${secGeomWarn(fit)}`
    : fit.badSlope ? `Invalid calibration (log MW = ${fmt(fit.a, 3)} + ${fmt(Math.abs(fit.b), 3)}·${fit.useKav ? 'Kav' : 'Ve'}): larger standards must elute first: check for swapped entries.${secGeomWarn(fit)}`
    : `Fit from ${fit.n} standards against ${fit.useKav ? 'Kav' : 'Ve'}: log MW = ${fmt(fit.a, 3)} ${fit.b < 0 ? '−' : '+'} ${fmt(Math.abs(fit.b), 3)}·${fit.useKav ? 'Kav' : 'Ve'}, R² = ${fmt(fit.r2, 4)}.${(w => w ? ` Largest miss: ${w.name} ${w.e > 0 ? '+' : '−'}${Math.round(Math.abs(w.e))}%.` : '')(secWorst(fit))}${fit.r2 < 0.97 ? ' The fit is loose, so check the volumes.' : ''}${secGeomWarn(fit)}`;
  const colP = c.col ? SEC_COLUMNS[c.col] : null, colVt = colP && typeof colP.vt === 'number' ? colP.vt : null, colV0 = colVt != null ? Math.round(colVt * 0.36 * 100) / 100 : null;
  /* compare in the calibration's own unit: the column presets are in mL, so they stand in only for a calibration in mL (#2059) */
  /* typed V0 and Vt are in the calibration's own unit, and run apexes are compared in that unit too (#2059). The column presets stand in when
     V0 or Vt is blank, as before */
  const calMl = c.unit !== 'min', typedV = c.v0 !== '' && c.v0 != null && c.vt !== '' && c.vt != null, v0 = numOr(c.v0, colV0), vt = numOr(c.vt, colVt);
  const badVe = (v0 > 0 && vt > 0 && vt > v0) && (
    (c.stds || []).some(q => q.ve !== '' && isFinite(+q.ve) && (+q.ve < v0 || +q.ve > vt)) ||
    runs.filter(r => isSec(r) && r.secCal === c.id).some(r => {
      const fl = uvFlow(r);
      return (r.integ || []).some(rw => {
        const ax = rw.apex != null ? rw.apex : (rw.a + rw.b) / 2;
        const ru = xUnit(r) === 'min' ? 'min' : 'mL', cu = calMl ? 'mL' : 'min', ve = ru === cu ? ax : ru === 'min' ? (fl > 0 ? ax * fl : NaN) : (fl > 0 ? ax / fl : NaN);
        return isFinite(ve) && (ve < v0 || ve > vt);
      });
    })
  );
  const beyondCal = !!(fit && fit.mw && !fit.useKav && (() => {
    const eps = 1e-9 * Math.max(1, Math.abs(fit.xhi)), cu = calMl ? 'mL' : 'min';
    const rList = kind === 'run' && f && f.run && isSec(f.run) ? [f.run] : kind === 'overlay' ? [] : (() => { const ns = runs.filter(r => isSec(r) && !r.isStd && r.secCal === c.id); return ns.length ? ns : runs.filter(r => isSec(r) && r.secCal === c.id); })();
    const runOut = rList.some(r => {
      const fl = uvFlow(r), ru = xUnit(r) === 'min' ? 'min' : 'mL', rows = (r.integ || []).length ? integRows(r) : [];
      return (rows.length ? rows : (r.integ || [])).some(rw => {
        const ax0 = rw.apex != null ? rw.apex : (rw.a + rw.b) / 2, ax = ru === 'mL' && c.unit !== 'µL' ? volMl(ax0, r) : ax0;
        const ve = ru === cu ? ax : ru === 'min' ? (fl > 0 ? ax * fl : NaN) : (fl > 0 ? ax / fl : NaN);
        return isFinite(ve) && (ve < fit.xlo - eps || ve > fit.xhi + eps);
      });
    });
    if (runOut) return true;
    if (kind === 'overlay' || (kind === 'cal' && opt.ovSecCal === c.id && !rList.length)) {
      const fl = numOr(c.flow, NaN);
      return traces.filter(t => !t.ex && t.visible !== false && t.peaks && t.peaks.length).some(t => {
        const pr = processTrace(t), sh = +t.xshift || 0, tu0 = secTraceUnit(t), tu = tu0 === 'min' ? 'min' : 'mL';
        return t.peaks.some(pk => {
          const xx = pk.x + sh; if (!isFinite(xx) || (pr.xs.length && (xx < pr.xs[0] || xx > pr.xs[pr.xs.length - 1]))) return false;
          const ax0 = pr.xs.length ? pr.xs[peakApex(pr.xs, pr.ys, xx)] : xx, ax = tu0 === 'µL' && c.unit !== 'µL' ? ax0 * 1e-3 : ax0;
          const ve = tu === cu ? ax : tu === 'min' ? (fl > 0 ? ax * fl : NaN) : (fl > 0 ? ax / fl : NaN);
          return isFinite(ve) && (ve < fit.xlo - eps || ve > fit.xhi + eps);
        });
      });
    }
    return false;
  })());
  const maxFlow = colP && colP.maxFlow ? colP.maxFlow : (colP && colP.vt > 100 ? 10 : 5);
  const flVal = numOr(c.flow != null && c.flow !== '' ? c.flow : (f && f.kind === 'run' && f.run ? uvFlow(f.run) : NaN), NaN);
  const badFlow = isFinite(flVal) && flVal > maxFlow;
  const flowMsg = badFlow ? "Flow rate exceeds the recommended maximum for this column. Check whether the value was entered in µL/min (uL/min) instead of mL/min." : '';
  const warnEl = $('#sec-warn');
  if (warnEl) {
    const veMsg = badVe ? (calMl || !typedV ? "Elution volume is outside the column's void-to-total range. Check that the value is in column volumes, not minutes." : 'An elution time is outside the void-to-total range (V₀ to Vt). Use the same unit for V₀, Vt and the standards (minutes, as the Units setting says).') : '';
    const rangeMsg = beyondCal ? 'Peak lies beyond calibration range (outside calibration standards with V₀/Vₜ blank; apparent mass is extrapolated).' : '';
    const msg = [veMsg, rangeMsg, flowMsg].filter(Boolean).join(' ');
    warnEl.textContent = msg; warnEl.hidden = !msg;
  }
  const flowWarnEl = $('#sec-flow-warn');
  if (flowWarnEl) {
    flowWarnEl.textContent = flowMsg; flowWarnEl.hidden = !flowMsg;
  }
  const cm = (prep.gb || cleanSeq(opt.protSeq)) ? constructModel() : null, autoM = opt.secAutoMono !== false && f && f.kind === 'run' && f.run && cm && cm.mTag > 0 ? secMonoFor(f.run) : NaN;
  $('#o-secMono').placeholder = autoM > 0 ? `${fmt(autoM, 1)} (from construct)` : numOr(opt.protKda, 0) > 0 ? `${opt.protKda} (from the gel settings)` : 'for oligomer state';
}
function onSec(el){
  const c = activeCal(); if (!c) return; const k = el.dataset.sec;
  if (k === 'cal') { const f = curFig(); if (f && f.kind === 'run') f.run.secCal = el.value; else if (f && f.kind === 'overlay') opt.ovSecCal = el.value; else if (f && f.kind === 'workflow') runs.filter(isSec).forEach(r => r.secCal = el.value); renderList(); }
  else if (k === 'col') { if (el.value !== c.col) { const p = SEC_COLUMNS[el.value]; (c.stds || []).forEach(q => { q.ve = ''; }); c.col = el.value; if (p && el.value !== 'custom') { c.name = p.name; if (c.unit === 'mL') { c.vt = p.vt; c.v0 = Math.round(p.vt*0.36*100)/100; c.v0est = true; } else { c.v0 = c.vt = ''; c.v0est = false; } } else { c.v0 = c.vt = ''; c.v0est = false; } $('#secStdList')._k = ''; toast('Column changed, so measured V₀, Vₜ and standard elution volumes were cleared. Enter calibration values again for this column.'); } }
  else if (k === 'unit') { if (c.unit !== el.value) { const had = c.v0 !== '' || c.vt !== '' || (c.stds || []).some(q => q.ve !== ''); c.unit = el.value; c.v0 = c.vt = ''; (c.stds || []).forEach(q => { q.ve = ''; }); if (had) toast(`Units changed to ${el.value}, so V₀, Vₜ and the standard volumes were cleared. Enter them again in ${el.value}.`); } }
  else if (k === 'v0' || k === 'vt') { c[k] = el.value === '' ? '' : +el.value; if (k === 'v0') c.v0est = false; }
  else if (k === 'flow') { c.flow = el.value === '' ? '' : +el.value; const f = curFig(); if (f && f.kind === 'run' && f.run) f.run.mFlow = el.value; }
  else if (k === 'set') { c.set = el.value; const st = SEC_STD_SETS[el.value]; if (st && st.stds.length) c.stds = st.stds.map(([name, kda, off]) => ({name, kda, off: !!off, ve: ((c.stds || []).find(q => q.name === name) || {}).ve ?? ''})); }
  else if (k === 'std') { const q = c.stds[+el.dataset.i]; if (!q) return; const fld = el.dataset.f; if (fld === 'use') q.off = !el.checked; else q[fld] = fld === 'name' ? el.value : el.value === '' ? '' : +el.value; }
  if (k === 'std' && el.dataset.f === 'use') el.closest('.krow').classList.toggle('off', !el.checked);
  saveOpt(); render();
}
$('#secStdList').addEventListener('click', e => { const b = e.target.closest('[data-sdel]'); if (!b) return; const c = activeCal(); if (!c) return; c.stds.splice(+b.dataset.sdel, 1); saveOpt(); renderSec(); render(); });
$('#sec-addStd').addEventListener('click', () => { const c = activeCal(); if (!c) return; (c.stds = c.stds || []).push({name: 'Standard', kda: '', ve: ''}); c.set = 'custom'; saveOpt(); renderSec(); const n = c.stds.length - 1, f = $('#ss-n' + n); if (f) { f.focus(); f.select(); } });
$('#sec-new').addEventListener('click', () => { const f = curFig(), r = curRun(), ac = f && f.kind === 'overlay' ? activeCal() : null, c = newSecCal(r ? secColumnGuess(r) : 'custom', r ? xUnit(r) : (ac && ac.unit) || 'mL'); c.name = c.name + ' ' + (secCals().filter(x => x.col === c.col).length + 1); secCals().push(c);
  if (f && f.kind === 'run') f.run.secCal = c.id; else if (f && f.kind === 'overlay') opt.ovSecCal = c.id; saveOpt(); renderList(); renderSec(); render(); });
$('#sec-delCal').addEventListener('click', () => { const c = activeCal(); if (!c) return; const L = secCals(); if (L.length <= 1 && runs.some(isSec)) { toast('Keep at least one calibration while SEC runs are loaded. Clear its standards instead.'); return; }
  /* deleting is undoable (#1822): the calibration, the runs that used it and the overlay choice come back as they were */
  const at = L.indexOf(c), using = runs.filter(r => r.secCal === c.id), ov = opt.ovSecCal === c.id;
  L.splice(at, 1); using.forEach(r => { r.secCal = ''; }); if (ov) opt.ovSecCal = ''; saveOpt(); renderList(); renderSec(); render();
  toast('Calibration deleted', {label: 'Undo', fn: () => { const L2 = secCals(); if (L2.some(x => x.id === c.id)) return; L2.splice(Math.min(at, L2.length), 0, c);
    using.forEach(r => { if (runs.includes(r) && !r.secCal) r.secCal = c.id; }); if (ov && !opt.ovSecCal) opt.ovSecCal = c.id; saveOpt(); renderList(); renderSec(); render(); toast('Calibration restored'); }}); });
$('#sec-viewCal').addEventListener('click', () => {
  const c = activeCal(), f = curFig(); if (!c) return;
  if (f && f.kind === 'cal') {
    const r = runs.find(x => x.id === lastSecRunId && isSec(x)) || runs.find(x => isSec(x) && x.secCal === c.id) || runs.find(isSec);
    if (PROJ) selectStep(r ? 'run:' + r.id : traces.some(t => !t.ex) ? 'hplc' : 'figure'); else selectFig(r ? r.id : 'overlay');
  } else { if (PROJ) selectStep('cal:' + c.id); else selectFig('cal:' + c.id); }
});
/* standards run: eligible peaks in elution order, matched biggest protein first, confirmed before applying */
$('#sec-read').addEventListener('click', () => {
  const c = activeCal(), id = $('#sec-from').value; if (!c || !id) { toast('Load the standards run first'); return; }
  const want = (c.stds || []).filter(q => !q.off && +q.kda > 0).sort((p, q) => q.kda - p.kda); if (want.length < 2) { toast('Enter at least two standards with their sizes first'); return; }
  let pk = [];
  if (id[0] === 't') { const t = traces.find(x => 't' + x.id === id); if (!t) return; if (!t.peaks.length) detectPeaks(t); const pr = processTrace(t); pk = t.peaks.map(q => { const i = peakApex(pr.xs, pr.ys, q.x); return {x: pr.xs[i], h: pr.ys[i]}; }); }
  else { const r = runs.find(x => x.id === id); if (!r) return; if (!(r.integ || []).length) autoIntegrate(r); pk = integRows(r).map(q => ({x: q.empApex ?? q.apex, h: q.area})); }
  pk = pk.filter(q => isFinite(q.x) && q.x >= numOr(c.v0, -Infinity) && q.x <= numOr(c.vt, Infinity));
  if (pk.length < 2) { toast('Could not find peaks in that run within V0 and Vt'); return; }
  const top = pk.slice().sort((p, q) => p.x - q.x).slice(0, want.length), notStd = id[0] !== 't' && !(runs.find(x => x.id === id) || {}).isStd;
  if (!confirm((notStd ? 'This run is not marked as a standards run' + (id === lastSecRunId ? ' (it is the sample run being sized)' : '') + ', so these peaks are probably not your standards.\n\n' : '') + 'Apply these proposed standard matches? Check peak identities against the run.\n\n' + top.map((q, i) => want[i].name + ' (' + want[i].kda + ' kDa): ' + Math.round(q.x*1000)/1000 + ' ' + c.unit).join('\n') + (top.length < want.length ? '\n\nNot matched, volume will be cleared:\n' + want.slice(top.length).map(q => q.name + ' (' + q.kda + ' kDa)').join('\n') : ''))) return;
  top.forEach((q, i) => { want[i].ve = Math.round(q.x*1000)/1000; }); want.slice(top.length).forEach(q => { q.ve = ''; });
  saveOpt(); renderSec(); render();
  toast(top.length < want.length ? `Found ${top.length} peaks for ${want.length} standards. The unmatched smallest standards were cleared, so check the volumes.` : `Read ${top.length} standard volumes. Check them against the run.`);
});

