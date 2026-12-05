// 2044 assay [E]: kcat uses [E] as the enzyme concentration in the assay on every unit path (#2044). Synthetic dA/min rates made from
// Michaelis-Menten with Vmax 24.0 µM/min in the well, Km 15.48 µM, ε 6.22 mM⁻¹cm⁻¹, 0.45 cm path, blank 0.006; 0.1 mL reaction, 0.01 mL enzyme,
// [E] 0.05 µM in the well: kcat = 24.0/60/0.05 = 8.0 s⁻¹. The same data in µM/min must give the same kcat. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2044_assay_enzyme_conc');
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

  const kcatOf = fit => +((fit.match(/kcat ([\d.]+) s/) || [])[1]);
  const S = [2.5, 5, 10, 20, 50, 100, 250, 500], Km = 15.48, V = 24.0, k = 6.22*0.45/1000;
  await T.t('beer-lambert', async () => {
    const csv = 'Substrate (uM),Rate,Unit\nBlank,0.006,dA/min\n' + S.map(s => `${s},${(0.006 + V*s/(Km + s)*k).toFixed(5)},dA/min`).join('\n');
    const r = await assayCase(csv, {eps_mM: 6.22, pathCm: 0.45, rxnVolMl: 0.1, enzVolMl: 0.01}, {enzConc_uM: 0.05});
    try {
      T.check('beer-lambert.kcat-8', kcatOf(r.fit) >= 7.5 && kcatOf(r.fit) <= 8.5, r.fit);
      T.check('beer-lambert.label-says-in-assay', /\[E\] in assay \(µM\)/.test(r.warn), r.warn.slice(0, 400));
      T.check('beer-lambert.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });
  await T.t('um-per-min', async () => {
    const csv = 'Substrate (uM),Rate,Unit\n' + S.map(s => `${s},${(V*s/(Km + s)).toFixed(4)},uM/min`).join('\n');
    const r = await assayCase(csv, {}, {enzConc_uM: 0.05});
    try { T.check('um-per-min.kcat-8', kcatOf(r.fit) >= 7.5 && kcatOf(r.fit) <= 8.5, r.fit); } finally { await r.close(); }
  });
  T.done();
})();
