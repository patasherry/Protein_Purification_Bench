/* ---------- peak integration ---------- */
function runUV(run){ const a = runAuto(run), lo = numOr(run.xmin, a.lo), hi = numOr(run.xmax, a.hi); return Object.assign(windowXY(procFull(run), lo, hi), {lo, hi}); }
function clipXY(xs, ys, a, b){
  a = Math.max(a, xs[0]); b = Math.min(b, xs[xs.length - 1]); if (!(b > a)) return {xs: [], ys: []};
  const at = x => { const i = lowerBound(xs, x); return i === 0 || xs[i] === x ? ys[i] : ys[i-1] + (ys[i] - ys[i-1])*(x - xs[i-1])/((xs[i] - xs[i-1]) || 1); };
  const i = lowerBound(xs, a), j = lowerBound(xs, b), xx = xs.slice(i, j), yy = ys.slice(i, j);
  if (xx[0] !== a) { xx.unshift(a); yy.unshift(at(a)); } xx.push(b); yy.push(at(b)); return {xs: xx, ys: yy};
}
/* the region baseline over a clipped span: 0 mAU, or the straight line between its end points. trapArea is shared with pools */
/* the foot of a peak, walking outward from i in steps of w: the lowest point passed before the trace rises more than tol above it. Comparing with the
   lowest point and not with the step before keeps the walk from creeping up a slow slope, such as a flow-through tail (#2186) */
const footWalk = (ys, i, d, w, tol, max) => { let best = i, n = i; for (let k = 0; k < max; k++) { n += d*w; if (n < 0 || n >= ys.length || ys[n] > ys[best] + tol) break; if (ys[n] < ys[best]) best = n; } return best; };
const intBaseOf = (xs, ys, mode) => { const xa = xs[0], xb = xs[xs.length - 1], ya = ys[0], yb = ys[ys.length - 1]; return mode === 'zero' ? () => 0 : x => ya + (yb - ya)*(x - xa)/((xb - xa) || 1); };
/* signed trapezoid area above the baseline: a stretch below it counts as negative, never clamped */
const trapArea = (xs, ys, base) => { let s = 0; for (let i = 0; i < xs.length - 1; i++) s += ((ys[i] - base(xs[i])) + (ys[i+1] - base(xs[i+1])))/2*(xs[i+1] - xs[i]); return s; };
/* Empirical peak-shape suitability: 50% height FWHM, Cytiva UNICORN 10% height asymmetry As = b_0.10 / a_0.10,
   and USP <621> / Ph. Eur. 2.2.46 5% height tailing factor Tf = (a_0.05 + b_0.05) / (2 * a_0.05).
   Returns null when an unresolved doublet valley or integration bound prevents crossing 0.50*h, 0.10*h, or 0.05*h. */
function peakShapeMetrics(xs, ys, base){
  const n = xs.length; if (n < 3) return {fwhm: null, as: null, tf: null, empApex: xs[0] ?? 0};
  const d = new Float64Array(n); let im = 0, h = -Infinity;
  for (let i = 0; i < n; i++) { const v = ys[i] - base(xs[i]); d[i] = v; if (v > h) { h = v; im = i; } }
  let imL = im, imR = im;
  if (isFinite(h)) { const tol = 1e-12 * Math.max(1, h); while (imL > 0 && h - d[imL - 1] <= tol) imL--; while (imR < n - 1 && h - d[imR + 1] <= tol) imR++; }
  const x0 = imL === imR ? xs[im] : (xs[imL] + xs[imR]) / 2;
  if (!(h > 0) || imL <= 0 || imR >= n - 1) return {fwhm: null, as: null, tf: null, empApex: x0};
  const valleyRise = Math.max(0.02 * h, 1e-6);
  const cross = (dir, frac) => {
    const thr = frac * h; let minV = h;
    for (let i = dir < 0 ? imL : imR; dir < 0 ? i > 0 : i < n - 1; i += dir) {
      const cur = d[i], nxt = d[i + dir];
      if (cur <= thr) return xs[i];
      if (nxt <= thr) { const den = cur - nxt; return den > 0 ? xs[i] + (cur - thr) / den * (xs[i + dir] - xs[i]) : xs[i + dir]; }
      if (nxt < minV) minV = nxt;
      else if (nxt - minV > valleyRise) return null;
    }
    return null;
  };
  const l50 = cross(-1, 0.5), r50 = cross(1, 0.5), fwhm = l50 != null && r50 != null && r50 > l50 ? r50 - l50 : null;
  const l10 = cross(-1, 0.1), r10 = cross(1, 0.1), a10 = l10 != null ? x0 - l10 : 0, b10 = r10 != null ? r10 - x0 : 0;
  const as = l10 != null && r10 != null && a10 > 0 && b10 >= 0 ? b10 / a10 : null;
  const l05 = cross(-1, 0.05), r05 = cross(1, 0.05), a05 = l05 != null ? x0 - l05 : 0, b05 = r05 != null ? r05 - x0 : 0;
  const tf = l05 != null && r05 != null && a05 > 0 && b05 >= 0 ? (a05 + b05) / (2 * a05) : null;
  return {fwhm, as, tf, empApex: x0};
}
function integrateRegion(xs, ys, a, b, mode, shapeBase){
  if (b < a) [a, b] = [b, a];
  ({xs, ys} = clipXY(xs, ys, a, b)); const i0 = 0, i1 = xs.length - 1;
  if (i1 < 1) return null;
  const xa = xs[i0], xb = xs[i1], base = intBaseOf(xs, ys, mode), ds = new Float64Array(i1 + 1);
  let area = trapArea(xs, ys, base), apex = i0, h = -Infinity;
  for (let i=i0;i<=i1;i++){ const d = ys[i] - base(xs[i]); ds[i] = d; if (d > h) { h = d; apex = i; } }
  let imL = apex, imR = apex;
  if (isFinite(h)) { const tol = 1e-12 * Math.max(1, h); while (imL > i0 && h - ds[imL - 1] <= tol) imL--; while (imR < i1 && h - ds[imR + 1] <= tol) imR++; }
  const ySpan = Math.max(1e-12, arrMax(ys) - arrMin(ys)); if (Math.abs(h) < 1e-9*ySpan) h = 0;
  const sBase = shapeBase || (mode === 'zero' ? () => 0 : (() => {
    const ya = ys[i0], yb = ys[i1], spanY = Math.max(1e-9, arrMax(ys) - Math.min(ya, yb)), chSlope = Math.abs(yb - ya) / ((xb - xa) || 1);
    if (Math.abs(yb - ya) > 0.12 * spanY && i1 >= 2) {
      const slL = Math.abs(ys[1] - ya) / ((xs[1] - xa) || 1), slR = Math.abs(yb - ys[i1 - 1]) / ((xb - xs[i1 - 1]) || 1);
      if ((ya < yb && slL < 0.15 * chSlope) || (yb < ya && slR < 0.15 * chSlope)) { const fl = Math.min(ya, yb); return () => fl; }
    }
    return base;
  })());
  const sh = peakShapeMetrics(xs, ys, sBase), tR = imL === imR ? xs[apex] : (xs[imL] + xs[imR]) / 2, plates = sh.fwhm != null && sh.fwhm > 0 && tR > 0 ? Math.round(5.545 * (tR / sh.fwhm) ** 2) : null;
  return {a: xa, b: xb, i0, i1, xs, ys, base, area, apex: tR, apexY: imL === imR ? ys[apex] : (ys[imL] + ys[imR]) / 2, height: h, fwhm: sh.fwhm, as: sh.as, tf: sh.tf, plates};
}
/* mass (mg) = (area in AU·mL) / (A280 of 1 mg/mL per cm × path in cm) */
/* Beer-Lambert mass estimation from peak integration:
   mass (mg) = (area / 1000) / (extinction * (path / 10))
   where area is in mAU·mL, path is in mm, extinction is A280 of 1 mg/mL (1 cm path) */
function peakMass(peak, run){
  if (!run && peak && Array.isArray(peak.integ)) return peakMasses(peak);
  const area = typeof peak === 'number' ? peak : (peak && peak.area != null ? peak.area : null);
  const p = numOr(run && run.path, 0) || (typeof effPathMm === 'function' ? effPathMm(run) : (numOr(opt.path, 0) || DEF.path || 2));
  const man = manEps();
  if (man > 100) { if (typeof peak === 'object' && peak !== null) peak.mg = null; return null; }
  const ext = man || (run && typeof ndEpsFor === 'function' && ndEpsFor(run.id) ? ndEpsFor(run.id).e : 0);
  if (!(ext > 0) || !(p > 0)) return null;
  let a = area;
  if (a == null && peak && run && run.uvs) {
    const uv = typeof uvOf === 'function' ? uvOf(run) : run.uvs[run.uvi || 0];
    if (uv && uv.xs && uv.xs.length && peak.a != null && peak.b != null) {
      const reg = integrateRegion(uv.xs, uv.ys, peak.a, peak.b, opt.intBase);
      if (reg) a = reg.area;
    }
  }
  if (a == null || isNaN(a)) return null;
  const aMl = run && typeof xUnit === 'function' && xUnit(run) === 'min' ? ((typeof uvFlow === 'function' && uvFlow(run) > 0) ? a * uvFlow(run) : null) : (typeof volMl === 'function' ? volMl(a, run) : a);
  if (aMl == null) return null;
  const m = (aMl / 1000) / (ext * (p / 10));
  if (typeof peak === 'object' && peak !== null) peak.mg = m;
  return m;
}
function peakMasses(run){
  if (!run || !run.integ) return [];
  return run.integ.map(p => peakMass(p, run));
}
const estimatePeakMass = peakMass;
const estimatePeakMasses = peakMasses;
