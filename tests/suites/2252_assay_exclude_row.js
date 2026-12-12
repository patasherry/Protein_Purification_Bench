// 2252 assay exclude row: a per-row exclude checkbox lets the user drop a replicate row from the fit (n decreases on the card / Results)
// and greys out the excluded row (#2252). Synthetic Michaelis-Menten rates in µM/min, UI and DOM only.
// quick: ^activity assays
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2252_assay_exclude_row');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
    await p.locator('#assayOpenBtn').click(); await h.wait(200);
    const S = [0.2, 0.5, 1, 2, 5];
    const csv = 'Substrate (uM),Rate,Unit\n' + S.map(s => `${s},${(50*s/(1 + s)).toFixed(6)},uM/min`).join('\n');
    await p.click('#assayPasteToggle'); await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(400);
    const card = p.locator('#assayPanel .assay-card').first();
    await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(200);

    await T.t('exclude-drops-from-fit', async () => {
      const mBefore = await h.methods().catch(() => '');
      const nBefore = (mBefore.match(/95% confidence intervals \(n = (\d+), df = \d+\)/) || [])[1];
      const warnBefore = (await card.locator('.af-warn').textContent().catch(() => '')).trim();
      T.check('before.n-is-5', nBefore === '5' && !/Fewer than 5/.test(warnBefore), `n=${nBefore} warn=${warnBefore}`);

      const row0 = card.locator('tr[data-entry-idx="0"]');
      const cb = row0.locator('input[type="checkbox"][data-ek="excluded"]');
      const hasCb = await cb.count();
      T.check('exclude.checkbox-present', hasCb === 1 && !(await cb.isChecked()), `count=${hasCb}`);

      await cb.check();
      await h.wait(400);

      const mAfter = await h.methods().catch(() => '');
      const nAfter = (mAfter.match(/95% confidence intervals \(n = (\d+), df = \d+\)/) || [])[1];
      const warnAfter = (await card.locator('.af-warn').textContent().catch(() => '')).trim();
      T.check('after.n-decreases-on-card', nAfter === '4' && /Fewer than 5 distinct \[S\] \(4\)/.test(warnAfter), `n=${nAfter} warn=${warnAfter}`);

      const opacity = await row0.evaluate(tr => parseFloat(getComputedStyle(tr).opacity));
      T.check('after.row-greyed-out', opacity < 0.8 && await row0.locator('input[type="checkbox"][data-ek="excluded"]').isChecked(), `opacity=${opacity}`);

      await card.locator('tr[data-entry-idx="0"] input[type="checkbox"][data-ek="excluded"]').uncheck();
      await h.wait(400);
      const mRestored = await h.methods().catch(() => '');
      const nRestored = (mRestored.match(/95% confidence intervals \(n = (\d+), df = \d+\)/) || [])[1];
      T.check('after.uncheck-restores-n', nRestored === '5', `n=${nRestored}`);
    });
    T.check('no-page-errors', !errs.length, errs.join(' | '));
  } finally { await close(); }
  T.done();
})();
