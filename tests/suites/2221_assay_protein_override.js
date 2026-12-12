// quick: ^activity assays
// quick: ^figure: shared bits
// 2221 single-step assay with object proteinOverride: SA and figure use the override (converted by unit) instead of falling back to linked NanoDrop (#2221).
// Synthetic project JSON, UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2221_assay_protein_override');

  const makeProj = (proteinOverride) => ({
    app: 'Protein Purification Bench', version: 1, schemaVersion: 1, name: 'Assay Override 2221',
    opt: {protKda: 50}, prep: {on: true, name: 'Assay Override 2221'},
    runs: [{id: 'r1', name: 'IMAC pool', type: 'akta', uvs: [{name: 'UV 280', unit: 'mAU', xs: [0, 5, 10], ys: [0, 100, 0]}]}],
    traces: [], gels: [],
    nanodrop: [{id: 'nd1', name: 'IMAC ND', runId: 'r1', conc: 1.0, a280: 1.0, r280: 0.55, stage: 'pool'}],
    assays: [{
      id: 'a1', name: 'Single-step override', mode: 'steps', runId: 'r1', stepId: 'r1',
      entries: [{stepRef: 'r1', name: 'IMAC pool', rawVals: [10], rawUnit: 'U/mL', dil: 1, volMl: 5, protMgMl: null, protSource: 'auto'}],
      proteinOverride,
      display: {yUnit: 'U/mg', placement: 'panel'}
    }]
  });

  await T.t('override-mg-ml-beats-nanodrop', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      await p.locator('#projFile').setInputFiles({
        name: 'override_2221.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(makeProj({conc: 2, mass: null, vol: null, unit: 'mg/mL'})))
      });
      await h.wait(400);
      await h.step('assay:a1');
      await h.wait(300);
      const card = p.locator('#assayPanel .assay-card').first();
      const sa = (await card.locator('.as-sa').first().textContent()).trim();
      T.check('override.table-sa-uses-2', sa === '5.00', `expected SA 5.00, got ${sa}`);

      /* Figure (assayEntryMgMl) should also use 2 mg/mL -> 5 U/mg, not 1 mg/mL -> 10 U/mg */
      const figTexts = await p.locator('#paper svg text').allTextContents();
      const has5 = figTexts.some(t => t.trim() === '5' || t.trim() === '5.0' || t.trim() === '5.00');
      const has10 = figTexts.some(t => t.trim() === '10');
      T.check('override.figure-sa-uses-2', has5 && !has10, JSON.stringify(figTexts));
      T.check('override.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('override-ug-ml-unit-conversion', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      await p.locator('#projFile').setInputFiles({
        name: 'override_ugml_2221.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(makeProj({conc: 2000, mass: null, vol: null, unit: 'ug/mL'})))
      });
      await h.wait(400);
      await h.step('assay:a1');
      await h.wait(300);
      const card = p.locator('#assayPanel .assay-card').first();
      const sa = (await card.locator('.as-sa').first().textContent()).trim();
      T.check('override-ug.table-sa-uses-2', sa === '5.00', `expected SA 5.00, got ${sa}`);
      T.check('override-ug.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
