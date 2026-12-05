// 2042 assay substrate unit: a "(uM)" header gives µM substrate concentrations, so Km is reported in µM and kcat/Km uses µM (#2042).
// ICEKAT-like synthetic slopes in µM/min, [E] = 0.005 µM: Km about 20 µM, kcat/Km about 3.6e6 M⁻¹ s⁻¹. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2042_assay_conc_unit');
  /* paste a kinetics table into a new assay (Quick mode with a run loaded), fill protocol (data-ap) and fit (data-af) fields, and read the card back */
  const assayCase = async (csv, ap = {}, af = {}) => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200); await p.click('#assayPasteToggle'); await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(400);
      const card = p.locator('#assayPanel .assay-card').first();
      const fill = async (sel, v) => { const l = card.locator(sel); await l.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } }); await l.fill(String(v)); await l.dispatchEvent('input'); await h.wait(120); };
      for (const [k, v] of Object.entries(ap)) await fill(`[data-ap="${k}"]`, v);
      for (const [k, v] of Object.entries(af)) await fill(`[data-af="${k}"]`, v);
      await h.wait(300);
      const fit = (await card.locator('.assay-fit').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
      const rates = await card.locator('.assay-tbl tr').evaluateAll(rs => rs.slice(1).map(r => [...r.cells].map(c => (c.querySelector('input') ? c.querySelector('input').value : c.textContent).trim())));
      const warn = (await card.textContent()).replace(/\s+/g, ' ');
      await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(300);
      const methods = await h.methods().catch(() => '');
      return {p, h, card, fit, rates, warn, methods, errs, close};
    } catch (e) { await close(); throw e; }
  };

  const CSV = 'Substrate (uM),Rate,Unit\n2.5,2.17,uM/min\n5,4.0,uM/min\n10,7.3,uM/min\n20,11.0,uM/min\n50,15.5,uM/min\n100,18.0,uM/min\n500,20.41,uM/min';
  await T.t('um-header', async () => {
    const r = await assayCase(CSV, {}, {enzConc_uM: 0.005});
    try {
      const res = (r.methods.match(/Steady-state kinetics[^\n]*/) || [''])[0], kk = (res.match(/kcat\/Km = ([\d.e+]+)/) || [])[1];
      T.check('um-header.results-km-in-um', /Km = [\d.]+ ± [\d.]+ (µM|uM)/.test(res), res);
      T.check('um-header.kcat-km-in-range', +kk >= 1e6 && +kk <= 1e7, res);
      T.check('um-header.card-km-unit', /Km [\d.]+ ± [\d.]+ (µM|uM)/.test(r.fit), r.fit);
      /* the [S] unit select rewrites every entry: mM makes kcat/Km 1000 times lower, as on main for this table */
      await r.card.locator('select[data-sunit]').selectOption('mM'); await r.h.wait(400);
      const fit2 = (await r.p.locator('#assayPanel .assay-card .assay-fit').first().textContent()).replace(/\s+/g, ' ');
      T.check('um-header.unit-select-applies', /Km [\d.]+ ± [\d.]+ mM/.test(fit2) && /kcat\/Km 3[56]\d\d\b/.test(fit2), fit2);
      T.check('um-header.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });
  T.done();
})();
