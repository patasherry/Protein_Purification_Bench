// quick: ^activity assays
// 2212 kcat dilution scaling: [E] in assay is the concentration in the assay well, so kcat and kcat/Km must divide out the enzyme pre-dilution factor (#2212).
// Checks UI cards (DF=10 vs DF=1 10x rate/10x [E], DF=1 equal well rates/[E], mixed per-entry DF) and Engine A (#assayCalcData). Synthetic data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2212_assay_kcat_dilution');
  const S = [10, 25, 50, 100, 250, 500];
  const fillProto = async (p, h, card, ap, af) => {
    const fill = async (sel, v) => {
      const l = card.locator(sel);
      await l.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });
      await l.fill(String(v)); await l.dispatchEvent('input'); await h.wait(100);
    };
    for (const [k, v] of Object.entries(ap)) await fill(`[data-ap="${k}"]`, v);
    for (const [k, v] of Object.entries(af)) await fill(`[data-af="${k}"]`, v);
    await h.wait(250);
  };
  const readFit = async card => ({
    vmax: ((await card.locator('.af-vmax').textContent().catch(() => '')) || '').replace(/\s+/g, ' ').trim(),
    kcat: ((await card.locator('.af-kcat').textContent().catch(() => '')) || '').replace(/\s+/g, ' ').trim(),
    kcatKm: ((await card.locator('.af-kcatkm').textContent().catch(() => '')) || '').replace(/\s+/g, ' ').trim()
  });

  await T.t('df10-vs-df1-beer-lambert', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      const proto = {eps_mM: 6.22, pathCm: 1, rxnVolMl: 0.1, enzVolMl: 0.01};

      // Card 1: pre-diluted enzyme DF = 10, [E] in assay = 0.1 uM -> Vmax(stock) = 6.0000 U/mL, well Vmax = 0.06 U/mL -> kcat = 10.00 s^-1, kcat/Km = 2.00e+5
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', 'Substrate (uM),Rate,Unit,Dilution\n' + S.map(s => `${s},${(0.3732 * s / (50 + s)).toFixed(6)},dA/min,10`).join('\n'));
      await p.click('#assayPasteGo'); await h.wait(350);
      const c1 = p.locator('#assayPanel .assay-card').nth(0);
      await fillProto(p, h, c1, proto, {enzConc_uM: 0.1});
      const r1 = await readFit(c1);
      T.check('df10.vmax-stock-6', /Vmax 6\.0000\b/.test(r1.vmax), r1.vmax);
      T.check('df10.kcat-10', /kcat 10\.00 s/.test(r1.kcat), r1.kcat);
      T.check('df10.kcatkm-2e5', /2\.00e\+5\b/.test(r1.kcatKm), r1.kcatKm);

      // Card 2: undiluted stock DF = 1, 10x higher [E] in assay (1.0 uM) and 10x higher well rates -> identical kcat = 10.00 s^-1 and kcat/Km = 2.00e+5
      await p.click('#assayAdd'); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', 'Substrate (uM),Rate,Unit,Dilution\n' + S.map(s => `${s},${(3.732 * s / (50 + s)).toFixed(6)},dA/min,1`).join('\n'));
      await p.click('#assayPasteGo'); await h.wait(350);
      const c2 = p.locator('#assayPanel .assay-card').nth(1);
      await fillProto(p, h, c2, proto, {enzConc_uM: 1.0});
      const r2 = await readFit(c2);
      T.check('df1-10x.kcat-matches-df10', /kcat 10\.00 s/.test(r2.kcat), r2.kcat);
      T.check('df1-10x.kcatkm-matches-df10', /2\.00e\+5\b/.test(r2.kcatKm), r2.kcatKm);

      // Card 3: undiluted DF = 1 at same well [E] = 0.1 uM and same well rates -> identical kcat = 10.00 s^-1 and kcat/Km = 2.00e+5
      await p.click('#assayAdd'); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', 'Substrate (uM),Rate,Unit,Dilution\n' + S.map(s => `${s},${(0.3732 * s / (50 + s)).toFixed(6)},dA/min,1`).join('\n'));
      await p.click('#assayPasteGo'); await h.wait(350);
      const c3 = p.locator('#assayPanel .assay-card').nth(2);
      await fillProto(p, h, c3, proto, {enzConc_uM: 0.1});
      const r3 = await readFit(c3);
      T.check('df1-same-well.kcat-matches-df10', /kcat 10\.00 s/.test(r3.kcat), r3.kcat);
      T.check('df1-same-well.kcatkm-matches-df10', /2\.00e\+5\b/.test(r3.kcatKm), r3.kcatKm);

      T.check('df10-vs-df1.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('per-entry-dilution-and-engine-a', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      const mixedCsv = 'Substrate (uM),Rate,Unit,Dilution\n' + S.map((s, i) => `${s},${(0.3732 * s / (50 + s)).toFixed(6)},dA/min,${i < 3 ? 5 : 10}`).join('\n');
      await p.fill('#assayPaste', mixedCsv);
      await p.click('#assayPasteGo'); await h.wait(350);
      const card = p.locator('#assayPanel .assay-card').first();
      await fillProto(p, h, card, {eps_mM: 6.22, pathCm: 1, rxnVolMl: 0.1, enzVolMl: 0.01}, {enzConc_uM: 0.1});
      const rMix = await readFit(card);
      T.check('mixed-df.kcat-10', /kcat 10\.00 s/.test(rMix.kcat), rMix.kcat);
      T.check('mixed-df.kcatkm-2e5', /2\.00e\+5\b/.test(rMix.kcatKm), rMix.kcatKm);

      await p.click('#homeBtn'); await h.wait(250);
      await p.locator('#projFile').setInputFiles({
        name: 'engine_a_df10_2212.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({
          app: 'Protein Purification Bench', version: 1, schemaVersion: 1, name: 'Engine A DF10 2212',
          opt: {protKda: 50}, prep: {on: true, name: 'Engine A DF10 2212'},
          runs: [], traces: [], gels: [], ndSamples: [],
          assays: [{
            id: 'a2212', name: 'DF 10 Engine A', kind: 'kinetics', rawUnit: 'dA/min', dilution: 10,
            optics: {wavelength: 340, epsilon: 6220, pathCm: 1, stoichiometry: 1},
            kinetics: {substrate: 'S', unit: 'uM', vUnit: 'dA/min', points: S.map(s => ({s, v: +(0.3732 * s / (50 + s)).toFixed(6)}))},
            fit: {model: 'mm', enzConc_uM: 0.1, activeSitesPerMol: 1, weight: 'none'}
          }]
        }))
      });
      await h.wait(450);
      const calc = await p.evaluate(() => JSON.parse(document.getElementById('assayCalcData').textContent || 'null'));
      const fit = calc && calc.assays && calc.assays[0] && calc.assays[0].fit;
      T.check('engine-a.df10.kcat-10', !!(fit && Math.abs(fit.kcat - 10) < 0.05), JSON.stringify(fit));
      T.check('engine-a.df10.kcatkm-2e5', !!(fit && Math.abs(fit.kcatKm - 2e5) < 1e3), JSON.stringify(fit));
      T.check('per-entry-and-engine-a.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
