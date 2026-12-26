/* ---------- size exclusion (SEC) ---------- */
const secTraceUnit = t => { const u = String((t && (t.xu || (t.cols || [])[t.xc || 0])) || ''); return /min|time/i.test(u) ? 'min' : /^\s*(ml|volume)\b|\bml\b/i.test(u) ? 'mL' : /µl|\bul\b/i.test(u) ? 'µL' : 'min'; };
const xUnit = run => { const u = (typeof run === 'string' ? run : (run && (run.xUnit || run.xu))) || ''; if (/min/i.test(u)) return 'min'; if (/µl|ul/i.test(u)) return 'µL'; return 'mL'; };
const volMl = (v, run) => v == null ? v : xUnit(run) === 'µL' ? v*1e-3 : v;
const runVolUnit = run => xUnit(run) === 'µL' ? 'µL' : 'mL';
/* #1812: HiLoad and Sepharose name ion-exchange and HIC columns too ("HiLoad 16/10 Q Sepharose HP", "HiTrap Phenyl Sepharose 6
   Fast Flow"), so on their own they no longer mean SEC. A name of a SEC matrix (Superdex, Superose, Sephacryl, ...) always does;
   a weaker hint (SEC, S200, a HiLoad x/60 or x/600 column, Sepharose 6 CL or 6B) does unless the name also names a non-SEC medium */
const SEC_STRONG_RE = /(^|[^a-z])(superdex|superose|sephacryl|gel ?filtration|size ?exclusion|yarra|tskgel|advancebio sec)([^a-z]|$)/i;
const SEC_LEAD_RE = /^(?:[\d._-]+\s*)*(?:sec|s200|s75|s6|sd ?200|sd ?75)(?:[^a-z0-9]|$)/i;
const SEC_RE = /(^|[^a-z])(sec|superdex|superose|gel ?filtration|size ?exclusion|hiload[\s_-]*\d+[\/_\s-]*600?|s200|s75|s6|sd ?200|sd ?75|sepharose ?(?:cl-?)?6 ?(?:cl|b)|sephacryl|yarra|tskgel|advancebio sec)([^a-z]|$)/i;
const NOT_SEC_RE = /(^|[^a-z])(q|sp|deae|cm|anx|phenyl|butyl|octyl|capto|mono ?[qs]|source ?\d*[qs]|histrap|his ?trap|heparin|ni-?nta|imac|desalting|fast ?flow|ff)([^a-z]|$)/i;
/* a run is auto-detected as SEC only on a strong signal: the file, method or column name says so. A flat gradient and conductivity prove nothing (isocratic runs, desalting), so use the SEC switch on the run card for those.
   #1940: SEC runs named after their load ("S200_IMAC_pool", "SEC after HisTrap") put the SEC token first, so treat a leading sec/s200/s75/sd200 in the file, name or method as strong unless the UNICORN column log itself names a non-SEC column */
function secGuess(r){
  const t = (r.file || '') + ' ' + (r.method || '') + ' ' + (r.name || '') + ' ' + (r.colLog || '');
  if (SEC_STRONG_RE.test(t)) return true;
  if (r.colLog && NOT_SEC_RE.test(r.colLog)) return false;
  if (SEC_LEAD_RE.test((r.file || '').trim()) || SEC_LEAD_RE.test((r.name || '').trim()) || SEC_LEAD_RE.test((r.method || '').trim())) return true;
  return SEC_RE.test(t) && !NOT_SEC_RE.test(t);
}
const isSec = r => !!r && (r.secMode === 'on' ? true : r.secMode === 'off' ? false : !!r.secAuto);
/* size exclusion counts elution volume from the injection. A run logged from the method start (injX) is moved back by it while it is SEC, and put back when it is not. injShift is the amount applied now; integrated regions and the zoom window move with it */
function applyInjShift(r){
  const hasInjX = Object.prototype.hasOwnProperty.call(r, 'injX');
  const hasInjShift = Object.prototype.hasOwnProperty.call(r, 'injShift');
  const ix = hasInjX ? r.injX : 0;
  const have = hasInjShift ? r.injShift : 0;
  const want = ix && isSec(r) ? ix : 0;
  const d = want - have;
  if (!ix) return;
  r.injX = ix;
  if (!d) return;
  const mv = c => { if (c && c.xs) c.xs = c.xs.map(x => x - d); };
  (r.uvs || []).forEach(mv); mv(r.grad); mv(r.cond);
  if (r.fracEnd != null && isFinite(+r.fracEnd)) r.fracEnd = +r.fracEnd - d;
  r.fracs = (r.fracs || []).map(e => ({x: e.x - d, label: e.label})).filter(e => !want || e.x >= 0 || !/^waste$/i.test(e.label));
  r.phases = (r.phases || []).map(e => ({x: e.x - d, label: e.label}));
  if (Array.isArray(r.ucPeaks)) r.ucPeaks = r.ucPeaks.map(q => Object.assign({}, q, {a: q.a - d, b: q.b - d}));
  r.integ = (r.integ || []).map(g => Object.assign({}, g, {a: g.a - d, b: g.b - d}));
  ['xmin', 'xmax', 'zoomWinA', 'zoomWinB'].forEach(k => { if (r[k] !== '' && r[k] != null && isFinite(+r[k])) r[k] = +(+r[k] - d).toFixed(4); });
  r.injShift = want || null;
  if (want === 0 && hasInjShift && r.injShift === null) r.injShift = 0;
  if (typeof curRun === 'function' && curRun() === r && typeof syncControls === 'function') syncControls(); }
/* column presets: the bed volume is the column's geometric volume; V0 is a typical starting value (about 36% of the bed for
   Superdex and Superose), so measure it with blue dextran or use a large standard for real work */
const SEC_COLUMNS = {
  s200i3: {name: 'Superdex 200 Increase 3.2/300', vt: 2.4, maxFlow: 0.5, re: /200.*3\.2[\/_\s-]*300|3\.2[\/_\s-]*300.*200/i},
  s75i3: {name: 'Superdex 75 Increase 3.2/300', vt: 2.4, maxFlow: 0.5, re: /75.*3\.2[\/_\s-]*300|3\.2[\/_\s-]*300.*75/i},
  s200i5: {name: 'Superdex 200 Increase 5/150 GL', vt: 3, maxFlow: 1, re: /200.*5[\/_\s-]*150|5[\/_\s-]*150.*200/i},
  s75i5: {name: 'Superdex 75 Increase 5/150 GL', vt: 3, maxFlow: 1, re: /75.*5[\/_\s-]*150|5[\/_\s-]*150.*75/i},
  hl16s200: {name: 'HiLoad 16/600 Superdex 200 pg', vt: 120, maxFlow: 5, re: /16[\/_\s-]*600.*200|200.*16[\/_\s-]*600|hiload(?!.*(26|75))/i},
  hl16s75: {name: 'HiLoad 16/600 Superdex 75 pg', vt: 120, maxFlow: 5, re: /16[\/_\s-]*600.*75|75.*16[\/_\s-]*600/i},
  hl26s200: {name: 'HiLoad 26/600 Superdex 200 pg', vt: 320, maxFlow: 10, re: /26[\/_\s-]*600.*200|200.*26[\/_\s-]*600/i},
  hl26s75: {name: 'HiLoad 26/600 Superdex 75 pg', vt: 320, maxFlow: 10, re: /26[\/_\s-]*600.*75|75.*26[\/_\s-]*600/i},
  s6i: {name: 'Superose 6 Increase 10/300 GL', vt: 24, maxFlow: 2, re: /superose\s*6|s6\s*i\b|\bs6\b/i},
  s75i: {name: 'Superdex 75 Increase 10/300 GL', vt: 24, maxFlow: 2, re: /(?:75\s*inc|s75\s*i\b|s75|sd ?75|superdex ?75)(?!.*(?<![\d.])(16|26|3\.2|5)[\/_\s-]*(600|300|150)(?!\d))/i},
  s200i: {name: 'Superdex 200 Increase 10/300 GL', vt: 24, maxFlow: 2, re: /(?:200\s*inc|s200\s*i\b|sd200\s*i|200i|s200|sd ?200|superdex ?200)(?!.*(?<![\d.])(16|26|3\.2|5)[\/_\s-]*(600|300|150)(?!\d))/i},
  custom: {name: 'Other column', vt: '', maxFlow: 5, re: null}};
const SEC_ORDER = ['s200i3', 's75i3', 's200i5', 's75i5', 'hl26s75', 'hl26s200', 'hl16s75', 'hl16s200', 's6i', 's75i', 's200i'];
function secColumnGuess(r){ const t = (r.colLog || '') + ' ' + (r.file || '') + ' ' + (r.method || '') + ' ' + (r.name || ''); return SEC_ORDER.find(k => SEC_COLUMNS[k].re.test(t)) || 'custom'; }
const SEC_STD_SETS = {
  biorad: {name: 'Bio-Rad gel filtration standard', stds: [['Thyroglobulin', 670], ['γ-globulin', 158], ['Ovalbumin', 44], ['Myoglobin', 17], ['Vitamin B12', 1.35, true]]},
  cyHMW: {name: 'Cytiva HMW calibration kit', stds: [['Thyroglobulin', 669], ['Ferritin', 440], ['Aldolase', 158], ['Conalbumin', 75], ['Ovalbumin', 44]]},
  cyLMW: {name: 'Cytiva LMW calibration kit', stds: [['Conalbumin', 75], ['Ovalbumin', 44], ['Carbonic anhydrase', 29], ['Ribonuclease A', 13.7], ['Aprotinin', 6.5]]},
  custom: {name: 'Your own standards', stds: []}};
function newSecCal(col, unit){ const c = SEC_COLUMNS[col] || SEC_COLUMNS.custom, vt = c.vt === '' ? '' : (unit === 'min' ? '' : c.vt);
  return Object.assign({}, ENTITY_CODECS.SecCal.def, {id: nextUid('sc'), name: c.name, col, unit: unit || 'mL', v0: vt === '' ? '' : Math.round(vt*0.36*100)/100, vt,
    stds: SEC_STD_SETS.biorad.stds.map(([name, kda, off]) => ({name, kda, ve: '', off: !!off}))}); }
function secCals(){ const ok = c => c && typeof c === 'object' && !Array.isArray(c); if (!Array.isArray(opt.secCals)) opt.secCals = (opt.secCals && typeof opt.secCals === 'object') ? [opt.secCals] : []; if (!opt.secCals.every(ok)) opt.secCals = opt.secCals.filter(ok); opt.secCals.forEach(c => { c.unit = c.unit || 'mL'; c.stds = Array.isArray(c.stds) ? c.stds.filter(s => s && typeof s === 'object') : []; }); return opt.secCals; }
/* the calibration a run uses: its own choice, else one for its column and units, made on first use */
function secCalFor(r){
  const L = secCals(); let c = r.secCal && L.find(x => x.id === r.secCal);
  if (!c || c.unit !== xUnit(r)) { const col = r.secColGuess || (r.secColGuess = secColumnGuess(r)), u = xUnit(r); c = L.find(x => x.col === col && x.unit === u);
    if (!c) { c = newSecCal(col, u); L.push(c); saveOpt(); } r.secCal = c.id; }
  return c;
}
/* log10(MW) against Kav (or against elution volume when V0 and Vt are not set), least squares over the standards with a volume */
function secFit(cal){
  if (!cal) return null; const v0 = numOr(cal.v0, NaN), vt = numOr(cal.vt, NaN); if (!opt.secStds) return {cal, n: 0, useKav: false, v0, vt, off: true}; const useKav = v0 > 0 && vt > v0;
  const st = (cal.stds || []).filter(q => !q.off && +q.kda > 0 && q.ve !== '' && isFinite(+q.ve));
  const pts = st.map(q => ({name: q.name, kda: +q.kda, ve: +q.ve, x: useKav ? (+q.ve - v0)/(vt - v0) : +q.ve}));
  if (st.length < 2) return {cal, n: st.length, useKav, v0, vt, pts};
  const X = ve => useKav ? (ve - v0)/(vt - v0) : ve, xs = pts.map(q => q.x), ys = st.map(q => Math.log10(+q.kda)), n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0)/n, my = ys.reduce((a, b) => a + b, 0)/n; let sxx = 0, sxy = 0, syy = 0;
  xs.forEach((x, k) => { sxx += (x - mx)**2; sxy += (x - mx)*(ys[k] - my); syy += (ys[k] - my)**2; }); if (!(sxx > 0)) return {cal, n, useKav, v0, vt, pts};
  const b = sxy/sxx, a = my - b*mx, r2 = syy > 0 ? (sxy*sxy)/(sxx*syy) : 1;
  if (!(b < 0)) return {cal, n, useKav, v0, vt, a, b, r2, X, xlo: Math.min(...xs), xhi: Math.max(...xs), badSlope: true, pts};
  return {cal, n, useKav, v0, vt, a, b, r2, X, xlo: Math.min(...xs), xhi: Math.max(...xs), mw: ve => Math.pow(10, a + b*X(ve)), pts};
}
/* volumes that cannot be right: a standard at or before the void, or at or after the bed volume */
function secGeomWarn(fit){
  if (!fit) return ''; const v0 = fit.v0, vt = fit.vt, early = v0 > 0 && fit.pts ? fit.pts.filter(q => q.ve <= v0) : [], late = vt > 0 && fit.pts ? fit.pts.filter(q => q.ve >= vt) : [];
  if (v0 > 0 && vt > 0 && v0 >= vt) return ' V₀ is not smaller than Vₜ, so check both.';
  if (early.length) return ` ${early.map(q => q.name).join(', ')} elute${early.length === 1 ? 's' : ''} at or before V₀ (${fmt(v0, 2)}), so V₀ is probably too large.`;
  if (late.length) return ` ${late.map(q => q.name).join(', ')} elute${late.length === 1 ? 's' : ''} at or after Vₜ (${fmt(vt, 2)}). Check Vₜ or leave that standard out of the fit.`;
  /* standards close to V0 or Vt sit where the column barely resolves, and they bend the line */
  const edge = fit.useKav && fit.pts ? fit.pts.filter(q => q.x < 0.1 || q.x > 0.9) : [];
  if (edge.length) return ` ${edge.map(q => `${q.name} (Kav ${fmt(q.x, 2)})`).join(', ')} ${edge.length === 1 ? 'is' : 'are'} near the edge of the column's range. Consider leaving ${edge.length === 1 ? 'it' : 'them'} out of the fit.`;
  return ''; }
/* how far the fitted line misses the standards it was built from, as the worst % error in mass */
function secWorst(fit){ if (!fit || !fit.mw || !fit.pts) return null; let w = null; fit.pts.forEach(q => { const e = 100*(fit.mw(q.ve)/q.kda - 1); if (w == null || Math.abs(e) > Math.abs(w.e)) w = {e, name: q.name}; }); return w; }
const secMono = () => { const m = numOr(opt.secMono, NaN); return m > 0 ? m : numOr(opt.protKda, NaN); };
function isSecPostCleave(run){
  if (!run) return false;
  const L = wfList(), ri = L.indexOf(run);
  if (ri >= 0) {
    const ci = prep.cleave ? L.findIndex(x => x.prep === 'cleave') : -1;
    if (ci >= 0) {
      const par = wfParents(L);
      let cur = ri; const seen = new Set();
      while (cur >= 0 && !seen.has(cur)) { seen.add(cur); if (cur === ci) return true; cur = par[cur]; }
      return false;
    }
    const cid = cleaveRunId();
    if (cid && isCleavedStep(run)) return true;
  }
  return false;
}
function secMonoFor(run){
  const m = numOr(opt.secMono, NaN); if (m > 0) return m;
  if (opt.secAutoMono === false) return numOr(opt.protKda, NaN);
  const cm = (prep.gb || cleanSeq(opt.protSeq)) ? constructModel() : null;
  if (cm && cm.mTag > 0) {
    if (!run || !cm.mProt) return cm.mProt || cm.mTag;
    return isSecPostCleave(run) ? cm.mProt : cm.mTag;
  }
  return numOr(opt.protKda, NaN);
}
/* expected post-cleavage SEC byproducts: cleaved carrier tag (incl. GST homodimer), cleavage protease, and residual uncut precursor */
const SEC_PROTEASE_KDA = [[/ulp1|sumo\s*protease/i, 27], [/\btev\b/i, 27], [/prescission/i, 46], [/\b3c\b/i, 22], [/thrombin/i, 37], [/enterokinase/i, 26], [/factor\s*xa/i, 43]];
function secProteaseInfo(){
  const pr = String(cleaveProtease() || '').trim(); if (!pr) return null;
  const label = /ulp1/i.test(pr) ? 'Ulp1 protease' : /sumo\s*protease/i.test(pr) ? 'SUMO protease' : /\btev\b/i.test(pr) ? 'TEV protease' : /prescission/i.test(pr) ? 'PreScission protease' : /\b3c\b/i.test(pr) ? '3C protease' : /thrombin/i.test(pr) ? 'Thrombin' : /enterokinase/i.test(pr) ? 'Enterokinase' : /factor\s*xa/i.test(pr) ? 'Factor Xa' : /protease/i.test(pr) ? pr : `${pr} protease`;
  const known = Array.isArray(opt.known) ? opt.known : [];
  const km = known.find(k => +k.kda > 0 && k.name && ((/ulp1|sumo\s*protease/i.test(pr) && /ulp1/i.test(k.name)) || (/\btev\b/i.test(pr) && /\btev\b/i.test(k.name)) || k.name.toLowerCase() === pr.toLowerCase()));
  if (km) return [{kind: 'protease', label, detail: label, kda: +km.kda}];
  const hits = [];
  for (const [re, kda] of SEC_PROTEASE_KDA) { if (re.test(pr)) { hits.push({kind: 'protease', label, detail: label, kda}); if (!(/prescission/i.test(pr) && /\b3c\b/i.test(pr))) break; } }
  return hits.length ? hits : null;
}
function secByproductsFor(run){
  if (opt.secAutoMono === false || !run || run.isStd || !isSec(run) || !isSecPostCleave(run)) return null;
  const cm = (prep.gb || cleanSeq(opt.protSeq)) ? constructModel() : null, F = protForms(), FT = F[2], tp = TAG_PRESETS[opt.tagPreset] || [];
  const tagKda = numOr(opt.tagKda, cm && cm.mFree > 0 ? cm.mFree : FT && FT.mass > 0 ? FT.mass/1000 : numOr(tp[1], NaN));
  const protKda = cm && cm.mProt > 0 ? cm.mProt : F[0] && F[0].mass > 0 ? F[0].mass/1000 : numOr(opt.protKda, NaN);
  const preKda = cm && cm.mTag > 0 && cm.mProt > 0 ? cm.mTag : F[1] && F[1].mass > 0 ? F[1].mass/1000 : (protKda > 0 && tagKda > 0 ? protKda + tagKda : NaN);
  const tagName = (cm && cm.tagParts && cm.tagParts.length ? cm.tagParts.join('-') : '') || (tp[0] && tp[0] !== 'tag' ? tp[0] : '') || 'tag';
  const isGst = /gst/i.test(opt.tagPreset || '') || /gst/i.test(tagName) || /gst/i.test(opt.taggedName || '');
  const cands = [];
  if (tagKda > 0) {
    if (isGst && tagKda < 40) cands.push({kind: 'tag', label: 'Cleaved tag', detail: `Cleaved ${tagName} homodimer`, kda: tagKda*2, pri: 1});
    cands.push({kind: 'tag', label: 'Cleaved tag', detail: `Cleaved ${tagName}`, kda: tagKda, pri: 1});
  }
  if (preKda > 0 && (!(protKda > 0) || Math.abs(preKda - protKda)/protKda >= 0.05)) cands.push({kind: 'precursor', label: 'Uncut precursor', detail: 'Uncut precursor', kda: preKda, pri: 2});
  const prots = secProteaseInfo(); if (prots) prots.forEach(p => cands.push(Object.assign({}, p, {pri: 3})));
  if (!cands.length) return null;
  const targetKda = secMonoFor(run);
  return {cands, targetKda: targetKda > 0 ? targetKda : protKda};
}
function matchSecByproduct(mw, bp){
  if (!(mw > 0) || !bp || !bp.cands.length) return null;
  const targetErr = bp.targetKda > 0 ? Math.abs(mw - bp.targetKda)/bp.targetKda : Infinity;
  let best = null;
  for (const c of bp.cands) {
    if (!(c.kda > 0)) continue;
    const err = Math.abs(mw - c.kda)/c.kda;
    if (err > 0.15 || targetErr <= err) continue;
    if (!best || err < best.err - 1e-6 || (Math.abs(err - best.err) <= 1e-6 && c.pri < best.pri)) best = {kind: c.kind, label: c.label, detail: c.detail, kda: c.kda, exp: mw, err, pri: c.pri};
  }
  return best;
}
/* what a peak at volume ve means on this calibration */
function secInfo(fit, ve, run){
  if (!fit) return {};
  const out = {ve}; if (fit.useKav) out.kav = (ve - fit.v0)/(fit.vt - fit.v0);
  if (fit.v0 > 0 && fit.vt > fit.v0 && (ve < fit.v0 || ve > fit.vt)) out.rangeWarn = true;
  if (fit.useKav && ve <= fit.v0*1.02) { out.void = true; out.v0est = !!(fit.cal && fit.cal.v0est); return out; }
  /* a peak this close to V₀ is excluded from the pores: its mass is not measurable, whatever the fit extrapolates to (#2065) */
  if (fit.useKav && out.kav < 0.02) { out.void = true; out.nearVoid = true; out.v0est = !!(fit.cal && fit.cal.v0est); return out; }
  if (fit.mw && !(fit.b >= 0)) { out.mw = fit.mw(ve); const x = fit.X(ve), eps = 1e-9*Math.max(1, Math.abs(fit.xhi)); out.extrap = x < fit.xlo - eps || x > fit.xhi + eps; /* any point outside the standards themselves is an extrapolation */
    if (!fit.useKav && out.extrap) out.rangeWarn = true;
    const m = secMonoFor(run); if (m > 0) { out.ratio = out.mw/m; out.olig = out.ratio < 0.75 ? 0 : Math.round(out.ratio); } }
  return out;
}
/* the absorbance title names the wavelength of the curve shown (A280, A260 ...), unless the user wrote their own title */
/* in a multi-panel figure every panel gets the same y title: the wavelength only when all panels name the same one */
let WF_WL, COND_N = 0;
/* how many condition lines a run needs at a given panel width (the same wrap as under the trace) */
function condLineCount(r, W){ if (r.prep || !opt.runCond || opt.runCond === 'none') return 0; const fs = fontSize(), cf = fs*0.75, full = opt.runCond === 'full', room = Math.max(10, Math.floor((W - (full ? fs*5.2 : fs*1.2))/(cf*0.52)));
  return Math.min(16, runCondLines(r, opt.runCond).reduce((t, x) => t + wrapWords(x, room).length, 0)); }
function uvWl(uv){ if (uv && uv.uvWl) return String(uv.uvWl); const s = String((uv && uv.name) || '').replace(/^.*[:_](?=UV)/i, '').replace(/\bref(?:erence)?\s*[:=]?\s*\d{3}(?:\.\d+)?(?:\s*,\s*\d+(?:\.\d+)?)?(?:\s*nm)?/ig, ''); if (/\bpath\b|cut_temp/i.test(s)) return '';
  let m = s.match(/(?:^|[^0-9])(\d{3})(?:\.\d+)?\s*nm(?![a-z0-9])/i); if (m && +m[1] >= 190 && +m[1] <= 900) return m[1];
  m = s.match(/(?:\b(?:uv|abs(?:orb(?:ance)?)?|dad\w*|pda\w*|tuv\w*)\s*(?:\d[\s_:-]+|[,_:-]\s*)?|\bsig(?:nal)?\s*=\s*|\ba_?)(\d{3})(?:\.\d+)?(?!\d)/i);
  return m && +m[1] >= 190 && +m[1] <= 900 && !/^\s*(?:mm|µm|um|cm|ml|µl|ul|mg|µg|ug|kda|da|min|sec|hz|bar|mpa|psi|ms|°c)\b/i.test(s.slice(m.index + m[0].length)) ? m[1] : ''; }
function uvTitle(t, uv){ const w0 = WF_WL !== undefined ? WF_WL : uvWl(uv), wl = w0 ? [w0, w0] : null, base = /^(UV a|A)bsorbance \(mAU\)$/.test(t || '');
  return base && wl ? `A<tspan font-size="75%" dy="0.33em">${wl[1]}</tspan><tspan dy="-0.33em"> (mAU)</tspan>` : esc(t); }
const kdaRound = v => v >= 10 ? String(Math.round(v)) : fmtAuto(v);
const kdaText = v => v >= 100 ? String(Math.round(v)) : v >= 10 ? fmt(v, v % 1 ? 1 : 0).replace(/\.0$/, '') : String(+(+v).toPrecision(3));
const OLIGO = ['', 'monomer', 'dimer', 'trimer', 'tetramer', 'pentamer', 'hexamer', 'heptamer', 'octamer'];
function secLabel(info, kind){
  if (!info) return '';
  if (info.void) return info.nearVoid ? '≈V₀ (excluded)' : info.v0est ? '≈V₀' : 'void';
  if (info.mw == null) return '';
  const mw = `${info.extrap ? '~' : ''}${kdaRound(info.mw)} kDa`;
  /* a match on apparent mass alone (±15%) is a suggestion, not an identification (#2065) */
  if (info.byproduct) return `${mw} (possibly ${info.byproduct.label}?, theo. ${kdaText(info.byproduct.kda)} kDa)`;
  if (kind === 'olig' && info.ratio != null) return `${mw} (${fmt(info.ratio, 1)}× monomer)`;
  return mw;
}
/* mg from a UV area needs the 280 nm curve and volume on the x axis (minutes are turned into mL with the flow). massWhy says what is missing, '' when nothing. A path not in the file is assumed (opt.path, 2 mm) and flagged by pathAssumed */
const uvFlow = run => numOr(run && run.mFlow, numOr(run && run.flowAuto, 0));
const massWhy = run => { if (!run) return 'no run'; if (!run.uvs || !run.uvs.length) return (run.integ && run.integ.length) ? '' : 'no UV trace'; const w = uvWl(uvOf(run)); if (w && w !== '280') return `the selected UV curve is ${w} nm, not 280 nm`; if (xUnit(run) === 'min' && !(uvFlow(run) > 0)) return 'the x axis is in minutes and the flow rate is not known (enter it under Flow)'; const man = manEps(); return man > 100 ? `the entered coefficient (${Math.round(man).toLocaleString('en-US')}) looks like molar ε₂₈₀ (M⁻¹cm⁻¹), not A₂₈₀ of 1 mg/mL` : ''; };
const pathAssumed = run => !!run && !(numOr(run.path, 0) > 0);
const effPathMm = run => { const rp = numOr(run && run.path, 0); if (rp > 0) return rp; const op = numOr(opt.path, 0); return op > 0 ? op : DEF.path; };
const massOf = (area, run) => { if (run && massWhy(run)) return null; return peakMass(area, run); };
function theoFormFor(run){
  const clean = typeof cleanSeq === 'function' ? cleanSeq : s => String(s || '').replace(/^>.*$/gm, '').toUpperCase().replace(/[^A-Z]/g, '');
  const p = clean(opt.protSeq), tg = clean(opt.tagSeq);
  if (!p && tg) {
    if (typeof seqMass !== 'function' || typeof seqA280 !== 'function') return null;
    const mass = seqMass(tg), a280 = seqA280(tg);
    if (!mass || !a280) return null;
    return {mass, a280, eps: Math.round(a280 * mass)};
  }
  const F = typeof protForms === 'function' ? protForms() : [];
  if (!F.length) return null;
  const form = opt.epsMode === 'untagged' ? 'untagged' : opt.epsMode === 'tagged' ? 'tagged' : (typeof ndForm === 'function' ? ndForm(run) : 'untagged');
  const noTag = form === 'tagged' && F.length === 1 && opt.tagPreset && opt.tagPreset !== 'custom' && typeof TAG_PRESETS !== 'undefined' && TAG_PRESETS[opt.tagPreset], f = noTag ? null : (form === 'tagged' && F[1] ? F[1] : F[0]);
  if (!f || !f.a280 || !f.mass) return null;
  return {mass: f.mass, a280: f.a280, eps: Math.round(f.a280 * f.mass)};
}
function theoPeakMass(area, run){
  if (!run || area == null || isNaN(area) || massWhy(run)) return null;
  const clean = typeof cleanSeq === 'function' ? cleanSeq : s => String(s || '').replace(/^>.*$/gm, '').toUpperCase().replace(/[^A-Z]/g, '');
  const hasSeq = !!(clean(opt.protSeq) || clean(opt.tagSeq));
  if (!hasSeq) return null;
  const flow = uvFlow(run), needFlow = xUnit(run) === 'min';
  if (needFlow && !(flow > 0)) return null;
  const p = effPathMm(run) / 10;
  if (!(p > 0)) return null;
  const tf = theoFormFor(run);
  if (!tf || !(tf.eps > 0)) return null;
  const a = needFlow ? area * flow : volMl(area, run);
  return (a * tf.mass) / (tf.eps * p);
}
function theoBadge(theo, nd){
  if (theo == null || nd == null || !(theo > 0) || !(nd >= 0)) return '';
  const diff = (nd - theo) / theo * 100;
  const roundDiff = Math.round(diff);
  const sign = roundDiff > 0 ? '+' : roundDiff < 0 ? '−' : '';
  const txt = `${sign}${Math.abs(roundDiff)} %`;
  const isAmber = Math.abs(roundDiff) >= 20;
  const cls = `badge delta-badge${isAmber ? ' amber warn' : ''}`;
  const title = `Theoretical: ${fmt(theo, 1)} µg, NanoDrop: ${fmt(nd, 1)} µg (${txt})`;
  return `<span class="${cls}" title="${esc(title)}">${txt}</span>`;
}
function theoCell(theo, nd){
  if (theo == null) return '';
  if (nd != null && nd >= 0 && theo > 0) {
    const badge = theoBadge(theo, nd);
    return `<span class="theo-val">${fmt(theo, 1)} µg</span> / <span class="nd-val">${fmt(nd, 1)} µg</span> ${badge}`;
  }
  return `${fmt(theo, 1)} µg`;
}
/* least-squares fit of a sum of Gaussians (Levenberg-Marquardt). p = [H1, mu1, s1, H2, mu2, s2, ...] */
function fitGaussians(xs, ys, p, lo, hi, smin){
  p = p.slice(); const n = p.length, m = xs.length, smax = Math.max(smin*2, hi - lo);
  const model = (q, x) => { let v = 0; for (let k=0;k<n;k+=3){ const d = (x - q[k+1])/q[k+2]; v += q[k]*Math.exp(-0.5*d*d); } return v; };
  const sse = q => { let t = 0; for (let i=0;i<m;i++){ const r = ys[i] - model(q, xs[i]); t += r*r; } return t; };
  const clamp = q => { for (let k=0;k<n;k+=3){ q[k] = Math.max(0, q[k]); q[k+1] = Math.min(hi, Math.max(lo, q[k+1])); q[k+2] = Math.min(smax, Math.max(smin, q[k+2])); } return q; };
  let lam = 1e-3, cur = sse(clamp(p));
  for (let it=0; it<150; it++){
    const A = Array.from({length: n}, () => new Float64Array(n)), g = new Float64Array(n), J = new Float64Array(n);
    for (let i=0;i<m;i++){
      const x = xs[i]; let f = 0;
      for (let k=0;k<n;k+=3){ const d = (x - p[k+1])/p[k+2], e = Math.exp(-0.5*d*d); f += p[k]*e; J[k] = e; J[k+1] = p[k]*e*d/p[k+2]; J[k+2] = p[k]*e*d*d/p[k+2]; }
      const r = ys[i] - f;
      for (let a=0;a<n;a++){ g[a] += J[a]*r; if (J[a] === 0) continue; for (let b=a;b<n;b++) A[a][b] += J[a]*J[b]; }
    }
    for (let a=0;a<n;a++) for (let b=0;b<a;b++) A[a][b] = A[b][a];
    let improved = false;
    for (let tries=0; tries<8 && !improved; tries++){
      const M = A.map((row, a) => { const rr = Array.from(row); rr[a] += lam*(row[a] || 1e-12); rr.push(g[a]); return rr; });
      for (let c=0;c<n;c++){ let piv = c; for (let r=c+1;r<n;r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r; [M[c], M[piv]] = [M[piv], M[c]];
        const d = M[c][c] || 1e-12; for (let r=c+1;r<n;r++){ const f = M[r][c]/d; if (f) for (let k=c;k<=n;k++) M[r][k] -= f*M[c][k]; } }
      const dlt = new Float64Array(n); for (let r=n-1;r>=0;r--){ let t = M[r][n]; for (let k=r+1;k<n;k++) t -= M[r][k]*dlt[k]; dlt[r] = t/(M[r][r] || 1e-12); }
      const pn = clamp(p.map((v, k) => v + dlt[k])), e = sse(pn);
      if (isFinite(e) && e < cur) { const rel = (cur - e)/(cur || 1); p = pn; cur = e; lam = Math.max(1e-9, lam/3); improved = true; if (rel < 1e-9) it = 1e9; }
      else lam *= 4;
    }
    if (!improved) break;
  }
  return {p, sse: cur, model: x => model(p, x)};
}
/* a peak that tails: an exponentially modified Gaussian (Grushka 1972; Kalambet et al. 2011, J. Chemometrics 25:352), q = [area, mu, s, tau].
   erfcx(z) = exp(z²)·erfc(z) keeps it from overflowing when the tail is short; the rational form is accurate to about 1e-7 */
const erfcxPos = z => { const t = 1/(1 + 0.5*z); return t*Math.exp(-1.26551223 + t*(1.00002368 + t*(0.37409196 + t*(0.09678418 + t*(-0.18628806 + t*(0.27886807 + t*(-1.13520398 + t*(1.48851587 + t*(-0.82215223 + t*0.17087277))))))))); };
const emg = (x, A, mu, s, tau) => { const d = (x - mu)/s, z = (s/tau - d)/Math.SQRT2, g = Math.exp(-0.5*d*d);
  return z >= 0 ? A/(2*tau)*g*erfcxPos(z) : A/(2*tau)*(2*Math.exp(0.5*(s/tau)**2 - (x - mu)/tau) - g*erfcxPos(-z)); };
/* least-squares fit of a sum of tailing peaks, with numerical slopes. null when it does not settle, so the caller keeps the Gaussian fit */
function fitTails(xs, ys, p, lo, hi, smin){
  p = p.slice(); const n = p.length, m = xs.length, smax = hi - lo, tmin = smin*0.1, model = (q, x) => { let v = 0; for (let k = 0; k < n; k += 4) v += emg(x, q[k], q[k+1], q[k+2], q[k+3]); return v; };
  const sse = q => { let t = 0; for (let i = 0; i < m; i++) { const e = ys[i] - model(q, xs[i]); t += e*e; } return t; };
  const clamp = q => { for (let k = 0; k < n; k += 4) { q[k] = Math.max(0, q[k]); q[k+1] = Math.min(hi, Math.max(lo, q[k+1])); q[k+2] = Math.min(smax, Math.max(smin, q[k+2])); q[k+3] = Math.min(smax, Math.max(tmin, q[k+3])); } return q; };
  let lam = 1e-3, cur = sse(clamp(p));
  for (let it = 0; it < 120; it++) {
    const A = Array.from({length: n}, () => new Float64Array(n)), g = new Float64Array(n), J = new Float64Array(n), h = p.map((v, k) => Math.max(Math.abs(v), k % 4 ? smin : 1e-6)*1e-5);
    for (let i = 0; i < m; i++) { const x = xs[i]; let f = 0;
      for (let k = 0; k < n; k += 4) { const q = [p[k], p[k+1], p[k+2], p[k+3]], f0 = emg(x, ...q); f += f0; for (let j = 0; j < 4; j++) { const u = q.slice(); u[j] += h[k+j]; J[k+j] = (emg(x, ...u) - f0)/h[k+j]; } }
      const e = ys[i] - f; for (let a = 0; a < n; a++) { g[a] += J[a]*e; for (let b = a; b < n; b++) A[a][b] += J[a]*J[b]; } }
    for (let a = 0; a < n; a++) for (let b = 0; b < a; b++) A[a][b] = A[b][a];
    let ok = false;
    for (let tries = 0; tries < 10 && !ok; tries++) {
      const M = A.map((row, a) => { const q = Array.from(row); q[a] += lam*(row[a] || 1e-12); q.push(g[a]); return q; });
      for (let c = 0; c < n; c++) { let v = c; for (let q = c + 1; q < n; q++) if (Math.abs(M[q][c]) > Math.abs(M[v][c])) v = q; [M[c], M[v]] = [M[v], M[c]]; const d = M[c][c] || 1e-12; for (let q = c + 1; q < n; q++) { const f = M[q][c]/d; if (f) for (let k = c; k <= n; k++) M[q][k] -= f*M[c][k]; } }
      const dl = new Float64Array(n); for (let q = n - 1; q >= 0; q--) { let t = M[q][n]; for (let k = q + 1; k < n; k++) t -= M[q][k]*dl[k]; dl[q] = t/(M[q][q] || 1e-12); }
      const pn = clamp(p.map((v, k) => v + dl[k])), e = sse(pn);
      if (isFinite(e) && e < cur) { const rel = (cur - e)/(cur || 1); p = pn; cur = e; lam = Math.max(1e-9, lam/3); ok = true; if (rel < 1e-9) it = 1e9; } else lam *= 4; }
    if (!ok) break;
  }
  /* a width or tail that ran to the size of the whole region is not a peak */
  for (let k = 0; k < n; k += 4) if (!(p[k] >= 0) || p[k+2] > 0.95*smax || p[k+3] > 0.95*smax) return null;
  return {p, sse: cur, model: x => model(p, x)};
}
/* Regions that touch or overlap are fit together: one baseline across the whole group, one Gaussian per region */
function gaussRows(uv, regs){
  const {xs, ys} = uv, out = []; if (!regs.length || xs.length < 8) return out;
  const tol = (xs[xs.length-1] - xs[0])*0.01, clusters = [];
  regs.forEach(r => { const a = Math.min(r.a, r.b), b = Math.max(r.a, r.b), c = clusters[clusters.length-1];
    if (c && a <= c.b + tol) { c.regs.push(r); c.b = Math.max(c.b, b); } else clusters.push({a, b, regs: [r]}); });
  const rng = (arrMax(ys) - arrMin(ys)) || 1, tolWalk = rng*0.003, w = Math.max(1, Math.round(xs.length*0.002));
  const walk = (i, d) => footWalk(ys, i, d, w, tolWalk, xs.length);
  clusters.forEach(c => {
    const i0 = Math.max(0, lowerBound(xs, c.a)), i1 = Math.min(xs.length - 1, lowerBound(xs, c.b)); if (i1 - i0 < 6) return;
    const il = walk(i0, -1), ir = walk(i1, 1);
    const xa = xs[i0], xb = xs[i1], base = opt.intBase === 'zero' ? () => 0 : x => ys[il] + (ys[ir] - ys[il])*(x - xs[il])/((xs[ir] - xs[il]) || 1);
    const st = Math.max(1, Math.floor((i1 - i0)/800)), fx = [], fy = [];
    for (let i=i0;i<=i1;i+=st){ fx.push(xs[i]); fy.push(ys[i] - base(xs[i])); }
    const dx = (xb - xa)/Math.max(1, fx.length - 1);
    const init = c.regs.map(r => { const a = Math.min(r.a, r.b), b = Math.max(r.a, r.b); let im = -1;
      for (let j=0;j<fx.length;j++) if (fx[j] >= a && fx[j] <= b && (im < 0 || fy[j] > fy[im])) im = j;
      if (im < 0) return null; const h = Math.max(fy[im], 1e-6); let l = im, rr = im;
      while (l > 0 && fx[l] > a && fy[l] > h/2) l--; while (rr < fx.length - 1 && fx[rr] < b && fy[rr] > h/2) rr++;
      return {h, mu: fx[im], s: Math.max(dx*2, (fx[rr] - fx[l])/2.3548), reg: r}; }).filter(Boolean);
    if (!init.length) return;
    const fit = fitGaussians(fx, fy, init.flatMap(g => [g.h, g.mu, g.s]), xa, xb, dx*1.5);
    if (opt.intMethod === 'tail') {
      /* start from the Gaussian fit, with part of each width moved into the tail; keep the Gaussian when the tailing fit is no better or does not settle */
      const gz = init.map((g, j) => ({H: fit.p[3*j], mu: fit.p[3*j+1], s: fit.p[3*j+2]})), tf = fitTails(fx, fy, gz.flatMap(q => [q.H*q.s*Math.sqrt(2*Math.PI), q.mu - 0.4*q.s, q.s*0.8, q.s*0.5]), xa, xb, dx*1.5);
      if (tf && tf.sse < fit.sse) {
        const m0 = fy.reduce((t, v) => t + v, 0)/fy.length, st0 = fy.reduce((t, v) => t + (v - m0)*(v - m0), 0), cl = {a: xa, b: xb, base, model: tf.model, key: xa.toFixed(4) + ':' + xb.toFixed(4)};
        init.forEach((g, j) => { const [A, mu, sg, tau] = tf.p.slice(4*j, 4*j + 4), shape = x => emg(x, A, mu, sg, tau), a0 = mu - 4*sg, b0 = mu + 4*sg + 8*tau; let ax = mu, H = -1;
          for (let k = 0; k <= 600; k++) { const x = mu - 2*sg + (4*sg + 2*tau)*k/600, v = shape(x); if (v > H) { H = v; ax = x; } }
          out.push({reg: g.reg, a: Math.min(g.reg.a, g.reg.b), b: Math.max(g.reg.a, g.reg.b), gauss: {H, mu, s: sg, tau, shape, lo: a0, hi: b0}, base, cl, area: A, apex: ax, apexY: base(ax) + H, height: H, fwhm: null, r2: st0 > 0 ? 1 - tf.sse/st0 : null}); });
        return;
      }
    }
    const mean = fy.reduce((t, v) => t + v, 0)/fy.length, sst = fy.reduce((t, v) => t + (v - mean)*(v - mean), 0), r2v = sst > 0 ? 1 - fit.sse/sst : null;
    const cl = {a: xa, b: xb, base, model: fit.model, key: xa.toFixed(4) + ':' + xb.toFixed(4)};
    init.forEach((g, j) => { const H = fit.p[3*j], mu = fit.p[3*j+1], sg = fit.p[3*j+2];
      out.push({reg: g.reg, a: Math.min(g.reg.a, g.reg.b), b: Math.max(g.reg.a, g.reg.b), gauss: {H, mu, s: sg}, base, cl, area: H*sg*Math.sqrt(2*Math.PI), apex: mu, apexY: base(mu) + H, height: H, fwhm: 2.3548*sg, r2: r2v}); });
  });
  return out.sort((p, q) => p.apex - q.apex);
}
/* the processed trace of the whole run (smoothing and baseline over all of it), so areas, shading and the drawn trace agree whatever the zoom */
let procMemo = new WeakMap();
const procFull = run => { const cv = uvOf(run), k = `${opt.smooth}|${opt.baseline}|${cv.xs.length}|${cv.xs[0]}`, m = procMemo.get(cv.ys); if (m && m.k === k && m.xs === cv.xs) return m.q; const q = processXY(cv.xs, cv.ys, -Infinity, Infinity, false, 1); procMemo.set(cv.ys, {k, xs: cv.xs, q}); return q; };
const windowXY = (q, lo, hi) => { const i0 = lowerBound(q.xs, lo); let i1 = q.xs.length; while (i1 > i0 && q.xs[i1-1] > hi) i1--; return {xs: q.xs.slice(i0, i1), ys: q.ys.slice(i0, i1)}; };
/* the Gaussian fit depends only on the trace, the regions and the baseline rule, so a workflow that draws a run several times per update fits it once (#769) */
let gaussMemo = new WeakMap();
const gaussRowsMemo = (uv, regs) => { const k = `${opt.intMethod}|${opt.intBase}|${uv.xs.length}|${uv.xs[0]}|${uv.xs[uv.xs.length-1]}|${regs.map(r => r.a + ':' + r.b).join(',')}`; let m = gaussMemo.get(uv.ys);
  if (!m || m.k !== k || m.xs !== uv.xs) { m = {k, xs: uv.xs, rows: gaussRows(uv, regs).map(r => Object.assign({}, r, {reg: regs.indexOf(r.reg)}))}; gaussMemo.set(uv.ys, m); }
  return m.rows.map(r => Object.assign({}, r, {reg: regs[r.reg]})); };
/* peak areas read the recorded trace, like pool areas: the figure's smoothing and baseline change the picture only; integration has its own baseline (opt.intBase) */
function integRows(run){
  const uv = uvOf(run);
  let rows = [];
  const regs = (run.integ || []).slice().sort((p, q) => p.a - q.a);
  if (opt.intMethod === 'gauss' || opt.intMethod === 'tail') rows = gaussRowsMemo(uv, regs);
  else regs.forEach(reg => { const r = integrateRegion(uv.xs, uv.ys, reg.a, reg.b, opt.intBase); if (r) rows.push(Object.assign(r, {reg})); });
  const shapeBases = new Map();
  if (regs.length && uv.xs.length >= 4) {
    const {xs, ys} = uv, tol = (xs[xs.length - 1] - xs[0]) * 0.01, clusters = [];
    regs.forEach(r => { const a = Math.min(r.a, r.b), b = Math.max(r.a, r.b), c = clusters[clusters.length - 1];
      if (c && a <= c.b + tol) { c.regs.push(r); c.b = Math.max(c.b, b); } else clusters.push({a, b, regs: [r]}); });
    const rng = (arrMax(ys) - arrMin(ys)) || 1, tolWalk = rng * 0.003, w = Math.max(1, Math.round(xs.length * 0.002));
    clusters.forEach(c => {
      const i0 = Math.max(0, lowerBound(xs, c.a)), i1 = Math.min(xs.length - 1, lowerBound(xs, c.b)), maxSt = Math.max(10, i1 - i0);
      const walk = (i, d) => footWalk(ys, i, d, w, tolWalk, maxSt);
      const il = walk(i0, -1), ir = walk(i1, 1);
      const cb = opt.intBase === 'zero' ? () => 0 : x => ys[il] + (ys[ir] - ys[il]) * (x - xs[il]) / ((xs[ir] - xs[il]) || 1);
      c.regs.forEach(r => shapeBases.set(r, cb));
    });
  }
  const tot = rows.reduce((t, r) => t + Math.max(0, r.area), 0), ySpan = Math.max(1e-12, arrMax(uv.ys) - arrMin(uv.ys));
  const fit = isSec(run) ? secFit(secCalFor(run)) : null;
  const pr = run.shade ? poolRows(run) : null, bl = pr ? poolBlocks(run) : [], kk = pr && pr.k > 0 ? pr.k : 1;
  rows.forEach((r, k) => {
    if (Math.abs(r.height) < 1e-9*ySpan) r.height = 0;
    const cl = r.xs && r.ys ? {xs: r.xs, ys: r.ys} : clipXY(uv.xs, uv.ys, r.a, r.b);
    const sh = peakShapeMetrics(cl.xs, cl.ys, shapeBases.get(r.reg) || r.base || (() => 0));
    r.fwhm = sh.fwhm; r.as = sh.as; r.tf = sh.tf; r.empApex = sh.empApex;
    r.plates = r.fwhm != null && r.fwhm > 0 && r.apex > 0 ? Math.round(5.545 * (r.apex / r.fwhm) ** 2) : null;
    r.name = 'P' + (k+1); r.pct = tot > 0 && r.area >= 0 ? 100*r.area/tot : null; const inP = bl.some(b => (r.apex >= b.a && r.apex <= b.b) || Math.min(r.b, b.b) - Math.max(r.a, b.a) > 1e-6), pk = inP ? kk : 1, m = r.area > 0 ? massOf(r.area, run) : null; r.mg = inP && m == null && pr && pr.measured && pr.area > 0 && r.area >= 0 && pr.mg >= 0 ? pr.mg*r.area/pr.area : m == null ? null : m*pk; r.scaled = pk !== 1 || (m == null && r.mg != null); if (fit) r.sec = secInfo(fit, r.apex, run); r.theoMass = theoPeakMass(r.area, run); const ndPeakMg = inP && pr && pr.measured && pr.area > 0 && pr.mg != null && r.area >= 0 && pr.mg >= 0 ? pr.mg*r.area/pr.area : null; r.ndMass = r.ndMass != null ? r.ndMass : (ndPeakMg != null ? ndPeakMg*1000 : null);
  });
  if (fit && fit.mw && rows.length > 1) {
    const bp = secByproductsFor(run);
    if (bp) rows.forEach(r => { if (r.sec && !r.sec.void && r.sec.mw != null) { const m = matchSecByproduct(r.sec.mw, bp); if (m) r.sec.byproduct = m; } });
  }
  rows.forEach((r, k) => { const p = k > 0 ? rows[k - 1] : null; r.rs = p && p.fwhm != null && r.fwhm != null && (p.fwhm + r.fwhm) > 0 && r.apex > p.apex ? 1.177 * (r.apex - p.apex) / (p.fwhm + r.fwhm) : null; });
  return rows;
}
/* where a pool's measured concentration comes from: typed on the run card, the Concentrate step after the column, or NanoDrop readings marked Final */
function poolVolMl(run){ if (!run) return null; const uv = uvOf(run), xs = uv.xs, B = poolBlocks(run); if (!B.length) return null;
  const a = B[0].a, b = B[B.length - 1].b; if (xs.length < 2 || !(b > a) || b <= xs[0] || a >= xs[xs.length - 1]) return null;
  const vol = B.reduce((t, k) => t + k.b - k.a, 0); return xUnit(run) === 'min' ? (uvFlow(run) > 0 ? vol*uvFlow(run) : null) : volMl(vol, run); }
function poolMeas(run){ const b = prep.btw && prep.btw[run.id], bv = b ? numOr(b.vOut, null) : null, hasNdf = numOr(run.ndFinalVol, null) != null;
  const F = ndFinalOf(run), st = F.length ? ndStats(F) : null, fv = hasNdf ? numOr(run.ndFinalVol, null) : bv;
  if (b) {
    const how = b.how || 'conc';
    if (st && st.m >= 0) return {c: st.m, v: fv, vMl: hasNdf ? fv : volMl(fv, run), src: 'btw', nd: st, how};
    const bc = numOr(b.conc, null); if (bc !== null && bc >= 0) return {c: bc, v: bv, vMl: volMl(bv, run), src: 'btw', how};
    const ssP = typeof ndSamples === 'undefined' ? [] : ndSamples.filter(s => s.runId === run.id && s.stage !== 'conc' && s.stage !== 'final' && s.kind !== 'nucleic' && !ndCrude(s, run));
    const stP = ssP.length ? ndStats(ssP) : null, pv = numOr(run.ndVol, 0) > 0 ? +run.ndVol : poolVolMl(run);
    if (stP && stP.m >= 0 && (how !== 'conc' || (bv > 0 && pv > 0 && Math.abs(volMl(bv, run) - pv) <= 0.05*pv))) return {c: stP.m, v: bv ?? pv, vMl: bv != null ? volMl(bv, run) : pv, src: 'btw', nd: stP, how, poolFallback: true};
  }
  const pc = numOr(run.poolConc, null); if (pc !== null && pc >= 0) { const v = numOr(run.poolFinalVol, null); return {c: pc, v, vMl: v, src: 'card'}; }
  if (st && st.m >= 0) return fv !== null && fv >= 0 ? {c: st.m, v: fv, vMl: hasNdf ? fv : volMl(fv, run), src: 'nd', nd: st} : {c: null, v: null, vMl: null, src: null, nd: st};
  return {c: null, v: null, vMl: null, src: null}; }
/* NanoDrop readings of the concentrated sample after a column */
const ndFinalOf = run => { if (typeof ndSamples === 'undefined') return []; ndSyncHide(); return ndSamples.filter(x => x.runId === run.id && (x.stage === 'conc' || x.stage === 'final') && x.kind !== 'nucleic' && !x.hide && !ndCrude(x, run)); };
/* older projects stored a Concentrated step's readings as final: move them to the step */
function ndMigrate(){ const runIds = new Set(runs.map(r => r.id)); ndSamples.forEach(x => { if (x.stage === 'final' && (runIds.has(x.runId) || (prep.btw && prep.btw[x.runId]))) x.stage = 'conc'; }); }
/* a reading typed on the run card: with a volume after concentrating it is the Concentrated step after the column, which shows in the timeline */
function measToStep(r){ const b = prep.btw && prep.btw[r.id], c = numOr(r.poolConc, 0), v = numOr(r.poolFinalVol, 0), p = poolRows(Object.assign({}, r, {poolConc: '', poolFinalVol: ''})), pv = p && xUnit(r) !== 'min' ? p.volMl : 0;
  const conc = v > 0 && !(pv > 0 && Math.abs(v - pv) < 0.05*pv); if (!b && !conc) return;
  const vu = x => xUnit(r) !== 'µL' || numOr(x, null) === null ? x : String(+(numOr(x, 0)*1000).toPrecision(12));
  prep.btw = prep.btw || {}; prep.btw[r.id] = Object.assign({how: 'conc'}, b, {conc: 'poolConc' in r ? r.poolConc : (b && b.conc) ?? '', vOut: 'poolFinalVol' in r ? vu(r.poolFinalVol) : (b && b.vOut) ?? ''}); delete r.poolConc; delete r.poolFinalVol; if (typeof renderSteps === 'function') renderSteps(); }
/* pooled UV uses the same baseline choice as the peak regions: a line across each pooled block, or 0 mAU */
const poolStatMemo = new WeakMap();
function poolRows(run){
  const uv = uvOf(run), xs = uv.xs, ys = uv.ys, B = poolBlocks(run); if (!B.length) return null;
  const a = B[0].a, b = B[B.length - 1].b, ia = Math.max(0, lowerBound(xs, a)), ib = Math.min(xs.length - 1, lowerBound(xs, b)); if (xs.length < 2 || !(b > a) || b <= xs[0] || a >= xs[xs.length - 1]) return null;
  /* baseline: zero, or a line between the outer cluster feet outside the pool; a pool ending on a flank or valley walks past the peak cluster (#2012) */
  let st = poolStatMemo.get(ys);
  if (!st || st.n !== ys.length || st.y0 !== ys[0] || st.ym !== ys[ys.length >> 1]) {
    const rng0 = (arrMax(ys) - arrMin(ys)) || 1, step = Math.max(1, ys.length >> 11), m = Math.ceil(ys.length/step), sy = new Float64Array(m);
    for (let i = 0, k = 0; i < ys.length; i += step) sy[k++] = ys[i];
    sy.sort(); st = {n: ys.length, y0: ys[0], ym: ys[ys.length >> 1], rng: rng0, bFloor: sy[Math.floor(m*0.05)] ?? sy[0] ?? 0}; poolStatMemo.set(ys, st);
  }
  const rng = st.rng, bFloor = st.bFloor, tol = rng*0.003, w = Math.max(1, Math.round(xs.length*0.002));
  const walk = (i, d) => { let f = footWalk(ys, i, d, w, tol, xs.length);
    for (let pass = 0; pass < 3 && ys[f] - bFloor > 0.05*rng; pass++) { let n = f, pk = f;
      while (n + d*w >= 0 && n + d*w < ys.length) { n += d*w; if (ys[n] > ys[pk]) pk = n; else if (ys[pk] - ys[n] > tol) break; }
      if (n === f || !(ys[pk] >= ys[f])) break; const f2 = footWalk(ys, n, d, w, tol, xs.length); if (ys[f2] < ys[f] - tol) f = f2; else break; }
    return f; };
  const il = walk(ia, -1), ir = walk(ib, 1), base = opt.intBase === 'zero' ? () => 0 : x => ys[il] + (ys[ir] - ys[il])*(x - xs[il])/((xs[ir] - xs[il]) || 1);
  /* signed area: a stretch below the baseline takes area away, as in a region (#770); the baseline stays the outward walk */
  let area = 0; B.forEach(k => { const q = clipXY(xs, ys, k.a, k.b); area += trapArea(q.xs, q.ys, base); });
  const vol = B.reduce((t, k) => t + k.b - k.a, 0), volM = xUnit(run) === 'min' ? (uvFlow(run) > 0 ? vol*uvFlow(run) : null) : volMl(vol, run), areaM = xUnit(run) === 'min' ? (uvFlow(run) > 0 ? area*uvFlow(run) : null) : volMl(area, run), mgA = area > 0 ? massOf(area, run) : null, ms = poolMeas(run), pc = ms.c, fv = ms.v, mv = ms.vMl !== null && ms.vMl >= 0 ? ms.vMl : (volM || 0), btwNeedsVol = ms.src === 'btw';
  /* a NanoDrop reading of the pool, often after it was concentrated, beats the estimate from the UV area; its volume is the one measured */
  /* a reading on the Concentrated step needs the volume after concentrating, never the pool volume */
  const meas = pc !== null && mv > 0 && !(btwNeedsVol && !(fv > 0)), mg = meas ? pc*mv : mgA;
  return {label: (s0 => isPlate(run) ? s0.toUpperCase() : s0)(String(run.shade || '').trim()).replace(/\s*-\s*/g, '–'), a, b, vol, area, mg, mgArea: mgA, measured: meas, conc: pc !== null && pc >= 0 ? pc : null, measVol: meas ? mv : null, concentrated: meas && fv > 0, src: meas ? ms.src : null,
    volMl: volM, areaMl: areaM, measVolRaw: meas ? (fv !== null && fv >= 0 ? fv : vol) : null, k: meas && mgA > 0 ? mg/mgA : null};
}
function autoIntegrate(run){
  const {xs, ys} = run.delimiter === ';' || (xUnit(run) === 'min' && !(uvFlow(run) > 0)) ? procFull(run) : runUV(Object.assign({}, run, {crop: '', xmin: '', xmax: ''})), n = ys.length; if (n < 10) return 0;
  const mn = arrMin(ys), range = arrMax(ys) - mn; if (!(range > 0)) return 0;
  const dn = []; for (let i=1;i<n;i++) dn.push(Math.abs(ys[i] - ys[i-1])); dn.sort((p, q) => p - q); const nsd = (dn[dn.length >> 1] || 0)*1.4826/Math.SQRT2;
  const sec = isSec(run), thr = Math.max(10*nsd, range*(sec ? Math.min(numOr(opt.intProm, 5), 2) : numOr(opt.intProm, 5))/100), w = Math.max(2, Math.round(n*0.004)), span = Math.max(10, Math.round(n*0.15));
  const pk = [], plat = new Map();
  for (let i=w;i<n-w;i++){
    const v = ys[i]; if (!(v > ys[i-1])) continue;
    let j = i; while (j + 1 < n && ys[j + 1] === v) j++;
    const i0 = i; i = j; if (j >= n - 1 || !(v > ys[j + 1])) continue;
    let ok = true; for (let k=i0-w;k<=Math.min(n-1,j+w);k++) if (ys[k] > v) { ok = false; break; } if (!ok) continue;
    let mL = v; for (let k=i0-1;k>=Math.max(0,i0-span);k--){ if (ys[k] > v) break; if (ys[k] < mL) mL = ys[k]; }
    let mR = v; for (let k=j+1;k<=Math.min(n-1,j+span);k++){ if (ys[k] > v) break; if (ys[k] < mR) mR = ys[k]; }
    if (v - Math.max(mL, mR) >= thr) { const mid = Math.floor((i0 + j) / 2); plat.set(mid, [i0, j]); pk.push(mid); }
  }
  let d2 = null; const shSet = new Set();
  /* SEC: a shoulder (a dimer on a tetramer, say) has no peak of its own, only a dip in curvature on the flank of a bigger peak */
  if (sec && pk.length) { const sw = Math.max(3, Math.round(n*0.006)), sm = sgSmooth(ys, 2*sw + 1); d2 = new Float64Array(n);
    for (let i=sw;i<n-sw;i++) d2[i] = sm[i-sw] - 2*sm[i] + sm[i+sw];
    const d2n = (() => { const a = Array.from(d2).map(Math.abs).sort((p, q) => p - q); return a[a.length >> 1] || 1e-9; })();
    const extra = [];
    for (let i=sw+1;i<n-sw-1;i++){ if (!(d2[i] < d2[i-1] && d2[i] <= d2[i+1]) || -d2[i] < 6*d2n || ys[i] - mn < thr) continue;
      let lm = true; for (let k=Math.max(sw,i-sw);k<=Math.min(n-sw-1,i+sw);k++) if (d2[k] < d2[i]) { lm = false; break; } if (!lm) continue;
      if (pk.some(j => { const e = plat.get(j); return e ? i > e[0] - 3*sw && i < e[1] + 3*sw : Math.abs(j - i) < 3*sw; }) || extra.some(j => Math.abs(j - i) < 3*sw)) continue;
      const near = pk.filter(j => Math.abs(j - i) < span).sort((p, q) => Math.abs(p - i) - Math.abs(q - i))[0]; if (near === undefined || ys[near] < 1.3*ys[i]) continue;
      let sep = false; for (let k=Math.max(sw,Math.min(i,near));k<=Math.min(n-sw-1,Math.max(i,near));k++) if (d2[k] > 0.25*d2[i]) { sep = true; break; } if (!sep) continue;
      extra.push(i); }
    extra.forEach(i => { shSet.add(i); pk.push(i); }); pk.sort((p, q) => p - q); }
  const by = n > 500 ? sgSmooth(ys, 9) : ys, d = []; for (let i=1;i<n;i+=Math.max(1, Math.floor(n/2000))) d.push(Math.abs(ys[i] - ys[i-1])); d.sort((p,q)=>p-q);
  const noise = (d[Math.floor(d.length/2)] || 0)*4;
  const bound = (i, dir, stop) => { let j = i, m = i;
    for (;;) { const nj = j + dir; if (nj < 0 || nj >= n || (stop !== undefined && (dir < 0 ? nj <= stop : nj >= stop))) break; j = nj;
      if (by[j] < by[m]) m = j; const hgt = by[i] - by[m];
      if (by[j] - by[m] > Math.max(noise, 0.03*hgt, 0.001*range)) break; /* the 0.1% floor stops a noise-free trace ending its region on the smoothed apex's last-digit wobble */ if (by[m] - mn <= 0.01*range) break; }
    return m; };
  const regs = pk.map((i, k) => { const [pL, pR] = plat.get(i) || [i, i], prevR = k > 0 ? (plat.get(pk[k-1]) || [0, pk[k-1]])[1] : undefined, nextL = k < pk.length-1 ? (plat.get(pk[k+1]) || [pk[k+1]])[0] : undefined, l = bound(pL, -1, prevR), r = bound(pR, 1, nextL); return {i, l, r, l0: l, r0: r, sh: shSet.has(i)}; });
  for (let k=1;k<regs.length;k++) {
    let m = regs[k-1].i; for (let j=regs[k-1].i;j<=regs[k].i;j++) if (ys[j] < ys[m]) m = j;
    if ((regs[k].sh || regs[k-1].sh) && (m === regs[k-1].i || m === regs[k].i) && d2) {
      /* split shoulder from its parent at the inflection point (local max of d2) and preserve the shoulder's outer foot */
      let dm = Math.floor((regs[k-1].i + regs[k].i) / 2);
      if (regs[k].i - regs[k-1].i > 2) { dm = regs[k-1].i + 1; for (let j=regs[k-1].i+1;j<regs[k].i;j++) if (d2[j] > d2[dm]) dm = j; }
      m = dm;
      if (regs[k].sh) regs[k].r = Math.max(regs[k].r, regs[k].r0);
      if (regs[k-1].sh) regs[k-1].l = Math.min(regs[k-1].l, regs[k-1].l0);
    }
    /* overlapping regions, or neighbours whose valley never returns near baseline, share the valley as their boundary */
    if (regs[k].l < regs[k-1].r || ys[m] - mn > 0.05*range) { regs[k-1].r = m; regs[k].l = m; }
  }
  const uv = uvOf(run), cand = regs.filter(g => g.r - g.l > 3), keep = [];
  const mergeDrop = (g, prev, next) => {
    const tP = prev && (g.sh || Math.abs(g.l - prev.r) <= 1), tN = next && (g.sh || Math.abs(next.l - g.r) <= 1);
    if (tP && (!tN || ys[prev.i] >= ys[next.i])) prev.r = Math.max(prev.r, g.r);
    else if (tN) next.l = Math.min(next.l, g.l);
  };
  for (let k=0;k<cand.length;k++) {
    const g = cand[k];
    if (opt.intMethod === 'trap') {
      const ir = integrateRegion(uv.xs, uv.ys, xs[g.l], xs[g.r], opt.intBase) || integrateRegion(xs, ys, xs[g.l], xs[g.r], opt.intBase);
      if (!ir || !(ir.area > 0) || !(ir.apex > ir.a + 1e-9 && ir.apex < ir.b - 1e-9)) { mergeDrop(g, keep[keep.length - 1], cand[k + 1]); continue; }
    }
    keep.push(g);
  }
  const manual = (run.integ || []).filter(r => !r.auto), cap = keep.slice(0, 12);
  let autoRegs = cap.map(g => ({a: xs[g.l], b: xs[g.r], auto: true}));
  run.integ = manual.concat(autoRegs);
  if ((opt.intMethod === 'gauss' || opt.intMethod === 'tail') && cap.length) {
    const dead = new Set(integRows(run).filter(r => r.reg && r.reg.auto && !(r.area > 0)).map(r => r.reg));
    if (dead.size) {
      const keep2 = [];
      for (let k=0;k<cap.length;k++) {
        if (dead.has(autoRegs[k])) { mergeDrop(cap[k], keep2[keep2.length - 1], cap[k + 1]); continue; }
        keep2.push(cap[k]);
      }
      autoRegs = keep2.map(g => ({a: xs[g.l], b: xs[g.r], auto: true}));
      run.integ = manual.concat(autoRegs);
      return keep2.length;
    }
  }
  return cap.length;
}

