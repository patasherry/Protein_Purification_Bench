// quick: ^activity assays
// 2400 Beer-Lambert kinetics: optical rates use stoichiometry, and [E] in the well is sufficient for kcat without dummy volumes. Plate grids flag the untouched 1 cm path (#2400). Synthetic data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2400_assay_beer_lambert_kinetics');
  const fill = async (p, h, card, sel, value) => {
    const loc = card.locator(sel);
    await loc.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });
    await loc.fill(String(value)); await loc.dispatchEvent('input'); await h.wait(140);
  };

  await T.t('kinetics-with-well-enzyme-no-volumes', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', 'Substrate (mM),Rate,Unit\n0.1,0.083333,dA/min\n0.5,0.250000,dA/min\n1,0.333333,dA/min\n5,0.454545,dA/min');
      await p.click('#assayPasteGo'); await h.wait(300);
      const card = p.locator('#assayPanel .assay-card').first();
      await fill(p, h, card, '[data-ap="eps_mM"]', 6.22);
      await fill(p, h, card, '[data-ap="pathCm"]', 0.56);
      await fill(p, h, card, '[data-af="enzConc_uM"]', 0.1);
      const before = (await card.locator('.assay-fit').textContent()).replace(/\s+/g, ' ').trim();
      const vmaxBefore = await card.locator('.af-vmax').textContent();
      const val = (s, re) => { const m = s.match(re); return m ? +m[1] : NaN; };
      const kcat0 = val(before, /kcat\s+([\d.e+\-]+)/i), vmax0 = val(before, /Vmax\s+([\d.e+\-]+)/i), kcatKm0 = val(before, /kcat\/Km\s+([\d.e+\-]+)/i);
      T.check('kinetics.no-volumes-shows-kcat-and-efficiency', /kcat\s+[\d.]+\s+s/.test(before) && /kcat\/Km\s+[\d.e+\-]+/i.test(before), before);
      T.check('kinetics.no-volumes-converts-vmax-to-uM-min', /µM\/min/.test(vmaxBefore), vmaxBefore);
      T.check('kinetics.no-volumes-correct-numerical-results', Math.abs(vmax0 - 143.546) < 0.01 && Math.abs(kcat0 - 23.92) < 0.02 && Math.abs(kcatKm0 - 4.78e4) < 100, JSON.stringify({vmax0, kcat0, kcatKm0, before}));

      const stoich = card.locator('[data-ap="stoichiometry"]');
      const hasStoich = await stoich.count() === 1;
      if (hasStoich) await fill(p, h, card, '[data-ap="stoichiometry"]', 2);
      const after = hasStoich ? (await card.locator('.assay-fit').textContent()).replace(/\s+/g, ' ').trim() : '';
      const kcat2 = val(after, /kcat\s+([\d.e+\-]+)/i), vmax2 = val(after, /Vmax\s+([\d.e+\-]+)/i);
      T.check('kinetics.stoichiometry-halves-kcat-and-vmax', hasStoich && Math.abs(kcat2/kcat0 - 0.5) < 0.02 && Math.abs(vmax2/vmax0 - 0.5) < 0.02, JSON.stringify({before, after, kcat0, kcat2, vmax0, vmax2}));
      T.check('kinetics.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('plate-path-preset-and-warning', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      const grid = [''].concat(Array.from({length: 12}, (_, i) => i + 1)).join(',') + '\n' + Array.from({length: 8}, (_, r) => String.fromCharCode(65 + r) + ',' + Array.from({length: 12}, (_, c) => (0.1 + r/100 + c/1000).toFixed(3)).join(',')).join('\n');
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await p.click('#assayPasteToggle'); await p.fill('#assayPaste', grid); await p.click('#assayPasteGo'); await h.wait(350);
      const card = p.locator('#assayPanel .assay-card').first();
      await card.locator('details.assay-proto > summary').click(); await h.wait(100);
      const preset = card.locator('[data-path-preset]');
      const presetText = await preset.count() ? await preset.textContent() : 'missing';
      const warning = (await card.locator('.assay-warns-wrap').textContent()).replace(/\s+/g, ' ');
      T.check('plate.path-preset-has-cuvette-96-and-384', await preset.count() === 1 && /1 cm cuvette/.test(presetText) && /96-well/.test(presetText) && /384-well/.test(presetText), presetText);
      T.check('plate.untouched-one-cm-warns', /96-well plate.*path/i.test(warning), warning);
      if (await preset.count()) await preset.selectOption('96well');
      const path = await card.locator('[data-ap="pathCm"]').inputValue();
      T.check('plate.96-preset-fills-path', path === '0.56', path);
      T.check('plate.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
