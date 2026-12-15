/* ---------- traces and runs ---------- */
function getSourceDiag(src){
  if (!src) return null;
  const s = String(src).trim(), base = s.replace(/\.[^.]+$/, '');
  if (srcDiag[s]) return srcDiag[s];
  if (srcDiag[base]) return srcDiag[base];
  for (const k of Object.keys(srcDiag)) { if (k.replace(/\.[^.]+$/, '') === base) return srcDiag[k]; }
  return null;
}
function setSourceDiag(src, diag){
  if (!src) return;
  const s = String(src).trim(), base = s.replace(/\.[^.]+$/, '');
  if (!diag) {
    delete srcDiag[s]; delete srcDiag[base];
    for (const k of Object.keys(srcDiag)) { if (k.replace(/\.[^.]+$/, '') === base) delete srcDiag[k]; }
    return;
  }
  clearSourceDiag(s);
  srcDiag[s] = diag;
}
function clearSourceDiag(src){ setSourceDiag(src, null); }
function renderSourceDiag(diag){
  if (!diag) return '';
  return `<details class="cardtext source-diag" data-kind="${esc(diag.kind || '')}" open>
    <summary${diag.info ? '' : ' class="warnc"'}>${diag.info ? 'Import note' : 'Import warning'}: ${esc(diag.summary || 'incomplete source')}</summary>
    <p class="hint source-diag-msg">${esc(diag.msg || '')}</p>
  </details>`;
}
function makeTrace(name, p, ex){
  const xc = p.xc ?? 0, yc = p.yc ?? 1;
  const mx = (p.cols[xc] || '').match(/\(([^)]+)\)/), my = (p.cols[yc] || '').match(/\(([^)]+)\)/);
  const id = p && p.id != null && String(p.id).trim() !== '' ? p.id : nextUid();
  return Object.assign({}, ENTITY_CODECS.Trace.def, {id, name, color: paletteColor(traces.length, traces.length+1), rows: p.rows, cols: p.cols,
    xc, yc, peaks: [], ex: !!ex, xu: mx ? mx[1] : null, yu: my ? my[1] : null, source: p.source || null}, p.uvWl ? {uvWl: String(p.uvWl)} : null);
}
function makeRun(p){ const id = p && p.id != null && String(p.id).trim() !== '' ? p.id : nextUid('r');
  const r = Object.assign({}, ENTITY_CODECS.Run.def, {id, integ: [], fracs: []}, p, {id});
  r.secAuto = p && p.secAuto !== undefined ? p.secAuto : secGuess(r); applyInjShift(r);
  /* size exclusion opens on the fractions around its peaks */
  if (r.secAuto && r.crop === undefined) r.crop = 'peaks';
  /* a calibration standards run is not a purification step */
  if (/standard|\bstds?\b|calib|\bgf ?std/i.test((r.file || '') + ' ' + (r.method || ''))) { if (p && p.inWf === undefined) r.inWf = false; if (p && p.isStd === undefined) r.isStd = true; }
  return r; }
function sgSmooth(y, w){
  const m = (w-1)/2, n = y.length; if (n < w) return y.slice();
  const den = (2*m-1)*(2*m+1)*(2*m+3), c = [];
  for (let i=-m;i<=m;i++) c.push((3*(3*m*m+3*m-1) - 15*i*i)/den);
  const out = y.slice();
  for (let i=m;i<n-m;i++){ let s=0; for (let k=-m;k<=m;k++) s += c[k+m]*y[i+k]; out[i]=s; }
  return out;
}
function processXY(xs, ys, lo, hi, norm, sc, normDen){
  const i0 = lowerBound(xs, lo); let i1 = xs.length; while (i1 > i0 && xs[i1-1] > hi) i1--;
  xs = xs.slice(i0, i1); ys = ys.slice(i0, i1); const n = ys.length;
  if (+opt.smooth > 2) ys = sgSmooth(ys, +opt.smooth);
  let den = null;
  if (n) {
    if (opt.baseline === 'min') { const m = arrMin(ys); ys = ys.map(v=>v-m); }
    else if (opt.baseline === 'linear' && n > 10) {
      const k = Math.max(3, Math.round(n*0.02)); let xa=0,ya=0,xb=0,yb=0;
      for (let i=0;i<k;i++){ xa+=xs[i]; ya+=ys[i]; xb+=xs[n-1-i]; yb+=ys[n-1-i]; }
      xa/=k; ya/=k; xb/=k; yb/=k; const s = (yb-ya)/((xb-xa)||1);
      ys = ys.map((v,i)=>v-(ya+s*(xs[i]-xa)));
    }
    if (norm) { const m = arguments.length >= 7 ? normDen : arrMax(ys); if (typeof m === 'number' && isFinite(m) && m > 0) { den = m; ys = ys.map(v=>v/m); } }
  }
  if (sc !== 1) ys = ys.map(v=>v*sc);
  return {xs, ys, normDen: den};
}
function processTrace(t, full, normDen){
  const sh = +t.xshift || 0, rawX = [], rawY = [];
  for (const r of t.rows) { const x = r[t.xc], y = r[t.yc]; if (x != null && y != null && isFinite(x) && isFinite(y)) { rawX.push(x + sh); rawY.push(y); } }
  const {xs, ys} = cleanXY(rawX, rawY);
  const lo = full ? -Infinity : numOr(opt.xmin, -Infinity), hi = full ? Infinity : numOr(opt.xmax, Infinity), sc = numOr(t.scale, 1);
  return arguments.length >= 3 ? processXY(xs, ys, lo, hi, opt.normalize, sc, normDen) : processXY(xs, ys, lo, hi, opt.normalize, sc);
}
function parsePeaks(val){
  if (Array.isArray(val)) {
    return val.map(p => typeof p === 'object' && p ? {x: numOr(p.x, 0), label: p.label || '', auto: !!p.auto} : {x: numOr(p, 0), label: ''});
  }
  if (typeof val !== 'string' || !val.trim()) return [];
  const s = val.trim();
  const parts = s.includes(',') ? s.split(/\s*,\s*/) : /[:=]/.test(s) ? s.split(/\r?\n/) : (/[xX]/.test(s) ? s.split(/\s*[xX]\s*/) : s.split(/\s+/));
  return parts.map(tok => {
    tok = tok.trim();
    if (!tok) return null;
    const m = tok.match(/^([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)(?:\s*[:=]\s*(.*))?$/) || tok.match(/^(?:(.*?)\s*[:=]\s*)?([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)$/);
    if (m) {
      const x = parseFloat(m[1] && isFinite(+m[1]) ? m[1] : m[2]);
      const label = (m[1] && isFinite(+m[1]) ? m[2] : m[1]) || '';
      return isFinite(x) ? {x, label: label.trim()} : null;
    }
    const x = parseFloat(tok);
    return isFinite(x) ? {x, label: ''} : null;
  }).filter(Boolean).sort((a,b) => a.x - b.x);
}
function detectPeaks(t){
  /* peaks are found in the X window, judged against what is shown; a window too narrow to search (under 7 points) falls back to the whole trace, keeping only peaks inside the window */
  let pt = processTrace(t), win = null; if (pt.ys.length < 7) { pt = processTrace(t, true); win = [numOr(opt.xmin, -Infinity), numOr(opt.xmax, Infinity)]; }
  const {xs, ys} = pt; const n = ys.length; if (n < 7) return;
  const range = arrMax(ys) - arrMin(ys); if (!(range > 0)) return;
  const thr = range * numOr(opt.prom, 5)/100, w = Math.max(2, Math.round(n*0.004)), span = Math.max(10, Math.round(n*0.08));
  const found = [];
  for (let i=w;i<n-w;i++){
    const v = ys[i]; let j = i; while (j + 1 < n && ys[j + 1] === v) j++;
    if (!(v > ys[i-1]) || j >= n - w || !(v > ys[j+1])) { i = j; continue; }
    let isMax = true; for (let k=i-w;k<=j+w;k++) if (ys[k] > v) { isMax = false; break; }
    if (!isMax) { i = j; continue; }
    let mL = v; for (let k=i-1;k>=Math.max(0,i-span);k--){ if (ys[k] > v) break; if (ys[k] < mL) mL = ys[k]; }
    let mR = v; for (let k=j+1;k<=Math.min(n-1,j+span);k++){ if (ys[k] > v) break; if (ys[k] < mR) mR = ys[k]; }
    const prom = v - Math.max(mL, mR), xm = i === j ? xs[i] : (xs[i] + xs[j]) / 2;
    if (prom >= thr && (!win || (xm >= win[0] && xm <= win[1]))) found.push({x: xm - (+t.xshift||0), prom});
    i = j;
  }
  found.sort((a,b)=>b.prom-a.prom);
  const keep = found.slice(0, Math.max(1, numOr(opt.peakMax, 8)));
  const manual = t.peaks.filter(p => !p.auto || p.label);
  const tol = (xs[n-1]-xs[0]) * 0.004;
  keep.forEach(p => { if (!manual.some(m => Math.abs(m.x - p.x) < tol)) manual.push({x: p.x, label: '', auto: true}); });
  t.peaks = manual.sort((a,b)=>a.x-b.x);
}

