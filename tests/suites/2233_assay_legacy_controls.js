// 2233 older-format replicates-only assays: unit select change and row delete (×) upgrade replicates to entries so edits persist (#2233).
// Synthetic replicates-only assay JSON, UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2233_assay_legacy_controls');
  const loadLegacy = async (p, h) => {
    await p.locator('#projFile').setInputFiles({
      name: 'legacy_reps_2233.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({
        app: 'Protein Purification Bench', version: 1, schemaVersion: 1, name: 'Legacy Reps 2233',
        opt: {protKda: 50}, prep: {on: true, name: 'Legacy Reps 2233'},
        runs: [], traces: [], gels: [], ndSamples: [],
        assays: [{
          id: 'a1', name: 'Legacy steps', mode: 'steps',
          replicates: [0.4, 0.5], entries: []
        }]
      }))
    });
    await h.wait(400);
    await h.step('assay:a1');
    await h.wait(250);
    return p.locator('#assayPanel .assay-card').first();
  };

  await T.t('unit-select-persists', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      const card = await loadLegacy(p, h);
      await card.locator('select[data-ek="rawUnit"]').selectOption('U/mL');
      await h.wait(300);
      const val = await card.locator('select[data-ek="rawUnit"]').inputValue();
      const upml = (await card.locator('.as-upml').first().textContent()).trim();
      T.check('legacy.unit-select-updates', val === 'U/mL' && upml === '0.45', JSON.stringify({val, upml}));
      T.check('legacy.unit-no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('row-delete-removes-row', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      const card = await loadLegacy(p, h);
      const before = await card.locator('tr[data-entry-idx]').count();
      await card.locator('button[data-entry-del="0"]').click();
      await h.wait(300);
      const after = await card.locator('tr[data-entry-idx]').count();
      T.check('legacy.delete-removes-row', before === 1 && after === 0, JSON.stringify({before, after}));
      T.check('legacy.delete-no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('legacy-preserves-unit-dil-optics-vol-2220', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      await p.locator('#projFile').setInputFiles({
        name: 'legacy_2220.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({
          app: 'Protein Purification Bench', version: 1, schemaVersion: 1, name: 'Legacy 2220',
          opt: {protKda: 50}, prep: {on: true, name: 'Legacy 2220'},
          runs: [], traces: [], gels: [], ndSamples: [],
          assays: [
            {id: 'a1', name: 'Legacy U/mL', mode: 'steps', replicates: [0.5], rawUnit: 'U/mL', dilution: 10},
            {
              id: 'a2', name: 'Legacy optics/vol', mode: 'steps', replicates: [0.622], rawUnit: 'dA/min', dilution: 10,
              volumes: {assay: 200, sample: 10, unit: 'uL'},
              optics: {wavelength: 340, epsilon: 6220, pathCm: 0.5, stoichiometry: 2}
            }
          ]
        }))
      });
      await h.wait(400);
      await h.step('assay:a1');
      await h.wait(250);
      const card1 = p.locator('#assayPanel .assay-card[data-assay-id="a1"]');
      const unit1 = await card1.locator('select[data-ek="rawUnit"]').inputValue();
      const dil1 = await card1.locator('input[data-ek="dil"]').inputValue();
      const upml1 = (await card1.locator('.as-upml').first().textContent()).trim();
      T.check('legacy2220.read-5-U-per-mL', unit1 === 'U/mL' && dil1 === '10' && upml1 === '5.00', JSON.stringify({unit1, dil1, upml1}));

      await card1.locator('input[data-ek="rawVals"]').fill('0.6');
      await card1.locator('input[data-ek="rawVals"]').dispatchEvent('input');
      await h.wait(250);
      const unit1After = await card1.locator('select[data-ek="rawUnit"]').inputValue();
      const dil1After = await card1.locator('input[data-ek="dil"]').inputValue();
      const upml1After = (await card1.locator('.as-upml').first().textContent()).trim();
      T.check('legacy2220.edit-preserves-unit-dil', unit1After === 'U/mL' && dil1After === '10' && upml1After === '6.00', JSON.stringify({unit1After, dil1After, upml1After}));

      await h.step('assay:a2');
      await h.wait(250);
      const card2 = p.locator('#assayPanel .assay-card[data-assay-id="a2"]');
      const upml2 = (await card2.locator('.as-upml').first().textContent()).trim();
      T.check('legacy2220.optics-stoich-vol-20', upml2 === '20.00', JSON.stringify({upml2}));
      T.check('legacy2220.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });
  T.done();
})();
