/* ---------- NanoDrop: file recognition, parsing, readings and figure ---------- */
function looksNanoDrop(text){ const L = text.split(/\r?\n/).filter(l => l.trim()); return !!ndHeader(L) || (L.slice(0, 80).some(l => /^wavelength/i.test(l.trim()) && /absorbance/i.test(l)) && L.some(l => /^(?:a?\s?260\s*\/\s*a?280|a\s?260)\b/i.test(l.trim()))); }
function isNanoDropHead(lines){ for (let i = 0; i < Math.min(lines.length, 80); i++) { const l = lines[i], d = (l.match(/\t/g) || []).length >= 2 ? '\t' : (l.match(/;/g) || []).length > (l.match(/,/g) || []).length ? ';' : ','; const H = splitRow(l, d); if (H.some(h => ND_NAME.test(h)) && H.some(h => ND_HEAD.test(h))) return true; if (/^(wavelength|wl|nm)/i.test(H[0] || '') && H.length > 1 && H.some(h => isWl(h) || /\b(abs|absorbance|a280)\b/i.test(h))) return true; } return false; }
const ndNum = (v, d) => { let s = String(v ?? '').replace(/\s/g, ''); if (d === ';') { const m = s.match(/^[+-]?(\d*)(?:\.(\d{3}))*,(\d+)(?:[eE][+-]?\d+)?$/); s = m ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '.'); } else { const m = s.match(/^[+-]?(\d*),(\d+)(?:[eE][+-]?\d+)?$/); s = m && !(m[2].length === 3 && /^[1-9]\d{0,2}$/.test(m[1])) ? s.replace(',', '.') : s.replace(/,/g, ''); } return measurementNumber(s); };
/* one decimal convention per file (#1803): NanoDrop writes 3 decimals, so "1,234" alone could be a thousands separator, but a
   file that also has "0,57" or "12,3" uses decimal commas throughout, and then every comma is a decimal point. A file that
   also writes "1,234.5", "1,234,567" or "0.57" uses commas for thousands, so it keeps the per-cell reading (dates such as
   27.11.2026 are evidence of neither) */
const ndDecComma = cells => { const v = cells.map(c => String(c ?? '').replace(/\s/g, ''));
  if (v.some(x => /^[+-]?\d*\.\d+$/.test(x) || /^[+-]?\d{1,3}(?:,\d{3})+\.\d+$/.test(x) || /^[+-]?\d{1,3}(?:,\d{3}){2,}$/.test(x))) return false;
  return v.some(x => { const m = x.match(/^[+-]?(\d+),(\d+)$/); return !!m && (m[2].length !== 3 || /^0+$/.test(m[1])); }); };
const CRUDE_LYS_RE = /\blys(?:is|ate)?\b|(?:^|[^a-z])load|supernat|pellet|crude|input|clarif/i;
const CRUDE_FT_RE = /(?:^|[^a-z])(?:flow|ft(?=$|[^a-z]))/i;
const REV_FT_RE = /reverse(?!\s*phase)|(?:^|[^a-z])rev[\s_-]*(?:imac|his|ni)|\bortho\b|subtract|negative[\s._-]*(?:imac|his|ni)|(?:^|[^a-z])rimac(?=$|[^a-z])|(?:2nd|second)[\s._-]*(?:imac|his|histrap|ni)/i;
function ndProductFt(r){ if (!r) return false; const t = String(r.stepName || '').trim() || guessStep(r); return t === 'Reverse IMAC' || isCleavedStep(r); }
function ndCrude(s, r){
  const nm = String((s && s.name) || '');
  if (CRUDE_LYS_RE.test(nm)) return true;
  if (!CRUDE_FT_RE.test(nm)) return false;
  const run = r || (s && s.runId ? runs.find(x => x.id === s.runId) : null);
  return run ? !ndProductFt(run) : !REV_FT_RE.test(nm);
}
function ndSyncHide(){ ndSamples.forEach(s => { if (s._ha === false) return; if (s._ha === true) s.hide = ndCrude(s); else if (!s.spec && s.hide && !ndCrude(s)) s.hide = false; }); }
function ndNew(o){ const id = o && o.id != null && String(o.id).trim() !== '' ? o.id : nextUid('nd'); return Object.assign({}, ENTITY_CODECS.NanoDrop.def, {id}, o, {id}); }
/* Thermo Scientific NanoDrop One Beer-Lambert factors at 260 nm (10 mm path): 50 ng/µL dsDNA, 33 ng/µL ssDNA/oligo, 40 ng/µL RNA (#2034) */
function ndNucleicInfo(t){
  const s = String(t || '').trim(); if (!s) return null;
  if (/dsdna/i.test(s)) return {type: 'dsDNA', fac: 50};
  if (/ssdna/i.test(s)) return {type: 'ssDNA', fac: 33};
  if (/oligo/i.test(s)) return {type: 'Oligo', fac: 33};
  if (/microrna|mirna/i.test(s)) return {type: 'microRNA', fac: 40};
  if (/\brna\b/i.test(s)) return {type: 'RNA', fac: 40};
  if (/nucleic/i.test(s)) return {type: 'Nucleic acid', fac: 50};
  return null;
}
function ndFileApp(preLines, fileName){
  for (const ln of (preLines || [])) {
    const m = String(ln || '').match(/^\s*(?:\/\/\s*)?(?:application|module|sample\s*type|nucleic\s*acid\s*type)\s*[:\t,;]\s*([^\t,;#\r\n]+)/i);
    if (m && ndNucleicInfo(m[1])) return m[1].trim();
  }
  const base = String(fileName || '').replace(/^.*[\\/]/, ''), fm = base.match(/^(dsdna|ssdna|microrna|mirna|rna|oligo)(?:[\s._-]|$)/i);
  return fm ? fm[1] : '';
}
/* NanoDrop One per-sample file: name, date, a "Wavelength (nm) / 10mm Absorbance" header, calibration comments, A260/A280 and A280 lines, then the spectrum */
function parseNDSingle(lines, fileName, preApp){
  const hi = lines.findIndex(l => /^wavelength/i.test(l.trim()) && /absorbance/i.test(l)); if (hi < 0) return null;
  const metaRe = /^\s*(?:\/\/\s*)?(?:application|module|sample\s*type|nucleic\s*acid\s*type|vendor|software)\s*[:\t,;]/i;
  const hdrs = lines.slice(0, hi).filter(l => !metaRe.test(l));
  const s = ndNew({name: (hdrs[0] || lines[0] || '').trim(), when: hdrs.length > 1 ? hdrs[1].trim() : ''}), wl = [], ab = []; let appType = '';
  /* one delimiter per file (#1802): a tab file can carry decimal commas ("A280\t1,234"), so splitting on commas too cut every value */
  const body = lines.slice(hi + 1), dl = body.some(l => l.includes('\t')) ? '\t' : ',', rows = body.map(l => l.split(dl).map(x => x.trim()));
  const nd = dl === '\t' && ndDecComma(rows.map(c => c[1])) ? ';' : dl;
  rows.forEach(c => { if (!c[0] || c[0].startsWith('//')) return; const v = ndNum(c[1], nd);
    if (/^(?:application|module|sample\s*type|nucleic\s*acid\s*type)$/i.test(c[0]) && c[1] && !appType) appType = c[1];
    else if (/^a?260\s*\/\s*a?280$/i.test(c[0])) s.r280 = v; else if (/^a?260\s*\/\s*a?230$/i.test(c[0])) s.r230 = v;
    else if (/^a\s?280(?:\s*\([^)]*\))?$/i.test(c[0])) s.a280 = v; else if (/^a\s?260(?:\s*\([^)]*\))?$/i.test(c[0])) s.a260 = v;
    else { const w = ndNum(c[0], nd); if (w != null && v != null && w >= 190 && w <= 850) { wl.push(w); ab.push(v); } } });
  if (wl.length > 10) { s.spec = {wl, ab}; const at = x => { const i = wl.findIndex(w => Math.abs(w - x) < 0.3); return i < 0 ? null : ab[i]; }; if (s.a280 == null) s.a280 = at(280); s.a230 = at(230); s.a340 = at(340); if (s.a260 == null) s.a260 = at(260);
    if (s.r230 == null && s.a230 > 0 && s.a260 != null) s.r230 = s.a260/s.a230; if (s.r280 == null && s.a280 > 0 && s.a260 != null) s.r280 = s.a260/s.a280; }
  if (s.a260 == null && s.a280 != null && s.r280 != null) s.a260 = s.a280 * s.r280;
  const nf = ndNucleicInfo(appType || ndFileApp(lines.slice(0, hi + 8), fileName) || preApp);
  if (nf) { s.kind = 'nucleic'; s.type = nf.type; s.unit = 'ng/µL'; }
  s._ha = true; s.hide = ndCrude(s); return (s.a280 != null || (s.kind === 'nucleic' && s.a260 != null)) ? [s] : [];
}
/* NanoDrop One .tsv of several samples: the per-sample blocks stacked one under another. Each block starts with up to two
   text lines (name, date) above its Wavelength header, so the previous block's spectrum ends where those lines begin */
function parseNDSingleBlocks(lines, fileName){
  const hs = lines.reduce((a, l, i) => (/^wavelength/i.test(l.trim()) && /absorbance/i.test(l) && a.push(i), a), []); if (hs.length < 2) return null;
  const preApp = ndFileApp(lines.slice(0, hs[0]), fileName);
  const text = l => { const c = l.split(l.includes('\t') ? '\t' : ',')[0].trim(); return !c.startsWith('//') && ndNum(c) == null && !/^a?\s?2[368]0(\s*\/\s*a?2[38]0)?$/i.test(c); };
  const starts = hs.map((h, k) => { const lo = k ? hs[k - 1] + 1 : 0; let st = h; while (st > lo && h - st < 2 && text(lines[st - 1])) st--; return k ? st : 0; });
  return starts.flatMap((st, k) => (parseNDSingle(lines.slice(st, k + 1 < starts.length ? starts[k + 1] : lines.length), fileName, preApp) || []).map(s => Object.assign(s, {row: k})));
}
function parseNanoDrop(text, fileName){
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim()), many = parseNDSingleBlocks(lines, fileName); if (many) return many; const one = parseNDSingle(lines, fileName); if (one) return one;
  const hd = ndHeader(lines); if (!hd) return [];
  const {H} = hd, data = lines.slice(hd.i + 1).map(l => splitRow(l, hd.d));
  const preApp = ndFileApp(lines.slice(0, hd.i), fileName), preNf = ndNucleicInfo(preApp);
  /* decimal commas in a tab or quoted-comma table (#1803): read every cell of that file as decimal-comma, so "1,234" next to "0,532" is 1.234, not 1234 */
  const d = hd.d !== ';' && ndDecComma(data.flat()) ? ';' : hd.d;
  /* spectra laid out as rows: one column per sample, one row per wavelength */
  if (hd.rows === 'wavelengths') { return H.slice(1).map((nm, k) => { const wl = [], ab = []; data.forEach(r => { const w = ndNum(r[0], d), v = ndNum(r[k + 1], d); if (w != null && v != null) { wl.push(w); ab.push(v); } });
      const at = x => { const i = wl.findIndex(w => Math.abs(w - x) < 0.6); return i < 0 ? null : ab[i]; }, a280 = at(280), a260 = at(260);
      return ndNew({name: nm, row: k, type: preNf ? preNf.type : '', kind: preNf ? 'nucleic' : 'protein', unit: preNf ? 'ng/µL' : 'mg/mL', a280, a260, a230: at(230), a340: at(340), r280: a280 > 0 && a260 != null ? a260/a280 : null, spec: {wl, ab}, _ha: true, hide: ndCrude({name: nm})}); }).filter(s => (s.a280 != null || (s.kind === 'nucleic' && s.a260 != null)) && !s.name.trim().endsWith(':') && !/^vendor/i.test(s.name.trim())); }
  const hn = H.map(h => h.toLowerCase().replace(/\s+/g, ' ')), col = f => hn.findIndex(f);
  /* a human Sample Name before an instrument Sample Id (a UUID on the NanoDrop Eight); a row with no name keeps its id */
  const cSN = col(h => /^sample\s*name$/.test(h)), cSI = col(h => /^sample\s*id$/.test(h)), cName = cSN >= 0 ? cSN : col(h => ND_NAME.test(h));
  const nameOf = r => String(r[cName] || '').trim() || (cSN >= 0 && cSI >= 0 ? String(r[cSI] || '').trim() : ''), cR280 = col(h => /a?\s?260\s*\/\s*a?\s?280/.test(h)), cR230 = col(h => /a?\s?260\s*\/\s*a?\s?230/.test(h));
  const absCol = w => col(h => new RegExp(`\\ba ?${w}\\b|^${w}$`).test(h) && !/\//.test(h) && !/conc|mg|µg|ug|ng|raw/.test(h));
  const cA280 = absCol(280), cA260 = absCol(260), cA230 = absCol(230), cA205 = absCol(205), cA340 = absCol(340) >= 0 ? absCol(340) : col(h => /\b340\b/.test(h) && !/baseline/.test(h));
  const cConc = col(h => /conc|mg\s*\/\s*ml|[nµu]g\s*\/\s*[µu]l|[µu]g\s*\/\s*ml/.test(h) && !/\/\s*a/.test(h) && !/dye|corrected/.test(h)), cUnit = col(h => /^units?$/.test(h));
  const cCorr = col(h => /corrected/.test(h) && /mg|conc/.test(h)), cImp = col(h => /^impurity 1$/.test(h)), cImpA = col(h => /^impurity 1 a ?280/.test(h)), cBaseA = col(h => /baseline abs/.test(h));
  const cType = col(h => /sample type|application|nucleic\s*acid|^type$/.test(h)), cDate = col(h => /date/.test(h)), cTime = col(h => /^time$/.test(h)), cBase = col(h => /baseline/i.test(h) && !/abs/i.test(h));
  const wcols = H.map((h, i) => ({i, w: parseFloat(String(h).replace(',', '.'))})).filter(x => isWl(H[x.i]) && x.w >= 190 && x.w <= 850);
  const headAll = hn.join(' '), dyeFile = /dye|degree of label/.test(headAll);
  /* the concentration unit the file states (Units cell, else the bracket in the header). One the parser does not convert is kept as read, flagged for review */
  const hU = cConc >= 0 ? ((H[cConc].match(/\(([^()]*)\)/) || [])[1] || '').trim() : '', unitIn = r => { const u = cUnit >= 0 ? String(r[cUnit] || '').trim() : ''; return u || (/\/|%/.test(hU) || /^[pnµμum]?M$/.test(hU) ? hU : ''); };
  return data.filter(r => {
    const nm = nameOf(r);
    return r.length > 2 && nm.length > 0 && !nm.endsWith(':') && !/^vendor/i.test(nm);
  }).map((r, i) => {
    const typRaw = cType >= 0 ? String(r[cType] || '').trim() : '', typ = typRaw || (preNf ? preNf.type : ''), unitTxt = ((cUnit >= 0 ? r[cUnit] : '') + ' ' + (cConc >= 0 ? hn[cConc] : '')).toLowerCase();
    const isProt = /protein|1\s*abs|bsa|igg|lysozyme|ext|ε/i.test(unitTxt + ' ' + typ), kind = /nucleic|dsdna|ssdna|microrna|mirna|\brna\b|oligo/i.test(unitTxt + ' ' + typ) || !!preNf || (/ng\s*\/\s*[µu]l/i.test(unitTxt + ' ' + typ) && !isProt && !(cA205 >= 0 || /a ?205|scopes/i.test(typ))) ? 'nucleic' : (cA205 >= 0 || /a ?205|scopes/i.test(typ)) ? 'a205' : dyeFile || /label/i.test(typ) ? 'labels' : 'protein';
    let conc = cConc >= 0 ? ndNum(r[cConc], d) : null;
    const g = c => c >= 0 ? ndNum(r[c], d) : null, a280 = g(cA280), a260 = g(cA260); let corr = g(cCorr);
    if (kind !== 'nucleic' && /[µu]g\s*\/\s*ml|ng\s*\/\s*[µu]l/i.test(unitTxt)) { if (conc != null) conc /= 1000; if (corr != null) corr /= 1000; }
    const s = ndNew({name: nameOf(r), row: i, when: [cDate >= 0 ? r[cDate] : '', cTime >= 0 ? r[cTime] : ''].filter(Boolean).join(' '), type: typ, kind, a280, a260, a230: g(cA230), a340: g(cA340) ?? ((cBaseA >= 0 && (r[cBase] === '340' || /340/.test(String(r[cBase])))) ? g(cBaseA) : null), r280: g(cR280), r230: g(cR230),
      conc, unit: kind === 'nucleic' ? 'ng/µL' : 'mg/mL', base: cBase >= 0 ? r[cBase] : '', baseA: g(cBaseA), corr, imp: cImp >= 0 && r[cImp] ? {name: r[cImp], a280: g(cImpA)} : null, _ha: true, hide: ndCrude({name: nameOf(r)})});
    if (s.r280 == null && a260 != null && a280 > 0) s.r280 = a260/a280; if (s.r230 == null && a260 != null && s.a230 > 0) s.r230 = a260/s.a230;
    const uIn = unitIn(r); if (conc != null && uIn && (!ND_UNITS.test(uIn) || (kind === 'nucleic' && /^[µu]g\s*\/\s*[µu]l$/i.test(uIn)))) s.unitWarn = uIn;
    if (wcols.length > 10) { const wl = [], ab = []; wcols.forEach(x => { const v = ndNum(r[x.i], d); if (v != null) { wl.push(x.w); ab.push(v); } }); if (wl.length > 10) s.spec = {wl, ab};
      const at = x => { const i = wl.findIndex(w => Math.abs(w - x) < 0.6); return i < 0 ? null : ab[i]; }; if (s.a280 == null) s.a280 = at(280); if (s.a260 == null) s.a260 = at(260); if (s.a230 == null) s.a230 = at(230); if (s.a340 == null) s.a340 = at(340);
      if (s.r230 == null && s.a230 > 0 && at(260) != null) s.r230 = at(260)/s.a230; }
    if (s.a260 == null && s.a280 != null && s.r280 != null) s.a260 = s.a280 * s.r280;
    return s; }).filter(s => s.a280 != null || s.a260 != null || s.conc != null);
}
/* readings named after a pool or a step go with that run.
   deterministic assignment scoring:
   1. pool match: reading name includes a run's pooled fractions (r.shade). Unique match assigns to that run; multiple matches tie.
   2. word match: count of significant words in shortRunName(r) (>= 2 chars, not stop words) present in the reading name.
      Unique highest score (>0) assigns to that run; tied highest score (>0) leaves the reading unassigned for review. */
function ndGuessRun(name){
  const norm = s => String(s || '').toUpperCase().replace(/\s+/g, ' ').replace(/(^|[^A-Z0-9])REV(?=[-_\s]*(?:IMAC|HIS|NI))/g, '$1REVERSE');
  const n = norm(name), steps = runs.filter(r => r.inWf);
  const byPool = steps.filter(r => r.shade && n.includes(String(r.shade).toUpperCase().replace(/\s*[-–]\s*/g, '-')));
  if (byPool.length > 1) return {id: '', tied: true, top: byPool.map(r => r.id)};
  if (byPool.length === 1) return {id: byPool[0].id, tied: false};
  const words = r => [...new Set(norm([shortRunName(r), stepTitle(r), guessStep(r)].filter(Boolean).join(' ')).split(/[^A-Z0-9]+/).filter(w => w.length >= 2 && !/^(ML|FF|STEP|THE|AND|LOAD|LOOP|RUN|HUMAN|\d+)$/.test(w)))];
  let top = [], bs = 0;
  steps.forEach(r => {
    const sc = words(r).filter(w => n.includes(w)).length;
    if (sc > bs) { bs = sc; top = [r]; }
    else if (sc > 0 && sc === bs) { top.push(r); }
  });
  if (top.length > 1 && REV_FT_RE.test(n)) {
    const typ = r => String(r.stepName || '').trim() || guessStep(r);
    const rv = top.filter(r => typ(r) === 'Reverse IMAC' || isCleavedStep(r));
    if (rv.length === 1) return {id: rv[0].id, tied: false};
    if (rv.length > 1) {
      const rvOnly = rv.filter(r => typ(r) === 'Reverse IMAC');
      if (rvOnly.length === 1) return {id: rvOnly[0].id, tied: false};
    }
    const pool = rv.length > 1 ? rv : top;
    const nums = [...n.matchAll(/\b(\d+)(?:ST|ND|RD|TH)?\b/g)].map(m => m[1]);
    if (nums.length) {
      const hasNum = (r, d) => String(steps.indexOf(r) + 1) === d || norm(r.name).split(/[^A-Z0-9]+/).some(t => t === d || t === d + 'ST' || t === d + 'ND' || t === d + 'RD' || t === d + 'TH');
      const nm = pool.filter(r => nums.some(d => hasNum(r, d)));
      if (nm.length === 1) return {id: nm[0].id, tied: false};
    }
  }
  if (top.length > 1) return {id: '', tied: true, top: top.map(r => r.id)};
  return {id: top[0] ? top[0].id : '', tied: false};
}
function addNanoDrop(list, name, to){
  if (!list.length) { toast(`No readings found in ${name}`); return; }
  const base = s => s.name.trim().toLowerCase() + '|' + (s.a280 != null ? s.a280.toFixed(3) : s.conc), key = s => base(s) + '|' + (s.when || ('row:' + (s.row ?? ''))), have = new Map(ndSamples.map(s => [key(s), s])); let merged = 0;
  /* readings saved before row numbers were kept have no row: match them by name and A280 alone */
  const find = s => have.get(key(s)) || (s.when ? null : ndSamples.find(o => !o.when && o.row == null && base(o) === base(s)));
  const fresh = list.filter(s => { const o = find(s); if (!o) return true; let add = false; Object.keys(s).forEach(k => { if (['id', 'runId', 'stage', 'dil', 'hide', '_ha'].includes(k)) return; if ((o[k] == null || o[k] === '') && s[k] != null && s[k] !== '') { o[k] = s[k]; add = true; } }); if (add) merged++; return false; });
  fresh.forEach(s => {
    if (to && s.kind !== 'nucleic') { s.runId = to; s.stage = 'conc'; s.hide = ndCrude(s); ndSamples.push(s); return; }
    if (s.kind === 'nucleic' || CRUDE_LYS_RE.test(s.name)) { s.runId = ''; }
    else if (CRUDE_FT_RE.test(s.name)) {
      const g = ndGuessRun(s.name), gr = g.id ? runs.find(r => r.id === g.id) : null;
      if (ndProductFt(gr)) s.runId = g.id;
      else { s.runId = ''; if (g.tied && (g.top || []).some(id => ndProductFt(runs.find(r => r.id === id)))) s.tied = true; }
    } else { const g = ndGuessRun(s.name); s.runId = g.id; if (g.tied) s.tied = true; }
    s.hide = ndCrude(s);
    if (/conc|final|dialy|after/i.test(s.name)) s.stage = 'final';
    ndSamples.push(s);
  });
  /* a file loaded on a Concentrated step: readings already loaded elsewhere move to it too */
  if (to) list.forEach(s => { const o = find(s); if (o && o.kind !== 'nucleic') { o.runId = to; o.stage = 'conc'; } });
  const dup = list.length - fresh.length - merged, sp = fresh.some(s => s.spec), uw = [...new Set(fresh.filter(s => s.unitWarn).map(s => s.unitWarn))],
    tiedN = fresh.filter(s => s.tied && !s.runId).length;
  toast(`Added ${fresh.length} NanoDrop reading${fresh.length === 1 ? '' : 's'}${merged ? `, filled in ${merged} already loaded` : ''}${dup ? `, skipped ${dup} already loaded` : ''}${to || PROJ ? '' : sp ? '. Spectra are on the NanoDrop spectra tab' : ''}${uw.length ? `. Review required: unrecognised concentration unit ${uw.join(', ')}, kept as read` : ''}${tiedN ? `. Review required: ${tiedN} tied reading${tiedN === 1 ? '' : 's'} left unassigned, select step` : ''}`);
  $('#ndList')._n = -1; renderND(); render();
}
/* the A280 of a 1 mg/mL solution for a step: tagged or untagged form from the Protein section, else the single value set, else none */
/* the first IMAC step still carries the tag, later steps are assumed cleaved unless the user says otherwise */
/* tagged or cleaved, from where the tag comes off: the cleavage step, else a run whose arrow note names the protease, else just before a reverse IMAC. With none of these the tag stays on */
const isImacRun = x => (String(x.stepName || '').trim() || guessStep(x)) === 'IMAC' || (!String(x.stepName || '').trim() && !guessStep(x) && /his\s?trap|ni.?nta|imac|ni.?sepharose|talon/i.test(x.name));
const PROT_NOTE = /\bulp1?\b|sumo protease|\btev\b|thrombin|prescission|\b3c\b|enterokinase|factor xa/i, PROT_NOT = /inhibitor|fail|\b(ulp1?|tev|protease|thrombin|3c)\s+(not|was not|wasn't)\b|\bnot\s+(cut|cleaved|digested)|uncleaved|\bno\s+(cleavage|protease|ulp1?|tev)|without\s+(cleavage|protease|ulp1?|tev)/i;
function cutAfterIndex(){ const wf = runs.filter(r => r.inWf); if (prep.cleave) { const i = wf.findIndex(r => r.id === cleaveRunId()); if (i >= 0) return i; }
  const n = wf.findIndex(r => PROT_NOTE.test(String(r.note || '')) && !PROT_NOT.test(String(r.note || ''))); if (n >= 0) return n;
  const rv = wf.findIndex(r => (String(r.stepName || '').trim() || guessStep(r)) === 'Reverse IMAC'); return rv > 0 ? rv - 1 : -1; }
function isCleavedStep(r){ const L = prep.on ? wfList() : runs.filter(x => x.inWf), idx = L.indexOf(r); if (idx < 0) return false;
  const par = wfParents(L), pNote = s => PROT_NOTE.test(s) && !PROT_NOT.test(s), typ = x => x.prep ? '' : (String(x.stepName || '').trim() || guessStep(x));
  const hasCleave = prep.on && prep.cleave && L.some(x => x.prep === 'cleave'), hasProt = !hasCleave && L.some((x, i) => i > 0 && par[i] >= 0 && pNote(wfFromNoteOf(x) || String(L[par[i]].note || '')));
  let cur = idx; const seen = new Set();
  while (cur >= 0 && !seen.has(cur)) { seen.add(cur); const p = par[cur];
    if (hasCleave ? L[cur].prep === 'cleave' : hasProt ? (p >= 0 && pNote(wfFromNoteOf(L[cur]) || String(L[p].note || ''))) : (p >= 0 && typ(L[cur]) === 'Reverse IMAC')) return true;
    cur = p; } return false; }
function ndForm(r){ if (!r) return 'untagged'; if (r.ndForm) return r.ndForm; if (!r.inWf || !runs.includes(r)) return 'untagged'; return isCleavedStep(r) ? 'untagged' : 'tagged'; }
function ndEpsFor(runId){
  const man = manEps();
  if (man > 100) return null;
  if (man > 0) return {e: man, kda: numOr(opt.protKda, 0) || null, src: 'set'};
  const r = runId ? runs.find(x => x.id === runId) : null, F = protForms();
  const form = opt.epsMode === 'untagged' ? 'untagged' : opt.epsMode === 'tagged' ? 'tagged' : ndForm(r);
  const noTag = form === 'tagged' && F.length === 1 && opt.tagPreset && opt.tagPreset !== 'custom' && TAG_PRESETS[opt.tagPreset];
  if (F.length && !noTag) { const f = form === 'tagged' && F[1] ? F[1] : F[0]; if (f.a280) return {e: f.a280, kda: f.mass/1000, cys: seqCys(f.seq), src: form === 'tagged' && F[1] ? 'tagged' : 'untagged'}; }
  return null; }
function ndTrpLess(runId){
  if (!cleanSeq(opt.protSeq) || manEps() > 0) return false;
  const r = runId ? runs.find(x => x.id === runId) : null, F = protForms();
  if (!F.length) return false;
  const form = opt.epsMode === 'untagged' ? 'untagged' : opt.epsMode === 'tagged' ? 'tagged' : ndForm(r);
  if (form === 'tagged' && F.length === 1 && opt.tagPreset && opt.tagPreset !== 'custom' && TAG_PRESETS[opt.tagPreset]) return false;
  const f = form === 'tagged' && F[1] ? F[1] : F[0];
  return !!(f && f.a280 === 0); }
/* the methods phrase for the A280 coefficient, said only when a reading of this run was actually converted with it (not for instrument, A205 or typed concentrations) */
const epPhrase = E => E ? `, A280 of ${fmtA280(E.e, 2)} for 1 mg/mL of the ${E.src === 'set' ? 'protein' : E.src + ' form'}${cysNote(E.cys) ? ', ' + cysNote(E.cys) : ''}` : '';
const ndUnitQuarantined = s => !!(s.unitWarn && /instrument/.test(ndConc(s).src));
const ndEpsUsed = (r, ss) => { const E = r && ndEpsFor(r.id); return E && (ss || ndFinalOf(r)).filter(s => !ndUnitQuarantined(s)).some(s => s.kind !== 'nucleic' && s.a280 != null && (s.kind === 'protein' || s.conc == null)) ? E : null; };
/* readings whose concentration is the instrument's own A205 value, so the methods say A205 rather than A280 */
const ndA205 = ss => ss.length > 0 && ss.filter(s => !s.unitWarn).length > 0 && ss.filter(s => !s.unitWarn).every(s => s.kind === 'a205' && s.conc != null);
/* concentration of one reading. A205, labels and nucleic acid readings keep the instrument's value */
function ndConc(s){ const c0 = ndConcRaw(s); if (opt.ndCorr !== false && s.corr != null && s.conc > 0 && c0.unit === 'mg/mL' && c0.v != null) return Object.assign({}, c0, {v: c0.v*s.corr/s.conc, raw: c0.v, src: c0.src + ', nucleic acid corrected'}); return c0; }
function ndConcRaw(s){ const dil = numOr(s.dil, 1) || 1;
  if (s.kind === 'nucleic') { if (s.conc != null) return {v: s.conc*dil, unit: 'ng/µL', src: 'instrument'};
    const nf = ndNucleicInfo(s.type) || {type: 'dsDNA', fac: 50}, a260 = s.a260 ?? (s.a280 != null && s.r280 != null ? s.a280*s.r280 : null);
    return {v: a260 != null ? a260*nf.fac*dil : null, unit: 'ng/µL', src: a260 != null ? `A260 × ${nf.fac} (${nf.type})` : 'instrument'}; }
  if (s.kind !== 'protein' && s.conc != null) return {v: s.conc*dil, unit: 'mg/mL', src: s.kind === 'a205' ? 'A205, instrument' : 'instrument'};
  const man = manEps();
  if (man > 100 && s.a280 != null) return {v: null, unit: 'mg/mL', src: 'molar ε₂₈₀ (>100) — convert ÷ MW'};
  const E = ndEpsFor(s.runId);
  if (E && s.a280 != null) return {v: s.a280/E.e*dil, unit: 'mg/mL', src: E.src === 'set' ? 'your A280' : `${E.src} ε`, kda: E.kda};
  if (ndTrpLess(s.runId) && s.kind !== 'a205' && !(s.conc != null && s.a280 == null)) return {v: null, unit: 'mg/mL', src: 'sequence has no Trp or Tyr'};
  if (s.conc != null) return {v: s.conc*dil, unit: 'mg/mL', src: 'instrument'};
  return {v: s.a280 != null ? s.a280 * dil : null, unit: 'mg/mL', src: '1 Abs = 1 mg/mL'}; }
/* minutes become mL with the flow, as in massOf and poolRows; no flow gives no volume */
const ndPoolVol = r => { const p = r && poolRows(r); return p ? p.volMl : null; };
/* one step: replicate readings averaged within a stage (the pool, and the final sample after concentration or dialysis) */
function ndStats(ss){ const v = ss.filter(s => !ndUnitQuarantined(s)).map(s => ndConc(s).v).filter(x => x != null); if (!v.length) return null; const m = v.reduce((a, b) => a + b, 0)/v.length;
  const sd = v.length > 1 ? Math.sqrt(v.reduce((t, x) => t + (x - m)**2, 0)/(v.length - 1)) : null; return {m, sd, n: v.length, cv: sd != null && m ? 100*sd/m : null}; }
function ndForRun(r){
  const ss = ndSamples.filter(s => s.runId === r.id && s.stage !== 'conc' && s.kind !== 'nucleic' && !ndCrude(s, r)); if (!ss.length) return null;
  const P = ndStats(ss.filter(s => s.stage !== 'final')), F = ndStats(ss.filter(s => s.stage === 'final'));
  if (!P && !F) return null;
  const pv = numOr(r.ndVol, 0) > 0 ? +r.ndVol : ndPoolVol(r), fv = numOr(r.ndFinalVol, 0) > 0 ? +r.ndFinalVol : numOr(((prep.btw || {})[r.id] || {}).vOut, 0) > 0 ? volMl(+prep.btw[r.id].vOut, r) : null, E = ndEpsFor(r.id);
  const pmg = P && pv ? P.m*pv : null, fmg = F && fv ? F.m*fv : null, mg = fmg != null ? fmg : pmg;
  const used = ss.filter(s => fmg != null ? s.stage === 'final' : s.stage !== 'final').filter(s => !ndUnitQuarantined(s)).map(s => s.r280).filter(v => v != null);
  return {P, F, pv, fv, vol: fmg != null ? fv : pv, pvAuto: !(numOr(r.ndVol, 0) > 0), pmg, fmg, mg, r280: used.length ? used.reduce((x, y) => x + y, 0)/used.length : null, mgml: (fmg != null ? F : P || F) ? (fmg != null ? F : P || F).m : null, kda: E && E.kda, umol: mg != null && E && E.kda ? mg/E.kda : null}; }
/* the readings behind a step's NanoDrop amount: the final sample's when it has a volume, else the pool's */
const ndUsedOf = r => { const st = ndForRun(r), ss = ndSamples.filter(s => s.runId === r.id && s.stage !== 'conc' && s.kind !== 'nucleic' && !ndCrude(s, r) && !ndUnitQuarantined(s)); return st && st.fmg != null ? ss.filter(s => s.stage === 'final') : ss.filter(s => s.stage !== 'final'); };
const r280Flag = x => x == null ? '' : x > 0.8 ? 'hi' : x > 0.6 ? 'mid' : '';
/* A280/A260 of a pure protein sits in 1.5 to 2.5 (the inverse of the A260/A280 shown); outside it the concentration is unreliable, cause unknown */
const ND_PURE = [1.5, 2.5], ndPureOff = s => s.kind !== 'nucleic' && !ndCrude(s) && s.r280 > 0 && (1/s.r280 < ND_PURE[0] || 1/s.r280 > ND_PURE[1]);
function renderND(){
  ndSyncHide();
  /* a Concentrated step shows its own readings, so they stay out of this list */
  const NDS = ndSamples.filter(s => s.stage !== 'conc');
  const el = $('#ndList'), steps = runs.filter(r => r.inWf), hasSpec = NDS.some(s => s.spec);
  $('#ndWrap').hidden = !NDS.length; if (!hasSpec) $('#ndSpecOpts').hidden = true;
  if (!NDS.length) { el.innerHTML = ''; return; }
  const meta = s => { const c = ndConc(s), crude = ndCrude(s) && s.kind !== 'nucleic', f = r280Flag(s.r280);
    const val = c.v == null ? '' : (crude && s.a280 != null) ? `A₂₈₀ ${fmt(s.a280, 2)}` : `${fmt(c.v, c.unit === 'ng/µL' ? 1 : 2)} ${c.unit}`;
    const r = s.r280 == null ? '' : `<span class="nd-r ${f}" title="A260/A280. About 0.57 for pure protein. NAD(P)-binding proteins can read 0.6 to 0.9 from bound nucleotide alone. Above 0.8 points to nucleic acid">${f ? '▲ ' : ''}260/280 ${fmt(s.r280, 2)}</span>`;
    const pw = ndPureOff(s) ? `<span class="nd-r hi nd-pure" title="A280/A260 ${fmt(1/s.r280, 2)}, outside 1.5 to 2.5. The concentration may be unreliable">▲ ratio outside expected range for pure protein</span>` : '';
    const a340 = s.a340 ?? ((s.base === '340' || /340/.test(String(s.base))) ? s.baseA : null);
    const tb = (s.kind == null || s.kind !== 'nucleic') && a340 != null && a340 > numOr(opt.ndA340Warn, 0.1) ? `<span class="nd-r hi nd-turbid" title="A340 is ${fmt(a340, 2)} (threshold ${fmt(numOr(opt.ndA340Warn, 0.1), 2)}), indicating turbidity or Rayleigh λ⁻⁴ light scattering (~2.17 × A340 at 280 nm, leaving ~1.17 × A340 uncompensated even after flat 340 nm baseline subtraction); clarify by centrifugation at 20,000 × g">▲ turbid (A340 ${fmt(a340, 2)})</span>` : '';
    const cb = c.raw != null ? `<span class="nd-r" title="Corrected for nucleic acid by the NanoDrop. Uncorrected: ${fmt(c.raw, 2)} mg/mL${s.imp && s.imp.a280 != null ? `. ${esc(s.imp.name)} adds A280 ${fmt(s.imp.a280, 3)}` : ''}">corrected</span>` : '';
    const uw = s.unitWarn && c.v != null && /instrument/.test(c.src) ? `<span class="nd-r hi nd-unit" title="The file gives this concentration in ${esc(s.unitWarn)}, a unit this app does not convert. The number is kept as read and shown as ${c.unit}: check it before use">▲ Review required: ${esc(s.unitWarn)}</span>` : '';
    const tw = s.tied && !s.runId ? `<span class="nd-r hi nd-tied" title="Multiple workflow steps have equal matching scores. Review required: select a step to assign this reading and include it in totals">▲ Review required: select step</span>` : '';
    return {val, src: (crude && s.a280 != null) ? 'crude sample, not converted' : c.src, r: tw + uw + tb + r + pw + cb, r230: s.kind !== 'nucleic' ? ((sc => sc != null && sc > 0.05 ? `<span class="nd-r mid" title="A340 is ${fmt(100*sc, 0)}% of A280. Rayleigh scattering scales as λ⁻⁴ (~2.17 × A340 at 280 nm, leaving ~1.17 × A340 uncompensated even after flat 340 nm baseline subtraction); clarify by centrifugation at 20,000 × g">scatter ${fmt(sc, 2)}</span>` : '')(s.a280 > 0 && (s.baseA ?? s.a340) != null ? (s.baseA ?? s.a340)/s.a280 : null)) : s.r230 != null && s.r230 < 1.8 ? `<span class="nd-r mid" title="A260/A230. Low values point to imidazole, DTT, Tris or a mismatched blank">260/230 ${fmt(s.r230, 2)}</span>` : ''}; };
  const flagsHtml = (s, m) => `${m.r}${m.r230}${numOr(s.dil, 1) !== 1 ? `<span class="nd-r">diluted ×${fmt(s.dil, 0)}</span>` : ''}${s.stage === 'final' ? '<span class="nd-r">final</span>' : ''}`;
  const live = (el._keep || el.contains(document.activeElement)) && el._n === NDS.length;
  const groups = steps.map(r => ({r, ss: NDS.filter(s => s.runId === r.id)})).filter(g => g.ss.length).concat([{r: null, ss: NDS.filter(s => !steps.some(r => r.id === s.runId))}]).filter(g => g.ss.length);
  const stat = x => x ? `${fmt(x.m, 2)}${x.sd != null ? ` ± ${fmt(x.sd, 2)}` : ''} mg/mL${x.n > 1 ? `, n ${x.n}` : ''}` : '';
  const head = g => { if (!g.r) return `<div class="ndg-h"><span class="ndg-t">No step</span></div>`; const k = steps.indexOf(g.r) + 1, st = ndForRun(g.r), F = protForms(), p = poolRows(g.r);
    return `<div class="ndg-h" data-ndrun="${g.r.id}"><span class="ndg-t" title="${esc(g.r.name)}">${k} · ${esc(shortRunName(g.r))}${p ? ` <span class="muted">${esc(p.label)}</span>` : ''}</span><span class="ndg-s">${st && st.P ? stat(st.P) : ''}</span>
      <div class="ndg-c">${F.length > 1 ? `<select data-ndr="ndForm" aria-label="Form measured" title="Which form is in this step, so its own A280 coefficient is used"><option value="untagged"${ndForm(g.r) === 'untagged' ? ' selected' : ''}>Untagged</option><option value="tagged"${ndForm(g.r) === 'tagged' ? ' selected' : ''}>Tagged</option></select>` : ''}
      <span class="joined"><input type="number" step="any" min="0" data-ndr="ndVol" value="${esc(g.r.ndVol ?? '')}" placeholder="${st && st.pv && st.pvAuto ? fmt(st.pv, 1) : 'pool'}" aria-label="Pool volume in mL" title="Pool volume. Left blank, it is the volume of the pooled fractions"><span class="unit">mL</span></span>
      <span class="ndg-mg">${st && st.pmg != null ? `${fmt(st.pmg, 2)} mg` : ''}</span></div>
      ${st && st.F ? `<div class="ndg-c"><span class="ndg-lab">Final ${stat(st.F)}</span><span class="joined"><input type="number" step="any" min="0" data-ndr="ndFinalVol" value="${esc(g.r.ndFinalVol ?? '')}" placeholder="vol" aria-label="Final volume in mL"><span class="unit">mL</span></span><span class="ndg-mg">${st.fmg != null ? `${fmt(st.fmg, 2)} mg` : '<span class="warnc">needs volume</span>'}</span></div>` : ''}</div>`; };
  if (live) { el.querySelectorAll('[data-nd]').forEach(row => { const s = NDS.find(x => x.id === row.dataset.nd); if (!s) return; const m = meta(s), nv = row.querySelector('.nd-v'), nf = row.querySelector('.nd-flags'), sh = row.querySelector('[data-ndk="show"]'); if (nv) { nv.textContent = m.val; nv.title = m.src; } if (nf) nf.innerHTML = flagsHtml(s, m); if (sh) sh.checked = !s.hide; });
    groups.forEach(g => { if (!g.r) return; const h = el.querySelector(`[data-ndrun="${g.r.id}"]`), st = ndForRun(g.r); if (!h) return; if (!h.contains(document.activeElement) && !!(st && st.F) !== !!h.querySelector('.ndg-lab')) { h.outerHTML = head(g); return; } const ps = h.querySelector('.ndg-s'), fs = h.querySelector('.ndg-lab'); if (ps) ps.textContent = st && st.P ? stat(st.P) : ''; if (fs) fs.textContent = st && st.F ? `Final ${stat(st.F)}` : ''; const mg = h.querySelectorAll('.ndg-mg'); if (mg[0]) mg[0].textContent = st && st.pmg != null ? `${fmt(st.pmg, 2)} mg` : ''; if (mg[1]) mg[1].innerHTML = st && st.fmg != null ? `${fmt(st.fmg, 2)} mg` : (st && st.F ? '<span class="warnc">needs volume</span>' : ''); }); return; }
  el._n = NDS.length;
  el.innerHTML = groups.map(g => `<div class="ndg">${head(g)}${g.ss.map(s => { const m = meta(s); return `<div class="ndr" data-nd="${s.id}">
      <input type="text" data-ndk="name" value="${esc(s.name)}" aria-label="Sample name"><span class="nd-v" title="${esc(m.src)}">${m.val}</span><button type="button" class="xbtn" data-nddel="${s.id}" aria-label="Remove ${esc(s.name)}">×</button>
      ${s.manual ? `<div class="ndr-m"><input type="number" step="any" min="0" data-ndk="a280" value="${esc(s.a280 != null ? s.a280 : '')}" placeholder="A280" aria-label="A280 (10 mm)"><input type="number" step="any" min="0" data-ndk="conc" value="${esc(s.conc != null ? s.conc : '')}" placeholder="mg/mL" aria-label="Concentration (mg/mL)"><input type="number" step="0.01" min="0" data-ndk="r280" value="${esc(s.r280 != null ? s.r280 : '')}" placeholder="260/280" aria-label="A260/A280"></div>` : ''}
      <div class="ndr-2"><span class="nd-flags">${flagsHtml(s, m)}</span>
        <details class="nd-edit"><summary>Edit</summary><div class="nd-edit-b">${s.kind === 'nucleic' ? `<span class="hint">${esc(s.type || 'Nucleic acid')} — not a protein step</span>` : `<select data-ndk="runId" aria-label="Step"><option value="">${s.tied && !s.runId ? 'Select step…' : 'No step'}</option>${steps.map((r, k) => { const p = poolRows(r); return `<option value="${esc(r.id)}"${r.id === s.runId ? ' selected' : ''}>${k + 1} · ${esc(p ? p.label : shortRunName(r))}</option>`; }).join('')}</select>
        <select data-ndk="stage" aria-label="Stage"><option value="pool"${s.stage !== 'final' ? ' selected' : ''}>Pool</option><option value="final"${s.stage === 'final' ? ' selected' : ''}>Final</option></select>`}
        <label class="nd-dil" title="Dilution factor before measuring">×<input type="number" step="any" min="1" data-ndk="dil" value="${esc(s.dil ?? 1)}" aria-label="Dilution factor"></label>
        ${s.spec ? `<label class="eye" title="Show in the spectra figure"><input type="checkbox" data-ndk="show" ${s.hide ? '' : 'checked'}>plot</label>` : ''}</div></details></div></div>`; }).join('')}</div>`).join('');
}
const onNdEdit = e => { const t = e.target, el = $('#ndList'), chg = e.type === 'change', sel = t.tagName === 'SELECT';
  if (t.dataset.ndr) { const h = t.closest('[data-ndrun]'), r = h && runs.find(x => x.id === h.dataset.ndrun); if (!r) return; const nv = t.type === 'number' ? (t.value === '' ? '' : +t.value) : t.value; if (chg && r[t.dataset.ndr] === nv) return; r[t.dataset.ndr] = nv; if (sel) el._n = -1; el._keep = !sel; try { renderND(); render(); syncAllChargeWarnings(); } finally { el._keep = false; } return; }
  const row = t.closest('[data-nd]'), k = t.dataset.ndk; if (!row || !k) return; const s = ndSamples.find(x => x.id === row.dataset.nd); if (!s) return; const v = t.value;
  if (k === 'show') { if (chg && s.hide === !t.checked) return; s.hide = !t.checked; s._ha = false; }
  else if (k === 'dil') { const d = numOr(v, 1) || 1; if (chg && s.dil === d) return; s.dil = d; }
  else if (k === 'a280') { const n = numOr(v, null); if (chg && s.a280 === n) return; s.a280 = n; if (n != null) { s.conc = null; const ci = row.querySelector('[data-ndk="conc"]'); if (ci && ci !== t) ci.value = ''; } }
  else if (k === 'conc') { const n = numOr(v, null); if (chg && s.conc === n) return; s.conc = n; s.unit = 'mg/mL'; if (n != null) { s.a280 = null; const ai = row.querySelector('[data-ndk="a280"]'); if (ai && ai !== t) ai.value = ''; } }
  else if (k === 'r280') { const n = numOr(v, null); if (chg && s.r280 === n) return; s.r280 = n; }
  else { if (chg && s[k] === v) return; const wc = ndCrude(s); s[k] = v; if (k === 'runId') delete s.tied; const nc = ndCrude(s); if (s._ha !== false && wc !== nc) s.hide = nc; }
  if (sel) el._n = -1; el._keep = !sel; try { renderND(); render(); } finally { el._keep = false; } };
$('#ndList').addEventListener('input', onNdEdit); $('#ndList').addEventListener('change', onNdEdit);
$('#ndList').addEventListener('click', e => { const b = e.target.closest('[data-nddel]'); if (!b) return; ndSamples = ndSamples.filter(x => x.id !== b.dataset.nddel); $('#ndList')._n = -1; renderND(); render(); });
$('#ndAdd').addEventListener('click', () => $('#ndFile').click());
$('#ndFile').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (f) addNanoDrop(parseNanoDrop(decode(await f.arrayBuffer()), f.name), f.name); });
$('#ndManual').addEventListener('click', () => { const r = curRun(); ndSamples.push(ndNew({name: 'Sample ' + (ndSamples.length + 1), a280: null, runId: r && r.inWf ? r.id : '', manual: true})); $('#ndList')._n = -1; renderND(); render();
  const i = $('#ndList').querySelector(`[data-nd="${ndSamples[ndSamples.length - 1].id}"] input[data-ndk="a280"]`); if (i) i.focus(); });
/* spectra figure: absorbance (10 mm equivalent) against wavelength, 230, 260, 280 and 340 nm marked, raw or scaled to A280 = 1 */
/* the Concentrated step's figure: its NanoDrop spectra with the concentration, volume and mg; with no spectra, its panel */
function buildConcFig(r){ const sp = ndFinalOf(r).filter(x => x.spec), info = ncLines(r).map(x => typeof x === 'string' ? x : x.t);
  if (sp.length) return buildNDSVG(sp, info);
  const fs = fontSize(), W = Math.max(numOr(opt.w, 3.5), 3.4)*72; return composeRuns([ncObj(r)], {layout: 'row', W, chromH: numOr(opt.wfH, 2.2)*72, titles: true, letters: false, showGels: false, connectors: false, arrows: false, gelMaxH: 0, bandH: fs*5}); }
function buildNDSVG(only, info){
  const sp = (only || ndSamples.filter(s => s.stage !== 'conc')).filter(s => s.spec && !s.hide); if (!sp.length) return {svg: null, geo: null}; info = info || [];
  const S = style({}), {W, H, fs, lw, aw, cw, tl, tOut} = S, o = opt, pal = PAL[o.palette] || PAL.okabe, norm = o.ndNorm === 'a280', lf = fs*0.82;
  const val = (s, i) => norm && s.a280 ? s.spec.ab[i]/s.a280 : s.spec.ab[i];
  const xs = sp.flatMap(s => s.spec.wl), xlo = Math.max(numOr(o.ndFrom, 240), Math.min(...xs)), xhi = Math.min(350, Math.max(...xs));
  const ys = sp.flatMap(s => s.spec.ab.map((v, i) => s.spec.wl[i] >= xlo && s.spec.wl[i] <= xhi ? val(s, i) : null).filter(v => v != null)), y0 = Math.min(0, ...ys), y1 = Math.max(...ys)*1.06 || 1;
  const legW = Math.min(W*0.38, Math.max(...sp.map(s => textW(s.name, lf))) + fs*2.5), n = Math.max(3, Math.round(H/72*1.8));
  let yt = ticks(y0, y1, n);
  const T = fs*1.2 + info.length*fs*1.25, B = H - (tOut + 3 + fs + 4 + fs*1.25);
  const plotH = B - T;
  yt = fitTicks(yt, y0, y1, n, plotH, 0, fs*1.28);
  const ytl = yt.v.map(v => fmt(v, yt.dec));
  const L = tOut + 3 + Math.max(...ytl.map(t => textW(t, fs))) + 5 + fs*1.2, R = W - legW;
  let xt = ticks(xlo, xhi, 6); xt = fitTicks(xt, xlo, xhi, 6, R - L, cw, fs);
  const px = x => L + (x - xlo)/(xhi - xlo)*(R - L), py = y => B - (y - y0)/(y1 - y0)*(B - T), dir = o.ticksOut ? 1 : -1;
  const s = [S.head]; if (o.bg) s.push(`<rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>`);
  [230, 260, 280, 340].forEach(w => { if (w < xlo || w > xhi) return; s.push(`<line x1="${r2(px(w))}" y1="${r2(T)}" x2="${r2(px(w))}" y2="${r2(B)}" stroke="#a0a0a0" stroke-width="${r2(aw*0.6)}" stroke-dasharray="2 2"/><text x="${r2(px(w))}" y="${r2(T - fs*0.3)}" text-anchor="middle" font-size="${r2(Math.max(6, fs*0.75))}" fill="#6b6b6b">${w}</text>`); });
  info.forEach((t, i) => s.push(`<text x="${r2(L)}" y="${r2(fs*0.95 + i*fs*1.25)}"${i === 0 ? ' font-weight="bold"' : ''}>${esc(t)}</text>`));
  s.push(`<defs><clipPath id="ndclip"><rect x="${r2(L)}" y="${r2(T)}" width="${r2(R - L)}" height="${r2(B - T)}"/></clipPath></defs><g clip-path="url(#ndclip)">`);
  sp.forEach((smp, k) => { let d = ''; smp.spec.wl.forEach((w, i) => { if (w < xlo || w > xhi) return; d += (d ? 'L' : 'M') + r2(px(w)) + ' ' + r2(py(val(smp, i))); });
    s.push(`<path d="${d}" fill="none" stroke="${pal[k % pal.length]}" stroke-width="${r2(lw)}" stroke-linejoin="round"${traceDashAttr(k, lw)}/>`); });
  s.push('</g>');
  s.push(`<g stroke="#000000" stroke-width="${r2(aw)}" fill="none"><line x1="${r2(L)}" y1="${r2(B)}" x2="${r2(R)}" y2="${r2(B)}"/><line x1="${r2(L)}" y1="${r2(T)}" x2="${r2(L)}" y2="${r2(B)}"/>`);
  xt.v.forEach(v => s.push(`<line x1="${r2(px(v))}" y1="${r2(B)}" x2="${r2(px(v))}" y2="${r2(B + dir*tl)}"/>`)); yt.v.forEach(v => s.push(`<line x1="${r2(L)}" y1="${r2(py(v))}" x2="${r2(L - dir*tl)}" y2="${r2(py(v))}"/>`)); s.push('</g>');
  s.push(`<g fill="#000000">`); xt.v.forEach(v => s.push(`<text x="${r2(px(v))}" y="${r2(B + tOut + 3 + fs*0.85)}" text-anchor="middle">${tkf(v, xt.dec)}</text>`));
  yt.v.forEach((v, i) => s.push(`<text x="${r2(L - tOut - 3)}" y="${r2(py(v) + fs*0.35)}" text-anchor="end">${ytl[i]}</text>`));
  s.push(`<text x="${r2((L + R)/2)}" y="${r2(H - fs*0.35)}" text-anchor="middle">Wavelength (nm)</text><text transform="translate(${r2(fs*0.85)} ${r2((T + B)/2)}) rotate(-90)" text-anchor="middle">${norm ? 'Absorbance / A<tspan font-size="75%" dy="0.33em">280</tspan>' : 'Absorbance (10 mm)'}</text></g>`);
  const maxLegTxtW = Math.max(fs*2.5, legW - fs*2.4);
  sp.forEach((smp, k) => { const yy = T + fs*0.6 + k*fs*1.3; let nm = smp.name; while (nm.length > 4 && textW(nm, lf) > maxLegTxtW) nm = nm.replace(/…$/, '').slice(0, -1) + '…'; s.push(`<line x1="${r2(R + fs*0.7)}" y1="${r2(yy - fs*0.3)}" x2="${r2(R + fs*1.8)}" y2="${r2(yy - fs*0.3)}" stroke="${pal[k % pal.length]}" stroke-width="${r2(lw*1.6)}"${traceDashAttr(k, lw)}/><text x="${r2(R + fs*2.1)}" y="${r2(yy)}" font-size="${r2(lf)}">${esc(nm)}</text>`); });
  s.push('</svg>'); return {svg: s.join(''), geo: {W, H, nd: true}};
}

