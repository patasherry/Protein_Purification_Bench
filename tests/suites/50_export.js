// 50 export: checks every export offered by the app (SVG, PNG, multi-figure ZIP, CSVs, project JSON).
// UI and DOM only.
const {open, H, suite, src, fs, path} = require('../lib/harness');

function parseCsv(str) {
  const lines = str.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(l => l.trim().length > 0);
  if (!lines.length) return [];
  return lines.map(line => {
    const cells = [];
    let cur = '', inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') {
        if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
        else { inQuotes = !inQuotes; }
      } else if (c === ',' && !inQuotes) {
        cells.push(cur); cur = '';
      } else { cur += c; }
    }
    cells.push(cur);
    return cells;
  });
}

function parseZip(buffer) {
  const files = [];
  let offset = 0;
  while (offset < buffer.length - 4) {
    const sig = buffer.readUInt32LE(offset);
    if (sig === 0x04034b50) {
      const compMethod = buffer.readUInt16LE(offset + 8);
      const compressedSize = buffer.readUInt32LE(offset + 18);
      const uncompressedSize = buffer.readUInt32LE(offset + 22);
      const nameLen = buffer.readUInt16LE(offset + 26);
      const extraLen = buffer.readUInt16LE(offset + 28);
      const name = buffer.toString('utf8', offset + 30, offset + 30 + nameLen);
      const dataOffset = offset + 30 + nameLen + extraLen;
      const data = buffer.subarray(dataOffset, dataOffset + compressedSize);
      files.push({ name, compMethod, compressedSize, uncompressedSize, data });
      offset = dataOffset + compressedSize;
    } else if (sig === 0x02014b50 || sig === 0x06054b50) {
      break;
    } else {
      offset++;
    }
  }
  return files;
}

(async () => {
  const T = suite('50_export'), {p, errs, close} = await open(), h = H(p);

  await T.t('exports', async () => {
    // 1. Build a project through the UI
    await h.newProject('Export Test Project');
    await h.addRun(src('his'));
    await h.pool('T1-T6');
    await h.addConc(src('nd'), 0.5);
    await p.setInputFiles('#gelFile', [src('gel')]);
    await h.wait(1500);

    await T.t('export-gap', async () => {
      const gap = await p.evaluate(() => {
        const exportDiv = document.querySelector('.export');
        return window.getComputedStyle(exportDiv).gap;
      });
      T.check('export.gap', gap === '8px', 'gap is ' + gap);
    });

    const download = async (selector, timeout = 10000) => {
      const loc = p.locator(selector);
      await loc.scrollIntoViewIfNeeded();
      const [dl] = await Promise.all([
        p.waitForEvent('download', { timeout }).catch(() => null),
        loc.click()
      ]);
      if (!dl) return null;
      const name = dl.suggestedFilename();
      const tmpPath = path.join(path.resolve(__dirname, '../results'), name);
      await dl.saveAs(tmpPath);
      const buf = fs.readFileSync(tmpPath);
      let mime = null;
      try {
        if (dl.url().startsWith('blob:')) {
          mime = await p.evaluate(u => fetch(u).then(r => r.blob()).then(b => b.type), dl.url());
        }
      } catch (e) {}
      return { name, buf, str: buf.toString('utf8'), mime };
    };

    // --- Project JSON Export (#projSave) ---
    const proj = await download('#projSave');
    T.check('export.project_json.download', !!proj, 'Project JSON file downloaded');
    if (proj) {
      let parsed = null;
      try { parsed = JSON.parse(proj.str); } catch (e) {}
      T.check('export.project_json.valid', !!parsed, 'Project JSON parses');
      T.check(
        'export.project_json.contains_data',
        parsed && Array.isArray(parsed.runs) && parsed.runs.length > 0 &&
        Array.isArray(parsed.gels) && parsed.gels.length > 0 &&
        Array.isArray(parsed.nanodrop) && parsed.nanodrop.length > 0,
        `runs: ${parsed?.runs?.length}, gels: ${parsed?.gels?.length}, nanodrop: ${parsed?.nanodrop?.length}`
      );
    }

    // --- Band Table CSV Export (#bandCsv) ---
    const band = await download('#bandCsv');
    T.check('export.csv_band.download', !!band, 'Band CSV downloaded');
    if (band) {
      const bandRows = parseCsv(band.str);
      T.check('export.csv_band.parsed', bandRows.length > 0, `rows: ${bandRows.length}`);
      T.check(
        'export.csv_band.header_and_cols',
        bandRows.length >= 1 && bandRows.every(r => r.length === bandRows[0].length),
        `header cols: ${bandRows[0]?.length}`
      );
      T.check(
        'export.csv_band.no_nan_null',
        bandRows.every(r => r.every(c => !/\b(NaN|undefined|null)\b/i.test(c))),
        'no NaN, undefined or null'
      );
    }

    // --- Peak / Integration Table CSV Export (#intCsv) ---
    const steps = await h.timeline();
    const runStep = steps.find(s => s.k.startsWith('run:'));
    if (runStep) {
      await h.step(runStep.k);
      await h.wait(500);
    }
    const intBtn = p.locator('#intCsv');
    const label = (await intBtn.textContent())?.trim();
    const ariaLabel = await intBtn.getAttribute('aria-label');
    T.check('export.csv_peak.label', label === 'Save table (CSV)', `button text is "${label}"`);
    T.check('export.csv_peak.aria_label', ariaLabel === 'Save table (CSV)', `aria-label is "${ariaLabel}"`);
    const integ = await download('#intCsv');
    T.check('export.csv_peak.download', !!integ, 'Peak/Integration CSV downloaded');
    if (integ) {
      T.check('export.csv_peak.filename', integ.name === 'peak_integration.csv', `filename: ${integ.name}`);
      T.check('export.csv_peak.mime', integ.mime === 'text/csv', `mime: ${integ.mime}`);
      const integRows = parseCsv(integ.str);
      T.check('export.csv_peak.parsed', integRows.length > 0, `rows: ${integRows.length}`);
      T.check(
        'export.csv_peak.header_and_cols',
        integRows.length >= 1 && integRows.every(r => r.length === integRows[0].length),
        `header cols: ${integRows[0]?.length}`
      );
      T.check(
        'export.csv_peak.no_nan_null',
        integRows.every(r => r.every(c => !/\b(NaN|undefined|null)\b/i.test(c))),
        'no NaN, undefined or null'
      );
    }

    // --- Figure Exports (SVG, PNG, ZIP, Summary CSV on Figure Step) ---
    await h.step('figure');
    await h.wait(500);

    // SVG Export (#saveSvg)
    const svg = await download('#saveSvg');
    T.check('export.svg.download', !!svg, 'SVG figure downloaded');
    if (svg) {
      const isWellFormed = svg.str.length > 0 && /^\s*<\?xml|<svg/i.test(svg.str) && /<\/svg>\s*$/i.test(svg.str);
      T.check('export.svg.well_formed', isWellFormed, 'SVG well-formed XML with <svg> root');
    }

    // PNG Export (#savePng)
    const dpi = await p.$eval('#o-dpi', e => +e.value || 600);
    const geo = await p.evaluate(() => {
      const svgEl = document.querySelector('#paper svg');
      const w = parseFloat(svgEl.getAttribute('width')) || 0;
      const h = parseFloat(svgEl.getAttribute('height')) || 0;
      const vb = (svgEl.getAttribute('viewBox') || '').split(/\s+/).map(Number);
      return { w: vb[2] || w * 72, h: vb[3] || h * 72 };
    });
    const png = await download('#savePng');
    T.check('export.png.download', !!png, 'PNG figure downloaded');
    if (png) {
      const isPngSig = png.buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      T.check('export.png.signature', isPngSig, 'PNG valid signature');
      const pngW = png.buf.readUInt32BE(16);
      const pngH = png.buf.readUInt32BE(20);
      const expectedW = Math.round(geo.w * dpi / 72);
      const expectedH = Math.round(geo.h * dpi / 72);
      T.check(
        'export.png.pixel_size',
        pngW === expectedW && pngH === expectedH,
        `PNG dimensions ${pngW}x${pngH}, expected ${expectedW}x${expectedH}`
      );
    }

    // ZIP Multi-figure Export (#saveAll)
    const zipFile = await download('#saveAll', 15000);
    T.check('export.zip.download', !!zipFile, 'Multi-figure ZIP downloaded');
    if (zipFile) {
      const zipEntries = parseZip(zipFile.buf);
      T.check('export.zip.opens', zipEntries.length > 0, `ZIP entries: ${zipEntries.length}`);
      T.check(
        'export.zip.contains_expected_files',
        zipEntries.some(e => e.name.endsWith('.svg')) && zipEntries.some(e => e.name.endsWith('.png')),
        `contains svg & png files`
      );
      const zSum = zipEntries.find(e => e.name === 'purification_summary.csv');
      const zInt = zipEntries.find(e => e.name === 'peak_integration.csv');
      const zBand = zipEntries.find(e => /^bands_.+\.csv$/.test(e.name));
      const zMeth = zipEntries.find(e => e.name === 'methods_and_results.txt');
      T.check(
        'export.zip.source_data_and_methods',
        !!(zSum && zSum.data.length > 0 && parseCsv(zSum.data.toString('utf8')).length >= 2 &&
           zInt && zInt.data.length > 0 && parseCsv(zInt.data.toString('utf8')).length >= 2 &&
           zBand && zBand.data.length > 0 && parseCsv(zBand.data.toString('utf8')).length >= 2 &&
           zMeth && zMeth.data.toString('utf8').trim().length > 0),
        `entries=${JSON.stringify(zipEntries.map(e => `${e.name}:${e.data.length}`))}`
      );
    }

    // Summary CSV Export (#sumCsv)
    const sum = await download('#sumCsv', 5000);
    T.check('export.csv_summary.download', !!sum, 'Summary CSV downloaded');
    if (sum) {
      const sumRows = parseCsv(sum.str);
      T.check('export.csv_summary.parsed', sumRows.length > 0, `rows: ${sumRows.length}`);
      T.check(
        'export.csv_summary.header_and_cols',
        sumRows.length >= 1 && sumRows.every(r => r.length === sumRows[0].length),
        `header cols: ${sumRows[0]?.length}`
      );
      T.check(
        'export.csv_summary.no_nan_null',
        sumRows.every(r => r.every(c => !/\b(NaN|undefined|null)\b/i.test(c))),
        'no NaN, undefined or null'
      );
    }

    // Print Stylesheet (@media print)
    await p.emulateMedia({ media: 'print' });
    try {
      const pr = await p.evaluate(() => {
        const disp = s => { const el = document.querySelector(s); return el ? getComputedStyle(el).display : null; };
        const vis = s => { const el = document.querySelector(s); if (!el) return false; const r = el.getBoundingClientRect(); return getComputedStyle(el).display !== 'none' && r.width > 0 && r.height > 0; };
        return {
          panel: disp('aside#panel'),
          exportBtns: disp('.canvas-foot .export'),
          topAct: disp('header.top .top-act'),
          sumCsv: disp('#sumCsv'),
          paperSvg: vis('#paper svg'),
          sumTable: vis('#sumTable'),
          methodsText: vis('#methodsText')
        };
      });
      T.check(
        'export.print_stylesheet',
        pr.panel === 'none' && pr.exportBtns === 'none' && pr.topAct === 'none' && pr.sumCsv === 'none' &&
        pr.paperSvg && pr.sumTable && pr.methodsText,
        JSON.stringify(pr)
      );
    } finally {
      await p.emulateMedia({ media: 'screen' });
    }
  });

  await T.t('sumcsv-conc-n-and-molar-cols', async () => {
    const {p: p2, errs: errs2, close: close2} = await open(), h2 = H(p2);
    try {
      await h2.newProject('Summary CSV n and molar columns');
      await h2.step('construct');
      if (await p2.isVisible('#o-tagPreset2')) await p2.selectOption('#o-tagPreset2', 'sumo');
      await p2.fill('#protSeq', 'M' + 'WAKGSAEKL'.repeat(20));
      await p2.dispatchEvent('#protSeq', 'input');
      await p2.dispatchEvent('#protSeq', 'change');
      await h2.wait(300);

      await h2.addRun(src('his'));
      await h2.pool('T1-T6');
      const rawNd = fs.readFileSync(path.join(path.resolve(__dirname, '../data/nd'), 'nd_replicates_sd.csv'));
      const nd3Lines = rawNd.toString('utf16le').replace(/^\uFEFF/, '').split(/\r?\n/).filter(Boolean).slice(0, 4).join('\n');
      await h2.addConc({name: 'nd_replicates_sd.csv', mimeType: 'text/tab-separated-values', buffer: Buffer.from(nd3Lines, 'utf8')}, 0.5);

      await p2.click('#tl [data-addmenu]');
      await p2.click('#tl [data-addstep=cleave]');
      await h2.wait(400);

      await h2.addRun(src('q'));
      await h2.suggest();

      await h2.step('figure');
      await h2.wait(500);

      const [dl] = await Promise.all([
        p2.waitForEvent('download', {timeout: 10000}),
        p2.click('#sumCsv')
      ]);
      const csvPath = path.join(path.resolve(__dirname, '../results'), 'sum_conc_molar_' + Date.now() + '.csv');
      await dl.saveAs(csvPath);
      const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
      const hdr = rows[0] || [];
      const iPool = hdr.indexOf('Pool'), iN = hdr.indexOf('NanoDrop n'), iForm = hdr.indexOf('Form'), iNmol = hdr.indexOf('Protein (nmol)');
      const concRow = rows.slice(1).find(r => r[iPool] === 'NanoDrop');
      const runRows = rows.slice(1).filter(r => /^\d+$/.test(r[0] || ''));

      T.check('export.csv_summary.conc_nanodrop_n', !!concRow && iN >= 0 && concRow[iN] === '3',
        `iN=${iN} concRow=${JSON.stringify(concRow)}`);
      T.check('export.csv_summary.trailing_form_nmol_cols',
        hdr.length >= 27 && hdr[hdr.length - 2] === 'Form' && hdr[hdr.length - 1] === 'Protein (nmol)' &&
        rows.every(r => r.length === hdr.length) &&
        !!concRow && concRow[iForm] === 'tagged' && parseFloat(concRow[iNmol]) > 0 &&
        runRows.length === 2 && runRows[0][iForm] === 'tagged' && parseFloat(runRows[0][iNmol]) > 0 &&
        runRows[1][iForm] === 'cleaved' && parseFloat(runRows[1][iNmol]) > 0,
        `hdrTail=${JSON.stringify(hdr.slice(-3))} conc=${JSON.stringify(concRow?.slice(-3))} runs=${JSON.stringify(runRows.map(r => r.slice(-3)))}`);
      errs.push(...errs2);
    } finally {
      await close2();
    }
  });

  /* #1850: the saved SVG names the figure in a <title> (shown by Illustrator, Inkscape and screen readers), carries no layout-only class,
     and the on-screen preview has an accessible name. Parsed by the browser, not by a Node parser. */
  await T.t('svg-title-and-names', async () => {
    const rs = (await h.timeline()).find(x => x.k.startsWith('run:')); if (rs) await h.step(rs.k);
    await p.locator('#intAuto').evaluate(el => el.click()).catch(() => {}); await h.wait(600);
    const labelled = await p.$$eval('#paper svg g.zoom-inset-avoid', els => els.length);
    const svg = await h.exportSvg();
    const info = await p.evaluate(t => { const d = new DOMParser().parseFromString(t, 'image/svg+xml'), r = d.documentElement, first = r.firstElementChild;
      return {root: r.localName, title: first && first.localName === 'title' ? first.textContent : '', internal: d.querySelectorAll('.zoom-inset-avoid').length}; }, svg);
    T.check('svg-export.title-names-project-and-figure', info.root === 'svg' && /^Export Test Project: \S/.test(info.title), JSON.stringify(info));
    T.check('svg-export.no-internal-class', labelled > 0 && info.internal === 0, `preview groups ${labelled}, exported ${JSON.stringify(info)}`);
    const pv = await p.$eval('#paper svg', e => ({role: e.getAttribute('role'), name: e.getAttribute('aria-label')}));
    T.check('svg-preview.accessible-name', pv.role === 'img' && pv.name === info.title, JSON.stringify(pv));
  });

  /* #2067: with the zoom inset Beside or Above, Save PNG has the whole figure's pixel size (7 x 3.4 in at 600 dpi = 4200 x 2040), not the main sub-panel's */
  await T.t('png-size-inset-beside-above', async () => {
    const {p: p2, errs: errs2, close: close2} = await open(), h2 = H(p2);
    const set = (id, v) => p2.evaluate(([id, v]) => { const el = document.getElementById(id); if (!el) return false;
      if (el.type === 'checkbox') el.checked = !!v; else el.value = v;
      el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); return true; }, [id, v]);
    try {
      await p2.click('#homeQuick'); await h2.wait(900);
      await set('o-preset', 'double'); await set('o-dpi', '600'); await set('o-zoomInset', true); await h2.wait(500);
      for (const pos of ['beside', 'above']) {
        await set('o-zoomInsetPos', pos); await h2.wait(600);
        const [dl] = await Promise.all([p2.waitForEvent('download', {timeout: 10000}).catch(() => null), p2.locator('#savePng').click()]);
        const buf = dl ? fs.readFileSync(await dl.path()) : null, w = buf ? buf.readUInt32BE(16) : 0, ht = buf ? buf.readUInt32BE(20) : 0;
        const spec = await p2.$eval('#spec', e => e.textContent).catch(() => '');
        T.check(`export.png.inset-${pos}.pixel_size`, w === 4200 && ht === 2040, `PNG ${w}x${ht}, expected 4200x2040; status "${spec}"`);
      }
      errs.push(...errs2);
    } finally {
      await close2();
    }
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
