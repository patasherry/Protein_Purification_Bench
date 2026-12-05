// 2045 assay negative rates: falling-signal rates (NADH consumed), exported negative by plate readers, are fitted by their size with a note,
// and a runaway fit (Km far beyond the highest [S], or R² below 0) is refused with a reason instead of printing Km = 1.5e+21 (#2045). UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2045_assay_negative_rates');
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

  const S = [2.5, 5, 10, 20, 50, 100, 250, 500];
  await T.t('negative', async () => {
    const csv = 'Substrate (uM),Rate\n' + S.map(s => `${s},${(-0.06*s/(15 + s)).toFixed(5)}`).join('\n');
    const r = await assayCase(csv);
    try {
      const km = +((r.fit.match(/Km ([\d.]+)/) || [])[1]);
      T.check('negative.no-runaway', !/e\+/.test(r.fit) && km > 12 && km < 18, r.fit);
      T.check('negative.note-shown', /Rates are negative/.test(r.fit), r.fit);
      T.check('negative.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });
  /* a straight line with no saturation: Km runs away, so no fit is printed and the card says why */
  await T.t('runaway', async () => {
    const r = await assayCase('Substrate (mM),Rate\n1,0.010\n2,0.020\n3,0.030\n4,0.040\n5,0.050');
    try {
      T.check('runaway.refused-with-reason', !/e\+/.test(r.fit) && !/Vmax/.test(r.fit) && /No fit/.test(r.fit) && !/Steady-state kinetics[^\n]*e\+/.test(r.methods), JSON.stringify({fit: r.fit, res: (r.methods.match(/Steady-state kinetics[^\n]*/) || [''])[0]}));
    } finally { await r.close(); }
  });
  T.done();
})();
