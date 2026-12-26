/* ---------- composite: run with gels, and the workflow ---------- */
const poolLabel = r => { let s = String(r.shade || '').trim(); if (s && isPlate(r)) s = s.toUpperCase(); return s ? 'Pool ' + s.replace(/\s*-\s*/g, '–') : ''; };
function laneTarget(r, label, cg){
  const L = String(label || '').trim(); if (!L) return null;
  const segs = fracSegments(r, uvOf(r).xs[uvOf(r).xs.length-1]).filter(sg => !sg.waste), pset = shadeSet(r);
  const clip = (a, b) => { if (cg) { a = Math.max(a, cg.xlo); b = Math.min(b, cg.xhi); } return b > a ? {a, b} : null; };
  if (/^pool|\bpool(ed)?\b/i.test(L)) { const bl = poolBlocks(r); if (!bl.length) return null; const c = clip(bl[0].a, bl[bl.length-1].b); return c && Object.assign(c, {pool: true}); }
  const find = (tok, from) => { const fi = fracIdx(r, tok, from, pset); return fi < 0 ? -1 : segs.findIndex(sg => sg.i === fi); };
  const parts = L.split(RANGE_SPLIT_RE);
  if (parts.length === 2 && parts[0] && parts[1]) {
    let ia = find(parts[0]), ib = ia < 0 ? -1 : find(parts[1], segs[ia].i); if (ia < 0 || ib < 0) return null; if (ia > ib) [ia, ib] = [ib, ia];
    const c = clip(segs[ia].a, segs[ib].b); if (!c) return null;
    return Object.assign(c, {pool: segs.slice(ia, ib + 1).every(sg => pset.has(sg.i))});
  }
  const k = find(L); if (k < 0) return null; const c = clip(segs[k].a, segs[k].b); if (!c) return null;
  return {x: (c.a + c.b)/2, a: c.a, b: c.b, pool: pset.has(segs[k].i)};
}
/* Each gel lane that points at a fraction, a range or the pool gets its own color, unique across all runs and gels */
/* no ambers or browns: those belong to the pool shading */
const LANE_COLORS = ['#D55E00','#009E73','#CC79A7','#56B4E9','#0072B2','#770066','#66CC00','#0000CC','#AA1100','#006655','#FF5577','#661122','#DD33FF','#555566'];
const LANE_GRAYS = ['#222222','#555555','#777777','#383838','#666666','#888888'];
function laneLinks(){
  const map = new Map(); if (!opt.laneColors) return map; let k = 0;
  const pal = opt.palette === 'gray' ? LANE_GRAYS : LANE_COLORS;
  runs.forEach(r => gels.forEach(g => lanesFor(g, r.id).forEach(i => {
    const t = laneTarget(r, gelLabels(g)[i]); if (!t) return;
    map.set(g.id + ':' + i, {run: r, t, color: pal[k++ % pal.length]}); })));
  return map;
}
function gelsFor(r){ return gels.filter(g => g.out && lanesFor(g, r.id).length); }
function mapNdPassportSample(s){
  const c = ndConc(s);
  return {
    id: s.id,
    name: s.name || '',
    runId: s.runId || '',
    stage: s.stage || 'pool',
    kind: s.kind || 'protein',
    conc: c.v ?? null,
    unit: c.unit || 'mg/mL',
    a280: s.a280 ?? null,
    r260_280: s.r280 ?? null,
    r280_260: s.r280 > 0 ? +(1 / s.r280).toFixed(4) : null,
    r260_230: s.r230 ?? null,
    a340: s.a340 ?? null,
    hasSpectrum: !!(s.spec && Array.isArray(s.spec.wl) && s.spec.wl.length > 0)
  };
}
function assembleQcPassport(){
  const wfRuns = runs.filter(r => r && r.inWf && !r.isStd);
  const wfRunIds = new Set(wfRuns.map(r => r.id));
  const rows = wfRuns.map((r, idx) => {
    const uv = uvOf(r), xs = (uv && uv.xs) || [], ys = (uv && uv.ys) || [];
    const pool = poolRows(r);
    const integ = (r.integ && r.integ.length) ? integRows(r).map(g => ({
      a: +g.a.toFixed(4), b: +g.b.toFixed(4), apex: g.apex != null ? +g.apex.toFixed(4) : null,
      area: g.area != null ? +g.area.toFixed(3) : null, height: g.height != null ? +g.height.toFixed(3) : null,
      mg: massOf(g.area, r)
    })) : [];
    let winA = null, winB = null, source = 'none';
    if (pool) { winA = pool.a; winB = pool.b; source = 'shade'; }
    else if (integ.length) { winA = Math.min(...integ.map(x => x.a)); winB = Math.max(...integ.map(x => x.b)); source = 'integ'; }
    else if (xs.length >= 2) { winA = xs[0]; winB = xs[xs.length - 1]; source = 'trace'; }
    const thumbPts = [];
    if (xs.length >= 2 && winA != null && winB != null) {
      const span = Math.max(1e-6, winB - winA), pad = source === 'trace' ? 0 : span * 0.35;
      const lo = winA - pad, hi = winB + pad;
      const i0 = Math.max(0, lowerBound(xs, lo)), i1 = Math.min(xs.length - 1, lowerBound(xs, hi));
      const step = Math.max(1, Math.ceil((i1 - i0 + 1) / 80));
      for (let i = i0; i <= i1; i += step) thumbPts.push([+xs[i].toFixed(4), +ys[i].toFixed(3)]);
      if (i1 > i0 && thumbPts.length && thumbPts[thumbPts.length - 1][0] !== +xs[i1].toFixed(4)) thumbPts.push([+xs[i1].toFixed(4), +ys[i1].toFixed(3)]);
    }
    const linkedNdSamples = ndSamples.filter(s => s && s.runId === r.id).map(mapNdPassportSample);
    const ndSum = ndForRun(r);
    const gelLanes = [];
    gels.forEach(g => {
      if (!g) return;
      const labs = gelLabels(g), bndsAll = g.pix ? gelBands(g) : [];
      for (let i = 0; i < labs.length; i++) {
        if (laneAssign(g, i) !== r.id) continue;
        const ln = bndsAll[i], pur = ln ? lanePurity(g, ln) : null;
        gelLanes.push({
          gelId: g.id,
          gelName: g.name || '',
          laneIndex: i,
          label: labs[i] || '',
          purity: pur && pur.purity != null ? +pur.purity.toFixed(2) : null,
          purityBasis: opt.purBase || 'lane',
          purityEstimated: !!(pur && pur.est),
          bandCount: ln && ln.bands ? ln.bands.length : 0
        });
      }
    });
    return {
      index: idx,
      runId: r.id,
      stepTitle: stepTitle(r),
      runName: r.name || '',
      path: r.path ?? null,
      detector: {
        path: r.path ?? null,
        effPathMm: effPathMm(r),
        pathAssumed: pathAssumed(r), pathFromFile: !!r.pathFromFile,
        wavelengthNm: uvWl(uv) || null,
        curveName: (uv && uv.name) || ''
      },
      chromatogram: {
        hasData: source !== 'none',
        source,
        unit: xUnit(r),
        shade: String(r.shade || '').trim(),
        window: winA != null && winB != null ? [+winA.toFixed(4), +winB.toFixed(4)] : null,
        pool: pool ? (viaConc => ({label: pool.label, a: +pool.a.toFixed(4), b: +pool.b.toFixed(4), vol: pool.vol, volMl: pool.volMl, area: pool.area, mg: viaConc ? pool.mgArea : pool.mg, measured: !viaConc && !!pool.measured}))(!!(pool.measured && pool.src === 'btw')) : null,
        integ,
        points: thumbPts
      },
      nanodrop: linkedNdSamples.length ? {
        samples: linkedNdSamples,
        summary: ndSum ? {mgml: ndSum.mgml, mg: ndSum.mg, vol: ndSum.vol, r260_280: ndSum.r280, r280_260: ndSum.r280 > 0 ? +(1 / ndSum.r280).toFixed(4) : null} : null
      } : null,
      gelLanes
    };
  });
  const unlinkedNd = ndSamples.filter(s => s && (!s.runId || !wfRunIds.has(s.runId))).map(mapNdPassportSample);
  const unlinkedGelLanes = [];
  gels.forEach(g => {
    if (!g) return;
    const labs = gelLabels(g);
    for (let i = 0; i < labs.length; i++) {
      const asgn = laneAssign(g, i);
      if (asgn === 'marker') continue;
      if (!asgn || (!wfRunIds.has(asgn) && !PREP_LANE.includes(asgn) && !isManId(asgn))) {
        unlinkedGelLanes.push({gelId: g.id, gelName: g.name || '', laneIndex: i, label: labs[i] || ''});
      }
    }
  });
  return {rows, unlinkedNd, unlinkedGelLanes};
}
function syncQcPassportData(){
  const el = $('#qcPassportData'); if (!el) return null;
  if (!runs.length && !ndSamples.length && !gels.length) { if (el.textContent) el.textContent = ''; return null; }
  const res = assembleQcPassport();
  el.textContent = JSON.stringify(res);
  return res;
}
/* the margin kept under a text panel's content (Margin under text panels, pt), never so small that descenders touch the next item */
const textPad = fs => Math.max(fs*0.35, numOr(opt.wfPad, fs*0.8));
function composeRuns(list, cfg){
  const fs = fontSize(), cw = fs*0.56, pf = Math.max(5/0.75, fs*0.75), purL = opt.purRow && opt.purBase === 'tagged' ? pf*8.2 + 6 : 0, gelPadL = purL ? Math.max(fs*2.5, purL) : fs*2.5, gelPad = purL ? gelPadL + fs*0.6 : fs*2.5, n = list.length; if (!n) return {svg: null, geo: null};
  let Wt = cfg.W, chromH = cfg.chromH;
  /* grid: two panels per row, read left to right then down (for 3 or more steps) */
  const grid = cfg.layout === 'grid' && n > 2, row = (cfg.layout === 'row' || (cfg.layout === 'grid' && n === 2)) && n > 1, side = opt.gelPos === 'right', vgap = fs*2.8;
  let gap = fs*1.4;
  /* branches: par[i] is the panel panel i comes from; a panel that does not follow its predecessor skips ahead */
  const isAux = r => !!(r && (r.prep === 'assay' || r.prep === 'struct'));
  const par = wfParents(list), fromN = i => wfFromNoteOf(list[i]), edgeNote = i => fromN(i + 1) || arrowNote(list[i]);
  const skips = []; for (let i = 1; i < n; i++) if (par[i] >= 0 && par[i] !== i - 1 && !isAux(list[i]) && cfg.arrows) skips.push(i);
  /* a grid row holds two panels; a branch starts a new row */
  const gcell = []; if (grid) { let rw = 0, cl = 0; list.forEach((r, i) => { if (i > 0 && (cl === 2 || (par[i] >= 0 && par[i] !== i - 1 && !isAux(r)))) { rw++; cl = 0; } gcell.push({row: rw, col: cl}); cl++; }); }
  if (n > 1 && cfg.arrows) {
    if (row || grid) { const words = list.slice(0, -1).flatMap(r => poolLabel(r).split(' ')), nw = list.slice(0, -1).flatMap((r, i) => edgeNote(i).split(/\s+/)).reduce((m, w) => Math.max(m, textW(w, fs*0.8)), 0);
      gap = Math.max(fs*3.4, words.reduce((m,w) => Math.max(m, textW(w, fs*0.9)), 0) + 10, nw ? Math.min(fs*7.5, Math.max(nw + 8, fs*5.5)) : 0); }
    else gap = fs*3;
  }
  /* panel widths: equal, or weighted per run in the side-by-side workflow */
  const zPanel = r => r.wfZoom && r.wfZoomStyle === 'panel' && insetVisible(r, true), wts = list.map(r => row ? Math.max(0.2, numOr(r.wfW, 1))*(zPanel(r) ? 2 : 1) : 1), wsum = wts.reduce((a, b) => a + b, 0);
  const pw = wts.map(w => row ? (Wt - (n-1)*gap)*w/wsum : grid ? (Wt - gap)/2 : Wt);
  /* a panel too narrow for its two axes gets the room it needs, so the trace never shrinks to a sliver */
  /* and a trace too short for its axis titles gets taller, so the rotated titles never run into the panel title */
  let widened = 0, taller = 0; const ovL = [], ovR = [], minPw = pw.map(() => 0);
  const yTitle = Math.max(textW(opt.rylabel || '', fs), textW(opt.y2grad || '', fs), 12*fs*0.56) + fs;
  const sideK = r => opt.gelPos === 'right' && cfg.showGels && gelsFor(r).length ? Math.min(0.9, Math.max(0.3, numOr(opt.gelSide, 60)/100)) : 1;
  list.forEach((r, i) => { const k = sideK(r), c = buildRunSVG(r, {wPt: pw[i]*k, hPt: chromH, idp: 'dry-', nest: true}); const nGl = cfg.showGels && gelsFor(r).length ? Math.max(0, ...gelsFor(r).map(g => lanesFor(g, 'marker').length + lanesFor(g, r.id).length)) : 0, minGlW = !side && nGl > 6 ? gelPad + nGl*(5/0.75)*1.32 + fs*1.2 : 0; if (!c.geo) { ovL[i] = fs*4; ovR[i] = fs; const nd0 = Math.max(minGlW, purL && cfg.showGels && gelsFor(r).length ? gelPad + fs*4.5 : 0); minPw[i] = nd0; if (pw[i] < nd0) { pw[i] = nd0; widened = 1; } return; } ovL[i] = c.geo.L; ovR[i] = pw[i]*k - c.geo.R;
    { const zp = zPanel(r), minIn = zp ? fs*16 : r.wfZoom && insetVisible(r, true) ? fs*14.5 : fs*9.5; let need = c.geo.prep ? fs*(c.geo.prep === 'construct' ? 14 : c.geo.prep === 'assay' ? 15 : c.geo.prep === 'struct' ? 12.5 : 10.5) : zp ? pw[i] + Math.max(0, minIn - (c.geo.R - c.geo.L))/(0.5*k) : (pw[i]*k - (c.geo.R - c.geo.L) + minIn)/k; if (purL && cfg.showGels && gelsFor(r).length) need = Math.max(need, side ? Math.max(purL, need*k + fs*2.8) + fs*5 : gelPad + fs*4.5); if (minGlW) need = Math.max(need, minGlW); minPw[i] = need; if (pw[i] < need) { pw[i] = need; widened = 1; } }
    const bPlot = c.geo.plotB != null ? c.geo.plotB : c.geo.B, needH = chromH - (bPlot - c.geo.T) + Math.max(fs*9, yTitle); if (chromH < needH) { chromH = needH; taller = 1; } });
  if (widened) Wt = row ? pw.reduce((a, b) => a + b, 0) + (n-1)*gap : grid ? 2*Math.max(...pw) + gap : Math.max(...pw);
  if (widened && !row) pw.fill(grid ? (Wt - gap)/2 : Wt);
  /* the upstream band is as tall as its tallest panel's text at the width that panel really gets */
  if (cfg.bandH) cfg = Object.assign({}, cfg, {bandH: Math.max(cfg.bandH, ...list.map((r, i) => { const c = buildRunSVG(r, {wPt: pw[i], hPt: chromH, nest: true}); return c.geo && c.geo.used ? c.geo.used + textPad(fs) : 0; }))});
  /* panel titles borrow room from short neighbours before stepping down or wrapping. */
  const tInd = cfg.letters ? fs*1.45 : 0, tPad = fs*0.65, roomWOf = i => Math.max(fs*2.5, pw[i] - tInd - tPad);
  if (cfg.titles) {
    const anySh0 = list.some((r, i) => stepTitle(r) === r.name && textW(r.name, fs)*1.04 > roomWOf(i) && shortRunName(r) !== r.name);
    const nm0 = i => { const r = list[i]; let nm = stepTitle(r); if (anySh0 && nm === r.name) nm = shortRunName(r); return String(nm || ''); };
    const needRoom = (s, lines, fullFs) => {
      const ok = rw => { const f = fitPanelTitle(s, rw, fs, lines); return !f.truncated && (!fullFs || f.tfs === fs); };
      let lo = fs*2.5, hi = Math.max(lo, textW(s, fs)*1.06 + 2); if (!ok(hi)) return hi;
      for (let k = 0; k < 8; k++) { const mid = (lo + hi)/2; if (ok(mid)) hi = mid; else lo = mid; }
      return hi;
    };
    if (row && n > 1) {
      const want = list.map((_, i) => { const s = nm0(i), f0 = fitPanelTitle(s, roomWOf(i), fs, 2); if (!f0.truncated && f0.tfs === fs) return pw[i]; return Math.min(fs*14.5, Math.max(pw[i], tInd + tPad + needRoom(s, 2, true) + 0.5)); });
      const floor = list.map((_, i) => Math.max(minPw[i], pw[i]*0.78, tInd + tPad + Math.min(textW(nm0(i), fs)*1.04, fs*10)));
      const def = want.map((w, i) => Math.max(0, w - pw[i])), slk = floor.map((fl, i) => Math.max(0, pw[i] - Math.max(fl, want[i]))), tDef = def.reduce((a, b) => a + b, 0), tSlk = slk.reduce((a, b) => a + b, 0);
      if (tDef > 0.5 && tSlk > 0.5) { const move = Math.min(tDef, tSlk); for (let i = 0; i < n; i++) pw[i] += (def[i] ? move*(def[i]/tDef) : 0) - (slk[i] ? move*(slk[i]/tSlk) : 0); }
    }
    let twid = 0;
    list.forEach((_, i) => { const s = nm0(i); if (!fitPanelTitle(s, roomWOf(i), fs, 3).truncated) return; const wNeed = Math.min(fs*13.5, tInd + tPad + needRoom(s, 3, false) + 0.5); if (wNeed > pw[i] + 0.5) { pw[i] = wNeed; twid = 1; } });
    if (twid) { widened = 1; Wt = row ? pw.reduce((a, b) => a + b, 0) + (n-1)*gap : grid ? 2*Math.max(...pw) + gap : Math.max(...pw); if (!row) pw.fill(grid ? (Wt - gap)/2 : Wt); }
  }
  const anyShort = list.some((r, i) => stepTitle(r) === r.name && textW(r.name, fs)*1.04 > roomWOf(i) && shortRunName(r) !== r.name);
  const tFits = list.map((r, i) => { let nm = stepTitle(r); if (anyShort && nm === r.name) nm = shortRunName(r); return Object.assign({nm}, fitPanelTitle(nm, roomWOf(i), fs, 3)); });
  const maxTL = Math.max(1, ...tFits.map(t => t.lines.length)), titleH = cfg.titles ? (maxTL === 1 ? fs*1.8 : maxTL === 2 ? fs*2.95 : fs*2.95 + (maxTL - 2)*fs*1.12) : 0;
  const truncTitles = cfg.titles ? tFits.map((t, i) => t.truncated ? {id: list[i].id, letter: cfg.letters ? String.fromCharCode(65 + i + (cfg.letterOff || 0)) : '', full: t.nm, shown: t.lines.join(' ')} : null).filter(Boolean) : [];
  const scale = Math.max(0.2, numOr(opt.gelScale, 100)/100), extraGap = Math.max(0, numOr(opt.gelGap, 0));
  const gH = chromH*Math.max(1, scale), shared = new Map();
  /* gels span the trace's plot area, so their lanes line up under the fractions they came from */
  const gelW = i => Math.max(fs*4, Math.min(pw[i] - gelPad, (pw[i] - ovL[i] - ovR[i])*scale));
  /* steps without a gel get a labelled empty slot, so a missing gel reads as missing, not skipped */
  let slotH = 0, slotTop = 0; const anyGel = cfg.showGels && !cfg.single && list.some(x => gelsFor(x).length);
  if (cfg.showGels) {
    const items = list.flatMap(r => gelsFor(r).map(g => ({r, g, idx: lanesFor(g, 'marker').concat(lanesFor(g, r.id)).sort((a, b) => a - b)})));
    /* the main band's mass, taken from the most reliable gel (a marked target, then the protein's size, then the strongest band) */
    const focus = opt.gelView === 'focus' && !cfg.fullGels;
    let mw = numOr(opt.gelFocusKda, NaN), guess = false;
    if (focus) {
      if (!(mw > 0)) { const rank = w => /marked|set/.test(w) ? 3 : /protein/.test(w) ? 2 : 1; let best = null;
        items.forEach(it => { gelFocusWin(it.g, it.idx); const f = it.g._focus; if (f && f.mw && (!best || rank(f.why) > rank(best.why))) best = f; }); mw = best ? best.mw : NaN; if (best) items.forEach(it => { it.g._focus = best; }); }
      /* with no protein size, the strongest band is often lysate or tag, not the protein: show the whole gel instead of guessing */
      guess = !(numOr(opt.gelFocusKda, NaN) > 0) && items.length && items.every(it => !it.g._focus || /strongest/.test(it.g._focus.why || ''));
      if (guess) { mw = NaN; items.forEach(it => { if (it.g._focus) it.g._focus = {mw: null, why: 'none'}; }); }
    }
    const sp = Math.max(1.2, numOr(opt.gelSpan, 2.5));
    /* keep the free tag in view too, so the gel shows that cleavage worked */
    const tagK = (() => { const t = protForms()[2]; const k = t ? t.mass/1000 : numOr(opt.tagKda, NaN); return k >= 6 ? k : NaN; })();
    items.forEach(it => { it.win = focus && !guess ? (gelWinForMass(it.g, mw, sp, tagK) || gelFocusWin(it.g, it.idx)) : null; });
    /* natural sizes first, then the median height and the tallest label band for all */
    const sideOf = it => side && gelsFor(it.r).length, wOf = it => gelW(list.indexOf(it.r));
    /* fillH: the height at which a gel's lanes fill the plot width at true proportions; a gel with many lanes may also use the panel's margin */
    const fullW = it => Math.max(wOf(it), pw[list.indexOf(it.r)] - gelPad);
    items.forEach(it => { if (sideOf(it)) return; it.fillP = gelPart(it.g, 0, 0, wOf(it), gH, it.idx, false, {fit: true, win: it.win, fixedH: 1e5}).fillH; it.fillW = gelPart(it.g, 0, 0, fullW(it), gH, it.idx, false, {fit: true, win: it.win, fixedH: 1e5}).fillH; });
    const fill = items.map(it => (wOf(it)/it.idx.length < 7.5 ? it.fillW : it.fillP) || 0).filter(v => v > 0).sort((a, b) => a - b);
    /* the tallest height at which every gel still fits its width without distortion, so all gels share one height */
    const Hc = fill.length ? Math.min(gH, fill[(fill.length - 1) >> 1])*(cfg.gelK || 1) : 0;
    items.forEach(it => { it.wide = (it.fillP > 0 && it.fillP < Hc*0.98) || wOf(it)/it.idx.length < fs*1.8; it.gw = it.wide ? fullW(it) : wOf(it); });
    const dry0 = items.map(it => gelPart(it.g, 0, 0, it.gw || wOf(it), gH, it.idx, false, {fit: true, win: it.win, fixedH: Hc}));
    const lm = Math.max(0, ...dry0.map(d => d.labMode || 0)), vfm = Math.min(...dry0.filter(d => d.labMode === 2).map(d => d.vf), Infinity);
    const dry = items.map(it => gelPart(it.g, 0, 0, it.gw || wOf(it), gH, it.idx, false, {fit: true, win: it.win, fixedH: Hc, labMode: lm, vf: isFinite(vfm) ? vfm : 0})), lh = Math.max(0, ...dry.map(d => d.labH || 0));
    /* a gel scaled up past its panel widens the panel (and the figure) instead of stopping at the edge */
    const zOf = r => cfg.single ? 1 : Math.min(3, Math.max(0.3, numOr(r.gelZ, 1)));
    items.forEach(it => { it.hb = it.wide ? Math.min(Hc, it.fillW || Hc) : Hc; const z = zOf(it.r); if (z <= 1 || sideOf(it)) return;
      const i = list.indexOf(it.r), d = gelPart(it.g, 0, 0, 1e5, 1e5, it.idx, false, {fit: true, win: it.win, fixedH: it.hb*z, labMode: lm, vf: isFinite(vfm) ? vfm : 0});
      const need = d.iw + (d.arrowW || 0) + gelPad; if (need > pw[i]) { if (row) { pw[i] = need; widened = 1; Wt = pw.reduce((a, b) => a + b, 0) + (n-1)*gap; } else { pw.fill(Math.max(pw[0], need)); Wt = grid ? 2*pw[0] + gap : pw[0]; widened = 1; } } });
    /* label style and label band from the gels as they will really be drawn (after each run's Gel size ×), one style for all */
    const realW = it => { const i = list.indexOf(it.r), z = zOf(it.r); return z > 1 ? pw[i] - gelPad : Math.min(pw[i] - gelPad, (it.gw || wOf(it))*z); };
    const dry1 = items.filter(it => !sideOf(it)).map(it => gelPart(it.g, 0, 0, realW(it), gH, it.idx, false, {fit: true, win: it.win, fixedH: it.hb*zOf(it.r)}));
    const lm2 = Math.max(lm, ...dry1.map(d => d.labMode || 0)), vf2 = Math.min(isFinite(vfm) ? vfm : Infinity, ...dry1.filter(d => d.labMode === 2).map(d => d.vf));
    const vfx = isFinite(vf2) ? Math.max(6, vf2) : 0;
    const lh2 = Math.max(lh, ...items.filter(it => !sideOf(it)).map(it => gelPart(it.g, 0, 0, realW(it), gH, it.idx, false, {fit: true, win: it.win, fixedH: it.hb*zOf(it.r), labMode: lm2, vf: vfx}).labH || 0));
    const tam = Math.max(0, ...dry1.map(d => d.taMode || 0)); slotH = Math.min(Hc*0.45, fs*7); slotTop = lh2;
    items.forEach(it => shared.set(it.r.id + ':' + it.g.id, {win: it.win, fixedH: it.hb, wide: it.wide, labH: lh2, labMode: lm2, vf: vfx, taMode: tam}));
  }
  { const ws = list.filter(r => !r.prep).map(r => uvWl(uvOf(r))); WF_WL = list.length > 1 ? (ws.length && ws.every(w => w && w === ws[0]) ? ws[0] : '') : undefined; }
  COND_N = cfg.single ? 0 : Math.max(0, ...list.map((r, i) => condLineCount(r, pw[i]*(opt.gelPos === 'right' && cfg.showGels && gelsFor(r).length ? Math.min(0.9, Math.max(0.3, numOr(opt.gelSide, 60)/100)) : 1))));
  if (COND_N) chromH += COND_N*fs*0.75*1.2 + fs*0.5;
  /* a Concentrated panel lines its plot up with the chromatograms beside it */
  NC_ALIGN = null; if (list.some(r => r.prep === 'ndconc')) { const k = list.findIndex(r => !r.prep); if (k >= 0) { const c = buildRunSVG(list[k], {wPt: pw[k], hPt: chromH, idp: 'al-', nest: true}); if (c.geo) NC_ALIGN = {T: c.geo.T, B: c.geo.B}; } }
  const panels = list.map((r, i) => {
    const gl = cfg.showGels ? gelsFor(r) : [], sideHere = side && gl.length, gz = cfg.single ? 1 : Math.min(3, Math.max(0.3, numOr(r.gelZ, 1)));
    const chartW = sideHere ? pw[i]*Math.min(0.9, Math.max(0.3, numOr(opt.gelSide, 60)/100)) : pw[i];
    const chart = buildRunSVG(r, {wPt: chartW, hPt: chromH, idp: `p${i}-`, nest: true});
    const L = chart.geo ? chart.geo.L : fs*4, R = chart.geo ? chart.geo.R : chartW;
    /* a wide stacked panel spreads its connectors far sideways: give them a little more drop so they don't run flat */
    const connH = gl.length && !sideHere ? (cfg.connectors ? fs*1.9 + (!row && chart.geo ? Math.min(fs*2.2, 0.06*(chart.geo.R - chart.geo.L)) : 0) : fs*0.8) + extraGap : 0;
    const off = r.gelOff || {};
    /* a text or construct panel outside the side-by-side layout is only as tall as its content plus the margin, so its gel or the next step follows it closely */
    const ch = cfg.bandH ? cfg.bandH : r.prep && r.prep !== 'assay' && !row && chart.geo && chart.geo.used ? Math.min(chromH, chart.geo.used + textPad(fs)) : (chart.geo && chart.geo.H > chromH ? chart.geo.H : chromH);
    /* and the panel's own frame ends there too (its drawing is never clipped, overflow is visible), so in a grid row beside a chromatogram it is not a whole chart tall */
    if (!cfg.bandH && r.prep && ch < chromH && chart.svg) chart.svg = chart.svg.replace(`height="${r2(chromH)}" viewBox="0 0 ${r2(chartW)} ${r2(chromH)}"`, `height="${r2(ch)}" viewBox="0 0 ${r2(chartW)} ${r2(ch)}"`);
    let gy = sideHere ? titleH + (chart.geo ? chart.geo.T : 0) : titleH + ch + connH, bottom = titleH + (chart.svg ? ch : 0);
    const gi = gl.map(g => {
      const idx = lanesFor(g, 'marker').concat(lanesFor(g, r.id)).sort((a,b) => a - b);
      let gx, gw;
      if (sideHere) { const x0 = Math.max(chartW + fs*2.8 + extraGap, purL), avail = Math.max(fs*4, pw[i] - x0 - (purL ? fs*0.6 : 0)); gw = avail; gx = x0; }
      else { const avail = R - L, maxGw = pw[i] - gelPad; const sh0 = shared.get(r.id + ':' + g.id) || {}; gw = gz > 1 ? maxGw : Math.min(maxGw, (sh0.wide ? Math.max(gelW(i), maxGw) : gelW(i))*gz); gx = r.prep || opt.gelAlign === 'left' ? L : opt.gelAlign === 'right' ? R - gw : L + (avail - gw)/2; gx = Math.max(r.prep ? (purL || fs*0.3) : gelPadL, Math.min(pw[i] - (purL ? fs*0.6 : 0) - gw, gx)); }
      const sh = shared.get(r.id + ':' + g.id) || {}, view = {fit: true, win: sh.win, fixedH: sideHere ? 0 : sh.fixedH*gz, labH: sh.labH, labMode: sideHere ? null : sh.labMode, vf: sideHere ? 0 : sh.vf, taMode: sideHere ? null : sh.taMode, align: sideHere ? 'left' : opt.gelAlign, minH: sideHere ? chromH*0.75 : 0, spill: (row && i < n - 1) || (grid && gcell[i].col === 0 && i < n - 1 && gcell[i + 1].row === gcell[i].row) ? gap*0.8 : 0};
      const dry = gelPart(g, 0, 0, gw, gH, idx, false, view), o = off[g.id] || {dx: 0, dy: 0};
      const item = {g, idx, gx: gx + o.dx, gy: gy + o.dy, gw, h: dry.h, view};
      gy += dry.h + fs*0.8; bottom = Math.max(bottom, item.gy + dry.h);
      return item; });
    let slot = null;
    if (FIG_SCREEN && anyGel && !gl.length && !r.prep && opt.noGelSlot !== false && chart.geo && slotH > 0) { const sw = Math.min(pw[i] - fs*0.5, Math.max(fs*10.5, Math.min(fs*12, (R - L)*0.7))), y0s = titleH + ch + (cfg.connectors ? fs*1.9 : fs*0.8) + slotTop;
      slot = {x: Math.max(fs*0.25, L + (R - L - sw)/2), y: y0s, w: sw, h: slotH}; bottom = Math.max(bottom, y0s + slotH); }
    return {r, chart, gi, h: bottom, chartW, sideHere, slot, ch};
  });
  WF_WL = undefined; COND_N = 0;
  const pos = []; let Ht = 0, yAcc = 0, xAcc = 0;
  const rowH = grid ? [] : null; if (grid) panels.forEach((p, i) => { const k = gcell[i].row; rowH[k] = Math.max(rowH[k] || 0, p.h); });
  panels.forEach((p, i) => { if (row) { pos.push({x: xAcc, y: 0}); xAcc += pw[i] + gap; Ht = Math.max(Ht, p.h); }
    else if (grid) { const k = gcell[i].row, y = rowH.slice(0, k).reduce((a, b) => a + b + vgap, 0); pos.push({x: i === n - 1 && gcell[i].col === 0 && (par[i] === i - 1 || isAux(list[i])) ? (Wt - pw[i])/2 : gcell[i].col*(pw[0] + gap), y}); Ht = Math.max(Ht, y + rowH[k]); }
    else { pos.push({x: 0, y: yAcc}); yAcc += p.h + (i < n-1 ? gap : 0); Ht = yAcc; } });
  /* panels the user dragged: add the offset (never left of or above the figure) and grow the figure to hold them */
  const W0 = Wt, H0 = Ht + fs*0.4;
  panels.forEach((p, i) => { const dx = numOr(list[i].wfDx, 0), dy = numOr(list[i].wfDy, 0); if (!dx && !dy) return;
    pos[i].x = Math.max(0, pos[i].x + dx); pos[i].y = Math.max(0, pos[i].y + dy); Wt = Math.max(Wt, pos[i].x + pw[i]); Ht = Math.max(Ht, pos[i].y + p.h); });
  Ht += fs*0.4;
  /* a branch that skips panels is routed round them: over the top in a row, down a rail on the left in a stack or a grid */
  const railBase = fs*1.3, topPad = row && skips.length ? railBase + skips.length*fs : 0, leftPad = !row && skips.length ? fs*0.8 + skips.length*fs*0.6 : 0;
  if (topPad) { pos.forEach(q => { q.y += topPad; }); Ht += topPad; }
  if (leftPad) { pos.forEach(q => { q.x += leftPad; }); Wt += leftPad; }
  const defs = new Map(), body = [], links = [], gelBoxes = [], zoomInsets = [];
  panels.forEach((p, i) => {
    const {x, y} = pos[i];
    if (cfg.titles) {
      const tf = tFits[i], tl = tf.lines, ind = cfg.letters ? fs*1.45 : 0, tfa = tf.tfs < fs ? ` font-size="${r2(tf.tfs)}"` : '', stepY = tf.tfs < fs ? Math.max(tf.tfs*1.16, fs*1.06) : fs*1.15;
      const l1 = cfg.letters ? `<tspan font-weight="bold">${String.fromCharCode(65 + i + (cfg.letterOff || 0))}</tspan>  <tspan x="${r2(x + ind)}"${tfa}>${esc(tl[0])}</tspan>` : esc(tl[0]);
      body.push(`<text x="${r2(x)}" y="${r2(y + fs*1.1)}"${!cfg.letters && tfa ? tfa : ''} fill="#000000">${l1}</text>`);
      for (let li = 1; li < tl.length; li++) body.push(`<text x="${r2(x + ind)}" y="${r2(y + fs*1.1 + li*stepY)}"${tfa} fill="#000000">${esc(tl[li])}</text>`);
      if (FIG_SCREEN && tf.truncated) { const lastL = tl[tl.length - 1], uy = y + fs*1.1 + (tl.length - 1)*stepY + 1.8, ux = x + (tl.length > 1 || cfg.letters ? ind : 0);
        body.push(`<line class="wf-trunc-mark" x1="${r2(ux)}" y1="${r2(uy)}" x2="${r2(Math.min(x + pw[i] - fs*0.3, ux + textW(lastL, tf.tfs)*1.04))}" y2="${r2(uy)}" stroke="#d97706" stroke-width="0.9" stroke-dasharray="2 1.5"/>`); }
    }
    if (p.chart.svg) body.push(`<g data-wfp="${esc(p.r.id)}" transform="translate(${r2(x)} ${r2(y + titleH)})">${p.chart.svg}</g>`);
    if (p.chart.geo && p.chart.geo.zoomInset) zoomInsets.push(Object.assign({}, p.chart.geo.zoomInset, {ox: x, oy: y + titleH, panelId: p.r.id}));
    if (p.slot) { const q = p.slot; body.push(`<rect x="${r2(x + q.x)}" y="${r2(y + q.y)}" width="${r2(q.w)}" height="${r2(q.h)}" fill="none" stroke="#999999" stroke-width="0.6" stroke-dasharray="2 2"/><text x="${r2(x + q.x + q.w/2)}" y="${r2(y + q.y + q.h/2 + fs*0.3)}" text-anchor="middle" font-size="${r2(fs*0.8)}" fill="#777777">no gel for this step</text><text x="${r2(x + q.x + q.w/2)}" y="${r2(y + q.y + q.h/2 + fs*1.2)}" text-anchor="middle" font-size="${r2(fs*0.65)}" fill="#999999">(not in exports)</text>`); }
    p.gi.forEach((gg, k) => {
      const gy = y + gg.gy, part = gelPart(gg.g, x + gg.gx, gy, gg.gw, gH, gg.idx, false, gg.view); defs.set(part.id, part.defs);
      gelBoxes.push({run: p.r, gid: gg.g.id, x: part.ix, y: part.top, w: part.iw, h: part.h});
      if (k === 0 && cfg.connectors && p.chart.geo && !p.sideHere && !p.r.prep) {
        const cg = p.chart.geo, oy = y + titleH + (cg.oyMain || 0), yAxis = oy + cg.B, yTk = yAxis + fs*0.45, yLow = y + titleH + p.ch + 1, y2c = gy - 1, fromAxis = opt.linkFrom !== 'below';
        const pd = poolDark(), gray = '#7d7d7d', yBr = yLow + fs*0.45, LLc = laneLinks();
        if (y2c > yBr + 2) gg.idx.filter(li => laneAssign(gg.g, li) === p.r.id).forEach(li => {
          const t = laneTarget(p.r, part.labels[li], cg); if (!t) return;
          const lk = LLc.get(gg.g.id + ':' + li), X2 = part.laneX(li), y2 = part.labTop ? Math.max(y2c, part.labTop(li) - 1.5) : y2c, ym = (yBr + y2)/2, col = lk ? lk.color : t.pool ? pd : gray, w = lk || t.pool ? Math.max(0.1, numOr(opt.lw, 0.75)) : 0.5;
          if (t.x !== undefined) {
            const X1 = x + cg.px(t.x);
            if (fromAxis) links.push(`<line x1="${r2(X1)}" y1="${r2(yAxis)}" x2="${r2(X1)}" y2="${r2(yTk)}" stroke="${col}" stroke-width="0.5" stroke-dasharray="1.5 1.5"/>`);
            links.push(`<path d="M${r2(X1)} ${r2(yLow)}L${r2(X1)} ${r2(yBr)}C${r2(X1)} ${r2(ym)} ${r2(X2)} ${r2(ym)} ${r2(X2)} ${r2(y2)}" fill="none" stroke="${col}" stroke-width="${w}"/>`);
          } else {
            const Xa = x + cg.px(t.a), Xb = x + cg.px(t.b), Xc = (Xa + Xb)/2;
            if (fromAxis) [Xa, Xb].forEach(X => { links.push(`<line x1="${r2(X)}" y1="${r2(yAxis)}" x2="${r2(X)}" y2="${r2(yTk)}" stroke="${col}" stroke-width="0.5" stroke-dasharray="1.5 1.5"/>`); links.push(`<line x1="${r2(X)}" y1="${r2(yLow)}" x2="${r2(X)}" y2="${r2(yBr)}" stroke="${col}" stroke-width="0.5" stroke-dasharray="1.5 1.5"/>`); });
            links.push(`<path d="M${r2(Xa)} ${r2(yBr - fs*0.35)}L${r2(Xa)} ${r2(yBr)}L${r2(Xb)} ${r2(yBr)}L${r2(Xb)} ${r2(yBr - fs*0.35)}M${r2(Xc)} ${r2(yBr)}C${r2(Xc)} ${r2(ym)} ${r2(X2)} ${r2(ym)} ${r2(X2)} ${r2(y2)}" fill="none" stroke="${col}" stroke-width="${w}"/>`);
          }
        });
      }
      body.push(part.s);
    });
  });
  if (n > 1 && cfg.arrows) {
    const pc = poolDark();
    /* an arrow between panels that are not level (one was dragged): a manhattan route */
    const orthoArrow = (xa, ya, xb, yb, dir) => {
      if (dir === 'x') {
        const xm = (xa + xb) / 2;
        return `<path d="M${r2(xa)} ${r2(ya)}H${r2(xm)}V${r2(yb)}H${r2(xb - 4)}" stroke-width="1" fill="none"/><path d="M${r2(xb)} ${r2(yb)}L${r2(xb - 5)} ${r2(yb - 2.6)}L${r2(xb - 5)} ${r2(yb + 2.6)}Z" stroke="none"/>`;
      } else {
        const ym = (ya + yb) / 2;
        return `<path d="M${r2(xa)} ${r2(ya)}V${r2(ym)}H${r2(xb)}V${r2(yb - 4)}" stroke-width="1" fill="none"/><path d="M${r2(xb)} ${r2(yb)}L${r2(xb - 2.6)} ${r2(yb - 5)}L${r2(xb + 2.6)} ${r2(yb - 5)}Z" stroke="none"/>`;
      }
    };
    body.push(`<g fill="#000000" stroke="#000000">`);
    for (let i=0;i<n-1;i++){
      if (par[i + 1] !== i || isAux(list[i + 1]) || isAux(list[i])) continue;
      const lab = poolLabel(list[i]), note = edgeNote(i), nf = Math.max(5, fs*0.8), lf = Math.max(5, fs*0.9), eid = ` data-wfe="${esc(list[i].id)}>${esc(list[i + 1].id)}"`;
      /* the note wraps to the gap's width and sits under the arrow */
      const wrapN = (t, w) => { const room = Math.max(6, Math.floor(w/(nf*0.52))), out = []; let ln = ''; t.replace(/(\d) (°C|°|mM|µM|M|h|min|mL|µL|kDa|%)(?=\s|,|$)/g, '$1\u00a0$2').split(/ +/).forEach(x => { if (ln && (ln + ' ' + x).length > room) { out.push(ln); ln = x; } else ln = ln ? ln + ' ' + x : x; }); if (ln) out.push(ln); return out; };
      if (grid && gcell[i + 1].row !== gcell[i].row) {
        /* end of a grid row: an elbow from under this panel to the top of the first panel on the next row */
        /* from below the row, down onto the next panel's letter, so it never lands on a title */
        const xa = pos[i].x + pw[i]/2, xb = pos[i+1].x + fs*0.4, y1 = pos[i].y + rowH[gcell[i].row] + fs*0.5, y2 = pos[i+1].y + fs*0.1, ym = Math.max(y1 + fs*0.4, y2 - vgap*0.45);
        body.push(`<path${eid} d="M${r2(xa)} ${r2(y1)}V${r2(ym)}H${r2(xb)}V${r2(y2 - 5)}" fill="none" stroke-width="1"/>`);
        body.push(`<path d="M${r2(xb)} ${r2(y2)}L${r2(xb - 2.6)} ${r2(y2 - 5)}L${r2(xb + 2.6)} ${r2(y2 - 5)}Z" stroke="none"/>`);
        if (lab || note) body.push(`<text x="${r2((xa + xb)/2)}" y="${r2(ym - 3)}" text-anchor="middle" stroke="none" fill="${pc}" font-size="${r2(lf)}">${esc(lab)}${note ? `<tspan fill="#444444" font-size="${r2(nf)}">${lab ? ', ' : ''}${esc(note)}</tspan>` : ''}</text>`);
      } else if (row || grid) {
        const x1 = pos[i].x + pw[i] + 3, x2 = pos[i+1].x - 3, ay1 = pos[i].y + titleH + (cfg.bandH ? Math.min(fs*2.9, cfg.bandH*0.45) : Math.min(panels[i].ch, panels[i+1].ch)*0.45), ay2 = ay1 - pos[i].y + pos[i+1].y, ay = (ay1 + ay2)/2, words = lab ? lab.split(' ') : [];
        if (ay1 === ay2) {
          body.push(`<line${eid} x1="${r2(x1)}" y1="${r2(ay)}" x2="${r2(x2 - 4)}" y2="${r2(ay)}" stroke-width="1"/>`);
          body.push(`<path d="M${r2(x2)} ${r2(ay)}L${r2(x2 - 5)} ${r2(ay - 2.6)}L${r2(x2 - 5)} ${r2(ay + 2.6)}Z" stroke="none"/>`);
        } else body.push(orthoArrow(x1, ay1, x2, ay2, 'x').replace('<path', '<path' + eid));
        words.forEach((w, k) => body.push(`<text x="${r2((x1 + x2)/2)}" y="${r2(ay - 4 - (words.length - 1 - k)*fs*1.1)}" text-anchor="middle" stroke="none" fill="${pc}" font-size="${r2(lf)}">${esc(w)}</text>`));
        if (note) wrapN(note, x2 - x1).forEach((t, k) => body.push(`<text x="${r2((x1 + x2)/2)}" y="${r2(ay + nf*1.25 + k*nf*1.1)}" text-anchor="middle" stroke="none" fill="#444444" font-size="${r2(nf)}">${esc(t)}</text>`));
      } else {
        const ax = fs*1.2 + pos[i].x, ax2 = fs*1.2 + pos[i+1].x, y1 = pos[i].y + panels[i].h + 3, y2 = pos[i+1].y - 3;
        if (ax === ax2) {
          body.push(`<line${eid} x1="${r2(ax)}" y1="${r2(y1)}" x2="${r2(ax)}" y2="${r2(y2 - 4)}" stroke-width="1"/>`);
          body.push(`<path d="M${r2(ax)} ${r2(y2)}L${r2(ax - 2.6)} ${r2(y2 - 5)}L${r2(ax + 2.6)} ${r2(y2 - 5)}Z" stroke="none"/>`);
        } else body.push(orthoArrow(ax, y1, ax2, y2, 'y').replace('<path', '<path' + eid));
        if (lab || note) body.push(`<text x="${r2(ax + fs*0.8)}" y="${r2((y1 + y2)/2 + fs*0.35)}" stroke="none" fill="${pc}" font-size="${r2(lf)}">${esc(lab)}${note ? `<tspan fill="#444444" font-size="${r2(nf)}">${lab ? ', ' : ''}${esc(note)}</tspan>` : ''}</text>`);
      }
    }
    /* the extra branches: from the end of the parent's arrow, round the panels in between, onto the branch */
    skips.forEach((c, k) => { const q = par[c], nf = Math.max(5, fs*0.8), txt = [poolLabel(list[q]), fromN(c)].filter(Boolean).join(', '), eid = `data-wfe="${esc(list[q].id)}>${esc(list[c].id)}"`;
      if (row) {
        const x1 = pos[q].x + pw[q] + 3, x2 = pos[c].x - 3, xt = x1 + 4, xd = x2 - gap*0.4, yT = railBase + k*fs, ay = pos[q].y + titleH + (cfg.bandH ? Math.min(fs*2.9, cfg.bandH*0.45) : Math.min(panels[q].ch, panels[Math.min(n - 1, q + 1)].ch)*0.45);
        body.push(`<path ${eid} d="M${r2(xt)} ${r2(ay)}V${r2(yT)}H${r2(xd)}V${r2(ay)}H${r2(x2 - 4)}" fill="none" stroke-width="1"/>`);
        body.push(`<path d="M${r2(x2)} ${r2(ay)}L${r2(x2 - 5)} ${r2(ay - 2.6)}L${r2(x2 - 5)} ${r2(ay + 2.6)}Z" stroke="none"/>`);
        if (txt) body.push(`<text x="${r2((xt + xd)/2)}" y="${r2(yT - 2)}" text-anchor="middle" stroke="none" fill="#444444" font-size="${r2(nf)}">${esc(txt)}</text>`);
      } else {
        const railX = fs*0.5 + k*fs*0.6, xs = grid ? pos[q].x + pw[q]/2 : leftPad + fs*1.2, xe = grid ? pos[c].x + fs*0.4 : xs,
          y1 = grid ? pos[q].y + rowH[gcell[q].row] + fs*0.5 : pos[q].y + panels[q].h + 3, y2 = grid ? pos[c].y + fs*0.1 : pos[c].y - 3, yA = y1 + fs*0.5, yB = Math.max(yA + fs*0.5, y2 - 5 - fs*0.5);
        body.push(`<path ${eid} d="M${r2(xs)} ${r2(y1)}V${r2(yA)}H${r2(railX)}V${r2(yB)}H${r2(xe)}V${r2(y2 - 5)}" fill="none" stroke-width="1"/>`);
        body.push(`<path d="M${r2(xe)} ${r2(y2)}L${r2(xe - 2.6)} ${r2(y2 - 5)}L${r2(xe + 2.6)} ${r2(y2 - 5)}Z" stroke="none"/>`);
        if (txt) body.push(`<text x="${r2(xe + fs*0.6)}" y="${r2(yB - 3)}" text-anchor="start" stroke="none" fill="#444444" font-size="${r2(nf)}">${esc(txt)}</text>`);
      } });
    body.push('</g>');
  }
  if (cfg.raw) return {body: links.join('') + body.join(''), defs, geo: {W: Wt, H: Ht, W0, H0, comp: true, gelBoxes, zoomInsets, truncTitles, widened: widened ? cfg.W : 0, taller: taller ? cfg.chromH : 0, pos: pos.map((q, i) => ({x: q.x, y: q.y, w: pw[i], h: panels[i].h, id: list[i].id, th: titleH}))}};
  const s = [svgHead(Wt, Ht)];
  if (defs.size) s.push(`<defs>${[...defs.values()].join('')}</defs>`);
  if (opt.bg) s.push(`<rect width="${r2(Wt)}" height="${r2(Ht)}" fill="#ffffff"/>`);
  s.push(links.join(''), body.join(''), '</svg>');
  const chart = cfg.single && panels[0].chart.geo ? {g: panels[0].chart.geo, ox: pos[0].x, oy: pos[0].y + titleH + (panels[0].chart.geo.oyMain || 0), run: list[0]} : null;
  return {svg: s.join(''), geo: {W: Wt, H: Ht, W0, H0, comp: true, chart, gelBoxes, zoomInsets, truncTitles, zoomInset: cfg.single && zoomInsets[0] ? zoomInsets[0] : null, widened: widened ? cfg.W : 0, taller: taller ? cfg.chromH : 0, pos: pos.map((q, i) => ({x: q.x, y: q.y, w: pw[i], h: panels[i].h, id: list[i].id, th: titleH}))}};
}
function buildRunFig(run){
  const pAssays = assays.filter(a => a && a.runId === run.id && (!a.display || a.display.visible !== false) && a.display && a.display.placement === 'panel');
  if ((!opt.runGel || !gelsFor(run).length) && !pAssays.length) return buildRunSVG(run);
  return composeRuns([run].concat(pAssays.map(assayPanelObj)), {single: !pAssays.length, layout: pAssays.length ? 'row' : 'stack', W: (pAssays.length ? numOr(opt.w,3.5)*1.9 : numOr(opt.w,3.5))*72, chromH: numOr(opt.h,2.6)*72, titles: !!opt.runTitle || !!pAssays.length, letters: !!(opt.wfLetters && pAssays.length), showGels: !!opt.runGel, connectors: opt.connectors, arrows: false, gelMaxH: numOr(opt.wfGelH,1.8)*72});
}
/* the final pool's amount as a line under the workflow, so the figure states what came out */
const sig2 = v => v >= 100 ? fmt(v, 0) : v >= 10 ? fmt(v, 1) : v >= 1 ? fmt(v, 2) : v >= 0.1 || v === 0 ? fmt(v, 2) : fmt(v, 3);
function finalYield(path){
  const allRows = sumRows(), rows = path ? allRows.filter(x => path.includes(x.r)) : allRows, mgOf = allRows.mgOf || (() => null);
  /* the last column counts when its pool has a UV mass, or when the step after it (a concentration) was measured, even with no UV mass (a minutes axis without flow, #2022) */
  const fin = rows.slice().reverse().find(x => mgOf(x) !== null || (prep.on && btwMg(x.r))); if (!fin) return null;
  /* the final sample's own concentration and volume, when entered, give the amount kept; the last pool stays the chromatography figure */
  const bw = prep.on ? btwMg(fin.r) : null, kc = bw && bw.mg != null && (fin.p.viaConc || mgOf(fin) === null) ? bw.mg : null, pm = kc !== null ? kc : mgOf(fin);
  let fc = (!path || wfBranches().length <= 1) && prep.on ? numOr(prep.finConc, null) : null, fv = (!path || wfBranches().length <= 1) && prep.on ? numOr(prep.finVol, null) : null, meas = fc !== null && fv !== null && fc >= 0 && fv >= 0;
  let manLoad = null, manStep = null;
  /* no final sample entered: a measured step without a chromatogram after the last pool (a concentration, a buffer exchange) is what was kept */
  if (!meas && prep.on) { const wf = path || wfList(); for (let j = wf.indexOf(fin.r) + 1; j > 0 && j < wf.length; j++) { if (!wf[j].prep) break; if (wf[j].prep === 'manual' && manMg(wf[j].man) !== null) { const m = wf[j].man; fc = numOr(m.conc, null); fv = numOr(m.vol, null); meas = true; manLoad = pm; manStep = wf[j]; } } }
  const mg = meas ? fc*fv : pm;
  const cL = prep.on ? numOr(prep.cultureL, 0) : 0, cG = prep.on ? numOr(prep.pellet, 0) : 0, perG = cG > 0 ? mg/cG : null;
  const poolVol = fin.nd && fin.nd.mg !== null ? fin.nd.vol : fin.p && fin.p.measured ? fin.p.measVol : fin.p && fin.p.volMl >= 0 ? fin.p.volMl : null;
  const oddRow = rows.find(x => x.yld > 100 || x.stepY > 105);
  return {fin, manStep, k: allRows.indexOf(fin), mg, poolMg: pm, fromConc: kc !== null, poolVol, poolPerL: cL > 0 ? pm/cL : null, meas, fc, fv, perL: cL > 0 ? mg/cL : null, perG, cL, basis: meas ? 'final' : kc !== null && mgOf(fin) === null ? 'nd' : allRows.basis, poolBasis: allRows.basis, pur: meas ? null : fin.pur, purEst: meas ? false : fin.purEst,
    perGTxt: perG == null ? '' : `${sig2(perG)} mg per g of wet cells`, odd: !!oddRow, oddRow,
    loaded: (() => { if (manLoad > 0) return {mg: manLoad, kept: false, r: manStep || fin.r}; const i = rows.indexOf(fin); if (i < 1) return null; const pr = rows[i - 1], k = prep.on ? loadedAfter(pr.r) : null; return k ? {mg: k, kept: true, r: fin.r} : mgOf(pr) > 0 ? {mg: mgOf(pr), kept: false, r: fin.r} : null; })(),
    purTyped: prep.on && hasTxt(prep.qcPurity) && (meas || fin.pur == null), qcPurity: prep.on && hasTxt(prep.qcPurity) ? prep.qcPurity : null}; }
function finalYields(){
  const paths = wfBranches(); if (paths.length <= 1) { const y = finalYield(); return y ? [y] : []; }
  const ys = [], seenFin = new Set();
  paths.forEach(p => { const y = finalYield(p), k = y && (y.manStep || y.fin.r); if (y && !seenFin.has(k)) { seenFin.add(k); ys.push(y); } });
  return ys.length ? ys : (finalYield() ? [finalYield()] : []);
}
function yieldLine(res){
  if (opt.wfYield === false || !res || !res.svg || !res.geo) return res; const ys = finalYields(); if (!ys.length) return res;
  const fs = fontSize(), W = res.geo.W, H = res.geo.H, cm = cleanSeq(opt.protSeq) || prep.gb ? constructModel() : null;
  const allLines = [], lf = Math.max(5, fs*0.9);
  ys.forEach(y => {
    const step = y.manStep || y.fin.r, pos = prepSteps().concat(wfFigList()).indexOf(step), letter = opt.wfLetters && pos >= 0 ? String.fromCharCode(65 + pos) + ', ' : '';
    const pnm = cm ? (ndForm(y.fin.r) === 'tagged' && cm.tagParts.length ? cm.tn : cm.pn) : '';
    const namePart = ys.length > 1 ? `${letter}${stepTitle(step)}` : (y.meas ? '' : `${letter}${stepTitle(step)}`);
    const label = y.meas ? (ys.length > 1 ? `Final sample (${namePart})` : 'Final sample') : `Final pool (${namePart})`;
    const t = y.meas ? `${label}: ${y.mg !== null ? sig2(y.mg) + ' mg' : 'unknown yield'}${(() => { const cm = cleanSeq(opt.protSeq) || prep.gb ? constructModel() : null; return cm && cm.pn !== 'protein' ? ' ' + cm.pn : ''; })()} (${sig2(y.fc)} mg/mL in ${fmtAuto(y.fv)} mL)${y.perL != null ? `, ${sig2(y.perL)} mg per L of culture` : ''}${y.perG != null ? `, ${y.perGTxt}` : ''}${y.qcPurity ? `, ${String(y.qcPurity).trim()}` : y.pur != null && !(y.purEst && y.pur < 15) ? `, ${y.purEst ? '≈' : ''}${fmt(y.pur, 0)}% pure by gel` : ', purity not measured by gel'}${y.loaded && y.mg > y.loaded.mg*1.05 ? ` (unverified: the final sample exceeds the amount loaded on ${stepTitle(y.loaded.r).toLowerCase()})` : y.odd ? (o => ` (column amounts unverified: ${o ? `${stepTitle(o.r).toLowerCase()} step yield ${fmt(Math.max(o.yld > 100 ? o.yld : 0, o.stepY || 0), 0)}%` : 'a step yield is above 100%'})`)(y.oddRow) : ''}` : `${label}: ${y.mg !== null ? sig2(y.mg) + ' mg' : 'unknown yield'}${pnm && pnm !== 'protein' ? ' ' + pnm : ''}${y.perL != null ? `, ${sig2(y.perL)} mg per L of culture` : ''}${y.perG != null ? `, ${y.perGTxt}` : ''}${y.qcPurity ? `, ${String(y.qcPurity).trim()}` : y.pur != null && !(y.purEst && y.pur < 15) ? `, ${y.purEst ? '≈' : ''}${fmt(y.pur, 0)}% pure by gel` : ', purity not measured by gel'}${['mg', 'mgmol', 'area'].includes(y.basis) ? ' (from the A280 area' : ' (NanoDrop'}${y.odd ? (o => `, unverified because the ${o ? `${stepTitle(o.r).toLowerCase()} step yield is ${fmt(Math.max(o.yld > 100 ? o.yld : 0, o.stepY || 0), 0)}%` : 'a step yield is above 100%'}`)(y.oddRow) : ''})`;
    allLines.push(...wrapWords(nbsp(t), Math.max(20, Math.floor(W/(lf*0.52)))));
  });
  const H2 = H + fs*0.6 + allLines.length*lf*1.2;
  let svg = res.svg.replace(svgHead(W, H), svgHead(W, H2)).replace(`<rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>`, `<rect width="${r2(W)}" height="${r2(H2)}" fill="#ffffff"/>`);
  svg = svg.replace(/<\/svg>$/, allLines.map((l, i) => `<text x="0" y="${r2(H + fs*1.25 + i*lf*1.2)}" font-size="${r2(lf)}" fill="#000000">${esc(l)}</text>`).join('') + '</svg>');
  return {svg, geo: Object.assign({}, res.geo, {H: H2})};
}
let wfTruncMemo = {k: '', list: []};
function wfTruncKey(){
  const all = prepSteps().concat(wfFigList());
  return [opt.wfLayout, opt.wfW, opt.wfH, opt.wfTitle, opt.wfLetters, opt.wfGels, opt.wfFull, opt.fs, opt.font, opt.gelPos, opt.gelScale, opt.gelSide].join('|') + '||' + all.map(r => `${r.id}:${stepTitle(r)}:${r.name}:${numOr(r.wfW, 1)}:${numOr(r.gelZ, 1)}`).join('|');
}
function wfTruncTitles(){
  if (!figures().some(f => f.kind === 'workflow')) return [];
  const k = wfTruncKey(); if (wfTruncMemo.k === k) return wfTruncMemo.list;
  const res = buildWorkflow();
  return (res && res.geo && res.geo.truncTitles) || [];
}
function buildWorkflow(){
  const pre = prepSteps(), list = wfFigList(), PAGE = 9.5*72;
  const cfg = {layout: opt.wfLayout, W: numOr(opt.wfW,7.2)*72, chromH: numOr(opt.wfH,2.2)*72, titles: true, letters: opt.wfLetters, showGels: opt.wfGels, fullGels: opt.wfGelFull, connectors: opt.connectors, arrows: opt.wfArrows, gelMaxH: numOr(opt.wfGelH,1.8)*72};
  const memo = res => { wfTruncMemo = {k: wfTruncKey(), list: (res && res.geo && res.geo.truncTitles) || []}; return res; };
  /* Fit to page: a grid or stacked figure taller than the page gets shorter traces and gels (never below 60%) until it fits */
  const fit = (L, c, maxH) => { let res = composeRuns(L, c);
    if (opt.wfFit !== false && opt.wfLayout !== 'row' && res.geo && (res.geo.H0 || res.geo.H) > maxH) { let k = 1;
      for (let t = 0; t < 4 && (res.geo.H0 || res.geo.H) > maxH && k > 0.6; t++) { k = Math.max(0.6, k*(maxH - 0.1*72)/(res.geo.H0 || res.geo.H)); res = composeRuns(L, Object.assign({}, c, {chromH: c.chromH*k, gelK: k})); }
      if (res.geo) res.geo.fitted = k; }
    return res; };
  if (!pre.length) return memo(yieldLine(fit(list, cfg, PAGE)));
  /* side by side, the upstream steps stay in the same row when it still fits the width */
  if (opt.wfLayout === 'row') { const one = composeRuns(pre.concat(list), cfg); if (one.geo && (one.geo.W0 || one.geo.W) <= cfg.W*1.08) return memo(yieldLine(one)); }
  /* otherwise construct, expression and lysis form a band across the top, with an arrow down into the first column (straight when it can be, #1921) */
  const fs = fontSize(), bandH = fs*5;
  const top = composeRuns(pre, Object.assign({}, cfg, {layout: 'row', raw: true, bandH}));
  if (!list.length) return memo(composeRuns(pre, Object.assign({}, cfg, {layout: 'row', bandH})));
  const vgap = fs*3.4, bot = fit(list, Object.assign({}, cfg, {raw: true, letterOff: pre.length}), PAGE - top.geo.H - vgap);
  if (!bot.geo) return memo(composeRuns(pre, Object.assign({}, cfg, {layout: 'row', bandH})));
  const W = Math.max(top.geo.W, bot.geo.W), oy = top.geo.H + vgap, H = oy + bot.geo.H;
  const defs = new Map([...top.defs, ...bot.defs]), out = [svgHead(W, H)];
  if (defs.size) out.push(`<defs>${[...defs.values()].join('')}</defs>`);
  if (opt.bg) out.push(`<rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>`);
  out.push(top.body, `<g transform="translate(0 ${r2(oy)})">${bot.body}</g>`);
  if (cfg.arrows && pre[pre.length - 1].prep !== 'struct') { const lp = top.geo.pos[top.geo.pos.length - 1], fp = bot.geo.pos[0], xa = lp.x + lp.w/2, xb = fp.x + fs*0.4, y1 = top.geo.H - fs*0.1, y2 = oy + fp.y + fs*0.1, ym = y1 + vgap*0.42;
    const note = String(pre[pre.length - 1].note || '').trim();
    /* #1921: straight down when the band's last panel spans the point the arrow lands on (a full-width Construct band); a stepped route only
       when no straight drop can connect them, because the first panel was dragged out from under the band or the last band panel sits to one side */
    const straight = xb >= lp.x && xb <= lp.x + lp.w;
    out.push(`<g fill="#000000" stroke="#000000"><path d="M${r2(straight ? xb : xa)} ${r2(y1)}${straight ? '' : `V${r2(ym)}H${r2(xb)}`}V${r2(y2 - 5)}" fill="none" stroke-width="1"/><path d="M${r2(xb)} ${r2(y2)}L${r2(xb - 2.6)} ${r2(y2 - 5)}L${r2(xb + 2.6)} ${r2(y2 - 5)}Z" stroke="none"/>${note ? `<text x="${r2(xb + fs*0.6)}" y="${r2(ym - 3)}" text-anchor="start" stroke="none" fill="#444444" font-size="${r2(Math.max(5, fs*0.8))}">${esc(note)}</text>` : ''}</g>`); }
  out.push('</svg>');
  const geo = {W, H, comp: true, chart: null, gelBoxes: top.geo.gelBoxes.concat(bot.geo.gelBoxes.map(b => Object.assign({}, b, {y: b.y + oy}))), zoomInsets: (top.geo.zoomInsets || []).concat((bot.geo.zoomInsets || []).map(z => Object.assign({}, z, {oy: (z.oy || 0) + oy}))), truncTitles: (top.geo.truncTitles || []).concat(bot.geo.truncTitles || []), widened: bot.geo.widened || top.geo.widened, taller: bot.geo.taller, fitted: bot.geo.fitted, band: true, pos: top.geo.pos.concat(bot.geo.pos.map(q => Object.assign({}, q, {y: q.y + oy})))};
  return memo(yieldLine({svg: out.join(''), geo}));
}

