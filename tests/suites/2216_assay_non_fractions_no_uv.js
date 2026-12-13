// 2216 kinetics, profile and steps assays must not read A280 from the open run as protein concentration (#2216).
// Switching mode away from fractions clears runId, and assayEntryMgMl only uses the run/UV branch in fractions mode.
// Synthetic data, UI and DOM only.
// quick: ^figure: shared bits$
// quick: ^activity assays: calculation engine$
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2216_assay_non_fractions_no_uv');

  const svgInfo = async (h) => {
    const b = await h.svgBoxes(await h.exportSvg());
    const texts = b.texts.map(t => t.t.replace(/\s+/g, ' ').trim());
    const numBoxes = b.texts.filter(t => /^-?\d+(?:\.\d+)?$/.test(t.t.trim()));
    const xRowY = numBoxes.length ? Math.max(...numBoxes.map(t => t.y)) : 0;
    const yTickVals = numBoxes.filter(t => t.y < xRowY - 5).map(t => Number(t.t.trim()));
    const yMax = yTickVals.length ? Math.max(...yTickVals) : 0;
    return {texts, yTickVals, yMax, clipped: b.clipped};
  };

  await T.t('kinetics-uses-E-MW-not-run-UV', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(250);
      const card = p.locator('#assayPanel .assay-card').first();
      await card.locator('select[data-ak="mode"]').selectOption('kinetics');
      await h.wait(250);

      /* [E] = 1 µM at ~50 kDa -> 0.05 mg/mL; 10 U/mL -> 200 U/mg.
         At x = 12 (mL in the open HisTrap run), A280 is > 0.5 mAU, which must not override [E]*MW. */
      await p.evaluate(() => { const s = [...document.querySelectorAll('#panel > .grp')].find(g => g.querySelector('#protSeq')); if (s) s.classList.remove('collapsed'); });
      await p.fill('#protSeq', 'ACDEFGHIKLMNPQRSTVY'.repeat(21));
      await p.dispatchEvent('#protSeq', 'input'); await h.wait(120);
      const enz = card.locator('input[data-af="enzConc_uM"]');
      await enz.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });
      await enz.fill('1'); await enz.dispatchEvent('input'); await h.wait(150);

      await card.locator('[data-entry-add]').click(); await h.wait(200);
      const row = card.locator('.assay-tbl tr[data-entry-idx="0"]');
      await row.locator('input[data-ek="conc"]').fill('12');
      await row.locator('input[data-ek="conc"]').dispatchEvent('input');
      await row.locator('input[data-ek="rawVals"]').fill('10');
      await row.locator('input[data-ek="rawVals"]').dispatchEvent('input');
      await row.locator('input[data-ek="rawUnit"]').fill('U/mL');
      await row.locator('input[data-ek="rawUnit"]').dispatchEvent('input');
      await h.wait(200);

      await card.locator('select[data-ad="yUnit"]').selectOption('U/mg');
      await h.wait(250);
      await card.locator('[data-assay-act="view"]').click();
      await h.wait(300);

      const info = await svgInfo(h);
      T.check('kinetics.y-axis-reaches-200', info.yMax >= 200 && info.yMax <= 300, `yMax=${info.yMax}, ticks=${JSON.stringify(info.yTickVals)}`);
      T.check('kinetics.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('steps-clears-runId-and-skips-UV', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(250);
      const card = p.locator('#assayPanel .assay-card').first();
      await card.locator('select[data-ak="mode"]').selectOption('steps');
      await h.wait(250);

      const runSelVal = await card.locator('select[data-ak="runId"]').inputValue();
      T.check('steps.runId-cleared-on-mode-change', runSelVal === '', `expected empty runId, got ${JSON.stringify(runSelVal)}`);

      await card.locator('[data-entry-add]').click(); await h.wait(200);
      const row = card.locator('.assay-tbl tr[data-entry-idx="0"]');
      await row.locator('input[data-ek="rawVals"]').fill('10');
      await row.locator('input[data-ek="rawVals"]').dispatchEvent('input');
      await row.locator('select[data-ek="rawUnit"]').selectOption('U/mL');
      await h.wait(200);
      await card.locator('select[data-ad="yUnit"]').selectOption('U/mg');
      await h.wait(250);
      await card.locator('[data-assay-act="view"]').click();
      await h.wait(300);

      const info = await svgInfo(h);
      T.check('steps.y-axis-at-10-not-UV', info.yMax >= 10 && info.yMax <= 15, `yMax=${info.yMax}, ticks=${JSON.stringify(info.yTickVals)}`);
      T.check('steps.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
