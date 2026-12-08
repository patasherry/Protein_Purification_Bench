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
  T.done();
})();
