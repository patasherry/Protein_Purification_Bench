/* ---------- parsing: generic ---------- */
const NUM = /^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?([A-Za-z])?$/;
const SAT_NUM = /^(?:([<>]=?)\s*)?([-+]?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?)(?:\s*([*#]+))?$/;
let satCount = 0;
function decode(buf){
  const b = new Uint8Array(buf);
  if (b[0]===0xFF && b[1]===0xFE) return new TextDecoder('utf-16le').decode(b.subarray(2));
  if (b[0]===0xFE && b[1]===0xFF) return new TextDecoder('utf-16be').decode(b.subarray(2));
  let z = 0; const m = Math.min(b.length, 4000);
  for (let i=1;i<m;i+=2) if (b[i]===0) z++;
  if (m > 40 && z > m/4) return new TextDecoder('utf-16le').decode(b);
  /* #1848: instruments on Windows often save ANSI (Windows-1252) text, where "µl" is the single byte 0xB5. Read as UTF-8 that byte became U+FFFD,
     the unit test failed and a µL axis was taken as mL. Bytes that are not valid UTF-8 are therefore read as Windows-1252 (ASCII is the same in both). */
  try { return new TextDecoder('utf-8', {fatal: true}).decode(b); } catch (e) { return new TextDecoder('windows-1252').decode(b); }
}
const clean = f => f.trim().replace(/^"(.*)"$/,'$1').trim();
function splitLine(L, d){ return d === 'ws' ? L.trim().split(/\s+/) : L.split(d); }
/* after the delimiter is chosen: a quoted comma or semicolon ("UV, 280 nm") stays in its field; whitespace, tabs and lines with unbalanced quotes split as before */
function splitFields(L, d){ return (d === ',' || d === ';') && L.includes('"') && !((L.match(/"/g) || []).length % 2) ? csvSplit(L, d) : splitLine(L, d); }
/* Generic chromatogram and ÄKTA CSV values use this directly; NanoDrop first applies its delimiter-specific decimal normalization. Zero is a measurement, while blank and malformed fields are not. */
function parseMeas(v){ const s = clean(String(v ?? '')); if (!s) return null; const m = SAT_NUM.exec(s); if (m && (m[1] || m[3])) { const n = parseFloat(m[2]); return {v: n, sat: !!(m[3] || (m[1] && (m[1][0] === '>' || n < 0)))}; } return NUM.test(s) ? {v: parseFloat(s), sat: false} : null; }
function measurementNumber(v){ const r = parseMeas(v); if (!r) return null; if (r.sat) satCount++; return r.v; }
function toNumInfo(f, dc){ f = clean(String(f ?? '')); if (dc) f = f.replace(/^(?:[<>]=?\s*)?[-+]?\d+,\d+(?:[eE][-+]?\d+)?(?:\s*[*#]+)?$/, m => m.replace(',', '.')); return parseMeas(f); }
function toNum(f, dc){ const r = toNumInfo(f, dc); if (!r) return NaN; if (r.sat) satCount++; return r.v; }
function cleanXY(xs, ys){
  const pts = []; let sorted = true;
  for (let i = 0; i < xs.length; i++) { const x = xs[i], y = ys[i]; if (x == null || y == null || !isFinite(x) || !isFinite(y)) continue; if (pts.length && x < pts[pts.length - 1][0]) sorted = false; pts.push([+x, +y]); }
  if (!sorted) pts.sort((a, b) => a[0] - b[0]);
  const ox = [], oy = []; let dupX = 0, dupDiff = 0;
  for (let i = 0; i < pts.length; ) {
    const x = pts[i][0]; let sum = pts[i][1], n = 1, diff = false;
    while (i + n < pts.length && pts[i + n][0] === x) { if (Math.abs(pts[i + n][1] - pts[i][1]) > 1e-12) diff = true; sum += pts[i + n][1]; n++; }
    ox.push(x); oy.push(n > 1 ? sum / n : sum);
    if (n > 1) { dupX += n - 1; if (diff) dupDiff += n - 1; }
    i += n;
  }
  return {xs: ox, ys: oy, dupX, dupDiff, sorted};
}
/* Identify a UV-Vis absorption wavelength (190-900 nm) from a column header while rejecting non-UV channels and numeric annotation columns. */
function uvWavelengthOf(h){
  const s = String(h || '').trim();
  if (!s) return null;
  if (/\b(time|min|sec|vol(?:ume)?|retention|cond(?:uctivity)?|temp(?:erature)?|pres(?:sure)?|flow|grad(?:ient)?|conc(?:entration)?|ph|index|idx|row|point|scan|frac(?:tion)?|tube|well|vial|peak|count|flag|status|note|annot(?:ation)?|path|cut_temp|pore|particle|diameter)\b|%\s*b\b|ms\/cm|°\s*c\b|\bbar\b|\bmpa\b|\bpsi\b|\bkda\b/i.test(s)) return null;
  const cleaned = s.replace(/\bref(?:erence)?\s*[:=]?\s*\d{3}(?:\.\d+)?(?:\s*,\s*\d+(?:\.\d+)?)?(?:\s*nm)?/ig, '');
  const valid = w => w >= 190 && w <= 900 ? w : null;
  let m = cleaned.match(/(?:^|[^0-9])(\d{3})(?:\.\d+)?\s*nm(?![a-z0-9])/i);
  if (m) return valid(+m[1]);
  m = cleaned.match(/(?:\b(?:uv|abs(?:orb(?:ance)?)?|dad\w*|pda\w*|tuv\w*)\s*(?:\d[\s_:-]+|[,_:-]\s*)?|\bsig(?:nal)?\s*=\s*|\ba_?)(\d{3})(?:\.\d+)?(?!\d)/i);
  if (m) {
    const after = cleaned.slice(m.index + m[0].length);
    if (!/^\s*(?:mm|µm|um|cm|ml|µl|ul|mg|µg|ug|kda|da|min|sec|hz|bar|mpa|psi|ms|°c)\b/i.test(after)) return valid(+m[1]);
  }
  return null;
}
function findUvCols(cols, rows, xc){
  const out = [];
  for (let c = 0; c < cols.length; c++) {
    if (c === xc) continue;
    const wl = uvWavelengthOf(cols[c]);
    if (wl == null) continue;
    let finiteCount = 0;
    for (const r of rows) { if (r[xc] != null && r[c] != null && isFinite(r[xc]) && isFinite(r[c])) finiteCount++; }
    if (finiteCount >= 2) out.push({col: c, wl, name: cols[c]});
  }
  if (out.length > 1) {
    const p280 = out.findIndex(u => u.wl === 280);
    if (p280 > 0) out.unshift(out.splice(p280, 1)[0]);
  }
  return out;
}
function parseEZStart(text){
  const lines = text.split(/\r\n|\n|\r/), rate = lines.map(L => /^\s*Sampling Rate\s*:\s*([-+]?\d*\.?\d+)(?:\s+[-+]?\d*\.?\d+)*\s*Hz\b/i.exec(L)).find(Boolean), points = lines.map(L => /^\s*Total Data Points\s*:\s*(\d+)(?:\s+\d+)*\s*Pts\b/i.exec(L)).find(Boolean);
  if (!rate || !points || !(+rate[1] > 0) || !(+points[1] > 1)) return null;
  const n = +points[1], vals = []; let sat = 0, satMax = -Infinity;
  for (const L of lines) { const q = parseMeas(L); if (q) { vals.push(q.v); if (q.sat) { sat++; satMax = Math.max(satMax, Math.abs(q.v)); } } }
  const channels = Math.floor(vals.length / n); if (!channels) return null;
  const rows = Array.from({length: n}, (_, i) => [i / (+rate[1] * 60)]);
  for (let c=0;c<channels;c++) for (let i=0;i<n;i++) rows[i].push(vals[c*n+i]);
  return {rows, cols: ['Time (min)', ...Array.from({length: channels}, (_, i) => `Channel ${i+1}`)], xc: 0, yc: 1, saturated: sat, satMax: isFinite(satMax) ? satMax : NaN};
}
function parseEmpowerArw(text, fname){
  const lines = text.split(/\r\n|\n|\r/), isArwExt = /\.arw$/i.test(String(fname || ''));
  const nonEmpty = [];
  for (let i = 0; i < lines.length && nonEmpty.length < 80; i++) if (lines[i].trim()) nonEmpty.push({i, s: lines[i]});
  if (!nonEmpty.length) return null;
  const empKey = s => /^(samplename|sample\s+name|samplesetname|sample\s+set\s+name|vial|inj|injection|injectionvolume|channel|channelname|channel\s+name|channelid|channel\s+id|channeldescr(?:iption)?|channel\s+descr(?:iption)?|processedchanneldescr\.?|processed\s+channel\s+descr\.?|dateacquired|date\s+acquired|acqmethod(?:set)?|acq\s+method(?:\s+set)?|runtime|run\s+time|systemname|system\s+name|dataname|wavelength)$/i.test(s.replace(/:$/, '').trim());
  const normKey = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  let meta = null, dataFrom = 0;
  for (let p = 0; p < Math.min(nonEmpty.length - 1, 12); p++) {
    for (const d of ['\t', ',', ';']) {
      const hk = splitFields(nonEmpty[p].s, d).map(clean);
      if (hk.length < (isArwExt ? 2 : 3)) continue;
      const hits = hk.filter(empKey).length;
      const hasCore = hk.some(k => /^(samplename|sample\s+name)$/i.test(k)) && hk.some(k => /^(vial|inj|injection|channel|channel\s*name|channel\s*descr(?:iption)?|processed\s*channel\s*descr\.?|acq\s*method(?:\s*set)?|date\s*acquired)$/i.test(k));
      if (!hasCore || hits < Math.min(hk.length, isArwExt ? 2 : 3)) continue;
      if (hk.some(k => /^(time|retention\s*time|volume)\b/i.test(k)) && hk.length <= 3) continue;
      const vk = splitFields(nonEmpty[p + 1].s, d).map(clean);
      if (hk.length > 2 && vk.length === 2 && vk.every(v => !isNaN(toNum(v, false)))) { meta = {}; dataFrom = nonEmpty[p].i + 1; break; }
      meta = {};
      hk.forEach((k, idx) => { const nk = normKey(k); if (nk && vk[idx] != null && vk[idx] !== '') meta[nk] = vk[idx]; });
      dataFrom = nonEmpty[p + 1].i + 1; break;
    }
    if (meta) break;
  }
  if (!meta) {
    const kv = {}; let kvHits = 0, lastKv = -1;
    for (let p = 0; p < Math.min(nonEmpty.length, 30); p++) {
      const L = nonEmpty[p].s;
      let k = '', v = '';
      for (const d of ['\t', ',', ';']) {
        const fs = splitFields(L, d).map(clean).filter((_, idx, a) => idx < a.length - 1 || a[idx] !== '');
        if (fs.length === 2 && empKey(fs[0])) { k = fs[0]; v = fs[1]; break; }
      }
      if (!k) {
        const m = /^\s*"?([A-Za-z][A-Za-z0-9 .]{1,28}?)"?\s*:\s*(.+?)\s*$/.exec(L);
        if (m && empKey(m[1])) { k = m[1]; v = clean(m[2]); }
      }
      if (k) { kv[normKey(k)] = v; kvHits++; lastKv = nonEmpty[p].i; }
      else if (kvHits) break;
    }
    if (kvHits >= 2 && (kv.samplename || kv.channel || kv.channelname || kv.channeldescription || kv.processedchanneldescr)) { meta = kv; dataFrom = lastKv + 1; }
  }
  if (!meta) return null;
  let best = null;
  const tail = lines.slice(dataFrom), sample = tail.length > 6000 ? tail.slice(0, 3000).concat(tail.slice(-3000)) : tail, qdc = sample.some(L => /"\s*(?:[<>]=?\s*)?[-+]?\d+,\d+/.test(L));
  for (const d of ['\t', ',', ';', 'ws']) for (const dc of (d === ',' && !qdc ? [false] : [false, true])) {
    let cnt = 0, sc = 0;
    for (const L of sample) { if (!L.trim()) continue; let k = 0, bad = 0; for (const f of splitFields(L, d)) { if (!isNaN(toNum(f, dc))) k++; else if (f.trim()) bad++; } if (k >= 2) { cnt++; sc += k - bad; } }
    if (!best || (cnt >= 2) > (best.cnt >= 2) || ((cnt >= 2) === (best.cnt >= 2) && sc > best.sc)) best = {d, dc, cnt, sc};
  }
  if (!best || best.cnt < 2) throw new Error('has no data points');
  const {d, dc} = best, runsN = []; let cr = null;
  for (let i = dataFrom; i < lines.length; i++) {
    const L = lines[i]; if (!L.trim()) { cr = null; continue; }
    const rawFs = splitFields(L, d); while (rawFs.length > 2 && !rawFs[rawFs.length - 1].trim()) rawFs.pop();
    const infos = rawFs.map(f => toNumInfo(f, dc)), nums = infos.map(q => q ? q.v : NaN);
    let k = 0; for (const v of nums) if (!isNaN(v)) k++;
    if (k >= 2) { if (!cr) { cr = {start: i, rows: [], sats: []}; runsN.push(cr); } cr.rows.push(nums); cr.sats.push(infos.map(q => !!(q && q.sat))); cr.end = i; } else cr = null;
  }
  const run = runsN.length ? runsN.reduce((a, b) => b.rows.length > a.rows.length ? b : a) : null;
  if (!run || run.rows.length < 2) throw new Error('has no data points');
  if (run.rows[0].length !== 2) return null;
  let subHdr = null;
  for (let j = run.start - 1; j >= Math.max(dataFrom, run.start - 3); j--) {
    if (!lines[j].trim()) continue;
    const fs = splitFields(lines[j], d).map(clean);
    if (fs.length === 2 && fs.every(f => f && isNaN(toNum(f, dc)))) { subHdr = fs; break; }
  }
  const smp = meta.samplename || '';
  const chRaw = [meta.processedchanneldescr, meta.channeldescription, meta.channel, meta.channelname].filter(Boolean);
  const chLabel = chRaw[0] || '';
  const chAll = chRaw.concat([meta.wavelength ? (/nm/i.test(meta.wavelength) ? meta.wavelength : meta.wavelength + ' nm') : '', (subHdr && subHdr[1]) || '']).filter(Boolean).join(' ');
  let wl = null;
  for (const s of chRaw.concat([chAll])) { const w = uvWavelengthOf(s) || (+uvWl({name: s}) || null); if (w) { wl = w; break; } }
  if (!wl && meta.wavelength) { const wm = String(meta.wavelength).match(/(\d{3})(?:\.\d+)?/); if (wm && +wm[1] >= 190 && +wm[1] <= 900) wl = +wm[1]; }
  const isAlreadyMau = /\bmau\b/i.test(chAll);
  /* a fluorescence channel names its excitation and emission ("2475ChA ex280/em350"); the 280 in it is not a UV wavelength (#2017) */
  const exEm = chAll.match(/\bex\s*(\d{3})\s*(?:nm)?\s*\/?\s*em\s*(\d{3})/i), isFlr = !!exEm || /\b(2475|flr|fluor(?:escence)?)\b/i.test(chAll);
  const isNonUv = isFlr || !wl && /\b(flr|fluor(?:escence)?|ri|refractive|cond(?:uctivity)?|elsd|cad|pressure|temp(?:erature)?)\b/i.test(chAll);
  const isUv = !isNonUv && (wl != null || /\b(uv|tuv|pda|dad|abs(?:orb(?:ance)?)?|248[79]|299[68]|au)\b/i.test(chAll) || !chAll);
  let maxAbs = 0;
  for (const r of run.rows) { const ay = Math.abs(r[1]); if (isFinite(ay) && ay > maxAbs) maxAbs = ay; }
  const scale = isUv && !isAlreadyMau && maxAbs <= 5 ? 1000 : 1;
  const rows = scale === 1 ? run.rows : run.rows.map(r => [r[0], r[1] * scale]);
  const cols = ['Time (min)', isUv ? 'Absorbance (mAU)' : isFlr ? `Fluorescence${exEm ? ` (ex ${exEm[1]}/em ${exEm[2]} nm)` : ''}` : (chLabel || 'Signal')];
  const baseName = String(fname || '').replace(/\.[^.]+$/, '');
  const traceName = smp && chLabel ? (smp.toLowerCase().includes(chLabel.toLowerCase()) ? smp : `${smp} (${chLabel})`) : smp ? smp : chLabel ? (baseName ? `${baseName} (${chLabel})` : chLabel) : undefined;
  const satByCol = [0, 1].map(c => run.sats.reduce((s, sr) => s + (sr[c] ? 1 : 0), 0));
  let satMax = -Infinity;
  rows.forEach((r, idx) => { const sr = run.sats[idx]; if (sr[1] && isFinite(r[1])) satMax = Math.max(satMax, Math.abs(r[1])); });
  const cl = cleanXY(rows.map(r => r[0]), rows.map(r => r[1]));
  return Object.assign({rows, cols, xc: 0, yc: 1, uvCols: wl && !isFlr ? [{col: 1, wl, name: chLabel || `${wl} nm`}] : [], skipped: 0, retained: {start: run.start + 1, end: run.end + 1, count: rows.length}, discarded: [], saturated: satByCol[1] + satByCol[0], satByCol, satMax: isFinite(satMax) ? satMax : NaN, dupX: cl.dupX, dupDiff: cl.dupDiff},
    traceName ? {name: traceName} : null, wl && !isFlr ? {uvWl: String(wl)} : null);
}
function parseText(text, fname){
  const lines = text.split(/\r\n|\n|\r/);
  const ez = parseEZStart(text); if (ez) return ez;
  const arw = parseEmpowerArw(text, fname); if (arw) return arw;
  const sample = lines.length > 6000 ? lines.slice(0,3000).concat(lines.slice(-3000)) : lines, qdc = sample.some(L => /"\s*(?:[<>]=?\s*)?[-+]?\d+,\d+/.test(L));
  let best = null;
  for (const d of ['\t', ',', ';', 'ws']) for (const dc of (d === ',' && !qdc ? [false] : [false, true])) {
    /* score each delimiter by numeric fields minus leftover text fields on data lines, so 0,5;1,2 (decimal commas) splits on ; not , */
    let cnt = 0, sc = 0;
    for (const L of sample) { if (!L.trim()) continue; let k = 0, bad = 0; for (const f of splitFields(L,d)) { if (!isNaN(toNum(f,dc))) k++; else if (f.trim()) bad++; } if (k >= 2) { cnt++; sc += k - bad; } }
    if (!best || (cnt >= 3) > (best.cnt >= 3) || ((cnt >= 3) === (best.cnt >= 3) && sc > best.sc)) best = {d, dc, cnt, sc};
  }
  if (!best || best.cnt < 3) {
    /* a single column of signal values (some detectors export only that): plot against point number */
    const vals = []; let head = null, sat = 0, satMax = -Infinity; for (const L of lines) { const t = L.trim(); if (!t) continue; const q = toNumInfo(t, false) || toNumInfo(t, true); if (q && !isNaN(q.v)) { vals.push(q.v); if (q.sat) { sat++; satMax = Math.max(satMax, Math.abs(q.v)); } } else if (!vals.length) head = clean(t); }
    if (vals.length >= 20) return {rows: vals.map((v, i) => [i + 1, v]), cols: ['Point number', head || 'Signal'], xc: 0, yc: 1, saturated: sat, satMax: isFinite(satMax) ? satMax : NaN};
    /* the column header of an export with no points can sit under a long metadata block (LabSolutions ASCII: [Header], [Sample Information], ...) */
    const isChrom = lines.slice(0, 200).some(L => { const s = L.trim(); if (!s) return false;
      for (const d of ['\t', ',', ';']) { const fs = splitFields(s, d).map(clean);
        if (fs.length >= 2 && fs.some(f => /\b(time|min|sec|vol(?:ume)?|ml|retention)\b/i.test(f)) && fs.some(f => /\b(uv|absorb(?:ance)?|sig(?:nal)?|mau|au|od|fluor(?:escence)?|intensity|resp(?:onse)?|\d{3}\s*nm)\b/i.test(f))) return true; }
      return false; });
    if (isChrom) throw new Error('has no data points');
    throw new Error('No numeric columns found');
  }
  const {d, dc} = best; const runsN = []; let cr = null;
  lines.forEach((L, i) => {
    if (!L.trim()) { cr = null; return; }
    const infos = splitFields(L, d).map(f => toNumInfo(f, dc)), nums = infos.map(q => q ? q.v : NaN); let k = 0; for (const v of nums) if (!isNaN(v)) k++;
    if (k >= 2) { if (!cr) { cr = {start:i, rows:[], sats:[]}; runsN.push(cr); } cr.rows.push(nums); cr.sats.push(infos.map(q => !!(q && q.sat))); cr.end = i; } else cr = null;
  });
  const run = runsN.reduce((a,b) => b.rows.length > a.rows.length ? b : a);
  if (!run || run.rows.length < 2) throw new Error('has no data points');
  /* a row with an unreadable value (0bad, a blank cell) splits the data and only the longest block is kept: count the rows left out on either side, up to the last readable row, so they are not dropped silently */
  const w = run.rows[0].length, lostOn = (i, step) => { let n = 0, nb = 0; for (; i >= 0 && i < lines.length; i += step) { if (!lines[i].trim()) continue; const fs = splitFields(lines[i], d); let k = 0; for (const f of fs) if (!isNaN(toNum(f, dc))) k++; if (fs.length !== w || !k) break; if (k < 2) nb++; else { n += nb + 1; nb = 0; } } return n; };
  const skipped = lostOn(run.start - 1, -1) + lostOn(run.end + 1, 1);
  /* a multi-block file can contain separate runs: warn if another substantial block with matching column width was discarded */
  const MIN_SUBSTANTIAL_ROWS = 10, MIN_SUBSTANTIAL_RATIO = 0.2;
  const discarded = runsN.filter(b => b !== run && b.rows[0].length === w && b.rows.length >= MIN_SUBSTANTIAL_ROWS && b.rows.length >= run.rows.length * MIN_SUBSTANTIAL_RATIO).map(b => ({
    start: b.start + 1, end: b.end + 1, count: b.rows.length
  }));
  const retained = {start: run.start + 1, end: run.end + 1, count: run.rows.length};
  let ncol = 0; for (const r of run.rows) if (r.length > ncol) ncol = r.length;
  const isHeader = fs => fs.length >= 2 && fs.length <= ncol + 1 && fs.filter(f => f && isNaN(toNum(f,dc))).length >= Math.min(2, fs.length);
  let names = null, above = null, j = run.start - 1;
  for (; j >= Math.max(0, run.start-4); j--) { if (!lines[j].trim()) continue; const fs = splitFields(lines[j], d).map(clean); if (isHeader(fs)) { names = fs; break; } }
  if (names) for (let k = j-1; k >= Math.max(0, j-2); k--) { if (!lines[k].trim()) continue; const fs = splitFields(lines[k], d).map(clean); /* a two-row header has names only: a key-value line such as "Intensity Multiplier,0.001" is metadata, not part of the axis titles (#2016) */ if (fs.length === names.length && fs.some(f => f) && fs.every(f => !f || isNaN(toNum(f,dc)))) above = fs; break; }
  if (above) { let carry = ''; names = names.map((n,c) => { if (above[c]) carry = above[c]; return carry && carry !== n ? carry + ' ' + n : n; }); }
  const cols = []; for (let c=0;c<ncol;c++) cols.push((names && names[c]) || ('Column ' + (c+1)));
  let xc = 0, yc = 1;
  let bestScore = -1, bestX = -1, bestY = -1;
  const isTime = s => /\b(time|min|sec|vol(?:ume)?|ml|retention)\b/i.test(s);
  const isSig = s => /\b(uv|absorb(?:ance)?|sig(?:nal)?|mau|au|od|fluor(?:escence)?|intensity|resp(?:onse)?|\d{3}\s*nm)\b/i.test(s) || uvWavelengthOf(s) != null;
  for (let i = 0; i < ncol - 1; i++) {
    for (let j = i + 1; j < ncol; j++) {
      let finiteCount = 0;
      for (const r of run.rows) {
        if (r[i] != null && r[j] != null && !isNaN(r[i]) && !isNaN(r[j])) finiteCount++;
      }
      if (finiteCount >= 2) {
        let score = 0;
        if (cols[i] && isTime(cols[i])) score += 10;
        if (cols[j] && isSig(cols[j])) score += 10;
        if (score > bestScore) {
          bestScore = score;
          bestX = i;
          bestY = j;
        }
      }
    }
  }

  if (bestScore > 0) {
    xc = bestX;
    yc = bestY;
  } else if (ncol >= 3) {
    const rs = run.rows.slice(0, 6);
    if (rs.length > 3 && rs.every((r,idx) => r[0] != null && !isNaN(r[0]) && r[0] === rs[0][0] + idx)) {
      xc = 1; yc = 2;
    } else if (bestX >= 0 && bestY >= 0) {
      xc = bestX; yc = bestY;
    }
  } else if (bestX >= 0 && bestY >= 0) {
    xc = bestX;
    yc = bestY;
  }
  const uvCols = findUvCols(cols, run.rows, xc);
  if (uvCols.length > 1) yc = uvCols[0].col;
  const satByCol = Array.from({length: ncol}, (_, c) => run.sats.reduce((s, sr) => s + (sr[c] ? 1 : 0), 0));
  let satMax = -Infinity;
  run.rows.forEach((r, idx) => { const sr = run.sats[idx]; if (sr[yc] && isFinite(r[yc])) satMax = Math.max(satMax, Math.abs(r[yc])); });
  const cl = cleanXY(run.rows.map(r => r[xc]), run.rows.map(r => r[yc]));
  return {rows: run.rows, cols, xc, yc, uvCols, skipped, retained, discarded, saturated: (satByCol[yc] || 0) + (satByCol[xc] || 0), satByCol, satMax: isFinite(satMax) ? satMax : NaN, dupX: cl.dupX, dupDiff: cl.dupDiff};
}

