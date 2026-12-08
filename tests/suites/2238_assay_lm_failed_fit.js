// 2238 fitKineticsLM failed-fit reporting: all-negative data or bound-stuck fits report ok:false, converged:false, and warnings in #assayCalcData (#2238).
// Synthetic assay data, UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2238_assay_lm_failed_fit');
  await T.t('all-negative-kinetics-reports-failed', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      const pts = [0.1, 0.25, 0.5, 1.0, 2.5, 5.0].map(s => ({s, v: -(2.0 * s / (0.5 + s))}));
      await p.locator('#projFile').setInputFiles({
        name: 'neg_fit_2238.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({
          app: 'Protein Purification Bench', version: 1, schemaVersion: 1, name: 'Neg Fit 2238',
          opt: {protKda: 50}, prep: {on: true, name: 'Neg Fit 2238'},
          runs: [], traces: [], gels: [], ndSamples: [],
          assays: [{
            id: 'neg1', name: 'Negative kinetics', kind: 'kinetics', rawUnit: 'U/mL',
            kinetics: {substrate: 'S', unit: 'mM', vUnit: 'U/mL', points: pts},
            fit: {model: 'mm', weight: 'none'}
          }]
        }))
      });
      await h.wait(450);
      const calc = await p.evaluate(() => JSON.parse(document.getElementById('assayCalcData').textContent || 'null'));
      const fit = calc && calc.assays && calc.assays[0] && calc.assays[0].fit;
      T.check('all-negative.not-ok', !!(fit && fit.ok === false), JSON.stringify(fit));
      T.check('all-negative.not-converged', !!(fit && fit.converged === false), JSON.stringify(fit));
      T.check('all-negative.has-warnings', !!(fit && Array.isArray(fit.warnings) && fit.warnings.length > 0), JSON.stringify(fit));
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });
  T.done();
})();
