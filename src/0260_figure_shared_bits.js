/* ---------- figure: shared bits ---------- */
function decimate(xs, ys, lo, hi, nb){
  let i0 = Math.max(0, lowerBound(xs, lo) - 1), i1 = Math.min(xs.length, lowerBound(xs, hi) + 1);
  const n = i1 - i0, out = [];
  if (n <= nb*2) { for (let i=i0;i<i1;i++) out.push(xs[i], ys[i]); return out; }
  const bs = n/nb;
  for (let b=0;b<nb;b++){
    const a = i0 + Math.floor(b*bs), e = Math.min(i1, i0 + Math.floor((b+1)*bs)); if (e <= a) continue;
    let mi = a, ma = a; for (let i=a;i<e;i++){ if (ys[i] < ys[mi]) mi = i; if (ys[i] > ys[ma]) ma = i; }
    const [p, q] = mi < ma ? [mi, ma] : [ma, mi]; out.push(xs[p], ys[p]); if (q !== p) out.push(xs[q], ys[q]);
  }
  return out;
}
function pathD(xs, ys, lo, hi, nb, px, py){
  const a = decimate(xs, ys, lo, hi, nb); let d = '';
  for (let i=0;i<a.length;i+=2) d += (i ? 'L' : 'M') + r2(px(a[i])) + ' ' + r2(py(a[i+1]));
  return d;
}
function peakApex(xs, ys, x){
  let i = nearestIdx(xs, x); const w = Math.max(2, Math.round(xs.length*0.002));
  let best = i; for (let k=Math.max(0,i-w); k<=Math.min(xs.length-1,i+w); k++) if (ys[k] > ys[best]) best = k;
  return best;
}
/* a label box steps up past the boxes already placed until it is clear. The steps are bounded, and with no clear spot at or below `top` it gets null and is not placed */
function placeLabel(boxes, x1, x2, bot, h, top){
  const hits = b => x1 < b.x2 && x2 > b.x1 && bot - h < b.y2 && bot > b.y1;
  let hb, guard = 0; while ((hb = boxes.find(hits)) && guard++ < 40) bot = hb.y1 - 1;
  if (bot - h < top || boxes.some(hits)) return null;
  boxes.push({x1, x2, y1: bot - h, y2: bot}); return bot;
}
function traceYUnit(t){
  const col = String((t && t.cols && t.cols[t.yc]) || '').trim();
  const isWl = s => /^(?:(?:ex|em)\b.*\bnm|\d+(?:\.\d+)?\s*nm)$/i.test(s);
  const gs = [...col.matchAll(/\(([^()]+)\)|\[([^\[\]]+)\]|\{([^{}]+)\}/g)].map(m => (m[1] || m[2] || m[3] || '').trim().replace(/\s+/g, ' ')).filter(s => s && !isWl(s));
  if (gs.length) return gs[gs.length - 1];
  const tm = col.match(/(?:^|[\s,/])([mµu]?AU|[mµu]?V|RFU|[nµm]?RIU|mS\/cm)$/i);
  if (tm) return tm[1];
  const u = t && t.yu ? String(t.yu).trim().replace(/\s+/g, ' ') : '';
  if (!u || isWl(u)) return '';
  if (t.cols && t.cols.some((c, i) => i !== t.yc && ['(' + u + ')', '[' + u + ']', '{' + u + '}'].some(b => String(c || '').includes(b)))) return '';
  return u;
}
function yLabelText(){
  if (opt.normalize && opt.ylabel === DEF.ylabel) return 'Normalized absorbance';
  if (opt.ylabel === DEF.ylabel) {
    const visList = traces.filter(t => t.visible);
    const units = [], tUnits = visList.map(t => { const u = traceYUnit(t); if (u && !units.includes(u)) units.push(u); return u; });
    const mixUnits = [];
    if (visList.length > 1 && units.length) tUnits.forEach(u => { const tok = u || 'unlabelled'; if (!mixUnits.includes(tok)) mixUnits.push(tok); });
    if (mixUnits.length > 1) {
      const allUv = visList.every((t, i) => {
        const c = String((t && t.cols && t.cols[t.yc]) || '');
        if (/\b(flr|fluor(?:escence)?|ri|refractive|cond(?:uctivity)?|elsd|cad|pressure|temp(?:erature)?)\b/i.test(c)) return false;
        return !!((c && uvWavelengthOf(c)) || (t && t.uvWl && +t.uvWl) || /\b(uv|abs(?:orb(?:ance)?)?|od)\b/i.test(c) || /^[mµu]?au$/i.test(tUnits[i]));
      });
      return `${allUv ? 'Absorbance' : 'Signal'} (${mixUnits.join(' / ')})`;
    }
    const wls = new Set(visList.map(t => (t.cols && uvWavelengthOf(t.cols[t.yc])) || (t.uvWl ? +t.uvWl : 0)).filter(Boolean));
    if (wls.size > 1) return units.length === 1 ? `Absorbance (${units[0]})` : 'Absorbance';
    const vis = visList[0];
    if (vis && vis.cols && vis.cols[vis.yc]) return vis.cols[vis.yc];
  }
  return opt.ylabel;
}
function textW(str, fs){
  const s = String(str == null ? '' : str); if (!s) return 0;
  const f = fs || fontSize(), fam = opt.font === 'Times' ? 0.88 : opt.font === 'Calibri' ? 0.94 : 1;
  let u = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === 'W') u += 0.95;
    else if (c === 'M' || c === '%' || c === '@') u += 0.88;
    else if (c === 'm' || c === 'w' || c === '—' || c === '≈' || c === '±') u += 0.80;
    else if (c >= 'A' && c <= 'Z' && c !== 'I' && c !== 'J') u += 0.68;
    else if ('il1.,:;|!\'` '.includes(c) || c === '\u00a0') u += 0.30;
    else if ('ftjIJ()[]/-–'.includes(c)) u += 0.36;
    else u += 0.56;
  }
  return u * f * fam;
}
function fitPanelTitle(nm, maxW, fs, maxLines, bold){
  const raw = String(nm == null ? '' : nm).trim(); if (!raw) return {lines: [''], tfs: fs, truncated: false};
  const kW = bold ? 1.1 : 1.04, tw = (s, f) => textW(s, f)*kW, capL = maxLines || 3, minF = Math.max(6, Math.min(fs, r2(fs*0.88)));
  const pack = (f, lim) => {
    if (tw(raw, f) <= maxW) return {lines: [raw], ok: true};
    const pcs = [], pushSeg = (s, sp0) => {
      if (tw(s, f) <= maxW) { pcs.push({s, sp: sp0}); return; }
      const cam = s.split(/(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])|(?<=[A-Za-z])(?=\d)|(?<=\d)(?=[A-Za-z])/).filter(Boolean);
      const sub = cam.length > 1 ? cam : [s];
      sub.forEach((u, ui) => {
        const sp1 = ui === 0 ? sp0 : '';
        if (tw(u, f) <= maxW) { pcs.push({s: u, sp: sp1}); return; }
        let rest = u, first = true;
        while (rest) {
          if (tw(rest, f) <= maxW) { pcs.push({s: rest, sp: first ? sp1 : ''}); break; }
          let k = 1; while (k < rest.length && tw(rest.slice(0, k + 1), f) <= maxW) k++;
          pcs.push({s: rest.slice(0, k), sp: first ? sp1 : ''}); rest = rest.slice(k); first = false;
        }
      });
    };
    raw.split(/\s+/).filter(Boolean).forEach((w, wi) => {
      if (tw(w, f) <= maxW) pcs.push({s: w, sp: wi ? ' ' : ''});
      else (w.match(/[^_\-/]+[_\-/]*/g) || [w]).forEach((p, pi) => pushSeg(p, wi && !pi ? ' ' : ''));
    });
    const out = []; let cur = '';
    pcs.forEach(p => {
      const cand = cur ? cur + p.sp + p.s : p.s;
      if (cur && tw(cand, f) > maxW && out.length < lim - 1) { out.push(cur); cur = p.s; }
      else cur = cand;
    });
    if (cur) out.push(cur);
    return {lines: out, ok: out.every(l => tw(l, f) <= maxW)};
  };
  let r = pack(fs, Math.min(2, capL)); if (r.ok) return {lines: r.lines, tfs: fs, truncated: false};
  if (minF < fs) { r = pack(minF, Math.min(2, capL)); if (r.ok) return {lines: r.lines, tfs: minF, truncated: false}; }
  r = pack(minF, capL); if (r.ok) return {lines: r.lines, tfs: minF, truncated: false};
  const clip = s => { if (tw(s, minF) <= maxW) return s; let q = s; while (q.length > 2 && tw(q + '…', minF) > maxW) q = q.slice(0, -1).trim(); return q + '…'; };
  return {lines: r.lines.map(clip), tfs: minF, truncated: true};
}
const DASH_PATS = [null, [4.5, 2.2], [1.4, 2.0], [5.2, 2.0, 1.3, 2.0], [2.6, 1.8]];
function traceDashAttr(idx, lw){
  const pat = opt.dashTraces ? DASH_PATS[idx % DASH_PATS.length] : idx >= 8 ? DASH_PATS[1 + ((idx - 8) % (DASH_PATS.length - 1))] : null;
  if (!pat) return '';
  const k = Math.max(0.75, lw || 0.75);
  return ` stroke-dasharray="${pat.map(v => r2(v * k)).join(' ')}"`;
}
function style(ov){
  ov = ov || {};
  const o = opt, W = ov.wPt || numOr(o.w,3.5)*72, H = ov.hPt || numOr(o.h,2.6)*72, fs = fontSize(), lw = Math.max(0.1, numOr(o.lw,0.75));
  const head = ov.nest ? `<svg x="0" y="0" width="${r2(W)}" height="${r2(H)}" viewBox="0 0 ${r2(W)} ${r2(H)}" font-size="${r2(fs)}" overflow="visible">` : svgHead(W, H);
  return {W, H, fs, lw, aw: Math.max(0.5, Math.min(lw, 1.5*fs/8)), cw: fs*0.56, tl: fs*0.45, tOut: o.ticksOut ? fs*0.45 : 0, head};
}
const ASSAY_PAL = ['#D55E00', '#009E73', '#CC79A7', '#56B4E9', '#E69F00'];
function safeAssayColor(col, idx){
  const c = String(col || '').trim();
  return /^#[0-9a-f]{6}$/i.test(c) && c.toUpperCase() !== '#F0E442' ? c : ASSAY_PAL[(idx || 0) % ASSAY_PAL.length];
}
function assayRawUnitTxt(u){
  const s = String(u || '').trim();
  return !s || s === 'dA/min' ? 'ΔA/min' : s === 'dA/s' ? 'ΔA/s' : s.replace(/^u(?=M)/, 'µ');
}
function assayAxisLabel(yUnit){
  return yUnit === 'U/mg' ? 'Specific activity (U/mg)' : yUnit === 'nkat/mL' ? 'Activity (nkat/mL)' : yUnit === 'rel%' ? 'Relative activity (%)' : yUnit === 'U/mL' ? 'Activity (U/mL)' : yUnit === 'U' ? 'Activity (U)' : `Rate (${yUnit})`;
}
function runHasSecAxis(run){
  if (!run || run.prep) return false;
  const secMode = (run && run.secAxis) || opt.sec;
  if (secMode === 'none') return false;
  const secC = secMode === 'grad' ? run.grad : secMode === 'cond' ? run.cond : null;
  if (!secC || !secC.xs || secC.xs.length < 2) return false;
  if (run.secAxis) return true;
  const ys = secC.ys.slice().sort((p, q) => p - q), lo = ys[Math.floor(ys.length*0.02)], hi = ys[Math.floor(ys.length*0.98)];
  return !(secMode === 'grad' ? hi - lo < 0.5 : hi - lo < 0.03*Math.max(1e-9, Math.abs(ys[ys.length >> 1])));
}
function assayEntryMgMl(e, a, run, x){
  const mode = (a && a.mode) || 'steps', noAuto = !!(e && e.protSource === 'none');
  const rawLen = a && Array.isArray(a.entries) && a.entries.length ? a.entries.length : 1;
  const kda = assayNum(e && e.mwKda) ?? assayNum(a && a.protocol && a.protocol.mwKda) ?? assayStepMwKda((e && e.stepRef) || (a && (a.stepId || a.runId)) || '');
  const pm = assayOverrideMgMl(e && e.protMgMl, kda) ?? (!noAuto && (mode !== 'steps' || rawLen === 1) ? assayOverrideMgMl(a && a.proteinOverride, kda) : null);
  if (pm != null && pm > 0) return pm;
  const sp = !noAuto && e && e.stepRef ? assayStepProt(e.stepRef) : null;
  const vMl = assayNum(e && e.volMl) ?? (sp && sp.volMl);
  const totMg = assayNum(e && e.protTotalMg);
  if (totMg != null && totMg > 0 && vMl > 0) return totMg/vMl;
  if (sp) {
    if (sp.mgMl > 0) return sp.mgMl;
    if (sp.mg > 0 && vMl > 0) return sp.mg/vMl;
  }
  if (!noAuto && mode === 'fractions' && run && !run.prep) {
    if (x != null) {
      const uv = uvOf(run);
      if (uv && uv.xs.length) {
        const k = nearestIdx(uv.xs, x), mAU = uv.ys[k], ep = ndEpsFor(run.id);
        if (mAU > 0.5 && ep && ep.e > 0) { const pathCm = effPathMm(run)/10; return (mAU/1000)/(pathCm*ep.e); }
      }
    }
    const nd = ndForRun(run); if (nd && nd.mgml > 0) return nd.mgml;
    const pr = poolRows(run); if (pr && pr.conc > 0) return pr.conc;
    if (pr && pr.mg > 0 && (pr.measVol > 0 || pr.volMl > 0)) return pr.mg/(pr.measVol > 0 ? pr.measVol : pr.volMl);
  }
  if (mode === 'kinetics' && assayNum(a.fit && a.fit.enzConc_uM) > 0) {
    const mw = kda ?? assayStepMwKda('final');
    if (mw > 0) {
      const pr = a.protocol || {}, rv = assayNum(pr.rxnVolMl), ev = assayNum(pr.enzVolMl);
      /* [E] is in the assay; rates converted by Beer-Lambert are per mL of the enzyme added, so the mg/mL they are divided by is the enzyme added's (#2044) */
      const toStock = rv > 0 && ev > 0 && assayNum(pr.eps_mM) > 0 ? rv/ev : 1;
      return (+a.fit.enzConc_uM)*mw/1000*toStock;
    }
  }
  return null;
}
function assayEntryRelProt(e, a, run, mgMl){
  if (!(mgMl > 0)) return 0;
  const eSd = assayNum(e && (e.protSd ?? e.protMgMlSd ?? e.concSd));
  if (eSd != null && eSd >= 0) return eSd / mgMl;
  const hasExplicit = assayNum(e && e.protMgMl) != null || assayNum(e && e.protTotalMg) != null;
  if (!hasExplicit && !(e && e.protSource === 'none')) {
    const ov = a && a.proteinOverride && typeof a.proteinOverride === 'object' ? a.proteinOverride : null;
    if (ov && assayNum(ov.concSd) != null && +ov.concSd >= 0) return +ov.concSd / mgMl;
    if (e && e.stepRef) { const sp = assayStepProt(e.stepRef); if (sp && sp.mgMlSd != null && sp.mgMlSd >= 0) return sp.mgMlSd / mgMl; }
    if (run && !run.prep) { const nd = ndForRun(run), st = nd && (nd.fmg != null ? nd.F : (nd.P || nd.F)); if (st && st.sd != null && st.sd >= 0) return st.sd / mgMl; }
  }
  const cv = assayNum(e && e.protCvPct) ?? assayNum(a && a.protocol && a.protocol.protCvPct) ?? assayNum(a && a.protCvPct);
  return cv > 0 ? cv / 100 : 0;
}
function assaySeriesData(a, run){
  if (!a || typeof a !== 'object') return null;
  const disp = Object.assign({}, ASSAY_DISPLAY_DEF, a.display || {});
  const wantUnit = ['U/mL', 'U/mg', 'nkat/mL', 'rel%'].includes(disp.yUnit) ? disp.yUnit : 'U/mL';
  const showErr = ['sd', 'sem', 'points'].includes(disp.showErr) ? disp.showErr : 'sd';
  const placement = ['track', 'overlay', 'panel'].includes(disp.placement) ? disp.placement : (a.mode === 'fractions' ? 'track' : 'panel');
  const color = opt.palette === 'gray' ? '#333333' : safeAssayColor(disp.color, Math.max(0, assays.indexOf(a)));
  const mode = a.mode || 'steps';
  const rawEntries = Array.isArray(a.entries) && a.entries.length ? a.entries
    : (Array.isArray(a.replicates) && a.replicates.length ? [assayLegacyUpgrade(a)] : []);
  const stepRows = mode === 'steps' ? assayStepSummary(a) : null;
  const rawItems = [];
  let needProt = false;
  rawEntries.forEach((e, i) => {
    if (!e || e.excluded) return;
    const rc = assayRate(e, a); if (!rc) return;
    const sr = stepRows ? stepRows[i] : null;
    let x = null, xLabel = '', matched = true, fracIdxVal = -1;
    if (mode === 'fractions') {
      const fm = assayFracMatch(run, e);
      matched = fm.matched; fracIdxVal = fm.idx;
      x = fm.x != null ? fm.x : (run ? null : i + 1);
      xLabel = String(e.fracLabel || (i + 1));
    } else if (mode === 'kinetics') {
      x = assayNum(e.conc ?? e.x); xLabel = x != null ? String(x) : '';
    } else if (mode === 'profile') {
      x = assayNum(e.xNum); xLabel = String(e.xLabel || (x != null ? x : i + 1));
    } else {
      x = i; xLabel = String((sr && sr.label) || e.name || e.stepRef || `Step ${i + 1}`);
    }
    const mgMl = sr ? (sr.protMgMl > 0 ? sr.protMgMl : (sr.protMg > 0 && sr.volMl > 0 ? sr.protMg/sr.volMl : null)) : assayEntryMgMl(e, a, run, x);
    const effUPerMl = sr && sr.uPerMl != null ? sr.uPerMl : rc.uPerMl;
    const conv = effUPerMl != null || (rc.sa != null && rc.rawUnit === 'U/mg') || !!(sr && sr.sa != null);
    const ptsU = rc.vals.map(v => (v - rc.blankMean)*rc.fRate*(rc.sign || 1));
    const baseU = effUPerMl != null ? effUPerMl : rc.rate;
    const sdU = effUPerMl != null ? (sr && sr.uPerMl != null ? sr.sdUPerMl : rc.sdUPerMl) : rc.sdRate;
    const semU = effUPerMl != null ? (sr && sr.uPerMl != null ? sr.semUPerMl : rc.semUPerMl) : rc.semRate;
    if (sr && wantUnit === 'U/mg') {
      if (sr.sa != null) {
        const ptScale = rc.uPerMl != null && rc.uPerMl !== 0 ? sr.sa/rc.uPerMl : (rc.rate !== 0 ? sr.sa/rc.rate : 1);
        const semSa = sr.sdSa != null && rc.n > 1 ? sr.sdSa/Math.sqrt(rc.n) : sr.sdSa;
        rawItems.push({x, xLabel, y: sr.sa, sd: sr.sdSa, sem: semSa, pts: ptsU.map(v => v*ptScale), n: rc.n, idx: i, fracIdx: fracIdxVal, matched, mul: ptScale, conv: true, protOk: true, rawUnit: rc.rawUnit, series: String(e.series || '')});
        return;
      }
      if (conv) needProt = true;
    }
    let mul = 1, useProt = false, protOk = true;
    /* skip U/mL -> nkat/mL or U/mg conversions when rates were never converted from their raw unit (#2214) */
    if (conv) {
      if (wantUnit === 'nkat/mL') {
        if (rc.rawUnit === 'U/mg') { if (mgMl > 0) { mul = mgMl*KAT_PER_U; useProt = true; } else { needProt = true; protOk = false; } }
        else mul = KAT_PER_U;
      } else if (wantUnit === 'U/mg') {
        if (rc.sa != null && rc.rawUnit === 'U/mg') mul = 1;
        else if (mgMl > 0) { mul = 1/mgMl; useProt = true; }
        else { needProt = true; protOk = false; }
      } else if (wantUnit === 'U/mL' && rc.rawUnit === 'U/mg') {
        if (mgMl > 0) { mul = mgMl; useProt = true; }
        else { needProt = true; protOk = false; }
      }
    }
    const relProt = useProt ? assayEntryRelProt(e, a, run, mgMl) : 0;
    const y = baseU*mul;
    const sd = sdU != null ? Math.hypot(sdU*mul, relProt > 0 ? y*relProt : 0) : null;
    const sem = semU != null ? Math.hypot(semU*mul, relProt > 0 ? y*relProt : 0) : null;
    const pts = ptsU.map(v => v*mul);
    rawItems.push({x, xLabel, y, sd, sem, pts, n: rc.n, idx: i, fracIdx: fracIdxVal, matched, mul, conv, protOk, rawUnit: rc.rawUnit, series: String(e.series || '')});
  });
  const wantsProt = wantUnit === 'U/mg' || rawItems.some(q => q.conv && q.rawUnit === 'U/mg' && (wantUnit === 'U/mL' || wantUnit === 'nkat/mL'));
  const anyProtOk = rawItems.some(q => q.protOk);
  const items = wantsProt && needProt && anyProtOk ? rawItems.filter(q => q.protOk) : rawItems;
  const protNote = needProt ? 'needs protein concentration / MW' : '';
  let flipped = false;
  if (mode === 'kinetics' && items.length) {
    const sKeys = [];
    items.forEach(q => { const k = String(q.series || '').trim(); if (!sKeys.includes(k)) sKeys.push(k); });
    if (sKeys.length >= 2) {
      sKeys.forEach(k => {
        const gf = fitAssayKinetics(a, {series: k});
        if (gf && gf.flipped) { flipped = true; items.forEach(q => { if (String(q.series || '').trim() === k) { q.y = -q.y; q.pts = q.pts.map(v => -v); } }); }
      });
    } else {
      const f = fitAssayKinetics(a);
      if (f && f.flipped) { flipped = true; items.forEach(q => { q.y = -q.y; q.pts = q.pts.map(v => -v); }); }
    }
  }
  const anyConv = items.some(q => q.conv);
  const yUnit = wantUnit === 'rel%' ? 'rel%' : (!anyConv && items.length ? assayRawUnitTxt(items[0].rawUnit) : (wantsProt && !anyProtOk && items.length ? (items[0].rawUnit === 'U/mg' ? 'U/mg' : 'U/mL') : wantUnit));
  const yLabel = assayAxisLabel(yUnit);
  let fitScale = 1;
  if (yUnit === 'rel%') {
    const peak = Math.max(0, ...items.map(q => Math.abs(q.y)));
    const k = peak > 0 ? 100/peak : 1;
    fitScale = k;
    items.forEach(q => { q.y *= k; if (q.sd != null) q.sd *= k; if (q.sem != null) q.sem *= k; q.pts = q.pts.map(v => v*k); });
  }
  items.forEach(q => { q.err = showErr === 'sem' ? q.sem : showErr === 'sd' ? q.sd : null; });
  return {disp, mode, color, yUnit, yLabel, showErr, placement, items, fitScale, flipped, protNote};
}
function assayErrNote(pts, showErr){
  if (showErr !== 'sd' && showErr !== 'sem') return '';
  const ep = (pts || []).filter(q => q && q.err != null && q.err > 0);
  if (!ep.length) return '';
  const ns = [...new Set(ep.map(q => q.n).filter(n => n > 1))].sort((a, b) => a - b);
  const nPart = ns.length === 1 ? ` (n = ${ns[0]})` : ns.length > 1 ? ` (n = ${ns[0]}–${ns[ns.length - 1]})` : '';
  return `Mean ± ${showErr.toUpperCase()}${nPart}`;
}
function drawAssayGlyph(s, X, Y, r, shape, fill, stroke, sw, cls){
  const cAttr = cls ? ` class="${cls}"` : '';
  if (shape === 'rect') {
    const d = r*0.88;
    s.push(`<rect${cAttr} x="${r2(X - d)}" y="${r2(Y - d)}" width="${r2(d*2)}" height="${r2(d*2)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
  } else if (shape === 'tri') {
    s.push(`<polygon${cAttr} points="${r2(X)},${r2(Y - r*1.12)} ${r2(X + r*1.02)},${r2(Y + r*0.78)} ${r2(X - r*1.02)},${r2(Y + r*0.78)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
  } else {
    s.push(`<circle${cAttr} cx="${r2(X)}" cy="${r2(Y)}" r="${r2(r)}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"/>`);
  }
}
function drawAssayPointErr(s, X, Y, q, py, showErr, color, lw, fs, shape, ptCls){
  const cls = ptCls || 'assay-pt';
  if (showErr === 'points') {
    if (q.pts.length) {
      s.push(`<g class="assay-reps">`);
      q.pts.forEach(v => s.push(`<circle class="assay-rep" cx="${r2(X)}" cy="${r2(py(v))}" r="${r2(Math.max(1.4, fs*0.22))}" fill="${color}" fill-opacity="0.48" stroke="none"/>`));
      s.push(`</g>`);
    }
    drawAssayGlyph(s, X, Y, Math.max(1.8, fs*0.28), shape, '#ffffff', color, r2(lw), cls);
    return;
  }
  if (q.err != null && q.err > 0) {
    const yHi = py(q.y + q.err), yLo = py(q.y - q.err), cap = Math.max(1.8, fs*0.28);
    s.push(`<g class="assay-err" data-err="${esc(showErr)}" stroke="${color}" stroke-width="${r2(Math.max(0.5, lw*0.85))}"><line x1="${r2(X)}" y1="${r2(yHi)}" x2="${r2(X)}" y2="${r2(yLo)}"/><line x1="${r2(X - cap)}" y1="${r2(yHi)}" x2="${r2(X + cap)}" y2="${r2(yHi)}"/><line x1="${r2(X - cap)}" y1="${r2(yLo)}" x2="${r2(X + cap)}" y2="${r2(yLo)}"/></g>`);
  }
  drawAssayGlyph(s, X, Y, Math.max(1.8, fs*0.3), shape, color, '#ffffff', '0.4', cls);
}
function buildStandardAssaySVG(assay, ov){
  ov = ov || {};
  const std = assayStandardCalc(assay);
  if (!std) return {svg: null, geo: null};
  const disp = Object.assign({}, ASSAY_DISPLAY_DEF, assay.display || {});
  const showErr = ['sd', 'sem', 'points'].includes(disp.showErr) ? disp.showErr : 'sd';
  const S = style(ov), {W, H, fs, lw, aw, cw, tl, tOut} = S, o = opt;
  const stdColor = o.palette === 'gray' ? '#333333' : safeAssayColor(disp.color, Math.max(0, assays.indexOf(assay)));
  const smpColor = o.palette === 'gray' ? '#666666' : (stdColor.toUpperCase() === '#0072B2' ? '#009E73' : '#0072B2');
  const aTitle = !ov.nest && o.runTitle && String(assay.name || '').trim() ? fitPanelTitle(assay.name, Math.max(fs*4, W - fs*0.9), fs, 2, true) : null;
  const titleH = aTitle ? (aTitle.lines.length > 1 ? fs*2.65 : fs*1.5) : 0;
  const stdPts = std.standards.filter(r => !r.excluded && r.concStd != null && r.netMean != null).map(r => ({
    x: r.concStd, y: r.netMean, err: showErr === 'sem' ? r.netSem : showErr === 'sd' ? r.netSd : null, pts: r.netVals, n: r.n
  }));
  const fit = std.fit;
  const maxStdX = stdPts.length ? Math.max(...stdPts.map(q => q.x)) : 1;
  const smpPts = fit ? std.samples.filter(s => !s.excluded && s.wellConc != null && isFinite(s.wellConc) && s.netMean != null && s.wellConc >= -0.25 * Math.max(1, maxStdX) && s.wellConc <= 1.35 * Math.max(1e-9, maxStdX)).map(s => ({
    x: s.wellConc, y: s.netMean, err: showErr === 'sem' ? s.netSem : showErr === 'sd' ? s.netSd : null, pts: s.netVals, n: s.n, name: s.name, out: s.outOfRange
  })) : [];
  const allPts = stdPts.concat(smpPts);
  const xlab = `Concentration (${std.concUnit})`, ylab = std.signalLabel || 'Net absorbance';
  const errNote = assayErrNote(allPts, showErr);
  const legF = fs*0.72, errF = Math.max(5.2, fs*0.7);
  const topOverlayPts = (smpPts.length ? 2*legF*1.28 + 2 : 0) + (errNote ? errF*1.28 + 2 : 0);
  const mT = Math.max(fs*0.75, 5) + titleH, mB = tOut + 3 + fs + 4 + fs*1.25;
  const T = mT, B = Math.max(T + 24, H - mB), plotH = Math.max(12, B - T);
  let xlo = 0, xhi = 1;
  if (allPts.length) {
    const xs = allPts.map(q => q.x);
    xlo = Math.min(0, ...xs); xhi = Math.max(...xs);
    const xPad = (xhi - xlo)*0.06 || 1;
    if (xlo < 0) xlo -= xPad;
    xhi += xPad;
  }
  const allLow = allPts.length ? allPts.flatMap(q => showErr === 'points' && q.pts.length ? q.pts : [q.y - (q.err || 0)]) : [0];
  const allHigh = allPts.length ? allPts.flatMap(q => showErr === 'points' && q.pts.length ? q.pts : [q.y + (q.err || 0)]) : [1];
  const cLo = fit ? Math.min(0, fit.xMin) : xlo, cHi = fit ? fit.xMax : xhi;
  if (fit && stdPts.length) {
    for (let j = 0; j <= 80; j++) { const xx = cLo + (cHi - cLo)*j/80, yy = fit.predict(xx); if (isFinite(yy)) { allLow.push(yy); allHigh.push(yy); } }
  }
  const yMin0 = Math.min(0, ...allLow), yMax0 = Math.max(0, ...allHigh), ySpan = (yMax0 - yMin0) || 1;
  const y0 = yMin0 < 0 ? yMin0 - ySpan*0.06 : 0;
  const headFrac = topOverlayPts > 0 ? Math.min(0.42, (topOverlayPts + 4)/Math.max(24, plotH)) : 0;
  const y1 = yMax0 + ySpan*Math.max(0.14, headFrac/(1 - headFrac));
  let yt = ticks(y0, y1, Math.max(3, Math.round(plotH/72*2)));
  yt = fitTicks(yt, y0, y1, 4, plotH, 0, fs*1.25);
  const ytl = yt.v.map(v => tkf(v, yt.dec));
  const ytf = Math.min(fs, Math.max(5.5, (plotH - 4)/Math.max(1, ylab.length*0.6)));
  const mL = tOut + 3 + Math.max(2, ...ytl.map(t => t.length))*cw + 5 + fs*1.25, mR = Math.max(fs*1.0, 8);
  const L = mL, R = Math.max(L + 24, W - mR);
  const px = x => L + (x - xlo)/(xhi - xlo)*(R - L), py = y => B - (y - y0)/(y1 - y0)*(B - T);
  const s = [S.head];
  if (o.bg && !ov.nest) s.push(`<rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>`);
  if (!stdPts.length) {
    s.push(`<text x="${r2((L + R)/2)}" y="${r2((T + B)/2)}" text-anchor="middle" font-size="${r2(fs*0.85)}" fill="#777777">No standard curve data</text></svg>`);
    return {svg: s.join(''), geo: {L, R, T, B, W, H, prep: ov.nest ? 'assay' : undefined, assay: true, used: H, fracC: [], nFr: 0}};
  }
  const xt = fitTicks(ticks(xlo, xhi, Math.max(3, Math.round((R - L)/72*2))), xlo, xhi, Math.max(3, Math.round((R - L)/72*2)), R - L, cw, fs);
  s.push(`<g class="assay-panel-plot assay-std-plot" data-assay-id="${esc(assay.id)}">`);
  if (fit) {
    let d = '';
    for (let j = 0; j <= 100; j++) { const xx = cLo + (cHi - cLo)*j/100, yy = fit.predict(xx); d += (j ? 'L' : 'M') + r2(px(xx)) + ' ' + r2(py(yy)); }
    s.push(`<path class="assay-fit-curve" d="${d}" fill="none" stroke="${stdColor}" stroke-width="${r2(lw*1.15)}" stroke-linejoin="round"/>`);
  }
  stdPts.forEach(q => drawAssayPointErr(s, px(q.x), py(q.y), q, py, showErr, stdColor, lw, fs, 'circle', 'assay-pt assay-std-pt'));
  smpPts.forEach(q => drawAssayPointErr(s, px(q.x), py(q.y), q, py, showErr, smpColor, lw, fs, 'rect', 'assay-pt assay-sample-pt'));
  if (fit) {
    const kf = fs*0.74, lines = [stdEqTxt(fit), fit.r2 != null ? `R² = ${fmt(fit.r2, 4)}` : '', fit.rmse != null ? `RMSE = ${stdCoeffTxt(fit.rmse)}` : ''].filter(Boolean);
    const topY = T + kf + topOverlayPts, botY = Math.max(topY, B - fs*0.4 - (lines.length - 1)*kf*1.2);
    const bw = Math.max(...lines.map(ln => textW(ln, kf))), pad = Math.max(1.8, fs*0.3) + 1.5;
    const obs = allPts.map(q => [px(q.x), py(q.y + (q.err || 0)), py(q.y - (q.err || 0))]), crv = [];
    for (let j = 0; j <= 50; j++) { const xx = cLo + (cHi - cLo)*j/50; crv.push([px(xx), py(fit.predict(xx))]); }
    const cands = [[R - fs*0.35, botY, 'end'], [L + fs*0.35, topY, 'start'], [R - fs*0.35, topY, 'end'], [L + fs*0.35, botY, 'start']];
    const cost = ([x, y, a]) => { const x0 = (a === 'end' ? x - bw : x) - pad, x1 = (a === 'end' ? x : x + bw) + pad, y0c = y - kf*0.8 - pad, y1c = y + (lines.length - 1)*kf*1.2 + kf*0.25 + pad;
      return obs.filter(([ox, oa, ob]) => ox >= x0 && ox <= x1 && Math.min(oa, ob) <= y1c && Math.max(oa, ob) >= y0c).length*100 + crv.filter(([cx, cy]) => cx >= x0 && cx <= x1 && cy >= y0c && cy <= y1c).length; };
    let best = cands[0], bc = cost(best);
    cands.slice(1).forEach(c => { const k = cost(c); if (k < bc) { best = c; bc = k; } });
    lines.forEach((ln, li) => s.push(`<text x="${r2(best[0])}" y="${r2(best[1] + li*kf*1.2)}" text-anchor="${best[2]}" font-size="${r2(kf)}" fill="#333333">${esc(ln)}</text>`));
  }
  let curLy = T + legF*0.95;
  if (smpPts.length) {
    s.push(`<g class="assay-series-legend">`);
    [['Standards', stdColor, 'circle', true], ['Samples (in-well)', smpColor, 'rect', false]].forEach(([lbl, col, sh, hasLine]) => {
      const gx0 = L + fs*0.35, gx1 = L + fs*1.45, gy = curLy - legF*0.32;
      if (hasLine) s.push(`<line x1="${r2(gx0)}" y1="${r2(gy)}" x2="${r2(gx1)}" y2="${r2(gy)}" stroke="${col}" stroke-width="${r2(lw)}"/>`);
      drawAssayGlyph(s, (gx0 + gx1)/2, gy, Math.max(1.6, legF*0.34), sh, col, '#ffffff', '0.35', 'assay-leg-pt');
      s.push(`<text class="assay-legend-item" x="${r2(gx1 + fs*0.35)}" y="${r2(curLy)}" font-size="${r2(legF)}" fill="#222222">${esc(lbl)}</text>`);
      curLy += legF*1.28;
    });
    if (errNote) s.push(`<text class="assay-err-def" x="${r2(L + fs*0.35)}" y="${r2(curLy)}" font-size="${r2(errF)}" fill="#555555">${esc(errNote)}</text>`);
    s.push(`</g>`);
  } else if (errNote) {
    s.push(`<text class="assay-err-def" x="${r2(L + fs*0.35)}" y="${r2(T + errF*0.95)}" font-size="${r2(errF)}" fill="#555555">${esc(errNote)}</text>`);
  }
  s.push(`</g>`);
  const dir = o.ticksOut ? 1 : -1;
  s.push(`<g stroke="#000000" stroke-width="${r2(aw)}" fill="none" stroke-linecap="square">`);
  if (o.frame) s.push(`<rect x="${r2(L)}" y="${r2(T)}" width="${r2(R - L)}" height="${r2(B - T)}"/>`);
  else s.push(`<line x1="${r2(L)}" y1="${r2(B)}" x2="${r2(R)}" y2="${r2(B)}"/><line x1="${r2(L)}" y1="${r2(T)}" x2="${r2(L)}" y2="${r2(B)}"/>`);
  xt.v.forEach(v => s.push(`<line x1="${r2(px(v))}" y1="${r2(B)}" x2="${r2(px(v))}" y2="${r2(B + dir*tl)}"/>`));
  yt.v.forEach(v => s.push(`<line x1="${r2(L)}" y1="${r2(py(v))}" x2="${r2(L - dir*tl)}" y2="${r2(py(v))}"/>`));
  s.push(`</g><g fill="#000000">`);
  const xly = B + tOut + 3 + fs*0.78;
  let xLast = -Infinity;
  xt.v.forEach(v => { const t = tkf(v, xt.dec), hw = t.length*cw/2, x = Math.max(hw + 1, Math.min(W - hw - 1, px(v))); if (x - hw < xLast + 2) return; xLast = x + hw; s.push(`<text x="${r2(x)}" y="${r2(xly)}" text-anchor="middle">${t}</text>`); });
  s.push(`<text x="${r2((L + R)/2)}" y="${r2(xly + 4 + fs*1.15)}" text-anchor="middle">${esc(xlab)}</text>`);
  yt.v.forEach((v, i) => s.push(`<text x="${r2(L - tOut - 3)}" y="${r2(py(v) + fs*0.35)}" text-anchor="end">${ytl[i]}</text>`));
  s.push(`<text transform="translate(${r2(fs*0.88)} ${r2((T + B)/2)}) rotate(-90)" text-anchor="middle" font-size="${r2(ytf)}" fill="${o.palette === 'gray' ? '#333333' : stdColor}">${esc(ylab)}</text>`);
  if (aTitle) { const mw = Math.max(...aTitle.lines.map(l => textW(l, aTitle.tfs)*1.1)), tx = Math.max(fs*0.4, Math.min(L, W - fs*0.45 - mw)), tfa = aTitle.tfs < fs ? ` font-size="${r2(aTitle.tfs)}"` : '';
    aTitle.lines.forEach((l, li) => s.push(`<text x="${r2(tx)}" y="${r2(fs*1.05 + li*aTitle.tfs*1.15)}" font-weight="bold"${tfa}>${esc(l)}</text>`)); }
  s.push(`</g></svg>`);
  return {svg: s.join(''), geo: {L, R, T, B, W, H, prep: ov.nest ? 'assay' : undefined, assay: true, used: H, fracC: [], nFr: 0}};
}
function buildAssaySVG(assay, ov){
  if (assay && assay.mode === 'standard') return buildStandardAssaySVG(assay, ov);
  ov = ov || {};
  const linkedRun = assay && assay.runId ? runs.find(r => r.id === assay.runId) : null;
  const ser = assaySeriesData(assay, linkedRun);
  if (!ser) return {svg: null, geo: null};
  const S = style(ov), {W, H, fs, lw, aw, cw, tl, tOut} = S, o = opt;
  const mode = ser.mode, pts = ser.items.filter(q => mode === 'kinetics' ? q.x != null && isFinite(q.x) : (mode === 'fractions' && linkedRun ? q.x != null : true));
  const aTitle = !ov.nest && o.runTitle && String(assay.name || '').trim() ? fitPanelTitle(assay.name, Math.max(fs*4, W - fs*0.9), fs, 2, true) : null;
  const titleH = aTitle ? (aTitle.lines.length > 1 ? fs*2.65 : fs*1.5) : 0;
  const numX = mode === 'kinetics' || (mode === 'fractions' && linkedRun && pts.some(q => q.x != null)) || (mode === 'profile' && pts.length > 1 && pts.every(q => q.x != null && isFinite(q.x)));
  const prot = assay.protocol || {};
  const cUnit = concUnitTxt(assayConcUnit(assay)), vUnitTxt = ser.yUnit === 'rel%' ? '%' : ser.yUnit;
  const xlab = mode === 'kinetics' ? (prot.substrate && String(prot.substrate).length <= 18 ? `${prot.substrate} (${cUnit})` : `[S] (${cUnit})`)
    : mode === 'fractions' ? (linkedRun ? runXLabel(linkedRun) : 'Fraction')
    : mode === 'profile' ? ((assay.entries && assay.entries[0] && ({pH: 'pH', temp: 'Temperature (°C)', substrate: 'Substrate', additive: 'Condition'})[assay.entries[0].group]) || 'Condition')
    : 'Purification step';
  const series = [];
  pts.forEach(q => { const key = String(q.series || '').trim(); if (!series.some(s => s.key === key)) series.push({key, name: key || '(unlabelled)'}); });
  const isMulti = series.length >= 2, shapes = ['circle', 'rect', 'tri'], gPal = o.palette === 'gray' ? PAL.gray : PAL.okabe;
  const groups = isMulti ? series.map((s, si) => {
    const gPts = pts.filter(q => String(q.series || '').trim() === s.key);
    const gScale = ser.fitScale;
    const gFit = mode === 'kinetics' ? fitAssayKinetics(assay, ser.yUnit === 'rel%' ? {series: s.key} : {series: s.key, yUnit: ser.yUnit}) : null;
    return {name: s.name, color: gPal[si % gPal.length], shape: shapes[si % shapes.length], pts: gPts, scale: gScale, fit: gFit};
  }) : null;
  const errNote = assayErrNote(pts, ser.showErr), flipNote = [ser.flipped ? '|rate| plotted (falling signal)' : '', ser.protNote || ''].filter(Boolean).join(' · ');
  const allLow = pts.length ? pts.flatMap(q => ser.showErr === 'points' && q.pts.length ? q.pts : [q.y - (q.err || 0)]) : [0];
  const allHigh = pts.length ? pts.flatMap(q => ser.showErr === 'points' && q.pts.length ? q.pts : [q.y + (q.err || 0)]) : [1];
  const fit = !isMulti && mode === 'kinetics' ? fitAssayKinetics(assay, ser.yUnit === 'rel%' ? undefined : {yUnit: ser.yUnit}) : null;
  let xlo = 0, xhi = 1, lLo = 0, lHi = 1;
  const posXs = mode === 'kinetics' ? pts.map(q => q.x).filter(x => x > 0) : [];
  const useLogX = !!(numX && mode === 'kinetics' && ser.disp && ser.disp.logX && posXs.length >= 2);
  if (pts.length && useLogX) {
    const rawLMin = Math.log10(Math.min(...posXs)), rawLMax = Math.log10(Math.max(...posXs));
    const eMin = Math.floor(rawLMin + 1e-9), eMax = Math.ceil(rawLMax - 1e-9);
    const pad = Math.max(0.08, (Math.max(eMax, rawLMax) - Math.min(eMin, rawLMin))*0.05);
    lLo = Math.min(eMin, rawLMin) - pad; lHi = Math.max(eMax, rawLMax) + pad;
    if (!(lHi > lLo)) { lLo -= 0.5; lHi += 0.5; }
    xlo = Math.pow(10, lLo); xhi = Math.pow(10, lHi);
  } else if (pts.length && numX) {
    const xs = pts.map(q => q.x);
    xlo = mode === 'kinetics' ? 0 : Math.min(...xs);
    xhi = Math.max(...xs);
    const pad = (xhi - xlo)*0.06 || 1;
    if (mode !== 'kinetics') xlo -= pad;
    xhi += pad;
  }
  const sampleFit = (fObj, sc) => { for (let j = 0; j <= 120; j++) { const xx = useLogX ? Math.pow(10, lLo + (lHi - lLo)*j/120) : xlo + (xhi - xlo)*j/120, yy = fObj.predict(xx)*sc; if (isFinite(yy)) allHigh.push(yy); } };
  if (isMulti && mode === 'kinetics' && pts.length) groups.forEach(g => { if (g.fit) sampleFit(g.fit, g.scale); });
  else if (fit && pts.length) sampleFit(fit, ser.fitScale);
  const maxCatLen = !numX && pts.length ? Math.max(...pts.map(q => q.xLabel.length)) : 0;
  const rotCat = !numX && pts.length > 3 && maxCatLen > 5;
  /* a rotated label hangs (width + descent)·sin 45° below the axis; the title sits fs·1.18 + 4 lower than an unrotated label, so the
     old guess (capped at 3.2·fs) is kept and only raised when a long, wide label needs more (#2244) */
  const rotNeed = rotCat ? Math.max(...pts.map(q => { const l = q.xLabel.length > 12 ? q.xLabel.slice(0, 11) + '…' : q.xLabel; return (textW(l, fs*0.78) + fs*0.2)*Math.SQRT1_2; })) - fs*1.18 + 2 : 0;
  const catExtra = rotCat ? Math.max(Math.min(fs*3.2, maxCatLen*fs*0.42), rotNeed) : 0;
  const mT = Math.max(fs*0.75, 5) + titleH, mB = tOut + 3 + fs + catExtra + 4 + fs*1.25;
  const T = mT, B = Math.max(T + 24, H - mB), plotH = Math.max(12, B - T);
  const legF = fs*0.72, errF = Math.max(5.2, fs*0.7);
  const topOverlayPts = (isMulti ? groups.length*legF*1.28 + 2 : 0) + (errNote ? errF*1.28 + 2 : 0) + (flipNote ? errF*1.28 + 2 : 0);
  const yMin0 = Math.min(0, ...allLow), yMax0 = Math.max(0, ...allHigh), ySpan = (yMax0 - yMin0) || 1;
  const y0 = yMin0 < 0 ? yMin0 - ySpan*0.06 : 0;
  const headFrac = topOverlayPts > 0 ? Math.min(0.42, (topOverlayPts + 4)/Math.max(24, plotH)) : 0;
  const y1 = yMax0 + ySpan*Math.max(0.14, headFrac/(1 - headFrac));
  let yt = ticks(y0, y1, Math.max(3, Math.round(plotH/72*2)));
  yt = fitTicks(yt, y0, y1, 4, plotH, 0, fs*1.25);
  const ytl = yt.v.map(v => tkf(v, yt.dec));
  const ytf = Math.min(fs, Math.max(5.5, (plotH - 4)/Math.max(1, ser.yLabel.length*0.6)));
  const mL = tOut + 3 + Math.max(2, ...ytl.map(s => s.length))*cw + 5 + fs*1.25, mR = Math.max(fs*1.0, 8);
  const L = mL, R = Math.max(L + 24, W - mR);
  const py = y => B - (y - y0)/(y1 - y0)*(B - T);
  const s = [S.head];
  if (o.bg && !ov.nest) s.push(`<rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>`);
  if (!pts.length) {
    s.push(`<text x="${r2((L + R)/2)}" y="${r2((T + B)/2)}" text-anchor="middle" font-size="${r2(fs*0.85)}" fill="#777777">No activity data points</text></svg>`);
    return {svg: s.join(''), geo: {L, R, T, B, W, H, prep: ov.nest ? 'assay' : undefined, assay: true, used: H, fracC: [], nFr: 0}};
  }
  let xt = null, logTicks = null, px = x => L + (x - xlo)/(xhi - xlo)*(R - L), catLabels = null;
  if (useLogX) {
    px = x => L + (Math.log10(Math.max(xlo, x)) - lLo)/(lHi - lLo)*(R - L);
    const exps = []; for (let e = Math.ceil(lLo - 1e-9); e <= Math.floor(lHi + 1e-9); e++) exps.push(e);
    const stepE = Math.max(1, Math.ceil(exps.length / Math.max(2, Math.floor((R - L)/(cw*5 + fs)))));
    logTicks = exps.filter((_, i) => i % stepE === 0).map(e => ({v: Math.pow(10, e), lbl: e >= -4 && e <= 4 ? String(+Math.pow(10, e).toPrecision(1)) : `10^${e}`}));
  } else if (numX) {
    xt = fitTicks(ticks(xlo, xhi, Math.max(3, Math.round((R - L)/72*2))), xlo, xhi, Math.max(3, Math.round((R - L)/72*2)), R - L, cw, fs);
    px = x => L + (x - xlo)/(xhi - xlo)*(R - L);
  } else if (isMulti) {
    catLabels = [];
    pts.forEach(q => { if (!catLabels.includes(q.xLabel)) catLabels.push(q.xLabel); });
    xlo = -0.5; xhi = catLabels.length - 0.5;
    px = idx => L + (idx + 0.5)/catLabels.length*(R - L);
  } else {
    xlo = -0.5; xhi = pts.length - 0.5;
    px = idx => L + (idx + 0.5)/pts.length*(R - L);
  }
  s.push(`<g class="assay-panel-plot" data-assay-id="${esc(assay.id)}">`);
  if (isMulti) {
    groups.forEach((g, gi) => {
      if (numX && mode === 'kinetics' && g.fit) {
        let d = '';
        for (let j = 0; j <= 120; j++) { const xx = useLogX ? Math.pow(10, lLo + (lHi - lLo)*j/120) : xlo + (xhi - xlo)*j/120, yy = g.fit.predict(xx)*g.scale; d += (j ? 'L' : 'M') + r2(px(xx)) + ' ' + r2(py(yy)); }
        s.push(`<path class="assay-fit-curve" data-series="${esc(g.name)}" d="${d}" fill="none" stroke="${g.color}" stroke-width="${r2(lw*1.15)}" stroke-linejoin="round"/>`);
      } else if (numX) {
        const sorted = (useLogX ? g.pts.filter(q => q.x > 0) : g.pts).slice().sort((a, b) => a.x - b.x);
        if (sorted.length > 1) {
          let d = '';
          sorted.forEach((q, j) => { d += (j ? 'L' : 'M') + r2(px(q.x)) + ' ' + r2(py(q.y)); });
          s.push(`<path class="assay-curve" data-series="${esc(g.name)}" d="${d}" fill="none" stroke="${g.color}" stroke-width="${r2(lw)}" stroke-linejoin="round"/>`);
        }
      } else if (catLabels) {
        const slotW = (R - L)/catLabels.length*0.66, bw = Math.min(fs*1.8, slotW/groups.length);
        g.pts.forEach(q => {
          const ci = catLabels.indexOf(q.xLabel); if (ci < 0) return;
          const X = px(ci) + (gi - (groups.length - 1)/2)*bw, yTop = py(Math.max(0, q.y)), yBot = py(Math.min(0, q.y));
          s.push(`<rect class="assay-bar" x="${r2(X - bw*0.45)}" y="${r2(yTop)}" width="${r2(bw*0.9)}" height="${r2(Math.max(0.5, yBot - yTop))}" fill="${g.color}" fill-opacity="0.28" stroke="${g.color}" stroke-width="${r2(lw*0.8)}"/>`);
        });
      }
      g.pts.forEach(q => {
        if (useLogX && !(q.x > 0)) return;
        const X = numX ? px(q.x) : (catLabels ? px(catLabels.indexOf(q.xLabel)) + (gi - (groups.length - 1)/2)*Math.min(fs*1.8, (R - L)/catLabels.length*0.66/groups.length) : L);
        drawAssayPointErr(s, X, py(q.y), q, py, ser.showErr, g.color, lw, fs, g.shape);
      });
    });
    const legMaxW = Math.max(12, R - L - fs*1.85);
    const fitLeg = str => { if (textW(str, legF) <= legMaxW) return str; let q = String(str || ''); while (q.length > 2 && textW(q + '…', legF) > legMaxW) q = q.slice(0, -1).trimEnd(); return q + '…'; };
    s.push(`<g class="assay-series-legend">`);
    let curLy = T + legF*0.95;
    groups.forEach(g => {
      let txt = g.name;
      if (g.fit) {
        const kLbl = g.fit.model === 'hill' ? 'K₀.₅' : 'Km';
        const vPart = g.fit.kcat != null ? `kcat ${sig2(g.fit.kcat)} s⁻¹` : `Vmax ${sig2(g.fit.Vmax*g.scale)} ${vUnitTxt}`;
        const full = `${g.name}: ${kLbl} ${sig2(g.fit.Km)} ${cUnit}, ${vPart}`;
        const mid = `${g.name} (${kLbl} ${sig2(g.fit.Km)} ${cUnit})`;
        txt = textW(full, legF) <= legMaxW ? full : textW(mid, legF) <= legMaxW ? mid : fitLeg(g.name);
      } else txt = fitLeg(txt);
      const gx0 = L + fs*0.35, gx1 = L + fs*1.45, gy = curLy - legF*0.32;
      s.push(`<line x1="${r2(gx0)}" y1="${r2(gy)}" x2="${r2(gx1)}" y2="${r2(gy)}" stroke="${g.color}" stroke-width="${r2(lw)}"/>`);
      drawAssayGlyph(s, (gx0 + gx1)/2, gy, Math.max(1.6, legF*0.34), g.shape, g.color, '#ffffff', '0.35', 'assay-leg-pt');
      s.push(`<text class="assay-legend-item" x="${r2(gx1 + fs*0.35)}" y="${r2(curLy)}" font-size="${r2(legF)}" fill="#222222">${esc(txt)}</text>`);
      curLy += legF*1.28;
    });
    if (errNote) { s.push(`<text class="assay-err-def" x="${r2(L + fs*0.35)}" y="${r2(curLy)}" font-size="${r2(errF)}" fill="#555555">${esc(errNote)}</text>`); curLy += errF*1.28; }
    if (flipNote) s.push(`<text class="assay-flip-note" x="${r2(L + fs*0.35)}" y="${r2(curLy)}" font-size="${r2(errF)}" fill="#555555">${esc(flipNote)}</text>`);
    s.push(`</g>`);
  } else {
    if (numX && mode === 'kinetics' && fit) {
      let d = '';
      for (let j = 0; j <= 120; j++) { const xx = useLogX ? Math.pow(10, lLo + (lHi - lLo)*j/120) : xlo + (xhi - xlo)*j/120, yy = fit.predict(xx)*ser.fitScale; d += (j ? 'L' : 'M') + r2(px(xx)) + ' ' + r2(py(yy)); }
      s.push(`<path class="assay-fit-curve" d="${d}" fill="none" stroke="${ser.color}" stroke-width="${r2(lw*1.15)}" stroke-linejoin="round"/>`);
    } else if (numX) {
      const sorted = (useLogX ? pts.filter(q => q.x > 0) : pts).slice().sort((a, b) => a.x - b.x);
      if (sorted.length > 1) {
        let d = '';
        sorted.forEach((q, j) => { d += (j ? 'L' : 'M') + r2(px(q.x)) + ' ' + r2(py(q.y)); });
        s.push(`<path class="assay-curve" d="${d}" fill="none" stroke="${ser.color}" stroke-width="${r2(lw)}" stroke-linejoin="round"/>`);
      }
    } else {
      const bw = Math.min(fs*2.4, (R - L)/pts.length*0.56);
      pts.forEach((q, j) => {
        const X = px(j), yTop = py(Math.max(0, q.y)), yBot = py(Math.min(0, q.y));
        s.push(`<rect class="assay-bar" x="${r2(X - bw/2)}" y="${r2(yTop)}" width="${r2(bw)}" height="${r2(Math.max(0.5, yBot - yTop))}" fill="${ser.color}" fill-opacity="0.28" stroke="${ser.color}" stroke-width="${r2(lw*0.8)}"/>`);
      });
    }
    pts.forEach((q, j) => { if (useLogX && !(q.x > 0)) return; const X = numX ? px(q.x) : px(j), Y = py(q.y); drawAssayPointErr(s, X, Y, q, py, ser.showErr, ser.color, lw, fs); });
    if (fit) {
      const kLbl = fit.model === 'hill' ? 'K₀.₅' : 'Km';
      const extraP = fit.model === 'hill' && fit.hillN != null ? `nH = ${fmt(fit.hillN, 2)}` : (fit.model === 'subInhib' && !fit.kiOut && fit.Ki != null ? `Ki = ${sig2(fit.Ki)} ${cUnit}` : '');
      const kf = fs*0.76, lines = [`${kLbl} = ${sig2(fit.Km)} ${cUnit}`, fit.kcat != null ? `kcat = ${sig2(fit.kcat)} s⁻¹` : `Vmax = ${sig2(fit.Vmax*ser.fitScale)} ${vUnitTxt}`, extraP, fit.kcatKm != null ? `kcat/Km = ${fmtKcatKm(fit.kcatKm)} M⁻¹ s⁻¹` : '', fit.r2 != null ? `R² = ${fmt(fit.r2, 3)}` : ''].filter(Boolean);
      const topY = T + kf + (errNote ? errF*1.3 : 0) + (flipNote ? errF*1.3 : 0), botY = Math.max(topY, B - fs*0.4 - (lines.length - 1)*kf*1.2);
      /* the first corner clear of the data, bottom right first as before: a substrate-inhibition curve falls into the bottom right (#2244).
         A point (with its error bar) costs far more than a stretch of the fitted curve. */
      const bw = Math.max(...lines.map(ln => textW(ln, kf))), pad = Math.max(1.8, fs*0.3) + 1.5;
      const obs = (useLogX ? pts.filter(q => q.x > 0) : pts).map(q => [px(q.x), py(q.y + (q.err || 0)), py(q.y - (q.err || 0))]), crv = [];
      for (let j = 0; j <= 60; j++) { const xx = useLogX ? Math.pow(10, lLo + (lHi - lLo)*j/60) : xlo + (xhi - xlo)*j/60; crv.push([px(xx), py(fit.predict(xx)*ser.fitScale)]); }
      const cands = [[R - fs*0.35, botY, 'end'], [R - fs*0.35, topY, 'end'], [L + fs*0.35, topY, 'start'], [L + fs*0.35, botY, 'start']];
      const cost = ([x, y, a]) => { const x0 = (a === 'end' ? x - bw : x) - pad, x1 = (a === 'end' ? x : x + bw) + pad, y0 = y - kf*0.8 - pad, y1 = y + (lines.length - 1)*kf*1.2 + kf*0.25 + pad;
        return obs.filter(([ox, oa, ob]) => ox >= x0 && ox <= x1 && Math.min(oa, ob) <= y1 && Math.max(oa, ob) >= y0).length*100 + crv.filter(([cx, cy]) => cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1).length; };
      let best = cands[0], bc = cost(best);
      cands.slice(1).forEach(c => { const k = cost(c); if (k < bc) { best = c; bc = k; } });
      lines.forEach((ln, li) => s.push(`<text x="${r2(best[0])}" y="${r2(best[1] + li*kf*1.2)}" text-anchor="${best[2]}" font-size="${r2(kf)}" fill="#333333">${esc(ln)}</text>`));
    }
    if (errNote) s.push(`<text class="assay-err-def" x="${r2(L + fs*0.35)}" y="${r2(T + errF*0.95)}" font-size="${r2(errF)}" fill="#555555">${esc(errNote)}</text>`);
    if (flipNote) s.push(`<text class="assay-flip-note" x="${r2(L + fs*0.35)}" y="${r2(T + errF*0.95 + (errNote ? errF*1.28 : 0))}" font-size="${r2(errF)}" fill="#555555">${esc(flipNote)}</text>`);
  }
  s.push(`</g>`);
  const dir = o.ticksOut ? 1 : -1;
  s.push(`<g stroke="#000000" stroke-width="${r2(aw)}" fill="none" stroke-linecap="square">`);
  if (o.frame) s.push(`<rect x="${r2(L)}" y="${r2(T)}" width="${r2(R - L)}" height="${r2(B - T)}"/>`);
  else s.push(`<line x1="${r2(L)}" y1="${r2(B)}" x2="${r2(R)}" y2="${r2(B)}"/><line x1="${r2(L)}" y1="${r2(T)}" x2="${r2(L)}" y2="${r2(B)}"/>`);
  if (numX && logTicks) logTicks.forEach(tk => s.push(`<line x1="${r2(px(tk.v))}" y1="${r2(B)}" x2="${r2(px(tk.v))}" y2="${r2(B + dir*tl)}"/>`));
  else if (numX && xt) xt.v.forEach(v => s.push(`<line x1="${r2(px(v))}" y1="${r2(B)}" x2="${r2(px(v))}" y2="${r2(B + dir*tl)}"/>`));
  else if (catLabels) catLabels.forEach((_, j) => s.push(`<line x1="${r2(px(j))}" y1="${r2(B)}" x2="${r2(px(j))}" y2="${r2(B + dir*tl)}"/>`));
  else pts.forEach((_, j) => s.push(`<line x1="${r2(px(j))}" y1="${r2(B)}" x2="${r2(px(j))}" y2="${r2(B + dir*tl)}"/>`));
  yt.v.forEach(v => s.push(`<line x1="${r2(L)}" y1="${r2(py(v))}" x2="${r2(L - dir*tl)}" y2="${r2(py(v))}"/>`));
  s.push(`</g><g fill="#000000">`);
  const xly = B + tOut + 3 + fs*0.78;
  if (numX && logTicks) {
    let xLast = -Infinity;
    logTicks.forEach(tk => { const t = tk.lbl, hw = t.length*cw/2, x = Math.max(hw + 1, Math.min(W - hw - 1, px(tk.v))); if (x - hw < xLast + 2) return; xLast = x + hw; s.push(`<text x="${r2(x)}" y="${r2(xly)}" text-anchor="middle">${esc(t)}</text>`); });
  } else if (numX && xt) {
    let xLast = -Infinity;
    xt.v.forEach(v => { const t = tkf(v, xt.dec), hw = t.length*cw/2, x = Math.max(hw + 1, Math.min(W - hw - 1, px(v))); if (x - hw < xLast + 2) return; xLast = x + hw; s.push(`<text x="${r2(x)}" y="${r2(xly)}" text-anchor="middle">${t}</text>`); });
  } else {
    const cf = fs*0.78, cats = catLabels || pts.map(q => q.xLabel);
    let xLast = -Infinity;
    cats.forEach((rawLbl, j) => {
      const lbl = rawLbl.length > 12 ? rawLbl.slice(0, 11) + '…' : rawLbl, x = px(j);
      if (rotCat) { if (x - cf*0.6 < xLast + 1) return; xLast = x + cf*0.6; s.push(`<text transform="translate(${r2(x + cf*0.3)} ${r2(B + tOut + 3)}) rotate(-45)" text-anchor="end" font-size="${r2(cf)}">${esc(lbl)}</text>`); }
      else { const hw = lbl.length*cf*0.56/2, xc = Math.max(hw + 1, Math.min(W - hw - 1, x)); if (xc - hw < xLast + 2) return; xLast = xc + hw; s.push(`<text x="${r2(xc)}" y="${r2(xly)}" text-anchor="middle" font-size="${r2(cf)}">${esc(lbl)}</text>`); }
    });
  }
  s.push(`<text x="${r2((L + R)/2)}" y="${r2(xly + catExtra + 4 + fs*1.15)}" text-anchor="middle">${esc(xlab)}</text>`);
  yt.v.forEach((v, i) => s.push(`<text x="${r2(L - tOut - 3)}" y="${r2(py(v) + fs*0.35)}" text-anchor="end">${ytl[i]}</text>`));
  s.push(`<text transform="translate(${r2(fs*0.88)} ${r2((T + B)/2)}) rotate(-90)" text-anchor="middle" font-size="${r2(ytf)}" fill="${isMulti ? '#000000' : (o.palette === 'gray' ? '#333333' : ser.color)}">${esc(ser.yLabel)}</text>`);
  if (aTitle) { const mw = Math.max(...aTitle.lines.map(l => textW(l, aTitle.tfs)*1.1)), tx = Math.max(fs*0.4, Math.min(L, W - fs*0.45 - mw)), tfa = aTitle.tfs < fs ? ` font-size="${r2(aTitle.tfs)}"` : '';
    aTitle.lines.forEach((l, li) => s.push(`<text x="${r2(tx)}" y="${r2(fs*1.05 + li*aTitle.tfs*1.15)}" font-weight="bold"${tfa}>${esc(l)}</text>`));
    if (FIG_SCREEN && aTitle.truncated) { const ll = aTitle.lines[aTitle.lines.length - 1], uy = fs*1.05 + (aTitle.lines.length - 1)*aTitle.tfs*1.15 + 1.8; s.push(`<line class="wf-trunc-mark" x1="${r2(tx)}" y1="${r2(uy)}" x2="${r2(tx + textW(ll, aTitle.tfs)*1.06)}" y2="${r2(uy)}" stroke="#d97706" stroke-width="0.9" stroke-dasharray="2 1.5"/>`); } }
  s.push(`</g></svg>`);
  return {svg: s.join(''), geo: {L, R, T, B, W, H, prep: ov.nest ? 'assay' : undefined, assay: true, used: H, fracC: [], nFr: 0}};
}

