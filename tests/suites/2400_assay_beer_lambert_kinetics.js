// quick: ^activity assays
// 2400 Beer-Lambert kinetics without dummy volumes, STRENDA stoichiometry & well-geometry pathlength presets, and plate-grid 1 cm warning (#2400).
// Synthetic data only, driving the app exclusively through UI and DOM.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2400_assay_beer_lambert_kinetics');
  const S = [0.2, 0.5, 1, 2, 5];
  const kinCsv = 'Substrate (mM),Rate,Unit\n' + S.map(s => `${s},${(0.104496 * s / (1 + s)).toFixed(6)},dA/min`).join('\n');
  const makeGrid = (nRows, nCols, fn) => {
    const hdr = [''].concat(Array.from({length: nCols}, (_, c) => String(c + 1))).join(',');
    const body = Array.from({length: nRows}, (_, r) => {
      const ch = String.fromCharCode(65 + r);
      return [ch].concat(Array.from({length: nCols}, (_, c) => fn(r, c))).join(',');
    });
    return [hdr, ...body].join('\n');
  };

  await T.t('beer-lambert-kinetics-without-volumes-stoichiometry-and-presets', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', kinCsv);
      await p.click('#assayPasteGo'); await h.wait(300);

      const card = p.locator('#assayPanel .assay-card').first();
      await card.locator('details.assay-proto > summary').click(); await h.wait(100);
      await card.locator('[data-eps-preset="1"]').selectOption('nadh'); await h.wait(150);

      const pathSel = card.locator('[data-path-preset="1"]');
      const hasPathSel = (await pathSel.count()) > 0 && await pathSel.isVisible();
      let path384 = '', selCustom = 'missing', path96 = '';
      if (hasPathSel) {
        await pathSel.selectOption('384well'); await h.wait(150);
        path384 = await card.locator('[data-ap="pathCm"]').inputValue();
        await card.locator('[data-ap="pathCm"]').fill('0.62');
        await card.locator('[data-ap="pathCm"]').dispatchEvent('input'); await h.wait(120);
        selCustom = await pathSel.inputValue();
        await pathSel.selectOption('96well'); await h.wait(150);
        path96 = await card.locator('[data-ap="pathCm"]').inputValue();
      } else {
        await card.locator('[data-ap="pathCm"]').fill('0.56');
        await card.locator('[data-ap="pathCm"]').dispatchEvent('input'); await h.wait(150);
      }
      T.check('path-preset.sets-pathcm-and-syncs-custom',
        hasPathSel && path384 === '0.45' && selCustom === '' && path96 === '0.56' && !errs.length,
        JSON.stringify({hasPathSel, path384, selCustom, path96, errs}));

      await card.locator('[data-af="enzConc_uM"]').fill('0.1');
      await card.locator('[data-af="enzConc_uM"]').dispatchEvent('input'); await h.wait(250);
      const fit1 = (await card.locator('.assay-fit').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
      const vmax1 = +((fit1.match(/Vmax ([\d.]+)/) || [])[1]);
      const kcat1 = +((fit1.match(/kcat ([\d.]+) s/) || [])[1]);
      const kcatKm1Ok = /kcat\/Km 5000\b/.test(fit1) && /µM\/min/.test(fit1);

      await card.locator('[data-assay-act="view"]').click(); await h.wait(250);
      const svg = await h.exportSvg();
      const boxes = await h.svgBoxes(svg, '.assay-fit-curve');
      const svgTexts = boxes.texts.map(t => t.t.trim());
      const svgPlotOk = svgTexts.some(t => /kcat = 5(?:\.0+)? s⁻¹/.test(t)) && svgTexts.some(t => /kcat\/Km = 5000\b/.test(t)) && boxes.clipped.length === 0 && !!(boxes.box && boxes.box.h > 5 && boxes.box.y >= -1 && boxes.box.y + boxes.box.h <= boxes.root.h + 1);
      T.check('no-vol.beer-lambert-vmax-kcat-and-kcatkm',
        kcatKm1Ok && Math.abs(vmax1 - 30) < 0.2 && Math.abs(kcat1 - 5) < 0.05 && svgPlotOk && !errs.length,
        JSON.stringify({fit1, vmax1, kcat1, svgTexts, curveBox: boxes.box, clipped: boxes.clipped, errs}));

      const stoichInp = card.locator('[data-ap="stoichiometry"]');
      const hasStoich = (await stoichInp.count()) > 0 && await stoichInp.isVisible();
      let stoichNoVolOk = false, stoichWithVolOk = false;
      if (hasStoich) {
        await stoichInp.fill('2'); await stoichInp.dispatchEvent('input'); await h.wait(250);
        const fit2 = (await card.locator('.assay-fit').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
        const vmax2 = +((fit2.match(/Vmax ([\d.]+)/) || [])[1]);
        const kcat2 = +((fit2.match(/kcat ([\d.]+) s/) || [])[1]);
        stoichNoVolOk = Math.abs(vmax2 - 15) < 0.2 && Math.abs(kcat2 - 2.5) < 0.05 && /kcat\/Km 2500\b/.test(fit2);

        await card.locator('[data-ap="rxnVolMl"]').fill('0.2'); await card.locator('[data-ap="rxnVolMl"]').dispatchEvent('input');
        await card.locator('[data-ap="enzVolMl"]').fill('0.01'); await card.locator('[data-ap="enzVolMl"]').dispatchEvent('input');
        await h.wait(250);
        const fitVol = (await card.locator('.assay-fit').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
        const vmaxVol = +((fitVol.match(/Vmax ([\d.]+)/) || [])[1]);
        const kcatVol = +((fitVol.match(/kcat ([\d.]+) s/) || [])[1]);
        stoichWithVolOk = /U\/mL/.test(fitVol) && Math.abs(vmaxVol - 0.3) < 0.01 && Math.abs(kcatVol - 2.5) < 0.05;
      }

      await p.click('#homeBtn'); await h.wait(250);
      await p.locator('#projFile').setInputFiles({
        name: 'legacy_stoich_2400.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({
          app: 'Protein Purification Bench', version: 1, schemaVersion: 1, name: 'Legacy Stoich 2400',
          opt: {protKda: 50}, prep: {on: true, name: 'Legacy Stoich 2400'},
          runs: [], traces: [], gels: [], ndSamples: [],
          assays: [
            {
              id: 'ak_leg', name: 'Legacy kinetics stoich 2', mode: 'kinetics',
              optics: {wavelength: 340, epsilon: 6220, pathCm: 0.56, stoichiometry: 2},
              protocol: {eps_mM: 6.22, pathCm: 0.56},
              fit: {model: 'mm', enzConc_uM: 0.1},
              entries: S.map(s => ({conc: s, concUnit: 'mM', rawVals: [+(0.104496 * s / (1 + s)).toFixed(6)], rawUnit: 'dA/min', dil: 1}))
            },
            {
              id: 'as_leg', name: 'Legacy steps stoich 2', mode: 'steps', replicates: [0.622], rawUnit: 'dA/min', dilution: 10,
              volumes: {assay: 200, sample: 10, unit: 'uL'},
              optics: {wavelength: 340, epsilon: 6220, pathCm: 0.5, stoichiometry: 2}
            }
          ]
        }))
      });
      await h.wait(450);
      await h.step('assay:ak_leg'); await h.wait(250);
      const legKinCard = p.locator('#assayPanel .assay-card[data-assay-id="ak_leg"]');
      const legKinFit = (await legKinCard.locator('.assay-fit').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
      const legVmax = +((legKinFit.match(/Vmax ([\d.]+)/) || [])[1]);
      const legKcat = +((legKinFit.match(/kcat ([\d.]+) s/) || [])[1]);
      const legStoichInp = legKinCard.locator('[data-ap="stoichiometry"]');
      const legStoichShown = (await legStoichInp.count()) > 0 ? await legStoichInp.inputValue() : '';
      await h.step('assay:as_leg'); await h.wait(250);
      const legStepUpml = ((await p.locator('#assayPanel .assay-card[data-assay-id="as_leg"] .as-upml').first().textContent().catch(() => '')) || '').trim();
      T.check('stoichiometry.halves-vmax-and-kcat-and-respects-legacy-optics',
        hasStoich && stoichNoVolOk && stoichWithVolOk && Math.abs(legVmax - 15) < 0.2 && Math.abs(legKcat - 2.5) < 0.05 && legStoichShown === '2' && legStepUpml === '20.00' && !errs.length,
        JSON.stringify({hasStoich, stoichNoVolOk, stoichWithVolOk, legKinFit, legStoichShown, legStepUpml, errs}));
    } finally { await close(); }
  });

  await T.t('plate-grid-untouched-1cm-warning-and-clear', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(900);

      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', makeGrid(8, 12, (r, c) => (0.05 + r * 0.01 + c * 0.001).toFixed(3)));
      await p.click('#assayPasteGo'); await h.wait(450);
      const c96 = p.locator('#assayPanel .assay-card').first();
      const warn96 = (await c96.locator('.assay-warns .warnc').allTextContents()).join(' | ');
      const has96Warn = /96-well.*1 cm/i.test(warn96);
      let cleared96 = false;
      const sel96 = c96.locator('[data-path-preset="1"]');
      if ((await sel96.count()) > 0) {
        await c96.locator('details.assay-proto > summary').click(); await h.wait(100);
        await sel96.selectOption('96well'); await h.wait(200);
        const warn96After = (await c96.locator('.assay-warns .warnc').allTextContents()).join(' | ');
        cleared96 = !/96-well|1 cm|path length/i.test(warn96After);
      }

      await p.click('#assayAdd'); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', makeGrid(16, 24, (r, c) => (0.04 + r * 0.005 + c * 0.001).toFixed(3)));
      await p.click('#assayPasteGo'); await h.wait(500);
      const c384 = p.locator('#assayPanel .assay-card').last();
      const warn384 = (await c384.locator('.assay-warns .warnc').allTextContents()).join(' | ');
      const has384Warn = /384-well.*1 cm/i.test(warn384);
      await c384.locator('details.assay-proto > summary').click(); await h.wait(100);
      await c384.locator('[data-ap="pathCm"]').fill('0.45');
      await c384.locator('[data-ap="pathCm"]').dispatchEvent('input'); await h.wait(200);
      const warn384After = (await c384.locator('.assay-warns .warnc').allTextContents()).join(' | ');
      const cleared384 = !/384-well|1 cm|path length/i.test(warn384After);

      T.check('plate-grid.warns-untouched-1cm-and-clears-on-touch',
        has96Warn && cleared96 && has384Warn && cleared384 && !errs.length,
        JSON.stringify({warn96, cleared96, warn384, cleared384, errs}));
    } finally { await close(); }
  });

  T.done();
})();
