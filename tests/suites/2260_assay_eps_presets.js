// 2260 extinction-coefficient presets: selecting NADH (6.22 mM^-1 cm^-1 at 340 nm) or pNP (18.5 mM^-1 cm^-1 at 405 nm) fills wavelength and epsilon, updates Beer-Lambert U/mL live, and manual edits revert the selector to Custom (#2260). Synthetic data, UI and DOM only.
const {open, H, suite, src, fs} = require('../lib/harness');
(async () => {
  const T = suite('2260_assay_eps_presets');

  await T.t('presets-fill-and-compute', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      const card = p.locator('#assayPanel .assay-card').first();
      await card.locator('[data-ak="mode"]').selectOption('steps'); await h.wait(150);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', 'Step, Rep1\nLysate, 0.311');
      await p.click('#assayPasteGo'); await h.wait(250);

      await card.locator('details.assay-proto > summary').click(); await h.wait(100);
      await card.locator('[data-ap="rxnVolMl"]').fill('1.0');
      await card.locator('[data-ap="enzVolMl"]').fill('0.02');

      const sel = card.locator('[data-eps-preset="1"]');
      const hasSel = (await sel.count()) > 0 && await sel.isVisible();
      T.check('preset.selector-visible', hasSel);
      if (hasSel) {
        await sel.selectOption('nadh'); await h.wait(200);
        const epsVal = await card.locator('[data-ap="eps_mM"]').inputValue();
        const wlVal = await card.locator('[data-ap="wavelengthNm"]').inputValue();
        const upml = (await card.locator('tr[data-entry-idx="0"] .as-upml').textContent()).trim();
        T.check('preset.nadh-fills-6.22-and-340', epsVal === '6.22' && wlVal === '340', JSON.stringify({epsVal, wlVal}));
        T.check('preset.nadh-computes-beer-lambert-upml', upml === '2.50', `upml="${upml}"`);

        await sel.selectOption('pnp'); await h.wait(200);
        const epsPnp = await card.locator('[data-ap="eps_mM"]').inputValue();
        const wlPnp = await card.locator('[data-ap="wavelengthNm"]').inputValue();
        T.check('preset.pnp-fills-18.5-and-405', epsPnp === '18.5' && wlPnp === '405', JSON.stringify({epsPnp, wlPnp}));

        await card.locator('[data-ap="eps_mM"]').fill('12'); await h.wait(150);
        const selAfterEdit = await sel.inputValue();
        T.check('preset.manual-edit-switches-to-custom', selAfterEdit === '', `selAfterEdit="${selAfterEdit}"`);

        const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 5000}), p.click('#projSave')]);
        const saved = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
        const pr = saved.assays && saved.assays[0] && saved.assays[0].protocol;
        T.check('preset.export-keeps-protocol-schema', !!(pr && pr.eps_mM === 12 && pr.wavelengthNm === 405 && !('epsPreset' in pr)), JSON.stringify(pr));
      } else {
        T.check('preset.nadh-fills-6.22-and-340', false, 'preset selector missing');
      }
      T.check('preset.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('beer-lambert-kcat-without-volumes-and-stoich', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      const S = [0.2, 0.5, 1, 2, 5];
      const csv = 'Substrate (mM),Rate,Unit\n' + S.map(s => `${s},${(0.104496 * s / (1 + s)).toFixed(6)},dA/min`).join('\n');
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', csv);
      await p.click('#assayPasteGo'); await h.wait(300);

      const card = p.locator('#assayPanel .assay-card').first();
      await card.locator('details.assay-proto > summary').click(); await h.wait(100);
      await card.locator('[data-eps-preset="1"]').selectOption('nadh'); await h.wait(150);
      const pathSel = card.locator('[data-path-preset="1"]');
      T.check('path-preset.visible', (await pathSel.count()) > 0 && await pathSel.isVisible());
      if ((await pathSel.count()) > 0) {
        await pathSel.selectOption('96well'); await h.wait(150);
      } else {
        await card.locator('[data-ap="pathCm"]').fill('0.56'); await h.wait(150);
      }
      const pathVal = await card.locator('[data-ap="pathCm"]').inputValue();
      T.check('path-preset.96well-sets-0.56', pathVal === '0.56', `pathVal="${pathVal}"`);

      await card.locator('[data-af="enzConc_uM"]').fill('0.1'); await h.wait(250);
      const fit1 = (await card.locator('.assay-fit').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
      const vmax1 = +((fit1.match(/Vmax ([\d.]+)/) || [])[1]);
      const kcat1 = +((fit1.match(/kcat ([\d.]+) s/) || [])[1]);
      const hasKcatKm1 = /kcat\/Km [\d.e+]+/.test(fit1) && /µM\/min/.test(fit1);
      T.check('no-vol.kcat-and-kcatkm-appear', hasKcatKm1 && Math.abs(vmax1 - 30) < 0.2 && Math.abs(kcat1 - 5) < 0.05, fit1);

      const stoichInp = card.locator('[data-ap="stoichiometry"]');
      T.check('stoich.input-visible', (await stoichInp.count()) > 0 && await stoichInp.isVisible());
      if ((await stoichInp.count()) > 0) {
        await stoichInp.fill('2'); await h.wait(250);
        const fit2 = (await card.locator('.assay-fit').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
        const vmax2 = +((fit2.match(/Vmax ([\d.]+)/) || [])[1]);
        const kcat2 = +((fit2.match(/kcat ([\d.]+) s/) || [])[1]);
        T.check('stoich.2-halves-vmax-and-kcat', Math.abs(vmax2 - vmax1 / 2) < 0.2 && Math.abs(kcat2 - kcat1 / 2) < 0.05, JSON.stringify({fit1, fit2, vmax1, vmax2, kcat1, kcat2}));
      } else {
        T.check('stoich.2-halves-vmax-and-kcat', false, 'stoichiometry input missing');
      }
      T.check('no-vol.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
