/* ---------- gels ---------- */
const MARKER_RE = /^(m|mw|ladder|marker|std|kda)$/i;
const gelLabels = g => { const a = String(g.labels || '').split(',').map(s => s.trim()), n = Math.max(1, Math.min(40, Math.round(+g.nLanes) || a.length));
  while (a.length < n) a.push(''); return a.slice(0, n); };
const ladderVals = g => String(g.ladder || '').split(/[,;\s]+/).map(Number).filter(v => isFinite(v) && v > 0);
function laneAssign(g, i){
  const a = g.assign && g.assign[i];
  if (a !== undefined && a !== null) {
    if (a === 'marker' || a === '' || PREP_LANE.includes(a) || isManId(a) || runs.some(r => r.id === a)) return a;
    if (typeof a === 'string' && a.includes(':')) { const rid = a.split(':')[0]; if (runs.some(r => r.id === rid)) return rid; }
    return '';
  }
  if (MARKER_RE.test(gelLabels(g)[i] || '')) return 'marker';
  const pa = prepAuto(g)[i]; if (pa) return pa;
  const m = autoAssign(g)[i]; if (m) return m;
  return runs.some(r => r.id === g.runId) || PREP_LANE.includes(g.runId) || isManId(g.runId) ? g.runId : '';
}
/* lanes labeled with a fraction name (T3, B5 ...) go with the run that collected it, preferring a run where it was pooled.
   Lanes like Lysate, Load or FT go with the next matched lane to the right, and Pool goes with the matched lane to its left */
function autoAssign(g){
  const labs = gelLabels(g), dflt = labs[0] && /^m$/i.test(labs[0]) && labs.slice(1).every((t, k) => t === String(k + 1));
  const key = labs.join('|') + '#' + g.runId + '#' + runs.map(r => r.id + ':' + (r.shade || '') + ':' + r.fracs.length + ':' + (r.stepName || '') + ':' + r.name).join(',');
  if (g._auto && g._auto.key === key) return g._auto.map;
  const map = labs.map(() => null), amb = {}, why = labs.map(() => ''), cand = {};
  if (!dflt && runs.length) {
    const fr = runs.map(r => ({r, all: new Set(r.fracs.map(f => String(f.label || '').toUpperCase())), pool: poolLabelSet(r)}));
    /* a lane that names its step ("Q pool", "SEC load") belongs to that step, and pulls the gel's other lanes toward it */
    const GEN = /^(pool|pooled|load|loaded|ft|flow|through|flowthrough|lysate|lys|sup|supernatant|pellet|pel|conc|concentrated|final|wash|elution|elute|eluate|input|before|after|pre|post|cleaved|uncleaved|ladder|marker|m|ml|step|ff|fraction|fractions|peak|human|protein|run|the|of|and|with|no|old|new|crude|soluble|insoluble|total|dialysis|dialyzed)$/i;
    const words = t => String(t || '').toLowerCase().split(/[^a-z0-9]+/).filter(w => w && /[a-z]/.test(w) && !/^\d/.test(w) && !GEN.test(w));
    /* each run answers to its file-name words, its typed title, and the usual short names for its step type */
    const ALIAS = {'IMAC': ['imac', 'histrap', 'nta'], 'Reverse IMAC': ['rimac', 'reverse', 'ortho', 'subtractive'], 'Anion exchange': ['aex', 'q', 'anion', 'iex'], 'Cation exchange': ['cex', 'sp', 'cation', 'iex'],
      'Size exclusion': ['sec', 'gf', 'superdex', 's200', 's75'], 'Heparin': ['hep', 'heparin'], 'Hydrophobic interaction': ['hic', 'phenyl'], 'Desalting': ['desalt', 'desalting'], 'Ion exchange': ['iex']};
    const nameWords = r => words(String(r.name).replace(/his[\s._-]*trap/ig, 'histrap'));
    const rw = runs.map(r => new Set([...nameWords(r), ...words(r.stepName), ...(ALIAS[guessStep(r)] || [])]));
    const ttl = runs.map(r => String(String(r.stepName || '').trim() || guessStep(r) || '').toLowerCase());
    const named = labs.map(l => { if (MARKER_RE.test(l)) return null; const L = ' ' + String(l).toLowerCase() + ' ';
      /* a full step title in the label ("Reverse IMAC FT", "Size exclusion") wins, longest first */
      const full = runs.map((r, k) => ttl[k] && L.includes(ttl[k]) ? {id: r.id, n: ttl[k].length} : null).filter(Boolean).sort((a, b) => b.n - a.n);
      if (full.length && (full.length === 1 || full[0].n > full[1].n)) return full[0].id;
      /* a word shared by several runs' names is settled by the step-type alias when only one run has it ("HisTrap pool" is the IMAC, not the reverse IMAC) */
      const hit = new Set(); words(String(l).replace(/his[\s._-]*trap/ig, 'histrap')).forEach(w => { let who = runs.filter((r, k) => rw[k].has(w)); if (who.length > 1) { const al = who.filter(r => (ALIAS[guessStep(r)] || []).includes(w)); if (al.length === 1) who = al; } if (who.length === 1) hit.add(who[0].id); }); return hit.size === 1 ? [...hit][0] : null; });
    const tally = {}; named.forEach(id => { if (id) tally[id] = (tally[id] || 0) + 1; }); const gelRun = Object.keys(tally).sort((a, b) => tally[b] - tally[a])[0] || null;
    const known = labs.map((l, i) => { if (MARKER_RE.test(l)) { why[i] = 'marker'; return null; } if (named[i]) { why[i] = 'named'; return named[i]; }
      const toks = String(l).toUpperCase().split(/\s*[-–]\s*|[\s_,;:/+]+/).map(t => parseFracTok(t).base).filter(Boolean); if (!toks.length) return null;
      let best = 0, who = [];
      fr.forEach(f => { let sc = 0; toks.forEach(t => { if (f.pool.has(t)) sc = Math.max(sc, 3); else if (f.all.has(t)) sc = Math.max(sc, 1); }); if (sc && f.r.id === gelRun) sc += 2.5; if (sc > best) { best = sc; who = [f.r.id]; } else if (sc && sc === best) who.push(f.r.id); });
      if (!best) { if (toks.some(t => FRAC_NAME_RE.test(t))) { why[i] = 'none'; return 'none'; } return null; }
      if (who.length === 1) { why[i] = 'frac'; return who[0]; }
      cand[i] = who.slice();
      if (who.includes(g.runId)) { why[i] = 'tie-run'; return g.runId; }
      amb[i] = who; why[i] = 'amb'; return 'amb'; });
    labs.forEach((l, i) => { if (known[i] && known[i] !== 'amb' && known[i] !== 'none') map[i] = known[i]; });
    const near = (i, dir) => { for (let j = i + dir; j >= 0 && j < labs.length; j += dir) { if (MARKER_RE.test(labs[j])) continue; if (map[j]) return map[j]; } return null; };
    /* a fraction found in more than one run goes with a neighbour only when the neighbour's run is one of them, else it stays unassigned and is flagged */
    for (let pass = 0, ch = true; ch && pass < labs.length; pass++) { ch = false;
      labs.forEach((l, i) => { if (known[i] !== 'amb' || map[i]) return; const c = [near(i, -1), near(i, 1)].find(x => x && amb[i].includes(x)); if (c) { map[i] = c; why[i] = 'tie-near'; ch = true; } }); }
    /* context lanes (Lysate, FT, Pool ...) take a neighbour's run. A fraction name that no run collected stays unassigned */
    labs.forEach((l, i) => { if (map[i] || known[i] || MARKER_RE.test(l)) return; const left = /^(pool|pooled|conc|concentrated|final|dialy|after|post)|\bpool(ed)?\b/i.test(String(l).trim());
      const c = left ? (near(i, -1) || near(i, 1)) : (near(i, 1) || near(i, -1)); if (c) { map[i] = c; why[i] = 'ctx'; } });
    labs.forEach((l, i) => { if (map[i] || known[i] !== 'amb') delete amb[i]; });
  } else if (!dflt) {
    labs.forEach((l, i) => { if (MARKER_RE.test(l)) { why[i] = 'marker'; return; }
      const toks = String(l).toUpperCase().split(/\s*[-–]\s*|[\s_,;:/+]+/).map(t => parseFracTok(t).base).filter(Boolean);
      if (toks.some(t => FRAC_NAME_RE.test(t))) why[i] = 'none'; });
  }
  g._auto = {key, map, amb, why, cand}; return map;
}
function laneTargetName(v){
  const r = runs.find(x => x.id === v); if (r) return r.name;
  const m = isManId(v) ? manSteps().find(x => x.id === v) : null;
  return PREP_NAME[v] || (m ? String(m.name || '').trim() || manDefName(m) || 'Other step' : (v === 'marker' ? 'Ladder' : 'Not shown with a run'));
}
function laneMatchInfo(g, i){
  const labs = gelLabels(g), l = labs[i] || '', a = laneAssign(g, i), raw = g.assign ? g.assign[i] : undefined;
  autoAssign(g);
  const au = g._auto || {}, why = (au.why || [])[i] || '', cd = (au.cand || {})[i];
  if (a === 'marker') return {state: 'marker', label: 'Ladder', amb: false, title: '', canConfirm: false};
  if (raw !== undefined && raw !== null) {
    if (a === '') return {state: 'none', label: 'Not shown with a run', amb: false, title: '', canConfirm: false};
    return {state: 'confirmed', label: 'Confirmed', amb: false, title: '', canConfirm: false};
  }
  if (why === 'none') return {state: 'unmatched', label: 'Unmatched', amb: true, title: `${l || 'Lane ' + (i + 1)} looks like a fraction name, but no loaded run collected it.`, canConfirm: false};
  if (prepAuto(g)[i] || why === 'named' || why === 'frac') return {state: 'matched', label: 'Matched', amb: false, title: '', canConfirm: false};
  if (cd && cd.length > 1) {
    const names = cd.map(laneTargetName).join(', ');
    const title = a ? `${l} is a fraction in ${cd.length} runs (${names}); ${laneTargetName(a)} was suggested. Confirm or pick another run.`
      : `${l} is a fraction in ${cd.length} runs (${names}). Pick the run it came from, or set the runs' pooled fractions.`;
    return {state: 'suggested', label: 'Suggested', amb: true, title, canConfirm: !!a};
  }
  const stepIds = [...runs.map(r => r.id), ...manSteps().map(m => m.id), ...(prep.cleave ? ['cleave'] : [])];
  if (a && !stepIds.includes(a)) stepIds.push(a);
  if (a && stepIds.length <= 1) return {state: 'matched', label: 'Matched', amb: false, title: '', canConfirm: false};
  if (a && stepIds.length > 1) {
    const names = stepIds.map(laneTargetName).join(', ');
    return {state: 'suggested', label: 'Suggested', amb: true, title: `${l || 'Lane ' + (i + 1)} was suggested for ${laneTargetName(a)} (candidates: ${names}). Confirm or pick another run.`, canConfirm: true};
  }
  return {state: '', label: '', amb: false, title: '', canConfirm: false};
}
function lanesFor(g, id){ return gelLabels(g).map((_, i) => i).filter(i => laneAssign(g, i) === id); }
function poolLabelSet(r){ return new Set([...shadeSet(r)].map(i => ((r.fracs[i] || {}).label || '').toUpperCase())); }
const poolDark = () => opt.palette === 'gray' ? '#333333' : lerpHex(/^#[0-9a-f]{6}$/i.test(opt.poolColor) ? opt.poolColor : '#E69F00', '#000000', 0.35);
const STAIN_CFG = {
  coomassie_r250: {name: 'Coomassie R-250',           lodNg: 10,  ldrMinNg: 10,  maxUg: 0.20, odOk: true,  minTrp: 0},
  coomassie_g250: {name: 'Colloidal Coomassie G-250', lodNg: 8,   ldrMinNg: 8,   maxUg: 0.50, odOk: true,  minTrp: 0},
  sypro_ruby:     {name: 'SYPRO Ruby / Fluorescent',  lodNg: 1,   ldrMinNg: 1,   maxUg: 1.00, odOk: false, minTrp: 0},
  stain_free:     {name: 'Stain-Free / TCE',          lodNg: 200, ldrMinNg: 200, maxUg: 2.00, odOk: false, minTrp: 2},
  silver:         {name: 'Silver Stain',              lodNg: 2,   ldrMinNg: 4,   maxUg: 0.06, odOk: true,  minTrp: 0},
  other:          {name: 'Other / Unspecified',       lodNg: null,ldrMinNg: null,maxUg: null, odOk: true,  minTrp: 0}
};
function srgbToLin255(v){
  const c = Math.max(0, Math.min(1, v / 255));
  return 255 * (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
}
function effGelSigMode(g){
  if (g && g.invert) return 'linear';
  if (g && (g.sigMode === 'od' || g.sigMode === 'linear')) return g.sigMode;
  const st = STAIN_CFG[g && g.stain] || STAIN_CFG.other;
  return st.odOk ? 'od' : 'linear';
}
const fracStatMemo = new WeakMap();
function localSpanInfo(xs, ys, a, b, mode){
  if (b < a) [a, b] = [b, a];
  let ia = Math.max(0, lowerBound(xs, a)), ib = Math.min(xs.length - 1, lowerBound(xs, b));
  if (mode === 'zero') return {il: ia, ir: ib, base: () => 0};
  let st = fracStatMemo.get(ys);
  if (!st || st.n !== ys.length || st.y0 !== ys[0] || st.ym !== ys[ys.length >> 1]) {
    const rng0 = (arrMax(ys) - arrMin(ys)) || 1, step = Math.max(1, ys.length >> 11), m = Math.ceil(ys.length/step), sy = new Float64Array(m);
    for (let i = 0, k = 0; i < ys.length; i += step) sy[k++] = ys[i];
    sy.sort(); st = {n: ys.length, y0: ys[0], ym: ys[ys.length >> 1], rng: rng0, bFloor: sy[Math.floor(m*0.05)] ?? sy[0] ?? 0}; fracStatMemo.set(ys, st);
  }
  const rng = st.rng, bFloor = st.bFloor, tol = rng*0.003, w = Math.max(1, Math.round(xs.length*0.002)), flatMax = Math.max(6, Math.round(xs.length*0.02/w));
  if (ib > ia && xs[ib] >= b && ys[ib - 1] < ys[ib] - tol) ib--;
  if (ia < ib && xs[ia] <= a && ys[ia + 1] < ys[ia] - tol) ia++;
  const walk0 = (i, d) => { let cur = i;
    for (let c = 0; c < ys.length; c++) { const f = footWalk(ys, cur, d, w, tol, flatMax);
      if (ys[f] < ys[cur] - 0.1*tol) { cur = f; continue; }
      let ok = true, n = cur; for (let k = 0; k < flatMax; k++) { n += d*w; if (n < 0 || n >= ys.length || ys[n] > ys[f] + tol) { ok = false; break; } }
      return {i: f, settled: ok}; }
    return {i: cur, settled: false}; };
  const walk = (i, d) => { let r = walk0(i, d), f = r.i;
    for (let pass = 0; !r.settled && pass < 3 && ys[f] - bFloor > 0.05*rng; pass++) { let n = f, pk = f;
      while (n + d*w >= 0 && n + d*w < ys.length) { n += d*w; if (ys[n] > ys[pk]) pk = n; else if (ys[pk] - ys[n] > tol) break; }
      if (n === f || !(ys[pk] >= ys[f])) break; const r2 = walk0(n, d); if (ys[r2.i] < ys[f] - tol) { f = r2.i; r = r2; } else break; }
    return f; };
  const il = walk(ia, -1), ir = walk(ib, 1);
  return {il, ir, base: x => ys[il] + (ys[ir] - ys[il])*(x - xs[il])/((xs[ir] - xs[il]) || 1)};
}
function fracSpanArea(run, a, b){
  const uv = run && typeof uvOf === 'function' ? uvOf(run) : null;
  if (!uv || !uv.xs || uv.xs.length < 2) return null;
  if (b < a) [a, b] = [b, a];
  const fc = clipXY(uv.xs, uv.ys, a, b); if (fc.xs.length < 2) return null;
  const regs = (run.integ || []).map(r => ({reg: r, a: Math.min(r.a, r.b), b: Math.max(r.a, r.b)})).filter(r => r.b > r.a).sort((p, q) => p.a - q.a);
  const regBase = r => {
    if ((opt.intMethod === 'gauss' || opt.intMethod === 'tail') && typeof gaussRowsMemo === 'function') {
      const gr = gaussRowsMemo(uv, regs.map(x => x.reg)).find(x => x.reg === r.reg);
      if (gr && gr.base) return gr.base;
    }
    const rc = clipXY(uv.xs, uv.ys, r.a, r.b);
    return rc.xs.length >= 2 ? intBaseOf(rc.xs, rc.ys, opt.intBase) : () => 0;
  };
  const enc = regs.find(r => r.a <= a + 1e-9 && r.b >= b - 1e-9);
  if (enc) return trapArea(fc.xs, fc.ys, regBase(enc));
  const ov = regs.filter(r => Math.min(b, r.b) - Math.max(a, r.a) > 1e-9);
  if (ov.length) {
    let cov = 0, cur = a;
    ov.forEach(r => { const s = Math.max(cur, r.a), e = Math.min(b, r.b); if (e > s) { cov += e - s; cur = e; } });
    if (cov >= (b - a) - 1e-6) {
      let sum = 0; cur = a;
      ov.forEach(r => { const s = Math.max(cur, r.a), e = Math.min(b, r.b); if (e > s + 1e-9) { const sc = clipXY(uv.xs, uv.ys, s, e); if (sc.xs.length >= 2) sum += trapArea(sc.xs, sc.ys, regBase(r)); cur = e; } });
      return sum;
    }
  }
  return trapArea(fc.xs, fc.ys, localSpanInfo(uv.xs, uv.ys, a, b, opt.intBase).base);
}
function gelLaneAuto(g, laneIdx){
  if (!g || laneAssign(g, laneIdx) === 'marker') return {autoFracMl: null, concMgMl: null, protSeq: ''};
  const F = protForms(), cx = laneCtx(g, laneIdx);
  const protSeq = F.length ? ((cx.post || !F[1]) ? F[0].seq : F[1].seq) : (cleanSeq(opt.protSeq) || (prep && prep.gb && constructModel() ? constructModel().protSeq : '') || '');
  const labs = gelLabels(g), lab = String(labs[laneIdx] || '').trim(), rawA = g.assign && g.assign[laneIdx], asg = laneAssign(g, laneIdx);
  let autoFracMl = null, concMgMl = null, r = runs.find(x => x.id === asg), colonSub = null;
  if (typeof rawA === 'string' && rawA.includes(':')) { const [rid, sub] = rawA.split(':'); if (!r) r = runs.find(x => x.id === rid); if (r && r.id === rid) colonSub = sub && sub.trim(); }
  const toMl = (dv, run) => !(dv > 0) ? null : xUnit(run) === 'min' ? (uvFlow(run) > 0 ? dv * uvFlow(run) : null) : volMl(dv, run);
  if (r) {
    if (colonSub != null) {
      const uv = uvOf(r); if (uv && uv.xs && uv.xs.length >= 2) {
        const fi = /^\d+$/.test(colonSub) ? +colonSub : fracIdx(r, colonSub, null, shadeSet(r));
        const seg = fracSegments(r, uv.xs[uv.xs.length - 1]).find(s => s.i === fi && !s.waste);
        if (seg && seg.b > seg.a) { autoFracMl = toMl(seg.b - seg.a, r); const fa = fracSpanArea(r, seg.a, seg.b), mg = fa > 0 ? massOf(fa, r) : null; if (mg > 0 && autoFracMl > 0) concMgMl = mg / autoFracMl; }
      }
    } else if (/\b(conc|concentrated|final)\b/i.test(lab)) {
      const ms = poolMeas(r);
      autoFracMl = numOr(r.ndFinalVol, 0) > 0 ? +r.ndFinalVol : (prep.btw && prep.btw[r.id] && numOr(prep.btw[r.id].vOut, 0) > 0 ? volMl(+prep.btw[r.id].vOut, r) : (ms && ms.vMl > 0 ? ms.vMl : ndPoolVol(r)));
      if (ms && ms.c > 0) concMgMl = ms.c;
    } else if (lab && !MARKER_RE.test(lab)) {
      const t = laneTarget(r, lab);
      if (t) {
        if (/^pool|\bpool(ed)?\b/i.test(lab)) {
          const pr = poolRows(r), nd = ndForRun(r);
          autoFracMl = numOr(r.ndVol, 0) > 0 ? +r.ndVol : (pr && pr.volMl > 0 ? pr.volMl : toMl(t.b - t.a, r));
          concMgMl = nd && nd.P && nd.P.m > 0 ? nd.P.m : (pr && pr.conc > 0 ? pr.conc : (pr && pr.mg > 0 && autoFracMl > 0 ? pr.mg / autoFracMl : null));
        } else {
          autoFracMl = toMl(t.b - t.a, r);
          const fa = autoFracMl > 0 ? fracSpanArea(r, t.a, t.b) : null, mg = fa > 0 ? massOf(fa, r) : null; if (mg > 0) concMgMl = mg / autoFracMl;
        }
      }
    }
  } else if (isManId(asg)) {
    const m = manSteps().find(x => x.id === asg); if (m) { if (numOr(m.vol, 0) > 0) autoFracMl = +m.vol; if (numOr(m.conc, 0) > 0) concMgMl = +m.conc; }
  } else if (asg === 'lysis' && /^(lys|lysate|clarified|sup|supernatant|s|sol|soluble)$/i.test(lab)) {
    if (numOr(prep.lysVol, 0) > 0) autoFracMl = +prep.lysVol;
  }
  return {autoFracMl: autoFracMl > 0 ? autoFracMl : null, concMgMl: concMgMl > 0 ? concMgMl : null, protSeq};
}
/* the auto key reads every lane's volume and concentration, which costs protein masses and peak areas. gelBands() builds it on
   every call, and a single render calls gelBands() for every band of every layout it tries, so during one render each gel's key
   is worked out once (keyed on the lanes and their assignments, in case those change mid-render) and reused */
let RENDER_ID = 0, RENDERING = 0;
function gelAutoKey(g){
  if (!g) return '';
  if (RENDERING) { const lk = gelLabels(g).join('\u0001') + '|' + JSON.stringify(g.assign || []); if (g._ak && g._ak.r === RENDER_ID && g._ak.lk === lk) return g._ak.v; const v = gelAutoKeyCalc(g); g._ak = {r: RENDER_ID, lk, v}; return v; }
  return gelAutoKeyCalc(g);
}
function gelAutoKeyCalc(g){
  return gelLabels(g).map((_, i) => {
    if (laneAssign(g, i) === 'marker') return '';
    const a = gelLaneAuto(g, i);
    return (a.autoFracMl != null ? a.autoFracMl.toFixed(6) : '') + ':' + (a.concMgMl != null ? a.concMgMl.toFixed(6) : '') + ':' + (a.protSeq ? a.protSeq.length + '_' + (a.protSeq.match(/W/gi) || []).length : '');
  }).join(';');
}
function laneLoadInfo(g, laneIdx, autoFracMl, concMgMl, protSeq){
  if (autoFracMl === undefined && concMgMl === undefined && protSeq === undefined && g) {
    const au = gelLaneAuto(g, laneIdx); autoFracMl = au.autoFracMl; concMgMl = au.concMgMl; protSeq = au.protSeq;
  }
  const def = (g && g.prepDef) || {};
  const ov  = (g && g.lanePrep && g.lanePrep[laneIdx]) || {};
  const pick = k => (ov[k] != null && ov[k] !== '' && +ov[k] > 0) ? +ov[k] : (def[k] != null && def[k] !== '' && +def[k] > 0 ? +def[k] : null);
  const vSamp  = pick('vSamp');
  const vBuf   = pick('vBuf');
  const cBuf   = pick('cBuf');
  const vLoad  = pick('vLoad');
  const preDil = pick('preDil') || 1;
  const hasManualFrac = ov.vFracMl != null && ov.vFracMl !== '' && +ov.vFracMl > 0;
  const vFracMl = hasManualFrac ? +ov.vFracMl : (autoFracMl > 0 ? +autoFracMl : null);
  const vFracAuto = !hasManualFrac && (autoFracMl > 0);
  const conc = (ov.conc != null && ov.conc !== '' && +ov.conc > 0) ? +ov.conc : (concMgMl > 0 ? +concMgMl : null);
  const vMix = (vSamp && vBuf) ? vSamp + vBuf : null;
  const fSamp = vMix ? vSamp / vMix : null;
  const dfBuf = fSamp ? 1 / fSamp : null;
  const cBufFinal = (vMix && cBuf) ? cBuf * (vBuf / vMix) : null;
  const vEff = (vLoad && fSamp) ? (vLoad * fSamp) / preDil : (vLoad && !vBuf ? vLoad / preDil : null);
  const fracLoadedPct = (vEff && vFracMl) ? 100 * vEff / (vFracMl * 1000) : null;
  const scaleTotal = (vEff && vFracMl) ? (vFracMl * 1000) / vEff : null;
  const estLaneUg = (vEff && conc > 0) ? conc * vEff : null;
  const stain = STAIN_CFG[g && g.stain] || STAIN_CFG.other;
  const warns = [];
  if (cBufFinal != null && (cBufFinal < 0.8 || cBufFinal > 1.5)) warns.push(`Final loading buffer is ${cBufFinal.toFixed(2)}X (recommended 0.8X–1.5X)`);
  if (estLaneUg != null && stain.maxUg != null && estLaneUg > stain.maxUg) warns.push(`Estimated load (${estLaneUg.toFixed(2)} µg) exceeds ${stain.name} linear limit (${stain.maxUg} µg/band)`);
  if (stain.minTrp > 0 && protSeq) {
    const trp = (String(protSeq).match(/W/gi) || []).length;
    if (trp < stain.minTrp) warns.push(`Protein has ${trp} Trp (<${stain.minTrp} required for Stain-Free)`);
  }
  if (!stain.odOk && g && !g.invert && g.sigMode === 'od') warns.push(`${stain.name} is a fluorescence stain; Linear intensity mode is recommended over Beer-Lambert OD`);
  return {vSamp, vBuf, cBuf, vLoad, preDil, vFracMl, vFracAuto, autoFracMl: autoFracMl > 0 ? +autoFracMl : null, concMgMl: conc, vMix, fSamp, dfBuf, cBufFinal, vEff, fracLoadedPct, scaleTotal, estLaneUg, warns};
}
function molarCleavagePct(areaCut, areaUncut, mwCut, mwUncut){
  if (!(areaCut >= 0 && areaUncut >= 0 && areaCut + areaUncut > 0)) return null;
  if (!(mwCut > 0 && mwUncut > 0)) return 100 * areaCut / (areaCut + areaUncut);
  const nCut = areaCut / mwCut, nUncut = areaUncut / mwUncut;
  return 100 * nCut / (nCut + nUncut);
}
function makeGel(name, canvas, existingId){
  const id = existingId != null && String(existingId).trim() !== '' ? existingId : nextUid('g');
  const g = Object.assign({}, ENTITY_CODECS.Gel.def, {id, name, src: canvas, thumb: canvas.toDataURL('image/jpeg', 0.6), assign: [],
    preset: LADDERS[opt.ladder] ? opt.ladder : 'biorad', ladder: (LADDERS[opt.ladder] || LADDERS.biorad).v, marks: [], tags: [], edits: {added: [], removed: []},
    stain: 'other', sigMode: '', srgbLin: false, prepDef: {}, lanePrep: {}, out: null, hist: null, crop: {l:0, r:1, t:0, b:1},
    rawHiClip: !(canvas && canvas._rawHiClip === false), rawLoClip: !(canvas && canvas._rawLoClip === false)});
  Object.defineProperties(g, {_raw16: {value: (canvas && canvas._raw16) || null, writable: true, configurable: true}, _ceil16: {value: (canvas && canvas._ceil16) || 0, writable: true, configurable: true}, _image16: {value: (canvas && canvas._image16) || '', writable: true, configurable: true}});
  return g;
}
function processGel(g){
  const s = g.src, r = ((+g.rot % 360) + 360) % 360, sw = s.width, sh = s.height;
  const sideways = r === 90 || r === 270, rw = sideways ? sh : sw, rh = sideways ? sw : sh;
  const c1 = document.createElement('canvas'); c1.width = rw; c1.height = rh; const x1 = c1.getContext('2d');
  x1.fillStyle = g.invert ? '#000000' : '#ffffff'; x1.fillRect(0, 0, rw, rh);
  x1.translate(rw/2, rh/2); x1.rotate((r + (+g.fine || 0)) * Math.PI/180); x1.drawImage(s, -sw/2, -sh/2);
  let l = g.cl/100, rr = 1 - g.cr/100, t = g.ct/100, b = 1 - g.cb/100;
  if (rr - l < 0.05) rr = Math.min(1, l + 0.05); if (b - t < 0.05) b = Math.min(1, t + 0.05);
  const cx = Math.round(l*rw), cy = Math.round(t*rh), cw = Math.max(4, Math.round((rr-l)*rw)), ch = Math.max(4, Math.round((b-t)*rh));
  const sc = Math.min(1, 1400/cw), ow = Math.max(2, Math.round(cw*sc)), oh = Math.max(2, Math.round(ch*sc));
  const c2 = document.createElement('canvas'); c2.width = ow; c2.height = oh; const x2 = c2.getContext('2d');
  x2.imageSmoothingQuality = 'high'; x2.drawImage(c1, cx, cy, cw, ch, 0, 0, ow, oh);
  const img = x2.getImageData(0, 0, ow, oh), d = img.data, hist = new Uint32Array(256), dk = new Float32Array(ow*oh), dq = new Float32Array(ow*oh);
  const bl = +g.black, wh = Math.max(bl + 1, +g.white), k = 255/(wh - bl), lin = !!(g && g.srgbLin);
  for (let i=0;i<d.length;i+=4){
    const gray = 0.299*d[i] + 0.587*d[i+1] + 0.114*d[i+2]; hist[gray|0]++;
    const mGray = lin ? (0.2126*srgbToLin255(d[i]) + 0.7152*srgbToLin255(d[i+1]) + 0.0722*srgbToLin255(d[i+2])) : gray;
    dk[i/4] = g.invert ? mGray : 255 - mGray; dq[i/4] = g.invert ? mGray : -Math.log10(Math.max(mGray, lin ? 1/12.92 : 1)/255)*255;
    if (g.color) for (let j=0;j<3;j++){ let v = (d[i+j] - bl)*k; v = v < 0 ? 0 : v > 255 ? 255 : v; d[i+j] = g.invert ? 255 - v : v; }
    else { let v = (gray - bl)*k; v = v < 0 ? 0 : v > 255 ? 255 : v; if (g.invert) v = 255 - v; d[i] = d[i+1] = d[i+2] = v; }
  }
  x2.putImageData(img, 0, 0);
  g.pix = {w: ow, h: oh, d: dk, q: dq, srgbLin: lin}; g._bands = null;
  let tot = 0; for (let i=0; i<256; i++) tot += hist[i];
  let acc = 0, med = 128; for (let i=0; i<256; i++){ acc += hist[i]; if (acc >= tot * 0.5) { med = i; break; } }
  g.rawMedian = med;
  g.out = {url: c2.toDataURL('image/jpeg', 0.92), w: ow, h: oh}; g.hist = hist; g.crop = {l, r: rr, t, b};
}
function gelRawMedian(g){
  if (!g) return 128;
  if (g.rawMedian != null) return g.rawMedian;
  if (g.hist) { let tot = 0; for (const v of g.hist) tot += v; if (!tot) return 128; let acc = 0; for (let i=0; i<256; i++){ acc += g.hist[i]; if (acc >= tot * 0.5) return (g.rawMedian = i); } }
  return 128;
}
