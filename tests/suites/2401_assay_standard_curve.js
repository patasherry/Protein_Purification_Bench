// quick: ^(activity assays|figure: shared bits)
// 2401 standard-curve calibration mode: Bradford/BCA/endpoint product standard curves, auto-detection from 96-well plate grids
// and tabular imports, linear/quadratic regression, dilution-adjusted sample interpolation, out-of-range warnings, SVG plotting,
// and applying interpolated mg/mL to linked purification steps (#2401). Synthetic data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('2401_assay_standard_curve');

  const makeBradfordGrid = () => {
    // True calibration line: A595 = 0.050 + 0.600 * C (mg/mL)
    // Blanks A1-A3: 0.049, 0.050, 0.051 (mean = 0.050, SD = 0.001)
    // Standards A4..A9: 0.125, 0.25, 0.5, 0.75, 1.0, 1.5 mg/mL
    // Samples:
    //   B1-B3 = Clarified lysate (true conc = 0.80 mg/mL -> A595 ~ 0.530)
    //   B4-B6 = High sample (above 1.5 mg/mL standard -> A595 ~ 1.150, out of range)
    const vals = {
      A1: '0.049', A2: '0.050', A3: '0.051',
      A4: '0.125', A5: '0.200', A6: '0.350', A7: '0.500', A8: '0.650', A9: '0.950',
      B1: '0.526', B2: '0.530', B3: '0.534',
      B4: '1.145', B5: '1.150', B6: '1.155'
    };
    const hdr = [''].concat(Array.from({length: 12}, (_, i) => String(i + 1))).join('\t');
    const rows = Array.from({length: 8}, (_, r) => {
      const ch = String.fromCharCode(65 + r);
      return [ch].concat(Array.from({length: 12}, (_, c) => vals[ch + (c + 1)] || '')).join('\t');
    });
    return [
      'Blanks: A1-A3',
      'Standards: A4=0.125 mg/mL, A5=0.25 mg/mL, A6=0.5 mg/mL, A7=0.75 mg/mL, A8=1.0 mg/mL, A9=1.5 mg/mL',
      'Samples: B1-B3=Clarified lysate, B4-B6=High sample',
      hdr,
      ...rows
    ].join('\n');
  };

  await T.t('bradford-96well-linear-and-apply', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await h.newProject('Bradford 2401');
      await h.addRun(src('his'));
      await h.step('final');
      await p.click('#finAssayBtn'); await h.wait(250);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', makeBradfordGrid());
      await p.click('#assayPasteGo'); await h.wait(500);

      const card = p.locator('#assayPanel .assay-card').first();
      const mode = await card.getAttribute('data-assay-mode');
      const modeSelText = await card.locator('select[data-ak="mode"]').evaluate(el => el.options[el.selectedIndex]?.textContent?.trim() || '');
      T.check('bradford.mode-standard', mode === 'standard' && /Standard curve/i.test(modeSelText), JSON.stringify({mode, modeSelText}));

      const fitTxt = (await card.locator('.assay-fit').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
      const r2Match = fitTxt.match(/R²\s*([0-9.]+)/);
      T.check('bradford.fit-r2', !!r2Match && +r2Match[1] > 0.999, fitTxt);

      // Standards table vs Samples table: BSA standards are NOT purification steps
      const stdRows = await card.locator('tr[data-entry-role="standard"]').count();
      const sampleRows = await card.locator('tr[data-entry-role="sample"]').evaluateAll(rs => rs.map(r => ({
        name: (r.querySelector('[data-ek="name"]') || {}).value || '',
        conc: (r.querySelector('.as-conc') || {}).textContent?.trim() || '',
        sd: (r.querySelector('.as-conc-sd') || {}).textContent?.trim() || '',
        status: (r.querySelector('.as-status') || {}).textContent?.trim() || '',
        warn: r.classList.contains('warnc')
      })));
      const lys = sampleRows.find(r => /Clarified lysate/i.test(r.name));
      const lysVal = lys ? parseFloat(lys.conc) : NaN;
      const hi = sampleRows.find(r => /High sample/i.test(r.name));
      T.check('bradford.standards-separated', stdRows === 6 && sampleRows.length === 2, JSON.stringify({stdRows, sampleRows}));
      T.check('bradford.lysate-interpolated-within-2pct', Number.isFinite(lysVal) && Math.abs(lysVal - 0.80) / 0.80 <= 0.02, JSON.stringify(lys));
      T.check('bradford.lysate-has-sd', !!lys && /[0-9]/.test(lys.sd), JSON.stringify(lys));
      T.check('bradford.out-of-range-warn', !!hi && hi.warn && /above|range|out/i.test(hi.status), JSON.stringify(hi));

      // Dilution factor adjustment: set DF = 5 on Clarified lysate -> 4.00 mg/mL
      const dilInput = card.locator('tr[data-entry-role="sample"]').first().locator('[data-ek="dil"]');
      let lysConcDf5 = NaN;
      if (await dilInput.count()) {
        await dilInput.fill('5'); await dilInput.dispatchEvent('input'); await h.wait(300);
        lysConcDf5 = parseFloat((await card.locator('tr[data-entry-role="sample"]').first().locator('.as-conc').textContent().catch(() => '')).trim());
      }
      T.check('bradford.dilution-adjusted', Number.isFinite(lysConcDf5) && Math.abs(lysConcDf5 - 4.0) / 4.0 <= 0.02, `got ${lysConcDf5}`);

      // Verify SVG standard-curve plot is rendered with calibration curve and points
      await card.locator('[data-assay-act="view"]').click(); await h.wait(350);
      const svg = await h.exportSvg();
      const boxInfo = await h.svgBoxes(svg);
      const hasFitCurve = /class="assay-fit-curve"/.test(svg);
      const hasSamplePts = /class="[^"]*assay-sample-pt/.test(svg);
      T.check('bradford.svg-plotted', hasFitCurve && hasSamplePts && boxInfo.clipped.length === 0, JSON.stringify({hasFitCurve, hasSamplePts, clipped: boxInfo.clipped}));

      // Verify BSA standards are NOT treated as purification steps in summary table or methods text
      await h.step('figure'); await h.wait(400);
      const sumTxt = (await p.locator('#sumTable').textContent().catch(() => '')) || '';
      await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(250);
      const methTxt = await h.methods().catch(() => '');
      T.check('bradford.no-standards-as-steps', !/0\.125\s*mg\/mL/.test(sumTxt) && !/Specific activity.*0\.125/.test(methTxt), JSON.stringify({sumHas: /0\.125/.test(sumTxt), methSnippet: methTxt.slice(-260)}));

      // Apply interpolated mg/mL to Final sample step and verify prep.finConc updates
      const assayStepBtn = p.locator('#tl button[data-step^="assay:"]').first();
      await assayStepBtn.click(); await h.wait(300);
      const card2 = p.locator('#assayPanel .assay-card').first();
      const stepSel = card2.locator('tr[data-entry-role="sample"]').first().locator('select[data-ek="stepRef"]');
      const applyBtn = card2.locator('[data-assay-act="apply-conc"]');
      let finConcVal = NaN;
      if ((await stepSel.count()) && (await applyBtn.count())) {
        await stepSel.selectOption('final'); await h.wait(200);
        await applyBtn.click(); await h.wait(300);
        await h.step('final'); await h.wait(300);
        finConcVal = parseFloat(await p.locator('#pr-finConc').inputValue());
      }
      T.check('bradford.apply-conc-to-step', Number.isFinite(finConcVal) && Math.abs(finConcVal - 4.0) / 4.0 <= 0.02, `finConc=${finConcVal}`);

      T.check('bradford.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('quadratic-bca-tabular-import', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      // Synthetic curved BCA standard curve: A562 = 0.04 + 0.0012*C - 1.5e-7*C^2 (C in ug/mL, blank = 0.04)
      // At C = 600 ug/mL -> net A = 0.72 - 0.054 = 0.666 -> raw A = 0.706
      const csv = [
        'Role,Sample,Conc (ug/mL),Dilution,Rep1,Rep2',
        'Blank,Buffer,,,0.040,0.040',
        'Standard,BSA 125,125,1,0.1877,0.1877',
        'Standard,BSA 250,250,1,0.3306,0.3306',
        'Standard,BSA 500,500,1,0.6025,0.6025',
        'Standard,BSA 1000,1000,1,1.0900,1.0900',
        'Standard,BSA 1500,1500,1,1.5025,1.5025',
        'Standard,BSA 2000,2000,1,1.8400,1.8400',
        'Sample,Eluate,,2,0.7060,0.7060'
      ].join('\n');
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', csv);
      await p.click('#assayPasteGo'); await h.wait(450);

      const card = p.locator('#assayPanel .assay-card').first();
      const mode = await card.getAttribute('data-assay-mode');
      T.check('bca.tabular-auto-standard', mode === 'standard', `mode=${mode}`);

      // Switch to Quadratic fit
      const modSel = card.locator('select[data-as="model"]');
      let fitTxt = '', eluateConc = NaN;
      if (await modSel.count()) {
        await modSel.selectOption('quadratic'); await h.wait(300);
        fitTxt = (await card.locator('.assay-fit').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
        eluateConc = parseFloat((await card.locator('tr[data-entry-role="sample"]').first().locator('.as-conc').textContent().catch(() => '')).trim());
      }
      // True conc = 600 ug/mL * DF 2 = 1200 ug/mL
      T.check('bca.quadratic-fit-and-interp', /x²/.test(fitTxt) && Number.isFinite(eluateConc) && Math.abs(eluateConc - 1200) / 1200 <= 0.01, JSON.stringify({fitTxt, eluateConc}));

      // Importing a headed steps table onto a populated standard card splits onto a new steps card, and vice versa
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', ['Step,Rep1,Rep2', 'Lysate,0.12,0.14', 'IMAC,0.45,0.47'].join('\n'));
      await p.click('#assayPasteGo'); await h.wait(350);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', csv);
      await p.click('#assayPasteGo'); await h.wait(350);
      const cardModes = await p.locator('#assayPanel .assay-card').evaluateAll(cs => cs.map(c => c.getAttribute('data-assay-mode')));
      T.check('bca.split-standard-and-steps-cards', cardModes.join(',') === 'standard,steps,standard', cardModes.join(','));

      T.check('bca.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
