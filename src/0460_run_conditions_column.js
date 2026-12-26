/* ---------- run conditions: column, buffers, flow, temperature, gradient, load, fractions ---------- */
const COND_KEYS = ['mCol', 'mCV', 'mBufA', 'mBufB', 'mPh', 'mFlow', 'mTemp', 'mGrad', 'mWash', 'mLoad', 'mFrac', 'mInst', 'mOther'];
/* standard ÄKTA and HPLC UV flow cells (mm; default 2 mm = 0.2 cm for ÄKTA U9-M / U9-L) */
const UV_CELLS = [
  {mm: 2, label: 'ÄKTA U9-M / U9-L — 2 mm (0.2 cm)'},
  {mm: 5, label: 'ÄKTA U9-L / UV-900 — 5 mm (0.5 cm)'},
  {mm: 10, label: 'ÄKTA / HPLC — 10 mm (1.0 cm)'},
  {mm: 0.5, label: 'ÄKTA U9-M — 0.5 mm (0.05 cm)'}
];
const uvCellKey = r => { if (!hasTxt(r && r.path)) return ''; const p = numOr(r.path, 0); if (!(p > 0)) return ''; const hit = UV_CELLS.find(c => Math.abs(c.mm - p) < 1e-6); return hit ? String(hit.mm) : 'custom'; };
/* what was done to a pool before the next column: concentrated, diluted, exchanged, filtered or held */
const BTW_T = {conc: 'Concentrated', dil: 'Diluted', exch: 'Buffer exchanged', filt: 'Filtered', hold: 'Held overnight'};
const btwOf = r => { if (!r || !prep.btw || !prep.btw[r.id]) return null; const p = r.fracs ? poolRows(r) : null, u = xUnit(r) === 'min' ? 'mL' : xUnit(r); return Object.assign({how: 'conc', unit: u, _poolVol: p && (xUnit(r) === 'mL' || xUnit(r) === 'µL') && p.vol > 0 ? +fmt(p.vol, 1) : 0}, prep.btw[r.id]); };
const btwShort = (b, r) => { const run = (r && (r.xu || r.xUnit)) ? r : (b && (b.xu || b.xUnit)) ? b : null, rec = (b && (b.how || b.vOut != null)) ? b : (run && (btwOf(run) || (prep.btw && prep.btw[run.id]))) || b || {}, u = (rec && rec.unit) || (run && xUnit(run) !== 'min' ? xUnit(run) : '') || (typeof r === 'string' ? r : '') || (b && typeof b === 'object' && xUnit(b) !== 'min' ? xUnit(b) : '') || 'mL', vo = numOr(rec.vOut, 0); return rec.how === 'dil' ? (vo > 0 ? `Diluted to ${fmtAuto(vo)} ${u}` : 'Diluted') : rec.how === 'exch' ? 'Buffer exchanged' : rec.how === 'filt' ? 'Filtered' : rec.how === 'hold' ? 'Held overnight' : vo > 0 ? `Conc. to ${fmtAuto(vo)} ${u}` : 'Concentrated'; };
const arrowNote = r => String(r.note || '').trim();
/* the share of a measured output loaded on the next step, for a well-mixed sample: loaded / output. Neither volume (older projects) means all of it, only the kept volume means the rest;
   loaded plus kept above the output is not a split, and counts as all until fixed */
function btwSplit(b){ const vo = numOr(b && b.vOut, null) ?? (b && b.how && b.how !== 'conc' && b._poolVol > 0 ? b._poolVol : null), vk = numOr(b && b.vKeep, null); let vl = numOr(b && b.vLoad, null);
  if (vl == null && vk == null) return {f: 1, set: false}; const bad = !(vo > 0) ? 'novol' : vl != null && vl < 0 || vk != null && vk < 0 ? 'neg' : vl === 0 ? 'zero' : (vl || 0) + (vk || 0) > vo*(1 + 1e-9) ? 'over' : '';
  if (bad) return {f: 1, set: false, bad, vo, vl, vk}; if (vl == null) vl = vo - vk; return {f: vl/vo, set: true, vo, vl, vk}; }
function btwMg(r){ const b = btwOf(r); if (!b) return null; const ms = poolMeas(r), c = ms.src === 'btw' ? ms.c : null, vo = numOr(b.vOut, null), vMl = vo != null ? volMl(vo, r) : (ms.poolFallback ? ms.vMl : null); if (c == null || vMl == null) return null; const p = poolRows(r), mg = c*vMl; return {mg, pct: p && p.mgArea > 0 ? 100*mg/p.mgArea : null}; }
function btwSentence(b, r){
  const run = (r && (r.xu || r.xUnit)) ? r : (b && (b.xu || b.xUnit)) ? b : null, rec = (b && (b.how || b.vOut != null || b.vIn != null)) ? b : (run && (btwOf(run) || (prep.btw && prep.btw[run.id]))) || b || {}, u = (rec && rec.unit) || (run && xUnit(run) !== 'min' ? xUnit(run) : '') || (typeof r === 'string' ? r : '') || (b && typeof b === 'object' && xUnit(b) !== 'min' ? xUnit(b) : '') || 'mL';
  const dv = String(rec.device || '').trim(), mw = String(rec.mwco || '').trim(), nt = String(rec.note || '').trim().replace(/\.$/, ''), vi = numOr(rec.vIn, 0) || numOr(rec._poolVol, 0), vo = numOr(rec.vOut, 0);
  const how = {conc: 'concentrated', dil: 'diluted', exch: 'buffer exchanged', filt: 'filtered', hold: 'held overnight'}[rec.how] || 'concentrated';
  const kit = [dv, mw ? unitIf(mw, 'kDa') + ' MWCO' : ''].filter(Boolean).join(', ');
  return `The pool was then ${how}${kit ? ` (${kit})` : ''}${vi > 0 && vo > 0 ? ` from ${fmtAuto(vi)} ${u} to ${fmtAuto(vo)} ${u}` : vo > 0 ? ` to ${fmtAuto(vo)} ${u}` : ''}${nt ? `${/^(into|in|to|against|with|at)\b/i.test(nt) ? ' ' : ', '}${nt}` : ''}.`;
}
function manSentence(o, Lt, wf){ const m = (o && o.man) || o || {}, t = x => String(x == null ? '' : x).trim().replace(/\.$/, ''), rs = t(m.resin), bf = t(m.buffer), wa = t(m.wash), el = t(m.elution), nt = t(m.note), vo = numOr(m.vol, 0);
  const i = wf ? wf.indexOf(o) : -1, first = !wf || !wf.slice(0, i).some(x => !x.prep || x.prep === 'manual'), src = first && LYS_KEYS.some(q => hasTxt(prep[q])) ? 'the clarified lysate' : first ? 'the sample' : 'the pool';
  const head = `${o.name || ''}${Lt ? ` (panel ${Lt})` : ''}${o.name ? ': ' : ''}`, gap = w => `[${w} not entered]`, u = (m && m.unit) || (o && xUnit(o) !== 'min' ? xUnit(o) : '') || 'mL';
  let b = m.kind === 'batch' ? `${src} was bound in batch to ${rs || gap('resin')}${bf ? ` in ${bf}` : ''}${wa ? `, washed with ${wa}` : ''}${el ? ` and eluted with ${el}` : ''}`
    : m.kind === 'precip' ? `the protein was precipitated${rs ? ` with ${rs}` : ''}${el ? ` (${el})` : ''}${bf ? ` and resuspended in ${bf}` : ''}`
    /* the "Dialysis or buffer exchange" kind covers two different operations. A desalting column is a single
       gel-filtration pass, not diffusion across a membrane, so it must not be written up as dialysis (#2572) */
    : m.kind === 'dialysis' ? (DESALT_DEV.test(rs)
      ? `the sample was buffer exchanged on ${rs}${DEV_FORMAT.test(rs) ? '' : ' column'}${bf ? ` into ${bf}` : ` ${gap('buffer')}`}${el ? `, ${el}` : ''}`
      : `the sample was dialyzed${rs ? ` (${rs})` : ''}${bf ? ` against ${bf}` : ` ${gap('buffer')}`}${el ? `, ${el}` : ''}`)
    : m.kind === 'conc' ? `the sample was concentrated${rs ? ` (${rs})` : ''}${vo > 0 ? ` to ${fmtAuto(vo)} ${u}` : ''}${bf ? ` in ${bf}` : ''}${el ? `, ${el}` : ''}`
    : m.kind === 'other' ? (el || bf || rs ? [rs, bf, el].filter(Boolean).join(', ') : nt || gap('details'))
    : `${src} was loaded onto ${rs || gap('column or resin')}${bf ? ` equilibrated in ${bf}` : ''}${wa ? `, washed with ${wa}` : ''}${el ? ` and eluted with ${el}` : ''}`;
  const tail = nt && !(m.kind === 'other' && !(el || bf || rs)) ? ` ${nt.replace(/^./, c => c.toUpperCase())}.` : '';
  return `${head}${b}.${tail}`; }
window.btwSentence = btwSentence; window.btwShort = btwShort; window.manSentence = manSentence;
/* the column, from the run's file name and method (HisTrap FF 1 mL, Resource Q 6 mL ...), or the SEC calibration's column */
function guessColumn(r){
  const t = ' ' + [r.mCol, r.col, r.file, r.method, r.name].filter(Boolean).join(' ').replace(/[_]+/g, ' ') + ' ';
  if (isSec(r) && r.colLog) return String(r.colLog).replace(/_+/g, ' ');
  if (isSec(r)) { const c = secCalFor(r); if (c && c.col && c.col !== 'custom' && SEC_COLUMNS[c.col]) return SEC_COLUMNS[c.col].name; const g = secColumnGuess(r); return g !== 'custom' ? SEC_COLUMNS[g].name : ''; }
  const vol = (t.match(/(\d+(?:\.\d+)?)\s*-?\s*ml\b/i) || [])[1], grade = (t.match(/\b(FF|HP|excel|crude)\b/i) || [])[1];
  const V = vol ? ` ${vol} mL` : '', Gr = grade ? ' ' + (grade.length <= 2 ? grade.toUpperCase() : grade.toLowerCase()) : '';
  if (/his[\s.-]*trap/i.test(t)) return `HisTrap${Gr}${V}`;
  if (/mono[\s.-]*q/i.test(t)) return 'Mono Q 5/50 GL'; if (/mono[\s.-]*s\b/i.test(t)) return 'Mono S 5/50 GL';
  if (r.colLog) return String(r.colLog).replace(/_+/g, ' ');
  if (/resource[\s.-]*q/i.test(t)) return 'Resource Q 6 mL'; if (/resource[\s.-]*s\b/i.test(t)) return 'Resource S 6 mL';
  if (/hi[\s.-]*trap[\s.-]*q/i.test(t)) return `HiTrap Q${Gr}${V}`; if (/hi[\s.-]*trap[\s.-]*sp/i.test(t)) return `HiTrap SP${Gr}${V}`;
  if (/heparin/i.test(t)) return `HiTrap Heparin${Gr}${V}`; if (/desalt/i.test(t)) return `HiTrap Desalting${V}`;
  if (/ni[\s.-]*nta/i.test(t)) return `Ni-NTA${V}`; if (/talon|cobalt/i.test(t)) return `TALON${V}`;
  if (/\bq\b|anion/i.test(t) && guessStep(r) === 'Anion exchange') return `Q${V}`; if (/\bsp?\b|cation/i.test(t) && guessStep(r) === 'Cation exchange') return `S${V}`;
  return ''; }
/* the gradient from the %B trace: a linear ramp (start, end, length) or steps */
function guessGradient(r){
  const g0 = r.grad; if (!g0 || !g0.xs || g0.xs.length < 5) return ''; if (g0.xs.length > 4000) { const k = Math.ceil(g0.xs.length/4000); return guessGradient(Object.assign({}, r, {grad: {xs: g0.xs.filter((_, i) => i % k === 0), ys: g0.ys.filter((_, i) => i % k === 0)}})); }
  /* only the part of the run on the figure, so wash and re-equilibration cycles outside it are left out */
  const au = runAuto(r), wlo = numOr(r.xmin, au.lo), whi = numOr(r.xmax, au.hi), keep = g0.xs.map((x, i) => i).filter(i => g0.xs[i] >= wlo && g0.xs[i] <= whi);
  const g = keep.length >= 5 ? {xs: keep.map(i => g0.xs[i]), ys: keep.map(i => g0.ys[i])} : g0;
  const xs = g.xs, ys = g.ys, lo = arrMin(ys), hi = arrMax(ys); if (hi - lo < 2) return isSec(r) ? 'Isocratic' : `${fmt(Math.max(0, ys[0]), 0)}% B throughout`;
  /* plateaus: %B held for a while; between two plateaus the change is either a step (sudden) or a linear ramp */
  const span = xs[xs.length - 1] - xs[0], minLen = Math.max(0.3, span*0.02), pl = []; let a = 0;
  for (let i = 1; i <= ys.length; i++) { if (i < ys.length && Math.abs(ys[i] - ys[a]) < 0.8) continue; if (xs[i - 1] - xs[a] >= minLen) pl.push({a: xs[a], b: xs[i - 1], v: ys.slice(a, i).reduce((t, v) => t + v, 0)/(i - a)}); a = i; }
  const u = xUnit(r), cv = numOr(r.mCV, 0) || (guessCV(r) || 0), parts = [], ax = axisConc(r); const pct = v => `${fmt(Math.max(0, v), 0)}%`, cn = v => (x => x === 0 ? '0' : fmtAuto(x))(ax.a + Math.max(0, Math.round(v))/100*(ax.c - ax.a)), axn = ax ? (ax.name === 'NaCl' || ax.name === 'KCl' ? ax.name : ax.name.toLowerCase()) : '', conc = v => ax ? ` (${cn(v)} ${ax.u} ${axn})` : '';
  /* the return to low %B after the highest step is re-equilibration, not elution */
  const top = pl.reduce((m, q, i) => q.v > pl[m].v + 0.5 ? i : m, 0); pl.length = Math.min(pl.length, top + 1);
  for (let k = 1; k < pl.length; k++) { const p0 = pl[k - 1], p1 = pl[k]; if (Math.abs(p1.v - p0.v) < 1.5) continue; const len = p1.a - p0.b;
    if (len > Math.max(1, span*0.05)) parts.push(`linear ${pct(p0.v)} to ${pct(p1.v)} B over ${fmtAuto(len)} ${u}${cv > 0 && u === 'mL' ? `, ${fmtAuto(len/cv)} CV` : ''}${ax ? ` (${cn(p0.v)} to ${cn(p1.v)} ${ax.u} ${axn})` : ''}`);
    else parts.push(`step to ${pct(p1.v)} B${conc(p1.v)}`); }
  if (!parts.length) return '';
  /* a hold at the top after a linear gradient is part of the elution */
  { const tp = pl[pl.length - 1], len = tp ? tp.b - tp.a : 0; if (pl.length > 1 && /^linear/.test(parts[parts.length - 1]) && len >= Math.max(1, span*0.04)) parts.push(`held at ${pct(tp.v)} B for ${fmtAuto(len)} ${u}${cv > 0 && u === 'mL' ? `, ${fmtAuto(len/cv)} CV` : ''}`); }
  /* consecutive steps read as one list */
  const out = []; parts.forEach(t => { const q = out[out.length - 1]; if (q && /^steps? to/.test(q) && /^step to/.test(t)) out[out.length - 1] = q.replace(/^step to/, 'steps to') + ' then ' + t.replace(/^step to /, ''); else out.push(t); });
  return out.join(', then ').replace(/^./, c => c.toUpperCase()); }
const guessCV = r => { if (r.cvLog > 0) return r.cvLog; const m = (guessColumn(r).match(/(\d+(?:\.\d+)?)\s*mL/) || [])[1]; if (m) return +m; if (isSec(r)) { const c = secCalFor(r), f = uvFlow(r); return c && +c.vt > 0 ? (c.unit === 'min' ? (f > 0 ? +(c.vt*f).toPrecision(3) : null) : +c.vt) : null; } return null; };
/* SEC positions in Results and Methods: minutes become mL with the run's flow; with no flow they are called elution times, not volumes (#2058) */
function secVeTxt(ve, u, r){ const fl = uvFlow(r); return u === 'min' ? (fl > 0 ? `Ve = ${fmt(ve*fl, 2)} mL` : `an elution time of ${fmt(ve, 2)} min`) : `Ve = ${fmt(ve, 2)} ${u}`; }
function secVTxt(lab, v, u, r){ const fl = uvFlow(r), f2 = z => String(+(+z).toFixed(2)); return u === 'min' ? (fl > 0 ? `${lab} = ${f2(v*fl)} mL` : `${lab} at ${f2(v)} min (elution time)`) : `${lab} = ${f2(v)} ${u}`; }
function guessFrac(r){ const fc = xUnit(r) === 'min' && uvFlow(r) > 0, fk = fc ? uvFlow(r) : 1, fu = fc ? 'mL' : xUnit(r), segs = fracSegments(r, uvOf(r).xs[uvOf(r).xs.length - 1]).filter(sg => !sg.waste).map(sg => (sg.b - sg.a)*fk).filter(w => w > 0).sort((p, q) => p - q);
  if (segs.length < 3) return '';
  const med = segs[segs.length >> 1], min = segs[0], max = segs[segs.length - 1];
  if (max - min <= 0.1 * med) return `${fmtAuto(med)} ${fu}`;
  /* a fraction cut short where the method changed size is smaller than every size that repeats: leave it out of the range, so one 0.12 mL
     stub does not make "0.12 to 0.75 mL" (#2053) */
  const cnt = new Map(); segs.forEach(w => { const k = +w.toPrecision(2); cnt.set(k, (cnt.get(k) || 0) + 1); });
  const rep = [...cnt].filter(([, n]) => n >= 2).map(([k]) => k), r0 = rep.length ? Math.min(...rep) : null, kept = r0 != null ? segs.filter(w => +w.toPrecision(2) >= r0) : segs;
  const lo = kept[0], hi = kept[kept.length - 1];
  if (hi - lo <= 0.1 * med) return `${fmtAuto(lo)} ${fu}`;
  return `${fmtAuto(lo)} to ${fmtAuto(hi)} ${fu}`; }
/* each field: what the user typed, else what the file says */
function runCond(r){
  const v = k => String(r[k] == null ? (k === 'mPh' && r.mPH != null ? r.mPH : (k === 'mBufA' && r.bufA != null ? r.bufA : (k === 'mBufB' && r.bufB != null ? r.bufB : (k === 'mCol' && r.col != null ? r.col : '')))) : r[k]).trim(), au = {mCol: guessColumn(r), mCV: (c => c ? String(+(+c).toPrecision(3)) : '')(guessCV(r)), mFlow: r.flowAuto ? fmt(r.flowAuto, r.flowAuto < 1 ? 2 : 1) : '', mTemp: '', mGrad: guessGradient(r), mFrac: guessFrac(r), mPh: ''};
  const o = {}; COND_KEYS.forEach(k => { o[k] = v(k) || au[k] || ''; o[k + 'Auto'] = !v(k) && !!au[k]; }); o.auto = au; return o; }
/* IMAC needs these four values for a reproducible condition. Keep the warning beside the field that resolves it, rather than adding another summary surface. */
function imacCondWarnings(r){ const c = runCond(r), w = {}; if (guessStep(r) !== 'IMAC') return w;
  if (!c.mCol) w.mCol = 'Enter the column.'; if (!c.mBufA) w.mBufA = 'Enter buffer A.'; if (!c.mFlow) w.mFlow = 'Enter the flow rate.';
  if (!c.mBufB && !c.mGrad) w.mGrad = 'Enter buffer B or a gradient/elution.'; return w; }
function syncImacCondWarnings(r, card){ if (!card) return; const w = imacCondWarnings(r); card.querySelectorAll('[data-condwarn]').forEach(note => { const msg = w[note.dataset.condwarn] || '', lab = note.closest('label'), input = lab && lab.querySelector('input');
    note.hidden = !msg; note.textContent = msg; if (lab) lab.classList.toggle('condmissing', !!msg); if (input) { if (msg) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid'); } }); }
/* measurable conditions typed by hand, checked against what the file logged. Only a plain number, or a single linear %B range, is compared;
   words, ranges and other units are left alone, and the tolerances allow for sensor drift and rounding, so a check means a real disagreement */
const numTyped = (s, u) => { const m = new RegExp(`^\\s*(\\d+(?:\\.\\d+)?)\\s*(?:${u})?\\s*$`, 'i').exec(String(s == null ? '' : s)); return m ? +m[1] : null; };
function gradRange(s, auto){ s = String(s || ''); let ms;
  if (auto) { const lin = s.split(/,\s*then\s+/i).filter(t => /^linear/i.test(t)); if (lin.length !== 1) return null; s = lin[0]; }
  if ((ms = [...s.matchAll(/(\d+(?:\.\d+)?)\s*%?\s*(?:B\s*)?(?:to|–|-)\s*(\d+(?:\.\d+)?)\s*%\s*B\b/gi)]).length !== 1) return null;
  const o = {a: +ms[0][1], b: +ms[0][2]}, L = /\bover\s+(\d+(?:\.\d+)?)\s*(mL|CV)\b(?:\s*[,(]\s*(\d+(?:\.\d+)?)\s*(mL|CV)\b)?/i.exec(s);
  if (L) { o[L[2].toLowerCase()] = +L[1]; if (L[4] && !(L[4].toLowerCase() in o)) o[L[4].toLowerCase()] = +L[3]; } return o; }
const COND_SCHEMA = {
  mFlow: {name: 'flow rate', file: r => +r.flowAuto > 0 ? +r.flowAuto : null, typed: s => numTyped(s, 'mL\\s*/\\s*min'), same: (t, f) => Math.abs(t - f) <= Math.max(0.02, f*0.1), say: f => `${fmt(f, f < 1 ? 2 : 1)} mL/min`},
  mTemp: {name: 'temperature', file: r => +r.tempAuto > 0 ? +r.tempAuto : null, typed: s => numTyped(s, '°\\s*C|C'), same: (t, f) => Math.abs(t - f) <= 5, say: f => `${fmt(f, 1)} °C`},
  mGrad: {name: 'gradient', file: r => isSec(r) ? null : gradRange(guessGradient(r), true), typed: s => gradRange(s), say: f => `${fmt(f.a, 0)}% to ${fmt(f.b, 0)}% B${f.ml ? ` over ${fmtAuto(f.ml)} mL` : ''}`,
    same: (t, f) => Math.abs(t.a - f.a) <= 2 && Math.abs(t.b - f.b) <= 2 && ['ml', 'cv'].every(u => !(t[u] > 0 && f[u] > 0) || Math.abs(t[u] - f[u]) <= f[u]*0.1)}};
function condCheck(r, k){ const s = COND_SCHEMA[k], tv = String(r[k] == null ? '' : r[k]).trim(); if (!tv) return '';
  const t = s.typed(tv); if (t == null) return ''; const f = s.file(r); return f == null || s.same(t, f) ? '' : ` [${s.name} in the file: ${s.say(f)}, check]`; }
const steps0 = r => runs.filter(x => x.inWf)[0] === r;
const unitIf = (t, u) => /^\-?\d+(\.\d+)?$/.test(String(t).trim()) ? `${t} ${u}` : t;
/* the lines printed under a chromatogram: short is column, flow and temperature, full adds buffers, gradient and load */
function runCondLines(r, mode){
  if (!mode || mode === 'none') return [];
  const c = runCond(r), out = [];
  const head = [c.mCol, c.mFlow ? unitIf(c.mFlow, 'mL/min') : '', c.mTemp ? unitIf(c.mTemp, '°C') : ''].filter(Boolean).join(', ');
  if (head) out.push(head);
  if (mode === 'full') {
    const phTxt = c.mPh ? (/^pH\b/i.test(c.mPh) ? c.mPh : `pH ${c.mPh}`) : '';
    const bufWithPh = b => { b = String(b || '').trim().replace(/\.$/, ''); if (!phTxt) return b; return new RegExp('\\b' + phTxt.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&') + '\\b', 'i').test(b) ? b : `${b}, ${phTxt}`; };
    if (c.mBufA) out.push(isSec(r) ? `Buffer: ${bufWithPh(c.mBufA)}` : `Buffer A: ${bufWithPh(c.mBufA)}`);
    else if (phTxt) out.push(`Buffer: ${phTxt}`);
    if (c.mBufB && !isSec(r)) out.push(`Buffer B: ${c.mBufB}`);
    const g = [c.mGrad, c.mLoad ? `load ${c.mLoad}` : ''].filter(Boolean).join(', '); if (g) out.push(g.replace(/^./, x => x.toUpperCase())); }
  const bi = blankInfo(r); if (bi && bi.active) out.push(`Blank subtracted: ${bi.blank.name}${bi.partial ? ` (${fmt(bi.ovLo, 2)}–${fmt(bi.ovHi, 2)} ${bi.unit})` : ''}`);
  return out.map(nbsp);
}
/* a methods paragraph for the whole workflow, from everything entered */
function methodsText(){
  const P = [], wf = wfList(), v = x => String(x == null ? '' : x).trim(), cm = cleanSeq(opt.protSeq) || prep.gb ? constructModel() : null;
  /* lower-case a phrase's first letter, unless it starts an acronym or a name with capitals inside (SUMO, BugBuster) */
  const lc = t => !t ? t : /^[A-Z][A-Z0-9]|^[A-Z][a-z]+[A-Z]/.test(t) ? t : t.replace(/^./, c => c.toLowerCase());
  const art = t => /^[aeiouäÄ]/i.test(t) || /^[FHLMNRSX][A-Z0-9]/.test(t) ? 'an' : 'a', deg = t => unitIf(t, '°C'), hrs = t => unitIf(t, 'h');
  const steps = runs.filter(r => r.inWf), pre = prepSteps(), letterOf = r => opt.wfLetters ? String.fromCharCode(65 + pre.concat(wfFigList()).indexOf(r)) : '';
  if (cm && prep.on && !skipped('construct') && (prep.gb || hasTxt(prep.name) || EXPR_KEYS.some(k => hasTxt(prep[k])))) P.push(`${cm.tn} (${fmt(cm.mTag, 1)} kDa)${cm.name ? ` was encoded in ${cm.name}${cm.backbone ? `, a ${cm.backbone} derivative` : ''}${cm.res.length ? ` carrying ${cm.res.join(' and ')} resistance` : ''}` : ''}.${cm.cut ? ` A ${cm.cut.name} site separates the tag from ${cm.pn} (${fmt(cm.mProt, 1)} kDa, ${cm.protSeq.length} residues after cleavage).` : ''}`);
  { const clm = clMethodsText(); if (clm) P.push(clm); }
  if (PROJ && prep.on && !skipped('transform') && !['trPlasmid', 'trMethod', 'trSel', 'trCol', 'trStock'].some(k => hasTxt(prep[k]))) P.push('Transformation: [not entered].');
  if (PROJ && prep.on && !skipped('expr') && !EXPR_KEYS.some(k => hasTxt(prep[k]))) P.push('Expression: [not entered].');
  let trSaid = false;
  if (prep.on && !skipped('transform') && ['trPlasmid', 'trMethod', 'trSel'].some(k => hasTxt(prep[k]))) { const pl = v(prep.trPlasmid) || (cm && cm.name) || 'The plasmid', st = v(prep.strain), me = v(prep.trMethod), se = v(prep.trSel);
    const ec = st ? `E. coli ${st.replace(/^e\.? ?coli\s*/i, '')}` : 'E. coli', gs = v(prep.trStock);
    P.push(/glycerol/i.test(me) ? `Cells of ${ec} carrying ${pl === 'The plasmid' ? 'the plasmid' : pl} were taken from a glycerol stock${gs ? ` (${gs})` : ''}${se ? ` and grown on ${se}` : ''}.` : `${pl} was transformed into ${ec}${me ? ` by ${lc(me)}` : ''}${se ? `, selecting on ${se}` : ''}.`); trSaid = true; }
  /* the clone handed to expression is named only when the user selected one */
  { const sc = prep.on ? selClone() : null; if (sc) P.push(`${v(sc.name) ? `Clone ${v(sc.name)}` : 'The selected clone'}${sc.status === 'verified' ? ', verified,' : ''} was used for expression${v(sc.stock) ? ` (glycerol stock ${v(sc.stock)})` : ''}.`); }
  if (prep.on && !skipped('expr') && EXPR_KEYS.some(k => hasTxt(prep[k]))) { const st = v(prep.strain), md = v(prep.medium), L = numOr(prep.cultureL, 0), od = v(prep.od), amt = v(prep.inducer), kind = prep.indKind || 'IPTG', T = v(prep.temp), h = v(prep.time), g = numOr(prep.pellet, 0);
    const ind = kind === 'auto' || (/auto|5052/i.test(md) && !amt) ? 'by autoinduction' : amt ? `with ${/^\d+(\.\d+)?$/.test(amt) ? (kind === 'IPTG' ? `${amt} mM IPTG` : `${amt}% L-${kind}`) : amt}${od ? ` at an OD600 of ${od}` : ''}` : od ? `at an OD600 of ${od}` : '';
    if (hasTxt(prep.exStarter)) P.push(`A starter culture (${v(prep.exStarter).replace(/\.$/, '')}) was used to inoculate the expression culture.`);
    P.push(`${trSaid ? 'Cells were' : st ? `E. coli ${st.replace(/^e\.? ?coli\s*/i, '')} cells were` : 'Cells were'} grown${L > 0 ? ` in ${fmtAuto(L)} L` : ''}${md ? ` of ${md}` : ''}${ind ? `, induced ${ind}` : ''}${T || h ? `, and expressed${T ? ` at ${deg(T)}` : ''}${h ? ` for ${hrs(h)}` : ''}` : ''}${g > 0 ? `, giving ${fmtAuto(g)} g of wet cells` : ''}.`);
    { const gr = growthValidReadings(); if (gr.length) P.push(`Culture growth was monitored by OD600 (${gr.length} reading${gr.length === 1 ? '' : 's'}).`); }
    { const hv = v(prep.exHarvest), ks = v(prep.exStore); if (hv || ks) P.push(`Cells were ${hv ? `harvested by centrifugation (${hv.replace(/\.$/, '')})` : ''}${hv && ks ? ' and ' : ''}${ks ? lc(ks).replace(/\.$/, '') : ''}.`); } }
  if (prep.on && !skipped('lysis') && LYS_KEYS.some(k => hasTxt(prep[k]))) { const m = v(prep.lysMethod), b = v(prep.lysBuffer), c = v(prep.clarify), vol = numOr(prep.lysVol, 0);
    const ad = v(prep.lysAdd), se2 = v(prep.lysSet);
    P.push(`Cells were lysed${m ? ` by ${lc(m)}` : ''}${se2 ? ` (${se2.replace(/\.$/, '')})` : ''}${b ? ` in ${b}` : ''}${ad ? `${b ? ' with' : ' with'} ${ad.replace(/\.$/, '')}` : ''}${c ? ` and clarified by centrifugation (${c})` : ''}${vol > 0 ? `, giving ${fmtAuto(vol)} mL of clarified lysate` : ''}.`); }
  /* an instrument or temperature shared by every column is said once, before the steps */
  const conds = steps.map(runCond), one = k => { const vs = [...new Set(conds.map(c => c[k]).filter(Boolean))]; return vs.length === 1 && conds.every(c => c[k]) ? vs[0] : ''; }, instAll = one('mInst'), tempAll = one('mTemp');
  if (steps.length > 1 && (instAll || tempAll)) P.push(`All chromatography was run${instAll ? ` on ${art(instAll)} ${instAll}` : ''}${tempAll ? ` at ${deg(tempAll)}` : ''}.`);
  const need = t => `[${t} not entered]`;
  /* a step that comes from an earlier step other than the one before says so; the full branch wording is for later */
  const brTxt = r => { const f = wfFromOf(r), q = f && wfFigListRaw().find(x => x.id === f); return q ? ` (from ${stepTitle(q)})` : ''; };
  wf.forEach((r, i) => { const ttl = stepTitle(r), Lt = letterOf(r);
    if (r.prep === 'manual') { P.push(manSentence(r, Lt, wf) + brTxt(r)); return; }
    if (r.prep === 'cleave') { const pr = protMethods(cleaveProtease()), bf = v(prep.dialBuffer), T = v(prep.clvTemp), h = v(prep.clvTime), mw = v(prep.mwco);
      P.push(`Tag removal${Lt ? ` (panel ${Lt})` : ''}: the pool was ${bf ? `dialyzed${mw ? ` (${unitIf(mw, 'kDa')} MWCO)` : ''} against ${bf}` : 'dialyzed'}${pr ? ` with ${pr}` : ''}${T ? ` at ${deg(T)}` : ''}${h ? (/^(overnight|o\/n)$/i.test(h) ? ' overnight' : ` for ${hrs(h)}`) : ''}.`); return; }
    const k = steps.indexOf(r) + 1, c = runCond(r), sec = isSec(r), first = !wf.slice(0, wf.indexOf(r)).some(x => !x.prep || x.prep === 'manual'), cap = poolCaption(r), ft = /flow/i.test(cap);
    const src = c.mLoad ? c.mLoad : first && prep.on && LYS_KEYS.some(q => hasTxt(prep[q])) ? 'the clarified lysate' : first ? 'the sample' : 'the pool';
    /* a column name read from the file name is marked for checking; one typed by hand or logged by UNICORN is not */
    const colChk = '';
    const col = c.mCol ? `${art(c.mCol)} ${c.mCol}${c.mCV && !/\d\s*mL/i.test(c.mCol) ? ` (${c.mCV} mL)` : ''}${/column$/i.test(c.mCol) ? '' : ' column'}${colChk}` : `the column ${need('column')}`;
    let t = `Step ${k}${Lt ? ` (${ttl}, panel ${Lt})` : ` (${ttl})`}${brTxt(r)}: ${/^\d/.test(src) ? src : lc(src)} was loaded at ${c.mFlow ? unitIf(c.mFlow, 'mL/min') : need('flow rate')}${condCheck(r, 'mFlow')} onto ${col}${c.mInst && !instAll ? ` (${c.mInst})` : ''}`;
    const phTxt = c.mPh ? (/^pH\b/i.test(c.mPh) ? c.mPh.trim() : `pH ${c.mPh.trim()}`) : '';
    const bufWithPh = b => { b = String(b || '').trim().replace(/\.$/, ''); if (!phTxt) return b; return new RegExp('\\b' + phTxt.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&') + '\\b', 'i').test(b) ? b : `${b}, ${phTxt}`; };
    t += c.mBufA ? (sec ? ` in ${bufWithPh(c.mBufA)}` : ` equilibrated in buffer A (${bufWithPh(c.mBufA)})`) : (phTxt ? (sec ? ` in buffer (${phTxt})` : ` equilibrated in buffer (${phTxt})`) : ` ${need('buffer')}`);
    if (hasTxt(r.mWash) && !sec) t += `, washed with ${lc(v(r.mWash))}`;
    let grad = c.mGrad ? (c.mGradAuto ? lc(c.mGrad).replace(/^linear /, 'a linear gradient from ').replace(/^step to /, 'a step to ') : lc(c.mGrad)) + condCheck(r, 'mGrad') : '';
    if (!sec) t += ft ? `. The protein was collected in the flow-through${grad ? `, and bound material was eluted with ${grad}` : c.mBufB ? ', and bound material was eluted with buffer B' : ''}` : grad ? ` and eluted with ${grad}` : c.mBufB ? ' and eluted with buffer B' : ` and eluted ${need('elution')}`;
    const T = c.mTemp && !tempAll ? deg(c.mTemp) : '';
    t += (T ? ` at ${T}` : '') + condCheck(r, 'mTemp');
    if (c.mFrac) { const f = unitIf(c.mFrac, 'mL'); t += `, collecting ${/ to /.test(f) ? `fractions of ${f}` : `${f} fractions`}`; } t += '.';
    if (c.mBufB && !sec) { const bm = bufMismatch(r, c); t += ` Buffer B was ${lc(c.mBufB)}${bm ? ` [differs from buffer A in ${bm}, check]` : ''}.`; }
    if (hasTxt(r.mOther)) t += ` ${v(r.mOther).replace(/^./, x => x.toUpperCase()).replace(/\.?$/, '.')}`;
    { const bi = blankInfo(r); if (bi && bi.active) t += ` The UV trace of blank run ${bi.blank.name} was subtracted by ${xUnit(r) === 'min' ? 'elution time' : 'elution volume'}${bi.partial ? ` over ${fmt(bi.ovLo, 2)} to ${fmt(bi.ovHi, 2)} ${bi.unit}` : ''} before integration.`; }
    if (sec && opt.secStds) { const cal = secCalFor(r), fit = secFit(cal); if (fit && fit.mw) { const u = (cal && cal.unit) || xUnit(r), fv = z => String(+(+z).toFixed(2)), kitName = cal && cal.set && cal.set !== 'custom' && SEC_STD_SETS[cal.set] ? SEC_STD_SETS[cal.set].name : 'molecular weight standards', usedStds = fit.pts.map(s => `${v(s.name) ? `${v(s.name)}, ` : ''}${+s.kda} kDa`).join('; ');
      t += ` The column was calibrated with ${kitName} (${usedStds}; ${fit.useKav ? `${secVTxt('V₀', fit.v0, u, r)}${cal && cal.v0est ? ' (estimated as 0.36 Vt)' : ''}, ${secVTxt('Vt', fit.vt, u, r)}, linear fit of log₁₀(MW) vs Kav` : `linear fit of log₁₀(MW) vs Ve`}, R² = ${fmt(fit.r2, 3)}).`; } }
    const pool = poolLabel(r), pr = poolRows(r), vol = pr && xUnit(r) !== 'min' && pr.vol > 0 ? ` (${fmt(pr.vol, 1)} ${xUnit(r)})` : '';
    const nt = String(r.note || '').trim().replace(/\.$/, ''), verb = /^[A-Za-z]+(ed|en)\b/.test(nt), tagNote = !prep.cleave && PROT_NOTE.test(nt) && !PROT_NOT.test(nt);
    if (pool) t += ` Fractions ${pool.replace(/^Pool\s*/, '')}${vol} were pooled${nt && !tagNote ? (verb ? ` and ${lc(nt)}` : ` (next: ${nt})`) : ''}.`;
    if (tagNote) t += ` The tag was then removed (${lc(nt)}).`;
    const par = wfParents(wf), children = wf.filter((x, idx) => (!x.prep || x.prep === 'manual') && par[idx] === i).concat(runs.filter(x => !x.inWf && wfFromOf(x) === r.id));
    if (children.length > 1) {
      const parts = children.map((c, ci) => {
        const isMan = c.prep === 'manual', mRes = isMan ? v(c.man && c.man.resin).replace(/\.$/, '') : '';
        const ck = steps.indexOf(c) + 1, cCond = isMan ? {} : runCond(c), col = isMan ? (mRes || lc(v(stepTitle(c))) || 'the manual step') : (cCond.mCol ? `${art(cCond.mCol)} ${cCond.mCol}${/column$/i.test(cCond.mCol) ? '' : ' column'}` : 'the column');
        const cLt = letterOf(c), sRef = isMan ? (cLt ? `panel ${cLt}` : '') : (cLt ? `step ${ck}, panel ${cLt}` : `step ${ck}`);
        const isDisc = !c.inWf && !isMan, fn = wfFromNoteOf(c), baseDesc = fn ? lc(fn) : (ci === 0 ? 'one portion' : ci === children.length - 1 ? 'the remainder' : 'another portion'), desc = isDisc ? `${baseDesc} ${/fractions\b/i.test(baseDesc) ? 'were' : 'was'} set aside` : baseDesc;
        const vb = /fractions\b/i.test(desc) ? 'were applied to' : 'was applied to';
        return {desc, vb, col, sRef, isDisc};
      }), tgt = p => `${p.col}${p.sRef ? ` (${p.sRef})` : ''}`;
      let splitTxt = ` The ${stepTitle(r)} pool was split: `;
      if (parts.length === 2) {
        if (parts[1].isDisc) splitTxt += `${parts[0].desc} ${parts[0].vb} ${tgt(parts[0])} and ${parts[1].desc.replace(' and the', ' the')}.`;
        else splitTxt += `${parts[0].desc} ${parts[0].vb} ${tgt(parts[0])} and ${parts[1].desc} to ${tgt(parts[1])}.`;
      } else {
        splitTxt += parts.map((p, idx) => {
          if (idx === 0) return `${p.desc} ${p.vb} ${tgt(p)}`;
          if (idx === parts.length - 1) return p.isDisc ? `and ${p.desc.replace(' and the', ' the')}.` : `and ${p.desc} to ${tgt(p)}.`;
          return p.isDisc ? p.desc : `${p.desc} to ${tgt(p)}`;
        }).join(', ');
      }
      t += splitTxt;
    }
    if (pr && pr.measured && pr.src !== 'btw') { const fSt = pr.src === 'nd' ? ndStats(ndFinalOf(r)) : null, fRep = fSt && fSt.n > 1 && Number.isFinite(fSt.sd) ? `, ± ${fmt(fSt.sd, 2)} SD, mean of ${fSt.n} readings` : '', epStr = pr.src === 'nd' ? epPhrase(ndEpsUsed(r)) : ''; t += pr.concentrated ? ` The pool was concentrated to ${fmtAuto(pr.measVol)} mL and measured at ${fmtAuto(pr.conc)} mg/mL by NanoDrop (${sig2(pr.mg)} mg${epStr}${fRep}).` : ` The pool measured ${fmtAuto(pr.conc)} mg/mL by NanoDrop (${sig2(pr.mg)} mg${epStr}${fRep}).`; }
    else if (pr && pr.measured && pr.src === 'btw' && !btwOf(r)) t += ' Its concentration was adjusted.';
    const bw = btwOf(r); if (bw) t += ' ' + btwSentence(bw, r);
    P.push(t); });
  if (prep.on && (hasTxt(prep.store) || hasTxt(prep.finBuffer))) { const fb = v(prep.finBuffer), stx = v(prep.store);
    P.push(fb ? `The final sample was in ${fb.replace(/\.$/, '')}.${stx ? ` Storage: ${lc(stx).replace(/\.$/, '')}.` : ''}` : `Final sample and storage: ${lc(stx).replace(/\.$/, '')}.`); }
  if (steps.length) {
    const smN = numOr(opt.smooth, 0), hasInt = steps.some(r => (r.integ && r.integ.length) || shadeSet(r).size) || opt.intBase === 'zero', parts = [];
    if (hasInt) parts.push(`Chromatogram integration used a ${opt.intBase === 'zero' ? 'zero (0 mAU)' : 'valley-to-valley'} baseline`);
    if (smN > 2) parts.push(`${parts.length ? 'displayed traces were smoothed' : 'Chromatogram traces were smoothed'} with a ${smN}-point Savitzky–Golay filter`);
    if (parts.length) P.push(parts.join('; ') + '.');
  }
  /* densitometry is cited only when a quantity read off a lane profile actually reaches the output, never because a lane
     carries a label. Assignment is not a measurement, and laneAssign auto-assigns (src/0340_gels.js), so the old
     assignment branch fired in almost every project and claimed an analysis that was never run (#2064, #2573).
     Every quantity below is conditional (it needs tags, a calibration or a fraction match), so a gel that only shows a
     band at the expected mass cites nothing, while a gel whose numbers are reported still does:
       purity   lanePurity().purity   -> Results text and the figure purity row
       cleaved  lanePurity().cleaved  -> the lane table and the band CSV (and cleaveQuant() in Results)
       expr     exprQuant()           -> "the tagged protein was about X% of total cell protein ... X% soluble"
       frac Y   laneFracYield()       -> the lane table and the band CSV
       rec pur  laneIntensityPurity() -> the recovery matrix
       load     laneLoadInfo().vEff   -> the sentence's own load clause, and per-band estUg and areaConc
     A lane purity being null does NOT mean nothing was quantified: lanePurity returns {purity: null, ..., cleaved}, and
     the expression lanes never carry a purity at all, so a purity-only gate would use the method without citing it. */
  { const eq = prep.on ? exprQuant() : null, exprSaid = !!(eq && (eq.level || eq.sol)), clvSaid = prep.cleave ? !!cleaveQuant() : false;
    const quantified = (g, ln) => { if (!ln || ln.marker) return false;
      const pu = lanePurity(g, ln); if (pu && (pu.purity != null || pu.cleaved != null)) return true;
      if (clvSaid && lanesFor(g, 'cleave').includes(ln.i)) return true;
      if (exprSaid && lanesFor(g, 'expr').includes(ln.i)) return true;
      if (laneIntensityPurity(g, ln.i) != null) return true;
      if (laneLoadInfo(g, ln.i).vEff != null) return true;
      /* belt and braces: laneFracYield reaches calcFractionYield, which returns null for this same lane unless
         laneIntensityPurity is non-null, so the line above already decided it. Kept so the set of paths reads
         complete, and so it still holds if either function's own guard changes. */
      return !!laneFracYield(g, ln.i); };
    const gs = gels.filter(g => g && g.pix && gelBands(g).some(ln => quantified(g, ln))); if (gs.length) {
    const g0 = gs[0], stNames = [...new Set(gs.map(g => g.stain && g.stain !== 'other' && STAIN_CFG[g.stain] ? STAIN_CFG[g.stain].name : '').filter(Boolean))];
    const modes = [...new Set(gs.map(effGelSigMode))], modeTxt = modes.length === 1 ? (modes[0] === 'od' ? 'Beer–Lambert optical density (−log₁₀(I/I₀))' : 'linear pixel intensity') : 'Beer–Lambert optical density or linear pixel intensity';
    const srgbTxt = gs.some(g => g.srgbLin) ? ' after IEC 61966-2-1 sRGB gamma linearization' : '';
    const ld0 = laneLoadInfo(g0, -1, null, null, '');
    const prepTxt = ld0.vEff != null ? (ld0.vSamp && ld0.vBuf ? `; samples (${fmtAuto(ld0.vSamp)} µL mixed with ${fmtAuto(ld0.vBuf)} µL${ld0.cBuf ? ` ${fmtAuto(ld0.cBuf)}X` : ''} loading buffer${ld0.cBufFinal != null ? `, ${fmt(ld0.cBufFinal, 2)}X final` : ''}${ld0.preDil && ld0.preDil !== 1 ? `, ${fmtAuto(ld0.preDil)}× pre-diluted` : ''}) were loaded at ${fmtAuto(ld0.vLoad)} µL per lane (${fmtAuto(+ld0.vEff.toFixed(3))} µL neat sample equivalent)` : `; samples were loaded at ${fmtAuto(ld0.vLoad)} µL per lane (${fmtAuto(+ld0.vEff.toFixed(3))} µL neat sample equivalent)`) : '';
    P.push(`SDS-PAGE band densitometry${stNames.length ? ` (${stNames.join(', ')})` : ''} was quantified from ${modeTxt}${srgbTxt} with rolling-ball (morphological opening) local background subtraction following Gassmann et al. (Electrophoresis 2009, 30, 1845–1855)${prepTxt}.`);
  } }
  const actMR = assays.length ? assayMethodsParts(lc, v) : null;
  if (actMR && actMR.P.length) P.push(...actMR.P);
  /* results, kept apart from the methods, with how each number was measured */
  const R = [], q = prep.on ? exprQuant() : {}, cq = prep.cleave ? cleaveQuant() : null, ys = finalYields();
  if (q.level || q.sol) R.push(`By SDS-PAGE, the tagged protein was about ${q.level ? `${fmt(q.level.pct, 0)}% of total cell protein` : ''}${q.level && q.sol ? ' and about ' : ''}${q.sol ? `${fmt(q.sol.pct, 0)}% soluble${q.sol.volNorm ? ' (fraction-volume normalized)' : ''}` : ''}.`);
  if (cq) R.push(`About ${fmt(cq.pct, 0)}% of the fusion was cleaved, by SDS-PAGE.`);
  /* where each gradient run's pooled peak eluted, read off the file's %B and conductivity curves at the UV apex in the pool (#2071) */
  runs.filter(r => r.inWf && !r.prep && !isSec(r) && r.grad && r.grad.xs && r.grad.xs.length > 4).forEach(r => { const p = poolRows(r); if (!p || p.none || !(p.b > p.a)) return;
    const uv = uvOf(r); let im = -1; for (let i = 0; i < uv.xs.length; i++) if (uv.xs[i] >= p.a && uv.xs[i] <= p.b && (im < 0 || uv.ys[i] > uv.ys[im])) im = i; if (im < 0) return; const x = uv.xs[im];
    const at = c => { if (!c || !c.xs || c.xs.length < 2) return null; const j = c.xs.findIndex(v => v >= x); if (j < 0) return null; if (j === 0) return c.ys[0]; const t = (x - c.xs[j-1])/(c.xs[j] - c.xs[j-1] || 1); return c.ys[j-1] + t*(c.ys[j] - c.ys[j-1]); };
    const b = at(r.grad); if (b == null || !isFinite(b) || arrMax(r.grad.ys) - arrMin(r.grad.ys) < 2) return;
    const ax = axisConc(r), cnd = at(r.cond), mm = ax ? ax.a + Math.max(0, b)/100*(ax.c - ax.a) : null;
    R.push(`On ${lc(stepTitle(r))}, the pooled peak (apex at ${fmtAuto(+x.toFixed(2))} ${xUnit(r)}) eluted at about ${fmt(Math.max(0, b), 0)}% B${mm != null && isFinite(mm) ? ` (${fmtAuto(+mm.toPrecision(3))} ${ax.u} ${/^(NaCl|KCl)$/.test(ax.name) ? ax.name : String(ax.name).toLowerCase()})` : ''}${cnd != null && isFinite(cnd) ? `, ${fmt(cnd, 1)} mS/cm` : ''}.`); });
  if (ys.length) {
    wf.forEach(r => { if (r.prep === 'manual') { const a = manMg(r.man); if (a !== null) R.push(`After the ${r.name} step, the sample held ${sig2(a)} mg (${fmtAuto(+r.man.conc)} mg/mL in ${fmtAuto(+r.man.vol)} mL).`); return; } const bw = btwOf(r), kp = btwMg(r); if (bw && kp) { const bSs = ndFinalOf(r).length ? ndFinalOf(r) : ndUsedOf(r), epStr = poolMeas(r).nd ? epPhrase(ndEpsUsed(r, bSs)) : '', u = bw.unit || runVolUnit(r), bwV = numOr(bw.vOut, null) ?? (poolMeas(r).poolFallback ? poolMeas(r).v : 0); R.push(`After ${lc(stepTitle(r))}, ${bw.how === 'conc' ? 'concentration' : 'that step'} left ${sig2(kp.mg)} mg (${(ms => ms.nd ? `${fmt(ms.c, 2)} mg/mL in ${fmtAuto(bwV)} ${u} by NanoDrop${ndA205(bSs) ? ' A205' : ''}${ms.nd.n > 1 ? (Number.isFinite(ms.nd.sd) ? `, ± ${fmt(ms.nd.sd, 2)} SD, mean of ${ms.nd.n} readings` : `, mean of ${ms.nd.n} readings`) : ''}${epStr}` : `${fmtAuto(+bw.conc)} mg/mL in ${fmtAuto(bwV)} ${u}`)(poolMeas(r))}).`); } });
    ys.forEach(y => {
      const E = ndEpsFor(y.fin.r.id), pr = poolRows(y.fin.r), vol = y.poolVol ?? (pr && pr.measured ? pr.measVol : y.fin.nd && y.fin.nd.fv ? y.fin.nd.fv : pr && pr.volMl), path = effPathMm(y.fin.r);
      const ndSs = y.fin.p && y.fin.p.measured ? (y.fin.p.src === 'card' ? [] : ndFinalOf(y.fin.r)) : ndUsedOf(y.fin.r), ndSt = ndSs.length ? ndStats(ndSs) : null, ndRep = ndSt && ndSt.n > 1 && Number.isFinite(ndSt.sd) ? `, ± ${fmt(ndSt.sd, 2)} SD (mean of ${ndSt.n} readings)` : '', ndHow = ndA205(ndSs) ? 'A205' : 'A280', ndU = ndEpsUsed(y.fin.r, ndSs), ndEp = epPhrase(ndU ? Object.assign({}, ndU, {cys: 0}) : null).replace(/^, /, ''), ndCys = ndU && cysNote(ndU.cys) ? `, ${cysNote(ndU.cys)}` : '';
      const poolTitle = ys.length > 1 ? `The ${stepTitle(y.fin.r)} pool` : `The ${y.meas ? 'last' : 'final'} pool`, vTxt = xUnit(y.fin.r) === 'µL' && pr && !pr.measured && !(y.fin.nd && y.fin.nd.mg !== null) ? `${fmtAuto(pr.vol)} µL` : `${fmtAuto(vol)} mL`;
      const purRem = y.fin && y.fin.purRem || 0, purRemTxt = purRem ? `; ${purRem} detected ${purRem === 1 ? 'band was' : 'bands were'} manually excluded` : '';
      if (!y.meas && !y.fromConc && !(y.fin.p && y.fin.p.viaConc && btwMg(y.fin.r))) R.push(`${poolTitle} held ${sig2(y.poolMg)} mg${vol > 0 ? ` in ${vTxt} (${sig2(y.poolMg/vol)} mg/mL)` : ''}${y.poolPerL != null ? `, ${sig2(y.poolPerL)} mg per L of culture` : ''}, by ${y.fin.p && y.fin.p.measured ? `NanoDrop ${ndHow} of the ${y.fin.p.concentrated ? 'concentrated ' : ''}pool${ndEp ? ` (${ndEp})${ndCys}` : ''}${ndRep}` : ['mg', 'mgmol', 'area'].includes(y.poolBasis) ? `the A280 area of the pool (${path} mm path${hasTxt(y.fin.r.path) ? '' : ' [assumed, check]'}${epPhrase(E)})` : `NanoDrop ${ndHow}${ndEp ? ` (${ndEp})${ndCys}` : ''}${ndRep}`}.${y.pur == null && !hasTxt(prep.qcPurity) ? ' Its purity was not measured by gel.' : !hasTxt(prep.qcPurity) && y.pur !== null && !(y.purEst && y.pur < 15) ? (opt.purBase === 'tagged' ? ` Purity was ${y.purEst ? 'about ' : ''}${fmt(y.pur, 0)}% of marked bands by SDS-PAGE densitometry (unmarked lane stain excluded)${purRemTxt}.` : ` Purity was ${y.purEst ? 'about ' : ''}${fmt(y.pur, 0)}% by SDS-PAGE${purRemTxt}.`) : ''}${y.odd ? (o => ` This amount is unverified, because ${o ? `the ${lc(stepTitle(o.r))} step yield is ${fmt(Math.max(o.yld > 100 ? o.yld : 0, o.stepY || 0), 0)}%` : 'one step yield is above 100%'}.`)(y.oddRow) : ''}`);
    });
  }
  if (opt.secStds) { const multiSec = steps.filter(isSec).length > 1;
    sumRows().forEach(x => { if (!x.secMw || !isSec(x.r) || !isFinite(x.secMw.ve) || !isFinite(x.secMw.mw)) return; const cal = secCalFor(x.r), fit = secFit(cal); if (!fit || !fit.mw) return; const u = (cal && cal.unit) || xUnit(x.r), kav = fit.useKav ? fit.X(x.secMw.ve) : null, mono = secMonoFor(x.r);
      R.push(`On SEC${multiSec ? ` (${stepTitle(x.r)})` : ''}, the pooled peak eluted at ${secVeTxt(x.secMw.ve, u, x.r)}${kav != null && isFinite(kav) ? ` (Kav = ${fmt(kav, 2)})` : ''}, corresponding to an apparent mass of ${x.secMw.extrap ? '~' : ''}${kdaRound(x.secMw.mw)} kDa${mono > 0 ? ` (${fmt(x.secMw.mw/mono, 1)}× the ${kdaRound(mono)} kDa monomer)` : ''}${x.secMw.extrap ? ' (extrapolated outside the calibrated standard range)' : ''}.${mono > 0 ? ' The apparent mass assumes a globular shape, so the oligomeric state needs SEC-MALS or AUC to confirm.' : ''}`); }); }
  if (prep.on) { const fc = numOr(prep.finConc, null), fv = numOr(prep.finVol, null), ra = v(prep.finRatio), cL = numOr(prep.cultureL, 0), cG = numOr(prep.pellet, 0);
    if (fc !== null && fc >= 0 && fv !== null && fv >= 0) R.push(`The final sample was ${fmtAuto(fc)} mg/mL in ${fmtAuto(fv)} mL, ${sig2(fc*fv)} mg${cL > 0 ? ` or ${sig2(fc*fv/cL)} mg per L of culture` : ''}${cG > 0 ? (cL > 0 ? ` (${sig2(fc*fv/cG)} mg per g of wet cell pellet)` : ` or ${sig2(fc*fv/cG)} mg per g of wet cell pellet`) : ''}${ra ? `, with an A260/A280 of ${ra}` : ''}.`);
    else if (ra) R.push(`The final sample had an A260/A280 of ${ra}.`);
    const yy = finalYield(); if (yy && yy.meas && yy.loaded && yy.mg > yy.loaded.mg*1.05) R.push(`The final sample (${sig2(yy.mg)} mg) is more than the ${sig2(yy.loaded.mg)} mg loaded onto ${lc(stepTitle(yy.loaded.r))} [check the UV path and the concentration readings].`);
    [['qcPurity', 'Purity'], ['qcMass', 'Intact mass']].concat(assays.length ? [] : [['qcActivity', 'Activity and other checks']]).forEach(([k, l]) => { if (hasTxt(prep[k])) R.push(`${l}: ${v(prep[k]).replace(/\.$/, '')}${k === 'qcPurity' && yy && yy.purTyped ? ' [no gel of the last pool attached, check]' : ''}.`); }); }
  if (actMR && actMR.R.length) R.push(...actMR.R);
  return (P.join('\n\n') + (R.length ? '\n\nResults: ' + R.join(' ') : '')).replace(/\(, /g, '(').replace(/[ \t]+/g, ' ').replace(/\.\./g, '.').replace(/ /g, ' ');
}
function assayMethodsParts(lc, v){
  const P = [], R = [];
  assays.forEach(a => {
    if (!a || typeof a !== 'object') return;
    const p = a.protocol || {}, nm = v(a.name), mode = a.mode || 'steps', B = assayBlankStats(a);
    const entries = Array.isArray(a.entries) ? a.entries : [];
    if (mode === 'standard') {
      const std = assayStandardCalc(a);
      if (std && std.fit) {
        const f = std.fit, blankTxt = `${B.n > 1 ? `reagent blanks (n = ${B.n})` : 'a reagent blank'}`;
        P.push(`Standard-curve assay${nm ? ` (${nm})` : ''}: sample concentrations were interpolated from a ${f.model === 'quadratic' ? 'quadratic' : 'linear'} calibration curve (${fmtAuto(f.xMin)}–${fmtAuto(f.xMax)} ${std.concUnit}, ${f.nStd} standards, R² = ${fmt(f.r2, 4)})${B.n > 0 ? ` after subtracting ${blankTxt}` : ''}.`);
        const smps = std.samples.filter(s => !s.excluded && s.conc != null && isFinite(s.conc));
        if (smps.length) {
          R.push(`Standard-curve concentrations${nm ? ` (${nm})` : ''}: ${smps.map(s => `${s.name} = ${assayRateTxt(s.conc)}${s.concSd != null ? ` ± ${assayRateTxt(s.concSd)}` : ''} ${std.concUnit}${s.dil > 1 ? ` (DF ${fmtAuto(s.dil)})` : ''}${s.outOfRange ? ' [out of standard range]' : ''}`).join('; ')}.`);
        }
      }
      return;
    }
    const maxRep = Math.max(0, ...(entries.length ? entries.map(e => Array.isArray(e && e.rawVals) ? e.rawVals.length : 0) : [Array.isArray(a.replicates) ? a.replicates.length : 0]));
    const usesDa = entries.length ? entries.some(e => (e && e.rawUnit || 'dA/min') === 'dA/min') : (Array.isArray(a.replicates) && a.replicates.length && (!a.rawUnit || a.rawUnit === 'dA/min'));
    const cUnit = concUnitTxt(assayConcUnit(a));
    let subPart = '';
    if (mode === 'kinetics') {
      const concs = entries.map(e => assayNum(e && (e.conc ?? e.x))).filter(x => x != null && x >= 0).sort((x, y) => x - y);
      const cSpan = concs.length >= 2 ? ` (${fmtAuto(concs[0])}–${fmtAuto(concs[concs.length - 1])} ${cUnit})` : hasTxt(p.substrateConc) ? ` (${v(p.substrateConc)})` : '';
      subPart = `varying ${hasTxt(p.substrate) ? v(p.substrate) : '[substrate not entered]'}${cSpan}`;
    } else {
      subPart = hasTxt(p.substrate) ? (hasTxt(p.substrateConc) ? `${v(p.substrateConc)} ${v(p.substrate)}` : v(p.substrate)) : '[substrate not entered]';
    }
    const bufTxt = hasTxt(p.buffer) ? v(p.buffer).replace(/\.$/, '') : '[assay buffer not entered]';
    const phTemp = assayNum(p.pHTemp);
    const phTxt = assayNum(p.pH) != null ? `, pH ${fmtAuto(+p.pH)}${phTemp != null ? ` (measured at ${fmtAuto(phTemp)} °C)` : ''}` : (/pH\s*\d/i.test(bufTxt) || /^\[/.test(bufTxt) ? '' : ', [assay pH not entered]');
    const tempTxt = assayNum(p.tempC) != null ? ` at ${fmtAuto(+p.tempC)} °C` : ' at [assay temperature not entered]';
    const rxnV = assayNum(p.rxnVolMl), enzV = assayNum(p.enzVolMl);
    const volTxt = rxnV > 0 || enzV > 0 ? ` in a ${rxnV > 0 ? `${fmtAuto(rxnV)} mL` : '[reaction volume not entered]'} reaction${enzV > 0 ? ` initiated with ${fmtAuto(enzV)} mL of enzyme` : ''}` : '';
    const wl = assayNum(p.wavelengthNm), eps = assayNum(p.eps_mM), pathCm = assayNum(p.pathCm) ?? 1;
    const optTxt = wl > 0 || eps > 0 || usesDa ? `, monitored at ${wl > 0 ? `${+wl.toPrecision(6)} nm` : '[wavelength not entered]'}${eps > 0 ? ` (ε = ${+eps.toPrecision(6)} mM⁻¹ cm⁻¹${pathCm > 0 ? `, ${fmtAuto(pathCm)} cm path` : ''})` : (usesDa ? ' ([extinction coefficient not entered])' : '')}` : '';
    const unitTxt = hasTxt(p.unitDef) ? ` One unit (U) was defined as ${lc(v(p.unitDef)).replace(/\.$/, '')}.` : ' One unit (U) was defined as 1 µmol of product formed per min (16.67 nkat).';
    const blankUsed = B.n > 0 && (entries.length ? entries.some(e => e && !e.excluded && e.subtractBlank !== false) : a.subtractBlank !== false);
    /* with no replicates the sentence is about the blank alone, not "Assays were performed corrected against …" (#2049) */
    const blankTxt = `${B.n > 1 ? `reagent blanks (n = ${B.n})` : 'a reagent blank'}`, repTxt = maxRep >= 2 ? ` Assays were performed in ${maxRep === 3 ? 'triplicate' : maxRep === 2 ? 'duplicate' : `n = ${maxRep} replicates`}${blankUsed ? ` and corrected against ${blankTxt}` : ''}.` : blankUsed ? ` Rates were corrected against ${blankTxt}.` : '';
    const hasErrData = maxRep >= 2 || entries.some(e => e && !e.excluded && assayNum(e.rawSd) != null);
    const shE = (a.display && a.display.showErr) || 'sd', errTxt = (a.display || {}).visible !== false && hasErrData ? (shE === 'sem' ? ' Plotted error bars show mean ± SEM.' : shE === 'points' ? ' Individual replicate points are shown alongside the mean.' : ' Plotted error bars show mean ± SD.') : '';
    const sFits = mode === 'kinetics' ? assaySeriesFits(a) : null, kFits = sFits ? sFits.filter(s => s.fit) : mode === 'kinetics' ? [{name: '', fit: fitAssayKinetics(a)}].filter(s => s.fit) : [], fit = kFits.length ? kFits[0].fit : null;
    const enzU = assayNum(a.fit && a.fit.enzConc_uM), sites = assayNum(a.fit && a.fit.activeSitesPerMol) > 0 ? +a.fit.activeSitesPerMol : 1;
    const hasKcat = kFits.some(x => x.fit && x.fit.kcat != null);
    const enzTxt = hasKcat && enzU > 0 ? ` Turnover numbers (kcat) were calculated with [E] = ${fmtAuto(enzU)} µM in the assay and ${sites} active site${sites === 1 ? '' : 's'} per molecule.` : hasKcat ? ` Turnover numbers (kcat) assume ${sites} active site${sites === 1 ? '' : 's'} per molecule.` : '';
    const flipTxt = kFits.some(x => x.fit && /\|rate\|/.test(x.fit.warn || '')) ? ' Negative slopes (signal falling) were fitted as |rate|.' : '';
    const fitMeth = fit ? ` Steady-state kinetic data were fitted${sFits ? ', each series separately,' : ''} to ${fit.model === 'hill' ? 'the Hill equation' : fit.model === 'subInhib' ? 'the Haldane substrate-inhibition model' : 'the Michaelis-Menten equation'} by ${kFits.some(x => x.fit && x.fit.weighted) ? '1/SD²-weighted ' : ''}nonlinear least-squares (Levenberg-Marquardt) regression.${enzTxt}${flipTxt}` : '';
    P.push(`Enzyme activity assay${nm ? ` (${nm})` : ''}: activity was measured with ${subPart} in ${bufTxt}${phTxt}${tempTxt}${volTxt}${optTxt}.${unitTxt}${repTxt}${errTxt}${fitMeth}`);

    if (mode === 'kinetics' && fit) {
      const kLbl = fit.model === 'hill' ? 'K₀.₅' : 'Km';
      kFits.forEach(({name: sName, fit}) => {
        const vUnitTxt = fit.vUnit ? String(fit.vUnit).replace(/^u(?=M)/, 'µ') : String((entries[0] && entries[0].rawUnit) || 'U/mL');
        const hasSe = [fit.seKm, fit.seVmax, fit.seHillN, fit.seKi, fit.seKcat, fit.seKcatKm].some(x => x != null);
        R.push(`Steady-state kinetics${nm || sName ? ` (${[nm, sName].filter(Boolean).join(', ')})` : ''}: ${kLbl} = ${sig2(fit.Km)}${fit.seKm != null ? ` ± ${sig2(fit.seKm)}` : ''} ${cUnit}, Vmax = ${sig2(fit.Vmax)}${fit.seVmax != null ? ` ± ${sig2(fit.seVmax)}` : ''} ${vUnitTxt}${fit.hillN != null ? `, nH = ${fmt(fit.hillN, 2)}${fit.seHillN != null ? ` ± ${fmt(fit.seHillN, 2)}` : ''}` : ''}${fit.kiOut ? ', with no substrate inhibition detected in the range tested' : fit.Ki != null ? `, Ki = ${sig2(fit.Ki)}${fit.seKi != null ? ` ± ${sig2(fit.seKi)}` : ''} ${cUnit}` : ''}${fit.kcat != null ? `, kcat = ${sig2(fit.kcat)}${fit.seKcat != null ? ` ± ${sig2(fit.seKcat)}` : ''} s⁻¹` : ''} (R² = ${fit.r2 != null ? fmt(fit.r2, 4) : 'n.d.'}${fit.aicc != null ? `, AICc = ${fmt(fit.aicc, 2)}` : ''}${fit.kcatKm != null ? `, kcat/Km = ${fmtKcatKm(fit.kcatKm)}${fit.seKcatKm != null ? ` ± ${fmtKcatKm(fit.seKcatKm)}` : ''} M⁻¹ s⁻¹` : ''}${hasSe ? ', ± fit SE' : ''}).${(() => { const df = fit.n - fit.p, t = tCrit95(df), ci = (v, se) => se != null && isFinite(se) && t ? `${sig2(Math.max(0, v - t*se))} to ${sig2(v + t*se)}` : ''; const parts = [fit.seKm != null ? `${kLbl} ${ci(fit.Km, fit.seKm)} ${cUnit}` : '', fit.seVmax != null ? `Vmax ${ci(fit.Vmax, fit.seVmax)} ${vUnitTxt}` : '', fit.hillN != null && fit.seHillN != null ? `nH ${ci(fit.hillN, fit.seHillN)}` : '', !fit.kiOut && fit.Ki != null && fit.seKi != null ? `Ki ${ci(fit.Ki, fit.seKi)} ${cUnit}` : '', fit.kcat != null && fit.seKcat != null ? `kcat ${ci(fit.kcat, fit.seKcat)} s⁻¹` : ''].filter(Boolean); return df > 0 && t && parts.length ? ` 95% confidence intervals (n = ${fit.n}, df = ${df}): ${parts.join(', ')}.` : ''; })()}`);
      });
    } else if (mode === 'fractions') {
      const scored = entries.filter(e => e && !e.excluded).map(e => ({e, r: assayRate(e, a)})).filter(x => x.r && (x.r.uPerMl != null || x.r.rate != null));
      if (scored.length) {
        const pk = scored.reduce((m, x) => ((x.r.uPerMl ?? x.r.rate) > (m.r.uPerMl ?? m.r.rate) ? x : m), scored[0]);
        R.push(`Peak fraction activity${nm ? ` (${nm})` : ''} was ${fmt(pk.r.uPerMl ?? pk.r.rate, 2)} ${pk.r.uPerMl != null ? `U/mL (${fmt(pk.r.nkatPerMl, 2)} nkat/mL)` : pk.r.rawUnit} in fraction ${pk.e.fracLabel || '1'}.`);
      }
    } else if (mode === 'profile') {
      const scored = entries.filter(e => e && !e.excluded).map(e => ({e, r: assayRate(e, a)})).filter(x => x.r && (x.r.uPerMl != null || x.r.rate != null));
      if (scored.length) {
        const pk = scored.reduce((m, x) => ((x.r.uPerMl ?? x.r.rate) > (m.r.uPerMl ?? m.r.rate) ? x : m), scored[0]);
        R.push(`Optimal activity${nm ? ` (${nm})` : ''} was observed at ${pk.e.xLabel || pk.e.xNum || 'condition 1'} (${fmt(pk.r.uPerMl ?? pk.r.rate, 2)} ${pk.r.uPerMl != null ? 'U/mL' : pk.r.rawUnit}).`);
      }
    } else {
      const sRows = enrichAssayStepsWithWorkflow(a).filter(r => r.totalU != null || r.sa != null || r.uPerMl != null);
      if (sRows.length >= 2) {
        const f0 = sRows[0], fn = sRows[sRows.length - 1];
        if (f0.sa != null && fn.sa != null) {
          const dir = fn.sa > f0.sa ? 'increased' : fn.sa < f0.sa ? 'decreased' : 'remained unchanged';
          const foldTxt = fn.fold != null ? (fn.sa >= f0.sa ? `, a ${fmt(fn.fold, 2)}-fold purification` : ` (${fmt(fn.fold, 2)}-fold)`) : '';
          R.push(`Specific activity${nm ? ` (${nm})` : ''} ${dir} from ${fmt(f0.sa, 2)} U/mg${f0.totalU != null ? ` (${fmt(f0.totalU, 2)} U total)` : ''} in ${lc(f0.label)} to ${fmt(fn.sa, 2)} U/mg${fn.totalU != null || fn.uPerMl != null ? ` (${[fn.totalU != null ? `${fmt(fn.totalU, 2)} U total` : '', fn.uPerMl != null ? `${fmt(fn.uPerMl, 2)} U/mL, ${fmt(fn.nkatPerMl, 2)} nkat/mL` : ''].filter(Boolean).join(', ')})` : ''} in ${lc(fn.label)}${foldTxt}${fn.yieldPct != null ? ` with ${fmt(fn.yieldPct, 1)}% activity yield` : ''}${fn.kcat != null ? ` (apparent kcat = ${fmt(fn.kcat, 2)} s⁻¹)` : ''}.`);
        } else if (f0.uPerMl != null && fn.uPerMl != null) {
          const dir = fn.uPerMl > f0.uPerMl ? 'increased' : fn.uPerMl < f0.uPerMl ? 'decreased' : 'remained unchanged';
          const fnDet = [fn.totalU != null ? `${fmt(fn.totalU, 2)} U total` : '', `${fmt(fn.nkatPerMl, 2)} nkat/mL`, fn.sa != null ? `${fmt(fn.sa, 2)} U/mg` : ''].filter(Boolean).join(', ');
          R.push(`Activity${nm ? ` (${nm})` : ''} ${dir} from ${fmt(f0.uPerMl, 2)} U/mL${f0.totalU != null ? ` (${fmt(f0.totalU, 2)} U total)` : ''} in ${lc(f0.label)} to ${fmt(fn.uPerMl, 2)} U/mL (${fnDet}) in ${lc(fn.label)}${fn.fold != null ? `, ${fmt(fn.fold, 2)}-fold` : ''}${fn.yieldPct != null ? ` with ${fmt(fn.yieldPct, 1)}% activity yield` : ''}${fn.kcat != null ? ` (apparent kcat = ${fmt(fn.kcat, 2)} s⁻¹)` : ''}.`);
        } else if (f0.totalU != null && fn.totalU != null) {
          const dir = fn.totalU > f0.totalU ? 'increased' : fn.totalU < f0.totalU ? 'decreased' : 'remained unchanged';
          const fnExtra = [fn.sa != null ? `${fmt(fn.sa, 2)} U/mg` : '', fn.uPerMl != null ? `${fmt(fn.uPerMl, 2)} U/mL, ${fmt(fn.nkatPerMl, 2)} nkat/mL` : ''].filter(Boolean);
          R.push(`Total activity${nm ? ` (${nm})` : ''} ${dir} from ${fmt(f0.totalU, 2)} U total${f0.sa != null ? ` (${fmt(f0.sa, 2)} U/mg)` : ''} in ${lc(f0.label)} to ${fmt(fn.totalU, 2)} U total${fnExtra.length ? ` (${fnExtra.join(', ')})` : ''} in ${lc(fn.label)}${fn.yieldPct != null ? ` with ${fmt(fn.yieldPct, 1)}% activity yield` : ''}${fn.kcat != null ? ` (apparent kcat = ${fmt(fn.kcat, 2)} s⁻¹)` : ''}.`);
        } else {
          const partOf = r => [r.sa != null ? `${fmt(r.sa, 2)} U/mg` : '', r.uPerMl != null ? `${fmt(r.uPerMl, 2)} U/mL` : '', r.totalU != null ? `${fmt(r.totalU, 2)} U total` : ''].filter(Boolean).join(', ');
          R.push(`Activity${nm ? ` (${nm})` : ''} was ${partOf(f0)} in ${lc(f0.label)} and ${partOf(fn)} in ${lc(fn.label)}${fn.yieldPct != null ? ` with ${fmt(fn.yieldPct, 1)}% activity yield` : ''}${fn.kcat != null ? ` (apparent kcat = ${fmt(fn.kcat, 2)} s⁻¹)` : ''}.`);
        }
      } else if (sRows.length === 1) {
        const r0 = sRows[0];
        const parts = [r0.uPerMl != null ? `${fmt(r0.uPerMl, 2)} U/mL (${fmt(r0.nkatPerMl, 2)} nkat/mL)` : '', r0.totalU != null ? `${fmt(r0.totalU, 2)} U total` : '', r0.sa != null ? `specific activity ${fmt(r0.sa, 2)} U/mg` : '', r0.kcat != null ? `apparent kcat = ${fmt(r0.kcat, 2)} s⁻¹` : ''].filter(Boolean);
        if (parts.length) R.push(`Activity${nm ? ` (${nm})` : ''}: ${parts.join(', ')}.`);
      }
    }
  });
  return {P, R};
}

