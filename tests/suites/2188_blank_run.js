// 2188 blank-run subtraction: subtract blank UV by volume/time across grids, disclose in SVG/tables/methods, persist in project export/import, warn on partial/unit-mismatch, revert cleanly on None. UI and DOM only.
const {open, H, suite, path, fs, RES} = require('../lib/harness');

const signedNum = s => {
  const t = String(s == null ? '' : s).replace(/,/g, '').replace(/\u2212/g, '-').trim();
  const m = t.match(/-?\d+(?:\.\d+)?/);
  return m ? +m[0] : NaN;
};
const normWs = s => String(s == null ? '' : s).replace(/[\s\u00a0]+/g, ' ').trim();
const setOpt = (p, id, v) => p.evaluate(([id, v]) => {
  const el = document.getElementById(id);
  if (!el) return false;
  el.value = v;
  el.dispatchEvent(new Event('input', {bubbles: true}));
  el.dispatchEvent(new Event('change', {bubbles: true}));
  return true;
}, [id, String(v)]);

function makeCsvFiles() {
  const drift = x => 180 / (1 + Math.exp(-(x - 14.5) / 1.1));
  const peak = x => 400 * Math.exp(-0.5 * ((x - 15.0) / 0.8) ** 2);
  const gradB = x => Math.max(0, Math.min(100, (x - 8) * 5));

  const samplePath = path.join(RES, 'Sample_HisTrap_2188.csv');
  const sLines = ['Chrom.1,,Chrom.1,,Chrom.1,', 'UV 1_280,,Gradient Concentration,,Fraction,', 'ml,mAU,ml,%B,ml,Fraction'];
  for (let i = 0; i <= 600; i++) {
    const x = +(i * 0.05).toFixed(4);
    const uv = peak(x) + drift(x);
    let fr = ',';
    if (i % 20 === 0) {
      const n = Math.round(x);
      if (n >= 10 && n <= 19) fr = `${x},"F${n - 9}"`;
      else if (n === 20) fr = `${x},"Waste"`;
    }
    sLines.push(`${x},${uv.toFixed(6)},${x},${gradB(x).toFixed(2)},${fr}`);
  }
  fs.writeFileSync(samplePath, sLines.join('\r\n') + '\r\n');

  // Different sampling interval (0.08 mL, covering full 0..30 mL) to verify cross-grid linear interpolation
  const blankPath = path.join(RES, 'Blank_HisTrap_2188.csv');
  const bLines = ['Chrom.1,,Chrom.1,', 'UV 1_280,,Gradient Concentration,', 'ml,mAU,ml,%B'];
  for (let i = 0; i <= 375; i++) {
    const x = +(i * 0.08).toFixed(4);
    bLines.push(`${x},${drift(x).toFixed(6)},${x},${gradB(x).toFixed(2)}`);
  }
  fs.writeFileSync(blankPath, bLines.join('\r\n') + '\r\n');

  // Partial overlap (6..24 mL)
  const partialPath = path.join(RES, 'Blank_Partial_2188.csv');
  const pLines = ['Chrom.1,,Chrom.1,', 'UV 1_280,,Gradient Concentration,', 'ml,mAU,ml,%B'];
  for (let x0 = 60; x0 <= 240; x0++) {
    const x = +(x0 * 0.1).toFixed(4);
    pLines.push(`${x},${drift(x).toFixed(6)},${x},${gradB(x).toFixed(2)}`);
  }
  fs.writeFileSync(partialPath, pLines.join('\r\n') + '\r\n');

  // Incompatible unit (min)
  const timePath = path.join(RES, 'Blank_Time_2188.csv');
  const tLines = ['Chrom.1,,Chrom.1,', 'UV 1_280,,Gradient Concentration,', 'min,mAU,min,%B'];
  for (let i = 0; i <= 300; i++) {
    const x = +(i * 0.1).toFixed(4);
    tLines.push(`${x},50.000000,${x},0`);
  }
  fs.writeFileSync(timePath, tLines.join('\r\n') + '\r\n');

  return {samplePath, blankPath, partialPath, timePath, trueArea: 400 * 0.8 * Math.sqrt(2 * Math.PI)};
}

async function readPeakMetrics(p, h) {
  const tbl = await h.peakTable();
  const head = tbl[0] || [];
  const iArea = head.findIndex(c => /^Area\b/.test(c));
  const iMg = head.findIndex(c => /^Protein \(mg\)/.test(c));
  const p1 = tbl.slice(1).find(r => r[0] === 'P1');
  const pool = tbl.slice(1).find(r => /^Pool\b/.test(r[0] || ''));
  const footer = tbl.slice(1).map(r => r.join(' ')).join('\n');
  return {
    area: p1 && iArea >= 0 ? signedNum(p1[iArea]) : NaN,
    mg: p1 && iMg >= 0 ? signedNum(p1[iMg]) : NaN,
    poolArea: pool && iArea >= 0 ? signedNum(pool[iArea]) : NaN,
    footer: normWs(footer)
  };
}

async function selectBlank(p, h, regexOrEmpty) {
  await p.evaluate(() => {
    const d = document.querySelector('.trace.run.sel details.runcond');
    if (d) d.open = true;
  });
  const sel = p.locator('.trace.run.sel select[data-k="blankId"]').first();
  if ((await sel.count()) === 0) return null;
  const info = await sel.evaluate((el, pat) => {
    const opts = [...el.options].map(o => ({v: o.value, t: o.textContent.trim()}));
    if (!pat) return {v: '', t: 'None'};
    const re = new RegExp(pat, 'i');
    return opts.find(o => o.v && re.test(o.t)) || null;
  }, regexOrEmpty);
  if (!info) return null;
  await sel.selectOption(info.v);
  await h.wait(450);
  return info;
}

(async () => {
  const T = suite('2188_blank_run');
  const {samplePath, blankPath, partialPath, timePath, trueArea} = makeCsvFiles();

  await T.t('blank_run_workflow', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      await h.newProject('Blank Run 2188');
      await setOpt(p, 'o-eps', '1.0');
      await setOpt(p, 'o-intMethod', 'trap');

      await h.addRun(samplePath);
      await h.pool('F3-F8');
      await p.evaluate(() => { const b = document.getElementById('intAuto'); if (b) b.click(); });
      await h.wait(800);
      await p.evaluate(() => {
        const ia = document.getElementById('ia0');
        if (ia) { ia.value = '12.00'; ia.dispatchEvent(new Event('change', {bubbles: true})); }
      });
      await h.wait(150);
      await p.evaluate(() => {
        const ib = document.getElementById('ib0');
        if (ib) { ib.value = '18.00'; ib.dispatchEvent(new Event('change', {bubbles: true})); }
      });
      await h.wait(250);

      const sampleStep = ((await h.timeline()).find(x => x.k.startsWith('run:')) || {}).k;

      await h.addRun(blankPath);
      // Take the blank run out of the purification workflow steps so Step 1 remains Sample
      await p.evaluate(() => {
        const d = document.querySelector('.trace.run.sel details[data-fold="layout"]');
        if (d) d.open = true;
        const wf = document.querySelector('.trace.run.sel input[data-k="inWf"]');
        if (wf && wf.checked) { wf.checked = false; wf.dispatchEvent(new Event('input', {bubbles: true})); }
      });
      await h.wait(300);

      await h.step(sampleStep);
      await h.wait(250);

      const offM = await readPeakMetrics(p, h);
      await h.step('figure');
      const sumOff = await h.sumTable();
      await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b && !b.open) b.querySelector('summary').click(); });
      await h.wait(200);
      const methOff = normWs(await h.methods());

      // Back to sample step and select Blank_HisTrap
      await h.step(sampleStep);
      const chosen = await selectBlank(p, h, 'Blank.*HisTrap');
      const blankName = chosen ? chosen.t : '';
      const onM = await readPeakMetrics(p, h);
      const errOff = Math.abs(offM.area - trueArea) / trueArea;
      const errOn = Math.abs(onM.area - trueArea) / trueArea;
      T.check(
        'blank_run/area_within_1pct_of_truth',
        !!chosen && Number.isFinite(onM.area) && errOn <= 0.01 && errOff > 0.05 && onM.mg > 0,
        `chosen=${!!chosen}, trueArea=${trueArea.toFixed(2)}, offArea=${offM.area}, onArea=${onM.area}, errOff=${(errOff * 100).toFixed(2)}%, errOn=${(errOn * 100).toFixed(2)}%, onMg=${onM.mg}`
      );

      // Export SVG on sample run card and inspect text + clipping
      const svgOn = await h.exportSvg();
      const bxOn = await h.svgBoxes(svgOn);
      const svgHasBlank = !!chosen && !!blankName && bxOn.texts.some(t => normWs(t.t).includes(`Blank subtracted: ${blankName}`));
      T.check(
        'blank_run/disclosed_in_svg_and_unclipped',
        !!chosen && svgHasBlank && bxOn.clipped.length === 0,
        `chosen=${!!chosen}, svgHasBlank=${svgHasBlank}, blankName="${blankName}", clipped=${JSON.stringify(bxOn.clipped)}`
      );

      const peakTableHasBlank = !!chosen && !!blankName && onM.footer.includes(`Blank run subtracted: ${blankName}`);
      await h.step('figure');
      const sumOn = await h.sumTable();
      await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b && !b.open) b.querySelector('summary').click(); });
      await h.wait(200);
      const methOn = normWs(await h.methods());
      const sumHasBlank = !!blankName && JSON.stringify(sumOn).includes(`(blank: ${blankName})`);
      const methHasBlank = !!blankName && methOn.includes(`blank run ${blankName} was subtracted`);
      T.check(
        'blank_run/disclosed_in_peak_sum_and_methods',
        !!chosen && peakTableHasBlank && sumHasBlank && methHasBlank,
        `chosen=${!!chosen}, peakTableHasBlank=${peakTableHasBlank}, sumHasBlank=${sumHasBlank}, methHasBlank=${methHasBlank}`
      );

      // Export project JSON and re-import to verify blankId persistence
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#projSave')]);
      const savePath = await dl.path();
      await p.click('#homeBtn').catch(() => {});
      await h.wait(400);
      await p.click('#homeQuick');
      await h.wait(700);
      await p.setInputFiles('#projFile', savePath);
      await h.wait(2000);
      await h.step(sampleStep);
      await h.wait(250);
      const selValAfterImport = await p.evaluate(() => {
        const s = document.querySelector('.trace.run.sel select[data-k="blankId"]');
        return s ? s.value : '';
      });
      const rtM = await readPeakMetrics(p, h);
      T.check(
        'blank_run/project_export_import_roundtrip',
        !!chosen && !!selValAfterImport && Math.abs(rtM.area - onM.area) <= 0.05,
        `chosen=${!!chosen}, selVal="${selValAfterImport}", rtArea=${rtM.area}, onArea=${onM.area}`
      );

      // Add partial-overlap (6..24 mL) and time-axis (min) blanks, check inline warnings
      await h.addRun(partialPath);
      await p.evaluate(() => {
        const d = document.querySelector('.trace.run.sel details[data-fold="layout"]');
        if (d) d.open = true;
        const wf = document.querySelector('.trace.run.sel input[data-k="inWf"]');
        if (wf && wf.checked) { wf.checked = false; wf.dispatchEvent(new Event('input', {bubbles: true})); }
      });
      await h.addRun(timePath);
      await p.evaluate(() => {
        const d = document.querySelector('.trace.run.sel details[data-fold="layout"]');
        if (d) d.open = true;
        const wf = document.querySelector('.trace.run.sel input[data-k="inWf"]');
        if (wf && wf.checked) { wf.checked = false; wf.dispatchEvent(new Event('input', {bubbles: true})); }
      });

      await h.step(sampleStep);
      const partChoice = await selectBlank(p, h, 'Blank.*Partial');
      const partWarn = normWs(await p.evaluate(() => (document.querySelector('.trace.run.sel .blank-warn') || {}).textContent || ''));
      const partM = await readPeakMetrics(p, h);

      const timeChoice = await selectBlank(p, h, 'Blank.*Time');
      const timeWarn = normWs(await p.evaluate(() => (document.querySelector('.trace.run.sel .blank-warn') || {}).textContent || ''));
      const timeM = await readPeakMetrics(p, h);

      T.check(
        'blank_run/partial_overlap_and_unit_mismatch_warnings',
        !!partChoice && /Partial blank overlap/i.test(partWarn) && Math.abs(partM.area - trueArea) / trueArea <= 0.01 &&
        !!timeChoice && /Blank not subtracted.*uses min while this run uses mL/i.test(timeWarn) && Math.abs(timeM.area - offM.area) <= 0.05,
        `partChoice=${!!partChoice}, partWarn="${partWarn}", partArea=${partM.area}, timeChoice=${!!timeChoice}, timeWarn="${timeWarn}", timeArea=${timeM.area}, offArea=${offM.area}`
      );

      // Switch blank back to None and verify exact restoration across all outputs
      const reverted = await selectBlank(p, h, '');
      const revM = await readPeakMetrics(p, h);
      const svgRev = await h.exportSvg();
      const bxRev = await h.svgBoxes(svgRev);
      await h.step('figure');
      const sumRev = await h.sumTable();
      await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b && !b.open) b.querySelector('summary').click(); });
      await h.wait(200);
      const methRev = normWs(await h.methods());
      const okRevert = !!chosen && !!reverted && revM.area === offM.area && revM.poolArea === offM.poolArea &&
        !revM.footer.includes('Blank run subtracted') &&
        !bxRev.texts.some(t => /Blank subtracted/i.test(normWs(t.t))) &&
        JSON.stringify(sumRev) === JSON.stringify(sumOff) &&
        methRev === methOff;
      T.check(
        'blank_run/removing_blank_restores_exact_numbers',
        okRevert,
        `chosen=${!!chosen}, revArea=${revM.area} vs offArea=${offM.area}, revPool=${revM.poolArea} vs offPool=${offM.poolArea}, sumEq=${JSON.stringify(sumRev) === JSON.stringify(sumOff)}, methEq=${methRev === methOff}`
      );
    } finally {
      T.check('blank_run/no_page_errors', !errs.length, errs.join(' | '));
      await close();
    }
  });

  T.done();
})();
