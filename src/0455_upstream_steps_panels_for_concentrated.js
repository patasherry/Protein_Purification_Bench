/* ---------- upstream steps: panels for Concentrated, growth curves and the construct schematic ---------- */
/* the Concentrated panel: the NanoDrop numbers on top, the spectra of its readings below */
let NC_ALIGN = null;
function ncSVG(W, H, fs, aw, run){ const nf = fs*0.85, lh = nf*1.3, s = [], lines = ncLines(run), sp = ndFinalOf(run).filter(x => x.spec);
  /* the numbers sit on top; the spectra fill the rest of the panel as a small chart with both axes, as tall as the chromatograms beside it */
  const tf = fs*0.9, yTitleW = fs*1.4, L0 = fs*0.3, isFin = v => typeof v === 'number' ? Number.isFinite(v) : (typeof v === 'string' && v.trim() !== '' && Number.isFinite(+v));
  let y = nf*1.05; if (!lines.length) { s.push(`<text x="${r2(L0)}" y="${r2(y)}" font-size="${r2(nf)}" fill="#888888">Load the NanoDrop export</text>`); y += lh; }
  lines.forEach((o, i) => { const x = typeof o === 'string' ? {t: o} : o; s.push(`<text x="${r2(L0)}" y="${r2(y)}" font-size="${r2(i === 0 ? fs : nf)}"${i === 0 ? ' font-weight="bold"' : ''} fill="${x.c || '#000000'}">${esc(x.t)}</text>`); y += i === 0 ? fs*1.3 : lh; });
  const allPts = sp.flatMap(q => Array.isArray(q.spec.wl) && Array.isArray(q.spec.ab) ? q.spec.wl.map((w, i) => isFin(w) && isFin(q.spec.ab[i]) ? [+w, +q.spec.ab[i]] : null).filter(Boolean) : []);
  if (allPts.length < 2) { const rec = (run && prep.btw && prep.btw[run.id]) || {}, how = rec.how || 'conc', gk = ({conc: 'btw_conc', dil: 'btw_dil', exch: 'btw_exch', filt: 'btw_filt', hold: 'btw_hold'})[how] || 'btw_conc';
    const gy = y + fs*0.15, availW = Math.max(48, W - fs*0.5), availH = Math.max(38, H - gy - fs*0.25), gw = Math.min(availW, availH*(180/116), fs*18.5), gh = gw*(116/180), gx = Math.max(L0, (W - gw)/2);
    s.push(stepGlyphSVG(gk, {x: gx, y: gy, w: gw, h: gh, mwco: rec.mwco, vIn: rec.vIn, vOut: rec.vOut, device: rec.device, note: rec.note, unit: runVolUnit(run)})); PREP_USED = Math.min(H, gy + gh + fs*0.2); return s.join(''); }
  const stdPts = allPts.filter(p => p[0] >= 240 && p[0] <= 340), useStd = stdPts.length >= 2, pts = useStd ? stdPts : allPts;
  const w0 = Math.min(...pts.map(p => p[0])), w1 = Math.max(...pts.map(p => p[0])), xlo = useStd ? 240 : (w1 > w0 ? w0 : w0 - 5), xhi = useStd ? 340 : (w1 > w0 ? w1 : w0 + 5);
  const pal = PAL[opt.palette] || PAL.okabe, ys = pts.map(p => p[1]), y0 = Math.min(0, ...ys), y1 = Math.max(y0 + 0.05, Math.max(0, ...ys)*1.08 || 1);
  const B = NC_ALIGN && NC_ALIGN.B > y + fs*3 ? NC_ALIGN.B : H - tf*2.9, T = Math.max(y + fs*0.3, NC_ALIGN ? NC_ALIGN.T : 0);
  let yt = ticks(y0, y1, 3); yt = fitTicks(yt, y0, y1, 3, B - T, 0, fs*1.28); if (yt.v.length > 1) yt.v = yt.v.filter(v => v > y0); const ytl = yt.v.map(v => fmt(v, yt.dec)), L = L0 + yTitleW + Math.max(1, ...ytl.map(t => t.length))*tf*0.56 + 4;
  let R = useStd ? W - fs*0.9 : Math.max(L + 1, W - fs*0.9), xt = useStd ? null : fitTicks(ticks(xlo, xhi, 4), xlo, xhi, 4, Math.max(1, R - L), tf*0.56, tf);
  if (xt && xt.v.length) { const hw = textW(fmt(xt.v[xt.v.length - 1], xt.dec), tf)/2; if (R + hw > W - 0.5) { R = Math.max(L + 1, W - hw - 0.5); xt = fitTicks(ticks(xlo, xhi, 4), xlo, xhi, 4, Math.max(1, R - L), tf*0.56, tf); } }
  const xvs = useStd ? [250, 280, 310, 340] : xt.v, xtl = useStd ? ['250', '280', '310', '340'] : xt.v.map(v => fmt(v, xt.dec));
  const px = x => L + (x - xlo)/(xhi - xlo)*(R - L), py = v => B - (v - y0)/(y1 - y0)*(B - T), tl = fs*0.35;
  if (280 >= xlo && 280 <= xhi) s.push(`<line x1="${r2(px(280))}" y1="${r2(T)}" x2="${r2(px(280))}" y2="${r2(B)}" stroke="#a0a0a0" stroke-width="${r2(aw*0.6)}" stroke-dasharray="2 2"/>`);
  sp.forEach((q, k) => { if (!Array.isArray(q.spec.wl) || !Array.isArray(q.spec.ab)) return; let d = ''; q.spec.wl.forEach((w, i) => { const v = q.spec.ab[i]; if (!isFin(w) || !isFin(v) || +w < xlo || +w > xhi) return; d += (d ? 'L' : 'M') + r2(px(+w)) + ' ' + r2(py(+v)); }); if (d) s.push(`<path d="${d}" fill="none" stroke="${sp.length > 1 ? pal[k % pal.length] : (opt.palette === 'gray' ? '#222222' : '#0072B2')}" stroke-width="${r2(Math.max(0.6, aw*1.1))}" stroke-linejoin="round"/>`); });
  s.push(`<g stroke="#000000" stroke-width="${r2(aw)}" fill="none"><path d="M${r2(L)} ${r2(T)}V${r2(B)}H${r2(R)}"/>`);
  xvs.forEach(w => s.push(`<line x1="${r2(px(w))}" y1="${r2(B)}" x2="${r2(px(w))}" y2="${r2(B + tl)}"/>`)); yt.v.forEach(v => s.push(`<line x1="${r2(L)}" y1="${r2(py(v))}" x2="${r2(L - tl)}" y2="${r2(py(v))}"/>`)); s.push('</g>');
  s.push(`<g font-size="${r2(tf)}" fill="#000000">`); xvs.forEach((w, i) => s.push(`<text x="${r2(px(w))}" y="${r2(B + tl + 3 + fs*0.78)}" text-anchor="middle">${xtl[i]}</text>`));
  yt.v.forEach((v, i) => s.push(`<text x="${r2(L - tl - 2)}" y="${r2(py(v) + tf*0.35)}" text-anchor="end">${ytl[i]}</text>`));
  s.push(`<text x="${r2((L + R)/2)}" y="${r2(B + tl + 7 + fs*1.93)}" text-anchor="middle">Wavelength (nm)</text><text transform="translate(${r2(L0 + tf*0.8)} ${r2((T + B)/2)}) rotate(-90)" text-anchor="middle">A (10 mm)</text></g>`);
  PREP_USED = H; return s.join(''); }
/* OD600 growth curves and optional full-spectrum absorbance plots (no smoothing, extrapolation, invented error bars, or phase assignment) */
function growthValidReadings(list){
  const a = Array.isArray(list) ? list : (Array.isArray(prep.growth) ? prep.growth : []);
  return a.filter(r => r && r.elapsed != null && isFinite(+r.elapsed) && r.correctedOd != null && isFinite(+r.correctedOd));
}
function growthPalette(){ const p = PAL[opt.palette] || PAL.okabe; return p === PAL.okabe ? ['#0072B2', '#D55E00', '#009E73', '#CC79A7', '#E69F00', '#56B4E9', '#1a1a1a'] : p; }
function buildGrowthCurveBody(o){
  const ox = o.ox || 0, oy = o.oy || 0, W = o.W || 360, H = o.H || 210, fs = o.fs || 10, aw = Math.max(0.6, o.aw || 0.85), tl = fs*0.42;
  const valid = growthValidReadings(o.readings);
  if (!valid.length) return `<text x="${r2(ox + W/2)}" y="${r2(oy + H/2)}" text-anchor="middle" font-size="${r2(fs)}" fill="#666666">No OD600 readings entered</text>`;
  const defCult = String(prep.strain || '').trim() ? `${String(prep.strain).trim()} culture` : 'Culture 1';
  const groups = new Map();
  valid.forEach(r => { const k = String(r.cultureId || defCult).trim() || defCult; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
  groups.forEach(arr => arr.sort((a, b) => (+a.elapsed) - (+b.elapsed)));
  const xs = valid.map(r => +r.elapsed), ys = valid.map(r => +r.correctedOd);
  const xMin = Math.min(0, ...xs), xMaxRaw = Math.max(...xs), xMax = xMaxRaw > xMin ? xMaxRaw * 1.06 : xMin + 1;
  const yMin = 0, yMaxRaw = Math.max(...ys), yMax = yMaxRaw > 0 ? yMaxRaw * 1.16 : 1;
  const tf = fs * 0.85;
  let yt = ticks(yMin, yMax, 4); yt = fitTicks(yt, yMin, yMax, 4, H * 0.65, 0, fs * 1.25);
  const ytl = yt.v.map(v => fmt(v, yt.dec)), maxYCh = Math.max(3, ...ytl.map(t => t.length));
  const L = ox + Math.max(fs * 4.4, fs * 1.7 + maxYCh * tf * 0.58 + tl + 6);
  const legNames = [...groups.keys()];
  const maxLegCh = groups.size > 1 ? Math.min(14, Math.max(4, ...legNames.map(n => n.length))) : 0;
  const legW = groups.size > 1 ? Math.min(W * 0.34, maxLegCh * tf * 0.55 + fs * 2.3) : 0;
  const R = ox + W - (groups.size > 1 ? legW + fs * 0.9 : Math.max(fs * 1.8, 14));
  const T = oy + Math.max(fs * 2.1, 18), B = oy + H - Math.max(fs * 3.1, 28);
  const pw = Math.max(24, R - L), ph = Math.max(24, B - T);
  const px = x => L + (x - xMin) / (xMax - xMin || 1) * pw, py = y => B - (y - yMin) / (yMax - yMin || 1) * ph;
  let xt = ticks(xMin, xMax, 5); xt = fitTicks(xt, xMin, xMax, 5, pw, 2, fs * 0.6);
  const s = [];
  s.push(`<g stroke="#e5e7eb" stroke-width="${r2(Math.max(0.4, aw * 0.6))}">`);
  yt.v.forEach(v => { if (v > yMin && v < yMax) s.push(`<line x1="${r2(L)}" y1="${r2(py(v))}" x2="${r2(R)}" y2="${r2(py(v))}"/>`); });
  s.push(`</g>`);
  const pal = growthPalette(), mMap = Object.fromEntries(OD_MARKERS), placed = [];
  let ci = 0;
  groups.forEach((arr, name) => {
    const col = pal[ci++ % pal.length];
    const d = arr.map((pt, i) => `${i ? 'L' : 'M'}${r2(px(+pt.elapsed))} ${r2(py(+pt.correctedOd))}`).join(' ');
    s.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${r2(Math.max(1.2, aw * 1.45))}" stroke-linejoin="round" data-culture="${esc(name)}"/>`);
    arr.forEach(pt => {
      const X = px(+pt.elapsed), Y = py(+pt.correctedOd);
      s.push(`<circle cx="${r2(X)}" cy="${r2(Y)}" r="${r2(Math.max(2.3, fs * 0.26))}" fill="${col}" stroke="#ffffff" stroke-width="${r2(Math.max(0.5, aw * 0.7))}" data-pt-od="${pt.correctedOd}" data-pt-t="${pt.elapsed}"/>`);
      if (pt.marker && mMap[pt.marker]) {
        const lbl = mMap[pt.marker], mf = fs * 0.76, lw = lbl.length * mf * 0.56 + 4;
        const lx = Math.max(L + lw / 2, Math.min(R - lw / 2, X));
        const by = placeLabel(placed, lx - lw / 2, lx + lw / 2, Y - fs * 0.55, mf * 1.15, oy + mf * 1.15);
        s.push(`<g class="od-marker" data-marker="${esc(pt.marker)}"><line x1="${r2(X)}" y1="${r2(B)}" x2="${r2(X)}" y2="${r2(Y)}" stroke="#666666" stroke-width="${r2(Math.max(0.5, aw * 0.75))}" stroke-dasharray="2.5 2"/>` +
          (by != null ? `<text x="${r2(lx)}" y="${r2(by)}" text-anchor="middle" font-size="${r2(mf)}" fill="#222222">${esc(lbl)}</text>` : '') + `</g>`);
      }
    });
  });
  s.push(`<g stroke="#000000" stroke-width="${r2(aw)}" fill="none"><path d="M${r2(L)} ${r2(T)}V${r2(B)}H${r2(R)}"/>`);
  xt.v.forEach(v => s.push(`<line x1="${r2(px(v))}" y1="${r2(B)}" x2="${r2(px(v))}" y2="${r2(B + tl)}"/>`));
  yt.v.forEach(v => s.push(`<line x1="${r2(L)}" y1="${r2(py(v))}" x2="${r2(L - tl)}" y2="${r2(py(v))}"/>`));
  s.push(`</g><g font-size="${r2(tf)}" fill="#000000">`);
  xt.v.forEach(v => s.push(`<text x="${r2(px(v))}" y="${r2(B + tl + tf * 0.95)}" text-anchor="middle">${fmt(v, xt.dec)}</text>`));
  yt.v.forEach((v, i) => s.push(`<text x="${r2(L - tl - 3)}" y="${r2(py(v) + tf * 0.34)}" text-anchor="end">${ytl[i]}</text>`));
  s.push(`<text x="${r2((L + R) / 2)}" y="${r2(oy + H - fs * 0.55)}" text-anchor="middle" font-size="${r2(fs * 0.92)}">Elapsed time (h)</text>`);
  s.push(`<text transform="translate(${r2(ox + fs * 1.15)} ${r2((T + B) / 2)}) rotate(-90)" text-anchor="middle" font-size="${r2(fs * 0.92)}">Corrected OD600</text></g>`);
  if (groups.size > 1) {
    let ly = T + tf * 0.85, lx = R + fs * 0.65; ci = 0;
    groups.forEach((_, name) => {
      if (ly > B) return;
      const col = pal[ci++ % pal.length], disp = name.length > 14 ? name.slice(0, 13) + '…' : name;
      s.push(`<g font-size="${r2(tf * 0.92)}" fill="#000000"><line x1="${r2(lx)}" y1="${r2(ly - tf * 0.3)}" x2="${r2(lx + fs * 1.0)}" y2="${r2(ly - tf * 0.3)}" stroke="${col}" stroke-width="${r2(Math.max(1.2, aw * 1.45))}"/><circle cx="${r2(lx + fs * 0.5)}" cy="${r2(ly - tf * 0.3)}" r="${r2(Math.max(1.8, fs * 0.2))}" fill="${col}"/><text x="${r2(lx + fs * 1.3)}" y="${r2(ly)}">${esc(disp)}</text></g>`);
      ly += tf * 1.3;
    });
  }
  return s.join('');
}
function buildGrowthCurveSVG(o){
  const W = (o && o.W) || 360, H = (o && o.H) || 205, fs = (o && o.fs) || 10.5, font = FONTS[opt.font] || FONTS.Arial;
  return `<svg width="${r2(W)}" height="${r2(H)}" viewBox="0 0 ${r2(W)} ${r2(H)}" xmlns="http://www.w3.org/2000/svg" font-family="${esc(font)}" font-size="${r2(fs)}" data-chart="od-growth"><rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>${buildGrowthCurveBody(Object.assign({W, H, fs}, o))}</svg>`;
}
function growthSpecReadings(list){
  const a = Array.isArray(list) ? list : (Array.isArray(prep.growth) ? prep.growth : []);
  return a.filter(r => r && r.spec && Array.isArray(r.spec.wl) && Array.isArray(r.spec.ab) && r.spec.wl.length >= 2 && r.spec.wl.length === r.spec.ab.length);
}
function buildGrowthSpecBody(o){
  const sp = growthSpecReadings(o && o.readings);
  if (!sp.length) return '';
  const ox = o.ox || 0, oy = o.oy || 0, W = o.W || 360, H = o.H || 165, fs = o.fs || 10, aw = Math.max(0.6, o.aw || 0.85), tl = fs * 0.42, tf = fs * 0.85;
  let xMin = Infinity, xMax = -Infinity, yMin = 0, yMax = -Infinity;
  sp.forEach(r => r.spec.wl.forEach((w, i) => { const v = r.spec.ab[i]; if (w < xMin) xMin = w; if (w > xMax) xMax = w; if (v < yMin) yMin = v; if (v > yMax) yMax = v; }));
  if (!(xMax > xMin)) { xMin -= 10; xMax += 10; }
  yMax = yMax > yMin ? yMax * 1.15 : yMin + 0.5;
  let yt = ticks(yMin, yMax, 3); yt = fitTicks(yt, yMin, yMax, 3, H * 0.6, 0, fs * 1.25);
  const ytl = yt.v.map(v => fmt(v, yt.dec)), maxYCh = Math.max(3, ...ytl.map(t => t.length));
  const L = ox + Math.max(fs * 4.4, fs * 1.7 + maxYCh * tf * 0.58 + tl + 6), R = ox + W - Math.max(fs * 1.8, 14);
  const T = oy + Math.max(fs * 2.1, 18), B = oy + H - Math.max(fs * 3.1, 28);
  const pw = Math.max(24, R - L), ph = Math.max(24, B - T);
  const px = x => L + (x - xMin) / (xMax - xMin || 1) * pw, py = y => B - (y - yMin) / (yMax - yMin || 1) * ph;
  let xt = ticks(xMin, xMax, 5); xt = fitTicks(xt, xMin, xMax, 5, pw, 2, fs * 0.6);
  const s = [], pal = growthPalette();
  if (600 >= xMin && 600 <= xMax) {
    const x6 = px(600), mf = fs * 0.78, mw = textW('600 nm', mf), lx = Math.max(L + mw / 2, Math.min(R - mw / 2, x6)), mc = opt.palette === 'gray' ? '#444444' : '#D55E00';
    s.push(`<g class="od-mark-600"><line x1="${r2(x6)}" y1="${r2(T)}" x2="${r2(x6)}" y2="${r2(B)}" stroke="${mc}" stroke-width="${r2(Math.max(0.8, aw * 1.1))}" stroke-dasharray="3 2" data-mark-600="1"/><text x="${r2(lx)}" y="${r2(T - fs * 0.35)}" text-anchor="middle" font-size="${r2(mf)}" fill="${mc}">600 nm</text></g>`);
  }
  sp.forEach((r, idx) => {
    const d = r.spec.wl.map((w, i) => `${i ? 'L' : 'M'}${r2(px(w))} ${r2(py(r.spec.ab[i]))}`).join(' ');
    s.push(`<path d="${d}" fill="none" stroke="${pal[idx % pal.length]}" stroke-width="${r2(Math.max(1.0, aw * 1.25))}" stroke-linejoin="round"/>`);
  });
  s.push(`<g stroke="#000000" stroke-width="${r2(aw)}" fill="none"><path d="M${r2(L)} ${r2(T)}V${r2(B)}H${r2(R)}"/>`);
  xt.v.forEach(v => s.push(`<line x1="${r2(px(v))}" y1="${r2(B)}" x2="${r2(px(v))}" y2="${r2(B + tl)}"/>`));
  yt.v.forEach(v => s.push(`<line x1="${r2(L)}" y1="${r2(py(v))}" x2="${r2(L - tl)}" y2="${r2(py(v))}"/>`));
  s.push(`</g><g font-size="${r2(tf)}" fill="#000000">`);
  xt.v.forEach(v => s.push(`<text x="${r2(px(v))}" y="${r2(B + tl + tf * 0.95)}" text-anchor="middle">${fmt(v, xt.dec)}</text>`));
  yt.v.forEach((v, i) => s.push(`<text x="${r2(L - tl - 3)}" y="${r2(py(v) + tf * 0.34)}" text-anchor="end">${ytl[i]}</text>`));
  s.push(`<text x="${r2((L + R) / 2)}" y="${r2(oy + H - fs * 0.55)}" text-anchor="middle" font-size="${r2(fs * 0.92)}">Wavelength (nm)</text>`);
  s.push(`<text transform="translate(${r2(ox + fs * 1.15)} ${r2((T + B) / 2)}) rotate(-90)" text-anchor="middle" font-size="${r2(fs * 0.92)}">Absorbance</text></g>`);
  return s.join('');
}
function buildGrowthSpecSVG(o){
  const body = buildGrowthSpecBody(o || {}); if (!body) return '';
  const W = (o && o.W) || 360, H = (o && o.H) || 165, fs = (o && o.fs) || 10.5, font = FONTS[opt.font] || FONTS.Arial;
  return `<svg width="${r2(W)}" height="${r2(H)}" viewBox="0 0 ${r2(W)} ${r2(H)}" xmlns="http://www.w3.org/2000/svg" font-family="${esc(font)}" font-size="${r2(fs)}" data-chart="od-spectrum"><rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>${body}</svg>`;
}
function buildGrowthFig(){
  const S = style({}), W = Math.max(S.W, 240), topH = Math.max(S.H, 180), {fs, aw} = S;
  const hasSpec = growthSpecReadings().length > 0, botH = hasSpec ? Math.max(150, Math.round(topH * 0.78)) : 0, totH = topH + botH;
  const s = [svgHead(W, totH)];
  if (opt.bg) s.push(`<rect width="${r2(W)}" height="${r2(totH)}" fill="#ffffff"/>`);
  s.push(buildGrowthCurveBody({ox: 0, oy: 0, W, H: topH, fs, aw, readings: prep.growth}));
  if (hasSpec) s.push(buildGrowthSpecBody({ox: 0, oy: topH, W, H: botH, fs, aw, readings: prep.growth}));
  s.push('</svg>');
  return {svg: s.join(''), geo: {W, H: totH, growth: true}};
}
function condSVG(k, W, H, fs, aw, r){
  const nf = fs*0.85, lh = nf*1.28, m = k === 'manual' && r && r.man ? r.man : null;
  let gk = k === 'final' ? 'final_storage' : k, gInfo = {};
  if (m) { const mk = m.kind || 'column', rs = String(m.resin || '').trim(), prm = `${rs} ${m.elution || ''}`.match(/\b(ulp1|sumo\s*protease|tev|3c|prescission|thrombin|enterokinase|factor\s*xa)\b/i), mwm = rs.match(/(\d+(?:\.\d+)?)\s*kda/i);
    if (mk === 'column' || mk === 'gravity') { gk = 'man_gravity'; gInfo = {resin: rs, arrow: m.arrow}; }
    else if (mk === 'batch') { gk = 'man_batch'; gInfo = {resin: rs}; }
    else if (mk === 'precip') { gk = 'man_precip'; gInfo = {resin: rs, arrow: m.arrow}; }
    else if (mk === 'conc') { gk = 'btw_conc'; gInfo = {mwco: mwm ? mwm[1] : '', vOut: m.vol, unit: 'mL'}; }
    else if (mk === 'dialysis') { gk = prm ? 'cleave' : 'btw_exch'; gInfo = prm ? {mwco: mwm ? mwm[1] : '', protease: prm[1]} : {device: rs, caption: DESALT_DEV.test(rs) ? 'Buffer exchange' : 'Dialysis / Exch.'}; }
    else { gk = 'man_custom'; gInfo = {name: m.name, resin: rs}; } }
  const rawLines = m ? manLines(m).map(x => typeof x === 'string' ? nbsp(x) : Object.assign({}, x, {t: nbsp(x.t)})) : prepLines(k);
  const wide = W >= fs*27, padL = fs*0.3;
  let gx, gy, gw, gh, tx, top, lines;
  if (wide) { gw = Math.min(W*0.5, Math.max(48, H - fs*0.5)*(180/116), fs*17); gh = gw*(116/180); gx = padL; gy = fs*0.2; tx = gx + gw + fs*0.75; top = fs*0.85;
    const room = Math.max(8, Math.floor((W - tx - fs*0.4)/(nf*0.56)));
    lines = rawLines.flatMap(o => { const x = typeof o === 'string' ? {t: o} : o; return wrapWords(x.t, x.sm ? Math.floor(room/0.85) : room).map((t, j) => ({t, c: x.c, sm: x.sm, gap: x.gap && j === 0})); }); }
  else { const room = Math.max(8, Math.floor((W - padL*2 - fs*0.2)/(nf*0.55)));
    lines = rawLines.flatMap(o => { const x = typeof o === 'string' ? {t: o} : o; return wrapWords(x.t, x.sm ? Math.floor(room/0.85) : room).map((t, j) => ({t, c: x.c, sm: x.sm, gap: x.gap && j === 0})); });
    const nLn = Math.max(1, lines.length), gapH = lines.reduce((t, o) => t + (o.gap ? nf*0.4 : 0), 0), txtH = nLn*lh + gapH + fs*0.45;
    const maxGh = Math.max(fs*4.6, H - txtH - fs*0.35); gw = Math.min(Math.max(48, W - fs*0.4), maxGh*(180/116), fs*16.5); gh = gw*(116/180); gx = Math.max(fs*0.2, (W - gw)/2); gy = fs*0.15; tx = padL; top = gy + gh + fs*0.25; }
  const s = [stepGlyphSVG(gk, Object.assign({x: gx, y: gy, w: gw, h: gh}, gInfo))];
  const emptyMsg = k === 'transform' ? 'Strain and selection not entered' : k === 'expr' ? 'Conditions not entered' : k === 'cleave' ? 'Protease and dialysis not entered' : k === 'final' ? 'Storage details not entered' : k === 'manual' ? 'Details not entered' : 'Method not entered';
  if (!lines.length) { const ey = top + nf*0.95; if (ey <= H - fs*0.1) { s.push(`<text x="${r2(tx)}" y="${r2(ey)}" font-size="${r2(nf)}" fill="#888888">${emptyMsg}</text>`); PREP_USED = Math.max(PREP_USED, ey + nf*0.35); } }
  let y = top + nf*0.95; lines.forEach(o => { if (o.gap) y += nf*0.4; if (y > H - fs*0.12) return; const f = o.sm ? Math.max(fs*0.75, nf*0.85) : nf; s.push(`<text x="${r2(tx)}" y="${r2(y)}" font-size="${r2(f)}" fill="${o.c || '#000000'}">${richLine(o.t, f)}</text>`); PREP_USED = Math.max(PREP_USED, y + nf*0.35); y += o.sm ? f*1.25 : lh; });
  PREP_USED = Math.max(PREP_USED, gy + gh + fs*0.15); return s.join('');
}
/* the construct as a schematic: promoter, operator, RBS, the ORF in its parts (drawn to scale in residues), terminator, then the plasmid and the sizes of each form */
function constructSVG(W, H, fs, aw){
  const m = constructModel(), s = []; if (!m) return `<text x="${r2(fs*0.3)}" y="${r2(fs*1.2)}" font-size="${r2(fs*0.85)}" fill="#888888">Add a sequence or GenBank file</text>`;
  const lf = fs*0.75, sf = fs*0.75, nf = fs*0.85, stroke = '#333333', sw = r2(Math.max(0.5, aw)), L = fs*0.3, R = W - fs*0.3;
  const bh = fs*1.45, labRow = lf*1.25, cutRow = m.cut ? lf*1.3 : 0, yLine = fs*0.6 + cutRow + labRow + bh/2;
  /* fixed widths for the regulatory parts, the rest for the ORF */
  const parts = []; if (m.prom) parts.push(['prom', fs*1.5]); if (m.lacO) parts.push(['lacO', fs*0.8]); if (m.rbs) parts.push(['rbs', fs*0.85]);
  const tailW = m.term ? fs*1.25 : fs*0.4, gapP = fs*0.25; let x = L + fs*0.15;
  const lead = parts.reduce((t, p) => t + p[1] + gapP, 0), orfW = Math.max(fs*5, R - x - lead - tailW - gapP), ah = Math.min(fs*0.9, orfW*0.12);
  s.push(`<line x1="${r2(L)}" y1="${r2(yLine)}" x2="${r2(R)}" y2="${r2(yLine)}" stroke="${stroke}" stroke-width="${sw}"/>`);
  const below = [];
  parts.forEach(([k, w]) => {
    if (k === 'prom') { const hx = x + fs*0.2, ty = yLine - bh*0.95; s.push(`<path d="M${r2(hx)} ${r2(yLine)}V${r2(ty)}H${r2(x + w - fs*0.35)}" fill="none" stroke="${stroke}" stroke-width="${sw}"/><path d="M${r2(x + w - fs*0.1)} ${r2(ty)}L${r2(x + w - fs*0.42)} ${r2(ty - fs*0.24)}V${r2(ty + fs*0.24)}Z" fill="${stroke}"/>`);
      s.push(`<text x="${r2(hx)}" y="${r2(ty - fs*0.35)}" font-size="${r2(lf)}" fill="#333333">${esc(m.prom)}</text>`); }
    else if (k === 'lacO') { s.push(`<rect x="${r2(x)}" y="${r2(yLine - fs*0.28)}" width="${r2(w)}" height="${r2(fs*0.56)}" fill="#ffffff" stroke="${stroke}" stroke-width="${sw}"/>`); below.push([x + w/2, 'lacO', 1]); }
    else { const rr = w*0.42; s.push(`<path d="M${r2(x + w/2 - rr)} ${r2(yLine)}A${r2(rr)} ${r2(rr)} 0 0 1 ${r2(x + w/2 + rr)} ${r2(yLine)}Z" fill="#ffffff" stroke="${stroke}" stroke-width="${sw}"/>`); below.push([x + w/2, 'RBS', 0]); }
    x += w + gapP; });
  /* the ORF: parts to scale in residues, but never narrower than a short label */
  const isGray = opt.palette === 'gray';
  const sg0 = i => m.segs[i].kind === 'prot' ? fs*1.1 : Math.min(orfW*0.3, textW(m.segs[i].name, lf) + fs*0.6);
  const n = m.tx.length, minW = fs*1.1, raw = m.segs.map(sg => (sg.b - sg.a + 1)/n*orfW), need = raw.map((w, i) => Math.max(sg0(i), w));
  /* the room taken by widened tags comes out of each part's width above its own minimum */
  const over = need.reduce((t, w) => t + w, 0) - orfW, big = need.map((w, i) => Math.max(0, w - sg0(i))), bigT = big.reduce((t, w) => t + w, 0) || 1;
  const ws = need.map((w, i) => w - over*(big[i]/bigT)), x0 = x, x1 = x + orfW, y0 = yLine - bh/2, y1 = yLine + bh/2;
  const fillOf = k => isGray ? (k === 'prot' ? '#e6e6e6' : k === 'his' ? '#bdbdbd' : '#d4d4d4') : (k === 'prot' ? lerpHex(TAG_COL.target, '#ffffff', 0.6) : k === 'his' ? lerpHex(TAG_COL.tagged, '#ffffff', 0.35) : lerpHex(TAG_COL.tagged, '#ffffff', 0.68));
  const clip = `cl-orf-${Math.round(x0*10)}`; s.push(`<defs><clipPath id="${clip}"><path d="M${r2(x0)} ${r2(y0)}H${r2(x1 - ah)}L${r2(x1)} ${r2(yLine)}L${r2(x1 - ah)} ${r2(y1)}H${r2(x0)}Z"/></clipPath></defs><g clip-path="url(#${clip})">`);
  let xx = x0; const segX = m.segs.map((sg, i) => { const a = xx; xx += ws[i]; return [a, xx]; });
  m.segs.forEach((sg, i) => s.push(`<rect x="${r2(segX[i][0])}" y="${r2(y0)}" width="${r2(segX[i][1] - segX[i][0] + 0.3)}" height="${r2(bh)}" fill="${fillOf(sg.kind)}"/>`));
  s.push('</g>');
  segX.slice(0, -1).forEach(([, b]) => s.push(`<line x1="${r2(b)}" y1="${r2(y0)}" x2="${r2(b)}" y2="${r2(y1)}" stroke="${stroke}" stroke-width="${r2(sw*0.6)}"/>`));
  s.push(`<path d="M${r2(x0)} ${r2(y0)}H${r2(x1 - ah)}L${r2(x1)} ${r2(yLine)}L${r2(x1 - ah)} ${r2(y1)}H${r2(x0)}Z" fill="none" stroke="${stroke}" stroke-width="${sw}"/>`);
  /* names inside their part when they fit, else above it */
  const above = [];
  m.segs.forEach((sg, i) => { const [a, b] = segX[i], room = (b - a) - (i === m.segs.length - 1 ? ah*0.7 : 0) - fs*0.2, nm = sg.name, w = textW(nm, lf);
    if (w <= room) s.push(`<text x="${r2(a + (b - a - (i === m.segs.length - 1 ? ah*0.5 : 0))/2)}" y="${r2(yLine + lf*0.36)}" text-anchor="middle" font-size="${r2(lf)}" fill="#000000">${esc(nm)}</text>`);
    else above.push([(a + b)/2, nm]); });
  let aboveN = 0; const cutX = m.cut ? (ci => ci < 0 ? null : m.cterm ? segX[ci][1] : segX[ci][0])(m.segs.findIndex(sg => sg.kind === 'prot')) : null;
  /* a name that would sit on the protease mark is left off: the lines under the drawing name every part */
  above.forEach(([cx0, nm]) => { const hw = textW(nm, lf)/2, cx = Math.max(x0 + hw, Math.min(x1 - hw, cx0)); if (cutX != null && cutX > cx - hw - fs*0.35 && cutX < cx + hw + fs*0.35) return; aboveN++; s.push(`<text x="${r2(cx)}" y="${r2(y0 - lf*0.35)}" text-anchor="middle" font-size="${r2(lf)}" fill="#000000">${esc(nm)}</text>`); });
  /* residue numbers at the ends and the boundaries */
  const ticks = [1].concat(m.segs.map(sg => sg.b)), tkX = [x0].concat(segX.map(p => p[1])); let lastX = -1e9;
  const endL = Math.min(R, x1) - textW(String(ticks[ticks.length - 1]) + ' aa', sf);
  tkX.forEach((X, i) => { const t = String(ticks[i]), w = textW(t + (i === tkX.length - 1 ? ' aa' : ''), sf), last = i === tkX.length - 1; if (last) X = x1; if (!last && (X - lastX < w + fs*0.3 || (i > 0 && X + w/2 > endL - fs*0.3))) return; lastX = X;
    s.push(`<text x="${r2(Math.min(R, X))}" y="${r2(y1 + sf*1.05)}" text-anchor="${i === 0 ? 'start' : i === tkX.length - 1 ? 'end' : 'middle'}" font-size="${r2(sf)}" fill="#555555">${t}${i === tkX.length - 1 ? ' aa' : ''}</text>`); });
  /* the protease cut: a small wedge above the boundary with its name */
  if (m.cut) { const ci = m.segs.findIndex(sg => sg.kind === 'prot'), bx = m.cterm ? segX[ci][1] : segX[ci][0], ty = y0 - (aboveN ? lf*1.25 : 0) - fs*0.2;
    s.push(`<path d="M${r2(bx)} ${r2(y0 - 0.5)}L${r2(bx - fs*0.28)} ${r2(ty - fs*0.45)}H${r2(bx + fs*0.28)}Z" fill="${isGray ? '#555555' : TAG_COL.contam}"/>`);
    const tw = textW(m.cut.name, lf), cx = Math.max(L + tw/2, Math.min((m.term ? x1 + gapP + fs*0.45 - 4*lf*0.3 - fs*0.3 : R) - tw/2, bx)); s.push(`<text x="${r2(cx)}" y="${r2(ty - fs*0.6)}" text-anchor="middle" font-size="${r2(lf)}" fill="${isGray ? '#222222' : lerpHex(TAG_COL.contam, '#000000', 0.25)}">${esc(m.cut.name)}</text>`); }
  x = x1 + gapP;
  if (m.term) { const tx = x + fs*0.45; s.push(`<path d="M${r2(tx)} ${r2(yLine)}V${r2(yLine - bh*0.8)}M${r2(tx - fs*0.38)} ${r2(yLine - bh*0.8)}H${r2(tx + fs*0.38)}" fill="none" stroke="${stroke}" stroke-width="${r2(sw*1.3)}"/>`); below.push([tx, 'term', 1]); }
  /* operator and terminator are named above the line, the RBS below it, so neighbours never run together */
  below.forEach(([cx, t, up]) => s.push(`<text x="${r2(up ? cx : Math.min(cx + sf*1.1, x0 - fs*0.75))}" y="${r2(up ? (t === 'lacO' ? yLine - fs*0.45 : yLine - bh*0.95 - fs*0.35) : y1 + sf*1.05)}" text-anchor="${up ? 'middle' : 'end'}" font-size="${r2(sf)}" fill="#555555">${t}</text>`));
  /* caption: plasmid, then each form with its mass */
  let y = y1 + fs*2.1; const room = Math.max(8, Math.floor((R - L)/(nf*0.5))), out = [];
  const head = [m.name, m.len ? `${numOr(m.len, 0).toLocaleString('en-US')} bp` : ''].filter(Boolean).join(', '), resT = m.res.length ? `${m.res.join(', ')} resistance` : '', sub = [m.backbone, m.backbone ? resT : resT.replace(/^./, c => c.toUpperCase()), m.ori.length ? (m.ori[0] ? `${m.ori[0]} ori` : 'ori') : ''].filter(Boolean).join(', ');
  if (head) wrapWords(nbsp(head), room).forEach((t, i) => out.push({t, b: i === 0 && !!m.name}));
  if (m.src !== 'gb') out.push({t: 'Drawn from the Protein section sequence', c: '#555555'});
  if (sub) wrapWords(nbsp(sub), room).forEach(t => out.push({t, c: '#444444'}));
  const tagTxtCol = isGray ? '#222222' : TAG_COL.tagged, targTxtCol = isGray ? '#222222' : lerpHex(TAG_COL.target, '#000000', 0.15);
  if (m.tagParts.length) { out.push({gap: true}); wrapWords(nbsp(`${m.tn} ${fmt(m.mTag, 1)} kDa`), room).forEach(t => out.push({t, col: tagTxtCol}));
    if (m.cut) { wrapWords(nbsp(`${m.pn} ${fmt(m.mProt, 1)} kDa (${m.protSeq.length} aa) after cleavage`), room).forEach(t => out.push({t, col: targTxtCol}));
      wrapWords(nbsp(`Free ${m.tagParts.join('-')} ${fmt(m.mFree, 1)} kDa`), room).forEach(t => out.push({t, c: '#555555'})); }
    else wrapWords(nbsp(`${m.pn} ${fmt(m.mProt, 1)} kDa (${m.protSeq.length} aa) without the tag, no protease site found`), room).forEach(t => out.push({t, c: '#555555'}));
    const e1 = seqA280(m.protSeq); wrapWords(nbsp(`Cleaved: pI ${fmt(m.pi, 1)}${e1 ? `, A280 (1 mg/mL) ${fmt(e1, 2)}` : ''}`), room).forEach(t => out.push({t, c: '#444444'})); }
  else out.push({t: nbsp(`${m.pn} ${fmt(m.mTag, 1)} kDa`), col: targTxtCol});
  /* when the plasmid's ORF and the Protein section disagree, the figure says which one the gel sizes come from */
  if (FIG_SCREEN && m.src === 'gb' && m.match && !m.match.ok) out.push({t: 'Gel sizes use the Protein section, not this ORF (not in exports)', col: '#9a3b3b'});
  out.forEach(o => { if (o.gap) { y += nf*0.35; return; } if (y > H - fs*0.1) return; s.push(`<text x="${r2(L)}" y="${r2(y)}" font-size="${r2(nf)}"${o.b ? ' font-weight="bold"' : ''} fill="${o.col || o.c || '#000000'}">${richLine(o.t, nf)}</text>`); PREP_USED = Math.max(PREP_USED, y + nf*0.35); y += nf*1.25; });
  return s.join('');
}
function structPanelSVG(W, H, fs, aw){
  if (!struct || !struct.chains || !struct.chains.length) return `<text x="${r2(fs*0.3)}" y="${r2(fs*1.2)}" font-size="${r2(fs*0.85)}" fill="#888888">Load a PDB or mmCIF structure</text>`;
  const pr = projectStruct(struct); if (!pr) return '';
  const L = fs*0.3, R = Math.max(L + 20, W - fs*0.3), nf = fs*0.85, sf = fs*0.78, lh = nf*1.25, maxW = R - L;
  const isGray = opt.palette === 'gray', cols = isGray ? PAL.gray : STRUCT_COLS;
  const fitS = (t, f) => { let q = String(t || '').trim(); if (textW(q, f) <= maxW) return q; while (q.length > 3 && textW(q + '…', f) > maxW) q = q.slice(0, -1).trim(); return q + '…'; };
  const room = Math.max(8, Math.floor(maxW/(nf*0.56))), m = auMass(struct);
  const head = [struct.code, `${struct.chains.length} chain${struct.chains.length === 1 ? '' : 's'}`, m.all > 0 ? `${fmt(m.all/1000, 1)} kDa` : ''].filter(Boolean).join(', ');
  const det = [struct.method ? struct.method.toLowerCase().replace(/^./, c => c.toUpperCase()) : (struct.pred || (struct.src === 'file' && !/^[0-9][A-Z0-9]{3}$/.test(struct.code || ''))) ? 'Predicted model' : '', struct.res && `${struct.res} Å`].filter(Boolean).join(', ');
  const cap = [];
  wrapWords(nbsp(head), room).slice(0, 2).forEach((t, i) => cap.push({t: fitS(t, nf), f: nf, b: i === 0, c: '#000000'}));
  if (det) wrapWords(nbsp(det), Math.max(8, Math.floor(maxW/(sf*0.56)))).slice(0, 1).forEach(t => cap.push({t: fitS(t, sf), f: sf, c: '#444444'}));
  const capH = cap.reduce((t, o) => t + (o.f === sf ? sf*1.25 : lh), 0) + fs*0.35;
  const inBand = prep.structPos === 'start' && opt.wfLayout !== 'row', barRes = H >= fs*7.5 ? fs*1.65 : fs*0.3;
  const availW = Math.max(20, maxW - fs*0.4), maxPlotH = inBand ? Math.min(H - capH - barRes - fs*0.3, fs*7.6) : Math.min(H - capH - barRes - fs*0.3, W*0.78);
  const availH = Math.max(fs*3.2, maxPlotH), dx = Math.max(1, pr.x1 - pr.x0), dy = Math.max(1, pr.y1 - pr.y0), kk = Math.min(availW/dx, availH/dy);
  const plotW = dx*kk, plotH = dy*kk, ox = L + (maxW - plotW)/2;
  const extraY = opt.wfLayout === 'row' ? Math.max(0, H - (plotH + barRes + capH + fs*0.4))*0.35 : 0, oy = fs*0.25 + extraY;
  const X = q => ox + (q[0] - pr.x0)*kk, Y = q => oy + (pr.y1 - q[1])*kk, dz = (pr.z1 - pr.z0) || 1;
  const lw = Math.max(0.55, Math.min(1.45, kk*1.05)), col = ci => cols[ci % cols.length];
  const s = [`<g data-wf-struct="${esc(struct.code || 'model')}" stroke-linecap="round" fill="none">`];
  pr.segs.forEach(g => { const t = (pr.z1 - g.z)/dz; s.push(`<line x1="${r2(X(g.a))}" y1="${r2(Y(g.a))}" x2="${r2(X(g.b))}" y2="${r2(Y(g.b))}" stroke="${lerpHex(col(g.ci), '#ffffff', 0.52*t)}" stroke-width="${r2(lw*(1.15 - 0.45*t))}"/>`); });
  s.push('</g>');
  const bl = 10*kk, showBar = H >= fs*7.5 && bl >= fs*1.0 && bl <= maxW*0.48;
  let y = oy + plotH;
  if (showBar) {
    const halfTw = Math.max(bl/2, textW('10 Å', sf)/2 + 1), bx2 = Math.min(R, Math.max(L + bl, R - (halfTw - bl/2))), bx1 = bx2 - bl, by = oy + plotH + fs*0.42;
    s.push(`<line x1="${r2(bx1)}" y1="${r2(by)}" x2="${r2(bx2)}" y2="${r2(by)}" stroke="#000000" stroke-width="${r2(Math.max(0.6, aw*1.25))}"/><text x="${r2((bx1 + bx2)/2)}" y="${r2(by + sf*1.05)}" text-anchor="middle" font-size="${r2(sf)}" fill="#000000">10 Å</text>`);
    y = by + sf*1.35;
  }
  y += nf*1.0;
  cap.forEach(o => { if (y > H - fs*0.12) return; s.push(`<text x="${r2(L)}" y="${r2(y)}" font-size="${r2(o.f)}"${o.b ? ' font-weight="bold"' : ''} fill="${o.c}">${esc(o.t)}</text>`); PREP_USED = Math.max(PREP_USED, y + o.f*0.35); y += o.f === sf ? sf*1.25 : lh; });
  PREP_USED = Math.max(PREP_USED, oy + plotH + fs*0.2);
  return s.join('');
}

