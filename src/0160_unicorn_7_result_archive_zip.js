/* ---------- UNICORN 7 result archive (.zip) ---------- */
/* the archive and each curve inside it are zip files, the curves in zip64 form; their points are .NET float arrays */
async function inflateRaw(u8){ const s = new Blob([u8]).stream().pipeThrough(new DecompressionStream('deflate-raw')); return new Uint8Array(await new Response(s).arrayBuffer()); }
function readZipCD(u8, dv){
  let p = u8.length - 22, minP = Math.max(0, u8.length - 65557), eocd = -1;
  while (p >= minP) {
    if (dv.getUint32(p, true) === 0x06054b50) {
      const cl = dv.getUint16(p + 20, true);
      if (p + 22 + cl === u8.length) { eocd = p; break; }
    }
    p--;
  }
  if (eocd < 0) return null;
  let cdOff = dv.getUint32(eocd + 16, true), cdSize = dv.getUint32(eocd + 12, true);
  if (eocd >= 20 && dv.getUint32(eocd - 20, true) === 0x07064b50) {
    const z64Off = Number(dv.getBigUint64(eocd - 20 + 8, true));
    if (z64Off >= 0 && z64Off + 56 <= u8.length && dv.getUint32(z64Off, true) === 0x06064b50) {
      cdSize = Number(dv.getBigUint64(z64Off + 40, true));
      cdOff = Number(dv.getBigUint64(z64Off + 48, true));
    }
  }
  if (cdOff < 0 || cdSize < 0 || cdOff + cdSize > u8.length) return null;
  const cdMap = new Map(); let c = cdOff, cdEnd = cdOff + cdSize;
  while (c + 46 <= cdEnd && dv.getUint32(c, true) === 0x02014b50) {
    const flag = dv.getUint16(c + 8, true), meth = dv.getUint16(c + 10, true);
    let cs = dv.getUint32(c + 20, true), us = dv.getUint32(c + 24, true);
    const nl = dv.getUint16(c + 28, true), xl = dv.getUint16(c + 30, true), cl = dv.getUint16(c + 32, true);
    let lhOff = dv.getUint32(c + 42, true);
    if (c + 46 + nl + xl + cl > cdEnd) return null;
    const name = new TextDecoder().decode(u8.subarray(c + 46, c + 46 + nl));
    let k = c + 46 + nl, xe = k + xl, isZip64 = false;
    while (k + 4 <= xe) {
      const id = dv.getUint16(k, true), sz = dv.getUint16(k + 2, true);
      if (k + 4 + sz > xe) return null;
      if (id === 1) {
        isZip64 = true;
        let q = k + 4, qe = q + sz;
        if (us === 0xffffffff && q + 8 <= qe) { us = Number(dv.getBigUint64(q, true)); q += 8; }
        if (cs === 0xffffffff && q + 8 <= qe) { cs = Number(dv.getBigUint64(q, true)); q += 8; }
        if (lhOff === 0xffffffff && q + 8 <= qe) { lhOff = Number(dv.getBigUint64(q, true)); q += 8; }
      }
      k += 4 + sz;
    }
    if (lhOff < 0 || lhOff + 30 > u8.length) return null;
    cdMap.set(lhOff, {name, meth, cs, us, flag, isZip64});
    c += 46 + nl + xl + cl;
  }
  return cdMap;
}
function zipList(u8){ const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), out = new Map(); let i = 0, cd = null;
  while (i + 30 <= u8.length && dv.getUint32(i, true) === 0x04034b50) {
    const flag = dv.getUint16(i + 6, true), meth = dv.getUint16(i + 8, true), nl = dv.getUint16(i + 26, true), xl = dv.getUint16(i + 28, true); let cs = dv.getUint32(i + 18, true), us = dv.getUint32(i + 22, true);
    if (i + 30 + nl > u8.length) throw new Error('truncated zip header');
    const name = new TextDecoder().decode(u8.subarray(i + 30, i + 30 + nl)); let k = i + 30 + nl; const xe = k + xl;
    if (xe > u8.length) throw new Error('truncated zip extra');
    let isZip64 = false;
    while (k + 4 <= xe) { const id = dv.getUint16(k, true), sz = dv.getUint16(k + 2, true); if (id === 1) { isZip64 = true; let q = k + 4; if (us === 0xffffffff && q + 8 <= xe) { us = Number(dv.getBigUint64(q, true)); q += 8; } if (cs === 0xffffffff && q + 8 <= xe) { cs = Number(dv.getBigUint64(q, true)); q += 8; } } k += 4 + sz; }
    if ((flag & 8) && (!cs || cs === 0xffffffff)) {
      if (!cd) cd = readZipCD(u8, dv);
      const ce = cd ? cd.get(i) : null;
      if (!ce || ce.name !== name) throw new Error('zip with data descriptors');
      cs = ce.cs; us = ce.us; if (ce.isZip64) isZip64 = true;
    }
    if (xe + cs > u8.length) throw new Error('truncated zip payload');
    out.set(name, {meth, data: u8.subarray(xe, xe + cs)}); i = xe + cs;
    if (flag & 8) {
      if (i + 4 <= u8.length && dv.getUint32(i, true) === 0x08074b50) i += 4;
      const descSz = isZip64 ? 20 : 12;
      if (i + descSz > u8.length) throw new Error('truncated zip descriptor');
      i += descSz;
    } }
  return out; }
async function zipGet(map, name){ const e = map.get(name); if (!e) return null; return e.meth === 8 ? inflateRaw(e.data) : e.meth === 0 ? e.data : null; }
function netFloats(u8, dt){ if (!u8) return []; if (u8.length >= 27 && u8[0] === 0x00 && u8[1] === 0x01 && u8[2] === 0x00 && u8[3] === 0x00 && u8[4] === 0x00 && u8[17] === 0x0f) { const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), n = dv.getInt32(22, true), t = u8[26], w = t === 0x0b ? 4 : t === 0x06 ? 8 : 0; if (!w || n < 0 || 27 + n*w > u8.length) return []; const out = new Array(n);
    for (let k = 0; k < n; k++) out[k] = w === 4 ? dv.getFloat32(27 + 4*k, true) : dv.getFloat64(27 + 8*k, true); return out; }
  const width = /^System\.Single\[\]$/i.test(String(dt || '').trim()) ? 4 : /^System\.Double\[\]$/i.test(String(dt || '').trim()) ? 8 : 0;
  if (!width || u8.length % width) return []; const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), out = new Array(u8.length / width);
  for (let k = 0; k < out.length; k++) out[k] = width === 4 ? dv.getFloat32(4*k, true) : dv.getFloat64(8*k, true); return out; }
async function isUnicornZip(f){ if (!/\.zip$/i.test(f.name)) return false; try { const m = zipList(new Uint8Array(await f.arrayBuffer())); return [...m.keys()].some(k => /(?:^|\/)[^/]*Chrom\.\d+\.Xml$/i.test(k)); } catch (e) { return false; } }
async function parseUnicornZip(buf, fname){
  const m = zipList(new Uint8Array(buf)), cx = [...m.keys()].filter(k => /(?:^|\/)[^/]*Chrom\.\d+\.Xml$/i.test(k)).sort()[0]; if (!cx) return null;
  const doc = new DOMParser().parseFromString(new TextDecoder().decode(await zipGet(m, cx)), 'text/xml');
  if (doc.querySelector('parsererror') || doc.getElementsByTagName('parsererror').length > 0) return {bad: `${cx.split('/').pop()} is malformed XML`};
  const kid = (el, t) => { const c = [...el.children].find(x => x.tagName === t); return c ? c.textContent : ''; };
  const curves = [], lost = []; let path = null, uvInfo = null, normNote = '';
  for (const c of doc.querySelectorAll('Curves > Curve')) { const nm = kid(c, 'Name'), yu = kid(c, 'AmplitudeUnit'), kind = curveKind(nm, yu); if (!['uv', 'uvpath', 'cond', 'grad', 'flow', 'temp'].includes(kind)) continue;
    const pts = [...c.querySelectorAll('CurvePoints > CurvePoint')], cp = pts.find(p => kid(p, 'IsFullResolution') === 'true') || pts[0], fn = cp ? kid(cp, 'BinaryCurvePointsFileName') : '';
    /* a curve the archive lists but whose points are absent or unreadable is reported, not dropped silently */
    let xs = [], ys = []; try { const inner = fn ? await zipGet(m, cx.slice(0, cx.lastIndexOf('/') + 1) + fn) || await zipGet(m, fn) : null; if (inner) { const im = zipList(inner), type = async n => new TextDecoder().decode(await zipGet(im, n) || new Uint8Array()); xs = netFloats(await zipGet(im, 'CoordinateData.Volumes'), await type('CoordinateData.VolumesDataType')); ys = netFloats(await zipGet(im, 'CoordinateData.Amplitudes'), await type('CoordinateData.AmplitudesDataType')); } } catch (e) { xs = []; ys = []; }
    const rawN = Math.min(xs.length, ys.length), cl = cleanXY(xs.slice(0, rawN).map(v => Math.round(v*1e5)/1e5), ys.slice(0, rawN)); if (cl.xs.length < (kind === 'uvpath' ? 1 : 2)) { if (kind !== 'uvpath') lost.push({nm, kind}); continue; }
    if (kind === 'uv' && !uvInfo) { const ui = c.querySelector('CurveUVInfo'); if (ui && (parseFloat(kid(ui, 'UVPathLength')) > 0 || parseFloat(kid(ui, 'NominalUVPathLength')) > 0)) uvInfo = ui; }
    curves.push({name: nm, num: kid(c, 'CurveNumber').trim(), xu: kid(c, 'VolumeUnit') || 'ml', yu, kind, xs: cl.xs, ys: cl.ys, ev: []}); }
  const pathCurveMm = uvPathMm(curves);
  if (uvInfo) { const norm = /^true$/i.test(kid(uvInfo, 'IsUVValuesNormalizedToNominalUVPathLength').trim()), nom = parseFloat(kid(uvInfo, 'NominalUVPathLength')), rawP = parseFloat(kid(uvInfo, 'UVPathLength')), pUnit = kid(uvInfo, 'UVPathLengthUnit').trim();
    let effP = norm && nom > 0 ? nom : rawP, physP = rawP > 0 ? rawP : NaN;
    if (/^cm$/i.test(pUnit) || (!pUnit && pathCurveMm >= 0.5 && ((effP > 0 && effP < 0.5) || (physP > 0 && physP < 0.5 && Math.abs(physP*10 - pathCurveMm) < 0.05)))) { effP *= 10; if (physP > 0) physP *= 10; }
    if (effP > 0) { path = +effP.toFixed(3); if (norm && nom > 0 && physP > 0 && Math.abs(path - +physP.toFixed(3)) > 1e-6) normNote = `UV normalized to ${path} mm nominal path (physical cell ${+physP.toFixed(3)} mm)`; } }
  for (const ec of doc.querySelectorAll('EventCurves > EventCurve')) { const t = ec.getAttribute('EventCurveType') || '', kind = /^frac/i.test(t) ? 'frac' : /^inject/i.test(t) ? 'inj' : /log/i.test(t) ? 'log' : ''; if (!kind) continue;
    curves.push({name: t, xu: 'ml', yu: '', kind, xs: [], ys: [], ev: [...ec.querySelectorAll('Event')].map(e => ({x: parseFloat(kid(e, 'EventVolume')), label: kid(e, 'EventText')})).filter(e => isFinite(e.x))}); }
  const ak = aktaFromCurves(curves, fname, path != null ? {path: String(path), pathFromFile: true} : null), uvLost = lost.find(c => c.kind === 'uv');
  if (!ak) return uvLost ? {bad: `its UV curve (${uvLost.nm}) has no readable data points`} : {bad: 'has no usable UV traces'};
  if (lost.length) ak.lost = lost.map(c => c.nm);
  if (normNote) ak.normNote = normNote;
  const uc = unicornPeaks(doc, curves, kid); if (uc.length) ak.ucPeaks = uc;
  return ak; }
/* the peaks UNICORN integrated itself (#2197), kept only to compare with the app's areas. Volumes may count from the injection while the curve counts from
   the start of the method, or the other way round, so of the three readings the one whose peak tops sit highest on the trace is used */
function unicornPeaks(doc, curves, kid){
  const out = [], inj = ((curves.find(c => c.kind === 'inj') || {ev: []}).ev[0] || {}).x || 0, num = (el, t) => { const v = kid(el, t).trim(); return v === '' ? NaN : +v; };
  for (const tb of doc.querySelectorAll('PeakTables > PeakTable')) { const n = tb.querySelector('DataCurve > CurveNumber'), cv = n && curves.find(c => c.kind === 'uv' && c.num === n.textContent.trim()); if (!cv || !/^ml$/i.test(cv.xu)) continue;
    const hu = tb.querySelector('PeakUnit > HeightUnit'), k = /^au$/i.test(((hu && hu.textContent) || cv.yu).trim()) ? 1000 : 1;
    const P = [...tb.querySelectorAll('Peaks > Peak')].map(e => ({uv: cv.name, name: kid(e, 'Name').trim(), a: num(e, 'StartPeakRetention'), b: num(e, 'EndPeakRetention'), x: num(e, 'MaxPeakRetention'), area: num(e, 'Area')*k})).filter(q => q.b > q.a && q.area > 0); if (!P.length) continue;
    const at = x => { const i = lowerBound(cv.xs, x); return x < cv.xs[0] || i >= cv.xs.length ? -1e9 : cv.ys[i]; }, score = d => P.reduce((t, q) => t + at((isFinite(q.x) ? q.x : (q.a + q.b)/2) + d), 0), d = [0, inj, -inj].reduce((m, v) => score(v) > score(m) ? v : m, 0);
    P.forEach(q => out.push({uv: q.uv, name: q.name, a: q.a + d, b: q.b + d, area: q.area})); }
  return out;
}

