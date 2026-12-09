// 2239 assay fits mixed units: warn on the kinetics card when rows with different rate units are fitted together (#2239).
// Synthetic Michaelis-Menten kinetics data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2239_assay_mixed_units');
  const pasteKinetics = async (csv) => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', csv);
      await p.click('#assayPasteGo'); await h.wait(400);
      const warn = (await p.locator('#assayPanel .assay-card .af-warn').first().textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
      return {warn, errs, close};
    } catch (e) { await close(); throw e; }
  };

  await T.t('mixed-units-warns', async () => {
    const S = [0.2, 0.5, 1.0, 2.0, 5.0];
    const csv = 'Substrate (mM),Rate,Unit\n' + S.map((s, i) => `${s},${(10 * s / (1 + s)).toFixed(4)},${i === 0 ? 'dA/min' : 'U/mL'}`).join('\n');
    const r = await pasteKinetics(csv);
    try {
      T.check('mixed.shows-warning', /Mixed rate units/i.test(r.warn), r.warn);
      T.check('mixed.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });

  await T.t('uniform-units-quiet', async () => {
    const S = [0.2, 0.5, 1.0, 2.0, 5.0];
    const csv = 'Substrate (mM),Rate,Unit\n' + S.map(s => `${s},${(10 * s / (1 + s)).toFixed(4)},U/mL`).join('\n');
    const r = await pasteKinetics(csv);
    try {
      T.check('uniform.no-mixed-warning', !/Mixed rate units/i.test(r.warn), r.warn);
      T.check('uniform.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });
  T.done();
})();
