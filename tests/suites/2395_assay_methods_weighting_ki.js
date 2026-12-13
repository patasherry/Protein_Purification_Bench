// 2395 STRENDA Methods & fit-summary reporting integrity: 1/SD² weighting is claimed only when replicate/row SDs exist, Ki displays its substrate unit on the card, Methods 95% CIs include Ki and nH, per-series fit.vUnit is used, and physical lower 95% CI bounds are non-negative (#2395).
// quick: ^run conditions
// quick: ^activity assays: calculation engine$
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2395_assay_methods_weighting_ki');

  await T.t('unweighted-fallback-not-falsely-claimed-and-ki-units-reported', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      const hillS = [0.5, 1.0, 2.0, 4.0, 8.0, 16.0];
      const siS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1.0];
      const proj = {
        app: 'Protein Purification Bench', version: 1, schemaVersion: 1, name: 'Methods Weighting & Ki 2395',
        opt: {protKda: 50}, prep: {on: true, name: 'Methods 2395'},
        runs: [{id: 'r1', name: 'IMAC', type: 'akta', inWf: true, uvs: [{name: 'UV 280', unit: 'mAU', xs: [0, 5, 10], ys: [0, 80, 0]}]}],
        traces: [], gels: [], ndSamples: [],
        assays: [
          {
            id: 'a_hill', name: 'Single-rep Hill', mode: 'kinetics',
            protocol: {substrate: 'ATP', buffer: '50 mM Tris', pH: 7.5, tempC: 25},
            fit: {model: 'hill', weight: 'sd'},
            display: {visible: true, placement: 'panel'},
            entries: hillS.map(s => ({
              conc: s, concUnit: 'µM',
              rawVals: [+(100 * Math.pow(s, 2.5) / (Math.pow(2.0, 2.5) + Math.pow(s, 2.5))).toFixed(4)],
              rawUnit: 'U/mL'
            }))
          },
          {
            id: 'a_si', name: 'Haldane Invertase', mode: 'kinetics',
            protocol: {substrate: 'Sucrose', buffer: '20 mM Acetate', pH: 4.8, tempC: 25},
            fit: {model: 'subInhib', weight: 'none'},
            display: {visible: true, placement: 'panel'},
            entries: siS.map(s => ({
              conc: s, concUnit: 'M',
              rawVals: [+(0.10 * s / (0.02 + s + (s * s) / 1.5)).toFixed(5)],
              rawUnit: 'dA/min'
            }))
          }
        ]
      };

      await p.locator('#projFile').setInputFiles({
        name: 'methods_2395.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(proj))
      });
      await h.wait(450);

      await h.step('assay:a_hill'); await h.wait(250);
      const hillWarn = (await p.locator('#assayPanel [data-assay-id="a_hill"] .af-warn').textContent().catch(() => '')).trim();
      T.check('hill.warns-unweighted-fallback', /1\/SD² weighting needs replicates or row SDs/i.test(hillWarn), hillWarn);

      await h.step('assay:a_si'); await h.wait(250);
      const kiTxt = (await p.locator('#assayPanel [data-assay-id="a_si"] .af-ki').textContent().catch(() => '')).trim();
      T.check('subInhib.ki-includes-substrate-unit', /Ki\s+[0-9.]+\s*±\s*[0-9.]+\s+M\s+\(95% CI/.test(kiTxt), kiTxt);

      await h.step('figure'); await h.wait(250);
      const mTxt = await h.methods();
      T.check('methods.no-false-1-over-sd2-claim-when-n1', !/Single-rep Hill[\s\S]*?1\/SD²-weighted/.test(mTxt), mTxt);
      T.check('methods.includes-ki-and-nh-confidence-intervals', /nH\s+[0-9.]+\s+to\s+[0-9.]+/.test(mTxt) && /Ki\s+[0-9.]+\s+to\s+[0-9.]+\s+M/.test(mTxt), mTxt);
      T.check('methods.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
