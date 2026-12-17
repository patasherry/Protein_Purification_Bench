/* ---------- figure: HPLC overlay ---------- */
function buildOverlaySVG(ov){
  ov = ov || {};
  const o = opt, S = style(ov), {W, H, fs, lw, aw, cw, tl, tOut} = S, idp = ov.idp || '', isInset = /zi-$/.test(idp), compactIn = isInset && !ov.split;
  const vis = traces.filter(t => t.visible); const order = o.flip ? vis.slice().reverse() : vis;
  const hasNormDens = ov.normDens instanceof Map;
  const P = order.map(t => Object.assign({t, idx: traces.indexOf(t)}, hasNormDens ? processTrace(t, false, ov.normDens.get(t)) : processTrace(t))).filter(p => p.xs.length > 1);
  if (!P.length) return {svg: null, geo: null};
  if (o.mode === 'stack') {
    let maxR = 0; P.forEach(p => { p.mn = arrMin(p.ys); maxR = Math.max(maxR, arrMax(p.ys) - p.mn); });
    const step = maxR * numOr(o.stack, 60)/100;
    P.forEach((p,k) => { const off = k*step - p.mn + numOr(p.t.offset,0); p.yp = p.ys.map(v=>v+off); });
  } else P.forEach(p => { const off = numOr(p.t.offset,0); p.yp = off ? p.ys.map(v=>v+off) : p.ys; });

  let xlo = Infinity, xhi = -Infinity, ylo = Infinity, yhi = -Infinity;
  P.forEach(p => { xlo = Math.min(xlo, p.xs[0]); xhi = Math.max(xhi, p.xs[p.xs.length-1]); ylo = Math.min(ylo, arrMin(p.yp)); yhi = Math.max(yhi, arrMax(p.yp)); });
  xlo = numOr(o.xmin, xlo); xhi = numOr(o.xmax, xhi); if (!(xhi > xlo)) xhi = xlo + 1;
  const anyPeaks = o.showPeaks && P.some(p => p.t.peaks.length);
  if (isFinite(ylo) && isFinite(yhi) && yhi - ylo < 1e-6 * Math.max(1, Math.abs(ylo), Math.abs(yhi))) { const ym = (ylo + yhi)/2, yp = Math.max(1, Math.abs(ym)*0.1); ylo = ym - yp; yhi = ym + yp; }
  const yr = (yhi - ylo) || 1;
  let xLabel = o.xlabel;
  if (xLabel === DEF.xlabel) {
    const visFirst = traces.find(t => t.visible);
    if (visFirst && visFirst.cols && visFirst.cols[visFirst.xc]) xLabel = visFirst.cols[visFirst.xc];
  }
  const mB0 = tOut + (xLabel ? 3 + fs + 4 + fs*1.25 : 2.5 + fs*0.95), pf0 = fs*0.85;
  let maxRotW = (o.ovPeakText !== 'x' ? 10 : 4)*pf0*0.62;
  if (anyPeaks) P.forEach(p => p.t.peaks.forEach(pk => { maxRotW = Math.max(maxRotW, textW(pk.label || fmt(pk.x, numOr(o.peakDec,2)), pf0)); }));
  const minTop = anyPeaks && o.peakRot && (isInset || (ov.nest && ['beside', 'above'].includes(zoomPos()))) ? Math.min(H*0.28, maxRotW + 6) : Math.max(compactIn ? 5.2 : 0, fs*0.7);
  const plotH0 = H - mB0 - minTop;
  let padPts = 4 + (anyPeaks ? (o.peakRot ? maxRotW + 4 : pf0*2.2) : 0);
  if ((o.legend === 'inside' || o.legend === 'insideL') && P.length) padPts += P.length*fs*1.3 + fs*0.3;
  else if (o.legend === 'direct' && P.length) padPts += Math.min(P.length, 3)*fs*1.15;
  padPts = Math.min(padPts, plotH0*(compactIn ? 0.28 : 0.6));
  let y0 = ylo - yr*0.03; let y1 = yhi + (yhi - y0)*padPts/Math.max(1, plotH0 - padPts);
  y0 = numOr(o.ymin, y0); y1 = numOr(o.ymax, y1); if (!(y1 > y0)) y1 = y0 + 1;

  let yt = ticks(y0, y1, Math.max(3, Math.round(numOr(o.h,2.6)*1.8)));
  let xt = ticks(xlo, xhi, Math.max(4, Math.round(numOr(o.w,3.5)*2)));
  const ytl = yt.v.map(v => tkf(v, yt.dec)), padL = compactIn ? 3 : 0, yl = o.showY ? yLabelText() : '';
  const ylWrapW = Math.max(12, Math.min(H - 6, (H - 8)*0.92)), ylFit = yl ? fitPanelTitle(yl, ylWrapW, fs, 3, false) : null, ylStep = ylFit ? ylFit.tfs*1.2 : 0;
  const mL = ov.fixL != null ? ov.fixL : padL + (o.showY ? (tOut + 3 + Math.max(0, ...ytl.map(s=>textW(s, fs))) + (ylFit ? 5 + (ylFit.lines.length > 1 ? ylFit.tfs*1.2 + (ylFit.lines.length - 1)*ylStep : fs*1.2) : 2)) : fs*0.8);
  const mB = mB0, mT = ov.fixT != null ? ov.fixT : minTop;
  const B = ov.fixB != null ? ov.fixB : compactIn ? Math.max(mT + 8, H - mB) : Math.max(H - mB, mT + 24), T = mT;
  const plotH = Math.max(8, B - T);
  yt = fitTicks(yt, y0, y1, Math.max(3, Math.round(numOr(o.h,2.6)*1.8)), plotH, 0, fs*1.28);
  let mR = compactIn ? Math.max(fs*0.85, 5.5) : fs*0.8, sbV = 0, sbLab = '';
  if (o.scalebar) { sbV = numOr(o.sbValue, niceStep((y1-y0)*0.2)); sbLab = fmtAuto(sbV) + (o.sbUnit ? ' ' + o.sbUnit : ''); mR += 10 + textW(sbLab, fs); }
  /* keep a usable plot even when fonts or margins are too big for the figure size; compact insets never spill past W */
  const L = mL, R = ov.fixR != null ? ov.fixR : compactIn ? Math.max(mL + 8, W - mR) : Math.max(W - mR, mL + 24);
  xt = fitTicks(xt, xlo, xhi, Math.max(3, Math.round(numOr(o.w,3.5)*2)), R - L, cw, fs);
  const px = x => L + (x-xlo)/(xhi-xlo)*(R-L), py = y => B - (y-y0)/(y1-y0)*(B-T), invX = X => xlo + (X-L)/(R-L)*(xhi-xlo);
  const s = [S.head], extraAvoid = [];
  if (o.bg) s.push(`<rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>`);
  s.push(`<defs><clipPath id="${idp}plot-area"><rect x="${r2(L)}" y="${r2(T)}" width="${r2(R-L)}" height="${r2(B-T)}"/></clipPath></defs>`);
  s.push(`<g clip-path="url(#${idp}plot-area)" fill="none" stroke-width="${lw}" stroke-linejoin="round" stroke-linecap="round">`);
  const nb = Math.max(200, Math.round((R-L)*4));
  P.forEach(p => s.push(`<path d="${pathD(p.xs, p.yp, xlo, xhi, nb, px, py)}" stroke="${p.t.color}"${traceDashAttr(p.idx, lw)}/>`));
  s.push('</g>');
  s.push(`<g stroke="#000000" stroke-width="${r2(aw)}" fill="none" stroke-linecap="square">`);
  if (o.frame) s.push(`<rect x="${r2(L)}" y="${r2(T)}" width="${r2(R-L)}" height="${r2(B-T)}"/>`);
  else { s.push(`<line x1="${r2(L)}" y1="${r2(B)}" x2="${r2(R)}" y2="${r2(B)}"/>`); if (o.showY) s.push(`<line x1="${r2(L)}" y1="${r2(T)}" x2="${r2(L)}" y2="${r2(B)}"/>`); }
  const dir = o.ticksOut ? 1 : -1;
  xt.v.forEach(v => { const x = r2(px(v)); s.push(`<line x1="${x}" y1="${r2(B)}" x2="${x}" y2="${r2(B + dir*tl)}"/>`); });
  if (o.showY) yt.v.forEach(v => { const y = r2(py(v)); s.push(`<line x1="${r2(L)}" y1="${y}" x2="${r2(L - dir*tl)}" y2="${y}"/>`); });
  s.push('</g>');
  s.push(`<g fill="#000000">`);
  const xly = B + tOut + 3 + fs*0.78, xTickPts = [];
  { const xGap = compactIn ? 2.5 : 2; let xLast = -Infinity; xt.v.forEach(v => { const t = tkf(v, xt.dec), hw = textW(t.replace(/1/g, '0'), fs)/2, x = Math.max(hw + 1.5, Math.min(W - hw - 1.5, px(v))); if (x - hw < xLast + xGap) return; xLast = x + hw; xTickPts.push({x, hw}); s.push(`<text x="${r2(x)}" y="${r2(xly)}" text-anchor="middle">${t}</text>`); }); }
  if (xLabel) s.push(`<text x="${r2((L+R)/2)}" y="${r2(xly + 4 + fs*1.15)}" text-anchor="middle">${esc(xLabel)}</text>`);
  if (o.showY) {
    yt.v.forEach((v,i) => s.push(`<text x="${r2(L - tOut - 3)}" y="${r2(py(v) + fs*0.35)}" text-anchor="end">${ytl[i]}</text>`));
    if (ylFit) {
      const half = Math.min(Math.max(0, (H - 6)/2), Math.max(...ylFit.lines.map(l => textW(l, ylFit.tfs)))*0.54);
      const yc = ylFit.lines.length === 1 && (T+B)/2 >= half + 2.5 && (T+B)/2 <= H - half - 2.5 ? (T+B)/2 : Math.max(half + 3, Math.min(H - half - 3, (T+B)/2));
      const x0 = padL + (ylFit.lines.length > 1 ? ylFit.tfs : fs)*0.85, tfa = ylFit.tfs < fs ? ` font-size="${r2(ylFit.tfs)}"` : '';
      ylFit.lines.forEach((ln, li) => s.push(`<text transform="translate(${r2(x0 + li*ylStep)} ${r2(yc)}) rotate(-90)" text-anchor="middle"${tfa}>${esc(ln)}</text>`));
    }
  }
  s.push('</g>');
  const lblLeft = [];
  if (anyPeaks) {
    const pf = fs*0.85, boxes = [], items = [], axisBoxes = [];
    /* peak labels can reach into the margin at the plot edge; include tick text and inward tick marks */
    xTickPts.forEach(({x, hw}) => { axisBoxes.push({x1:x - hw, x2:x + hw, y1:xly - fs*0.8, y2:xly + fs*0.2}); });
    if (!o.ticksOut) xt.v.forEach(v => { const x = px(v); axisBoxes.push({x1:x - aw, x2:x + aw, y1:B - tl, y2:B}); });
    if (o.showY) yt.v.forEach((v, i) => { const y0t = py(v), y = y0t + fs*0.35, x = L - tOut - 3, w = textW(ytl[i], fs); axisBoxes.push({x1:x - w, x2:x, y1:y - fs*0.8, y2:y + fs*0.2}); if (!o.ticksOut) axisBoxes.push({x1:L, x2:L + tl, y1:y0t - aw, y2:y0t + aw}); });
    P.forEach(p => {
      const col = o.peakColor === 'trace' ? p.t.color : '#000000', sh = +p.t.xshift || 0;
      p.t.peaks.forEach(pk => {
        const xx = pk.x + sh; if (xx < xlo || xx > xhi) return;
        const i = peakApex(p.xs, p.yp, xx), ovFit = o.ovPeakText !== 'x' ? secFit(secCals().find(c => c.id === o.ovSecCal)) : null, raw = pk.label || (ovFit && ovFit.mw ? secLabel(secInfo(ovFit, p.xs[i]), o.ovPeakText) : '') || fmt(p.xs[i], numOr(o.peakDec, 2));
        items.push({X: px(p.xs[i]), Y: py(p.yp[i]) - 3, raw, col});
      });
    });
    /* each label clears every trace under it, and gets a thin leader when that lifts it away from its own peak */
    const k = (xhi - xlo)/(R - L), topIn = (a, b) => { let m = -Infinity; P.forEach(p => { for (let i = Math.max(0, lowerBound(p.xs, a)); i < p.xs.length && p.xs[i] <= b; i++) if (p.yp[i] > m) m = p.yp[i]; }); return m; };
    items.forEach(it => { it.w = o.peakRot ? pf : textW(it.raw, pf); it.h = o.peakRot ? textW(it.raw, pf) + 2 : pf; if (!o.peakRot && it.w <= W - 3) it.X = Math.max((compactIn ? L : 0) + it.w/2 + 1.5, Math.min(W - it.w/2 - 1.5, it.X)); const xd = xlo + (it.X - L)*k, m = topIn(xd - it.w/2*k, xd + it.w/2*k);
      it.Y0 = Math.max(T + it.h, Math.min(it.Y, isFinite(m) ? py(m) - 3 : it.Y)); });
    items.sort((a,b) => b.Y0 - a.Y0);
    const leaders = [], lTop = compactIn ? 2 : o.peakRot ? 2 : 0;
    s.push(`<g class="zoom-inset-avoid" font-size="${r2(pf)}">`);
    /* a label that would have to leave the figure to clear the others is left off and named under the figure */
    items.forEach(it => {
      if (!o.peakRot && it.w > W - 3) { lblLeft.push(it.raw); return; }
      let bot = placeLabel(boxes, it.X - it.w/2, it.X + it.w/2, it.Y0, it.h, lTop);
      if (bot == null) { lblLeft.push(it.raw); return; }
      const own = () => ({x1:it.X - it.w/2, x2:it.X + it.w/2, y1:bot - it.h, y2:bot});
      const hit = (a, b) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
      /* A fixed nudge stays stable as the axis ticks change with a zoom; the opposite direction is the fixed fallback near the top edge. */
      if (axisBoxes.some(b => hit(own(), b))) {
        const other = boxes.slice(0, -1), off = fs*1.1, half = fs*0.55;
        const moved = [bot - half, bot - off, bot + half, bot + off].find(y => { const was = bot; bot = y; const q = own(); bot = was; return q.y1 >= lTop && q.y2 <= B - 1 && !axisBoxes.some(b => hit(q, b)) && !other.some(b => hit(q, b)); });
        if (moved !== undefined) { bot = moved; Object.assign(boxes[boxes.length - 1], own()); }
      }
      if (it.Y - bot > fs*1.2) leaders.push({x: it.X, a: bot + 1.5, b: it.Y, own: boxes.length - 1});
      const txt = esc(it.raw);
      if (o.peakRot) s.push(`<text transform="translate(${r2(it.X + pf*0.35)} ${r2(bot)}) rotate(-90)" fill="${it.col}">${txt}</text>`);
      else s.push(`<text x="${r2(it.X)}" y="${r2(bot)}" text-anchor="middle" fill="${it.col}">${txt}</text>`);
    });
    s.push('</g>');
    /* leaders break around other labels instead of striking through them */
    const segs = []; leaders.forEach(ld => { let parts = [[ld.a, ld.b]];
      boxes.forEach((bx, j) => { if (j === ld.own || ld.x < bx.x1 - 1 || ld.x > bx.x2 + 1) return; const c0 = bx.y1 - 1.5, c1 = bx.y2 + 1.5;
        parts = parts.flatMap(([a, b]) => b <= c0 || a >= c1 ? [[a, b]] : [[a, Math.min(b, c0)], [Math.max(a, c1), b]].filter(([u, v]) => v - u > 1)); });
      parts.forEach(([a, b]) => segs.push(`<line x1="${r2(ld.x)}" y1="${r2(a)}" x2="${r2(ld.x)}" y2="${r2(b)}"/>`)); });
    if (segs.length) s.push(`<g stroke="#9a9a9a" stroke-width="${r2(Math.max(0.3, aw*0.5))}">${segs.join('')}</g>`);
  }
  if ((o.legend === 'inside' || o.legend === 'insideL') && P.length) {
    const items = o.mode === 'stack' ? P.slice().reverse() : P;
    const rowH = fs*1.3, ll = fs*1.6, maxW = Math.max(...items.map(p=>textW(p.t.name, fs)));
    const x0 = o.legend === 'inside' ? Math.max(L + 4, R - fs*0.4 - maxW - ll - 4) : L + fs*0.8;
    const availW = Math.max(fs*3, R - (x0 + ll + 4) - 2);
    s.push(`<g class="zoom-inset-avoid">`);
    items.forEach((p,k) => { const y = T + fs*0.8 + k*rowH; let nm = p.t.name; if (textW(nm, fs) > availW) { while (nm.length > 3 && textW(nm + '…', fs) > availW) nm = nm.slice(0, -1).trim(); nm += '…'; }
      s.push(`<line x1="${r2(x0)}" y1="${r2(y - fs*0.3)}" x2="${r2(x0+ll)}" y2="${r2(y - fs*0.3)}" stroke="${p.t.color}" stroke-width="${Math.max(lw,1)}" stroke-linecap="round"${traceDashAttr(p.idx, Math.max(lw,1))}/>`);
      s.push(`<text x="${r2(x0+ll+4)}" y="${r2(y)}" fill="#000000">${esc(nm)}</text>`); });
    s.push('</g>');
  }
  if (o.legend === 'direct' && P.length) {
    const maxDirW = Math.max(fs*3, R - L - 4), yMin = T + fs*0.85, yMax = Math.max(yMin, B - 2);
    const labs = P.map(p => {
      let nm = p.t.name; if (textW(nm, fs) > maxDirW) { while (nm.length > 3 && textW(nm + '…', fs) > maxDirW) nm = nm.slice(0, -1).trim(); nm += '…'; }
      const w = textW(nm, fs), xa = invX(R - w - 2);
      let top = -Infinity; for (let i = lowerBound(p.xs, xa); i < p.xs.length && p.xs[i] <= xhi; i++) if (p.yp[i] > top) top = p.yp[i];
      if (!isFinite(top)) top = p.yp[p.yp.length-1];
      const yRaw = py(top) - fs*0.45;
      return {p, nm, yRaw, y: Math.max(yMin, Math.min(yMax, yRaw)), w};
    }).sort((a,b)=>(b.y-a.y) || (b.yRaw-a.yRaw));
    const step = labs.length > 1 ? Math.min(fs*1.15, (yMax - yMin)/(labs.length - 1)) : fs*1.15;
    for (let k=1;k<labs.length;k++) if (labs[k-1].y - labs[k].y < step) labs[k].y = labs[k-1].y - step;
    labs[labs.length-1].y = Math.max(yMin, labs[labs.length-1].y);
    for (let k=labs.length-2;k>=0;k--) if (labs[k].y - labs[k+1].y < step) labs[k].y = Math.min(yMax, labs[k+1].y + step);
    labs.forEach(l => { extraAvoid.push({x0: R - l.w, x1: R, y0: l.y - fs*0.9, y1: l.y + fs*0.25}); s.push(`<text x="${r2(R)}" y="${r2(l.y)}" text-anchor="end" fill="${l.p.t.color}">${esc(l.nm)}</text>`); });
  }
  if (o.scalebar && sbV > 0) {
    const bx = R + 6, len = sbV/(y1-y0)*(B-T), yb = B, ytp = B - len;
    s.push(`<line x1="${r2(bx)}" y1="${r2(yb)}" x2="${r2(bx)}" y2="${r2(ytp)}" stroke="#000000" stroke-width="${r2(aw*1.6)}"/>`);
    s.push(`<text x="${r2(bx+4)}" y="${r2((yb+ytp)/2 + fs*0.35)}" fill="#000000">${esc(sbLab)}</text>`);
  }
  s.push('</svg>');
  const normDens = new Map(P.map(p => [p.t, p.normDen]));
  return {svg: s.join(''), geo: {L,R,T,B,xlo,xhi,y0,y1,P,px,py,W,H,lblLeft,extraAvoid,normDens}};
}

function buildSVG(ov){
  ov = ov || {};
  if (!insetVisible(opt, opt.zoomInset) || ov.noZoom || ov.nest) return buildOverlaySVG(ov);
  const S = style(), wa = opt.xmin, wb = opt.xmax, pos = zoomPos(), beside = pos === 'beside', above = pos === 'above';
  const aboveH = Math.round(S.H*Math.min(0.42, Math.max(0.28, zoomSize()*0.88))), aboveGap = 10;
  const mkMain = ym => withOpt(Object.assign({xmin: '', xmax: ''}, ym != null ? {ymax: ym} : {}), () => buildOverlaySVG(beside ? {noZoom: true, nest: true, wPt: S.W*(1 - zoomSize()), hPt: S.H} : above ? {noZoom: true, nest: true, wPt: S.W, hPt: Math.max(60, S.H - aboveH - aboveGap)} : {noZoom: true}));
  const m = mkMain(null);
  if (!m.svg) return m;
  const win = zoomDefaultWin(null, m.geo.xlo, m.geo.xhi, opt.zoomWinA, opt.zoomWinB, wa, wb);
  const canY = numOr(opt.ymax, null) === null;
  const z = win && zoomCompose(S, m, win, (w, h, mg) => withOpt({xmin: win.a, xmax: win.b, bg: false, legend: 'none', scalebar: false, xlabel: beside ? opt.xlabel : '', showY: true, ylabel: zoomYTitle(yLabelText(), fontSize()*0.8, h), ymin: '', ymax: '', fs: fontSize()*0.8, w: numOr(opt.w, 3.5)*w/S.W, h: numOr(opt.h, 2.6)*h/S.H}, () => buildOverlaySVG(Object.assign({noZoom: true, nest: true, wPt: w, hPt: h, idp: 'zi-', split: beside || above, normDens: mg.normDens}, beside ? {fixT: mg.T, fixB: mg.B} : above ? {fixL: mg.L, fixR: mg.R} : {}))), opt, {aboveH, aboveGap, rebuildMain: canY ? mkMain : null});
  return z || buildOverlaySVG({noZoom: true});
}

