// 2049 assay card and Results: units on the fit line (Vmax, Km), a slow kcat (0.004 s⁻¹) keeps its digits instead of "0.00", kcat's SE on
// the card, and 95% confidence intervals with n and df in Results (#2049). Synthetic Michaelis-Menten rates in µM/min, [E] 0.1 µM. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2049_assay_card_units');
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

  const S = [2.5, 5, 10, 20, 50, 100, 250, 500], noise = [1.01, 0.99, 1.02, 0.98, 1.01, 0.99, 1.0, 1.01];
  await T.t('slow-enzyme', async () => {
    const r = await assayCase('Substrate (uM),Rate,Unit\n' + S.map((s, i) => `${s},${(0.024*s/(15 + s)*noise[i]).toFixed(6)},uM/min`).join('\n'), {}, {enzConc_uM: 0.1});
    try {
      T.check('card.slow-kcat-digits', /kcat 0\.00[34]\d* s⁻¹/.test(r.fit) && !/kcat 0\.00 s/.test(r.fit), r.fit);
      T.check('card.units', /Vmax [\d.]+(?: ± [\d.]+)? µM\/min/.test(r.fit) && /Km [\d.]+(?: ± [\d.]+)? (µM|uM)/.test(r.fit), r.fit);
      const mVm = r.fit.match(/Vmax ([\d.]+) ± ([\d.]+) µM\/min \(95% CI ([\d.]+)–([\d.]+)\)/);
      const mKm = r.fit.match(/Km ([\d.]+) ± ([\d.]+) [µu]M \(95% CI ([\d.]+)–([\d.]+)\)/);
      const mKc = r.fit.match(/kcat ([\d.]+) s⁻¹ \(± [\d.]+\) \(95% CI ([\d.]+)–([\d.]+)\)/);
      T.check('card.ci95', !!(mVm && mKm && mKc && +mVm[3] < +mVm[1] && +mVm[1] < +mVm[4] && +mKm[3] < +mKm[1] && +mKm[1] < +mKm[4] && +mKc[2] < +mKc[1] && +mKc[1] < +mKc[3]), r.fit);
      const mDa = r.fit.match(/ΔAICc: MM ([\d.]+), Hill ([\d.]+), Sub-inhib ([\d.]+)/);
      T.check('card.delta-aicc', !!(mDa && Math.min(+mDa[1], +mDa[2], +mDa[3]) === 0), r.fit);
      const res = (r.methods.match(/Steady-state kinetics[^\n]*/) || [''])[0];
      T.check('results.ci', /95% confidence intervals \(n = 8, df = 6\): Km [\d.]+ to [\d.]+/.test(res), res);
      T.check('no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });
  T.done();
})();
