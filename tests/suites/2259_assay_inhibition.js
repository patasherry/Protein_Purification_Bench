// quick: ^activity assays
// 2259 competitive inhibition: a synthetic global fit reports Ki within 5% through the kinetics card UI.
// The competitive equation is v = Vmax[S]/(Km(1 + [I]/Ki) + [S]).
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2259_assay_inhibition');
  await T.t('competitive-ki', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      const S = [0.1, 0.25, 0.5, 1, 2], I = [0, 0.1, 0.3, 1], Vmax = 100, Km = 0.5, Ki = 0.2;
      const entries = I.flatMap(i => S.map(s => ({conc: s, inhibConc: i, concUnit: 'mM', rawVals: [+(Vmax*s/(Km*(1 + i/Ki) + s)).toFixed(8)], rawUnit: 'U/mL', dil: 1})));
      await p.locator('#projFile').setInputFiles({
        name: 'competitive_2259.json', mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({app: 'Protein Purification Bench', version: 1, schemaVersion: 1, name: 'Competitive 2259', opt: {protKda: 50}, prep: {on: true, name: 'Competitive 2259'}, runs: [], traces: [], gels: [], ndSamples: [], assays: [{id: 'a1', name: 'Competitive inhibition', mode: 'kinetics', entries, fit: {model: 'compInhib', inhibUnit: 'mM'}}]}))
      });
      await h.wait(500);
      await h.step('assay:a1');
      const fit = (await p.locator('#assayPanel .assay-fit').textContent()).replace(/\s+/g, ' ').trim();
      const m = fit.match(/Ki\s+([0-9.eE+-]+)/), got = m ? Number(m[1]) : NaN;
      T.check('competitive.model-shown', await p.locator('[data-af="model"]').inputValue() === 'compInhib', fit);
      T.check('competitive.ki-within-5pct', isFinite(got) && Math.abs(got - Ki)/Ki < 0.05, `${fit} (Ki=${got})`);
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });
  T.done();
})();
