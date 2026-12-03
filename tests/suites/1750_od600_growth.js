// Issue #1750: OD600 Growth Monitoring section in the expression workflow.
// Verifies manual entry, raw * dilution calculation, preservation of raw/corrected/blank/metadata,
// multi-culture CSV import, NanoDrop full-spectrum attachment with 600 nm mark, no fabricated spectra,
// no smoothing/extrapolation/error-bars/phase-inference, culture & harvest linking, 390px no-hscroll,
// standalone SVG export geometry (svgBoxes), CSV export, and project round-trip persistence.
const {open, H, suite, fs} = require('../lib/harness');
const T = suite('1750_od600_growth');

(async () => {
  await T.t('manual_entry_calculation_linking_and_strict_plotting', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      await h.newProject('OD600 Manual & Linking');
      await h.step('expr');
      await h.wait(250);

      const secVis = await p.locator('#odGrowthSec').isVisible();
      T.check('od600/section-visible', secVis, 'OD600 growth monitoring section visible on Expression step');
      if (!secVis) return;

      await p.fill('#pr-strain', 'BL21(DE3)');
      await p.dispatchEvent('#pr-strain', 'change');
      await p.fill('#pr-medium', 'TB');
      await p.dispatchEvent('#pr-medium', 'change');
      await p.fill('#pr-cultureL', '2');
      await p.dispatchEvent('#pr-cultureL', 'change');
      await p.fill('#pr-pellet', '8.4');
      await p.dispatchEvent('#pr-pellet', 'change');
      const expMore = p.locator('#expMore');
      if (!(await expMore.evaluate(e => e.open))) await expMore.locator('summary').click();
      await p.fill('#pr-exHarvest', '4,000 × g, 20 min, 4 °C');
      await p.dispatchEvent('#pr-exHarvest', 'change');
      await h.wait(200);

      // Reading 1: inoculation at t=0
      await p.click('#odAddBtn');
      let rows = p.locator('#odTableBody tr');
      await rows.nth(0).locator('[data-od="timestamp"]').fill('2026-11-24 08:00');
      await rows.nth(0).locator('[data-od="elapsed"]').fill('0');
      await rows.nth(0).locator('[data-od="cultureId"]').fill('TB Flask 1');
      await rows.nth(0).locator('[data-od="rawOd"]').fill('0.08');
      await rows.nth(0).locator('[data-od="dilution"]').fill('1');
      await rows.nth(0).locator('[data-od="blank"]').fill('0.03');
      await rows.nth(0).locator('[data-od="instrument"]').fill('Cuvette spec');
      await rows.nth(0).locator('[data-od="operator"]').fill('PS');
      await rows.nth(0).locator('[data-od="marker"]').selectOption('inoculation');
      await rows.nth(0).locator('[data-od="notes"]').fill('1:100 starter');

      // Reading 2: induction at t=2.5, raw=0.42, dil=2 -> corrected=0.84 (blank recorded without subtracting)
      await p.click('#odAddBtn');
      await rows.nth(1).locator('[data-od="timestamp"]').fill('2026-11-24 10:30');
      await rows.nth(1).locator('[data-od="elapsed"]').fill('2.5');
      await rows.nth(1).locator('[data-od="cultureId"]').fill('TB Flask 1');
      await rows.nth(1).locator('[data-od="rawOd"]').fill('0.42');
      await rows.nth(1).locator('[data-od="dilution"]').fill('2');
      await rows.nth(1).locator('[data-od="blank"]').fill('0.03');
      await rows.nth(1).locator('[data-od="instrument"]').fill('Cuvette spec');
      await rows.nth(1).locator('[data-od="operator"]').fill('PS');
      await rows.nth(1).locator('[data-od="marker"]').selectOption('induction');
      await rows.nth(1).locator('[data-od="notes"]').fill('0.5 mM IPTG');

      // Reading 3: harvest at t=18, raw=0.68, dil=10 -> corrected=6.80
      await p.click('#odAddBtn');
      await rows.nth(2).locator('[data-od="timestamp"]').fill('2026-11-25 02:00');
      await rows.nth(2).locator('[data-od="elapsed"]').fill('18');
      await rows.nth(2).locator('[data-od="cultureId"]').fill('TB Flask 1');
      await rows.nth(2).locator('[data-od="rawOd"]').fill('0.68');
      await rows.nth(2).locator('[data-od="dilution"]').fill('10');
      await rows.nth(2).locator('[data-od="marker"]').selectOption('harvest');
      await rows.nth(2).locator('[data-od="notes"]').fill('8.4 g pellet');
      await h.wait(300);

      const st = await p.evaluate(() => {
        const trs = [...document.querySelectorAll('#odTableBody tr')];
        const vals = trs.map(tr => ({
          ts: tr.querySelector('[data-od="timestamp"]').value,
          el: tr.querySelector('[data-od="elapsed"]').value,
          cult: tr.querySelector('[data-od="cultureId"]').value,
          raw: tr.querySelector('[data-od="rawOd"]').value,
          dil: tr.querySelector('[data-od="dilution"]').value,
          corr: tr.querySelector('.od-corr').textContent.trim(),
          blank: tr.querySelector('[data-od="blank"]').value,
          inst: tr.querySelector('[data-od="instrument"]').value,
          op: tr.querySelector('[data-od="operator"]').value,
          marker: tr.querySelector('[data-od="marker"]').value,
          notes: tr.querySelector('[data-od="notes"]').value
        }));
        const svg = document.querySelector('#odGrowthPlot svg[data-chart="od-growth"]');
        const pathD = svg ? (svg.querySelector('path[data-culture]')?.getAttribute('d') || '') : '';
        const pts = svg ? [...svg.querySelectorAll('circle[data-pt-od]')].map(c => ({t: +c.dataset.ptT, od: +c.dataset.ptOd, cx: +c.getAttribute('cx')})) : [];
        const markers = svg ? [...svg.querySelectorAll('.od-marker')].map(m => m.dataset.marker) : [];
        const svgText = svg ? svg.textContent : '';
        return {
          vals,
          prepOd: document.querySelector('#pr-od')?.value || '',
          summary: document.querySelector('#odLinkSummary')?.textContent || '',
          specHidden: !!document.querySelector('#odSpecPlot')?.hidden,
          pathD,
          pts,
          markers,
          hasBezier: /[CQST]/i.test(pathD),
          hasErrBars: !!(svg && svg.querySelector('.error-bar, [data-err]')),
          hasPhaseText: /\b(lag phase|exponential phase|log phase|stationary phase|death phase)\b/i.test(svgText)
        };
      });

      T.check('od600/raw-times-dilution-and-metadata',
        st.vals.length === 3 &&
        st.vals[1].raw === '0.42' && st.vals[1].dil === '2' && st.vals[1].corr === '0.840' &&
        st.vals[1].blank === '0.03' && st.vals[1].inst === 'Cuvette spec' && st.vals[1].op === 'PS' &&
        st.vals[2].raw === '0.68' && st.vals[2].dil === '10' && st.vals[2].corr === '6.800',
        JSON.stringify(st.vals));

      T.check('od600/linked-to-culture-induction-and-harvest',
        (st.prepOd === '0.84' || st.prepOd === '0.840') &&
        /BL21\(DE3\)/.test(st.summary) && /2(?:\.0)?\s*L/.test(st.summary) && /8\.4\s*g/.test(st.summary) &&
        /0\.84/.test(st.summary) && /6\.80/.test(st.summary),
        `prepOd=${st.prepOd} | summary=${st.summary}`);

      // Verify path starts cleanly at first point and ends at last point (no smoothing, no extrapolation, no error bars, no phases)
      const pathCoords = [...st.pathD.matchAll(/[ML]\s*([\d.]+)\s+([\d.]+)/g)].map(m => +m[1]);
      T.check('od600/strict-linear-segments-no-extrapolation',
        st.pts.length === 3 && pathCoords.length === 3 &&
        Math.abs(pathCoords[0] - st.pts[0].cx) < 0.2 && Math.abs(pathCoords[2] - st.pts[2].cx) < 0.2 &&
        !st.hasBezier && !st.hasErrBars && !st.hasPhaseText,
        JSON.stringify({pathD: st.pathD, pts: st.pts, hasBezier: st.hasBezier}));

      T.check('od600/markers-and-no-fabricated-spectrum',
        st.markers.includes('inoculation') && st.markers.includes('induction') && st.markers.includes('harvest') && st.specHidden,
        JSON.stringify({markers: st.markers, specHidden: st.specHidden}));
    } finally {
      T.check('od600/manual-no-errors', !errs.length, errs.join(' | '));
      await close();
    }
  });

  await T.t('csv_multiculture_and_390px_mobile_layout', async () => {
    const {p, errs, close} = await open({width: 390, height: 860}), h = H(p);
    try {
      await h.newProject('OD600 Mobile & CSV');
      await h.step('expr');
      await h.wait(250);

      const secVis = await p.locator('#odGrowthSec').isVisible();
      T.check('od600/mobile-section', secVis, 'OD600 section visible at 390px');
      if (!secVis) return;

      const csv = [
        'Timestamp,Elapsed (h),Culture ID,Raw OD600,Dilution factor,Blank,Instrument,Operator,Marker,Notes',
        '2026-11-24 09:00,0,37C Control,0.06,1,0.02,Genesys 10S,PS,inoculation,start',
        '2026-11-24 11:00,2,37C Control,0.38,2,0.02,Genesys 10S,PS,sampling,mid',
        '2026-11-24 15:00,6,37C Control,0.52,5,0.02,Genesys 10S,PS,harvest,done',
        '2026-11-24 09:00,0,18C Shift,0.06,1,0.02,Genesys 10S,PS,inoculation,start',
        '2026-11-24 11:30,2.5,18C Shift,0.41,2,0.02,Genesys 10S,PS,temp_shift,shifted to 18C',
        '2026-11-25 01:00,16,18C Shift,0.64,8,0.02,Genesys 10S,PS,harvest,overnight harvest'
      ].join('\n');

      await p.setInputFiles('#odCsvFile', {name: 'synth_growth.csv', mimeType: 'text/csv', buffer: Buffer.from(csv)});
      await h.wait(350);

      const info = await p.evaluate(() => {
        const svg = document.querySelector('#odGrowthPlot svg[data-chart="od-growth"]');
        const paths = svg ? [...svg.querySelectorAll('path[data-culture]')].map(e => ({c: e.dataset.culture, stroke: e.getAttribute('stroke')})) : [];
        const markers = svg ? [...svg.querySelectorAll('.od-marker')].map(e => e.dataset.marker) : [];
        return {
          rows: document.querySelectorAll('#odTableBody tr').length,
          paths,
          markers,
          specHidden: !!document.querySelector('#odSpecPlot')?.hidden
        };
      });

      T.check('od600/csv-separate-culture-lines',
        info.rows === 6 && info.paths.length === 2 &&
        info.paths.some(x => x.c === '37C Control') && info.paths.some(x => x.c === '18C Shift') &&
        info.paths[0].stroke !== info.paths[1].stroke &&
        info.markers.includes('sampling') && info.markers.includes('temp_shift') && info.specHidden,
        JSON.stringify(info));

      const hLight = await h.hScroll();
      await p.emulateMedia({colorScheme: 'dark'});
      await h.wait(150);
      const hDark = await h.hScroll();
      T.check('od600/390px-no-hscroll', !hLight && !hDark, `light=${hLight}, dark=${hDark}`);
    } finally {
      T.check('od600/csv-no-errors', !errs.length, errs.join(' | '));
      await close();
    }
  });

  await T.t('nanodrop_spectrum_exports_and_project_persistence', async () => {
    const {p, errs, close} = await open({width: 1280, height: 900}), h = H(p);
    try {
      await h.newProject('OD600 Spectrum & Persistence');
      await h.step('expr');
      await h.wait(250);

      const secVis = await p.locator('#odGrowthSec').isVisible();
      T.check('od600/spec-section', secVis, 'OD600 section visible');
      if (!secVis) return;

      const specLines = ['Harvest Culture Sample', '2026-11-24 18:00', 'Wavelength (nm)\t10mm Absorbance'];
      for (let w = 400; w <= 750; w += 10) {
        const ab = +(0.12 + 0.52 * Math.exp(-Math.pow((w - 600) / 55, 2))).toFixed(4);
        specLines.push(`${w}\t${ab}`);
      }
      await p.setInputFiles('#odNdFile', {
        name: 'synth_nanodrop_od600.tsv',
        mimeType: 'text/tab-separated-values',
        buffer: Buffer.from(specLines.join('\n'))
      });
      await h.wait(350);

      // Update dilution to 5 -> 0.64 * 5 = 3.200
      const row0 = p.locator('#odTableBody tr').first();
      await row0.locator('[data-od="dilution"]').fill('5');
      await row0.locator('[data-od="dilution"]').dispatchEvent('change');
      await h.wait(250);

      const nd = await p.evaluate(() => {
        const r = document.querySelector('#odTableBody tr');
        const sp = document.querySelector('#odSpecPlot');
        const svg = sp && sp.querySelector('svg[data-chart="od-spectrum"]');
        return {
          raw: r?.querySelector('[data-od="rawOd"]')?.value || '',
          corr: r?.querySelector('.od-corr')?.textContent.trim() || '',
          inst: r?.querySelector('[data-od="instrument"]')?.value || '',
          specVisible: !!(sp && !sp.hidden && svg),
          mark600: !!(svg && svg.querySelector('[data-mark-600="1"]'))
        };
      });

      T.check('od600/nanodrop-600nm-and-spectrum-plot',
        nd.inst === 'NanoDrop' && Math.abs(+nd.raw - 0.64) < 0.005 && nd.corr === '3.200' && nd.specVisible && nd.mark600,
        JSON.stringify(nd));

      // Show standalone figure and check exported SVG geometry with harness svgBoxes
      await p.click('#odFigBtn');
      await h.wait(250);
      const svgText = await h.exportSvg();
      const boxes = await h.svgBoxes(svgText);
      const txtAll = boxes.texts.map(x => x.t).join(' | ');
      T.check('od600/exported-svg-geometry-unclipped',
        boxes.clipped.length === 0 && /Elapsed time/i.test(txtAll) && /Wavelength/i.test(txtAll) && /600 nm/.test(txtAll),
        `clipped=${JSON.stringify(boxes.clipped)} | texts=${txtAll.slice(0, 200)}`);

      // Export CSV
      const [csvDl] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('#odExportCsvBtn')]);
      const csvOut = fs.readFileSync(await csvDl.path(), 'utf8');
      T.check('od600/csv-export-preserves-raw-and-corrected',
        /Timestamp.*Elapsed time \(h\).*Culture ID.*Raw OD600.*Dilution factor.*Corrected OD600.*Blank.*Instrument.*Operator.*Marker.*Notes/.test(csvOut) &&
        csvOut.includes('0.64') && csvOut.includes('3.2') && csvOut.includes('NanoDrop'),
        csvOut.slice(0, 260));

      // Export & re-import project JSON
      const [projDl] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('#projSave')]);
      const projJson = JSON.parse(fs.readFileSync(await projDl.path(), 'utf8'));
      T.check('od600/project-json-persists-growth-and-spectrum',
        Array.isArray(projJson.prep?.growth) && projJson.prep.growth.length === 1 &&
        Math.abs(+projJson.prep.growth[0].rawOd - 0.64) < 0.005 &&
        Math.abs(+projJson.prep.growth[0].correctedOd - 3.2) < 0.005 &&
        Array.isArray(projJson.prep.growth[0].spec?.wl) && projJson.prep.growth[0].spec.wl.length === 36,
        JSON.stringify(projJson.prep?.growth?.[0]?.id));

      await p.click('#homeBtn');
      await h.wait(400);
      await p.setInputFiles('#projFile', {
        name: 'OD600_Restored_project.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(projJson))
      });
      await h.wait(1200);
      await h.step('expr');
      await h.wait(300);

      const restored = await p.evaluate(() => {
        const r = document.querySelector('#odTableBody tr');
        const sp = document.querySelector('#odSpecPlot');
        return {
          raw: r?.querySelector('[data-od="rawOd"]')?.value || '',
          corr: r?.querySelector('.od-corr')?.textContent.trim() || '',
          specVisible: !!(sp && !sp.hidden && sp.querySelector('svg[data-chart="od-spectrum"] [data-mark-600="1"]'))
        };
      });
      T.check('od600/project-reload-restores-ui-and-spectrum',
        Math.abs(+restored.raw - 0.64) < 0.005 && restored.corr === '3.200' && restored.specVisible,
        JSON.stringify(restored));
    } finally {
      T.check('od600/spec-no-errors', !errs.length, errs.join(' | '));
      await close();
    }
  });

  await T.t('blank_subtraction_preserved_corrected_and_warnings', async () => {
    const {p, errs, close} = await open({width: 1280, height: 900}), h = H(p);
    try {
      await h.newProject('OD600 Blank & Warnings');
      await h.step('expr');
      await h.wait(250);

      await p.fill('#pr-strain', 'BL21(DE3)');
      await p.dispatchEvent('#pr-strain', 'change');
      await p.fill('#pr-inducer', '0.5');
      await p.dispatchEvent('#pr-inducer', 'change');
      await h.wait(150);

      const subBlankLbl = p.locator('#odGrowthSec label', {hasText: 'Raw readings include the blank (plate reader)'});
      const subBlankCb = subBlankLbl.locator('input[type="checkbox"]');
      const hasCb = (await subBlankCb.count()) === 1;
      const cbDefaultOff = hasCb && (await subBlankLbl.isVisible()) && !(await subBlankCb.isChecked());
      T.check('od600/sub-blank-checkbox-default-off', cbDefaultOff, `hasCb=${hasCb}`);

      // Import CSV with explicit Corrected OD600 column:
      // Row 0: rawOd=1.00 (exact 1.00 boundary -> no >1.0 warning), dil=1, Corrected=0.96 (4.0% <= 5% diff -> no >5% warning), Blank="0,05"
      // Row 1: rawOd=0.55, dil=10, Corrected=5.00 vs 0.55*10=5.50 (9.1% > 5% diff -> preserved 5.000 + discrepancy warning), Blank="0,05"
      const csv = [
        'Timestamp,Elapsed (h),Culture ID,Raw OD600,Dilution factor,Corrected OD600,Blank,Instrument,Operator,Marker,Notes',
        '2026-12-01 09:00,0,Plate Culture,1.00,1,0.96,"0,05",Spark 10M,PS,inoculation,exact 1.0 boundary and 4% diff',
        '2026-12-01 11:30,2.5,Plate Culture,0.55,10,5.00,"0,05",Spark 10M,PS,induction,file blank-subtracted'
      ].join('\n');
      await p.setInputFiles('#odCsvFile', {name: 'synth_plate_corrected.csv', mimeType: 'text/csv', buffer: Buffer.from(csv)});
      await h.wait(350);

      const readState = () => p.evaluate(() => {
        const raws = [...document.querySelectorAll('#odTableBody tr [data-od="rawOd"]')].map(e => e.value);
        const corrs = [...document.querySelectorAll('#odTableBody tr .od-corr')].map(e => e.textContent.trim());
        const pts = [...document.querySelectorAll('#odGrowthPlot svg[data-chart="od-growth"] circle[data-pt-od]')].map(c => +c.dataset.ptOd);
        const warnEl = document.querySelector('#odWarn, #odGrowthWarn, [data-od-warn]');
        const warnText = warnEl && !warnEl.hidden && !!(warnEl.offsetWidth || warnEl.offsetHeight) ? warnEl.textContent.trim() : '';
        return {
          raws,
          corrs,
          pts,
          prepOd: document.querySelector('#pr-od')?.value || '',
          summary: document.querySelector('#odLinkSummary')?.textContent || '',
          paperText: document.querySelector('#paper svg')?.textContent || '',
          methods: document.querySelector('#methodsText')?.value || '',
          warnText
        };
      });

      const s1 = await readState();
      T.check('od600/csv-preserves-file-corrected-and-warns',
        s1.corrs.length === 2 &&
        s1.corrs[0] === '0.960' && s1.corrs[1] === '5.000' &&
        Math.abs(+s1.prepOd - 5) < 0.001 && /Induction OD600 5\.00/.test(s1.summary) &&
        s1.pts.length === 2 && Math.abs(s1.pts[1] - 5) < 0.001 &&
        /corrected/i.test(s1.warnText) && /more than 5%/i.test(s1.warnText) && /9\.1%/.test(s1.warnText) && /5\.000/.test(s1.warnText) &&
        !/0\.960/.test(s1.warnText) && !/above 1\.0/i.test(s1.warnText),
        JSON.stringify(s1));

      // Add Row 2 with rawOd = 1.25 (> 1.0) and non-numeric blank 'LB', check 1.001 boundary formatting,
      // then edit rawOd down to 0.80 (<= 1.0, while Row 0 stays at exact 1.00) to clear the > 1.0 warning.
      await p.click('#odAddBtn');
      const rows = p.locator('#odTableBody tr');
      await rows.nth(2).locator('[data-od="elapsed"]').fill('5');
      await rows.nth(2).locator('[data-od="rawOd"]').fill('1.25');
      await rows.nth(2).locator('[data-od="dilution"]').fill('4');
      await rows.nth(2).locator('[data-od="blank"]').fill('LB');
      await rows.nth(2).locator('[data-od="marker"]').selectOption('harvest');
      await rows.nth(2).locator('[data-od="marker"]').dispatchEvent('change');
      await h.wait(250);

      const sHigh = await readState();
      await p.setViewportSize({width: 390, height: 860});
      await h.wait(150);
      const hMobWarn = await h.hScroll();
      await p.setViewportSize({width: 1280, height: 900});
      await h.wait(150);

      await rows.nth(2).locator('[data-od="rawOd"]').fill('1.001');
      await rows.nth(2).locator('[data-od="rawOd"]').dispatchEvent('change');
      await h.wait(200);
      const sNearOne = await readState();

      await rows.nth(2).locator('[data-od="rawOd"]').fill('0.80');
      await rows.nth(2).locator('[data-od="rawOd"]').dispatchEvent('change');
      await h.wait(250);
      const sCleared = await readState();

      T.check('od600/raw-above-1-warning-and-boundary',
        sHigh.corrs[2] === '5.000' && sHigh.pts.length === 3 &&
        /above 1\.0 \(1\.25\)/i.test(sHigh.warnText) && /linear range/i.test(sHigh.warnText) &&
        /above 1\.0 \(1\.001\)/i.test(sNearOne.warnText) &&
        !hMobWarn &&
        sCleared.corrs[2] === '3.200' &&
        !/above 1\.0/i.test(sCleared.warnText),
        JSON.stringify({sHigh, sNearOne, hMobWarn, sCleared}));

      // Ticking checkbox computes (raw - blank) * dilution (comma '0,05' -> 0.05; 'LB' -> non-numeric),
      // unticking before manual edits restores fileCorrectedOd, and manual edits clear fileCorrectedOd
      // while keeping #paper SVG and #methodsText synchronized past the 80ms debounce.
      let sTicked = null, sUntickedRestore = null, sEditedTicked = null, sUntickedAfterEdit = null;
      if (hasCb) {
        await subBlankCb.click();
        await h.wait(250);
        sTicked = await readState();

        await subBlankCb.click();
        await h.wait(250);
        sUntickedRestore = await readState();

        await subBlankCb.click();
        await h.wait(250);

        // Manually edit dilution on imported Row 1 (10 -> 8, changing induction OD 5 -> 4) and rawOd on Row 0 (1.00 -> 0.65)
        await rows.nth(1).locator('[data-od="dilution"]').fill('8');
        await rows.nth(1).locator('[data-od="dilution"]').dispatchEvent('change');
        await rows.nth(0).locator('[data-od="rawOd"]').fill('0.65');
        await rows.nth(0).locator('[data-od="rawOd"]').dispatchEvent('change');
        await h.wait(250);
        sEditedTicked = await readState();

        // Untick to confirm manually edited rows now compute raw * dilution (0.65 * 1 = 0.650, 0.55 * 8 = 4.400), then re-tick
        await subBlankCb.click();
        await h.wait(250);
        sUntickedAfterEdit = await readState();
        await subBlankCb.click();
        await h.wait(250);
      }

      T.check('od600/sub-blank-comma-text-and-dynamic-edit',
        !!sTicked &&
        sTicked.corrs[0] === '0.950' && sTicked.corrs[1] === '5.000' && sTicked.corrs[2] === '3.200' &&
        sTicked.warnText === '' &&
        sUntickedRestore.corrs[0] === '0.960' && sUntickedRestore.corrs[1] === '5.000' &&
        /more than 5%/i.test(sUntickedRestore.warnText) &&
        sEditedTicked.corrs[0] === '0.600' && sEditedTicked.corrs[1] === '4.000' && sEditedTicked.corrs[2] === '3.200' &&
        Math.abs(+sEditedTicked.prepOd - 4) < 0.001 && /Induction OD600 4\.00/.test(sEditedTicked.summary) &&
        /OD(?:600)?\s*4(?:\.0+)?\b/.test(sEditedTicked.paperText) && !/OD(?:600)?\s*5\b/.test(sEditedTicked.paperText) &&
        /OD600 of 4(?:\.0+)?\b/.test(sEditedTicked.methods) && !/OD600 of 5\b/.test(sEditedTicked.methods) &&
        Math.abs(sEditedTicked.pts[1] - 4) < 0.001 &&
        sUntickedAfterEdit.corrs[0] === '0.650' && sUntickedAfterEdit.corrs[1] === '4.400' &&
        sUntickedAfterEdit.warnText === '',
        JSON.stringify({sTicked, sUntickedRestore, sEditedTicked, sUntickedAfterEdit}));

      // Export & re-import project JSON: checkbox state and blank-subtracted values persist
      let persistedOk = false, persistDetail = 'no-checkbox';
      if (hasCb) {
        const [projDl] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('#projSave')]);
        const projJson = JSON.parse(fs.readFileSync(await projDl.path(), 'utf8'));
        await p.click('#homeBtn');
        await h.wait(400);
        await p.setInputFiles('#projFile', {
          name: 'OD600_SubBlank_Restored.json',
          mimeType: 'application/json',
          buffer: Buffer.from(JSON.stringify(projJson))
        });
        await h.wait(1200);
        await h.step('expr');
        await h.wait(300);
        const cbAfter = await subBlankCb.isChecked();
        const sRestored = await readState();
        persistedOk = !!projJson.prep?.growthSubBlank && cbAfter &&
          sRestored.corrs[0] === '0.600' && sRestored.corrs[1] === '4.000' && sRestored.corrs[2] === '3.200' &&
          Math.abs(+sRestored.prepOd - 4) < 0.001;
        persistDetail = JSON.stringify({jsonFlag: projJson.prep?.growthSubBlank, cbAfter, sRestored});
      }
      T.check('od600/sub-blank-persists-project-roundtrip', persistedOk, persistDetail);

      // Verify 5.1% discrepancy boundary formatting (not "5%") and Corrected-only CSV preservation (rawOd stays empty, no false >1.0 warning, no double blank subtraction)
      await p.click('#homeBtn');
      await h.wait(400);
      await h.newProject('OD600 CorrOnly & 5.1% Boundary');
      await h.step('expr');
      await h.wait(250);

      const csv51 = 'Elapsed (h),Culture ID,Raw OD600,Dilution factor,Corrected OD600\n1,BoundaryCult,1.00,1,0.949';
      await p.setInputFiles('#odCsvFile', {name: 'synth_boundary_51.csv', mimeType: 'text/csv', buffer: Buffer.from(csv51)});
      await h.wait(300);
      const s51 = await readState();

      await p.click('#odTableBody tr [data-od-del]');
      await h.wait(150);

      const csvCorrOnly = 'Elapsed (h),Culture ID,Corrected OD600,Blank\n1,CorrOnly,4.20,0.05';
      await p.setInputFiles('#odCsvFile', {name: 'synth_corr_only.csv', mimeType: 'text/csv', buffer: Buffer.from(csvCorrOnly)});
      await h.wait(300);
      const sCorrUnticked = await readState();
      let sCorrTicked = null;
      const cb2 = p.locator('#odSubBlank');
      if ((await cb2.count()) === 1) {
        await cb2.click();
        await h.wait(250);
        sCorrTicked = await readState();
      }
      T.check('od600/corrected-only-csv-and-5pct-boundary',
        s51.corrs[0] === '0.949' && /more than 5% \(5\.1%\)/.test(s51.warnText) &&
        sCorrUnticked.raws[0] === '' && sCorrUnticked.corrs[0] === '4.200' && sCorrUnticked.warnText === '' &&
        !!sCorrTicked && sCorrTicked.raws[0] === '' && sCorrTicked.corrs[0] === '4.200' && sCorrTicked.warnText === '',
        JSON.stringify({s51, sCorrUnticked, sCorrTicked}));
    } finally {
      T.check('od600/blank-warn-no-errors', !errs.length, errs.join(' | '));
      await close();
    }
  });

  T.done();
})();
