// 2251 assay import: after an import a toast says how many rows and blanks came in and how many cells were skipped (OVRFLW, >3.5, n.d.),
// so a saturated or masked well is not dropped without notice (#2251). Synthetic data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2251_assay_import_summary');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
    await p.locator('#assayOpenBtn').click(); await h.wait(200);
    await T.t('skipped-cells', async () => {
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', 'Step,Rate 1,Rate 2,Rate 3,Unit\nBlank,0.010,0.012,0.011,U/mL\nLysate,0.50,OVRFLW,0.52,U/mL\nIMAC pool,0.80,0.82,>3.5,U/mL\nSEC pool,0.60,n.d.,0.61,U/mL');
      await p.click('#assayPasteGo'); await h.wait(500);
      const t = (await h.toasts()).join(' | ');
      T.check('summary.counts-skipped', /Imported 3 rows, 3 blanks; skipped 3 cells \(OVRFLW, >3\.5, n\.d\.\)/.test(t), t);
      const rows = await p.locator('#assayPanel .assay-card .assay-tbl tr[data-entry-idx]').count();
      T.check('summary.rows-imported', rows === 3, String(rows));
    });
    T.check('no-page-errors', !errs.length, errs.join(' | '));
  } finally { await close(); }
  T.done();
})();
