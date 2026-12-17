/* ---------- export ---------- */
let dlP = null;
function downloads(){ if (!dlP) dlP = (window.claude && window.claude.use) ? window.claude.use('downloads').catch(() => null) : Promise.resolve(undefined); return dlP; }
downloads();
addEventListener('pagehide', saveOpt);
async function saveFile(name, data){
  const dl = await downloads();
  if (dl) {
    try { await dl.save({filename: name, data}); toast('Saved ' + name); }
    catch (e) { if (e && e.code === 'declined') toast('Save canceled'); else if (e && e.code === 'rate_limited') toast('A save prompt is already open'); else anchorSave(name, data); }
    return;
  }
  anchorSave(name, data);
}
function anchorSave(name, data){
  const mime = /\.csv$/i.test(name) ? 'text/csv' : (/\.json$/i.test(name) ? 'application/json' : 'image/svg+xml');
  const blob = data instanceof Blob ? data : new Blob([data], {type: mime});
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
  catch (e) { toast(/\.svg$/.test(name) ? 'Saving is blocked in this view. Copy SVG still works.' : 'Saving is blocked in this view. Open the tool in its own tab to save files.'); }
}
const safe = n => (String(n).replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '') || 'figure');
/* #1850: the saved or copied SVG carries a <title> naming the figure (Illustrator, Inkscape and screen readers show it), and the
   layout-only class the zoom inset uses to find labels is left out of the file */
function figLabel(f){ return ((PROJ && PROJ.name) ? PROJ.name + ': ' : '') + ((f && f.name) || 'Figure'); }
function svgForFile(svg, f){ if (!svg) return svg; svg = svg.replace(XML_BAD_RE, '').replace(/ class="zoom-inset-avoid"/g, '');
  return /^<svg\b[^>]*>\s*<title>/.test(svg) ? svg : svg.replace(/<svg\b[^>]*>/, m => m + `<title>${esc(figLabel(f))}</title>`); }
function baseName(f){
  if (f && f.kind === 'run') return safe(f.run.name);
  if (f && f.kind === 'gel') return 'gel_' + safe(f.gel.name);
  if (f && f.kind === 'workflow') return PROJ ? safe(PROJ.name) + '_workflow' : 'purification_workflow';
  if (f && f.kind === 'passport') return (PROJ ? safe(PROJ.name) + '_' : '') + 'qc_passport';
  if (f && f.kind === 'step') return (PROJ ? safe(PROJ.name) + '_' : '') + safe(f.step);
  if (f && f.kind === 'struct') return 'structure_' + safe(struct ? struct.code : 'model');
  if (f && f.kind === 'nd') return 'nanodrop_spectra';
  if (f && f.kind === 'conc') return 'concentrated_' + String(stepTitle(f.run)).toLowerCase().replace(/[^a-z0-9]+/g, '_');
  if (f && f.kind === 'cal') return 'sec_calibration_' + safe(f.cal.name);
  if (f && f.kind === 'assay') return 'assay_' + safe(f.assay.name || f.assay.id);
  if (f && f.kind === 'growth') return (PROJ ? safe(PROJ.name) + '_' : '') + 'od600_growth';
  const t = traces.find(t => t.visible); return safe(t ? t.name : 'chromatogram') + (traces.filter(t=>t.visible).length > 1 ? '_overlay' : '');
}
const CRC = (() => { const t = new Uint32Array(256); for (let n=0;n<256;n++){ let c=n; for (let k=0;k<8;k++) c = c & 1 ? 0xEDB88320 ^ (c>>>1) : c>>>1; t[n]=c>>>0; } return t; })();
function crc32(b){ let c = 0xFFFFFFFF; for (let i=0;i<b.length;i++) c = CRC[(c ^ b[i]) & 255] ^ (c>>>8); return (c ^ 0xFFFFFFFF)>>>0; }
async function withDpi(blob, dpi){
  const b = new Uint8Array(await blob.arrayBuffer());
  for (let i=8;i<Math.min(b.length-4, 200);i++) if (b[i]===112 && b[i+1]===72 && b[i+2]===89 && b[i+3]===115) return blob;
  const ppm = Math.round(dpi/0.0254), ch = new Uint8Array(21), dv = new DataView(ch.buffer);
  dv.setUint32(0, 9); ch.set([112,72,89,115], 4); dv.setUint32(8, ppm); dv.setUint32(12, ppm); ch[16] = 1; dv.setUint32(17, crc32(ch.subarray(4,17)));
  const out = new Uint8Array(b.length + 21); out.set(b.subarray(0,33)); out.set(ch, 33); out.set(b.subarray(33), 54);
  return new Blob([out], {type: 'image/png'});
}
function toPng(svg, geo, dpi){
  return new Promise((res, rej) => {
    const k = dpi/72, w = Math.round(geo.W*k), h = Math.round(geo.H*k);
    const sized = svg.replace(XML_BAD_RE, '').replace(/width="[^"]*in" height="[^"]*in"/, `width="${w}" height="${h}"`);
    const img = new Image(), url = URL.createObjectURL(new Blob([sized], {type: 'image/svg+xml'}));
    img.onload = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h); URL.revokeObjectURL(url); c.toBlob(b => b ? res(b) : rej(new Error('PNG failed')), 'image/png'); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('render failed')); };
    img.src = url;
  });
}
const XMLH = '<?xml version="1.0" encoding="UTF-8"?>\n';
$('#saveSvg').addEventListener('click', () => { const f = curFig(), {svg} = buildFig(f); if (!svg) return toast('Nothing to save yet'); saveFile(baseName(f) + '.svg', XMLH + svgForFile(svg, f)); });
$('#savePassportSvg').addEventListener('click', () => { const f = {kind: 'passport', id: 'passport', name: 'QC Passport'}, {svg} = buildFig(f); if (!svg) return toast('Nothing to save yet'); saveFile(baseName(f) + '.svg', XMLH + svgForFile(svg, f)); });
$('#savePng').addEventListener('click', async () => {
  const f = curFig(), {svg, geo} = buildFig(f); if (!svg) return toast('Nothing to save yet');
  const dpi = +opt.dpi || 600;
  try { const png = await withDpi(await toPng(svg, geo, dpi), dpi); saveFile(`${baseName(f)}_${dpi}dpi.png`, png); }
  catch (e) { toast('Could not render the PNG. Try Save SVG.'); }
});
function buildAssayCsvString(list){
  const src = (Array.isArray(list) ? list : assays).filter(Boolean); if (!src.length) return '';
  const q = csvQuote, csvNum = (v, d) => v == null || !isFinite(v) ? '' : v !== 0 && Math.abs(v) < Math.pow(10, -d) ? String(+(+v).toPrecision(6)) : fmt(v, d);
  const stHdr = ['Assay','Step','Volume (mL)','Protein (mg/mL)','Protein (mg)','Activity (U/mL)','Activity SD (U/mL)','SI (nkat/mL)','Total activity (U)','Total activity SD (U)','Specific activity (U/mg)','Specific activity SD (U/mg)','Purification fold','Purification fold SD','Activity yield (%)','Activity yield SD (%)','Unadjusted yield (%)','Step yield (%)','Step yield SD (%)','Apparent kcat (s^-1)','n'].join(',');
  const kinHdr = ['Assay','Series','Model','Vmax','Vmax SE','Vmax 95% CI low','Vmax 95% CI high','Rate unit','Km / K0.5','Km SE','Km 95% CI low','Km 95% CI high','[S] unit','Hill n','Hill n SE','Hill n 95% CI low','Hill n 95% CI high','Ki','Ki SE','Ki 95% CI low','Ki 95% CI high','Alpha','alphaKi','IC50','IC50 SE','Top','Bottom','IC50 Hill slope','Cheng-Prusoff Ki','kcat (s^-1)','kcat SE','kcat 95% CI low','kcat 95% CI high','kcat/Km (M^-1 s^-1)','kcat/Km SE','R2','RMSE','AICc','n','df'].join(',');
  const frHdr = ['Assay','Mode','Label','Rate','Rate SD','Unit','Volume (mL)','n'].join(',');
  const stdHdr = ['Assay','Role','Label','Standard Conc','Conc Unit','Dilution','Net Signal','Signal SD','Interpolated Conc','Conc SD','Status','Model','R2','RMSE','n'].join(',');
  const stRows = [], kinRows = [], frRows = [], stdRows = [];
  src.forEach(a => {
    const mode = a.mode || 'steps', nm = a.name || a.id || 'Assay';
    if (mode === 'standard') {
      const std = assayStandardCalc(a), f = std && std.fit;
      if (!std) return;
      std.standards.forEach(r => {
        if (r.excluded) return;
        stdRows.push([q(nm), 'Standard', q(r.name), csvNum(r.concStd, 4), q(std.concUnit), '1', csvNum(r.netMean, 4), csvNum(r.netSd, 4), '', '', '', f ? q(f.model) : '', f ? csvNum(f.r2, 5) : '', f ? csvNum(f.rmse, 4) : '', r.n].join(','));
      });
      std.samples.forEach(s => {
        if (s.excluded) return;
        stdRows.push([q(nm), 'Sample', q(s.name), '', q(std.concUnit), fmtAuto(s.dil), csvNum(s.netMean, 4), csvNum(s.netSd, 4), csvNum(s.conc, 4), csvNum(s.concSd, 4), q(s.rangeStatus || ''), f ? q(f.model) : '', f ? csvNum(f.r2, 5) : '', f ? csvNum(f.rmse, 4) : '', s.n].join(','));
      });
    } else if (mode === 'kinetics') {
      const sFits = assaySeriesFits(a), fList = sFits ? sFits.filter(s => s.fit) : (f => f ? [{name: '', fit: f}] : [])(fitAssayKinetics(a));
      fList.forEach(({name: sName, fit: f}) => {
        const df = f.n - f.p, t = tCrit95(df);
        const ci = (v, se, d) => v != null && se != null && isFinite(se) && t != null && df > 0 ? [csvNum(Math.max(0, v - t*se), d), csvNum(v + t*se, d)] : ['', ''];
        const vmCi = ci(f.Vmax, f.seVmax, 4), kmCi = ci(f.Km, f.seKm, 6), nhCi = ci(f.hillN, f.seHillN, 4), kiVal = !f.kiOut ? f.Ki : null, kiSe = !f.kiOut ? f.seKi : null, kiCi = ci(kiVal, kiSe, 4), kcCi = ci(f.kcat, f.seKcat, 4);
        const modLbl = f.model === 'hill' ? 'Hill' : f.model === 'subInhib' ? 'Substrate inhibition' : f.model === 'compInhib' ? 'Competitive inhibition' : f.model === 'noncompInhib' ? 'Noncompetitive inhibition' : f.model === 'mixedInhib' ? 'Mixed inhibition' : f.model === 'ic50' ? 'IC50 (four-parameter)' : 'Michaelis-Menten';
        kinRows.push([q(nm), q(sName || ''), q(modLbl), csvNum(f.Vmax, 4), csvNum(f.seVmax, 4), vmCi[0], vmCi[1], q(f.vUnit ? String(f.vUnit).replace(/^u(?=M)/, 'µ') : ''),
          csvNum(f.Km, 6), csvNum(f.seKm, 6), kmCi[0], kmCi[1], q(f.sUnit ? concUnitTxt(f.sUnit) : ''),
          csvNum(f.hillN, 4), csvNum(f.seHillN, 4), nhCi[0], nhCi[1], csvNum(kiVal, 4), csvNum(kiSe, 4), kiCi[0], kiCi[1], csvNum(f.alpha, 4), csvNum(f.alphaKi, 4), csvNum(f.IC50, 6), csvNum(f.seIC50, 6), csvNum(f.Top, 4), csvNum(f.Bottom, 4), csvNum(f.hillSlope, 4), csvNum(f.chengPrusoffKi, 6),
          csvNum(f.kcat, 4), csvNum(f.seKcat, 4), kcCi[0], kcCi[1], f.kcatKm != null && isFinite(f.kcatKm) ? fmtKcatKm(f.kcatKm) : '', f.seKcatKm != null && isFinite(f.seKcatKm) ? fmtKcatKm(f.seKcatKm) : '',
          csvNum(f.r2, 5), csvNum(f.rmse, 3), csvNum(f.aicc, 2), f.n != null ? f.n : '', df >= 0 ? df : ''].join(','));
      });
    } else if (mode === 'fractions' || mode === 'profile') {
      (a.entries || []).forEach(e => {
        if (!e || e.excluded) return; const rc = assayRate(e, a); if (!rc) return;
        const lbl = mode === 'fractions' ? (e.fracLabel ?? '') : [e.group, e.xLabel ?? e.xNum].filter(Boolean).join(': ');
        const val = rc.uPerMl != null ? rc.uPerMl : rc.rate, sd = rc.uPerMl != null ? rc.sdUPerMl : rc.sdRate, u = rc.uPerMl != null ? 'U/mL' : (rc.rawUnit || '');
        frRows.push([q(nm), q(mode), q(lbl), csvNum(val, 4), csvNum(sd, 4), q(u), e.volMl != null && isFinite(e.volMl) ? fmtAuto(e.volMl) : '', rc.n].join(','));
      });
    } else {
      enrichAssayStepsWithWorkflow(a).forEach(r => {
        if (!r || r.unassayed) return;
        const ent = Array.isArray(a.entries) && a.entries.length ? a.entries[r.index] : (Array.isArray(a.replicates) && a.replicates.length ? a : null);
        const rc = ent ? assayRate(ent, a) : null;
        stRows.push([q(nm), q(r.label), r.volMl != null && isFinite(r.volMl) ? fmtAuto(r.volMl) : '', csvNum(r.protMgMl, 3), csvNum(r.protMg, 2),
          csvNum(r.uPerMl, 2), csvNum(r.sdUPerMl, 2), csvNum(r.nkatPerMl, 2), csvNum(r.totalU, 2), csvNum(r.sdTotalU, 2),
          csvNum(r.sa, 2), csvNum(r.sdSa, 2), csvNum(r.fold, 2), csvNum(r.sdFold, 2), csvNum(r.yieldPct, 2), csvNum(r.sdYieldPct, 2), csvNum(r.rawYieldPct, 2), csvNum(r.stepYieldPct, 2), csvNum(r.sdStepYieldPct, 2), csvNum(r.kcat, 2), rc ? rc.n : ''].join(','));
      });
    }
  });
  const blocks = [];
  if (stRows.length) blocks.push([stHdr].concat(stRows).join('\r\n'));
  if (kinRows.length) blocks.push([kinHdr].concat(kinRows).join('\r\n'));
  if (frRows.length) blocks.push([frHdr].concat(frRows).join('\r\n'));
  if (stdRows.length) blocks.push([stdHdr].concat(stdRows).join('\r\n'));
  return blocks.join('\r\n\r\n');
}
$('#assayCsvBtn').addEventListener('click', () => {
  const csv = buildAssayCsvString(assays);
  if (!csv) return toast('No assay results to export yet');
  const nm = assays.length === 1 ? `assay_${safe(assays[0].name || assays[0].id)}.csv` : `${PROJ && PROJ.name ? safe(PROJ.name) + '_' : ''}assays.csv`;
  saveFile(nm, csv);
});
function zip(files){
  const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
  files.forEach(f => {
    const nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
    const lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(12, 33, true);
    lh.setUint32(14, crc, true); lh.setUint32(18, sz, true); lh.setUint32(22, sz, true); lh.setUint16(26, nm.length, true);
    const ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(14, 33, true);
    ch.setUint32(16, crc, true); ch.setUint32(20, sz, true); ch.setUint32(24, sz, true); ch.setUint16(28, nm.length, true); ch.setUint32(42, off, true);
    parts.push(lh.buffer, nm, f.data); cen.push(ch.buffer, nm); off += 30 + nm.length + sz;
  });
  const cenSize = cen.reduce((a,b) => a + b.byteLength, 0), end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, cenSize, true); end.setUint32(16, off, true);
  return new Blob([...parts, ...cen, end.buffer], {type: 'application/zip'});
}
$('#saveAll').addEventListener('click', async () => {
  const dpi = +opt.dpi || 600, enc = new TextEncoder(), files = [], used = new Set();
  toast('Rendering figures…');
  await agEnsureAdjImage();
  for (const f of figures()) {
    const {svg, geo} = buildFig(f); if (!svg) continue;
    let b = baseName(f), n = 2; while (used.has(b)) b = baseName(f) + '_' + (n++); used.add(b);
    files.push({name: b + '.svg', data: enc.encode(XMLH + svgForFile(svg, f))});
    try { const png = await withDpi(await toPng(svg, geo, dpi), dpi); files.push({name: `${b}_${dpi}dpi.png`, data: new Uint8Array(await png.arrayBuffer())}); } catch (e) {}
  }
  const sumCsv = buildSumCsvString(); if (sumCsv) files.push({name: 'purification_summary.csv', data: enc.encode(sumCsv)});
  const intCsv = buildIntCsvString(); if (intCsv) files.push({name: 'peak_integration.csv', data: enc.encode(intCsv)});
  const usedBand = new Set();
  for (const g of gels) {
    const bCsv = buildBandCsvString(g); if (!bCsv) continue;
    let bn = 'bands_' + safe(g.name), n = 2; while (usedBand.has(bn)) bn = 'bands_' + safe(g.name) + '_' + (n++); usedBand.add(bn);
    files.push({name: bn + '.csv', data: enc.encode(bCsv)});
  }
  const asCsv = buildAssayCsvString(assays); if (asCsv) files.push({name: 'assays.csv', data: enc.encode(asCsv)});
  const grList = Array.isArray(prep.growth) ? prep.growth.filter(Boolean) : [];
  if (grList.length) { const grRows = [['Timestamp', 'Elapsed time (h)', 'Culture ID', 'Raw OD600', 'Dilution factor', 'Corrected OD600', 'Blank', 'Instrument', 'Operator', 'Marker', 'Notes']];
    grList.forEach(r => grRows.push([r.timestamp || '', r.elapsed ?? '', r.cultureId || '', r.rawOd ?? '', r.dilution ?? 1, r.correctedOd ?? '', r.blank ?? '', r.instrument || '', r.operator || '', r.marker || '', r.notes || '']));
    files.push({name: 'od600_growth.csv', data: enc.encode(grRows.map(r => r.map(v => csvQuote(v ?? '')).join(',')).join('\r\n'))}); }
  const mTxt = methodsText(); if (mTxt && mTxt.trim()) files.push({name: 'methods_and_results.txt', data: enc.encode(mTxt)});
  if (!files.length) return toast('Nothing to save yet');
  saveFile(PROJ && PROJ.name ? `${safe(PROJ.name)}_figures.zip` : 'chromatogram_figures.zip', zip(files));
});
$('#copySvg').addEventListener('click', () => {
  const cf = curFig(), svg = svgForFile(buildFig(cf).svg, cf); if (!svg) return toast('Nothing to copy yet');
  const fallback = () => { const ta = document.createElement('textarea'); ta.value = svg; document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch(e) {} ta.remove(); toast(ok ? 'SVG copied' : 'Copy was blocked by the browser'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(svg).then(() => toast('SVG copied'), fallback); else fallback();
});
/* the picture itself, for programs that would paste Copy SVG as code (#2176). ClipboardItem is given the promise, because Safari
   only allows a copy started inside the click */
$('#copyPng').addEventListener('click', async () => {
  const f = curFig(), {svg, geo} = buildFig(f); if (!svg) return toast('Nothing to copy yet');
  if (!navigator.clipboard || !navigator.clipboard.write || !window.ClipboardItem) return toast('Cannot copy a picture in this browser. Use Save PNG.');
  const dpi = +opt.dpi || 600;
  try { await navigator.clipboard.write([new ClipboardItem({'image/png': toPng(svg, geo, dpi)})]); toast(`PNG copied (${dpi} dpi)`); }
  catch (e) { toast('Could not copy the picture. Use Save PNG.'); }
});
/* each message is its own pill at the bottom of the window, newest last, gone after a few seconds */
/* #1929 with #923: toasts sit at the bottom of the window, but step up above the Peak integration heading when it is down there,
   and below it when there is no room above, so a message never hides that heading */
function placeToast(){ const box = $('#toast'); if (!box || box.hidden) return; box.style.removeProperty('bottom');
  const hd = document.querySelector('#intPanel:not([hidden]) .intp-head'); if (!hd) return; const h = hd.getBoundingClientRect(), b = box.getBoundingClientRect();
  if (!h.height || b.bottom <= h.top || b.top >= h.bottom || b.right <= h.left || b.left >= h.right) return;
  const up = innerHeight - h.top + 8; box.style.bottom = (h.top - 8 - b.height >= 8 ? up : Math.max(8, innerHeight - h.bottom - 8 - b.height)) + 'px'; }
addEventListener('scroll', placeToast, {passive: true}); addEventListener('resize', placeToast);
function toast(msg, act){ const box = $('#toast'); const dup = [...box.children].find(c => (c._msg || c.textContent) === msg); if (dup) { if (act) dup.remove(); else return; }
  const pill = document.createElement('div'); pill.className = 'pill'; pill._msg = msg; pill.tabIndex = 0; pill.title = 'Dismiss';
  if (!act) pill.setAttribute('role', 'button');
  const span = document.createElement('span'); span.textContent = msg; pill.appendChild(span);
  const gone = () => { pill.remove(); if (!box.children.length) { box.hidden = true; box.classList.remove('overlap'); } };
  pill.addEventListener('click', e => { if (e.target.closest('button')) return; gone(); });
  pill.addEventListener('keydown', e => { if (e.key === 'Escape' || (e.target === pill && (e.key === 'Enter' || e.key === ' '))) { e.preventDefault(); gone(); } });
  if (act && act.label && act.fn) {
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'btn mini toast-btn'; btn.textContent = act.label;
    btn.addEventListener('click', e => { e.stopPropagation(); gone(); act.fn(); });
    pill.appendChild(btn);
  }
  const hd = document.querySelector('header.top'); box.style.setProperty('--tt', Math.max(16, hd ? Math.round(hd.getBoundingClientRect().bottom) + 8 : 0) + 'px'); box.appendChild(pill); box.hidden = false; placeToast();
  while (box.children.length > 3) box.firstChild.remove();
  /* #1823 (WCAG 2.2.1): a toast with a button (Undo) or one explaining a failure stays longer, and none closes while the pointer
     or keyboard focus is on it, so the time it shows adjusts to the reader */
  const err = /^(Could not|Cannot|Can't|Not saved|Not |No |Failed|Unable)/.test(msg);
  let left = act ? 12000 : err ? Math.max(10000, Math.min(15000, 4000 + msg.length*40)) : Math.min(6000, 2600 + msg.length*25), t0 = Date.now(), tm = setTimeout(gone, left);
  const hold = () => { if (!tm) return; clearTimeout(tm); tm = 0; left = Math.max(1500, left - (Date.now() - t0)); };
  const go = () => { if (tm || pill.matches(':hover') || pill.contains(document.activeElement)) return; t0 = Date.now(); tm = setTimeout(gone, left); };
  pill.addEventListener('mouseenter', hold); pill.addEventListener('focusin', hold);
  pill.addEventListener('mouseleave', () => setTimeout(go, 0)); pill.addEventListener('focusout', () => setTimeout(go, 0)); }

