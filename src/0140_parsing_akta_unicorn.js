/* ---------- parsing: ÄKTA / UNICORN ---------- */
function csvSplit(line, sep = ','){
  const out = []; let c = '', q = false;
  for (let i=0;i<line.length;i++){ const ch = line[i];
    if (q) { if (ch === '"') { if (line[i+1] === '"') { c += '"'; i++; } else q = false; } else c += ch; }
    else if (ch === '"') q = true; else if (ch === sep) { out.push(c); c = ''; } else c += ch; }
  out.push(c); return out;
}
function tidyName(n){ return n.replace(/_/g, ' ').replace(/\s+/g, ' ').replace(/(\s0\d\d)+$/, '').replace(/^\d{6}\s+[A-Z]{1,3}\s+/, '').trim(); }
function parseRunTime(s){
  let t = null, str = '';
  const iso = /(\d{4})-(\d{2})-(\d{2})\s+(\d{1,2}):(\d{2}):(\d{2})\s*([AP]M)?/i.exec(s || '');
  const m = /(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}):(\d{2}):(\d{2})\s*([AP]M)?/i.exec(s || '');
  if (iso) {
    let h = +iso[4]; if (iso[7]) { const pm = /p/i.test(iso[7]); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; }
    t = new Date(+iso[1], +iso[2]-1, +iso[3], h, +iso[5], +iso[6]).getTime(); str = `${iso[2]}/${iso[3]} ${iso[4]}:${iso[5]} ${iso[7] || ''}`.trim();
  } else if (m) {
    let p1 = +m[1], p2 = +m[2];
    let mo = p1, d = p2; if (p1 > 12) { mo = p2; d = p1; }
    let h = +m[4]; if (m[7]) { const pm = /p/i.test(m[7]); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; }
    t = new Date(+m[3], mo-1, d, h, +m[5], +m[6]).getTime(); str = `${mo}/${d} ${m[4]}:${m[5]} ${m[7] || ''}`.trim();
  } else return null;
  return {t, str};
}
function parseAkta(text, fname){
  const lines = text.split(/\r\n|\n|\r/), isAltUv = (nm, yu) => /(^|[:_])UV[^a-z]/i.test(nm) && /^m?au$/i.test(String(yu || '').trim());
  const noUvMsg = (uvs, hasXY) => {
    const missing = []; if (!uvs.length) missing.push('UV curve');
    for (const cv of uvs) { const {hasX, hasY} = hasXY(cv), axis = /^min$/i.test(cv.xu) ? 'time' : 'volume', xu = /^ml$/i.test(cv.xu) ? 'mL' : /^(µl|ul)$/i.test(cv.xu) ? 'µL' : cv.xu;
      if (!hasX) missing.push(`${cv.name} ${axis} (${xu})`);
      if (!hasY) missing.push(`${cv.name} absorbance (${cv.yu})`);
      if (hasX && hasY) missing.push(`${cv.name} paired ${axis}/absorbance data points (at least 2)`); }
    return {missing, bad: `an ÄKTA/UNICORN file, but has no usable UV traces. Missing or unreadable required fields: ${missing.join('; ')}. Export the UV curve from UNICORN`}; };
  let u = -1, d = ',';
  for (let i=0;i<Math.min(50, lines.length);i++) for (const dd of [',', '\t', ';']) {
    const h = csvSplit(lines[i], dd).map(clean), x = h.findIndex(s => /^(ml|min|µl|ul)$/i.test(s)), ch = h.findIndex(s => /^channel$/i.test(s)), val = h.findIndex(s => /^value$/i.test(s)), un = h.findIndex(s => /^units?$/i.test(s));
    if (x < 0 || ch < 0 || val < 0) continue;
    const byName = new Map(), meta = new Map();
    for (let j=i+1;j<lines.length;j++) { if (!lines[j]) continue; const f = csvSplit(lines[j], dd), name = clean(f[ch] || ''); if (!name) continue;
      const rawU = un >= 0 ? clean(f[un] || '') : '', xi = toNumInfo(f[x] || '', dd !== ','), hx = !!(xi && isFinite(xi.v));
      if (!byName.has(name)) { const kind = curveKind(name, rawU || 'mAU'); byName.set(name, {name, xu: h[x], yu: rawU || (kind === 'uv' || isAltUv(name, 'mAU') ? 'mAU' : kind === 'cond' ? 'mS/cm' : kind === 'grad' ? '% B' : ''), kind, xs: [], ys: [], ev: [], sat: 0, satMax: -Infinity}); meta.set(name, {rawU, hasX: false, hasY: false}); }
      else if (rawU && !meta.get(name).rawU) { const cv0 = byName.get(name); meta.get(name).rawU = rawU; cv0.yu = rawU; cv0.kind = curveKind(name, rawU); }
      const cv = byName.get(name), mt = meta.get(name); if (hx) mt.hasX = true;
      if (cv.kind === 'frac' || cv.kind === 'log' || cv.kind === 'inj') { const label = clean(f[val] || ''); if (hx && (label || cv.kind === 'inj')) cv.ev.push({x: xi.v, label}); continue; }
      const yi = toNumInfo(f[val] || '', dd !== ','), hy = !!(yi && isFinite(yi.v)); if (hy) mt.hasY = true;
      if (!hx || !hy) continue;
      cv.xs.push(xi.v); cv.ys.push(yi.v); if (yi.sat) { cv.sat++; cv.satMax = Math.max(cv.satMax, Math.abs(yi.v)); }
    }
    const curves = [...byName.values()]; curves.forEach(cv => { const cl = cleanXY(cv.xs, cv.ys); cv.xs = cl.xs; cv.ys = cl.ys; cv.dupX = cl.dupX; cv.dupDiff = cl.dupDiff; });
    const tidy = aktaFromCurves(curves, fname, {delimiter: dd}); if (tidy) return tidy;
    let uvs = curves.filter(c => c.kind === 'uv'); if (!uvs.length) uvs = curves.filter(c => c.kind === 'other' && isAltUv(c.name, c.yu));
    return noUvMsg(uvs, cv => meta.get(cv.name) || {hasX: false, hasY: false});
  }
  for (let i=0;i<Math.min(50, lines.length) && u < 0;i++) for (const dd of [',', '	', ';']) {
    const c = csvSplit(lines[i], dd).map(s => s.trim());
    if (c.length >= 4 && /^(ml|min|µl|ul)$/i.test(c[0]) && c.filter((s,k) => k%2 === 0 && /^(ml|min|µl|ul)$/i.test(s)).length >= 2) { u = i; d = dd; break; }
    /* an export of the UV curve alone: its name row (UV 1_280) over a single ml,mAU pair */
    if (i > 0 && c.filter(Boolean).length === 2 && /^(ml|min|µl|ul)$/i.test(c[0]) && /^m?AU$/i.test(c[1])) { const nm0 = (csvSplit(lines[i-1], dd)[0] || '').trim(), k0 = curveKind(nm0, c[1]); if (k0 === 'uv' || (k0 === 'other' && isAltUv(nm0, c[1]))) { u = i; d = dd; break; } }
  }
  if (u < 1) return null;
  const sp = L => csvSplit(L, d);
  const names = sp(lines[u-1]).map(s => s.trim()), units = sp(lines[u]).map(s => s.trim());
  const curves = [];
  for (let c=0;c<units.length-1;c+=2){ const nm = names[c] || ''; if (!nm) continue;
    /* UNICORN 6/7 names (UV 1_280, Conductivity) and UNICORN 5 names with a run prefix (run12:10_UV1_280nm, run12:10_Cond) */
    curves.push({name: nm, xu: units[c], yu: units[c+1], col: c, kind: curveKind(nm, units[c+1]), xs: [], ys: [], ev: [], sat: 0, satMax: -Infinity}); }
  for (let i=u+1;i<lines.length;i++){ const L = lines[i]; if (!L) continue; const f = sp(L);
    for (const cv of curves){ const xs = f[cv.col]; if (xs === undefined || xs === '') continue; const xi = toNumInfo(xs, d !== ','); if (!xi || !isFinite(xi.v)) continue;
      const v = (f[cv.col+1] || '').trim();
      if (cv.kind === 'frac' || cv.kind === 'log' || cv.kind === 'inj') cv.ev.push({x: xi.v, label: clean(v)});
      else { const yi = toNumInfo(v, d !== ','); if (yi && isFinite(yi.v)) { cv.xs.push(xi.v); cv.ys.push(yi.v); if (yi.sat) { cv.sat++; cv.satMax = Math.max(cv.satMax, Math.abs(yi.v)); } } } } }
  curves.forEach(cv => { if (cv.xs.length > 1) { const cl = cleanXY(cv.xs, cv.ys); cv.xs = cl.xs; cv.ys = cl.ys; cv.dupX = cl.dupX; cv.dupDiff = cl.dupDiff; } });
  const ak = aktaFromCurves(curves, fname, {delimiter: d});
  if (!ak) {
    /* Diagnose only rejected exports: one usable UV curve is enough, and other channels remain optional. */
    let uvs = curves.filter(c => c.kind === 'uv'); if (!uvs.length) uvs = curves.filter(c => c.kind === 'other' && isAltUv(c.name, c.yu));
    return noUvMsg(uvs, cv => { let hasX = false, hasY = false;
      for (let i=u+1;i<lines.length;i++) { const f = sp(lines[i]); hasX = hasX || isFinite(toNum(f[cv.col] || '', d !== ',')); hasY = hasY || isFinite(toNum(f[cv.col+1] || '', d !== ',')); }
      return {hasX, hasY}; });
  }
  return ak;
}
/* what a UNICORN curve is, from its name and unit. UV path length (cm) and derived UV curves (UV_CUT_TEMP@100) are not traces */
function curveKind(nm, yu){ yu = yu || '';
  const base = nm.replace(/^.*[:_](?=(UV|Cond|Conc|Fraction|Inject|Logbook|Run Log|Gradient|pH|Pres|Temp))/i, '');
  if (/uv.*path/i.test(base) && /^(cm|mm)$/i.test(yu.trim())) return 'uvpath';
  return (/^UV/i.test(base) || (/\bUV\b/i.test(base) && /^m?au$/i.test(yu.trim()))) ? (/path|@|cut_temp/i.test(base) || (yu && !/mau|au/i.test(yu)) ? 'other' : 'uv') : /flow/i.test(base) && /ml\/min/i.test(yu) ? 'flow' : /temp/i.test(base) && /°?c/i.test(yu) ? 'temp' : /^cond/i.test(base) ? 'cond' : /^(conc|gradient)|%\s*B/i.test(base) ? 'grad' : /^frac/i.test(base) ? 'frac' : /^inject/i.test(base) ? 'inj' : /log/i.test(base) ? 'log' : 'other'; }
function uvPathMm(curves){ const c = curves.find(q => q.kind === 'uvpath' && /^(cm|mm)$/i.test((q.yu || '').trim()) && q.ys && q.ys.some(y => isFinite(y) && y > 0));
  if (!c) return null; const v = c.ys.filter(y => isFinite(y) && y > 0).sort((a, b) => a - b), m = v[v.length >> 1] * (/^cm$/i.test(c.yu.trim()) ? 10 : 1); return m >= 0.5 ? +m.toFixed(3) : null; }
function aktaFromCurves(curves, fname, extra){
  /* a file whose only UV curve is a method-derived one ("UV@01,SHFT") is still an ÄKTA run: use that curve when there is no plain UV (#2072) */
  let uvs = curves.filter(c => c.kind === 'uv' && c.xs.length > 1); if (!uvs.length) uvs = curves.filter(c => c.kind === 'other' && c.xs.length > 1 && /(^|[:_])UV[^a-z]/i.test(c.name) && /^m?au$/i.test(String(c.yu || '').trim())); if (!uvs.length) return null;
  if (uvs.length > 1) { const idx280 = uvs.reduce((a, c, i) => (uvWavelengthOf(c.name) === 280 && a.push(i), a), []); if (idx280.length === 1 && idx280[0] > 0) uvs.unshift(uvs.splice(idx280[0], 1)[0]); }
  const pick = k => curves.find(c => c.kind === k && c.xs.length > 1) || null;
  const fr = (curves.find(c => c.kind === 'frac') || {ev: []}).ev.slice().sort((a,b)=>a.x-b.x);
  const log = (curves.find(c => c.kind === 'log') || {ev: []}).ev;
  const injEv = (curves.find(c => c.kind === 'inj') || {ev: []}).ev[0];
  const curveMax = arrMax(uvs[0].xs); let evMax = -Infinity; fr.concat(log).forEach(e => { if (e.x > evMax) evMax = e.x; });
  let shift = 0;
  if (injEv && isFinite(evMax) && Math.abs(curveMax + injEv.x - evMax) < Math.abs(curveMax - evMax)) shift = injEv.x;
  /* a run logged from the method start keeps its injection volume (injX); applyInjShift moves it back when the run is size exclusion */
  const injX = !shift && injEv && injEv.x > 0.5 ? injEv.x : null;
  const phases = log.filter(e => /^Phase /.test(e.label) && !/Method Settings/i.test(e.label)).map(e => ({x: e.x - shift, label: e.label.replace(/^Phase /, '')}));
  const mrun = (log.find(e => /Method Run/.test(e.label)) || {}).label || '', rt = parseRunTime(mrun), method = ((mrun.match(/Method:\s*(.*?)(?:\s+Result:|\s+User\s|$)/) || [])[1] || '').trim();
  /* the logged end of fractionation, worded loosely ("Fractionation stopped", "End fractionation", "Frac off"); the last such entry wins */
  const feEv = log.filter(e => /frac\w*[\s_:,.-]*(stop|end|off|finish|complet)|(stop|end|finish|complet)\w*[\s_:,.-]*frac/i.test(e.label) && !/start/i.test(e.label)).map(e => e.x), fracEnd = feEv.length ? Math.max(...feEv) : null;
  const med = c => { if (!c || c.ys.length < 3) return null; const v = c.ys.filter(y => y > 0).sort((a, b) => a - b); return v.length ? v[v.length >> 1] : null; };
  const flowMed = med(pick('flow')), tempMed = med(pick('temp')), pathAuto = uvPathMm(curves);
  /* UNICORN logs the column it was told: "Base CV, 0.962 {ml}, HisTrap FF, 1 ml" */
  const cvl = log.map(e => /Base CV,\s*(?:Vc\s*=\s*)?([\d.]+)\s*\{ml\},\s*([^,]+)(?:,\s*([\d.]+)\s*ml)?/i.exec(e.label)).find(Boolean), colLog = cvl && !/^any$/i.test(cvl[2].trim()) ? `${cvl[2].trim()}${cvl[3] ? ` ${+cvl[3]} mL` : ''}` : '', cvLog = cvl ? +cvl[1] : null;
  const sat = uvs.reduce((s, c) => s + (c.sat || 0), 0), satMax = uvs.reduce((m, c) => c.sat && isFinite(c.satMax) ? Math.max(m, c.satMax) : m, -Infinity);
  const dupX = uvs.reduce((s, c) => s + (c.dupX || 0), 0), dupDiff = uvs.reduce((s, c) => s + (c.dupDiff || 0), 0);
  return {name: tidyName(fname), file: fname, flowAuto: flowMed, tempAuto: tempMed, colLog, cvLog, uvs: uvs.map(c => ({name: c.name, yu: c.yu, xs: c.xs, ys: c.ys})), grad: pick('grad'), cond: pick('cond'),
    fracs: fr.map(e => ({x: e.x - shift, label: e.label})), fracEnd: fracEnd == null ? null : fracEnd - shift, phases, shift, injX, injShift: null, xu: uvs[0].xu, method, time: rt ? rt.t : null, timeStr: rt ? rt.str : '', saturated: sat, satMax: isFinite(satMax) ? satMax : NaN, dupX, dupDiff, ...(pathAuto != null ? {path: String(pathAuto), pathFromFile: true} : null), ...(extra || {})};
}
