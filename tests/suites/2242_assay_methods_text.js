// 2242 assay Methods/Results text: falling SA, no U/mg vs U/mL comparison, no 0.00 U/mL when only total U is known,
// custom unitDef without 16.67 nkat, fit SE label, [E]/active sites, error-bar definition, |rate| flip, and pHTemp (#2242).
// Synthetic assay data, UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2242_assay_methods_text');
  const loadProj = async (p, h, name, data) => {
    await p.locator('#projFile').setInputFiles({
      name,
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(Object.assign({
        app: 'Protein Purification Bench', version: 1, schemaVersion: 1, name,
        opt: {protKda: 50}, prep: {on: true, name}, runs: [], traces: [], gels: [], ndSamples: [], assays: []
      }, data)))
    });
    await h.wait(450);
    await h.step('figure');
    return await h.methods();
  };

  await T.t('steps-wording-and-custom-unit', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(12000);
    try {
      const m1 = await loadProj(p, h, 'm2242_steps.json', {
        assays: [
          {
            id: 's_fall', name: 'Falling SA', mode: 'steps',
            protocol: {substrate: 'ONPG', buffer: '50 mM Tris', pH: 7.5, pHTemp: 22, tempC: 37, unitDef: '1 nmol pNP/min'},
            entries: [
              {name: 'Lysate', volMl: 10, protMgMl: 2, rawVals: [10, 10], rawUnit: 'U/mL'},
              {name: 'SEC', volMl: 5, protMgMl: 4, rawVals: [4, 4], rawUnit: 'U/mL'}
            ]
          },
          {
            id: 's_totu', name: 'Total U Only', mode: 'steps',
            protocol: {substrate: 'ATP', buffer: '20 mM HEPES', pH: 7.4, tempC: 25},
            entries: [
              {name: 'Lysate', rawVals: [100], rawUnit: 'U'},
              {name: 'Pool', rawVals: [60], rawUnit: 'U'}
            ]
          },
          {
            id: 's_mix', name: 'Mixed Step Units', mode: 'steps',
            protocol: {substrate: 'NADH', buffer: '20 mM Tris', pH: 8.0, tempC: 25},
            entries: [
              {name: 'Lysate', rawVals: [5], rawUnit: 'U/mL'},
              {name: 'SEC', rawVals: [12], rawUnit: 'U/mg'}
            ]
          }
        ]
      });
      T.check('falling-sa-says-decreased', /Specific activity \(Falling SA\) decreased from 5\.00 U\/mg/.test(m1), m1);
      T.check('custom-unitdef-no-1667-nkat', /One unit \(U\) was defined as 1 nmol pNP\/min\./.test(m1) && !/1 nmol pNP\/min \(16\.67 nkat\)/.test(m1), m1);
      T.check('phtemp-reported', /pH 7\.5 \(measured at 22 °C\)/.test(m1), m1);
      T.check('total-u-only-no-zero-upml', !/0\.00 U\/mL/.test(m1) && /Total activity \(Total U Only\) decreased from 100\.00 U total/.test(m1), m1);
      T.check('mixed-units-not-compared', !/from 5\.00 U\/mL.*to 12\.00 U\/mg/.test(m1) && /5\.00 U\/mL in lysate and 12\.00 U\/mg in sec/i.test(m1), m1);
      T.check('errorbar-def-in-methods', /Plotted error bars show mean ± SD\./.test(m1), m1);
      T.check('steps-no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('kinetics-strenda-items', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(12000);
    try {
      const S = [0.1, 0.25, 0.5, 1.0, 2.5, 5.0];
      const noise = [1.01, 0.99, 1.02, 0.98, 1.01, 0.99];
      const m2 = await loadProj(p, h, 'm2242_kin.json', {
        assays: [{
          id: 'k_neg', name: 'NADH coupled', mode: 'kinetics',
          protocol: {substrate: 'NADH', buffer: '50 mM Tris', pH: 7.5, tempC: 25},
          fit: {model: 'mm', weight: 'none', enzConc_uM: 0.25, activeSitesPerMol: 2},
          display: {visible: true, placement: 'panel', showErr: 'sem'},
          entries: S.map((s, i) => ({
            conc: s, concUnit: 'mM',
            rawVals: [-(10 * s / (0.5 + s) * noise[i]), -(10 * s / (0.5 + s) * noise[(i + 1) % 6])],
            rawUnit: 'U/mL'
          }))
        }]
      });
      T.check('results-se-labelled', /± fit SE/.test(m2), m2);
      T.check('methods-enz-and-active-sites', /\[E\] = 0\.25 µM/.test(m2) && /2 active sites per molecule/.test(m2), m2);
      T.check('methods-errorbar-sem', /Plotted error bars show mean ± SEM\./.test(m2), m2);
      T.check('methods-negative-rate-flip', /\|rate\|/.test(m2), m2);
      T.check('kinetics-no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });
  T.done();
})();
