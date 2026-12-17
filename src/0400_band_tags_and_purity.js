/* ---------- band tags and purity ---------- */
const TAG_COL = {target: '#1B9E77', tagged: '#7F3C8D', contam: '#D62728', exp: '#555555'};
const isProt = k => k === 'target' || k === 'tagged';
function tagOf(g, laneI, b){
  const tol = numOr(opt.tagTol, 2)/100*(g.crop.b - g.crop.t); let best = null;
  const near = own => (g.tags || []).forEach(t => { if (own ? t.lane !== laneI : t.lane != null) return; const d = Math.abs(t.y - b.yRot); if (d <= tol && (!best || d < best.d)) best = {d, t}; });
  near(true); if (!best) near(false);
  return best && best.t.kind !== 'none' ? best.t : null;
}
function tagRaw(g, laneI, b){
  const tol = numOr(opt.tagTol, 2)/100*(g.crop.b - g.crop.t); let best = null;
  (g.tags || []).forEach(t => { if (t.lane != null && t.lane !== laneI) return; const d = Math.abs(t.y - b.yRot); if (d <= tol && (!best || d < best.d || (d === best.d && t.lane != null))) best = {d, t}; });
  return best ? best.t : null;
}
/* the ladder's local accuracy near a mass: how far each neighbouring marker sits from the line through its own neighbours (%) */
function ladderLocalErr(g, mw){
  const r = ladderResid(g); if (!r || !r.length) return 3;
  let j = r.findIndex(k => k.kda <= mw); if (j < 0) j = r.length - 1; return Math.max(...[j - 1, j].filter(x => x >= 0).map(x => r[x].e));
}
/* where a lane sits in the purification: before or at IMAC (E. coli co-purifiers are believable), and after the tag is cut */
function laneCtx(g, i){
  const lab = String(gelLabels(g)[i] || '').trim(), a = laneAssign(g, i), r = runs.find(x => x.id === a), wf = runs.filter(x => x.inWf);
  const typ = x => String(x.stepName || '').trim() || guessStep(x);
  /* whole-proteome lanes (lysate, pellet, flow-through, load) carry no information in a size match, so they get no co-purifier calls */
  const imacLab = /wash|elu|imac|\bni\b|nickel|his[\s.-]*trap|^e\d+\b|eluate/i.test(lab), proteome = /^(lys|crude|sup|pel|load|input|ft\b|flow|cleared|total|sol|insol|induc|uninduc|pre)/i.test(lab);
  const postLab = a === 'cleave' || /cleav|ulp|tev|digest|after|post|\bcut\b|reverse|ortho|\brimac\b/i.test(lab);
  const imacL = imacLab && !postLab;
  const iImac = wf.findIndex(x => typ(x) === 'IMAC'), iRev = wf.findIndex(x => typ(x) === 'Reverse IMAC'), k = r ? wf.indexOf(r) : -1;
  const c0 = cutAfterIndex(), cut = c0 >= 0 ? c0 + 1 : !prep.on && iImac >= 0 ? iImac + 1 : -1;
  return {has: !!r || imacLab || postLab, proteome,
    ecoli: !proteome && (imacL || (r && typ(r) === 'IMAC') || (k >= 0 && iImac >= 0 && k <= iImac) || (k === 0 && iImac < 0)),
    post: !proteome && (postLab || (k >= 0 && (c0 >= 0 ? isCleavedStep(r) : cut >= 0 && k >= cut)))};
}
const knownCtx = k => k.ctx || (/ulp|tev|protease|3c|prescission|sumo tag/i.test(k.name || '') ? 'post' : /e\.?\s?coli|lysis/i.test(k.src || '') ? 'ecoli' : 'any');
/* how believable a size match is: tolerance from the ladder's local accuracy (4% to the cap), inside the marked ladder only,
   distinct bands only (no shoulders, smears, saturated bands or lanes), and never a band that matches the protein's own forms */
function knownFor(g, laneI, b){
  if (b.mw == null) return []; const t = tagRaw(g, laneI, b); if (t) return [];
  const cp = cleavePlan(g), cap = Math.max(2, numOr(opt.knownTol, 7)), tol = Math.min(cap, Math.max(4, ladderLocalErr(g, b.mw))), lt = Math.log(1 + tol/100);
  /* distance in log mass: to a range when an entry has one (free SUMO runs anywhere from 15 to 20 kDa), else to its mass or apparent mass */
  const dist = k => k.lo > 0 ? (b.mw < k.lo ? Math.log(k.lo/b.mw) : b.mw > k.hi ? Math.log(b.mw/k.hi) : 0)
    : Math.min(k.appOnly ? Infinity : Math.abs(Math.log(b.mw/+k.kda)), +k.app > 0 ? Math.abs(Math.log(b.mw/+k.app)) : Infinity);
  const cx = laneCtx(g, laneI), out = [];
  /* a speck in a nearly empty lane can be a large share of that lane: a band must also carry at least 5% of the stain of the gel's strongest unsaturated band */
  const bl0 = gelBands(g); if (!g._hmax || g._hmax.b !== bl0) { let m = 0; bl0.forEach(l => { if (!l.marker) l.bands.forEach(x => { if (!x.sat && x.area > m) m = x.area; }); }); g._hmax = {b: bl0, v: m}; }
  if (g._hmax.v > 0 && b.area < 0.05*g._hmax.v) return [];
  /* cleavage forms only where they make sense: cleaved protein and free tag after the cut, the fusion wherever the lane has a step */
  (cp ? cp.entries : []).forEach(k => { if (k.kind === 'uncleaved' ? !cx.has || cx.proteome : !cx.post) return; const d = dist(k); if (d <= lt) out.push({k, d}); });
  if (opt.knownOn) {
    const F = protForms(), sumo = /sumo/i.test(opt.tagPreset || ''), own = (F.length ? [F[0].mass, F[1] && F[1].mass, F[2] && F[2].mass, 2*F[0].mass].map(v => v/1000) : cp ? [cp.P, cp.P + cp.T, cp.T, 2*cp.P] : [numOr(opt.protKda, NaN)]).filter(v => v > 0);
    if (sumo && own.length) { const P0 = F.length ? F[0].mass/1000 : cp ? cp.P : own[0], T0 = F[2] ? F[2].mass/1000 : cp ? cp.T : 12.5; own.push(P0 + T0 + 4, 15, 17, 19, 20); }
    const mk = g.marks.filter(k => k.kda > 0).map(k => k.kda), inLadder = mk.length >= 2 && b.mw <= 0.97*Math.max(...mk) && b.mw >= 1.03*Math.min(...mk);
    /* a ladder that does not hold together (markers typed against the wrong bands) gets no calls: median marker residual over 10% */
    if (!g._fe || g._fe.k !== g.marks.map(m => m.kda + ':' + m.y).join(',')) { const r = ladderResid(g), e = r ? r.map(x => x.e).sort((p, q) => p - q) : []; g._fe = {k: g.marks.map(m => m.kda + ':' + m.y).join(','), v: e.length ? e[e.length >> 1] : 0}; }
    const ln = gelBands(g)[laneI], ws = ln ? ln.bands.map(x => x.hr - x.hl).sort((p, q) => p - q) : [], wMed = ws.length ? ws[ws.length >> 1] : 0;
    const distinct = !b.shoulder && !b.sat && !(wMed > 0 && (b.hr - b.hl) > 2.5*wMed) && !gelSaturatedIdx(g).has(laneI);
    if (!out.length && inLadder && distinct && !(g._fe.v > 10) && !own.some(m => Math.abs(Math.log(b.mw/m)) <= lt)) {
      (Array.isArray(opt.known) ? opt.known : []).forEach(k => { if (!k.on || !(+k.kda > 0)) return; const c = knownCtx(k);
        if (c !== 'any' && !(c === 'post' ? cx.post : cx.ecoli)) return;
        const d = dist(k); if (d <= lt) out.push({k, d}); });
    }
  }
  const res = out.sort((p, q) => p.d - q.d).map(x => x.k); res.tol = tol; return res;
}
const KNOWN_COL = {contam: '#D98200', label: '#555555', cleaved: '#1B9E77', uncleaved: '#7F3C8D', freetag: '#C05600'};
const TAG_PRESETS = {his: ['His-tag', 2.2], histev: ['His-TEV', 2.2], his3c: ['His-3C', 2.2], sumo: ['His-SUMO', 12.5], gst: ['GST', 26], hisgst: ['His-GST', 28], mbp: ['MBP', 42.5], hismbp: ['His-MBP', 43.5], trx: ['His-Trx', 13], gfp: ['GFP', 27], custom: ['tag', null]};
/* expected cleaved, uncleaved and free-tag sizes; protein size comes from the setting or from bands already marked as target / tagged */
function cleavePlan(g){
  if (!opt.cleaveDetect) return null;
  const FT = protForms()[2];
  const T = numOr(opt.tagKda, FT ? FT.mass/1000 : (TAG_PRESETS[opt.tagPreset] || [])[1]); if (!(T > 0)) return null;
  const tagName = (TAG_PRESETS[opt.tagPreset] || ['tag'])[0] === 'tag' ? 'tag' : TAG_PRESETS[opt.tagPreset][0];
  let P = numOr(opt.protKda, null);
  if (!(P > 0) && g) { const med = a => { const q = a.slice().sort((u, v) => u - v), k = q.length >> 1; return q.length % 2 ? q[k] : (q[k-1] + q[k])/2; };
    const tm = [], gm = []; (g._bands ? g._bands.lanes : []).forEach(ln => { if (!ln.marker) ln.bands.forEach(b => { const t = tagOf(g, ln.i, b); if (!t || b.mw == null) return; if (t.kind === 'target') tm.push(b.mw); if (t.kind === 'tagged') gm.push(b.mw); }); });
    if (tm.length) P = med(tm); else if (gm.length) P = med(gm) - T; }
  if (!(P > 0)) return null;
  const sumo = /sumo/i.test(opt.tagPreset || '') || /sumo/i.test(tagName), pn = String(opt.targetName || '').trim() || 'protein', tn = String(opt.taggedName || '').trim() || `${tagName}-${pn}`;
  return {P, T, tagName, entries: [
    {name: `${pn} (cleaved)`, kda: P, kind: 'cleaved', on: true, src: `cleavage check: protein ${fmt(P, 1)} kDa`},
    {name: `${tn} (uncleaved)`, kda: P + T, app: sumo ? P + T + 4 : undefined, appOnly: sumo, kind: 'uncleaved', on: true, src: `cleavage check: protein + ${tagName} = ${fmt(P + T, 1)} kDa${sumo ? ', SUMO fusions run about 4 kDa heavy' : ''}`},
    {name: `free ${tagName}`, kda: T, lo: sumo ? 15 : undefined, hi: sumo ? 20 : undefined, kind: 'freetag', on: true, src: `cleavage check: cleaved ${tagName} ${fmt(T, 1)} kDa${sumo ? ', runs at 15 to 20 kDa' : ''}`}]};
}
const knownShown = (g, i, b) => b.pct >= numOr(opt.knownMin, 5) ? knownFor(g, i, b) : [];
/* known-protein arrows that would sit on top of each other become one arrow with joined names */
function mergeArrows(tas, span, ih, fs){
  const merged = [];
  tas.slice().sort((u, v) => u.y - v.y).forEach(ta => { const pv = merged[merged.length - 1];
    if (pv && pv.kind.startsWith('known') && ta.kind === pv.kind && Math.abs(ta.y - pv.y)/span*ih < fs*1.3) {
      const nm = ta.text.replace(/\?$/, ''); if (!pv.names.includes(nm)) pv.names.push(nm); pv.y = (pv.y*(pv.names.length - 1) + ta.y)/pv.names.length; }
    else merged.push(Object.assign({}, ta, {names: [ta.text.replace(/\?$/, '')]})); });
  /* a size match is not an identification: co-purifiers read "size ≈ ArnA", cleavage forms keep their "?" */
  merged.forEach(ta => { if (!ta.kind.startsWith('known')) return; const nm = ta.names.length > 2 ? ta.names.slice(0, 2).join(' / ') + ` (+${ta.names.length - 2} more)` : ta.names.join(' / ');
    ta.text = ta.kind === 'known-label' ? nm : `size ≈ ${nm}`; });
  return merged;
}
function knownArrows(g, idx){
  if (opt.knownShow !== 'arrows') return [];
  const bl = gelBands(g), hits = new Map();
  idx.forEach(i => { const ln = bl[i]; if (!ln || ln.marker) return; ln.bands.forEach(b => { const ks = knownShown(g, i, b), m = ks[0]; if (!m) return;
    /* two list entries fit the same band: leave it to the band table rather than pick one */
    if (m.kind !== 'cleaved' && m.kind !== 'uncleaved' && m.kind !== 'freetag' && ks[1] && ks[1].kind === m.kind) return;
    const key = m.kind + '|' + m.name; if (!hits.has(key)) hits.set(key, {k: m, bs: [], lanes: new Set()}); const h = hits.get(key); h.bs.push(b); h.lanes.add(i); }); });
  const med = a => { const q = a.slice().sort((u, v) => u - v), k = q.length >> 1; return q.length % 2 ? q[k] : (q[k-1] + q[k])/2; };
  /* a co-purifier arrow needs the band in two lanes, or a strong band (10% of its lane) in one */
  return [...hits.values()].filter(({k, bs, lanes}) => k.kind !== 'contam' || lanes.size >= 2 || bs.some(b => b.pct >= 10))
    .map(({k, bs, lanes}) => ({kind: 'known-' + k.kind, y: med(bs.map(b => b.yRot)), text: k.name, keys: bs.map(b => b.yRot), name: k.name, lanes}));
}
/* where the protein should run: open arrowheads at the calibrated positions of the tagged and cleaved forms and the free tag */
function expArrows(g){
  if (opt.expMarks === false || !g.marks || g.marks.length < 2) return [];
  const cal = calib(g), F = protForms(); if (!cal || !F.length) return []; const c = g.crop;
  if (opt.targetArrow && (g.tags || []).some(t => t.kind === 'target' || t.kind === 'tagged')) return [];
  const yAt = kda => { let best = null, bd = Infinity; for (let k = 0; k <= 400; k++) { const y = c.t + (c.b - c.t)*k/400, d = Math.abs(Math.log(cal(y)/kda)); if (d < bd) { bd = d; best = y; } } return bd < Math.log(1.08) ? best : null; };
  const out = [], tagged = F[1], un = F[0], tag = F[2];
  /* a gel of expression or lysis samples only: nothing has been cut yet, so only the tagged form is marked */
  const samp = gelLabels(g).map((_, i) => laneAssign(g, i)).filter(a => a && a !== 'marker');
  const preCut = a => a === 'expr' || a === 'lysis' || (r => r && ndForm(r) === 'tagged')(runs.find(x => x.id === a));
  if (tagged && samp.length && samp.every(preCut)) { const y = yAt(tagged.mass/1000); return y == null ? [] : [{kind: 'exp', y, col: TAG_COL.tagged, text: `tagged ${kdaText(tagged.mass/1000)} kDa`}]; }
  if (tagged) out.push({kind: 'exp', y: yAt(tagged.mass/1000), col: TAG_COL.tagged, text: `tagged ${kdaText(tagged.mass/1000)} kDa`});
  out.push({kind: 'exp', y: yAt(un.mass/1000), col: TAG_COL.target, text: `${tagged ? 'cleaved' : 'protein'} ${kdaText(un.mass/1000)} kDa`});
  if (tag && tag.mass/1000 >= 6) out.push({kind: 'exp', y: yAt(tag.mass/1000), col: TAG_COL.exp, text: `free tag ${kdaText(tag.mass/1000)} kDa`});
  return out.filter(a => a.y != null);
}
function targetArrows(g){
  if (!opt.targetArrow) return [];
  const med = a => { const q = a.slice().sort((u, v) => u - v), k = q.length >> 1; return q.length % 2 ? q[k] : (q[k-1] + q[k])/2; };
  const out = [];
  [['target', opt.targetName], ['tagged', opt.taggedName]].forEach(([kind, name]) => {
    const ts = (g.tags || []).filter(t => t.kind === kind); if (!ts.length) return;
    let y = (ts.find(x => x.lane == null) || ts[0]).y, mw = null;
    const hits = []; gelBands(g).forEach(ln => { if (!ln.marker) ln.bands.forEach(b => { if ((tagOf(g, ln.i, b) || {}).kind === kind) hits.push(b); }); });
    if (hits.length) { y = med(hits.map(b => b.yRot)); const ms = hits.map(b => b.mw).filter(v => v != null); if (ms.length) mw = med(ms); }
    else { const cal = calib(g); mw = cal ? cal(y) : null; }
    const text = [String(name || '').trim(), mw != null ? mwText(g, mw) + ' kDa' : ''].filter(Boolean).join(' ');
    if (text) out.push({kind, y, text});
  });
  return out;
}
function lanePurity(g, ln){
  if (!ln || ln.marker) return null;
  let tgt = 0, con = 0, tot = 0, un = 0, tg = 0, mws = [], tmws = [];
  ln.bands.forEach(b => { const t = tagOf(g, ln.i, b); if (!t) return;
    if (t.kind === 'target') { un += b.area; if (b.mw != null) mws.push(b.mw); }
    else if (t.kind === 'tagged') { tg += b.area; if (b.mw != null) tmws.push(b.mw); }
    else if (t.kind === 'contam') con += b.area; });
  /* the tagged form counts toward purity unless the user excludes it, in which case it counts as a contaminant */
  if (opt.tagCounts !== false) tgt = un + tg; else { tgt = un; con += tg; }
  /* nothing marked on this gel: estimate from bands within 8% of the protein's expected sizes (tagged and cleaved) */
  let est = false;
  if (!(tgt > 0) && !(g.tags || []).some(t => isProt(t.kind) && (t.lane == null || t.lane === ln.i))) { const F = protForms(); if (F.length) { const rr = runs.find(x => x.id === laneAssign(g, ln.i)), tagStep = !rr || ndForm(rr) === 'tagged';
    /* before cleavage the tagged protein is the product; after it, only the cleaved form counts */
    const ms = [F[0].mass/1000].concat(F[1] && tagStep && opt.tagCounts !== false ? [F[1].mass/1000] : []);
    ln.bands.forEach(b => { if (!tagRaw(g, ln.i, b) && b.mw != null && ms.some(m => Math.abs(Math.log(b.mw/m)) < Math.log(1.08))) { tgt += b.area; est = true; mws.push(b.mw); } }); } }
  let flagged = 0; if (opt.knownCount) ln.bands.forEach(b => { if (!tagOf(g, ln.i, b) && knownShown(g, ln.i, b).some(k => k.kind === 'contam' || k.kind === 'freetag')) { con += b.area; flagged++; } });
  const F0 = protForms(), cp = cleavePlan(g), mC = F0[1] ? F0[0].mass/1000 : cp ? cp.P : mws[0] || 1, mT = F0[1] ? F0[1].mass/1000 : cp ? cp.P + cp.T : tmws[0] || mC, cMol = (u, t) => molarCleavagePct(u, t, mC, mT);
  let cleaved = (g.tags || []).some(t => t.kind === 'tagged' && (t.lane == null || t.lane === ln.i)) && un + tg > 0 ? cMol(un, tg) : null, cleavedEst = false;
  if (cleaved == null && cp) { let cu = un, cg = tg;
    const sumo = /sumo/i.test(opt.tagPreset || ''), dist = (b, kda, app) => b.mw != null ? Math.min(Math.abs(Math.log(b.mw/kda)), app ? Math.abs(Math.log(b.mw/app)) : Infinity) : Infinity;
    ln.bands.forEach(b => { if (tagOf(g, ln.i, b)) return; const dC = dist(b, mC), dT = dist(b, mT, sumo ? mT + 4 : 0); if (dC < Math.log(1.06) && dC <= dT) cu += b.area; else if (dT < Math.log(1.06)) cg += b.area; });
    if (cu > 0 && cg > 0 || (cg > 0 && cu === 0 && laneCtx(g, ln.i).post)) { cleaved = cMol(cu, cg); cleavedEst = true; } else if (cu > 0 && cg === 0 && (un === 0 || laneCtx(g, ln.i).post)) { cleaved = 100; cleavedEst = true; } }
  tot = ln.total ?? 0;
  /* purity needs at least one contaminant marked for this lane (on all lanes, or on this lane alone) */
  const hasCon = flagged > 0 || (g.tags || []).some(t => t.kind === 'contam' && (t.lane == null || t.lane === ln.i));
  if (!(tgt > 0) || (!hasCon && opt.purBase === 'tagged')) return {purity: null, tgt, con, tot, mws, tmws, cleaved, cleavedEst, needCon: tgt > 0 && !hasCon && opt.purBase === 'tagged'};
  const den = opt.purBase === 'tagged' ? tgt + con : tot;
  return {purity: den > 0 ? 100*tgt/den : null, tgt, con, tot, mws, tmws, cleaved, cleavedEst, est};
}
/* Recovery calculations always use all stain in the assigned lane, independently of the display's marked-band purity basis. */
function laneIntensityPurity(g, laneI){
  if (!g || !g.pix) return null;
  const ln = gelBands(g)[laneI]; if (!ln || ln.marker || !(ln.total > 0)) return null;
  let tgt = 0;
  ln.bands.forEach(b => { const t = tagOf(g, laneI, b); if (!t || t.kind === 'none') return;
    if (t.kind === 'target' || (t.kind === 'tagged' && opt.tagCounts !== false)) tgt += b.area; });
  return tgt > 0 ? 100*tgt/ln.total : null;
}
/* how much of the peak region a [a, b] lane's fractions cover: null when its label names no fractions of the run */
function laneSpanOverlap(g, i, run, a, b){
  const t = String(gelLabels(g)[i] || '').trim(); if (!t || MARKER_RE.test(t) || !Array.isArray(run.fracs) || !run.fracs.length) return null;
  const sset = shadeSet(run), parts = t.split(RANGE_SPLIT_RE); let ia = fracIdx(run, parts[0], null, sset), ib = parts.length > 1 ? fracIdx(run, parts[1], ia) : ia;
  if (ia < 0 || ib < 0) return null; if (ia > ib) [ia, ib] = [ib, ia];
  const uv = uvOf(run); if (!uv || !uv.xs || !uv.xs.length) return null;
  let ov = 0; fracSegments(run, uv.xs[uv.xs.length - 1]).forEach(s => { if (s.i >= ia && s.i <= ib) ov += Math.max(0, Math.min(b, s.b) - Math.max(a, s.a)); });
  return ov;
}
/* #1814: each peak takes the purity of the lane whose fractions overlap it most, not of the first lane assigned to the run
   (often the load or flow-through), and a saturated lane gives no purity, as in the summary table */
function recoveryMatrixRows(g){
  const out = [], sat = gelSaturatedIdx(g), byRun = new Map();
  gelBands(g).forEach(ln => { const rid = laneAssign(g, ln.i); if (!rid || ln.marker || !runs.some(r => r.id === rid)) return; if (!byRun.has(rid)) byRun.set(rid, []); byRun.get(rid).push(ln.i); });
  byRun.forEach((idx, rid) => { const run = runs.find(r => r.id === rid);
    integRows(run).forEach(p => { const reg = p.reg || {}, a = Math.min(reg.a, reg.b), b = Math.max(reg.a, reg.b); let best = null, bestOv = 0;
      if (isFinite(a) && isFinite(b)) idx.forEach(i => { const ov = laneSpanOverlap(g, i, run, a, b); if (ov != null && ov > bestOv) { best = i; bestOv = ov; } });
      if (best == null) best = idx[0];
      const saturated = sat.has(best), purity = saturated ? null : laneIntensityPurity(g, best);
      out.push({name: p.name, mg: p.mg, purity, saturated, lane: best, recovered: p.mg != null && purity != null ? p.mg*purity/100 : null}); }); });
  return out;
}
function renderRecoveryMatrix(g){
  const box = $('#recoveryMatrix'), table = $('#recoveryMatrixTable'); if (!box || !table) return;
  const rows = g && g.pix ? recoveryMatrixRows(g) : []; box.hidden = !rows.length;
  table.innerHTML = rows.length ? '<tr><th>Peak Name</th><th>Estimated Mass (mg)</th><th>Gel Purity (%)</th><th>Recovered Pure Mass (mg)</th></tr>' + rows.map(r => `<tr><td>${esc(r.name)}</td><td>${r.mg == null ? '–' : fmt(r.mg, 2)}</td><td>${r.saturated ? 'saturated' : r.purity == null ? '–' : fmt(r.purity, 1) + '%'}</td><td>${r.recovered == null ? '–' : fmt(r.recovered, 2)}</td></tr>`).join('') : '';
}
/* Cross-reference a run fraction with its assigned SDS-PAGE gel lane to compute target protein mass (mg) and specific recovery yield (%):
   targetMass = (purityPct / 100) * totalFractionMass; yieldPct = (targetMass / refMass) * 100 (#1678). Returns null when required data are missing. */
function calcFractionYield(run, fracIndex, laneTarget){
  if (!run || !Array.isArray(run.fracs) || !run.fracs.length) return null;
  const fi = typeof fracIndex === 'number' ? Math.trunc(fracIndex) : fracIdx(run, fracIndex);
  if (!(fi >= 0 && fi < run.fracs.length)) return null;
  const uv = uvOf(run); if (!uv || !uv.xs || uv.xs.length < 2) return null;
  const seg = fracSegments(run, uv.xs[uv.xs.length - 1]).find(s => s.i === fi);
  if (!seg || seg.waste || !(seg.b > seg.a)) return null;
  const sset = shadeSet(run); let hit = null;
  if (laneTarget && laneTarget.g && typeof laneTarget.lane === 'number') {
    if (laneTarget.g.pix) hit = {g: laneTarget.g, lane: laneTarget.lane, exact: true, label: String(gelLabels(laneTarget.g)[laneTarget.lane] || '').trim()};
  } else gels.forEach(g => {
    if (!g || !g.pix) return;
    gelLabels(g).forEach((lab, i) => {
      const rawA = g.assign && g.assign[i];
      let assigned = laneAssign(g, i) === run.id, exact = false, inSpan = false;
      if (!assigned && typeof rawA === 'string' && rawA.startsWith(run.id + ':')) {
        const sub = rawA.slice(run.id.length + 1).trim(), sfi = /^\d+$/.test(sub) ? +sub : fracIdx(run, sub, null, sset);
        if (sfi === fi) { assigned = true; exact = true; inSpan = true; }
      }
      if (!assigned) return;
      if (!inSpan) {
        const t = String(lab || '').trim(); if (!t || MARKER_RE.test(t)) return;
        const parts = t.split(RANGE_SPLIT_RE);
        let ia = fracIdx(run, parts[0], null, sset), ib = parts.length > 1 ? fracIdx(run, parts[1], ia) : ia;
        if (ia < 0 || ib < 0) return; if (ia > ib) [ia, ib] = [ib, ia];
        if (fi < ia || fi > ib) return;
        inSpan = true; exact = ia === fi && ib === fi;
      }
      if (!hit || (exact && !hit.exact)) hit = {g, lane: i, exact, label: String(lab || '').trim()};
    });
  });
  if (!hit) return null;
  /* a saturated lane under-counts the target band, so it gives no yield (#1814), as in the summary table */
  if (gelSaturatedIdx(hit.g).has(hit.lane)) return null;
  const ln = gelBands(hit.g)[hit.lane];
  if (!ln || ln.marker || !Array.isArray(ln.bands) || !ln.bands.length) return null;
  const purity = laneIntensityPurity(hit.g, hit.lane);
  if (purity == null || !isFinite(purity) || !(purity > 0)) return null;
  const purityFrac = purity / 100;
  const ovRegs = (run.integ || []).map(r => ({a: Math.min(r.a, r.b), b: Math.max(r.a, r.b)})).filter(r => Math.min(seg.b, r.b) - Math.max(seg.a, r.a) > 1e-9);
  let area = 0;
  if (ovRegs.length) {
    ovRegs.forEach(r => {
      const rc = clipXY(uv.xs, uv.ys, r.a, r.b); if (rc.xs.length < 2) return;
      const base = intBaseOf(rc.xs, rc.ys, opt.intBase), fc = clipXY(uv.xs, uv.ys, Math.max(seg.a, r.a), Math.min(seg.b, r.b));
      if (fc.xs.length >= 2) area += trapArea(fc.xs, fc.ys, base);
    });
  } else {
    const base = intBaseOf(uv.xs, uv.ys, opt.intBase), fc = clipXY(uv.xs, uv.ys, seg.a, seg.b);
    if (fc.xs.length < 2) return null;
    area = trapArea(fc.xs, fc.ys, base);
  }
  if (!isFinite(area) || !(area > 0)) return null;
  const areaMl = xUnit(run) === 'min' ? (uvFlow(run) > 0 ? area * uvFlow(run) : null) : volMl(area, run);
  const inPool = sset.has(fi), pr = run.shade ? poolRows(run) : null, mUv = massOf(area, run);
  let totalMg = mUv;
  if (inPool && pr && pr.measured && pr.mg != null && pr.mg > 0) {
    totalMg = pr.area > 0 ? pr.mg * (area / pr.area) : (pr.vol > 0 ? pr.mg * ((seg.b - seg.a) / pr.vol) : mUv);
  }
  const targetMg = totalMg != null && isFinite(totalMg) && totalMg >= 0 ? totalMg * purityFrac : null;
  let loadMg = null;
  if (run.inWf && typeof sumRows === 'function') {
    const sr = sumRows(), row = sr.find(x => x.r === run);
    if (row && row.loadedAmt > 0 && ['mg', 'nd'].includes(sr.basis)) loadMg = row.loadedAmt;
    else if (sr.length && row && sr[0] !== row && sr.mgOf) { const idx = sr.indexOf(row); if (idx > 0) loadMg = sr.kept(sr[idx - 1]) || sr.mgOf(sr[idx - 1]); }
  }
  const iRows = integRows(run), totRegArea = iRows.reduce((s, r) => s + Math.max(0, r.area || 0), 0);
  const fullBase = intBaseOf(uv.xs, uv.ys, opt.intBase), totTraceArea = Math.max(0, trapArea(uv.xs, uv.ys, fullBase));
  const refArea = totRegArea > 0 ? Math.max(totRegArea, area) : Math.max(totTraceArea, area);
  let refMg = loadMg > 0 ? loadMg : null;
  if (!(refMg > 0) && targetMg != null) {
    const iMg = iRows.reduce((s, r) => s + (r.mg > 0 ? r.mg : 0), 0);
    refMg = iMg > 0 ? Math.max(iMg, totalMg) : (inPool && pr && pr.mg > 0 ? pr.mg : massOf(refArea, run));
  }
  const yieldPct = targetMg != null && refMg > 0 ? 100 * targetMg / refMg : (refArea > 0 ? 100 * purityFrac * (area / refArea) : null);
  if (yieldPct == null || !isFinite(yieldPct) || !(yieldPct > 0)) return null;
  return {runId: run.id, fracIndex: fi, frac: fracName(run, fi), gelId: hit.g.id, lane: hit.lane, area, areaMl, purity, totalMg, mg: targetMg, targetMg, yield: yieldPct, yieldPct};
}
const fractionYield = calcFractionYield;
function laneFracYield(g, laneI){
  if (!g || !g.pix) return null;
  const rawA = g.assign && g.assign[laneI], target = {g, lane: laneI};
  let r = runs.find(x => x.id === laneAssign(g, laneI));
  if (!r && typeof rawA === 'string' && rawA.includes(':')) {
    const [rid, sub] = rawA.split(':'); r = runs.find(x => x.id === rid);
    if (r) { const fi = /^\d+$/.test(sub.trim()) ? +sub.trim() : fracIdx(r, sub.trim(), null, shadeSet(r)); return calcFractionYield(r, fi, target); }
  }
  if (!r) return null;
  const lab = String(gelLabels(g)[laneI] || '').trim(); if (!lab || MARKER_RE.test(lab)) return null;
  const sset = shadeSet(r), parts = lab.split(RANGE_SPLIT_RE);
  let ia = fracIdx(r, parts[0], null, sset), ib = parts.length > 1 ? fracIdx(r, parts[1], ia) : ia;
  if (ia < 0 || ib < 0) return null; if (ia > ib) [ia, ib] = [ib, ia];
  if (ia === ib) return calcFractionYield(r, ia, target);
  const items = []; for (let k = ia; k <= ib; k++) { const y = calcFractionYield(r, k, target); if (y) items.push(y); }
  if (!items.length) return null;
  const sumOrNull = fn => items.every(x => fn(x) != null) ? items.reduce((s, x) => s + fn(x), 0) : null;
  const mg = sumOrNull(x => x.mg), totalMg = sumOrNull(x => x.totalMg), yld = items.reduce((s, x) => s + x.yield, 0);
  return {runId: r.id, fracIndex: ia, frac: lab, gelId: g.id, lane: laneI, area: items.reduce((s, x) => s + x.area, 0), areaMl: sumOrNull(x => x.areaMl), purity: items[0].purity, totalMg, mg, targetMg: mg, yield: yld, yieldPct: yld};
}
function runFractionYields(run){ return !run || !Array.isArray(run.fracs) ? [] : run.fracs.map((_, i) => calcFractionYield(run, i)).filter(Boolean); }
/* Match detected ladder bands to the ladder sizes: try every order-preserving pairing and keep the one whose
   positions best follow a straight line against log(MW); strong unmatched bands are penalised. */
/* ladder matching: the strongest bands in the ladder lane are matched in order to the ladder sizes, trying every way of
   leaving out a few ladder sizes (a faint or missing band) and a few detected bands (a stray band from a neighbouring lane).
   Each matching is scored by how smoothly position follows log size, how much band signal it leaves unexplained, and whether
   the heavier reference bands (75, 50 and 25 kDa for Precision Plus) land on strong bands. */
/* least-squares line or parabola of y on x, returning the residual sum of squares, or null when the curve is not falling across
   the x range (bigger proteins must run higher). Closed form with no allocations: the ladder search calls this many thousands of times */
function fitRss(xs, ys, n, deg){
  let s0 = n, s1 = 0, s2 = 0, s3 = 0, s4 = 0, t0 = 0, t1 = 0, t2 = 0, lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++){ const x = xs[i], y = ys[i], x2 = x*x; s1 += x; s2 += x2; s3 += x2*x; s4 += x2*x2; t0 += y; t1 += x*y; t2 += x2*y; if (x < lo) lo = x; if (x > hi) hi = x; }
  let c0, c1, c2 = 0;
  const d3 = (a, b, c, d, e, f, g, h, k) => a*(e*k - f*h) - b*(d*k - f*g) + c*(d*h - e*g);
  if (deg === 2 && n > 3) { const D = d3(s0, s1, s2, s1, s2, s3, s2, s3, s4); if (Math.abs(D) < 1e-18) return null;
    c0 = d3(t0, s1, s2, t1, s2, s3, t2, s3, s4)/D; c1 = d3(s0, t0, s2, s1, t1, s3, s2, t2, s4)/D; c2 = d3(s0, s1, t0, s1, s2, t1, s2, s3, t2)/D; }
  else { const D = s0*s2 - s1*s1; if (Math.abs(D) < 1e-18) return null; c1 = (s0*t1 - s1*t0)/D; c0 = (t0 - c1*s1)/s0; }
  if (c1 + 2*c2*lo > 1e-9 || c1 + 2*c2*hi > 1e-9) return null;
  let r = 0; for (let i = 0; i < n; i++){ const x = xs[i], e = ys[i] - (c0 + c1*x + c2*x*x); r += e*e; } return r;
}
function autoLadder(g){
  const mi = lanesFor(g, 'marker')[0], vals = ladderVals(g).slice().sort((a, b) => b - a);
  if (mi === undefined) return {err: 'Set one lane to "Ladder" in the lane list first.'};
  if (vals.length < 2) return {err: 'Enter the ladder band sizes first.'};
  let P = detectBands(g, mi, 3).bands;
  /* near the top or bottom of the gel, a line across nearly every lane at the same height (the well line, the dye front) is part
     of the gel, not a ladder band. Further in, shared bands are real (the same protein in every fraction) */
  { const others = gelLabels(g).map((_, i) => i).filter(i => i !== mi && laneAssign(g, i) !== 'marker');
    if (others.length >= 3) { const profs = others.map(i => { const sg = laneProfile(g, i); return {sg, mx: arrMax(sg)}; });
      const hTot = profs[0].sg.length; P = P.filter(b => { if (b.row > 0.1*hTot && b.row < 0.94*hTot) return true; let hit = 0; profs.forEach(({sg, mx}) => { let v = 0; for (let y = Math.max(0, b.row - 2); y <= Math.min(sg.length - 1, b.row + 2); y++) v = Math.max(v, sg[y]); if (v >= Math.max(3, 0.15*mx)) hit++; }); return hit < DET.ladAcross*others.length; }); } }
  if (P.length < 2) return {err: 'No clear bands found in the ladder lane. Check the trim and contrast.'};
  const q = vals.length, lv = vals.map(v => Math.log10(v));
  P = P.slice().sort((a, b) => b.area - a.area).slice(0, q + DET.ladExtra).sort((a, b) => a.row - b.row);
  const totS = P.reduce((t, b) => t + b.area, 0) || 1, span = (g.crop.b - g.crop.t) || 1;
  const pre = LADDERS[g.preset], refs = pre && pre.ref && pre.v === g.ladder ? pre.ref : [];
  const combos = (n, k) => { const out = [], cur = []; const rec = st => { if (out.length > 60000) return; if (cur.length === k) { out.push(cur.slice()); return; } for (let i=st;i<=n-(k-cur.length);i++){ cur.push(i); rec(i+1); cur.pop(); } }; rec(0); return out; };
  let best = null; const m0 = Math.min(P.length, q);
  for (let m = m0; m >= Math.max(Math.min(4, m0), m0 - DET.ladSkip); m--) {
    const pc = combos(P.length, m), lc = combos(q, m); if (pc.length*lc.length > 400000) continue;
    /* band choices that leave out the least signal first, so a good match is found early and the rest can be skipped */
    const pcs = pc.map(pi => ({pi, dropped: totS - pi.reduce((t, k) => t + P[k].area, 0)})).sort((u, v) => u.dropped - v.dropped);
    const xs = new Float64Array(m), ys = new Float64Array(m);
    for (const {pi, dropped} of pcs) { const base = 1.5*dropped/totS + (q - m)*DET.ladMiss; if (best && base >= best.score) break;
      for (let j = 0; j < m; j++) ys[j] = P[pi[j]].yRot;
      for (const li of lc) { for (let j = 0; j < m; j++) xs[j] = lv[li[j]];
        const rss = fitRss(xs, ys, m, m >= 5 ? 2 : 1); if (rss == null) continue;
        /* a ladder cropped at the top or bottom loses its end bands, not bands in the middle: each ladder size skipped inside the matched run costs a little (#2032) */
        let gaps = 0; for (let j = 1; j < m; j++) gaps += li[j] - li[j-1] - 1;
        let score = Math.sqrt(rss/m)/span*DET.ladFit + base + 0.05*gaps; if (best && score >= best.score) continue;
        if (refs.length && DET.ladRef > 0) { const ar = [], an = []; li.forEach((k, j) => (refs.includes(vals[k]) ? ar : an).push(P[pi[j]].area));
          if (ar.length && an.length) { const md = an.slice().sort((u, v) => u - v)[an.length >> 1]; let pen = 0; ar.forEach(a => { pen += Math.max(0, Math.log(1.2*md/Math.max(a, 1e-9))); }); score += DET.ladRef*pen/ar.length; } }
        if (!best || score < best.score) best = {score, pi, li}; } } }
  if (!best) return {err: 'Could not match the ladder. Mark the bands by hand instead.'};
  g.marks = best.pi.map((k, j) => ({kda: vals[best.li[j]], y: P[k].yRot, auto: true}));
  return {n: best.pi.length, found: P.length, of: q};
}
function autoContrast(g){
  if (!g.hist) processGel(g);
  const h = g.hist; let tot = 0; for (const v of h) tot += v;
  let acc = 0, lo = 0, hi = 255;
  for (let i=0;i<256;i++){ acc += h[i]; if (acc >= tot*0.005) { lo = i; break; } }
  acc = 0; for (let i=255;i>=0;i--){ acc += h[i]; if (acc >= tot*0.02) { hi = i; break; } }
  if (hi - lo < 10) { lo = Math.max(0, lo - 5); hi = Math.min(255, hi + 5); }
  g.black = lo; g.white = hi;
}
/* gel block: lanes laneIdx (all when null) fitted into [ix, ix+iw]. Non-adjacent lanes are spliced with a gap.
   Lane labels above, kDa marks to the left of the first lane group. */
/* the focused view: a mass window around the main band in these lanes. The main band is a marked target or tagged band, else the band
   closest to the protein size, else the strongest band outside Lysate, Load and FT lanes. The window always keeps the nearest ladder
   mark above and below, so the kDa scale still reads */
function gelFocusWin(g, idx){
  if (opt.gelView !== 'focus' || !g.pix || !g.out) return null;
  const c = g.crop, Hc = (c.b - c.t) || 1, bl = gelBands(g), sample = idx.filter(i => laneAssign(g, i) !== 'marker'), labs = gelLabels(g);
  const tg = (g.tags || []).filter(t => isProt(t.kind) && (t.lane == null || sample.includes(t.lane))).map(t => t.y);
  let yc = null, mw = null, why = ''; const cal = calib(g), fk = numOr(opt.gelFocusKda, NaN);
  const yAt = kda => { let best = c.t, bd = Infinity; for (let k = 0; k <= 400; k++) { const y = c.t + Hc*k/400, d = Math.abs(Math.log(cal(y)/kda)); if (d < bd) { bd = d; best = y; } } return best; };
  if (fk > 0 && cal) { mw = fk; yc = yAt(fk); why = 'the size you set'; }
  else if (tg.length) { yc = tg.sort((p, q) => p - q)[tg.length >> 1]; why = 'the marked target band'; }
  else { const cands = sample.filter(i => !/^(lys|load|ft|flow|input|crude|sup|pel)/i.test(String(labs[i] || '').trim())).flatMap(i => ((bl[i] || {}).bands || []).map(b => b));
    const all = cands.length ? cands : sample.flatMap(i => ((bl[i] || {}).bands || []).map(b => b));
    /* the protein's own sizes: the size setting, and the tagged and untagged forms from the Protein section */
    const sizes = [numOr(opt.protKda, NaN)].concat(protForms().slice(0, 2).map(x => x.mass/1000)).filter(v => v > 0);
    let pick = null; sizes.forEach(pk => { const b = all.filter(b => b.mw && Math.abs(Math.log(b.mw/pk)) < Math.log(1.25)).sort((p, q) => q.area - p.area)[0]; if (b && (!pick || b.area > pick.area)) pick = b; });
    if (pick) why = "your protein's size"; else { pick = all.slice().sort((p, q) => q.area - p.area)[0]; why = 'the strongest band'; }
    if (!pick) return null; yc = pick.yRot; mw = pick.mw; }
  let f0, f1; const fc = (yc - c.t)/Hc, sp = Math.max(1.2, numOr(opt.gelSpan, 2.5));
  g._focus = {mw: mw != null ? mw : cal ? cal(yc) : null, why};
  if (cal) { if (mw == null) mw = cal(yc); const yAt2 = kda => { let best = c.t, bd = Infinity; for (let k = 0; k <= 400; k++) { const y = c.t + Hc*k/400, d = Math.abs(Math.log(cal(y)/kda)); if (d < bd) { bd = d; best = y; } } return best; };
    f0 = (yAt2(mw*sp) - c.t)/Hc; f1 = (yAt2(mw/sp) - c.t)/Hc; }
  else { const h = 0.12*sp; f0 = fc - h; f1 = fc + h; }
  const mk = g.marks.map(m => (m.y - c.t)/Hc).filter(f => f >= 0 && f <= 1).sort((p, q) => p - q);
  const above = mk.filter(f => f <= fc).pop(), below = mk.find(f => f >= fc);
  if (above != null) f0 = Math.min(f0, above - 0.01); if (below != null) f1 = Math.max(f1, below + 0.01);
  f0 = Math.max(0, f0); f1 = Math.min(1, f1); if (f1 - f0 < 0.12) { const m = (f0 + f1)/2; f0 = Math.max(0, m - 0.06); f1 = Math.min(1, f0 + 0.12); }
  return snapWin(f0, f1, mk);
}
/* the window starts and ends at ladder markers, so no unlabeled strip hangs past the last kDa tick */
function snapWin(f0, f1, mk, must){
  const pad = 0.025, out0 = mk.filter(f => f < f0).pop(), out1 = mk.find(f => f > f1), in0 = mk.find(f => f >= f0 && f <= f1), in1 = mk.filter(f => f >= f0 && f <= f1).pop();
  if (out0 != null && f0 - out0 < 0.035) f0 = out0 - pad; else if (in0 != null && in0 - f0 > pad*2) f0 = in0 - pad;
  if (must != null && f1 >= must) { const nx = mk.find(f => f >= must); f1 = nx != null && nx - must < 0.12 ? nx + pad : must + pad; }
  else if (out1 != null && out1 - f1 < 0.035) f1 = out1 + pad; else if (in1 != null && f1 - in1 > pad*2) f1 = in1 + pad;
  f0 = Math.max(0, f0); f1 = Math.min(1, f1); return f1 - f0 > 0.97 ? null : [f0, f1];
}
function gelWinForMass(g, mw, sp, lowK){
  const cal = calib(g), c = g.crop, Hc = (c.b - c.t) || 1; if (!cal || !(mw > 0)) return null;
  const yAt = kda => { let best = c.t, bd = Infinity; for (let k = 0; k <= 400; k++) { const y = c.t + Hc*k/400, d = Math.abs(Math.log(cal(y)/kda)); if (d < bd) { bd = d; best = y; } } return best; };
  let f0 = (yAt(mw*sp) - c.t)/Hc, f1 = (yAt(mw/sp) - c.t)/Hc, must = null; if (lowK > 0 && lowK < mw/sp) { must = (yAt(lowK/1.06) - c.t)/Hc; f1 = Math.max(f1, must); }
  const mk = g.marks.map(m => (m.y - c.t)/Hc).filter(f => f >= 0 && f <= 1).sort((p, q) => p - q), fc = (yAt(mw) - c.t)/Hc;
  const above = mk.filter(f => f <= fc).pop(), below = mk.find(f => f >= fc);
  if (above != null) f0 = Math.min(f0, above - 0.01); if (below != null) f1 = Math.max(f1, below + 0.01);
  return snapWin(Math.max(0, f0), Math.min(1, f1), mk, must);
}
/* lanes that are mostly solid black: more than a third of their pixels at the darkest level */
function gelSaturatedIdx(g){ gelSaturated(g); return g._sat ? g._sat.idx : new Set(); }
function gelSaturated(g){
  if (!g.pix) return []; const rawClip = g.invert ? g.rawHiClip !== false : g.rawLoClip !== false;
  const key = (g.out && g.out.url.length) + ':' + gelLabels(g).join('|') + ':' + (g.assign || []).join(',') + ':' + (rawClip ? 1 : 0);
  if (g._sat && g._sat.key === key && g._sat.pix === g.pix) return g._sat.v;
  const P = g.pix, labs = gelLabels(g), n = labs.length, out = [], idx = new Set();
  if (rawClip) labs.forEach((l, i) => { if (laneAssign(g, i) === 'marker') return; const x0 = Math.floor((i + 0.2)*P.w/n), x1 = Math.ceil((i + 0.8)*P.w/n); let dark = 0, tot = 0;
    for (let y = 0; y < P.h; y += 2) for (let x = x0; x < x1; x += 2) { tot++; if (P.d[y*P.w + x] >= 248) dark++; }
    if (tot && dark/tot > 0.33) { out.push(laneShow(l) || 'Lane ' + (i + 1)); idx.add(i); } });
  g._sat = {key, pix: P, v: out, idx}; return out;
}
function gelPart(g, ix, y, iw, maxH, laneIdx, extraW, view){
  const empty = {s: '', defs: '', id: g.id, h: 0, laneX: () => ix, labels: [], top: y, imgTop: y, ix, iw: 0, ih: 0, laneW: 0};
  if (!g.out) return empty;
  const fs = fontSize(), lf = fs*0.9, lcw = lf*0.56, labs = gelLabels(g), n = labs.length;
  const idx = (laneIdx || labs.map((_, i) => i)).filter(i => i >= 0 && i < n);
  if (!idx.length) return empty;
  const groups = []; idx.forEach(i => { const gr = groups[groups.length-1]; if (gr && i === gr[gr.length-1] + 1) gr.push(i); else groups.push([i]); });
  const gap = groups.length > 1 ? fs*0.5 : 0;
  /* lanes are cut where the lane tracker found them (the grid slid and stretched to sit on the bands), not in equal slices,
     so a lane never shows a sliver of its neighbour */
  const gt = g.pix && g.pix.w === g.out.w && opt.laneSnap !== false ? gridTrack(g) : null, yMid = ((view && view.win ? (view.win[0] + view.win[1])/2 : 0.5))*g.out.h;
  const k0 = gt ? gt.k(yMid) : 1, d0 = gt ? gt.d(yMid) : 0, srcW = g.out.w/n*k0, lx = i => g.out.w/2 + ((i + 0.5)*g.out.w/n - g.out.w/2)*k0 + d0;
  /* view.win: the part of the gel shown, as fractions of the cropped height (the focused view); fy maps a fraction to the page */
  const wa = view && view.win ? view.win[0] : 0, wb = view && view.win ? view.win[1] : 1, span = Math.max(0.02, wb - wa), inWin = f => f >= wa - 1e-6 && f <= wb + 1e-6;
  const ih0 = Math.min(maxH, g.out.h*span*(iw*0.8)/g.out.w), ct = g.crop;
  const tas = mergeArrows(targetArrows(g).concat(expArrows(g), g.pix && g.marks.length >= 2 ? knownArrows(g, idx) : []).filter(a => inWin((a.y - ct.t)/(ct.b - ct.t))), (ct.b - ct.t)*span, ih0, fs);
  /* full labels if they fit, else short ones ("uncleaved?", "49.3 kDa"), else arrowheads only */
  tas.forEach(a => { const nm = (a.names && a.names[0] || a.text).replace(/\?$/, ''), q = a.kind === 'known-label' ? '' : a.kind.startsWith('known') ? '?' : '';
    const m = /\((cleaved|uncleaved)\)$/.exec(nm); a.short = a.kind === 'exp' ? a.text.replace(/ kDa$/, '') : a.kind.startsWith('known') ? (m ? m[1] : /^free /.test(nm) ? 'free tag' : nm.replace(/\s*\(.*\)$/, '')) + q : (a.text.match(/[\d.<>]+ kDa$/) || [a.text])[0]; });
  const wOf = key => tas.length ? Math.max(...tas.map(a => textW(a[key], fs)*(a.kind === 'exp' ? 1 : 1.12))) + 6 + fs*0.72 : 0;
  const spill0 = (view && view.spill) || 0, minLaneRoom = (5/0.75)*1.25;
  let taW = wOf('text'), taText = 'text';
  if (!extraW) {
    if (taW > iw*0.45 || (idx.length > 6 && (iw - Math.max(0, taW - spill0))/idx.length < minLaneRoom)) { taW = wOf('short'); taText = 'short'; }
    if (taText === 'short' && (taW > iw*0.62 || (idx.length > 6 && (iw - Math.max(0, taW - spill0))/idx.length < minLaneRoom))) { taText = ''; taW = tas.length ? Math.max(fs*1.1, 2 + fs*0.72) : 0; }
  }
  /* one arrow-label style for every gel in the figure */
  if (view && view.taMode != null && tas.length) { const m0 = taText === 'text' ? 0 : taText === 'short' ? 1 : 2; if (view.taMode !== m0) { if (view.taMode === 1) { taText = 'short'; taW = wOf('short'); } else if (view.taMode === 0) { taText = 'text'; taW = wOf('text'); } else { taText = ''; taW = Math.max(fs*1.1, 2 + fs*0.72); } } }
  /* arrow labels may hang into the gap beside the panel instead of shrinking the gel */
  iw = Math.max(fs*2, extraW ? iw : iw - Math.max(0, taW - (view && view.spill || 0)));
  const room = (iw - gap*(groups.length-1))/idx.length; let laneW = room, ih;
  if (view && view.fixedH) {
    /* a height shared with the other gels in the figure: lanes keep their proportions when there is room, else they are narrowed */
    /* lanes always keep the photo's proportions: a gel that would not fit the width at this height is drawn shorter, never squeezed */
    ih = view.fixedH; laneW = ih*srcW/(g.out.h*span); if (laneW > room) { laneW = room; ih = g.out.h*span*laneW/srcW; }
  } else if (view && view.fit) {
    /* lanes get a steady printed width (about 2.4 font sizes, scaled by Lane width) instead of stretching to fill the panel, and the
       gel keeps its aspect ratio; it then shrinks to fit the height cap, or widens a little if it would come out too short to read */
    laneW = Math.min(room, fs*2.4*Math.max(0.3, numOr(opt.gelScale, 100)/100)); ih = g.out.h*span*laneW/srcW;
    if (ih > maxH) { laneW *= maxH/ih; ih = maxH; }
    const minH = Math.min(maxH, view.minH || fs*6); if (ih < minH && laneW < room) { laneW = Math.min(room, laneW*minH/ih); ih = g.out.h*span*laneW/srcW; }
  } else { ih = g.out.h*span*laneW/srcW; if (ih > maxH) { laneW *= maxH/ih; ih = maxH; } }
  const totW = laneW*idx.length + gap*(groups.length-1), iwAll = iw + (extraW ? 0 : taW);
  /* the lanes are centred on the space given (arrow labels hang off to the right), moved left only if the labels would run past it */
  let x0 = view && view.align === 'left' ? ix : view && view.align === 'right' ? ix + iw - totW : view && view.fit ? ix + (iwAll - totW)/2 : ix + (iw - totW)/2;
  if (view && view.fit && view.align !== 'left') x0 = Math.max(ix, Math.min(x0, ix + iwAll + (view.spill || 0) - totW - (tas.length ? taW : 0)));
  const fy = f => iy + (f - wa)/span*ih;
  const pos = {}, gx = []; let cx = x0;
  groups.forEach(gr => { gx.push({x: cx, gr}); gr.forEach((i, k) => { pos[i] = cx + (k + 0.5)*laneW; }); cx += gr.length*laneW + gap; });
  const LL = laneLinks(), bars = opt.laneColors && idx.some(i => LL.has(g.id + ':' + i)), barH = Math.max(1.2, fs*0.2), lb = bars ? barH + 1.6 : 0;
  const pMemo = {}, sMemo = new Map(), pooled = i => pMemo[i] !== undefined ? pMemo[i] : (pMemo[i] = (() => {
    const r = runs.find(x => x.id === laneAssign(g, i)); if (!r) return false; const l = (labs[i] || '').trim();
    if (/^pool|\bpool(ed)?\b/i.test(l)) return true; const parts = l.split(RANGE_SPLIT_RE);
    let sset = sMemo.get(r); if (!sset) { sset = shadeSet(r); sMemo.set(r, sset); }
    if (parts.length === 2) { let a = fracIdx(r, parts[0], null, sset), b = a < 0 ? -1 : fracIdx(r, parts[1], a); if (a < 0 || b < 0) return false; if (a > b) [a, b] = [b, a]; for (let k = a; k <= b; k++) if (!/WASTE/i.test(r.fracs[k].label) && !sset.has(k)) return false; return true; }
    const fi = fracIdx(r, l, null, sset); return fi >= 0 && sset.has(fi); })());
  const labW = (i, f) => textW(laneShow(labs[i] || ''), f)*(LL.has(g.id + ':' + i) || pooled(i) ? 1.1 : 1);
  const maxLabW = idx.reduce((m, i) => Math.max(m, textW(laneShow(labs[i]), lf)), lcw);
  /* labels sit flat when they fit, at 45° when lanes allow, else upright at 90° (shrunk if the lanes are very narrow) */
  let fits = maxLabW <= laneW*0.95, vert = !fits && laneW*0.707 < lf*1.22, vf = vert ? Math.max(5/0.75, Math.min(lf, laneW*0.78)) : Math.max(5/0.75, lf);
  if (!extraW && !fits && !vert) {
    const rMax = ix + iwAll + (view && view.spill || 0), over45 = Math.max(0, ...idx.map(i => (pos[i] - lf*0.2 + textW(laneShow(labs[i] || ''), lf)*0.72) - rMax));
    if (over45 > 0) { vert = true; vf = Math.max(5/0.75, Math.min(lf, laneW*0.78)); }
  }
  /* one label style for every gel in a figure: the most compact any of them needs */
  const mode0 = fits ? 0 : vert ? 2 : 1;
  if (view && view.labMode != null && view.labMode > mode0) { fits = false; vert = view.labMode === 2; if (vert) vf = Math.max(5/0.75, Math.min(lf, laneW*0.78)); }
  if (view && view.vf && vert) vf = Math.min(vf, view.vf);
  const maxVertW = vert ? idx.reduce((m, i) => Math.max(m, labW(i, vf)*1.05), vf*0.56) : 0;
  const diagOver = !fits && !vert ? Math.max(0, ...idx.map(i => (pos[i] - lf*0.2 + labW(i, lf)*0.76) - (x0 + totW))) : 0;
  const maxDiagW = !fits && !vert ? idx.reduce((m, i) => Math.max(m, labW(i, lf)), lcw) : maxLabW;
  const labH = Math.max(view && view.labH || 0, lb + (fits ? lf*1.3 : vert ? maxVertW + lf*0.55 : maxDiagW*0.75 + lf*0.95)), iy = y + labH;
  const imgId = 'gi-' + g.id;
  const defs = `<image id="${imgId}" width="${g.out.w}" height="${g.out.h}" preserveAspectRatio="none" href="${g.out.url}" xlink:href="${g.out.url}"/>`;
  const s = [];
  s.push(`<g font-size="${r2(lf)}" fill="#000000">`);
  idx.forEach(i => { const l = labs[i]; if (!l) return; const X = pos[i], lk = LL.get(g.id + ':' + i), pc = lk ? ` fill="${lerpHex(lk.color, '#000000', 0.2)}" font-weight="bold"` : pooled(i) ? ` fill="${poolDark()}" font-weight="bold"` : '';
    if (fits) s.push(`<text x="${r2(X)}" y="${r2(iy - 3 - lb)}" text-anchor="middle"${pc}>${esc(laneShow(l))}</text>`);
    else if (vert) s.push(`<text transform="translate(${r2(X + vf*0.35)} ${r2(iy - 2 - lb)}) rotate(-90)" font-size="${r2(vf)}"${pc}>${esc(laneShow(l))}</text>`);
    else s.push(`<text transform="translate(${r2(X - lf*0.2)} ${r2(iy - 3 - lb)}) rotate(-45)"${pc}>${esc(laneShow(l))}</text>`); });
  s.push('</g>');
  gx.forEach(({x, gr}, k) => { const w = gr.length*laneW, sw = gr.length*srcW, lo = gt ? gr.reduce((m, i) => { const o = laneTrack(g, i); return m + (o[Math.max(0, Math.min(o.length - 1, Math.round(yMid)))] || 0) + (i + 0.5)*g.out.w/n - lx(i); }, 0)/gr.length : 0,
      sx = Math.max(0, Math.min(g.out.w - sw, lx(gr[0]) + lo - srcW/2));
    s.push(`<svg x="${r2(x)}" y="${r2(iy)}" width="${r2(w)}" height="${r2(ih)}" viewBox="${r2(sx)} ${r2(wa*g.out.h)} ${r2(sw)} ${r2(span*g.out.h)}" preserveAspectRatio="none"><use href="#${imgId}" xlink:href="#${imgId}"/></svg>`);
    if (opt.gelFrame) s.push(`<rect x="${r2(x)}" y="${r2(iy)}" width="${r2(w)}" height="${r2(ih)}" fill="none" stroke="#000000" stroke-width="${r2(Math.max(0.1, numOr(opt.lw, 0.75)))}"/>`);
    if (k < gx.length - 1) { const midX = x + w + gap/2; s.push(`<line class="gel-splice" x1="${r2(midX)}" y1="${r2(iy)}" x2="${r2(midX)}" y2="${r2(iy + ih)}" stroke="#1a1a1a" stroke-width="0.75" stroke-dasharray="2,1.5"/>`); } });
  /* a thin color bar over each linked lane ties it to its fraction without covering band edges */
  if (bars) idx.forEach(i => { const lk = LL.get(g.id + ':' + i); if (!lk) return;
    s.push(`<rect x="${r2(pos[i] - laneW*0.42)}" y="${r2(iy - barH - 1)}" width="${r2(laneW*0.84)}" height="${r2(barH)}" fill="${lk.color}"/>`); });
  const c = g.crop, marks = g.marks.filter(m => m.y >= c.t && m.y <= c.b && inWin((m.y - c.t)/(c.b - c.t)));
  const onlyT = opt.bandLabels === 'target', nTop = opt.bandLabels === 'all' || onlyT ? 99 : opt.bandLabels === 'top3' ? 3 : opt.bandLabels === 'top1' ? 1 : 0;
  if (nTop && marks.length >= 2) {
    const bl = gelBands(g), bf = Math.max(5/0.75, fs*0.62);
    s.push(`<g font-size="${r2(bf)}" fill="#000000" text-anchor="end" stroke="#ffffff" stroke-width="${r2(bf*0.28)}" paint-order="stroke" stroke-linejoin="round">`);
    idx.forEach(i => { const ln = bl[i]; if (!ln || ln.marker) return;
      const used = [];
      ln.bands.slice().sort((a, b) => b.area - a.area).filter(b => !onlyT || isProt((tagOf(g, i, b) || {}).kind)).slice(0, nTop).forEach(b => { if (b.mw == null || b.yRot < c.t || b.yRot > c.b || !inWin(b.hl/g.pix.h) || !inWin(b.hr/g.pix.h)) return;
        const yy = Math.max(iy + bf*0.85, fy(Math.max(0, b.hl - 1)/g.pix.h) - 1.2), xr = onlyT ? pos[i] : pos[i] + laneW/2 - 1.2;
        if (used.some(u => Math.abs(u - yy) < bf*1.05)) return; used.push(yy);
        s.push(`<text x="${r2(xr)}" y="${r2(yy)}"${onlyT ? ' text-anchor="middle"' : ''}>${esc(mwText(g, b.mw))}</text>`); }); });
    s.push('</g>');
  }
  /* arrowheads stay at their true positions and shrink when crowded; labels spread out and get a short leader when moved */
  const vis = tas.filter(ta => ta.y >= c.t && ta.y <= c.b).map(ta => ({ta, yy: fy((ta.y - c.t)/(c.b - c.t))}));
  const xa = x0 + totW + 2, xT = xa + fs*0.72 + 4, dMin = fs*1.2;
  /* crowded labels spread up and down around their arrowheads, not only downward */
  const tys = vis.map(v => v.yy); for (let it = 0; it < 40; it++) { let moved = false; for (let k = 1; k < tys.length; k++) { const o = dMin - (tys[k] - tys[k - 1]); if (o > 0.01) { tys[k - 1] -= o/2; tys[k] += o/2; moved = true; } } if (!moved) break; }
  if (taText && tys.length && tys[0] < y + fs*0.55) { const sh = y + fs*0.55 - tys[0]; for (let k = 0; k < tys.length; k++) tys[k] += sh; }
  vis.forEach((v, k) => { const ta = v.ta, yy = v.yy, near = Math.min(k ? yy - vis[k - 1].yy : Infinity, k < vis.length - 1 ? vis[k + 1].yy - yy : Infinity);
    const ah = Math.max(fs*0.2, Math.min(fs*0.45, near*0.42)), ty = tys[k], col = opt.palette === 'gray' ? '#333333' : (ta.col || TAG_COL[ta.kind] || KNOWN_COL[ta.kind.replace('known-', '')]);
    s.push(`<path d="M${r2(xa)} ${r2(yy)}l${r2(ah*1.6)} ${r2(-ah)}v${r2(ah*2)}Z" ${ta.kind === 'exp' ? `fill="#ffffff" stroke="${col}" stroke-width="0.75" stroke-linejoin="round"` : `fill="${col}"`}/>`);
    if (taText && Math.abs(ty - yy) > fs*0.3) s.push(`<path d="M${r2(xa + ah*1.6 + 0.5)} ${r2(yy)}L${r2(xT - 1.5)} ${r2(ty)}" stroke="${col}" stroke-width="0.4" fill="none"/>`);
    if (taText) s.push(`<text x="${r2(xT)}" y="${r2(ty + fs*0.33)}" fill="${lerpHex(col, '#000000', 0.3)}"${ta.kind === 'exp' ? '' : ' font-weight="bold"'}>${esc(ta[taText])}</text>`); });
  if (marks.length) {
    s.push(`<g fill="#000000">`);
    const mlw = r2(Math.max(0.1, numOr(opt.lw, 0.75))), ys = marks.map(m => ({m, yy: fy((m.y - c.t)/(c.b - c.t))}));
    ys.forEach(({yy}) => s.push(`<line x1="${r2(x0 - 3)}" y1="${r2(yy)}" x2="${r2(x0)}" y2="${r2(yy)}" stroke="#000000" stroke-width="${mlw}"/>`));
    /* tick numbers: the one nearest the protein first, then the rest wherever they have room */
    const tk = (g._focus && g._focus.mw) || numOr(opt.protKda, NaN), kept = [], gapK = fs*1.14, maxN = fs*0.55;
    ys.slice().sort((a, b) => tk > 0 ? Math.abs(Math.log(a.m.kda/tk)) - Math.abs(Math.log(b.m.kda/tk)) : a.yy - b.yy)
      .forEach(q => { q.ty = q.yy; if (kept.every(k => Math.abs(k.ty - q.ty) >= gapK)) { kept.push(q); return; }
        /* crowded: nudge to the nearest clear spot within maxN, else leave it to its tick so numbers never touch */
        let best = null, bd = Infinity;
        kept.forEach(k => [k.ty + gapK, k.ty - gapK].forEach(ty => { const d = Math.abs(ty - q.yy);
          if (d <= maxN && d < bd && ty >= iy - fs*0.2 && ty <= iy + ih + fs*0.15 && kept.every(j => Math.abs(j.ty - ty) >= gapK - 1e-6)) { best = ty; bd = d; } }));
        if (best != null) { q.ty = best; kept.push(q); } });
    kept.forEach(({m, ty}) => s.push(`<text x="${r2(x0 - 5)}" y="${r2(ty + fs*0.33)}" text-anchor="end">${m.kda}</text>`));
    /* the kDa title sits above the top number, never on it */
    const topY = Math.min(...kept.map(k => k.ty)), ky = Math.min(iy - 3, topY + fs*0.33 - fs*1.05);
    s.push(`<text x="${r2(x0 - 4)}" y="${r2(ky)}" text-anchor="end" font-size="${r2(lf)}">kDa</text>`);
    s.push('</g>');
  }
  let extraH = 0;
  /* a bracket under the lanes whose fractions went into the pool, so the gel says which lanes were kept */
  if (opt.poolBracket !== false) { const pl = idx.filter(i => labs[i] && pooled(i)); if (pl.length) { const grp = []; pl.forEach(i => { const q = grp[grp.length - 1]; if (q && idx.indexOf(i) === idx.indexOf(q[q.length - 1]) + 1) q.push(i); else grp.push([i]); });
    const yb = iy + ih + fs*0.35, pc = poolDark(); s.push(`<g stroke="${pc}" stroke-width="${r2(Math.max(0.1, numOr(opt.lw, 0.75)))}" fill="none">`);
    grp.forEach(q => { const xa = pos[q[0]] - laneW*0.45, xb = pos[q[q.length - 1]] + laneW*0.45; s.push(`<path d="M${r2(xa)} ${r2(yb)}V${r2(yb + fs*0.3)}H${r2(xb)}V${r2(yb)}"/>`); });
    s.push('</g>'); grp.forEach(q => { const xm = (pos[q[0]] + pos[q[q.length - 1]])/2; s.push(`<text x="${r2(xm)}" y="${r2(yb + fs*1.15)}" text-anchor="middle" font-size="${r2(fs*0.8)}" fill="${pc}">pool</text>`); });
    extraH += fs*1.4; } }
  if (g.pix && ((g.tags || []).length || (opt.known || []).some(k => k.on) || opt.cleaveDetect || opt.purRow)) {
    const bl = gelBands(g), P = g.pix;
    if (opt.tagShow) {
      const shownArrow = new Set(opt.knownShow === 'arrows' ? knownArrows(g, idx).flatMap(a => (a.lanes ? [...a.lanes] : []).map(li => a.name + '|' + li)) : []);
      s.push(`<g fill="none" stroke-width="0.9">`);
      idx.forEach(i => { const ln = bl[i]; if (!ln || ln.marker) return;
        ln.bands.forEach(b => { const t = tagOf(g, i, b), kn = t ? [] : knownShown(g, i, b);
          if (!t && !(kn.length && opt.knownShow !== 'none')) return;
          if (!t && opt.knownShow === 'arrows' && !shownArrow.has(kn[0].name + '|' + i)) return;
          if (!inWin(b.hl/P.h) || !inWin(b.hr/P.h)) return;
          const y1 = fy(Math.max(0, b.hl - 1)/P.h), y2 = fy(Math.min(P.h, b.hr + 2)/P.h);
          if (!t) { s.push(`<rect x="${r2(pos[i] - laneW/2 + 1.2)}" y="${r2(y1)}" width="${r2(Math.max(0.1, laneW - 2.4))}" height="${r2(Math.max(1.5, y2 - y1))}" stroke="${opt.palette === 'gray' ? '#555555' : KNOWN_COL[kn[0].kind]}" stroke-dasharray="0.8 1.2"/>`); return; }
          s.push(`<rect x="${r2(pos[i] - laneW/2 + 1.2)}" y="${r2(y1)}" width="${r2(Math.max(0.1, laneW - 2.4))}" height="${r2(Math.max(1.5, y2 - y1))}" stroke="${opt.palette === 'gray' ? '#333333' : TAG_COL[t.kind]}"${t.kind === 'contam' ? ' stroke-dasharray="2 1.2"' : ''}/>`); }); });
      s.push('</g>');
    }
    if (opt.knownShow === 'inline') {
      const kf = Math.max(5/0.75, fs*0.58);
      s.push(`<g font-size="${r2(kf)}" text-anchor="middle" stroke="#ffffff" stroke-width="${r2(kf*0.28)}" paint-order="stroke">`);
      idx.forEach(i => { const ln = bl[i]; if (!ln || ln.marker) return;
        ln.bands.forEach(b => { const kn = knownShown(g, i, b); if (!kn.length || !inWin(b.hl/P.h) || !inWin(b.hr/P.h)) return;
          const yb = fy(Math.min(P.h, b.hr + 2)/P.h) + kf*0.95;
          const full = (kn[0].kind === 'label' ? '' : '≈ ') + kn.slice(0, 2).map(k => k.name).join('/'); if (laneW < kf*1.6) return;
          let txt = full; if (textW(txt, kf) > laneW) { while (txt.length > 2 && textW(txt + '…', kf) > laneW) txt = txt.slice(0, -1).trim(); txt += '…'; }
          s.push(`<text x="${r2(pos[i])}" y="${r2(yb)}" fill="${opt.palette === 'gray' ? '#444444' : KNOWN_COL[kn[0].kind]}"><title>${esc(full)}</title>${esc(txt)}</text>`); }); });
      s.push('</g>');
    }
    if (opt.purRow) {
      const pf = Math.max(5/0.75, fs*0.75), py = iy + ih + (extraH ? extraH + fs*0.35 : 0) + pf*1.15;
      s.push(`<g font-size="${r2(pf)}" fill="${opt.palette === 'gray' ? '#222222' : lerpHex(TAG_COL.target, '#000000', 0.25)}" text-anchor="middle">`);
      let anyP = false;
      idx.forEach(i => { const pu = lanePurity(g, bl[i]); if (!pu || pu.purity == null) return; anyP = true;
        const lk = LL.get(g.id + ':' + i), fc = lk ? ` fill="${lerpHex(lk.color, '#000000', 0.2)}" font-weight="bold"` : '';
        s.push(`<text x="${r2(pos[i])}" y="${r2(py)}"${fc}>${fmt(pu.purity, 0)}%</text>`); });
      if (anyP) { s.push(`<text x="${r2(x0 - 4)}" y="${r2(py)}" text-anchor="end" fill="#000000">${opt.purBase === 'tagged' ? 'Purity (marked)' : 'Purity'}</text>`); extraH = (extraH ? extraH + fs*0.35 : 0) + pf*1.6; }
      s.push('</g>');
    }
  }
  const taOver = tys.length ? Math.max(0, (taText ? Math.max(...tys) + fs*0.6 : Math.max(...vis.map(v => v.yy)) + fs*0.45) - (iy + ih)) : 0;
  return {s: s.join(''), defs, id: g.id, labH, diagOver, taMode: !tas.length ? 0 : taText === 'text' ? 0 : taText === 'short' ? 1 : 2, labMode: fits ? 0 : vert ? 2 : 1, vf, labTop: i => iy - lb - 1 - (fits ? lf*1.05 : vert ? textW(laneShow(labs[i] || ''), vf) : Infinity), h: labH + ih + Math.max(extraH, taOver), fillH: room*g.out.h*span/srcW, arrowW: tas.length ? taW : 0, laneX: i => pos[i], labels: labs, idx, top: y, imgTop: iy, ix: x0, iw: totW, ih, laneW};
}
function buildGelSVG(g){
  if (!g.out) return {svg: null, geo: null};
  const fs = fontSize(), pad = fs*0.6, pf = Math.max(5/0.75, fs*0.75); let W = numOr(opt.w, 3.5)*72;
  const marks = (g.marks || []).filter(m => m && m.kda != null && (!g.crop || !(m.y < g.crop.t || m.y > g.crop.b)));
  let mwW = (marks.length || (g.marks && g.marks.length) || (FIG_SCREEN && marking && marking.gelId === g.id)) ? Math.max(textW('250', fs), textW('kDa', fs*0.9), ...marks.map(m => textW(String(m.kda), fs))) + 8 : 0;
  if (opt.purRow) mwW = Math.max(mwW, opt.purBase === 'tagged' ? pf*8.2 + 6 : Math.max(pf*2.4 + 5, textW('Purity', pf) + 5));
  const ix = pad + mwW, availW = Math.max(fs*2, W - ix - pad); W = Math.max(W, ix + availW + pad);
  const rOverOf = q => Math.max(q.arrowW, opt.purRow ? Math.max(0, pf*1.4 - q.laneW/2) : 0, q.diagOver || 0), overOf = q => Math.max(0, q.ix + q.iw + rOverOf(q) - (W - pad));
  let iw = availW, view = null, p = gelPart(g, ix, pad, iw, Infinity, null, true, view);
  if (p.arrowW > Math.min(availW*0.55, Math.max(0, availW - fs*2))) {
    view = {taMode: 1}; p = gelPart(g, ix, pad, iw, Infinity, null, true, view);
    if (p.arrowW > Math.min(availW*0.72, Math.max(0, availW - fs*2))) { view = {taMode: 2}; p = gelPart(g, ix, pad, iw, Infinity, null, true, view); }
  }
  const minDiagIw = Math.max(fs*2, Math.min(availW*0.35, fs*6));
  let iwPrev = null, overPrev = 0;
  for (let it = 0; it < 8; it++) {
    const ex = overOf(p); if (ex <= 0.05) break;
    const slope = iwPrev !== null && iwPrev > iw + 1e-4 && overPrev > ex + 1e-4 ? Math.max(0.01, (overPrev - ex)/(iwPrev - iw)) : 1;
    const iw2 = Math.max(fs*2, iw - ex/slope);
    if (iw2 >= iw - 0.02) {
      if (!(view && view.labMode === 2) && p.labMode === 1 && (p.diagOver || 0) > 0.05) { view = Object.assign({}, view, {labMode: 2}); iw = availW; iwPrev = null; p = gelPart(g, ix, pad, iw, Infinity, null, true, view); continue; }
      break;
    }
    iwPrev = iw; overPrev = ex; iw = iw2; p = gelPart(g, ix, pad, iw, Infinity, null, true, view);
    if (!(view && view.labMode === 2) && (p.labMode === 2 || (p.labMode === 1 && (iw < minDiagIw || (iw <= fs*2 + 0.05 && (p.diagOver || 0) > 0.05))))) {
      view = Object.assign({}, view, {labMode: 2}); iw = availW; iwPrev = null; p = gelPart(g, ix, pad, iw, Infinity, null, true, view);
    }
  }
  W += overOf(p);
  const H = p.h + pad*2;
  const s = [svgHead(W, H), `<defs>${p.defs}</defs>`];
  if (opt.bg) s.push(`<rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>`);
  s.push(p.s);
  if (FIG_SCREEN && marking && marking.gelId === g.id) {
    const mi = lanesFor(g, 'marker')[0] ?? 0, X = p.laneX(mi);
    s.push(`<rect class="gel-mark-box" x="${r2(X - p.laneW/2)}" y="${r2(p.imgTop)}" width="${r2(p.laneW)}" height="${r2(p.ih)}" fill="none" stroke="#0c6a67" stroke-width="1" stroke-dasharray="3 2"/>`);
  }
  s.push('</svg>');
  return {svg: s.join(''), geo: {W, H, gel: g, p}};
}

