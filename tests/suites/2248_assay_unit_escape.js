// 2248 assay card: the substrate concentration unit comes from the project file, so a shared file can carry markup in it. The fit line on the
// kinetics card must show it as text, never as HTML (#2248). Synthetic Michaelis-Menten data imported as a project JSON. UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2248_assay_unit_escape');
  await T.t('unit-markup', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      const bad = '<img src=x data-xss="2248" onerror="window.__xss2248=1">';
      const S = [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5];
      const proj = {app: 'HPLC Figure Bench', version: 1, cur: 'workflow', runs: [], traces: [], gels: [], nanodrop: [], prep: {on: true, name: 'Synthetic Enzyme'},
        assays: [{id: 'k1', name: 'Unit markup', mode: 'kinetics', fit: {model: 'mm', weight: 'none'},
          entries: S.map(s => ({conc: s, concUnit: bad, rawVals: [+(120*s/(0.25 + s)).toFixed(4)], rawUnit: 'uM/min', dil: 1, series: ''}))}]};
      await p.setInputFiles('#projFile', {name: 'unit_markup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(proj))});
      await h.wait(1200);
      const card = p.locator('#assayPanel .assay-card').first();
      if (!(await card.count())) { const ob = p.locator('#assayOpenBtn'); if (await ob.isVisible().catch(() => false)) { await ob.click(); await h.wait(300); } }
      const km = (await card.locator('.af-km').textContent().catch(() => '')) || '';
      const injected = await p.evaluate(() => document.querySelectorAll('img[data-xss="2248"]').length);
      const ran = await p.evaluate(() => !!window.__xss2248);
      T.check('card.km-present', /Km [\d.]+/.test(km), km);
      T.check('card.no-injected-element', injected === 0, `img elements injected: ${injected}`);
      T.check('card.no-script-ran', !ran, 'onerror handler ran');
      T.check('card.unit-shown-as-text', km.includes('<img'), km);
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });
  T.done();
})();
