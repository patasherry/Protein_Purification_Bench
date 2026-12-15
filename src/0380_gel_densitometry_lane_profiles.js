/* ---------- gel densitometry: lane profiles, bands, ladder calibration ---------- */
/* detector settings (tuned on synthetic gels with known bands; see the blind test) */
const DET = {laneLo: 0.2, laneHi: 0.8, smooth: 0.003, bgWin: 0.1, sep: 0.014, minAbs: 1.09, edgeTop: 0.03, edgeBot: 0.02, noiseK: 0, promRel: 0.05, gelRel: 0.07, madK: 0, mode: 'sep', shoulderK: 6, fit: false, satRatio: 0.3, shRatio: 1.15, shDist: 2.2, track: true, ladRef: 0.3, ladExtra: 4, ladSkip: 2, ladMiss: 0.02, ladFit: 1, ladAcross: 0.8};
/* band energy image: each column minus its vertical morphological opening, so bands (short, dark) stay and smears, the gel
   background and gel edges go. Cached per processed image. */
function bandEnergy(g){
  const P = g.pix; if (g._th && g._th.pix === P) return g._th.d;
  const w = P.w, h = P.h, r = Math.max(3, Math.round(h*0.03)), out = new Float32Array(w*h), col = new Float32Array(h), mn = new Float32Array(h), op = new Float32Array(h);
  const slide = (src, dst, isMin) => { const dq = new Int32Array(h); let h0 = 0, t0 = 0;
    for (let k = 0; k < h + r; k++){ if (k < h) { while (t0 > h0 && (isMin ? src[dq[t0-1]] >= src[k] : src[dq[t0-1]] <= src[k])) t0--; dq[t0++] = k; } const o = k - r; if (o >= 0) { while (dq[h0] < o - r) h0++; dst[o] = src[dq[h0]]; } } };
  for (let x = 0; x < w; x++){ for (let y = 0; y < h; y++) col[y] = P.d[y*w + x]; slide(col, mn, true); slide(mn, op, false); for (let y = 0; y < h; y++) out[y*w + x] = Math.max(0, col[y] - op[y]); }
  g._th = {pix: P, d: out}; return out;
}
/* lane grid tracking: in each fifth of the gel the whole lane grid is slid and stretched a little to sit on the lanes (band signal
   at lane centres, little at the gaps between them). All lanes move together, so a heavy lane cannot pull its neighbour's strip
   onto itself, and straight lines through the fifths follow a crop that is a little off, lanes that lean, or lanes that fan out. */
function gridTrack(g){
  gelMarks(g); const P = g.pix, n = gelLabels(g).length, key = n + '|' + DET.track + '|' + DET.trackR;
  if (g._grid && g._grid.pix === P && g._grid.key === key) return g._grid;
  const res = {pix: P, key, d: y => 0, k: y => 1}; g._grid = res;
  if (!DET.track || n < 2) return res;
  const TH = bandEnergy(g), lw = P.w/n, R = (DET.trackR || 0.5)*lw, segs = 5, pts = [];
  for (let sI = 0; sI < segs; sI++){
    const ya = Math.round(P.h*(0.03 + 0.94*sI/segs)), yb = Math.round(P.h*(0.03 + 0.94*(sI + 1)/segs)), E = new Float64Array(P.w);
    for (let y = ya; y < yb; y++){ const o = y*P.w; for (let x = 0; x < P.w; x++) E[x] += TH[o + x]; }
    const hs = Math.max(1, Math.round(0.06*lw)), Es = new Float64Array(P.w); for (let x = 0; x < P.w; x++){ let a = 0, c = 0; for (let t = Math.max(0, x - hs); t <= Math.min(P.w - 1, x + hs); t++){ a += E[t]; c++; } Es[x] = a/c; }
    const srt = Array.from(Es).sort((a, b) => a - b), md = srt[srt.length >> 1] + 1e-6*(srt[srt.length - 1] + 1), L = Array.from(Es, v => Math.log(1 + v/md));
    const at = x => { const k = Math.round(x); return k < 0 || k >= P.w ? null : L[k]; };
    let best = -Infinity, bd = 0, bk = 1, sum = 0, cnt = 0;
    for (let k = 0.94; k <= 1.061; k += 0.01) for (let d = -R; d <= R; d += 1) { let sc = 0;
      for (let i = 0; i < n; i++){ const c = P.w/2 + ((i + 0.5)*lw - P.w/2)*k + d, v = at(c); if (v == null) continue; const l = at(c - 0.5*lw*k), r = at(c + 0.5*lw*k);
        sc += v - (l == null ? r : r == null ? l : 0.5*(l + r)); }
      sc -= 0.15*n*(Math.abs(d)/R)**2*0.1; sum += sc; cnt++; if (sc > best) { best = sc; bd = d; bk = k; } }
    const wgt = best - sum/cnt; if (wgt > 0) pts.push({y: (ya + yb)/2, d: bd, k: bk, w: wgt});
  }
  if (!pts.length) return res;
  const line = (f, lim) => { let W = 0, sy = 0, sv = 0, syy = 0, syv = 0; pts.forEach(q => { const v = f(q); W += q.w; sy += q.w*q.y; sv += q.w*v; syy += q.w*q.y*q.y; syv += q.w*q.y*v; });
    const my = sy/W, mv = sv/W, vy = syy/W - my*my; let b = pts.length >= 2 && vy > 1e-9 ? (syv/W - my*mv)/vy : 0; b = Math.max(-lim, Math.min(lim, b)); return y => mv + b*(y - my); };
  const dl = line(q => q.d, 0.6*lw/P.h), kl = line(q => q.k, 0.06/P.h);
  res.d = y => Math.max(-R, Math.min(R, dl(y))); res.k = y => Math.max(0.94, Math.min(1.06, kl(y))); res.pts = pts;
  return res;
}
/* each lane then follows its own band signal within a third of a lane of where the grid puts it (the ladder next to the gel
   edge often leans more than the rest) */
function laneTrack(g, i){
  const P = g.pix, n = gelLabels(g).length, gr = gridTrack(g);
  if (!g._track || g._track.grid !== gr) g._track = {grid: gr, lanes: []};
  if (g._track.lanes[i]) return g._track.lanes[i];
  const lw = P.w/n, c0 = (i + 0.5)*lw, off = new Float64Array(P.h), base = y => P.w/2 + (c0 - P.w/2)*gr.k(y) + gr.d(y);
  if (!DET.track) return (g._track.lanes[i] = off);
  const TH = bandEnergy(g), rr = (DET.trackLocal || 0.3)*lw, segs = 5, pts = [];
  for (let sI = 0; sI < segs; sI++){
    const ya = Math.round(P.h*(0.03 + 0.94*sI/segs)), yb = Math.round(P.h*(0.03 + 0.94*(sI + 1)/segs)), yc = (ya + yb)/2, cb = base(yc);
    const xa = Math.max(0, Math.floor(cb - rr - 0.3*lw)), xb = Math.min(P.w - 1, Math.ceil(cb + rr + 0.3*lw)); if (xb <= xa) continue;
    const E = new Float64Array(xb - xa + 1); for (let y = ya; y < yb; y++){ const o = y*P.w; for (let x = xa; x <= xb; x++) E[x - xa] += TH[o + x]; }
    const hs = Math.max(1, Math.round(0.08*lw)), Es = new Float64Array(E.length); for (let k = 0; k < E.length; k++){ let a = 0, c = 0; for (let t = Math.max(0, k - hs); t <= Math.min(E.length - 1, k + hs); t++){ a += E[t]; c++; } Es[k] = a/c; }
    let m = 0, w = 0; for (let x = Math.max(xa, Math.round(cb - rr)); x <= Math.min(xb, Math.round(cb + rr)); x++){ const v = Es[x - xa]; m += v*v*x; w += v*v; }
    if (w > 0) { const cx = m/w; let tot = 0; for (let k = 0; k < Es.length; k++) tot += Es[k]; pts.push({y: yc, d: Math.max(-rr, Math.min(rr, cx - cb)), w: tot}); }
  }
  let fit = y => 0;
  if (pts.length) { let W = 0, sy = 0, sv = 0, syy = 0, syv = 0; pts.forEach(q => { W += q.w; sy += q.w*q.y; sv += q.w*q.d; syy += q.w*q.y*q.y; syv += q.w*q.y*q.d; });
    if (W > 0) { const my = sy/W, mv = sv/W, vy = syy/W - my*my, lim = 0.5*lw/P.h; let b = pts.length >= 2 && vy > 1e-9 ? (syv/W - my*mv)/vy : 0; b = Math.max(-lim, Math.min(lim, b)); fit = y => Math.max(-rr, Math.min(rr, mv + b*(y - my))); } }
  for (let y = 0; y < P.h; y++) off[y] = base(y) + fit(y) - c0;
  return (g._track.lanes[i] = off);
}
function laneProfile(g, i, parts){
  const P = g.pix, n = gelLabels(g).length, lw = P.w/n, tr = laneTrack(g, i), useOd = effGelSigMode(g) === 'od';
  const pr = new Float64Array(P.h), src = (useOd && P.q) ? P.q : P.d;
  for (let y=0;y<P.h;y++){ const x0 = Math.max(0, Math.floor((i + DET.laneLo)*lw + tr[y])), x1 = Math.min(P.w, Math.ceil((i + DET.laneHi)*lw + tr[y])); let t = 0; const o = y*P.w; for (let x=x0;x<x1;x++) t += src[o + x]; pr[y] = x1 > x0 ? t/(x1 - x0) : 0; }
  const k = Math.max(1, Math.round(P.h*DET.smooth)), sm = new Float64Array(P.h);
  for (let y=0;y<P.h;y++){ let t = 0, c = 0; for (let j=Math.max(0,y-k); j<=Math.min(P.h-1,y+k); j++){ t += pr[j]; c++; } sm[y] = t/c; }
  /* background by morphological opening (rolling minimum, then rolling maximum over the same window: the rolling-ball idea), so broad smears and uneven
     staining are removed and a sloped background is followed without lag. The minimum of noise sits below its mean, so the lane's median residual (the
     noise floor left over) is taken off too before clipping at 0: otherwise noise adds a positive floor to every row and lowers purity (#2037) */
  const W = Math.max(5, Math.round(P.h*DET.bgWin)), mn = new Float64Array(P.h), bg = new Float64Array(P.h);
  for (let y=0;y<P.h;y++){ let m = Infinity; for (let j=Math.max(0,y-W); j<=Math.min(P.h-1,y+W); j++) if (sm[j] < m) m = sm[j]; mn[y] = m; }
  for (let y=0;y<P.h;y++){ let m = -Infinity; for (let j=Math.max(0,y-W); j<=Math.min(P.h-1,y+W); j++) if (mn[j] > m) m = mn[j]; bg[y] = Math.min(sm[y], m); }
  const rs = new Float64Array(P.h); for (let y=0;y<P.h;y++) rs[y] = sm[y] - bg[y];
  const med = Float64Array.from(rs).sort()[P.h >> 1] || 0;
  const sig = new Float64Array(P.h); for (let y=0;y<P.h;y++) sig[y] = Math.max(0, rs[y] - med);
  return parts ? {sm, bg: bg.map((v, y) => Math.min(sm[y], v + med)), sig} : sig;
}
/* robust noise level of a profile: median absolute first difference, scaled to a standard deviation */
function profNoise(sig){ const d = []; for (let y=1;y<sig.length;y++) d.push(Math.abs(sig[y] - sig[y-1])); d.sort((a, b) => a - b); return (d[d.length >> 1] || 0)*1.4826/Math.SQRT2; }
function detectBands(g, i, sensPct, gelMax){
  const sig = laneProfile(g, i), h = sig.length, mx = arrMax(sig); if (!(mx > 0)) return {bands: [], total: 0, sig};
  const noise = profNoise(sig);
  let bgLevel = 0; if (DET.madK > 0) { const srt = Array.from(sig).sort((a, b) => a - b), med = srt[srt.length >> 1]; bgLevel = med + 1.4826*srt.map(v => Math.abs(v - med)).sort((a, b) => a - b)[srt.length >> 1]; }
  /* a band must clear: an absolute floor, a share of this lane's strongest band, a multiple of the point-to-point noise,
     a multiple of the lane's typical background level, and a share of the gel's strongest band */
  const thr = Math.max(DET.minAbs, mx*sensPct/100, noise*DET.noiseK, bgLevel*DET.madK, (gelMax || 0)*DET.gelRel), sep = Math.max(2, Math.round(h*DET.sep)), bands = [];
  const yTop = Math.round(h*DET.edgeTop), yBot = h - 1 - Math.round(h*DET.edgeBot);
  let total = 0; for (let y=yTop;y<=yBot;y++) total += sig[y];
  for (let y=Math.max(1, yTop);y<Math.min(h-1, yBot);y++){
    const v = sig[y]; if (v < thr || v < sig[y-1] || v < sig[y+1]) continue;
    let ok = true; for (let j=Math.max(0,y-sep); j<=Math.min(h-1,y+sep); j++) if (sig[j] > v || (sig[j] === v && j < y)) { ok = false; break; } if (!ok) continue;
    if (DET.mode === 'prom') {
      /* prominence: how far the signal must drop before reaching a higher peak on each side */
      let lm = v, j = y; while (j > 0) { j--; if (sig[j] > v) break; if (sig[j] < lm) lm = sig[j]; }
      let rm = v; j = y; while (j < h - 1) { j++; if (sig[j] > v) break; if (sig[j] < rm) rm = sig[j]; }
      const prom = v - Math.max(lm, rm); if (prom < Math.max(DET.minAbs*0.6, v*DET.promRel, noise*DET.noiseK*0.6)) continue;
    }
    let l = y, r = y; while (l > 0 && sig[l-1] <= sig[l] && sig[l-1] > 0) l--; while (r < h-1 && sig[r+1] <= sig[r] && sig[r+1] > 0) r++;
    let area = 0; for (let j=l;j<=r;j++) area += sig[j];
    let hl = y, hr = y; while (hl > l && sig[hl-1] > v/2) hl--; while (hr < r && sig[hr+1] > v/2) hr++;
    bands.push({row: y, h: v, area, l, r, hl, hr});
  }
  /* shoulders: a weaker band on the flank of a stronger one has no peak of its own, only a dip in curvature */
  if (DET.shoulderK > 0) {
    const d2 = new Float64Array(h); for (let y=2;y<h-2;y++) d2[y] = sig[y-2] - 2*sig[y] + sig[y+2];
    const n2 = profNoise(d2) || 1e-9, w = Math.max(2, Math.round(h*0.004));
    for (let y=Math.max(2, yTop);y<Math.min(h-2, yBot);y++){
      if (sig[y] < thr || d2[y] > -DET.shoulderK*n2) continue;
      let lm = true; for (let j=y-w;j<=y+w;j++) if (d2[j] < d2[y]) { lm = false; break; } if (!lm) continue;
      if (bands.some(b => !b.shoulder && Math.abs(b.row - y) <= Math.max(3, (b.hr - b.hl + 1)*0.55))) continue;
      if (bands.some(b => b.shoulder && Math.abs(b.row - y) <= 2*w)) continue;
      /* only on the flank of a clearly stronger, separately detected band: a smear has dips everywhere */
      if (!bands.some(b => !b.shoulder && b.h > DET.shRatio*sig[y] && Math.abs(b.row - y) <= DET.shDist*(b.hr - b.hl + 1))) continue;
      let hl = y, hr = y; while (hl > 0 && d2[hl-1] < 0) hl--; while (hr < h-1 && d2[hr+1] < 0) hr++;
      bands.push({row: y, h: sig[y], area: 0, l: hl, r: hr, hl, hr, shoulder: true});
    }
    bands.sort((a, b) => a.row - b.row);
  }
  /* band areas: fit overlapping bands together as Gaussians, so shoulders and close doublets are split fairly */
  if (DET.fit && bands.length) {
    const groups = []; bands.forEach(b => { b.sg = Math.max(1, (b.hr - b.hl + 1)/2.355); const G = groups[groups.length-1];
      if (G && b.row - G[G.length-1].row < 3.2*Math.max(b.sg, G[G.length-1].sg)) G.push(b); else groups.push([b]); });
    groups.forEach(G => {
      const lo = Math.max(0, Math.floor(G[0].row - 3.5*G[0].sg)), hi = Math.min(h - 1, Math.ceil(G[G.length-1].row + 3.5*G[G.length-1].sg));
      const xs = [], ys = []; for (let y=lo;y<=hi;y++){ xs.push(y); ys.push(sig[y]); }
      if (xs.length < 5) return;
      const fit = fitGaussians(xs, ys, G.flatMap(b => [Math.max(b.h, 1e-3), b.row, b.sg]), lo, hi, 0.8);
      G.forEach((b, k) => { const A = fit.p[3*k], mu = fit.p[3*k+1], sg = fit.p[3*k+2];
        if (A > 0 && Math.abs(mu - b.row) < 2.5*b.sg) { b.area = A*sg*Math.sqrt(2*Math.PI); b.fitSig = sg; } else if (b.shoulder) b.drop = true; });
    });
    for (let k = bands.length - 1; k >= 0; k--) if (bands[k].drop || (bands[k].shoulder && !(bands[k].area > 0))) bands.splice(k, 1);
  }
  bands.forEach(b => { if (b.area > 0) return; let lA = b.row, rA = b.row; while (lA > 0 && sig[lA-1] <= sig[lA]) lA--; while (rA < h-1 && sig[rA+1] <= sig[rA]) rA++; let a = 0; for (let j=lA;j<=rA;j++) a += sig[j]; b.area = a; });
  /* saturation: a flat-topped band is wider at 97% of its height than a Gaussian can be, or has a plateau of pixels at pure black
     (the 8-bit ceiling: g.pix.d is 255 minus grey). Being the darkest band in the image is not saturation: #1479 flagged that,
     so the strongest band of almost every gel read as saturated. */
  const P = g.pix, lw = P ? P.w/gelLabels(g).length : 0, tr = P ? laneTrack(g, i) : null, rawClip = g.invert ? g.rawHiClip !== false : g.rawLoClip !== false;
  bands.forEach(b => { if (b.shoulder) return; let a = b.row, z = b.row; while (a > 0 && sig[a-1] >= 0.97*b.h) a--; while (z < h-1 && sig[z+1] >= 0.97*b.h) z++;
    let nCap = 0, nAll = 0; if (P && tr) for (let y = b.hl; y <= b.hr; y++){ const x0 = Math.max(0, Math.floor((i + DET.laneLo)*lw + tr[y])), x1 = Math.min(P.w, Math.ceil((i + DET.laneHi)*lw + tr[y])), o = y*P.w; for (let x = x0; x < x1; x++){ nAll++; if (P.d[o + x] >= 254) nCap++; } }
    const flatSat = (z - a + 1)/Math.max(1, b.hr - b.hl + 1) > DET.satRatio;
    const peakSat = rawClip && nCap >= Math.max(6, 0.02*nAll);  /* clipped: at least 2% of the band's pixels (and 6) at the ceiling */
    b.sat = (flatSat || peakSat) && (b.hr - b.hl + 1) >= 5 && b.h >= DET.satRatio*Math.max(gelMax || 0, mx); });
  const c = g.crop; bands.forEach(b => { b.yRot = c.t + (b.row + 0.5)/h*(c.b - c.t); b.pct = total > 0 ? 100*b.area/total : 0; });
  for (let k = bands.length - 1; k >= 0; k--) if (bands[k].shoulder && bands[k].pct < 1) bands.splice(k, 1);
  return {bands, total, sig, noise};
}
/* a band the user added by hand: snap to the darkest row nearby, then take its extent from the profile */
function bandAt(g, sig, yRot){
  const h = sig.length, c = g.crop, r0 = Math.round((yRot - c.t)/(c.b - c.t)*h - 0.5), w = Math.max(2, Math.round(h*0.008));
  let y = Math.min(h - 1, Math.max(0, r0)); for (let j=Math.max(0, r0 - w); j<=Math.min(h - 1, r0 + w); j++) if (sig[j] > sig[y]) y = j;
  const v = sig[y]; let l = y, r = y, area = 0;
  /* follow each flank while it still falls and stays above the lane's noise floor, as detected bands do, not to a fixed 5% of the peak */
  if (v > 0) { const fl = Math.min(v*0.5, profNoise(sig)); while (l > 0 && sig[l-1] <= sig[l] && sig[l-1] > fl) l--; while (r < h-1 && sig[r+1] <= sig[r] && sig[r+1] > fl) r++; }
  else { l = Math.max(0, y - 2); r = Math.min(h - 1, y + 2); }
  for (let j=l;j<=r;j++) area += sig[j];
  let hl = y, hr = y; while (hl > l && sig[hl-1] > v/2) hl--; while (hr < r && sig[hr+1] > v/2) hr++;
  return {row: y, h: v, area, l, r, hl, hr, yRot: c.t + (y + 0.5)/h*(c.b - c.t), manual: true};
}
const isMarkNum = v => (typeof v === 'number' || (typeof v === 'string' && v.trim() !== '')) && isFinite(+v);
const isPosKda = k => !!(k && isMarkNum(k.kda) && +k.kda > 0);
const isValidMark = k => isPosKda(k) && isMarkNum(k.y);
function gelMarks(g){
  if (!g || !Array.isArray(g.marks)) return [];
  if (g.marks.some(m => !m || typeof m !== 'object' || Array.isArray(m))) g.marks = g.marks.filter(m => m && typeof m === 'object' && !Array.isArray(m));
  return g.marks;
}
function mwText(g, mw){
  if (!isMarkNum(mw)) return '?'; const ks = gelMarks(g).filter(isPosKda).map(m => +m.kda); if (!ks.length) return '?';
  const hi = Math.max(...ks), lo = Math.min(...ks), v = +mw;
  if (v > hi*1.08) return '>' + hi; if (v < lo*0.92) return '<' + lo;
  return v >= 100 ? String(Math.round(v)) : fmt(v, 1);
}
/* worst % mass error of a smooth (cubic) fit of log(kDa) against position through the ladder marks: a wrong ladder or a misplaced mark shows up here */
/* each marker's distance (%) from a smooth cubic through the whole ladder: how well the markers agree with each other */
function ladderResid(g){
  const m = gelMarks(g).filter(isValidMark), key = m.map(k => +k.kda + ':' + (+k.y).toFixed(4)).join(','); if (g._lr && g._lr.key === key) return g._lr.v;
  let v = null; if (m.length >= 6) { const D = 4, S = Array.from({length: D}, () => new Array(D + 1).fill(0)); let ok = true;
    m.forEach(k => { const y = +k.y, a = Array.from({length: D}, (_, j) => y**j), z = Math.log10(+k.kda); for (let p = 0; p < D; p++) { for (let q = 0; q < D; q++) S[p][q] += a[p]*a[q]; S[p][D] += a[p]*z; } });
    for (let c = 0; c < D && ok; c++) { let p = c; for (let r = c + 1; r < D; r++) if (Math.abs(S[r][c]) > Math.abs(S[p][c])) p = r; [S[c], S[p]] = [S[p], S[c]]; if (Math.abs(S[c][c]) < 1e-14) { ok = false; break; }
      for (let r = 0; r < D; r++) if (r !== c) { const f = S[r][c]/S[c][c]; for (let q = c; q <= D; q++) S[r][q] -= f*S[c][q]; } }
    if (ok) { const co = S.map((r, i) => r[D]/r[i]); v = m.map(k => ({kda: +k.kda, e: Math.abs(100*(Math.pow(10, co.reduce((t, c, j) => t + c*(+k.y)**j, 0))/(+k.kda) - 1))})).sort((a, b) => b.kda - a.kda); } }
  g._lr = {key, v}; return v; }
function ladderFitErr(g, deg = 3){
  const m = gelMarks(g).filter(isValidMark), D = deg + 1; if (m.length < D + 2) return null;
  const S = Array.from({length: D}, () => new Array(D + 1).fill(0));
  m.forEach(k => { const y = +k.y, v = Array.from({length: D}, (_, j) => y**j), z = Math.log10(+k.kda); for (let a = 0; a < D; a++) { for (let b = 0; b < D; b++) S[a][b] += v[a]*v[b]; S[a][D] += v[a]*z; } });
  for (let c = 0; c < D; c++) { let p = c; for (let r = c + 1; r < D; r++) if (Math.abs(S[r][c]) > Math.abs(S[p][c])) p = r; [S[c], S[p]] = [S[p], S[c]]; if (Math.abs(S[c][c]) < 1e-14) return null;
    for (let r = 0; r < D; r++) if (r !== c) { const f = S[r][c]/S[c][c]; for (let k = c; k <= D; k++) S[r][k] -= f*S[c][k]; } }
  const co = S.map((r, i) => r[D]/r[i]);
  return Math.max(...m.map(k => Math.abs(100*(Math.pow(10, co.reduce((t, c, j) => t + c*(+k.y)**j, 0))/(+k.kda) - 1)))); }
function calib(g){
  const m = gelMarks(g).filter(isPosKda).slice(); if (m.length < 2 || m.some(q => !isMarkNum(q.y))) return null;
  m.sort((a, b) => +a.y - +b.y); if (m.some((q, i) => i > 0 && (+q.y <= +m[i-1].y || +q.kda >= +m[i-1].kda))) return null;
  return y => { let i = 0; while (i < m.length - 2 && y > +m[i+1].y) i++; const a = m[i], b = m[i+1], ay = +a.y, by = +b.y, ak = +a.kda, bk = +b.kda, t = (y - ay)/((by - ay) || 1e-9);
    return Math.pow(10, Math.log10(ak) + t*(Math.log10(bk) - Math.log10(ak))); };
}
/* goodness of the linear log(MW)-versus-migration ladder calibration fit */
function ladderRSquared(g){
  const m = gelMarks(g).filter(isValidMark); if (!calib(g) || m.length < 3) return null;
  const xm = m.reduce((s, k) => s + +k.y, 0)/m.length, ym = m.reduce((s, k) => s + Math.log10(+k.kda), 0)/m.length;
  let xx = 0, xy = 0, ss = 0; m.forEach(k => { const x = +k.y - xm, y = Math.log10(+k.kda) - ym; xx += x*x; xy += x*y; ss += y*y; }); if (!(xx > 0) || !(ss > 0)) return null;
  const slope = xy/xx, err = m.reduce((s, k) => { const e = Math.log10(+k.kda) - (ym + slope*(+k.y - xm)); return s + e*e; }, 0);
  return Math.max(0, Math.min(1, 1 - err/ss));
}
/* ladder marks that stop calib: same position, or sizes not decreasing down the gel */
function calibBad(g){ const all = gelMarks(g).filter(isPosKda), bad = [];
  all.forEach(q => { if (!isMarkNum(q.y)) bad.push(+q.kda + ' (no position)'); });
  const m = all.filter(q => isMarkNum(q.y)).sort((a, b) => +a.y - +b.y);
  m.forEach((q, i) => { if (i && (+q.y <= +m[i-1].y || +q.kda >= +m[i-1].kda)) bad.push(+m[i-1].kda + ' and ' + +q.kda); }); return bad; }
function gelBands(g){
  if (!g || !g.pix) return [];
  const ed = g.edits || (g.edits = {added: [], removed: []});
  const key = gelLabels(g).join(',') + '|' + numOr(opt.bandSens, 8) + '|' + gelMarks(g).map(m => (isMarkNum(m.kda) ? +m.kda : '') + ':' + (isMarkNum(m.y) ? (+m.y).toFixed(4) : '')).join(',') + '|' + JSON.stringify(g.assign || []) + '|' + lanesFor(g, 'marker').join(',') + '|' + JSON.stringify(ed) + '|' + effGelSigMode(g) + '|' + !!g.srgbLin + '|' + (g.stain || 'other') + '|' + JSON.stringify(g.prepDef || {}) + '|' + JSON.stringify(g.lanePrep || {}) + '|' + gelAutoKey(g);
  if (g._bands && ((g._bands.key === key && g._bands.pix === g.pix) || g._live)) return g._bands.lanes;
  const cal = calib(g), labs = gelLabels(g);
  let gelMax = 0; if (DET.gelRel > 0) labs.forEach((l, i) => { if (laneAssign(g, i) !== 'marker') gelMax = Math.max(gelMax, arrMax(laneProfile(g, i))); });
  const lanes = labs.map((l, i) => { if (laneAssign(g, i) === 'marker') return {i, label: l, marker: true, bands: []};
    const r = detectBands(g, i, numOr(opt.bandSens, 8), gelMax), tolE = 0.006*(g.crop.b - g.crop.t), ld = laneLoadInfo(g, i);
    let bands = r.bands.filter(b => !ed.removed.some(x => x.lane === i && Math.abs(x.y - b.yRot) <= Math.max(tolE, Math.min(x.half || 0, bandHalf(g, b)))));
    ed.added.filter(x => x.lane === i).forEach(x => { const b = bandAt(g, r.sig, x.y); if (!bands.some(q => Math.abs(q.yRot - b.yRot) <= tolE)) bands.push(b); });
    bands.sort((a, b) => a.row - b.row);
    /* overlapping bands: split each cluster once at the signal minimum between neighbours, so every row belongs to exactly one band */
    if (!DET.fit) { for (let j = 0; j < bands.length;) { let e = j, hi = bands[j].r, lo = bands[j].l; while (e + 1 < bands.length && bands[e+1].l <= hi) { e++; hi = Math.max(hi, bands[e].r); lo = Math.min(lo, bands[e].l); }
      if (e > j) { let start = lo; for (let k = j; k <= e; k++) { const b = bands[k]; let end = hi; if (k < e) { end = b.row; for (let y = b.row + 1; y < bands[k+1].row; y++) if (r.sig[y] < r.sig[end]) end = y; } b.l = start; b.r = end; start = end + 1; } }
      j = e + 1; }
      bands.forEach(b => { b.area = 0; for (let y = b.l; y <= b.r; y++) b.area += r.sig[y]; }); }
    /* a band the user removed is taken out of the lane total too, so removing an artifact changes % of lane and purity */
    const total = Math.max(bands.reduce((t, b) => t + b.area, 0), r.total - r.bands.reduce((t, b) => t + (bands.includes(b) ? 0 : b.area), 0)); bands.sort((a, b) => a.row - b.row).forEach(b => { b.pct = total > 0 ? 100*b.area/total : 0; b.mw = cal ? cal(b.yRot) : null; b.areaConc = ld.vEff ? b.area / ld.vEff : null; b.areaPool = ld.scaleTotal ? b.area * ld.scaleTotal : null; b.estUg = ld.estLaneUg != null ? ld.estLaneUg * (b.pct / 100) : null; });
    return {i, label: l, bands, total, load: ld}; });
  g._bands = {key, pix: g.pix, lanes}; return lanes;
}
/* band edit history: every add, remove, mark or clear is undoable, and Reset goes back to plain detection */
function bandSnap(g){
  const snap = JSON.stringify({edits: g.edits || {added: [], removed: []}, tags: g.tags || []});
  (g.bandHist || (g.bandHist = [])).push(snap); if (g.bandHist.length > 60) g.bandHist.shift();
  pushUndo({label: 'gel band edit', bandSnap: snap, fn: () => {
    if (g.bandHist && g.bandHist.length && g.bandHist[g.bandHist.length - 1] === snap) g.bandHist.pop();
    const o = JSON.parse(snap); g.edits = o.edits; g.tags = o.tags; g._bands = null; render();
  }, now: () => { const s = JSON.stringify({edits: g.edits || {added: [], removed: []}, tags: g.tags || []}); return () => { (g.bandHist || (g.bandHist = [])).push(snap); const o = JSON.parse(s); g.edits = o.edits; g.tags = o.tags; g._bands = null; render(); }; }});
}
function bandUndo(g){ const h = g.bandHist && g.bandHist.pop(); if (!h) return false; redoStack.length = 0; if (undoStack.length && undoStack[undoStack.length - 1].bandSnap === h) undoStack.pop(); const o = JSON.parse(h); g.edits = o.edits; g.tags = o.tags; g._bands = null; return true; }
function bandHalf(g, b){ const h = g.pix ? g.pix.h : 1; return Math.max(0.006, 0.6*(b.hr - b.hl + 1)/2/h)*(g.crop.b - g.crop.t); }
/* remove one band: a hand-added band drops its own entry, a detected one is remembered as removed. Marks on that band in this
   lane go too, and a gel-wide mark is blocked here so it cannot jump to the neighbouring band */
function removeBand(g, i, b){
  const ed = g.edits || (g.edits = {added: [], removed: []});
  if (b.manual) { let k = -1, bd = Infinity; ed.added.forEach((x, q) => { const d = Math.abs(x.y - b.yRot); if (x.lane === i && d < bd) { bd = d; k = q; } }); if (k >= 0 && bd <= 0.03*(g.crop.b - g.crop.t)) ed.added.splice(k, 1); }
  else ed.removed.push({lane: i, y: b.yRot, half: bandHalf(g, b)});
  const tol = numOr(opt.tagTol, 2)/100*(g.crop.b - g.crop.t), raw = tagRaw(g, i, b);
  g.tags = (g.tags || []).filter(t => !(t.lane === i && Math.abs(t.y - b.yRot) <= tol));
  if (raw && raw.lane == null && raw.kind !== 'none') g.tags.push({kind: 'none', y: b.yRot, lane: i});
}
