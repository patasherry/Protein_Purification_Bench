/* ---------- figure: zoom inset ---------- */
/* Presentation only: the main plot shows the whole run and a small second plot shows the x-window. Nothing that is calculated reads these. */
function withOpt(patch, fn){ const old = {}; Object.keys(patch).forEach(k => { old[k] = opt[k]; opt[k] = patch[k]; }); try { return fn(); } finally { Object.keys(old).forEach(k => { opt[k] = old[k]; }); } }
const zoomSize = () => Math.max(0.15, Math.min(0.6, numOr(opt.zoomInsetSize, 0.4)));
const zoomPos = () => ['tr', 'tl', 'br', 'above', 'beside'].includes(opt.zoomInsetPos) ? opt.zoomInsetPos : 'tr';
/* A layout belongs to the chart that owns the inset.  The old four geometry keys are
   read too, so a figure positioned in an earlier copy stays where its author put it. */
function insetLayout(z, make){
  if (!z || typeof z !== 'object') return null;
  if (!z.zoomInsetLayout || typeof z.zoomInsetLayout !== 'object' || Array.isArray(z.zoomInsetLayout)) {
    if (!make) return null;
    const old = {};
    ['X','Y','W','H'].forEach(k => { const v = z['zoomInset' + k]; if (v !== null && v !== undefined && isFinite(+v) && +v > (k === 'X' || k === 'Y' ? -1 : 0)) old[k.toLowerCase()] = +v; });
    z.zoomInsetLayout = Object.assign({visible: null, lastVisible: null, manual: false}, old);
  }
  return z.zoomInsetLayout;
}
function insetVisible(z, fallback){ const l = insetLayout(z, false); return !l || l.visible !== false ? fallback : false; }
function insetSource(){ const f = curFig(); if (f && f.kind === 'run') return f.run; if (f && f.kind === 'workflow' && wfSel) { const it = wfItem(wfSel); if (it && (it.r || it.run)) return it.r || it.run; } return opt; }
function insetRemember(z, geo){
  const l = insetLayout(z, true); Object.assign(l, {x: geo.x, y: geo.y, w: geo.w, h: geo.h, manual: true, visible: true});
  ['X','Y','W','H'].forEach(k => { z['zoomInset' + k] = l[k.toLowerCase()]; });
  return l;
}
function insetClear(z){
  if (!z || typeof z !== 'object') return;
  delete z.zoomInsetLayout;
  z.zoomInsetW = z.zoomInsetH = z.zoomInsetX = z.zoomInsetY = null;
}
function insetAvoid(svg, g){
  const out = (g && g.extraAvoid ? g.extraAvoid.slice() : []), fs0 = fontSize();
  String(svg || '').replace(/<g class="zoom-inset-avoid"([^>]*)>([\s\S]*?)<\/g>/g, (_, ga, s) => {
    const gf = /\bfont-size="([^"]+)"/.exec(ga), f = gf ? +gf[1] : fs0, gaA = /\btext-anchor="([^"]+)"/.exec(ga), defAn = gaA ? gaA[1] : 'start';
    let leg = false;
    s.replace(/<line\b([^>]*)\/?>/g, (__, a) => {
      const x1 = +(/\bx1="([^"]+)"/.exec(a) || [])[1], y1 = +(/\by1="([^"]+)"/.exec(a) || [])[1], x2 = +(/\bx2="([^"]+)"/.exec(a) || [])[1], y2 = +(/\by2="([^"]+)"/.exec(a) || [])[1];
      if (isFinite(x1) && isFinite(x2) && isFinite(y1) && isFinite(y2) && Math.abs(y2 - y1) < 1 && Math.abs(x2 - x1) > 1) { leg = true; out.push({x0: Math.min(x1, x2), x1: Math.max(x1, x2), y0: y1 - f*0.5, y1: y1 + f*0.5, leg: true}); }
      return __;
    });
    s.replace(/<text\b([^>]*)>([^<]*)<\/text>/g, (__, a, raw) => {
      const t = raw.replace(/&[^;]+;/g, 'x'); if (!t) return __;
      const x = /\bx="([^"]+)"/.exec(a), y = /\by="([^"]+)"/.exec(a), tr = /translate\(([-.\d]+)[ ,]([-.\d]+)/.exec(a);
      const tx = x ? +x[1] : tr ? +tr[1] : NaN, ty = y ? +y[1] : tr ? +tr[2] : NaN; if (!isFinite(tx) || !isFinite(ty)) return __;
      const tf = +(/\bfont-size="([^"]+)"/.exec(a) || [])[1] || f, an = (/\btext-anchor="([^"]+)"/.exec(a) || [])[1] || defAn, w = Math.min(180, t.length*tf*0.58);
      if (/rotate\(-90/.test(a)) out.push({x0: tx - tf, x1: tx + tf*0.3, y0: ty - w, y1: ty, leg});
      else { const x0 = an === 'end' ? tx - w : an === 'middle' ? tx - w/2 : tx; out.push({x0, x1: x0 + w, y0: ty - tf*0.9, y1: ty + tf*0.3, leg}); }
      return __;
    });
    return _;
  });
  return out.filter(b => b.x1 >= g.L && b.x0 <= g.R && b.y1 >= g.T - 6 && b.y0 <= g.B);
}
function mainObstacles(m, win, rTop){
  const g = m.geo, {L, R, T, B} = g, cB = g.plotB || B, band = g.band || 0, plotB = cB - band, avoid = insetAvoid(m.svg, g);
  const NB = 64, cwCol = Math.max(1, (R - L)/NB), colTop = new Float64Array(NB).fill(Infinity), colBot = new Float64Array(NB).fill(-Infinity), colData = new Float64Array(NB).fill(-Infinity), secTop = new Float64Array(NB).fill(Infinity), secBot = new Float64Array(NB).fill(-Infinity);
  const binOf = x => Math.min(NB - 1, Math.max(0, Math.floor((x - L)/cwCol)));
  const markSeg = (topA, botA, x0, y0, x1, y1, padY) => {
    const b0 = binOf(x0), b1 = binOf(x1), lo = Math.min(b0, b1), hi = Math.max(b0, b1);
    for (let b = lo; b <= hi; b++) {
      const t0 = hi === lo ? 0 : (b - lo)/(hi - lo), t1 = hi === lo ? 1 : (b + 1 - lo)/(hi - lo);
      const ya = b0 <= b1 ? y0 + (y1 - y0)*t0 : y1 + (y0 - y1)*t0, yb = b0 <= b1 ? y0 + (y1 - y0)*t1 : y1 + (y0 - y1)*t1;
      const mn = Math.min(ya, yb, b === b0 ? y0 : Infinity, b === b1 ? y1 : Infinity), mx = Math.max(ya, yb, b === b0 ? y0 : -Infinity, b === b1 ? y1 : -Infinity);
      topA[b] = Math.min(topA[b], mn - padY); botA[b] = Math.max(botA[b], mx + padY);
    }
  };
  const src = g.uv ? [{xs: g.uv.xs, yp: g.uv.ys}] : (g.P || []), vals = [];
  src.forEach(p => {
    const i0 = Math.max(0, lowerBound(p.xs, g.xlo) - 1); let px0 = NaN, py0 = NaN;
    for (let i = i0; i < p.xs.length; i++) {
      const xv = p.xs[i], yv = p.yp[i]; if (!isFinite(xv) || !isFinite(yv)) continue;
      if (xv >= g.xlo && xv <= g.xhi) vals.push(yv);
      const X = Math.max(L, Math.min(R, g.px(xv))), Y = Math.max(T, Math.min(plotB, g.py(yv))), b = binOf(X);
      if (xv >= g.xlo && xv <= g.xhi && yv > colData[b]) colData[b] = yv;
      if (isFinite(px0)) markSeg(colTop, colBot, px0, py0, X, Y, 3.5);
      else { colTop[b] = Math.min(colTop[b], Y - 3.5); colBot[b] = Math.max(colBot[b], Y + 3.5); }
      px0 = X; py0 = Y; if (xv > g.xhi) break;
    }
  });
  vals.sort((a, b) => a - b);
  const baseVal = vals.length ? vals[Math.floor(vals.length*0.1)] : g.y0, pyBase = Math.max(T, Math.min(plotB, g.py(baseVal)));
  if (g.secCurve && g.secCurve.xs.length > 1) {
    const sc = g.secCurve; let sx0 = NaN, sy0 = NaN;
    for (let i = 0; i < sc.xs.length; i++) {
      const X = Math.max(L, Math.min(R, g.px(sc.xs[i]))), Y = Math.max(T, Math.min(plotB, sc.py2(sc.ys[i])));
      if (isFinite(sx0)) markSeg(secTop, secBot, sx0, sy0, X, Y, 2.5);
      else { const b = binOf(X); secTop[b] = Math.min(secTop[b], Y - 2.5); secBot[b] = Math.max(secBot[b], Y + 2.5); }
      sx0 = X; sy0 = Y;
    }
  }
  const xa = win ? g.px(win.a) : L, xb = win ? g.px(win.b) : L;
  const sBox = win ? {x0: Math.min(xa, xb), x1: Math.max(xa, xb), y0: Math.min(rTop, cB), y1: Math.max(rTop, cB)} : null;
  return {avoid, NB, cwCol, colTop, colBot, colData, secTop, secBot, pyBase, plotB, cB, band, sBox};
}
function insetDefault(S, m, iw, ih, beside, win, rTop){
  const g = m.geo, pad = 3;
  if (beside) return {x: S.W - iw, y: 0, hard: 0, score: 0};
  const obs = mainObstacles(m, win, rTop == null ? g.T : rTop), {avoid, NB, cwCol, colTop, colBot, secTop, secBot, pyBase, plotB, cB, band, sBox} = obs;
  const prefer = zoomPos(), trX = g.R - iw - pad, tlX = g.L + pad, botY = Math.max(g.T + pad, Math.min(plotB - pad, pyBase - 3.5) - ih), brY = Math.max(g.T + pad, plotB - ih - pad);
  const c = [{x: trX, y: g.T + pad, k: 'tr'}, {x: tlX, y: g.T + pad, k: 'tl'}, {x: trX, y: botY, k: 'br'}, {x: tlX, y: botY, k: 'bl'}];
  if (Math.abs(brY - botY) > 2) { c.push({x: trX, y: brY, k: 'br-low'}, {x: tlX, y: brY, k: 'bl-low'}); }
  const spanX = Math.max(0, trX - tlX);
  if (spanX > 6) [0.25, 0.5, 0.75].forEach((f, idx) => c.push({x: tlX + spanX*f, y: g.T + pad, k: 'top-' + idx}));
  const topStrip = g.T + fontSize()*2.4, isTop = b => b.leg || b.y0 < topStrip;
  const addBelowLeg = (x0, key) => {
    const hits = avoid.filter(b => isTop(b) && b.x1 > x0 && b.x0 < x0 + iw && b.y1 > g.T + pad && b.y0 < g.T + pad + ih);
    if (hits.length) { const yb = Math.max(...hits.map(b => b.y1)) + pad; if (yb + ih <= plotB - 1) c.push({x: x0, y: yb, k: key}); }
  };
  addBelowLeg(trX, 'tr-below'); addBelowLeg(tlX, 'tl-below');
  if (spanX > 6) [0.25, 0.5, 0.75].forEach((f, idx) => addBelowLeg(tlX + spanX*f, 'top-' + idx + '-below'));
  /* tuck cleanly under a high horizontal %B plateau (e.g. 100% step elution) when the space beneath it is open */
  [trX, tlX].forEach((x0, idx) => {
    const b0 = Math.max(0, Math.floor((x0 - g.L)/cwCol)), b1 = Math.min(NB - 1, Math.floor((x0 + iw - g.L)/cwCol));
    let sBot = -Infinity; for (let b = b0; b <= b1; b++) if (secBot[b] > sBot && secTop[b] <= g.T + 18) sBot = secBot[b];
    if (isFinite(sBot) && sBot > g.T + pad && sBot + 2 + ih <= plotB - 2) c.push({x: x0, y: sBot + 2, k: (idx ? 'tl' : 'tr') + '-sec'});
  });
  const prefX = prefer === 'tl' ? tlX : trX, prefY = prefer === 'br' ? botY : g.T + pad, diag = Math.hypot(Math.max(1, g.R - g.L), Math.max(1, plotB - g.T));
  c.forEach(q => {
    q.x = Math.max(0, Math.min(S.W - iw, q.x)); q.y = Math.max(0, Math.min(S.H - ih, q.y));
    let hard = 0, soft = 0;
    if ((band > 0 || cB < g.B) && q.y + ih > plotB - 0.5) hard += (q.y + ih - (plotB - 0.5))*iw*60;
    avoid.forEach(b => {
      const w = Math.max(0, Math.min(q.x + iw, b.x1) - Math.max(q.x, b.x0)), h = Math.max(0, Math.min(q.y + ih, b.y1) - Math.max(q.y, b.y0));
      if (w > 0 && h > 0) hard += w*h*(b.pool ? 18 : 35) + (b.leg ? iw*ih : 0);
    });
    if (sBox) {
      const sw = Math.max(0, Math.min(q.x + iw, sBox.x1) - Math.max(q.x, sBox.x0) - 2), sh = Math.max(0, Math.min(q.y + ih, sBox.y1) - Math.max(q.y, sBox.y0) - 2);
      if (sw > 0 && sh > 0) hard += sw*sh*40;
    }
    const b0 = Math.max(0, Math.floor((q.x - g.L)/cwCol)), b1 = Math.min(NB - 1, Math.floor((q.x + iw - g.L)/cwCol));
    for (let b = b0; b <= b1; b++) {
      const bx0 = g.L + b*cwCol, bx1 = bx0 + cwCol, bw = Math.max(0, Math.min(q.x + iw, bx1) - Math.max(q.x, bx0));
      if (bw <= 0) continue;
      if (colTop[b] <= colBot[b]) {
        const bh = Math.max(0, Math.min(q.y + ih, colBot[b]) - Math.max(q.y, colTop[b]));
        if (bh > 0) { if (colTop[b] < pyBase - 6) hard += bw*bh*45; else soft += bw*bh*4; }
      }
      if (secTop[b] <= secBot[b]) {
        const sh2 = Math.max(0, Math.min(q.y + ih, secBot[b]) - Math.max(q.y, secTop[b]));
        if (sh2 > 0) soft += bw*sh2*12;
      }
    }
    const dist = Math.hypot(q.x - prefX, q.y - prefY)/diag;
    const prefBonus = q.k === prefer ? -iw*ih*0.12 : (q.k === 'tr-below' || q.k === 'tr-sec') && prefer === 'tr' ? -iw*ih*0.1 : (q.k === 'tl-below' || q.k === 'tl-sec') && prefer === 'tl' ? -iw*ih*0.1 : dist*iw*ih*0.08;
    q.hard = hard; q.score = hard + soft + prefBonus;
  });
  c.sort((a, b) => a.score - b.score || a.k.localeCompare(b.k));
  return Object.assign({}, c[0], {obs});
}
/* the region zoomed into: the x-window; with none set, the middle third of the run */
function zoomWindow(lo, hi, a, b){
  const hasA = numOr(a, null) !== null, hasB = numOr(b, null) !== null;
  const za = Math.max(lo, hasA ? +a : hasB ? lo : lo + (hi - lo)/3), zb = Math.min(hi, hasB ? +b : hasA ? hi : lo + (hi - lo)*2/3);
  return zb > za ? {a: za, b: zb} : null;
}
/* smart default magnified window for ÄKTA runs and overlays when zoomWinA/B are blank */
function zoomDefaultWin(run, lo, hi, zA, zB, wa, wb){
  if (numOr(zA, null) !== null || numOr(zB, null) !== null) return zoomWindow(lo, hi, zA, zB);
  if (numOr(wa, null) !== null || numOr(wb, null) !== null) {
    const w = zoomWindow(lo, hi, wa, wb);
    if (w && w.b - w.a < (hi - lo)*0.96) return w;
  }
  if (run && !run.prep) {
    const pB = poolBlocks(run);
    if (pB.length) {
      const pa = Math.min(...pB.map(k => k.a)), pb = Math.max(...pB.map(k => k.b)), sp = Math.max(1e-6, pb - pa);
      const uvC = uvOf(run), segs = fracSegments(run, uvC.xs[uvC.xs.length - 1]).filter(s => !s.waste), ws = segs.map(s => s.b - s.a).sort((a, b) => a - b), fw = ws.length ? ws[ws.length >> 1] : 0;
      const pad = Math.max(fw*2, sp*0.65, (hi - lo)*0.04), za = Math.max(lo, pa - pad), zb = Math.min(hi, pb + pad);
      if (zb > za && zb - za < (hi - lo)*0.92) return {a: za, b: zb};
    }
    const iR = (run.integ || []).filter(g => isFinite(g.a) && isFinite(g.b) && g.b !== g.a);
    if (iR.length) {
      const pf = procFull(run), areaOf = g => { const a0 = Math.min(g.a, g.b), b0 = Math.max(g.a, g.b); let m = 0; for (let i = Math.max(0, lowerBound(pf.xs, a0)); i < pf.xs.length && pf.xs[i] <= b0; i++) m = Math.max(m, pf.ys[i]); return m*(b0 - a0); };
      const topA = Math.max(...iR.map(areaOf)), keep = iR.filter(g => areaOf(g) >= 0.15*topA), ia = Math.min(...keep.map(g => Math.min(g.a, g.b))), ib = Math.max(...keep.map(g => Math.max(g.a, g.b))), pad = Math.max((ib - ia)*0.4, (hi - lo)*0.05);
      const za = Math.max(lo, ia - pad), zb = Math.min(hi, ib + pad);
      if (zb > za && zb - za < (hi - lo)*0.92) return {a: za, b: zb};
    }
    const pf = procFull(run), segs = fracSegments(run, pf.xs[pf.xs.length - 1]).filter(s => !s.waste);
    const sLo = segs.length ? Math.max(lo, segs[0].a) : lo, sHi = segs.length ? Math.min(hi, segs[segs.length - 1].b) : hi;
    const i0 = Math.max(0, lowerBound(pf.xs, sLo)), i1 = Math.min(pf.xs.length - 1, lowerBound(pf.xs, sHi));
    if (i1 > i0 + 2) {
      let pk = i0, mn = Infinity;
      for (let i = i0; i <= i1; i++) { if (pf.ys[i] > pf.ys[pk]) pk = i; if (pf.ys[i] < mn) mn = pf.ys[i]; }
      const prom = pf.ys[pk] - mn;
      if (prom > 1e-6) {
        const cut = mn + prom*0.06; let l = pk, r = pk;
        while (l > i0 && pf.ys[l] > cut) l--; while (r < i1 && pf.ys[r] > cut) r++;
        const sp = Math.max(pf.xs[r] - pf.xs[l], (hi - lo)*0.05), pad = Math.max(sp*0.55, (hi - lo)*0.04), za = Math.max(lo, pf.xs[l] - pad), zb = Math.min(hi, pf.xs[r] + pad);
        if (zb > za && zb - za < (hi - lo)*0.9) return {a: za, b: zb};
      }
    }
  } else {
    const mid = zoomWindow(lo, hi, '', '');
    const pks = traces.filter(t => t.visible && t.peaks && t.peaks.length).flatMap(t => t.peaks.map(p => p.x + (+t.xshift || 0))).filter(x => x >= lo && x <= hi);
    if (mid && pks.length && !pks.some(x => x >= mid.a && x <= mid.b)) {
      const mn = Math.min(...pks), mx = Math.max(...pks), pad = Math.max((mx - mn)*0.35, (hi - lo)*0.1), za = Math.max(lo, mn - pad), zb = Math.min(hi, mx + pad);
      if (zb > za && zb - za < (hi - lo)*0.9) return {a: za, b: zb};
    }
  }
  return zoomWindow(lo, hi, zA, zB);
}
/* the inset shares its parent's ordinate, so its Y title is the unit alone, and none when even that is longer than the inset's side */
function zoomYTitle(t, fsz, side){ t = String(t || '').trim(); const u = t.match(/\(([^()]+)\)\s*$/), s = u ? u[1].trim() : t; return s && textW(s, fsz) <= side ? s : ''; }
function insetHeadroom(m, iw, ih, win){
  const g = m.geo, {L, R, T, B} = g, cB = g.plotB || B, plotB = cB - (g.band || 0), pad = 3, obs = mainObstacles(m, win, T);
  const tlX = L + pad, trX = R - iw - pad, span = Math.max(0, trX - tlX);
  if (span < 0 || cB - T < ih + 20) return null;
  const search = skipSBox => {
    let best = Infinity;
    for (let s = 0; s <= 8; s++) {
      const qx = tlX + span*s/8;
      const legHits = obs.avoid.filter(b => (b.leg || b.y0 < T + fontSize()*2.4) && b.x1 > qx && b.x0 < qx + iw);
      const qy = legHits.length ? Math.max(...legHits.map(b => b.y1)) + pad : T + pad;
      if (skipSBox && obs.sBox && Math.min(qx + iw, obs.sBox.x1) - Math.max(qx, obs.sBox.x0) > 2) continue;
      const b0 = Math.max(0, Math.floor((qx - 2 - L)/obs.cwCol)), b1 = Math.min(obs.NB - 1, Math.floor((qx + iw + 2 - L)/obs.cwCol));
      let yMax = -Infinity;
      for (let b = b0; b <= b1; b++) if (obs.colData[b] > yMax) yMax = obs.colData[b];
      const availCurve = cB - (qy + ih + 5);
      if (availCurve <= Math.max(16, (plotB - T)*0.24)) continue;
      let y1Slot = isFinite(yMax) && yMax > g.y0 ? g.y0 + (yMax - g.y0)*(cB - T)/availCurve : -Infinity;
      obs.avoid.forEach(b => {
        if (b.leg || b.pool || b.y0 < T + fontSize()*2.4 || b.x1 <= qx - 2 || b.x0 >= qx + iw + 2) return;
        const hLbl = Math.max(6, b.y1 - b.y0 + 3), availLbl = cB - hLbl - (qy + ih + 3);
        if (availLbl <= Math.max(14, (plotB - T)*0.22)) { y1Slot = Infinity; return; }
        const yAnc = g.y0 + (cB - Math.min(cB, b.y1 + 2))/Math.max(1, cB - T)*(g.y1 - g.y0);
        if (yAnc > g.y0) y1Slot = Math.max(y1Slot, g.y0 + (yAnc - g.y0)*(cB - T)/availLbl);
      });
      if (isFinite(y1Slot) && y1Slot > g.y1 && y1Slot < best) best = y1Slot;
    }
    return best;
  };
  let bestY1 = search(true);
  if (!isFinite(bestY1)) bestY1 = search(false);
  return isFinite(bestY1) && bestY1 <= g.y0 + (g.y1 - g.y0)*2.65 ? bestY1 : null;
}
function zoomCompose(S, m, win, buildIn, zObj, cfg){
  cfg = cfg || {};
  const o = opt, pos = cfg.pos || zoomPos(), beside = pos === 'beside', above = pos === 'above', idp = cfg.idp || '', zf = cfg.nest ? Math.min(zoomSize(), 0.35) : zoomSize(), share = cfg.share || zoomSize();
  zObj = zObj || opt;
  const lay = insetLayout(zObj, false), val = v => v !== null && v !== undefined && isFinite(+v) ? +v : null, old = k => !beside && !above && lay && val(lay[k]) !== null ? val(lay[k]) : (!beside && !above && zObj ? val(zObj['zoomInset' + k.toUpperCase()]) : null);
  const pad = 3, oyMain = above ? (cfg.aboveH || Math.round(S.H*0.38)) + (cfg.aboveGap || 10) : 0;
  let g = m.geo, {L, R, T, B} = g, cB = g.plotB || B, plotB = cB - (g.band || 0), ar = Math.max(.2, (R - L)/Math.max(1, cB - T));
  let iw = old('w') > 0 ? old('w') : beside ? S.W*share : above ? S.W : (R - L)*zf;
  let ih = old('h') > 0 ? old('h') : beside ? S.H : above ? (cfg.aboveH || Math.round(S.H*0.38)) : iw/ar;
  const minAutoW = cfg.nest ? 46 : 54, minAutoH = cfg.nest ? 34 : 38;
  if (!beside && !above && !(old('w') > 0) && iw < minAutoW && R - L > minAutoW + 8) { iw = Math.min(R - L - pad*2, minAutoW + 2); ih = Math.max(minAutoH, iw/ar); }
  iw = Math.max(30, Math.min(S.W, iw)); ih = Math.max(20, Math.min(S.H, ih));
  if (!beside && !above && !(old('h') > 0) && ih > plotB - T - pad*2 && plotB - T - pad*2 >= 34) { ih = plotB - T - pad*2; iw = Math.min(R - L - pad*2, Math.max(cfg.nest ? 44 : 52, ih*ar)); }
  else if (!beside && !above && ih > cB - T - pad*2) { ih = Math.max(20, cB - T - pad*2); iw = Math.max(30, ih*ar); }
  const calcRTop = geo => {
    const s = geo.uv ? [{xs: geo.uv.xs, yp: geo.uv.ys}] : geo.P; let mx = -Infinity;
    s.forEach(p => { for (let i = Math.max(0, lowerBound(p.xs, win.a)); i < p.xs.length && p.xs[i] <= win.b; i++) if (p.yp[i] > mx) mx = p.yp[i]; });
    return isFinite(mx) ? Math.max(geo.T, Math.min((geo.plotB || geo.B) - 4, geo.py(mx) - 3)) : geo.T;
  };
  let rTop = calcRTop(g);
  let def = above ? {x: 0, y: 0, hard: 0} : insetDefault(S, m, iw, ih, beside, win, rTop);
  const auto = !beside && !above && old('x') === null && old('y') === null;
  /* fit (w, h) in open space, raising the main plot's headroom when the corners are taken; null when it cannot be done */
  const fit = (w, h) => {
    const d = insetDefault(S, m, w, h, false, win, rTop);
    if (d.hard <= 0) return {m, d, rTop};
    if (!cfg.rebuildMain) return null;
    const y1New = insetHeadroom(m, w, h, win); if (y1New === null) return null;
    const m2 = cfg.rebuildMain(y1New); if (!m2 || !m2.svg || !m2.geo) return null;
    const rT2 = calcRTop(m2.geo), d2 = insetDefault(S, m2, w, h, false, win, rT2);
    return {m: m2, d: d2, rTop: rT2, raised: true};
  };
  const take = q => { m = q.m; g = m.geo; ({L, R, T, B} = g); cB = g.plotB || B; plotB = cB - (g.band || 0); rTop = q.rTop; def = q.d; };
  let fitted = false;
  /* a workflow panel is small, so a fixed fraction leaves the magnified view too small to read: take the largest size that can sit in open space */
  if (auto && cfg.nest && !(old('w') > 0) && !(old('h') > 0)) {
    const room = plotB - T - pad*2, ar2 = Math.max(0.9, Math.min(1.6, ar));
    for (const f of [0.58, 0.52, 0.46]) {
      let w2 = (R - L)*f, h2 = w2/ar2;
      if (h2 > room*0.6) { h2 = room*0.6; w2 = Math.min(w2, h2*1.6); }
      if (w2 <= iw + 2 || h2 < minAutoH) continue;
      const q = fit(w2, h2);
      if (q && q.d.hard <= 0) { iw = w2; ih = h2; take(q); fitted = true; break; }
    }
  }
  if (!fitted && auto && def.hard > 0) { const q = fit(iw, ih); if (q && q.raised) take(q); }
  const effH = (!beside && !above && g.H > S.H) ? g.H : S.H;
  let ix = old('x') !== null ? old('x') : def.x;
  let iy = old('y') !== null ? old('y') : def.y;
  ix = Math.max(0, Math.min(S.W - iw, ix)); iy = Math.max(0, Math.min(effH - ih, iy));
  if (ix + iw > S.W) iw = Math.max(30, S.W - ix);
  if (iy + ih > effH) ih = Math.max(20, effH - iy);
  const ins = buildIn(iw, ih, g); if (!ins || !ins.svg) return null;
  const xa = g.px(win.a), xb = g.px(win.b);
  const tg = beside ? {x0: ix + ins.geo.L, x1: ix + ins.geo.R, y0: ins.geo.T, y1: ins.geo.B} : above ? {x0: ix + ins.geo.L, x1: ix + ins.geo.R, y0: ins.geo.T, y1: ih + 1.5} : {x0: ix, x1: ix + iw, y0: iy, y1: iy + ih};
  const ln = (x1, y1, x2, y2) => `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}"/>`;
  /* #1930: the marked window's top edge never cuts through a peak label inside it: it rises above the label (placement above used rTop, so nothing moves) */
  const lblAll = ((def && def.obs) || mainObstacles(m, win, rTop)).avoid || [], lbl = lblAll.filter(b => !b.leg);
  let rDraw = rTop;
  for (let k = 0; k < 6; k++) { const q = lbl.find(b => b.x1 > Math.min(xa, xb) && b.x0 < Math.max(xa, xb) && b.y0 < rDraw - 0.5 && b.y1 > rDraw + 0.5); if (!q || q.y0 - 1.5 < g.T) break; rDraw = q.y0 - 1.5; }
  const sBox = {x0: Math.min(xa, xb), x1: Math.max(xa, xb), y0: oyMain + Math.min(rDraw, cB), y1: oyMain + Math.max(rDraw, cB)};
  const iBox = {x0: Math.min(tg.x0, tg.x1), x1: Math.max(tg.x0, tg.x1), y0: Math.min(tg.y0, tg.y1), y1: Math.max(tg.y0, tg.y1)};
  let con = '';
  const abut = cfg.noCon ? true : sBox.x0 <= iBox.x1 + 1 && sBox.x1 >= iBox.x0 - 1 && sBox.y0 <= iBox.y1 + 1 && sBox.y1 >= iBox.y0 - 1;
  if (!abut) {
    /* #1930 (Patrick's choice, 2026-11-30): a funnel, as in most journal figures. Two straight lines from the window's corners on the side facing the
       inset to the inset's corners on the side facing the window. Facing corners keep both lines outside both boxes. If either line would lie along an axis
       or cross a label or the legend, both are left out; the matching outline and tint still pair the two. */
    const gR = iBox.x0 - sBox.x1, gL = sBox.x0 - iBox.x1, gA = sBox.y0 - iBox.y1, gB = iBox.y0 - sBox.y1, side = [['r', gR], ['l', gL], ['a', gA], ['b', gB]].sort((p, q) => q[1] - p[1])[0][0];
    const S0 = {tl: [sBox.x0, sBox.y0], tr: [sBox.x1, sBox.y0], bl: [sBox.x0, sBox.y1], br: [sBox.x1, sBox.y1]}, I0 = {tl: [iBox.x0, iBox.y0], tr: [iBox.x1, iBox.y0], bl: [iBox.x0, iBox.y1], br: [iBox.x1, iBox.y1]};
    const pairs = {r: [['tr', 'tl'], ['br', 'bl']], l: [['tl', 'tr'], ['bl', 'br']], a: [['tl', 'bl'], ['tr', 'br']], b: [['bl', 'tl'], ['br', 'tr']]}[side];
    const yAx = oyMain + cB, xAx = L, onAxis = (a, b) => (Math.abs(a[1] - yAx) < 1 && Math.abs(b[1] - yAx) < 1) || (Math.abs(a[0] - xAx) < 1 && Math.abs(b[0] - xAx) < 1);
    const crossesLabel = (a, b) => lblAll.some(q => { for (let t = 0.04; t < 0.97; t += 0.04) { const x = a[0] + (b[0] - a[0])*t, y = a[1] - oyMain + (b[1] - a[1])*t; if (x > q.x0 && x < q.x1 && y > q.y0 && y < q.y1) return true; } return false; });
    /* both lines or neither: one lone diagonal reads as a stray line, not a funnel */
    const fun = pairs.map(([sk, ik]) => [S0[sk], I0[ik]]), okL = ([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]) >= 2 && !onAxis(a, b) && !crossesLabel(a, b);
    if (fun.every(okL)) fun.forEach(([a, b]) => { con += ln(a[0], a[1], b[0], b[1]); });
  }
  const inner = (beside || above) ? m.svg : m.svg.slice(m.svg.indexOf('>') + 1, m.svg.lastIndexOf('</svg>'));
  const regId = !idp || idp === 'p0-' ? 'zoom-region' : idp + 'zoom-region';
  const conId = !idp || idp === 'p0-' ? 'zoomInsetContainer' : idp + 'zoomInsetContainer';
  const insId = !idp || idp === 'p0-' ? 'zoom-inset' : idp + 'zoom-inset';
  const out = [effH > S.H ? style({wPt: S.W, hPt: effH, nest: !!cfg.nest}).head : S.head];
  if ((beside || above) && o.bg && !cfg.nest) out.push(`<rect width="${r2(S.W)}" height="${r2(effH)}" fill="#ffffff"/>`);
  out.push(`<g data-plot="main"${oyMain ? ` transform="translate(0 ${r2(oyMain)})"` : ''}>${inner}</g>`);
  /* #1930: the window and the inset share one outline and one pale tint (the Okabe-Ito blue at 7%, which over white is #EDF5FA), so they read as a pair */
  const zC = '#555555', zW = r2(Math.max(0.5, S.aw*0.75));
  out.push(`<g id="${regId}" class="zoom-inset-region" stroke="${zC}" stroke-width="${zW}" fill="none"><rect x="${r2(xa)}" y="${r2(oyMain + rDraw)}" width="${r2(xb - xa)}" height="${r2(cB - rDraw)}" fill="#0072B2" fill-opacity="0.07"/>${con}</g>`);
  let handles = '';
  if (FIG_SCREEN && !beside && !above) {
    const hw = 5.5, mw = 6, mh2 = 4, hit = 13;
    handles = `<g class="zoom-inset-handles">`
      + `<rect class="zoom-inset-handle" data-handle="move" x="${r2(iw/2 - mw)}" y="0" width="${mw*2}" height="${mh2}" rx="1" fill="#ffffff" stroke="#0072B2" stroke-width="1" style="cursor:move;pointer-events:all;"/>`
      + `<rect class="zoom-inset-handle" data-handle="se" x="${r2(iw - hw)}" y="${r2(ih - hw)}" width="${hw}" height="${hw}" fill="#ffffff" stroke="#0072B2" stroke-width="1" style="cursor:se-resize;pointer-events:all;"/>`
      + `<rect data-handle="se" x="${r2(iw - hit)}" y="${r2(ih - hit)}" width="${hit}" height="${hit}" fill="transparent" style="cursor:se-resize;pointer-events:all;"/>`
      + `<rect class="zoom-inset-handle" data-handle="sw" x="0" y="${r2(ih - hw)}" width="${hw}" height="${hw}" fill="#ffffff" stroke="#0072B2" stroke-width="1" style="cursor:sw-resize;pointer-events:all;"/>`
      + `<rect data-handle="sw" x="0" y="${r2(ih - hit)}" width="${hit}" height="${hit}" fill="transparent" style="cursor:sw-resize;pointer-events:all;"/>`
      + `<rect class="zoom-inset-handle" data-handle="ne" x="${r2(iw - hw)}" y="0" width="${hw}" height="${hw}" fill="#ffffff" stroke="#0072B2" stroke-width="1" style="cursor:ne-resize;pointer-events:all;"/>`
      + `<rect data-handle="ne" x="${r2(iw - hit)}" y="0" width="${hit}" height="${hit}" fill="transparent" style="cursor:ne-resize;pointer-events:all;"/>`
      + `<rect class="zoom-inset-handle" data-handle="nw" x="0" y="0" width="${hw}" height="${hw}" fill="#ffffff" stroke="#0072B2" stroke-width="1" style="cursor:nw-resize;pointer-events:all;"/>`
      + `<rect data-handle="nw" x="0" y="0" width="${hit}" height="${hit}" fill="transparent" style="cursor:nw-resize;pointer-events:all;"/>`
      + `</g>`;
  }
  out.push(`<g id="${conId}" class="zoom-inset" data-plot="inset" transform="translate(${r2(ix)} ${r2(iy)})"><g id="${insId}" class="zoom-inset-inner">${(beside || above) ? `<rect class="zoom-inset-tint" x="${r2(ins.geo.L)}" y="${r2(ins.geo.T)}" width="${r2(ins.geo.R - ins.geo.L)}" height="${r2(ins.geo.B - ins.geo.T)}" fill="#EDF5FA" stroke="${zC}" stroke-width="${zW}"/>` : `<rect class="zoom-inset-bg" width="${r2(iw)}" height="${r2(ih)}" fill="#EDF5FA" stroke="${zC}" stroke-width="${zW}"/>`}${ins.svg}</g>${handles}</g></svg>`);
  return {svg: out.join(''), geo: Object.assign({}, g, {W: S.W, H: effH, oyMain, zoomInset: (beside || above) ? null : {x: ix, y: iy, w: iw, h: ih, figW: S.W, figH: effH, zObj}})};
}

