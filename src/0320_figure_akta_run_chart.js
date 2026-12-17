/* ---------- figure: ÄKTA run chart ---------- */
/* x axis title: your own text, else elution volume for SEC runs and time for runs exported against minutes */
function runXLabel(run){ const o = opt; if (o.rxlabel !== DEF.rxlabel) return o.rxlabel; const u = xUnit(run);
  return u === 'min' ? (isSec(run) ? 'Elution time (min)' : 'Time (min)') : isSec(run) ? 'Elution volume (mL)' : o.rxlabel; }
function buildRunSVG(run, ov){
  ov = ov || {};
  const doZoom = ov.nest ? (run.wfZoom && insetVisible(run, true)) : insetVisible(run, opt.zoomInset);
  if (!doZoom || run.prep || ov.noZoom) return buildRunPlainSVG(run, ov);
  /* a workflow step can show its magnified window as a large second panel beside the full trace instead of an inset */
  const panel = !!ov.nest && run.wfZoomStyle === 'panel';
  const S = style(ov), wa = run.xmin, wb = run.xmax, wy = run.ymax, pos = panel ? 'beside' : zoomPos(), beside = pos === 'beside', above = pos === 'above', idp = ov.idp || '';
  const share = panel ? 0.5 : zoomSize(), pGap = panel ? S.fs*1.6 : 0, zfs = panel ? fontSize() : fontSize()*0.8;
  const put = (a, b, ym) => { run.xmin = a; run.xmax = b; if (ym !== undefined) run.ymax = ym; };
  const aboveH = Math.round(S.H*Math.min(0.42, Math.max(0.28, zoomSize()*0.88))), aboveGap = 10;
  const mkMain = ym => { try { put('', '', ym != null ? ym : wy); return buildRunPlainSVG(run, Object.assign({}, ov, {noZoom: true, fullRun: true}, beside ? {nest: true, wPt: S.W*(1 - share) - pGap, hPt: S.H} : above ? {nest: true, wPt: S.W, hPt: Math.max(60, S.H - aboveH - aboveGap)} : {})); } finally { put(wa, wb, wy); } };
  const m = mkMain(null);
  if (!m.svg) return m;
  const zA = run.zoomWinA !== undefined && run.zoomWinA !== '' ? run.zoomWinA : opt.zoomWinA;
  const zB = run.zoomWinB !== undefined && run.zoomWinB !== '' ? run.zoomWinB : opt.zoomWinB;
  const effWa = numOr(wa, null) !== null ? wa : opt.xmin, effWb = numOr(wb, null) !== null ? wb : opt.xmax;
  const win = zoomDefaultWin(run, m.geo.xlo, m.geo.xhi, zA, zB, effWa, effWb);
  const canY = numOr(wy, null) === null;
  const z = win && zoomCompose(S, m, win, (w, h, mg) => { try { put(win.a, win.b, '');
    return withOpt({bg: false, rxlabel: beside ? opt.rxlabel : '', rylabel: panel ? opt.rylabel : zoomYTitle(opt.rylabel, zfs, h), sec: 'none', showY: true, runCond: 'none', ndFig: 'none', runTitle: false, fs: zfs, w: numOr(opt.w, 3.5)*w/S.W, h: numOr(opt.h, 2.6)*h/S.H}, () => buildRunPlainSVG(run, Object.assign({}, ov, {noZoom: true, fullRun: false, nest: true, wPt: w, hPt: h, idp: idp + 'zi-', split: beside || above}, beside ? {fixT: mg.T, fixB: mg.B} : above ? {fixL: mg.L, fixR: mg.R} : {}))); } finally { put(wa, wb, wy); } }, ov.nest ? run : (curRun() || opt), {idp, nest: !!ov.nest, aboveH, aboveGap, rebuildMain: canY ? mkMain : null, pos, share, noCon: panel});
  return z || buildRunPlainSVG(run, Object.assign({}, ov, {noZoom: true}));
}
function buildRunPlainSVG(run, ov){
  ov = ov || {};
  if (run.prep === 'assay') return buildAssaySVG(run.assay, ov);
  if (run.prep) return buildPrepSVG(run, ov);
  const o = opt; let S = style(ov), {W, H, fs, lw, aw, cw, tl, tOut} = S; const H0 = H, idp = ov.idp || '', isInset = /zi-$/.test(idp), compactIn = isInset && !ov.split;
  const uvC = uvOf(run), dEnd = uvC.xs[uvC.xs.length-1];
  const auto = runAuto(run), wfF = (ov.fullRun || (opt.wfFull && ov.nest)) && !isInset, xlo = wfF ? uvC.xs[0] : numOr(run.xmin, auto.lo); let xhi = wfF ? dEnd : numOr(run.xmax, auto.hi); if (!(xhi > xlo)) xhi = xlo + 1;
  const uv = windowXY(procFull(run), xlo, xhi);
  if (uv.xs.length < 2) return {svg: null, geo: null};
  const c260 = run.show260 ? (dualUvCurves(run) || {}).c260 : null;
  const uv260 = c260 && c260 !== uvC && c260.xs && c260.xs.length > 1 ? windowXY(processXY(c260.xs, c260.ys, -Infinity, Infinity, false, 1), xlo, xhi) : null;
  const has260 = !!(uv260 && uv260.xs.length > 1);
  const secMode = isInset ? 'none' : (run.secAxis || o.sec);
  const secC = secMode === 'grad' ? run.grad : secMode === 'cond' ? run.cond : null;
  let sec = null;
  if (secC) { const i0 = lowerBound(secC.xs, xlo); let i1 = secC.xs.length; while (i1 > i0 && secC.xs[i1-1] > xhi) i1--; sec = {xs: secC.xs.slice(i0, i1), ys: secC.ys.slice(i0, i1)}; }
  /* a right axis that never moves (no gradient in an SEC run, constant salt) only adds clutter, so it is left off */
  const flatSec = sec && sec.xs.length > 1 && (() => { const ys = sec.ys.slice().sort((p, q) => p - q), lo = ys[Math.floor(ys.length*0.02)], hi = ys[Math.floor(ys.length*0.98)];
    return secMode === 'grad' ? hi - lo < 0.5 : hi - lo < 0.03*Math.max(1e-9, Math.abs(ys[ys.length >> 1])); })();
  const hasSec = sec && sec.xs.length > 1 && (!flatSec || !!run.secAxis);
  const runAssays = !isInset ? assays.filter(a => a && a.runId === run.id && (!a.display || a.display.visible !== false) && (a.mode === 'fractions' || !a.mode) && (!a.display || a.display.placement !== 'panel')) : [];
  const actSer = runAssays.length ? assaySeriesData(runAssays[0], run) : null;
  const actPts = actSer ? actSer.items.filter(q => q.x != null && q.x >= xlo && q.x <= xhi) : [];
  const hasActOverlay = !!(actSer && actPts.length && actSer.placement === 'overlay' && !hasSec);
  const hasActTrack = !!(actSer && actPts.length && !hasActOverlay);
  const hasRight = hasSec || hasActOverlay;
  let ay0 = 0, ay1 = 1, trkGap = 0, trkH = 0, trkTf = fs*0.85, at = null, atl = [];
  if (actPts.length && (hasActOverlay || hasActTrack)) {
    const aLow = actPts.flatMap(q => actSer.showErr === 'points' && q.pts.length ? q.pts : [q.y - (q.err || 0)]);
    const aHigh = actPts.flatMap(q => actSer.showErr === 'points' && q.pts.length ? q.pts : [q.y + (q.err || 0)]);
    const mn = Math.min(0, ...aLow), mx = Math.max(0, ...aHigh), sp = (mx - mn) || 1;
    ay0 = mn < 0 ? mn - sp*0.06 : 0; ay1 = mx + sp*0.14;
  }
  if (hasActTrack && ov.fixB == null) {
    trkGap = Math.max(7, fs*1.05); trkH = Math.max(fs*8.2, actSer.yLabel.length*trkTf*0.6 + fs*1.4);
    H += trkGap + trkH; S = style(Object.assign({}, ov, {hPt: H}));
  } else if (hasActTrack) {
    trkGap = Math.max(5, fs*0.8); trkH = Math.max(fs*4.5, (H - fs*6)*0.34);
  }
  const secRun = isSec(run), sfit = secRun ? secFit(secCalFor(run)) : null, marks = secRun ? (o.secMarks || 'void') : 'none';
  const showStd = sfit && sfit.pts && (marks === 'stds' || marks === 'both'), showVoid = sfit && (marks === 'void' || marks === 'both');
  const segsAll = fracSegments(run, dEnd), shaded = shadeSet(run);
  const segs = segsAll.map((sg,i) => Object.assign({i}, sg)).filter(sg => sg.b > xlo && sg.a < xhi);
  const nonW = segs.filter(sg => !sg.waste);
  const effFracFmt = compactIn && H0 < 80 && o.fracFmt !== 'off' ? 'none' : o.fracFmt;
  const showFr = effFracFmt !== 'off' && nonW.length > 0;
  const plateRun = isPlate(run), labOf = sg => effFracFmt === 'num' ? ((sg.label.match(/\d+/) || [sg.label])[0]) : plateRun ? plateShort(sg.label) : sg.label;
  const pf = fs*0.8, pcw = pf*0.56, fTick = compactIn ? fs*0.42 : fs*0.55;

  let s0 = 0, s1 = 104, st = null, stl = [], secTitle = '', secCol = '';
  if (hasSec) {
    if (secMode === 'grad') { secTitle = o.y2grad; secCol = o.palette === 'gray' ? '#555555' : RUN_COLORS.grad; st = {v:[0,25,50,75,100], dec:0};
      /* with buffer B's strength typed on the run card (e.g. 500 mM imidazole), the axis reads in concentration */
      const bb = axisConc(run); if (bb) { const ct = ticks(bb.a, bb.c, 5), cv = ct.v.filter(v => v >= bb.a - 1e-9 && v <= bb.c*1.001); st = {v: cv.map(v => (v - bb.a)*100/(bb.c - bb.a)), dec: ct.dec}; stl = cv.map(v => tkf(v, ct.dec)); secTitle = `${bb.name} (${bb.u})`; } }
    else { const a = arrMin(sec.ys), b = arrMax(sec.ys), r = (b-a) || 1; s0 = a - r*0.05; s1 = b + r*0.1; secTitle = o.y2cond; secCol = o.palette === 'gray' ? '#555555' : RUN_COLORS.cond; st = ticks(s0, s1, Math.max(3, Math.round(H0/72*1.8))); }
    if (!stl.length) stl = st.v.map(v => tkf(v, st.dec));
  } else if (hasActOverlay) {
    s0 = ay0; s1 = ay1; secTitle = actSer.yLabel; secCol = o.palette === 'gray' ? '#444444' : actSer.color;
    st = ticks(s0, s1, Math.max(3, Math.round(H0/72*1.8)));
    stl = st.v.map(v => tkf(v, st.dec));
  }
  const estW = W - fs*6 - (hasRight ? fs*6 : fs);
  const widths = nonW.map(sg => (Math.min(sg.b,xhi) - Math.max(sg.a,xlo))/(xhi-xlo)*estW).sort((a,b)=>a-b);
  const medW = widths.length ? widths[Math.floor(widths.length/2)] : 0;
  const maxLabW = nonW.reduce((m,sg) => Math.max(m, textW(labOf(sg), pf)), pcw);
  let rot = false, every = numOr(o.fracEvery, 0);
  if (effFracFmt !== 'none' && showFr) {
    if (maxLabW + 2 > medW) rot = true;
    if (!every) every = rot ? Math.max(1, Math.ceil((pf*1.05)/Math.max(0.1, medW))) : 1;
  }
  const labH = effFracFmt === 'none' ? 0 : rot ? maxLabW : pf;
  const band = showFr ? fTick + (effFracFmt === 'none' ? 1 : 2 + labH + 3) : 0;

  let ylo = has260 ? Math.min(arrMin(uv.ys), arrMin(uv260.ys)) : arrMin(uv.ys), yhi = has260 ? Math.max(arrMax(uv.ys), arrMax(uv260.ys)) : arrMax(uv.ys);
  if (isFinite(ylo) && isFinite(yhi) && yhi - ylo < 1e-6 * Math.max(1, Math.abs(ylo), Math.abs(yhi))) { const ym = (ylo + yhi)/2, yp = Math.max(1, Math.abs(ym)*0.1); ylo = ym - yp; yhi = ym + yp; }
  const yr = (yhi - ylo) || 1;
  const rTitle = (o.runTitle && !ov.nest) ? fitPanelTitle(run.name, Math.max(fs*4, W - fs*0.9), fs, 2, true) : null;
  const titleH = rTitle ? (rTitle.lines.length > 1 ? fs*2.65 : fs*1.5) : 0;
  /* NanoDrop result for this step, printed just above the pooled fractions */
  const ndR = o.ndFig && o.ndFig !== 'none' && shadeSet(run).size && !(prep.on && prep.btw && prep.btw[run.id]) ? ndForRun(run) : null, ndTxt = ndR && ndR.mgml != null ? [`${fmt(ndR.mgml, ndR.mgml < 10 ? 2 : 1)} mg/mL`, (o.ndFig === 'mg' || o.ndFig === 'full') && ndR.mg != null ? `${fmt(ndR.mg, ndR.mg < 10 ? 1 : 0)} mg` : '', o.ndFig === 'full' && ndR.r280 != null ? `A₂₆₀/A₂₈₀ ${fmt(ndR.r280, 2)}` : ''].filter(Boolean).join(', ') : '', ndH = ndTxt ? fs*1.15 : 0, stdH = showStd ? fs*(ndTxt ? 2.2 : 1.9) : 0;
  const calNote = opt.secStds && secRun && !(sfit && sfit.mw) && ov && ov.nest && !isInset;
  /* run conditions under the axis title, wrapped to the panel */
  /* full conditions sit left, from about the axis, with continued lines indented; short ones are centered; neither runs past the panel */
  const cf = fs*0.75, cFull = o.runCond === 'full', cRoom = Math.max(10, Math.floor((W - (cFull ? fs*5.2 : fs*1.2))/(cf*0.52)));
  const condL = runCondLines(run, o.runCond).flatMap(t => wrapWords(t, cRoom).map((x, j) => ({t: x, cont: j > 0}))).slice(0, ov.nest ? 16 : 8);
  /* in a workflow every panel reserves the same room, so the chromatograms keep one height */
  const nCond = ov.nest && !isInset && COND_N ? Math.max(condL.length, COND_N) : condL.length, condH = nCond ? nCond*cf*1.2 + fs*0.5 : 0;
  const xlab = runXLabel(run);
  const mB = tOut + (xlab ? 3 + fs + 4 + fs*1.25 : 2.5 + fs*(compactIn ? 1.2 : 0.95)) + (calNote ? fs*0.95 : 0) + condH, unitTop = compactIn && !!o.rylabel && !hasActTrack, mT = ov.fixT != null ? ov.fixT : Math.max(compactIn ? 5.2 : 0, fs*(unitTop ? 1.45 : 0.7)) + titleH + stdH + ndH, plotH0 = H0 - mB - mT;
  /* room above the tallest peak for its label, so the label never sits on the trace */
  const poolCap = compactIn ? '' : poolCaption(run), willLab = (secRun ? (!o.secStds && ['olig', 'mw'].includes(o.secLabel || 'mw') ? 've' : (o.secLabel || 'mw')) : o.intLabel) !== 'none' && (secRun || (run.integ || []).length), top = 4 + (willLab ? fs*1.1 : 0) + (poolCap ? fs*1.05 : 0);
  const usable = Math.max(10, plotH0 - band - top);
  let y0 = ylo - yr*band/usable - yr*0.02, y1 = yhi + yr*top/usable;
  y0 = numOr(run.ymin, y0); y1 = numOr(run.ymax, y1); if (!(y1 > y0)) y1 = y0 + 1;

  const n = Math.max(3, Math.round(H0/72*1.8));
  let yt = ticks(y0, y1, n);
  const B = ov.fixB != null ? ov.fixB : compactIn ? Math.max(mT + 8, H - mB) : Math.max(H - mB, mT + 24), T = mT;
  const plotB = hasActTrack ? Math.max(T + 16, B - trkGap - trkH) : B, trkT = plotB + trkGap;
  const plotH = Math.max(8, plotB - T);
  yt = fitTicks(yt, y0, y1, n, plotH, 0, fs*1.28);
  if (hasActOverlay) { st = fitTicks(st, s0, s1, Math.max(3, Math.round(H0/72*1.8)), Math.max(8, plotB - band - T), 0, fs*1.28); stl = st.v.map(v => tkf(v, st.dec)); }
  if (hasActTrack) { at = fitTicks(ticks(ay0, ay1, 3), ay0, ay1, 3, Math.max(12, B - trkT), 0, fs*1.2); atl = at.v.map(v => tkf(v, at.dec)); }
  /* the strip under the trace holds fraction labels, not data, so no y values are printed there */
  if (band && (run.ymin ?? '') === '') { const keep = yt.v.filter(v => v >= ylo - yr*0.05); if (keep.length >= 2) yt.v = keep; }
  let xt = ticks(xlo, xhi, Math.max(3, Math.round(W/72*2)));
  const ytl = yt.v.map(v => tkf(v, yt.dec)), padL = compactIn ? 3 : 0;
  const maxLeftW = Math.max(0, ...ytl.map(s=>textW(s, fs)), ...(atl.length ? atl.map(s=>textW(s, fs)) : [0]));
  const mL = ov.fixL != null ? ov.fixL : padL + tOut + 3 + maxLeftW + ((o.rylabel || hasActTrack) && !unitTop ? 5 + fs*1.2 : 2);
  const mR = hasRight ? tOut + 3 + Math.max(0, ...stl.map(s=>textW(s, fs))) + 5 + fs*(hasActOverlay ? 1.4 : 1.2) : compactIn ? Math.max(fs*0.85, 5.5) : fs*0.8;
  /* keep a usable plot even when fonts or margins are too big for the figure size; compact insets never spill past W */
  const L = mL, R = ov.fixR != null ? ov.fixR : compactIn ? Math.max(mL + 8, W - mR) : Math.max(W - mR, mL + 24);
  xt = fitTicks(xt, xlo, xhi, Math.max(3, Math.round(W/72*2)), R - L, cw, fs);
  const px = x => L + (x-xlo)/(xhi-xlo)*(R-L), py = y => plotB - (y-y0)/(y1-y0)*(plotB-T);
  const secB = plotB - band, py2 = v => secB - (v-s0)/(s1-s0)*(secB-T);
  const s = [S.head], extraAvoid = [];
  if (o.bg && !ov.nest) s.push(`<rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>`);
  s.push(`<defs><clipPath id="${idp}plot-area"><rect x="${r2(L)}" y="${r2(T)}" width="${r2(R-L)}" height="${r2(plotB-T)}"/></clipPath></defs>`);
  /* pool blocks split only by a tiny waste segment are drawn as one, so the shading has no hairline seams */
  const pBlocks = (shaded.size ? poolBlocks(run).map(k => ({a: Math.max(k.a, xlo), b: Math.min(k.b, xhi)})).filter(k => k.b > k.a) : []).reduce((m, k) => { const q = m[m.length - 1]; if (q && k.a - q.b < (xhi - xlo)*0.012) q.b = Math.max(q.b, k.b); else m.push(Object.assign({}, k)); return m; }, []);
  /* fills under the trace stop at the zero line (or the top of the fraction-label strip), not at the plot floor */
  const bLow = (() => { const v = uv.ys.filter((_, k) => uv.xs[k] >= xlo && uv.xs[k] <= xhi).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length*0.03)] : 0; })();
  const yBase = Math.min(plotB - band, py(Math.min(y1, Math.max(y0, Math.min(0, bLow)))));
  const links = [...laneLinks().values()].filter(l => l.run === run), laneFills = o.laneMark !== 'strip' && laneLinks().size > 0;
  if (ndTxt && pBlocks.length) { const a = Math.min(...pBlocks.map(k => k.a)), b = Math.max(...pBlocks.map(k => k.b)), nf = fs*0.8, w = textW(ndTxt, nf);
    const X = Math.max(L + w/2, Math.min(R - w/2, px((a + b)/2))), Y = T - stdH - fs*0.4;
    extraAvoid.push({x0: X - w/2, x1: X + w/2, y0: Y - nf, y1: Y + nf*0.3});
    s.push(`<text x="${r2(X)}" y="${r2(Y)}" text-anchor="middle" font-size="${r2(nf)}" fill="${poolDark()}">${esc(ndTxt)}</text>`); }
  const poolFill = o.palette === 'gray' ? '#d4d4d4' : o.poolColor;
  if (pBlocks.length && o.poolStyle !== 'none') {
    s.push(`<g clip-path="url(#${idp}plot-area)" fill="${esc(poolFill)}" fill-opacity="${r2(numOr(o.poolAlpha, 0.3)*(laneFills ? 0.5 : 1))}" stroke="none">`);
    pBlocks.forEach(k => {
      extraAvoid.push({x0: px(k.a), x1: px(k.b), y0: T, y1: plotB - band, pool: true});
      if (o.poolStyle === 'area') {
        const i0 = lowerBound(uv.xs, k.a), i1 = Math.min(uv.xs.length-1, lowerBound(uv.xs, k.b)), st = Math.max(1, Math.ceil((i1-i0)/500));
        let d = `M${r2(px(k.a))} ${r2(yBase)}`; for (let i=i0;i<=i1;i+=st) d += `L${r2(px(uv.xs[i]))} ${r2(Math.min(yBase, py(uv.ys[i])))}`;
        d += `L${r2(px(uv.xs[i1]))} ${r2(Math.min(yBase, py(uv.ys[i1])))}L${r2(px(k.b))} ${r2(yBase)}Z`; s.push(`<path d="${d}"/>`);
      } else s.push(`<rect x="${r2(px(k.a))}" y="${r2(T)}" width="${r2(px(k.b) - px(k.a))}" height="${r2(plotB-T)}"/>`);
    });
    s.push('</g>');
  }
  let capSvg = '';
  if (poolCap && pBlocks.length) { const a = Math.min(...pBlocks.map(k => k.a)), b = Math.max(...pBlocks.map(k => k.b)), cf = fs*0.8, w = textW(poolCap, cf);
    const X = Math.max(L + w/2 + 2.5, Math.min((compactIn ? W : R) - w/2 - 1.5, px((a + b)/2))), capY = compactIn ? Math.max(T + 4.5, T + 1) : T + 1;
    extraAvoid.push({x0: X - w/2 - 2, x1: X + w/2 + 2, y0: capY, y1: capY + cf*1.25});
    capSvg = `<rect x="${r2(X - w/2 - 2)}" y="${r2(capY)}" width="${r2(w + 4)}" height="${r2(cf*1.2)}" fill="#ffffff" fill-opacity="0.85"/><text x="${r2(X)}" y="${r2(capY + cf*0.95)}" text-anchor="middle" font-size="${r2(cf)}" fill="${poolDark()}" stroke="#ffffff" stroke-width="${r2(cf*0.4)}" stroke-linejoin="round" paint-order="stroke">${esc(poolCap)}</text>`; }
  /* one floor for every lane fill in the panel: zero, or the lowest point of the trace across the linked fractions */
  let yLinkFloor = yBase; if (links.length) { const sp = links.filter(l => l.t.b > xlo && l.t.a < xhi), a0 = Math.min(...sp.map(l => l.t.a)), b0 = Math.max(...sp.map(l => l.t.b)); let lm = 0;
    for (let j = Math.max(0, lowerBound(uv.xs, a0)); j < uv.xs.length && uv.xs[j] <= b0; j++) lm = Math.min(lm, uv.ys[j]);
    /* fills stand on zero; only a trace that sits mostly below zero brings the floor down with it */
    const mid = []; for (let j = Math.max(0, lowerBound(uv.xs, a0)); j < uv.xs.length && uv.xs[j] <= b0; j++) mid.push(uv.ys[j]); mid.sort((p, q) => p - q);
    const fl = mid.length && mid[mid.length >> 1] < 0 ? lm : 0; yLinkFloor = Math.min(plotB - band, py(Math.min(y1, Math.max(y0, fl)))); }
  if (links.length) {
    const la = numOr(o.laneAlpha, 0.55);
    s.push(`<g clip-path="url(#${idp}plot-area)" stroke="none">`);
    links.slice().sort((p, q) => (q.t.x === undefined) - (p.t.x === undefined)).forEach(l => { const a = Math.max(l.t.a, xlo), b = Math.min(l.t.b, xhi); if (!(b > a)) return;
      const fo = l.t.x === undefined ? la*0.5 : la;
      const i0 = lowerBound(uv.xs, a), i1 = Math.min(uv.xs.length-1, lowerBound(uv.xs, b)), st = Math.max(1, Math.ceil((i1-i0)/400));
      /* each fill sits on the local floor of the trace around its fraction (drift below zero stays local) */
      const yB = yLinkFloor;
      let d = `M${r2(px(a))} ${r2(yB)}`; for (let i=i0;i<=i1;i+=st) d += `L${r2(px(uv.xs[i]))} ${r2(Math.min(yB, py(uv.ys[i])))}`;
      d += `L${r2(px(uv.xs[i1]))} ${r2(Math.min(yB, py(uv.ys[i1])))}L${r2(px(b))} ${r2(yB)}Z`;
      if (o.laneMark !== 'strip') s.push(`<path d="${d}" fill="${l.color}" fill-opacity="${r2(fo)}"/>`);
      /* strip: a thin bar on the baseline under each linked fraction keeps the trace and pool shading readable */
      else { const sh = Math.max(2.2, fs*0.4), w0 = px(b) - px(a), w = Math.max(w0 - 0.8, Math.min(fs*1.2, w0 + fs*0.6)), xc = (px(a) + px(b))/2;
        s.push(`<rect x="${r2(xc - w/2)}" y="${r2(plotB - sh)}" width="${r2(w)}" height="${r2(sh)}" fill="${l.color}" stroke="#ffffff" stroke-width="0.5"/>`); } });
    s.push('</g>');
  }
  const labMode = secRun ? (!o.secStds && ['olig', 'mw'].includes(o.secLabel || 'mw') ? 've' : (run.isStd && o.secLabel === 'olig') ? 'mw' : (o.secLabel || 'mw')) : o.intLabel;
  const uvCol = o.palette === 'gray' && run.color === RUN_COLORS.uv ? '#1a1a1a' : run.color;
  const iRows = (o.intFill || labMode !== 'none') ? integRows(run) : [];
  if (iRows.length && o.intFill) {
    /* integration keeps its recorded-trace area, but its guides must sit on the baseline-corrected display trace */
    const intShift = ['min', 'linear'].includes(o.baseline) ? (() => { const raw = uvOf(run), shown = procFull(run), d = raw.ys.map((v, k) => shown.ys[k] - v); return x => { const k = lowerBound(raw.xs, x); if (k <= 0) return d[0]; if (k >= raw.xs.length) return d[d.length - 1]; if (raw.xs[k] === x) return d[k]; const f = (x - raw.xs[k-1])/((raw.xs[k] - raw.xs[k-1]) || 1); return d[k-1] + (d[k] - d[k-1])*f; }; })() : () => 0;
    s.push(`<g clip-path="url(#${idp}plot-area)">`);
    const doneCl = new Set();
    iRows.forEach(rw => { if (!rw.gauss) return;
      const {H, mu, s: sg} = rw.gauss, shp = rw.gauss.shape, ga = Math.max(xlo, rw.cl.a, shp ? rw.gauss.lo : mu - 4*sg), gb = Math.min(xhi, rw.cl.b, shp ? rw.gauss.hi : mu + 4*sg); if (!(gb > ga)) return;
      let top = '', bot = ''; for (let j=0;j<=120;j++){ const xx = ga + (gb - ga)*j/120, d = (xx - mu)/sg; top += (j ? 'L' : 'M') + r2(px(xx)) + ' ' + r2(py(rw.base(xx) + (shp ? shp(xx) : H*Math.exp(-0.5*d*d)) + intShift(xx))); }
      for (let j=120;j>=0;j-=20){ const xx = ga + (gb - ga)*j/120; bot += 'L' + r2(px(xx)) + ' ' + r2(py(rw.base(xx) + intShift(xx))); }
      s.push(`<path d="${top}${bot}Z" fill="${uvCol}" fill-opacity="0.18" stroke="${uvCol}" stroke-width="0.5" stroke-dasharray="2 1.5"/>`);
      if (!doneCl.has(rw.cl.key)) { doneCl.add(rw.cl.key); const c = rw.cl, ca = Math.max(xlo, c.a), cb = Math.min(xhi, c.b); let d = '';
        if (cb > ca) { for (let j=0;j<=160;j++){ const xx = ca + (cb - ca)*j/160; d += (j ? 'L' : 'M') + r2(px(xx)) + ' ' + r2(py(c.base(xx) + c.model(xx) + intShift(xx))); }
        s.push(`<path d="${d}" fill="none" stroke="#333333" stroke-width="0.6" stroke-dasharray="3 2"/>`);
        s.push(`<line x1="${r2(px(ca))}" y1="${r2(py(c.base(ca) + intShift(ca)))}" x2="${r2(px(cb))}" y2="${r2(py(c.base(cb) + intShift(cb)))}" stroke="#555555" stroke-width="0.5"/>`); } }
    });
    /* drawn only where it falls inside the shown window: the picture is the same, and no guide reaches past a narrow inset's frame */
    iRows.forEach(rw => { if (rw.gauss) return;
      const ra = Math.max(xlo, rw.a), rb = Math.min(xhi, rw.b); if (!(rb > ra)) return;
      let j0 = rw.i0, j1 = rw.i1; while (j0 < j1 && rw.xs[j0] < ra) j0++; while (j1 > j0 && rw.xs[j1] > rb) j1--;
      const yAt = x => { const k = Math.max(rw.i0 + 1, Math.min(rw.i1, lowerBound(rw.xs, x))), x0 = rw.xs[k-1], x1 = rw.xs[k], f = x1 > x0 ? (x - x0)/(x1 - x0) : 0; return rw.ys[k-1] + (rw.ys[k] - rw.ys[k-1])*Math.max(0, Math.min(1, f)); };
      const ya = ra > rw.a ? yAt(ra) : rw.ys[rw.i0], yb = rb < rw.b ? yAt(rb) : rw.ys[rw.i1];
      const st = Math.max(1, Math.ceil((j1 - j0)/500)); let d = `M${r2(px(ra))} ${r2(py(ya + intShift(ra)))}`;
      for (let i=j0;i<=j1;i+=st) d += 'L' + r2(px(rw.xs[i])) + ' ' + r2(py(rw.ys[i] + intShift(rw.xs[i])));
      d += `L${r2(px(rb))} ${r2(py(yb + intShift(rb)))}L${r2(px(rb))} ${r2(py(rw.base(rb) + intShift(rb)))}L${r2(px(ra))} ${r2(py(rw.base(ra) + intShift(ra)))}Z`;
      s.push(`<path d="${d}" fill="${uvCol}" fill-opacity="0.22" stroke="none"/>`);
      s.push(`<line x1="${r2(px(ra))}" y1="${r2(py(rw.base(ra) + intShift(ra)))}" x2="${r2(px(rb))}" y2="${r2(py(rw.base(rb) + intShift(rb)))}" stroke="#555555" stroke-width="0.5"/>`);
      [[rw.a, rw.ys[rw.i0]], [rw.b, rw.ys[rw.i1]]].filter(([x]) => x >= xlo && x <= xhi).forEach(([x, yv]) => s.push(`<line x1="${r2(px(x))}" y1="${r2(py(yv + intShift(x)))}" x2="${r2(px(x))}" y2="${r2(py(rw.base(x) + intShift(x)))}" stroke="#555555" stroke-width="0.5"/>`));
    });
    s.push('</g>');
  }
  if (o.phases) {
    const phf = Math.max(6, pf*0.9);
    s.push(`<g font-size="${r2(phf)}" fill="${RUN_COLORS.phase}">`);
    run.phases.forEach(ph => { if (ph.x <= xlo || ph.x >= xhi) return; const xp = px(ph.x), X = r2(xp);
      extraAvoid.push({x0: xp - phf*0.3, x1: xp + phf*1.3, y0: T, y1: Math.min(plotB - band, T + String(ph.label || '').length*phf*0.58 + 4)});
      s.push(`<line x1="${X}" y1="${r2(T)}" x2="${X}" y2="${r2(plotB - band)}" stroke="${RUN_COLORS.phase}" stroke-width="${r2(aw*0.8)}" stroke-dasharray="1.5 2"/>`);
      s.push(`<text transform="translate(${r2(xp + 2)} ${r2(T + 2)}) rotate(90)">${esc(ph.label)}</text>`); });
    s.push('</g>');
  }
  if (showVoid) { const vf = pf*0.95; s.push(`<g font-size="${r2(vf)}" fill="#666666">`);
    [[sfit.v0, 'V₀'], [sfit.vt, 'Vₜ']].forEach(([x, t]) => { if (!(x > xlo && x < xhi)) return; const xp = px(x), X = r2(xp), vw = t.length*vf*0.68 + 2;
      extraAvoid.push({x0: xp - vw - 2, x1: xp + 2, y0: T, y1: T + vf*1.3});
      s.push(`<line x1="${X}" y1="${r2(T)}" x2="${X}" y2="${r2(plotB - band)}" stroke="#888888" stroke-width="${r2(aw*0.8)}" stroke-dasharray="3 2"/>`);
      s.push(`<text x="${r2(xp - 2)}" y="${r2(T + vf)}" text-anchor="end">${t}</text>`); });
    s.push('</g>'); }
  if (showStd) { const sf = Math.max(6, pf*0.9); s.push(`<g font-size="${r2(sf)}" fill="#555555" text-anchor="middle">`); let lastX = -Infinity, lift = 0;
    sfit.pts.slice().sort((p, q) => p.ve - q.ve).forEach(q => { if (!(q.ve > xlo && q.ve < xhi)) return; const X = px(q.ve), tri = pf*0.55, kt = kdaText(q.kda), kw = kt.length*sf*0.56;
      lift = X - lastX < pf*2.6 && lift === 0 ? pf*0.95 : 0; lastX = X;
      extraAvoid.push({x0: X - kw/2, x1: X + kw/2, y0: T - tri - lift - sf, y1: T});
      s.push(`<path d="M${r2(X - tri*0.6)} ${r2(T - tri - 1)}L${r2(X + tri*0.6)} ${r2(T - tri - 1)}L${r2(X)} ${r2(T - 1)}Z" fill="#555555"/>`);
      s.push(`<text x="${r2(X)}" y="${r2(T - tri - 2.5 - lift)}">${kt}</text>`); });
    s.push('</g>'); }
  const nb = Math.max(200, Math.round((R-L)*4));
  s.push(`<g clip-path="url(#${idp}plot-area)" fill="none" stroke-linejoin="round" stroke-linecap="round">`);
  if (hasSec) s.push(`<path d="${pathD(sec.xs, sec.ys, xlo, xhi, nb, px, py2)}" stroke="${secCol}" stroke-width="${r2(lw*0.9)}" stroke-dasharray="${r2(lw*4)} ${r2(lw*2.5)}"/>`);
  if (has260) s.push(`<path class="uv260-trace" d="${pathD(uv260.xs, uv260.ys, xlo, xhi, nb, px, py)}" stroke="${o.palette === 'gray' ? '#666666' : RUN_COLORS.uv260}" stroke-width="0.65" stroke-dasharray="2.6 1.8"/>`);
  s.push(`<path d="${pathD(uv.xs, uv.ys, xlo, xhi, nb, px, py)}" stroke="${uvCol}" stroke-width="${lw}"/>`);
  s.push('</g>');
  if (hasActOverlay) {
    const sortedA = actPts.slice().sort((a, b) => a.x - b.x), ovErr = assayErrNote(sortedA, actSer.showErr), aCol = o.palette === 'gray' ? '#444444' : actSer.color;
    s.push(`<g class="assay-overlay" data-assay-id="${esc(runAssays[0].id)}">`);
    if (sortedA.length > 1) {
      let d = ''; sortedA.forEach((q, j) => { d += (j ? 'L' : 'M') + r2(px(q.x)) + ' ' + r2(py2(q.y)); });
      s.push(`<path class="assay-curve" d="${d}" fill="none" stroke="${aCol}" stroke-width="${r2(lw)}" stroke-linejoin="round"/>`);
    }
    sortedA.forEach(q => drawAssayPointErr(s, px(q.x), py2(q.y), q, py2, actSer.showErr, aCol, lw, fs));
    if (ovErr) s.push(`<text class="assay-err-def" x="${r2(R - 3)}" y="${r2(T + Math.max(5.5, fs*0.75))}" text-anchor="end" font-size="${r2(Math.max(5, fs*0.68))}" fill="#555555">${esc(ovErr)}</text>`);
    s.push(`</g>`);
  }
  const dir = o.ticksOut ? 1 : -1;
  s.push(`<g stroke="#000000" stroke-width="${r2(aw)}" fill="none" stroke-linecap="square">`);
  if (o.frame) s.push(`<rect x="${r2(L)}" y="${r2(T)}" width="${r2(R-L)}" height="${r2(plotB-T)}"/>`);
  else { s.push(`<line x1="${r2(L)}" y1="${r2(plotB)}" x2="${r2(R)}" y2="${r2(plotB)}"/>`); s.push(`<line x1="${r2(L)}" y1="${r2(T)}" x2="${r2(L)}" y2="${r2(plotB)}"/>`); if (hasRight) s.push(`<line x1="${r2(R)}" y1="${r2(T)}" x2="${r2(R)}" y2="${r2(plotB)}"/>`); }
  xt.v.forEach(v => { const x = r2(px(v)); s.push(`<line x1="${x}" y1="${r2(B)}" x2="${x}" y2="${r2(B + dir*tl)}"/>`); });
  yt.v.forEach(v => { const y = r2(py(v)); s.push(`<line x1="${r2(L)}" y1="${y}" x2="${r2(L - dir*tl)}" y2="${y}"/>`); });
  if (hasRight) st.v.forEach(v => { const y = r2(py2(v)); s.push(`<line x1="${r2(R)}" y1="${y}" x2="${r2(R + dir*tl)}" y2="${y}"/>`); });
  s.push('</g>');
  if (hasActTrack) {
    const pyA = v => B - (v - ay0)/(ay1 - ay0)*(B - trkT), sortedA = actPts.slice().sort((a, b) => a.x - b.x), trkErr = [assayErrNote(sortedA, actSer.showErr), actSer.protNote || ''].filter(Boolean).join(' · '), aCol = o.palette === 'gray' ? '#444444' : actSer.color;
    const trkYtf = Math.min(trkTf, Math.max(5.5, (B - trkT - 4)/Math.max(1, actSer.yLabel.length*0.6)));
    s.push(`<g class="assay-track" data-assay-id="${esc(runAssays[0].id)}">`);
    if (pBlocks.length && o.poolStyle !== 'none') {
      s.push(`<g fill="${esc(poolFill)}" fill-opacity="${r2(numOr(o.poolAlpha, 0.3)*0.75)}" stroke="none">`);
      pBlocks.forEach(k => s.push(`<rect x="${r2(px(k.a))}" y="${r2(trkT)}" width="${r2(px(k.b) - px(k.a))}" height="${r2(B - trkT)}"/>`));
      s.push(`</g>`);
    }
    if (sortedA.length > 1) {
      let d = ''; sortedA.forEach((q, j) => { d += (j ? 'L' : 'M') + r2(px(q.x)) + ' ' + r2(pyA(q.y)); });
      s.push(`<path class="assay-curve" d="${d}" fill="none" stroke="${aCol}" stroke-width="${r2(lw)}" stroke-linejoin="round"/>`);
    }
    sortedA.forEach(q => drawAssayPointErr(s, px(q.x), pyA(q.y), q, pyA, actSer.showErr, aCol, lw, fs));
    if (trkErr) s.push(`<text class="assay-err-def" x="${r2(R - 3)}" y="${r2(trkT + Math.max(5.5, fs*0.72))}" text-anchor="end" font-size="${r2(Math.max(5, fs*0.68))}" fill="#555555">${esc(trkErr)}</text>`);
    s.push(`<g stroke="#000000" stroke-width="${r2(aw)}" fill="none" stroke-linecap="square">`);
    if (o.frame) s.push(`<rect x="${r2(L)}" y="${r2(trkT)}" width="${r2(R - L)}" height="${r2(B - trkT)}"/>`);
    else s.push(`<line x1="${r2(L)}" y1="${r2(B)}" x2="${r2(R)}" y2="${r2(B)}"/><line x1="${r2(L)}" y1="${r2(trkT)}" x2="${r2(L)}" y2="${r2(B)}"/>`);
    at.v.forEach(v => { const y = r2(pyA(v)); s.push(`<line x1="${r2(L)}" y1="${y}" x2="${r2(L - dir*tl)}" y2="${y}"/>`); });
    s.push(`</g><g fill="#000000">`);
    at.v.forEach((v, i) => s.push(`<text x="${r2(L - tOut - 3)}" y="${r2(pyA(v) + fs*0.35)}" text-anchor="end">${atl[i]}</text>`));
    s.push(`<text transform="translate(${r2(padL + fs*0.85)} ${r2((trkT + B)/2)}) rotate(-90)" text-anchor="middle" font-size="${r2(trkYtf)}" fill="${aCol}">${esc(actSer.yLabel)}</text>`);
    s.push(`</g></g>`);
  }
  s.push(`<g fill="#000000">`);
  const xly = B + tOut + 3 + fs*0.78;
  const halo = ov && ov.nest ? ` stroke="#ffffff" stroke-width="${r2(fs*0.32)}" paint-order="stroke" stroke-linejoin="round"` : '';
  const xTickPts = [];
  { const xPad = compactIn ? 1.5 : 1, xGap = compactIn ? 2.5 : 2; let xLast = -Infinity; xt.v.forEach(v => { const t = tkf(v, xt.dec), hw = textW(t.replace(/1/g, '0'), fs)/2, x = Math.max(hw + xPad, Math.min(W - hw - xPad, px(v))); if (x - hw < xLast + xGap) return; xLast = x + hw; xTickPts.push({x, hw}); s.push(`<text x="${r2(x)}" y="${r2(xly)}" text-anchor="middle"${halo}>${t}</text>`); }); }
  if (xlab) s.push(`<text x="${r2((L+R)/2)}" y="${r2(xly + 4 + fs*1.15)}" text-anchor="middle"${halo}>${esc(xlab)}</text>`);
  yt.v.forEach((v,i) => s.push(`<text x="${r2(L - tOut - 3)}" y="${r2(py(v) + fs*0.35)}" text-anchor="end">${ytl[i]}</text>`));
  /* a compact inset names its unit across the top of its axis, so the rotated title does not take the width the magnified data needs */
  if (o.rylabel && unitTop) s.push(`<text x="${r2(padL)}" y="${r2(Math.max(fs*0.8, T - fs*0.62))}" text-anchor="start" fill="${hasRight ? uvCol : '#000000'}">${uvTitle(o.rylabel, uvOf(run))}</text>`);
  else if (o.rylabel) s.push(`<text transform="translate(${r2(padL + fs*0.85)} ${r2((T+plotB)/2)}) rotate(-90)" text-anchor="middle" fill="${hasRight ? uvCol : '#000000'}">${uvTitle(o.rylabel, uvOf(run))}</text>`);
  if (hasRight) {
    st.v.forEach((v,i) => s.push(`<text x="${r2(R + tOut + 3)}" y="${r2(py2(v) + fs*0.35)}">${stl[i]}</text>`));
    if (secTitle) {
      const rtf = hasActOverlay ? Math.min(fs, Math.max(5.5, (secB - T - 4)/Math.max(1, secTitle.length*0.6))) : fs;
      const rx = hasActOverlay ? W - rtf*0.48 : W - fs*0.35;
      s.push(`<text transform="translate(${r2(rx)} ${r2((T+secB)/2)}) rotate(-90)" text-anchor="middle"${hasActOverlay ? ` font-size="${r2(rtf)}"` : ''} fill="${secCol}">${esc(secTitle)}</text>`);
    }
  }
  if (rTitle) { const mw = Math.max(...rTitle.lines.map(l => textW(l, rTitle.tfs)*1.1)), tx = Math.max(fs*0.4, Math.min(L, W - fs*0.45 - mw)), tfa = rTitle.tfs < fs ? ` font-size="${r2(rTitle.tfs)}"` : '';
    rTitle.lines.forEach((l, li) => s.push(`<text x="${r2(tx)}" y="${r2(fs*1.05 + li*rTitle.tfs*1.15)}" font-weight="bold"${tfa}>${esc(l)}</text>`));
    if (FIG_SCREEN && rTitle.truncated) { const ll = rTitle.lines[rTitle.lines.length - 1], uy = fs*1.05 + (rTitle.lines.length - 1)*rTitle.tfs*1.15 + 1.8; s.push(`<line class="wf-trunc-mark" x1="${r2(tx)}" y1="${r2(uy)}" x2="${r2(tx + textW(ll, rTitle.tfs)*1.06)}" y2="${r2(uy)}" stroke="#d97706" stroke-width="0.9" stroke-dasharray="2 1.5"/>`); } }
  s.push('</g>');
  const tickBoxes = [], hitBox = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
  xTickPts.forEach(({x, hw}) => tickBoxes.push({x1: x - hw, x2: x + hw, y1: xly - fs*0.8, y2: xly + fs*0.2}));
  if (!o.ticksOut) xt.v.forEach(v => { const x = px(v); tickBoxes.push({x1: x - aw, x2: x + aw, y1: B - tl, y2: B}); });
  yt.v.forEach((v, i) => { const y = py(v), ty = y + fs*0.35, x = L - tOut - 3, w = textW(ytl[i], fs); tickBoxes.push({x1: x - w, x2: x, y1: ty - fs*0.8, y2: ty + fs*0.2}); if (!o.ticksOut) tickBoxes.push({x1: L, x2: L + tl, y1: y - aw, y2: y + aw}); });
  if (hasRight) st.v.forEach((v, i) => { const y = py2(v), ty = y + fs*0.35, x = R + tOut + 3, w = textW(stl[i], fs); tickBoxes.push({x1: x, x2: x + w, y1: ty - fs*0.8, y2: ty + fs*0.2}); if (!o.ticksOut) tickBoxes.push({x1: R - tl, x2: R, y1: y - aw, y2: y + aw}); });
  if (showVoid) [[sfit.v0, 'V₀'], [sfit.vt, 'Vₜ']].forEach(([x, t]) => { if (x > xlo && x < xhi) { const xr = px(x) - 2, vf = pf*0.95, vw = t.length*vf*0.68 + 2; tickBoxes.push({x1: xr - vw, x2: xr + 3, y1: T, y2: T + vf*1.25}); } });
  if (capSvg) s.push(capSvg);
  /* an uncalibrated SEC run says so, instead of leaving the reader to guess the size */
  if (calNote) s.push(`<text x="${r2((L + R)/2)}" y="${r2(H - 2 - condH)}" text-anchor="middle" font-size="${r2(fs*0.75)}" font-style="italic" fill="#777777">column not calibrated</text>`);
  { const wOf = t => textW(t, cf), maxW = Math.max(0, ...condL.map(q => wOf(q.t) + (q.cont ? cf*0.8 : 0)));
    condL.forEach((q, i) => { const y = H - condH + fs*0.2 + (i + 0.85)*cf*1.2 - 2;
      if (cFull) { const x0 = Math.max(fs*0.2, Math.min(L, W - maxW - fs*0.2)); s.push(`<text x="${r2(x0 + (q.cont ? cf*0.8 : 0))}" y="${r2(y)}" font-size="${r2(cf)}" fill="#555555">${richLine(q.t, cf)}</text>`); }
      else { const hw = wOf(q.t)/2, x = Math.max(hw + fs*0.2, Math.min(W - hw - fs*0.2, (L + R)/2)); s.push(`<text x="${r2(x)}" y="${r2(y)}" text-anchor="middle" font-size="${r2(cf)}" fill="#555555">${richLine(q.t, cf)}</text>`); } }); }
  if (showFr) {
    s.push(`<g stroke="${RUN_COLORS.frac}" stroke-width="${r2(aw*0.8)}">`);
    const seen = new Set();
    nonW.forEach(sg => [sg.a, sg.b].forEach(x => { if (x < xlo || x > xhi) return; const k = x.toFixed(4); if (seen.has(k)) return; seen.add(k);
      const X = r2(px(x)); s.push(`<line x1="${X}" y1="${r2(plotB)}" x2="${X}" y2="${r2(plotB - fTick)}"/>`); }));
    s.push('</g>');
    if (effFracFmt !== 'none') {
      /* a thin white halo keeps fraction names readable where they sit on a colored fill */
      s.push(`<g font-size="${r2(pf)}" fill="${RUN_COLORS.frac}" stroke="#ffffff" stroke-width="${r2(pf*0.28)}" stroke-linejoin="round" paint-order="stroke">`);
      /* thinning keeps the fractions that matter (linked to a gel lane, or a pool's first and last) and spaces the rest around them;
         nothing is drawn on top of either y axis or an axis tick */
      const cOf = sg => (Math.max(sg.a, xlo) + Math.min(sg.b, xhi))/2, linkOf = sg => links.find(l => l.t.x !== undefined && Math.abs(l.t.a - sg.a) < 1e-9);
      const impOf = (sg, k) => !!linkOf(sg) || (shaded.has(sg.i) && o.poolStyle !== 'none' && (!nonW[k-1] || !shaded.has(nonW[k-1].i) || !nonW[k+1] || !shaded.has(nonW[k+1].i)));
      const yb = plotB - fTick - 2, fBox = (sg, X) => { const lw2 = textW(labOf(sg), pf); return rot ? {x1: X - pf*0.5, x2: X + pf*0.5, y1: yb - lw2, y2: yb} : {x1: X - lw2/2, x2: X + lw2/2, y1: yb - pf*0.85, y2: yb + pf*0.15}; };
      const wOfL = sg => rot ? pf*1.15 : textW(labOf(sg), pf) + pf*0.5, placedX = [], keep = new Set();
      const tryPut = (sg, k) => { const c = cOf(sg); if (c < xlo || c > xhi) return; const X = px(c), fb = fBox(sg, X); if (X - (rot ? pf*0.5 : wOfL(sg)/2) < L + pf*0.25 || fb.x2 > R - pf*0.25 || tickBoxes.some(b => hitBox(fb, b))) return;
        if (placedX.some(p => Math.abs(p.X - X) < (p.w + wOfL(sg))/2)) return; placedX.push({X, w: wOfL(sg)}); keep.add(k); };
      const tryImp = (sg, k) => { const c = cOf(sg); if (c < xlo || c > xhi) return; const X = px(c), fb = fBox(sg, X); if (X - (rot ? pf*0.5 : wOfL(sg)/2) < L + pf*0.25 || fb.x2 > R - pf*0.25 || tickBoxes.some(b => hitBox(fb, b))) return;
        if (placedX.some(p => Math.abs(p.X - X) < (rot ? pf*0.7 : (p.w + wOfL(sg))/2*0.85))) return; placedX.push({X, w: wOfL(sg)}); keep.add(k); };
      nonW.forEach((sg, k) => { if (linkOf(sg)) tryImp(sg, k); }); nonW.forEach((sg, k) => { if (!keep.has(k) && impOf(sg, k)) tryPut(sg, k); });
      nonW.forEach((sg, k) => { if (!keep.has(k) && (every <= 1 || k % every === 0)) tryPut(sg, k); });
      nonW.forEach((sg, k) => {
        if (!keep.has(k)) return;
        const c = cOf(sg);
        const lc = linkOf(sg);
        const X = px(c), txt = esc(labOf(sg)), pc = lc ? ` fill="${lerpHex(lc.color, '#000000', 0.45)}" font-weight="bold"` : shaded.has(sg.i) && o.poolStyle !== 'none' ? ` fill="${poolDark()}" font-weight="bold"` : '';
        if (rot) s.push(`<text transform="translate(${r2(X + pf*0.35)} ${r2(yb)}) rotate(-90)"${pc}>${txt}</text>`);
        else s.push(`<text x="${r2(X)}" y="${r2(yb)}" text-anchor="middle"${pc}>${txt}</text>`);
      });
      s.push('</g>');
    }
  }
  if (iRows.length && labMode !== 'none') {
    s.push(`<g class="zoom-inset-avoid" font-size="${r2(fs*0.8)}" fill="#000000" text-anchor="middle">`);
    const placed = [], aTop = Math.max(...iRows.map(q => q.area || 0));
    /* largest peaks are labelled first; a small peak or one whose label would collide with a bigger one's stays unlabelled */
    iRows.slice().sort((p, q) => (q.area || 0) - (p.area || 0)).forEach(rw => { if (rw.apex < xlo || rw.apex > xhi) return; if (aTop > 0 && !((rw.area || 0) >= 0.03*aTop)) return;
      /* the V₀ line already names the void: no second label on the peak */
      if (showVoid && rw.sec && rw.sec.void && (labMode === 'mw' || labMode === 'olig')) return;
      if (labMode === 'mg') { const top = Math.max(...iRows.map(q => q.mg || 0)); if (!(rw.mg > 0) || rw.mg < 0.05*top) return; }
      const t = labMode === 'mg' ? (rw.mg > 0 ? (isSec(run) ? `${fmt(rw.apex, 2)} ${xUnit(run)}, ${sig2(rw.mg)} mg` : `${sig2(rw.mg)} mg`) : rw.name) : labMode === 'area' ? `${fmtAuto(rw.area)} mAU·${xUnit(run)}` : labMode === 've' ? `${fmt(rw.apex, 2)} ${xUnit(run)}` : (labMode === 'mw' || labMode === 'olig') ? (secLabel(rw.sec, labMode) || `${fmt(rw.apex, 2)} ${xUnit(run)}`) : rw.name, X = px(rw.apex), w = textW(t, fs*0.8);
      /* centered over the apex, or beside it when a neighbouring peak's flank would run through the text */
      const k = (xhi - xlo)/(R - L), hiIn = (a, b) => { let m = -Infinity; for (let i = Math.max(0, lowerBound(uv.xs, a)); i < uv.xs.length && uv.xs[i] <= b; i++) m = Math.max(m, uv.ys[i]); return m; };
      const yTr = uv.ys[nearestIdx(uv.xs, rw.apex)], base = Math.max(rw.apexY, yTr);
      const opts = [[X, 'middle', -w/2, w/2], [X - fs*0.3, 'start', -fs*0.3, w - fs*0.3], [X + fs*0.3, 'end', -w + fs*0.3, fs*0.3]].map(([x, an, a, b]) => ({x, an, a, b, lift: Math.max(base, hiIn(rw.apex + a*k, rw.apex + b*k))}));
      const pick = Object.assign({}, rw.sec && rw.sec.void ? opts[1] : opts[0].lift <= base*1.04 ? opts[0] : opts.reduce((m, q) => q.lift < m.lift - 1e-9 ? q : m, opts[0]));
      /* keep the text inside the plot so it never runs into the axis or its title */
      let tt = t, ww = w; const maxRight = compactIn ? Math.min(R - 1, W - 2) : R - 1;
      if (compactIn && ww > maxRight - (L + 1)) { tt = tt.replace(/\s+(mL|min|CV)$/, ''); ww = textW(tt, fs*0.8); }
      const xOrig = pick.x, ext = () => pick.an === 'middle' ? [-ww/2, ww/2] : pick.an === 'start' ? [0, ww] : [-ww, 0];
      const clampX = () => { const e = ext(), x0 = pick.x, minL = compactIn ? Math.min(L + 1, Math.max(2, maxRight - ww)) : L + 1; if (pick.x + e[0] < minL) pick.x = minL - e[0]; if (pick.x + e[1] > maxRight) pick.x = maxRight - e[1]; return Math.abs(pick.x - x0); };
      /* a label pushed off its peak by the plot edge tries inward alignment for byproduct callouts, else drops its note in brackets */
      if (clampX() > ww*0.2 && /\s\(.*\)$/.test(tt)) {
        let kept = false;
        if (!compactIn && rw.sec && rw.sec.byproduct) {
          const an0 = pick.an, anTry = X > (L + R)/2 ? 'end' : 'start', xTry = X + (anTry === 'end' ? fs*0.3 : -fs*0.3);
          pick.an = anTry; pick.x = xTry;
          if (clampX() <= ww*0.2) kept = true; else { pick.an = an0; pick.x = xOrig; }
        }
        if (!kept) { tt = tt.replace(/\s*\(.*\)$/, ''); ww = textW(tt, fs*0.8); pick.x = xOrig; clampX(); }
      }
      const e2 = ext(), lift = Math.max(base, hiIn(xlo + (pick.x + e2[0] - L)*k, xlo + (pick.x + e2[1] - L)*k));
      let Y = Math.max(T + fs*0.8, py(lift) - 3);
      const pBox = (y, x = pick.x) => { const e = ext(); return {x1: x + e[0], x2: x + e[1], y1: y - fs*0.75, y2: y + fs*0.2}; };
      const freeT = (y, x = pick.x) => !tickBoxes.some(b => hitBox(pBox(y, x), b));
      if (!freeT(Y)) { for (let g2 = 1; g2 <= 6; g2++) { const yn = Y - g2*fs*0.45; if (yn < T + fs*0.7) break; if (freeT(yn)) { Y = yn; break; } } }
      if (!freeT(Y)) { const pad = (!o.ticksOut ? tl : 0) + 1.5, e = ext(), cx = pick.x + (e[0] + e[1])/2;
        const edge = tickBoxes.find(b => hitBox(pBox(Y), b) && (b.x2 <= L + tl + 2 || b.x1 >= R - tl - 2));
        if (edge) { if (edge.x2 <= L + tl + 2) pick.x = Math.max(pick.x, L + pad - e[0]); else pick.x = Math.min(pick.x, maxRight - pad - e[1]); }
        if (!freeT(Y)) { const cands = [];
          tickBoxes.filter(b => hitBox(pBox(Y), b)).forEach(hb => { const xR = hb.x2 + 1.5 - e[0], xL = hb.x1 - 1.5 - e[1];
            (cx >= (hb.x1 + hb.x2)/2 ? [xR, xL] : [xL, xR]).forEach(xc => { if (xc + e[0] < L + 1 || xc + e[1] > maxRight) return;
              const lift2 = Math.max(base, hiIn(xlo + (xc + e[0] - L)*k, xlo + (xc + e[1] - L)*k)), Y2 = Math.max(T + fs*0.8, Math.min(Y, py(lift2) - 3));
              if (freeT(Y2, xc)) cands.push({x: xc, y: Y2, d: Math.abs(xc - pick.x)}); }); });
          if (cands.length) { cands.sort((a, b) => a.d - b.d); pick.x = cands[0].x; Y = cands[0].y; }
          else { for (let g2 = 1; g2 <= 6; g2++) { const yn = Y + g2*fs*0.45; if (yn > plotB - band - fs*0.3) break; if (freeT(yn)) { Y = yn; break; } } } } }
      const e3 = ext(), cx0 = pick.x + (e3[0] + e3[1])/2;
      const hitsPlaced = y => placed.some(q => Math.abs(q.x - cx0) < (q.w + ww)/2 + 1 && Math.abs(q.y - y) < fs*0.85);
      if (hitsPlaced(Y)) {
        let moved = false; const yMax = Math.min(py(base) - 2, plotB - band - fs*0.3);
        for (const dir of [-1, 1]) {
          for (let g2 = 1; g2 <= 6; g2++) {
            const yn = Y + dir*g2*fs*0.95;
            if (yn < T + fs*0.8 || yn > yMax) break;
            if (freeT(yn) && !hitsPlaced(yn)) { Y = yn; moved = true; break; }
          }
          if (moved) break;
        }
        if (!moved) return;
      }
      placed.push({x: cx0, y: Y, w: ww}); s.push(`<text x="${r2(pick.x)}" y="${r2(Y)}"${pick.an !== 'middle' ? ` text-anchor="${pick.an}"` : ''}>${esc(tt)}</text>`);
      /* a label lifted clear of its peak gets a short leader down to the apex */
      const ay = py(base); if (ay - Y > fs*1.4) { const lx = Math.min(pick.x + e3[1], Math.max(pick.x + e3[0], X)); s.push(`<line x1="${r2(lx)}" y1="${r2(Y + fs*0.25)}" x2="${r2(X)}" y2="${r2(ay - 1.5)}" stroke="#777777" stroke-width="0.4"/>`); } });
    s.push('</g>');
  }
  s.push('</svg>');
  const fracC = nonW.map(sg => ({label: sg.label, x: px((Math.max(sg.a, xlo) + Math.min(sg.b, xhi))/2)}));
  return {svg: s.join(''), geo: {L,R,T,B,plotB,xlo,xhi,y0,y1,P:[],uv,px,py,W,H,run:true,band,extraAvoid,secCurve: hasSec ? {xs: sec.xs, ys: sec.ys, py2} : null, fracC, nFr: nonW.length, frA: nonW[0] && nonW[0].label, frB: nonW.length && nonW[nonW.length-1].label, truncTitles: rTitle && rTitle.truncated ? [{id: run.id, letter: '', full: String(run.name || ''), shown: rTitle.lines.join(' '), runOnly: true}] : []}};
}

/* SEC calibration figure: standards and the fitted line on log(MW) against Kav (or Ve), with sample peaks sized on it */
function buildCalSVG(cal){
  const fit = secFit(cal); if (!fit || !fit.mw) return {svg: null, geo: null};
  const S = style({}), {W, H, fs, lw, aw, cw, tl, tOut} = S, o = opt;
  const samples = []; runs.filter(r => isSec(r) && !r.isStd && secCalFor(r) === cal).forEach(r => integRows(r).forEach(rw => { const si = rw.sec; if (si && si.mw != null && !si.void) samples.push({x: fit.X(rw.apex), mw: si.mw, extrap: !!si.extrap, name: rw.name, run: r.name}); }));
  const xs = fit.pts.map(q => q.x).concat(samples.map(q => q.x)), ms = fit.pts.map(q => q.kda).concat(samples.map(q => q.mw));
  let xlo = Math.min(...xs), xhi = Math.max(...xs); const xp = (xhi - xlo)*0.08 || 0.1; xlo -= xp; xhi += xp;
  /* log axis from the 1-2-5 tick just below the smallest size to the one just above the largest */
  const seq = []; for (let e = -2; e <= 5; e++) [1, 2, 5].forEach(m => seq.push(m*Math.pow(10, e)));
  const mlo = Math.min(...ms), mhi = Math.max(...ms), tlo = seq.filter(v => v <= mlo*0.9).pop() || seq[0], thi = seq.find(v => v >= mhi*1.1) || seq[seq.length - 1];
  const lmin = Math.log10(tlo), lmax = Math.log10(thi), rawYTicks = seq.filter(v => v >= tlo - 1e-12 && v <= thi + 1e-12);
  let xt = ticks(xlo, xhi, Math.max(3, Math.round(W/72*2)));
  const mL = tOut + 3 + Math.max(...rawYTicks.map(v => textW(kdaText(v), fs))) + 5 + fs*1.2, mB = tOut + 3 + fs + 4 + fs*1.25, mT = fs*0.9, mR = fs*0.8;
  const L = mL, R = Math.max(W - mR, L + 24), T = mT, B = Math.max(H - mB, T + 24);
  xt = fitTicks(xt, xlo, xhi, Math.max(3, Math.round(W/72*2)), R - L, cw, fs);
  const px = x => L + (x - xlo)/(xhi - xlo)*(R - L), py = m => B - (Math.log10(m) - lmin)/(lmax - lmin)*(B - T);
  const yTicks = []; rawYTicks.forEach(v => { if (!yTicks.length || Math.abs(py(v) - py(yTicks[yTicks.length - 1])) >= fs*1.1) yTicks.push(v); });
  const s = [S.head]; if (o.bg) s.push(`<rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>`);
  const dir = o.ticksOut ? 1 : -1;
  s.push(`<g stroke="#000000" stroke-width="${r2(aw)}" fill="none" stroke-linecap="square"><line x1="${r2(L)}" y1="${r2(B)}" x2="${r2(R)}" y2="${r2(B)}"/><line x1="${r2(L)}" y1="${r2(T)}" x2="${r2(L)}" y2="${r2(B)}"/>`);
  xt.v.forEach(v => s.push(`<line x1="${r2(px(v))}" y1="${r2(B)}" x2="${r2(px(v))}" y2="${r2(B + dir*tl)}"/>`));
  yTicks.forEach(v => s.push(`<line x1="${r2(L)}" y1="${r2(py(v))}" x2="${r2(L - dir*tl)}" y2="${r2(py(v))}"/>`)); s.push('</g>');
  const fx0 = Math.max(xlo, fit.xlo - (fit.xhi - fit.xlo)*0.15), fx1 = Math.min(xhi, fit.xhi + (fit.xhi - fit.xlo)*0.15), fm = x => Math.pow(10, fit.a + fit.b*x);
  s.push(`<line x1="${r2(px(fx0))}" y1="${r2(py(fm(fx0)))}" x2="${r2(px(fx1))}" y2="${r2(py(fm(fx1)))}" stroke="#555555" stroke-width="${r2(lw)}"/>`);
  const lf = fs*0.8, r2Txt = `R² = ${fmt(fit.r2, 3)}`, r2W = textW(r2Txt, lf) + 4, lbls = [], sCol = o.palette === 'gray' ? '#333333' : RUN_COLORS.uv;
  s.push(`<g font-size="${r2(lf)}" fill="#000000">`);
  fit.pts.forEach(q => {
    const X = px(q.x), yA = py(q.kda);
    s.push(`<circle cx="${r2(X)}" cy="${r2(yA)}" r="${r2(fs*0.32)}" fill="#000000"/>`);
    lbls.push({text: `${q.name} (${kdaText(q.kda)})`, X, yAnchor: yA, color: ''});
  });
  samples.forEach(q => {
    const X = px(q.x), yA = py(q.mw);
    s.push(`<circle cx="${r2(X)}" cy="${r2(yA)}" r="${r2(fs*0.36)}" fill="#ffffff" stroke="${sCol}" stroke-width="${r2(lw)}"/>`);
    if (samples.length <= 6) lbls.push({text: `${q.name} ${q.extrap ? '~' : ''}${fmtAuto(q.mw)} kDa`, X, yAnchor: yA, color: sCol});
  });
  lbls.forEach(it => {
    const tw = textW(it.text, lf)*1.05, end = it.X + fs*0.55 + tw > R - 4;
    it.anchor = end ? 'end' : 'start';
    it.tx = end ? Math.min(R - 2, Math.max(Math.min(R - 2, L + 2 + tw), it.X - fs*0.55)) : Math.max(L + 2, Math.min(R - 2 - tw, it.X + fs*0.55));
    const x0 = end ? it.tx - tw : it.tx, x1 = end ? it.tx : it.tx + tw;
    it.yMin = x1 > R - r2W ? T + fs*1.75 : T + fs*0.95;
  });
  lbls.sort((a, b) => a.yAnchor - b.yAnchor);
  const minGap = fs*1.18, yMax = B - 2.5;
  lbls.forEach(it => { it.ty = Math.max(it.yMin, Math.min(yMax, it.yAnchor + lf*0.32)); });
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < lbls.length; i++) {
      if (lbls[i].ty < lbls[i - 1].ty + minGap) lbls[i].ty = lbls[i - 1].ty + minGap;
    }
    if (lbls.length && lbls[lbls.length - 1].ty > yMax) lbls[lbls.length - 1].ty = yMax;
    for (let i = lbls.length - 2; i >= 0; i--) {
      if (lbls[i].ty > lbls[i + 1].ty - minGap) lbls[i].ty = lbls[i + 1].ty - minGap;
    }
    for (let i = 0; i < lbls.length; i++) {
      if (lbls[i].ty < lbls[i].yMin) lbls[i].ty = lbls[i].yMin;
      if (i > 0 && lbls[i].ty < lbls[i - 1].ty + minGap) lbls[i].ty = lbls[i - 1].ty + minGap;
      if (lbls[i].ty > yMax) lbls[i].ty = yMax;
    }
  }
  if (lbls.length > 1 && lbls[lbls.length - 1].ty - lbls[lbls.length - 2].ty < minGap - 1e-6) {
    const g = Math.max(0, Math.min(minGap, ...lbls.map((it, k) => k < lbls.length - 1 ? (yMax - it.yMin)/(lbls.length - 1 - k) : minGap)));
    lbls[lbls.length - 1].ty = Math.min(yMax, lbls[lbls.length - 1].ty);
    for (let i = lbls.length - 2; i >= 0; i--) if (lbls[i].ty > lbls[i + 1].ty - g) lbls[i].ty = lbls[i + 1].ty - g;
    for (let i = 0; i < lbls.length; i++) { if (lbls[i].ty < lbls[i].yMin) lbls[i].ty = lbls[i].yMin; if (i > 0 && lbls[i].ty < lbls[i - 1].ty + g) lbls[i].ty = lbls[i - 1].ty + g; if (lbls[i].ty > yMax) lbls[i].ty = yMax; }
  }
  lbls.forEach(it => {
    const yc = it.ty - lf*0.3;
    if (Math.abs(yc - it.yAnchor) > fs*0.45) {
      s.push(`<line x1="${r2(it.X)}" y1="${r2(it.yAnchor)}" x2="${r2(it.anchor === 'end' ? it.tx + 1.5 : it.tx - 1.5)}" y2="${r2(yc)}" stroke="#666666" stroke-width="0.5"/>`);
    }
    s.push(`<text x="${r2(it.tx)}" y="${r2(it.ty)}"${it.anchor === 'end' ? ' text-anchor="end"' : ''}${it.color ? ` fill="${it.color}"` : ''}>${esc(it.text)}</text>`);
  });
  s.push('</g><g fill="#000000">');
  const xly = B + tOut + 3 + fs*0.78;
  xt.v.forEach(v => s.push(`<text x="${r2(px(v))}" y="${r2(xly)}" text-anchor="middle">${tkf(v, xt.dec)}</text>`));
  s.push(`<text x="${r2((L + R)/2)}" y="${r2(xly + 4 + fs*1.15)}" text-anchor="middle">${fit.useKav ? 'K<tspan font-size="75%" dy="0.33em">av</tspan>' : cal.unit === 'min' ? 'Elution time (min)' : 'Elution volume (mL)'}</text>`);
  yTicks.forEach(v => s.push(`<text x="${r2(L - tOut - 3)}" y="${r2(py(v) + fs*0.35)}" text-anchor="end">${kdaText(v)}</text>`));
  s.push(`<text transform="translate(${r2(fs*0.85)} ${r2((T + B)/2)}) rotate(-90)" text-anchor="middle">Apparent mass (kDa)</text>`);
  s.push(`<text x="${r2(R)}" y="${r2(T + fs*0.6)}" text-anchor="end" font-size="${r2(lf)}">${r2Txt}</text>`);
  s.push('</g></svg>');
  return {svg: s.join(''), geo: {L, R, T, B, W, H, cal: true}};
}
