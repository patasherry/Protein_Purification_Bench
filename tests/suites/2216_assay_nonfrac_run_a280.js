// 2216 non-fractions assays: switching an assay away from fractions clears runId, and assayEntryMgMl only reads chromatogram A280 in
// fractions mode (#2216). With a run open in Quick mode or a kinetics project carrying runId, U/mg kinetics use [E]·MW rather than A280 at x=[S].
// Synthetic data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2216_assay_nonfrac_run_a280');
  const yTicks = async (h, svg) => {
    const b = await h.svgBoxes(svg);
    return b.texts.map(t => t.t.trim()).filter(s => /^[-+]?\d+(?:\.\d+)?$/.test(s)).map(Number);
  };

  await T.t('quick-mode-switch-and-kinetics-umg', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      /* 1. Switching from fractions to steps clears runId */
      await p.locator('#assayOpenBtn').click(); await h.wait(250);
      const card0 = p.locator('#assayPanel .assay-card').first();
      await card0.locator('[data-ak="mode"]').selectOption('steps'); await h.wait(200);
      const runAfterSteps = await card0.locator('[data-ak="runId"]').inputValue();
      T.check('mode-switch.clears-runId', runAfterSteps === '', `runId="${runAfterSteps}"`);
      await card0.locator('[data-assay-del]').click(); await h.wait(200);

      /* 2. Switching to kinetics + adding rows manually + yUnit = U/mg uses [E]*MW (2 µM * 50 kDa = 0.10 mg/mL -> Vmax 100 U/mg), not chromatogram UV */
      await p.locator('#assayOpenBtn').click(); await h.wait(250);
      const card = p.locator('#assayPanel .assay-card').first();
      await card.locator('[data-ak="mode"]').selectOption('kinetics'); await h.wait(200);
      const S = [1, 2, 5, 10];
      for (let i = 0; i < S.length; i++) {
        await card.locator('[data-entry-add]').click(); await h.wait(100);
        const r = card.locator(`tr[data-entry-idx="${i}"]`);
        await r.locator('[data-ek="conc"]').fill(String(S[i])); await r.locator('[data-ek="conc"]').dispatchEvent('input');
        await r.locator('[data-ek="rawUnit"]').fill('U/mL'); await r.locator('[data-ek="rawUnit"]').dispatchEvent('input');
        await r.locator('[data-ek="rawVals"]').fill((10*S[i]/(1 + S[i])).toFixed(4)); await r.locator('[data-ek="rawVals"]').dispatchEvent('input');
      }
      await card.locator('[data-af="enzConc_uM"]').fill('2'); await card.locator('[data-af="enzConc_uM"]').dispatchEvent('input'); await h.wait(200);
      await card.locator('[data-ad="yUnit"]').selectOption('U/mg'); await h.wait(200);
      await card.locator('[data-assay-act="view"]').click(); await h.wait(300);
      const svg = await h.exportSvg(), boxes = await h.svgBoxes(svg);
      const labels = boxes.texts.map(t => t.t.trim());
      /* Filter y-axis ticks safely (ignoring x-axis tick labels <= 10 like 0, 2, 4, 6, 8, 10, 12 or Km/kcat text): on [E]*MW = 0.10 mg/mL, Vmax = 100 U/mg so y-axis max tick is 100 or 120 */
      const maxTick = Math.max(...labels.filter(s => /^\d+(?:\.\d+)?$/.test(s)).map(Number));
      T.check('quick.kinetics-umg-uses-enzconc-not-uv', maxTick >= 80 && maxTick <= 150 && boxes.clipped.length === 0, JSON.stringify({maxTick, labels, clipped: boxes.clipped}));
      T.check('quick.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('legacy-kinetics-with-runid-ignores-uv', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      const S = [0.5, 1, 2, 5, 10, 22];
      await p.setInputFiles('#projFile', {
        name: 'kin_with_runid.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({
          app: 'Protein Purification Bench', version: 1, schemaVersion: 1, cur: 'assay:a1',
          opt: {protKda: 50},
          prep: {on: true, name: 'Kin Run Test'},
          runs: [{
            id: 'r1', name: 'IMAC', inWf: true, color: '#0072b2',
            uvs: [{name: 'UV 280', unit: 'mAU', xs: [0, 0.5, 1, 2, 5, 10, 20, 22, 25], ys: [2, 10, 10, 10, 10, 10, 500, 500, 10]}],
            fracs: [{x: 20, label: 'F1'}, {x: 22, label: 'F2'}], shade: 'F1-F2'
          }],
          traces: [], gels: [], nanodrop: [],
          assays: [{
            id: 'a1', name: 'Kin With RunId', mode: 'kinetics', runId: 'r1',
            fit: {model: 'mm', enzConc_uM: 2},
            display: {visible: true, placement: 'panel', yUnit: 'U/mg'},
            entries: S.map(s => ({conc: s, concUnit: 'mM', rawVals: [+(10*s/(1 + s)).toFixed(4)], rawUnit: 'U/mL'}))
          }]
        }))
      });
      await h.wait(600);
      await h.step('assay:a1'); await h.wait(250);
      const svg = await h.exportSvg(), boxes = await h.svgBoxes(svg);
      const maxTick = Math.max(...boxes.texts.map(t => t.t.trim()).filter(s => /^\d+(?:\.\d+)?$/.test(s)).map(Number));
      T.check('saved-runid.ignores-uv-in-kinetics', maxTick >= 80 && maxTick <= 150 && boxes.clipped.length === 0, JSON.stringify({maxTick, texts: boxes.texts.map(t => t.t.trim())}));
      T.check('saved-runid.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });
  T.done();
})();
