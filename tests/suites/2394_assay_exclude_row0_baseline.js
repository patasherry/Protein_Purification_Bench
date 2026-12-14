// 2394 excluding row 0 of a steps assay advances the fold/yield baseline to the first non-excluded row (with the non-first-step baseline warning) instead of wiping Fold and Yield (%) to n.d. (#2394).
// quick: ^activity assays: calculation engine$
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2394_assay_exclude_row0_baseline');

  await T.t('exclude-row0-rebaselines-to-row1-and-uncheck-restores', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      const csv = [
        'Step,Volume (mL),Total Protein (mg),Total Activity (U)',
        'Culture broth,100.0,200.0,400.0',
        'IMAC pool,10.0,10.0,200.0',
        'SEC purified,2.0,1.0,100.0'
      ].join('\n');
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', csv);
      await p.click('#assayPasteGo'); await h.wait(400);

      const card = p.locator('#assayPanel .assay-card').first();
      const readRows = () => card.locator('.assay-tbl tr[data-entry-idx]').evaluateAll(rs => rs.map(r => ({
        fold: (r.querySelector('.as-fold') || {}).textContent?.trim() || '',
        yld: (r.querySelector('.as-yld') || {}).textContent?.trim() || ''
      })));

      /* Exclude row 0 (Culture broth): IMAC pool (SA = 20, Total = 200) becomes 1.00× / 100.00%, SEC (SA = 100, Total = 100) becomes 5.00× / 50.00% */
      const cb0 = card.locator('tr[data-entry-idx="0"] input[type="checkbox"][data-ek="excluded"]');
      await cb0.check(); await h.wait(300);
      const after = await readRows();
      const warns = (await card.locator('.assay-warns').textContent().catch(() => '')).trim();

      T.check('excl0.row1-becomes-baseline', after[1] && after[1].fold === '1.00×' && after[1].yld === '100.00%', JSON.stringify(after));
      T.check('excl0.row2-computes-fold-and-yield', after[2] && after[2].fold === '5.00×' && after[2].yld === '50.00%', JSON.stringify(after));
      T.check('excl0.warns-non-first-step-not-missing-prot', /baseline is not the first step/i.test(warns) && !/lacks specific activity/i.test(warns), warns);

      await cb0.uncheck(); await h.wait(300);
      const restored = await readRows();
      T.check('excl0.uncheck-restores-row0-baseline', restored[0].fold === '1.00×' && restored[2].fold === '50.00×' && restored[2].yld === '25.00%', JSON.stringify(restored));
      T.check('excl0.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
