/* ---------- runs: windows and fractions ---------- */
function fracSegments(run, dataEnd){
  const F = run.fracs, out = [];
  for (let i=0;i<F.length;i++){ const a = F[i].x, b = i+1 < F.length ? F[i+1].x : dataEnd; if (b > a) out.push({i, a, b, label: F[i].label, waste: /waste/i.test(F[i].label)}); }
  /* the last fraction would run to the end of the trace (wash, re-equilibration), and so would a fraction before a jump in tube numbers:
     end the last one at the logged end of fractionation, else one median width; cut a jump to one median width when it is over 1.5 times it */
  const tube = s => { const m = /(\d+)\D*$/.exec(s.label); return m ? +m[1] : NaN; };
  out.forEach((s, k) => { const n = out[k+1]; s.gap = !!n && !s.waste && !n.waste && tube(n) - tube(s) > 1; });
  const L = out[out.length-1], fe = +run.fracEnd, ws = out.filter((s, k) => !s.waste && !s.gap && k + 1 < out.length).map(s => s.b - s.a).sort((p, q) => p - q);
  const med = ws.length ? (ws.length % 2 ? ws[ws.length >> 1] : (ws[ws.length/2 - 1] + ws[ws.length/2])/2) : 0;
  out.forEach(s => { s.med = med; if (s.gap && med && s.b - s.a > 1.5*med) { s.b = s.a + med; s.capped = true; } });
  if (L && !L.waste && L.i === F.length - 1) { if (run.fracEnd != null && run.fracEnd !== '' && isFinite(fe) && fe > L.a) L.b = Math.min(L.b, fe); else if (med && L.a + med < L.b) { L.b = L.a + med; L.assumed = true; } }
  return out;
}
/* a note for the run card when a pooled fraction is much wider than the others, or its end is assumed */
function fracNotes(run){
  const uv = uvOf(run), set = shadeSet(run), segs = fracSegments(run, uv.xs[uv.xs.length-1]).filter(s => !s.waste && set.has(s.i)), nm = a => a.map(s => esc(s.label)).join(', ');
  const wide = segs.filter(s => s.med && s.b - s.a > 1.5*s.med + 1e-9), asm = segs.filter(s => s.assumed), t = [];
  if (wide.length) t.push(`${nm(wide)} ${wide.length > 1 ? 'are' : 'is'} more than 1.5 times the median fraction width, so the pool volume may be too high.`);
  if (asm.length) t.push(`The end of ${nm(asm)} was not logged, so it is taken as one median fraction width.`);
  return t.length ? `<br>${t.join(' ')}` : '';
}
const rawUvOf = run => { if (!run || !run.uvs || !run.uvs.length) return { xs: new Float64Array([0]), ys: new Float64Array([0]), yu: 'mAU', name: 'None' }; run.uvs.forEach(c => { if (/^au$/i.test(String(c.yu || '').trim())) { c.ys = c.ys.map(v => v*1000); c.yu = 'mAU'; } }); return run.uvs[run.uvi] || run.uvs[0]; };
const blankAxisUnit = run => { const u = String((run && (run.xUnit || run.xu)) || '').trim(); if (/^s(ec(ond)?s?)?$/i.test(u)) return {dim: 'time', toBase: 1/60, u: 's'}; if (/min/i.test(u)) return {dim: 'time', toBase: 1, u: 'min'}; if (/µl|ul/i.test(u)) return {dim: 'vol', toBase: 1e-3, u: 'µL'}; return {dim: 'vol', toBase: 1, u: 'mL'}; };
const blankMemo = new WeakMap();
function blankInfo(run){
  if (!run || !run.blankId) return null;
  const bRun = (typeof runs !== 'undefined' && Array.isArray(runs)) ? runs.find(x => x && x.id === run.blankId && x.id !== run.id) : null;
  if (!bRun) return {active: false, missing: true, warn: 'Selected blank run is no longer in this project.'};
  const raw = rawUvOf(run), bDef = rawUvOf(bRun), wl = typeof uvWl === 'function' ? uvWl(raw) : '';
  const buv = (wl && Array.isArray(bRun.uvs) && bRun.uvs.find(u => uvWl(u) === wl)) || bDef;
  const uS = blankAxisUnit(run), uB = blankAxisUnit(bRun);
  if (uS.dim !== uB.dim) return {active: false, blank: bRun, warn: `Blank not subtracted: ${bRun.name} uses ${uB.u} while this run uses ${uS.u}.`};
  const scale = uB.toBase / uS.toBase, sXs = raw.xs, sYs = raw.ys, bXs = buv.xs, bYs = buv.ys;
  if (!sXs || !bXs || sXs.length < 2 || bXs.length < 2) return {active: false, blank: bRun, warn: `Blank not subtracted: ${bRun.name} has too few UV points.`};
  const sLo = sXs[0], sHi = sXs[sXs.length - 1], bLo = bXs[0] * scale, bHi = bXs[bXs.length - 1] * scale, ovLo = Math.max(sLo, bLo), ovHi = Math.min(sHi, bHi), tol = Math.max(1e-6, (sHi - sLo) * 1e-4);
  if (!(ovHi > ovLo + tol)) return {active: false, blank: bRun, warn: `Blank not subtracted: ${bRun.name} (${fmt(bLo, 2)}–${fmt(bHi, 2)} ${uS.u}) does not overlap this run (${fmt(sLo, 2)}–${fmt(sHi, 2)} ${uS.u}).`};
  const partial = bLo > sLo + tol || bHi < sHi - tol, warn = partial ? `Partial blank overlap (${fmt(ovLo, 2)}–${fmt(ovHi, 2)} ${uS.u}); points outside ${bRun.name} are left unsubtracted.` : '';
  const k = `${scale}|${sXs.length}|${sLo}|${sHi}|${bXs.length}|${bXs[0]}|${bXs[bXs.length - 1]}`;
  let m = blankMemo.get(sYs);
  if (!m || m.bYs !== bYs || m.sXs !== sXs || m.bXs !== bXs || m.k !== k) {
    const ys = new Array(sYs.length); let j = 0;
    for (let i = 0; i < sXs.length; i++) {
      const x = sXs[i];
      if (x < bLo - 1e-9 || x > bHi + 1e-9) { ys[i] = sYs[i]; continue; }
      const xb = Math.min(bXs[bXs.length - 1], Math.max(bXs[0], x / scale));
      if (bXs[j] > xb) j = 0;
      while (j + 1 < bXs.length - 1 && bXs[j + 1] < xb) j++;
      const dx = bXs[j + 1] - bXs[j], t = dx > 0 ? (xb - bXs[j]) / dx : 0;
      ys[i] = sYs[i] - (bYs[j] + t * (bYs[j + 1] - bYs[j]));
    }
    m = {bYs, sXs, bXs, k, out: {xs: sXs, ys, yu: raw.yu || 'mAU', name: raw.name}};
    blankMemo.set(sYs, m);
  }
  return {active: true, blank: bRun, buv, uv: m.out, partial, ovLo, ovHi, unit: uS.u, warn};
}
const uvOf = run => { const raw = rawUvOf(run), bi = blankInfo(run); return bi && bi.active ? bi.uv : raw; };
function runAuto(run){
  const uv = uvOf(run), dMin = uv.xs[0], dMax = uv.xs[uv.xs.length-1];
  const segs = fracSegments(run, dMax).filter(s => !s.waste);
  if (!segs.length) return {lo: dMin, hi: dMax};
  const a = segs[0].a, b = segs[segs.length-1].b, pad = (b - a) * numOr(opt.runPad, 15)/100;
  /* crop to the fractions around the peaks (peaks with 5% of the largest area, and the pool) or around the pool alone */
  if (run.crop === 'peaks' || run.crop === 'pool') { const B = poolBlocks(run); let lo = Infinity, hi = -Infinity;
    B.forEach(k => { lo = Math.min(lo, k.a); hi = Math.max(hi, k.b); });
    if (run.crop === 'peaks') { const pf = procFull(run), hOf = (a0, b0) => { let m = -Infinity; for (let k = Math.max(0, lowerBound(pf.xs, a0)); k < pf.xs.length && pf.xs[k] <= b0; k++) m = Math.max(m, pf.ys[k]); return m; };
      const base = arrMin(pf.ys.slice(Math.max(0, lowerBound(pf.xs, a)), Math.max(1, lowerBound(pf.xs, b)))), rw = (run.integ || []).map(g => ({a: Math.min(g.a, g.b), b: Math.max(g.a, g.b)})).map(q => Object.assign(q, {h: hOf(q.a, q.b) - base})), top = Math.max(0, ...rw.map(q => q.h));
      rw.forEach(q => { if (top > 0 && q.h >= 0.05*top) { lo = Math.min(lo, q.a); hi = Math.max(hi, q.b); } }); }
    if (isFinite(lo) && hi > lo) { const fw = segs.length ? (b - a)/segs.length : 0, m = Math.max(2*fw, 0.12*(hi - lo));
      /* snap to whole fractions so no fraction is cut in half */
      const sa = segs.filter(sg => sg.b > lo - m && sg.a < hi + m); if (sa.length) return {lo: Math.max(dMin, Math.min(sa[0].a, lo - m)), hi: Math.min(dMax, Math.max(sa[sa.length - 1].b, hi + m))};
      return {lo: Math.max(dMin, lo - m), hi: Math.min(dMax, hi + m)}; } }
  return {lo: Math.max(dMin, a - pad), hi: Math.min(dMax, b + pad)};
}
/* the fractions under the tallest peak in the collected range, down to about a third of its height above the baseline */
function suggestPool(run){
  const uv = uvOf(run), segs = fracSegments(run, uv.xs[uv.xs.length-1]).filter(sg => !sg.waste); if (!segs.length) return '';
  const mean = sg => { let a = 0, n = 0; for (let k=0; k<uv.xs.length; k++) if (uv.xs[k] >= sg.a && uv.xs[k] < sg.b) { a += uv.ys[k]; n++; } return n ? a/n : NaN; };
  let m = segs.map(mean);
  /* reverse (subtractive) IMAC: the cleaved protein is in the flow-through, so pool before %B rises instead of after */
  const rev = /ortho|reverse|subtract|negative|rev[\s._-]*imac|(2nd|second)[\s._-]*(imac|histrap|ni)/i.test(run.name || '');
  /* protein comes off when buffer B is on: if the run has a %B trace, ignore fractions collected before it rises (flow-through, wash) */
  if (run.grad && run.grad.xs && run.grad.xs.length) { const gx = run.grad.xs, gy = run.grad.ys, gmax = arrMax(gy);
    if (gmax > 5) { const bAt = x => { let k = 0; while (k < gx.length - 1 && gx[k+1] <= x) k++; return gy[k]; };
      const on = segs.map(sg => Math.max(bAt(sg.a), bAt((sg.a + sg.b)/2), bAt(sg.b - 1e-9)) > 0.05*gmax); if (on.some(Boolean) && (!rev || on.some(x => !x))) m = m.map((v, k) => (on[k] !== rev) ? v : NaN); } }
  const ok = m.filter(isFinite); if (!ok.length) return '';
  const base = Math.min(...ok), top = Math.max(...ok); if (!(top - base > 1e-9)) return '';
  let pk = m.indexOf(top), a = pk, b = pk; const cut = base + 0.3*(top - base);
  while (a > 0 && m[a-1] >= cut) a--; while (b < segs.length - 1 && m[b+1] >= cut) b++;
  return a === b ? fracName(run, segs[a].i) : fracName(run, segs[a].i) + '-' + fracName(run, segs[b].i);
}
/* fraction collectors reuse tube names once a rack is full (T1 ... T30, then T1 again). Each fraction knows which pass it was
   collected in, and a label can name the pass: T5#2 (the #2 is not printed on figures), T5(2), or T5' for the second pass. */
function fracCycles(run){ if (run._cyc && run._cyc.f === run.fracs) return run._cyc.c; const seen = {};
  const c = run.fracs.map(f => { const k = String(f.label || '').toUpperCase(); seen[k] = (seen[k] || 0) + 1; return seen[k]; }); run._cyc = {f: run.fracs, c}; return c; }
const fracRepeats = run => fracCycles(run).some((c, i) => c > 1 && !/waste/i.test(run.fracs[i].label));
/* the label to write for fraction i: plain on the first pass, with #n on later passes */
function fracName(run, i){ const c = fracCycles(run)[i], L = run.fracs[i].label; return c > 1 ? `${L}#${c}` : L; }
const CYC_RE = /\s*(?:\(\s*(\d+)\s*\)|#\s*(\d+)|('+))$/;
function parseFracTok(tok){ const t = String(tok || '').trim(), m = t.match(CYC_RE);
  if (m && t.slice(0, m.index)) return {base: t.slice(0, m.index).trim().toUpperCase(), cyc: m[3] ? m[3].length + 1 : +(m[1] || m[2])};
  return {base: t.toUpperCase(), cyc: 0}; }
const laneShow = l => String(l || '').replace(/\s*#\s*\d+/g, '');
/* which fraction a typed label means. With no pass given: the first one at or after `from` (so a range T28-T3 runs across the
   rack wrap), else one inside the pool, else the first */
/* 96-well plate fractions (1.A.1, 2.B.12): type the well alone for plate 1 (E6) and #2A1 or 2A1 for another plate */
const PLATE_RE = /^\d+\.[A-P]\.\d+$/i;
const isPlate = run => (run.fracs || []).filter(f => !/^waste$/i.test(String(f.label || ''))).some(f => PLATE_RE.test(String(f.label || '').trim()));
function plateTok(run, tok){ const t = String(tok || '').trim(), m = t.match(/^(?:#\s*(\d+)\s*|(\d+)\s*)?([A-P])\s*\.?\s*(\d{1,2})$/i); if (!m || !isPlate(run)) return t; return `${+(m[1] || m[2] || 1)}.${m[3].toUpperCase()}.${+m[4]}`; }
const plateShort = l => { const m = String(l || '').match(/^(\d+)\.([A-P])\.(\d+)$/i); return !m ? l : m[1] === '1' ? `${m[2]}${m[3]}` : `#${m[1]}${m[2]}${m[3]}`; };
function fracIdx(run, tok, from, prefer){
  const {base, cyc} = parseFracTok(plateTok(run, String(tok || '').replace(CYC_RE, '')) + ((String(tok || '').match(CYC_RE) || [''])[0])); if (!base) return -1;
  const up = run.fracs.map(f => String(f.label || '').toUpperCase()), cy = fracCycles(run); let occ = [];
  up.forEach((l, i) => { if (l === base) occ.push(i); });
  if (!occ.length && /^\d+$/.test(base)) up.forEach((l, i) => { if ((l.match(/\d+/) || [])[0] === String(+base)) occ.push(i); });
  if (!occ.length) return -1;
  if (cyc) { const byCyc = occ.filter(i => cy[i] === cyc); if (byCyc.length) return byCyc[0]; return cyc - 1 < occ.length ? occ[cyc - 1] : -1; }
  if (from != null && from >= 0) { const a = occ.find(i => i >= from); if (a !== undefined) return a; }
  if (prefer) { const pi = occ.find(i => prefer.has(i)); if (pi !== undefined) return pi; }
  return occ[0];
}
function shadeSet(run){
  if (run._shade && run._shade.k === run.shade && run._shade.f === run.fracs) return run._shade.set;
  const set = new Set();
  String(run.shade || '').split(/[,;]+/).forEach(part => {
    const m = part.split(RANGE_SPLIT_RE); const a = fracIdx(run, m[0]), b = m.length > 1 ? fracIdx(run, m[1], a) : a;
    if (a >= 0 && b >= 0) for (let i=Math.min(a,b); i<=Math.max(a,b); i++) set.add(i);
  });
  run._shade = {k: run.shade, f: run.fracs, set};
  return set;
}
/* "500 mM imidazole", "1 M NaCl", "0.5 M (NH4)2SO4" -> {c: 500, u: 'mM', name: 'Imidazole'}; molar becomes mM up to 5 M */
const normMolU = u => { const l = String(u || '').toLowerCase(); return l === 'm' ? 'M' : l === 'mm' ? 'mM' : 'µM'; };
const fmtBufComp = s => /^nacl$/i.test(s) ? 'NaCl' : /^kcl$/i.test(s) ? 'KCl' : /^\([a-z0-9()]+\)$/.test(s) ? s.toUpperCase() : s.charAt(0).toUpperCase() + s.slice(1);
function parseBufB(t){ const m = String(t || '').trim().match(/^([\d.]+)\s*(mM|M|[µμu]M)\b\s*(.*)$/i); if (!m || !(+m[1] > 0)) return null;
  let c = +m[1], u = normMolU(m[2]); if (u === 'M' && c <= 5) { c *= 1000; u = 'mM'; }
  const nm = m[3].trim(); return {c, u, name: nm ? fmtBufComp(nm) : 'Buffer B'}; }
/* the salt or imidazole axis: from "Buffer B (axis)" on the card, else from the two buffers' compositions. Buffer A's own level is the floor */
const compsOf = t => { const out = []; String(t || '').replace(/([\d.]+)\s*(mM|M|[µμu]M)\b\s+((?:[A-Za-z]|\([A-Za-z0-9]+\))(?:[\w-]|\([A-Za-z0-9]+\))*)/gi, (m, c, u, n) => { const u0 = normMolU(u); let v = +c; if (u0 === 'M') v *= 1000; else if (u0 === 'µM') v /= 1000; out.push({c: v, name: n.toLowerCase(), raw: n}); return m; }); return out; };
function axisConc(run){
  const A = compsOf(run.mBufA); let bb = parseBufB(run.bufB);
  if (!bb && String(run.mBufB || '').trim()) { const t = String(run.mBufB).trim(), rest = t.replace(/^(buffer\s*)?a\s*(with|\+|plus|containing)\s*/i, '');
    if (rest !== t) bb = parseBufB(rest.split(/,/)[0]);
    else { const B = compsOf(t), d = B.find(b => A.some(a => a.name === b.name && b.c > a.c)) || B.find(b => !A.some(a => a.name === b.name) && /nacl|kcl|imidazole|salt|nh4|so4|ammonium|glycine|arginine/i.test(b.name)); if (d) bb = {c: d.c, u: 'mM', name: fmtBufComp(d.raw || d.name)}; } }
  if (!bb) return null; const bl = bb.name.toLowerCase(), base = A.find(a => a.name === bl || a.name === bl.split(/\s+/)[0]), f = bb.u === 'M' ? 1e-3 : bb.u === 'µM' ? 1e3 : 1, a = base && base.c*f < bb.c ? base.c*f : 0;
  return {a, c: bb.c, u: bb.u, name: bb.name}; }
/* a one-word reading of what the pool is: collected before %B rises (flow-through) or while it is on (elution); typed text wins, "-" hides it */
function poolCaption(run){
  const t = String(run.poolCap || '').trim(); if (t === '-') return ''; if (t) return t;
  if (opt.poolCaps === false || isSec(run) || !shadeSet(run).size || !run.grad || !run.grad.xs || !run.grad.xs.length) return '';
  const bl = poolBlocks(run); if (!bl.length) return ''; const gx = run.grad.xs, gy = run.grad.ys, gmax = arrMax(gy); if (!(gmax > 5)) return '';
  let a = 0, n = 0; for (let k = 0; k < gx.length; k++) if (bl.some(b => gx[k] >= b.a && gx[k] <= b.b)) { a += gy[k]; n++; }
  if (!n) return ''; const m = a/n/gmax; return m < 0.04 ? 'Flow-through' : m > 0.96 ? 'Step elution' : 'Elution';
}
function poolBlocks(run){
  const uv = uvOf(run), set = shadeSet(run), out = [];
  fracSegments(run, uv.xs[uv.xs.length-1]).forEach(sg => { if (!set.has(sg.i) || sg.waste) return; const last = out[out.length-1];
    if (last && sg.a - last.b < 1e-6) last.b = Math.max(last.b, sg.b); else out.push({a: sg.a, b: sg.b}); });
  return out;
}

