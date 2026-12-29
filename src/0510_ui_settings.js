/* ---------- UI: settings, undo and sliders ---------- */
/* numbers typed into a field are held to its min and max, and to a sensible ceiling, so a stray 1e6 cannot freeze the page */
const SANE_MAX = {w: 40, h: 40, wfW: 40, wfH: 20, wfPad: 72, wfGelH: 20, fs: 72, lw: 10, stack: 1000, runPad: 500, gelGap: 400, gelScale: 200, laneAlpha: 1, poolAlpha: 1, zoomInsetSize: 1, panelW: 520, peakMax: 200, peakDec: 4, prom: 100, intProm: 100, path: 100, tagTol: 10, knownTol: 25, knownMin: 50, bandSens: 60, gelSide: 90, tagKda: 500, protKda: 2000, sbValue: 1e6, nLanes: 30, vSamp: 1e5, vBuf: 1e5, cBuf: 100, vLoad: 1e4, preDil: 1e6, vFracMl: 1e6};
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
    else if (typeof d === 'number' || (el && el.type === 'number')) { ok = typeof d === 'number' ? !blank && num(v) : (blank ? v === '' : num(v)); if (ok && !blank && !RANGE.includes(k)) ok = !(el && el.min !== '' ? +el.min >= 0 && (+v < 0 || (+el.min > 0 && +v === 0)) : typeof d === 'number' && d >= 0 && +v < 0) && !(SANE_MAX[k] != null && +v > SANE_MAX[k]); }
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
document.addEventListener('keydown', e => { if (MODE === 'instrument' || MODE === 'trainer' || MODE === 'tutorial') return; if (e.key !== '?' || e.ctrlKey || e.metaKey || e.altKey || isFormFocus(document.activeElement) || document.querySelector('dialog[open]')) return; e.preventDefault(); $('#keysModal').showModal(); });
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

