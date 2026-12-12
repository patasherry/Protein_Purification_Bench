// quick: ^activity assays
// 2226 assay fits: lmSolve and invertSmallMat used an unscaled absolute pivot threshold, so Vmax ≈ 2e-6 U/mL with Km ≈ 1000 µM gave SE = null
// and printed 0.0000 (#2226). With equilibration, SEs and relative SEs match a 1e6× rescaled dataset. Synthetic data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2226_assay_small_scale_se');
  const S = [100, 250, 500, 1000, 2000, 5000], jitter = [1.0, 1.02, 0.98, 1.015, 0.985, 1.01];
  const pasteKin = async (p, h, scale) => {
    const csv = 'Substrate (uM),Rate,Unit\n' + S.map((s, i) => `${s},${(2e-6*scale*s/(1000 + s)*jitter[i]).toExponential(6)},U/mL`).join('\n');
    await p.click('#assayPasteToggle'); await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(400);
  };
  const parsePair = txt => {
    const m = txt.match(/([-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?)\s*±\s*([-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?)/i);
    return m ? {val: +m[1], se: +m[2]} : null;
  };
  await T.t('small-scale-se', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await pasteKin(p, h, 1);
      const cardSmall = p.locator('#assayPanel .assay-card').first();
      const vmaxSmallTxt = ((await cardSmall.locator('.af-vmax').textContent().catch(() => '')) || '').trim();
      const kmSmallTxt = ((await cardSmall.locator('.af-km').textContent().catch(() => '')) || '').trim();
      const vpSmall = parsePair(vmaxSmallTxt), kpSmall = parsePair(kmSmallTxt);
      T.check('small-scale.vmax-and-se-shown', !!(vpSmall && vpSmall.val > 1e-6 && vpSmall.val < 3e-6 && vpSmall.se > 0 && /95% CI/.test(vmaxSmallTxt) && !/95% CI 0\.0000/.test(vmaxSmallTxt)), vmaxSmallTxt);
      T.check('small-scale.km-and-se-shown', !!(kpSmall && kpSmall.val > 500 && kpSmall.val < 1500 && kpSmall.se > 0), kmSmallTxt);

      await p.click('#assayAdd'); await h.wait(200);
      await pasteKin(p, h, 1e6);
      const cardBig = p.locator('#assayPanel .assay-card').nth(1);
      const vmaxBigTxt = ((await cardBig.locator('.af-vmax').textContent().catch(() => '')) || '').trim();
      const kmBigTxt = ((await cardBig.locator('.af-km').textContent().catch(() => '')) || '').trim();
      const vpBig = parsePair(vmaxBigTxt), kpBig = parsePair(kmBigTxt);
      const relMatch = !!(vpSmall && vpBig && kpSmall && kpBig &&
        Math.abs(vpSmall.se/vpSmall.val - vpBig.se/vpBig.val) < 0.02*(vpBig.se/vpBig.val) + 1e-4 &&
        Math.abs(kpSmall.se/kpSmall.val - kpBig.se/kpBig.val) < 0.02*(kpBig.se/kpBig.val) + 1e-4);
      T.check('small-scale.relative-se-matches-rescaled', relMatch, JSON.stringify({vpSmall, vpBig, kpSmall, kpBig}));
      T.check('small-scale.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });
  T.done();
})();
