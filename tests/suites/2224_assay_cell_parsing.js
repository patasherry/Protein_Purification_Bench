// 2224 assay number-cell parsing:
// 1. Single-space replicate list ('0.12 0.13') parses into two numbers with mean 0.125 (1.25 at DF 10), not 'n.d.'.
// 2. Tab-separated paste with decimal commas ('0,12', '1,234') uses one convention per file and imports 0.12 and 1.234.
// 3. Header-less paste skips saturated cells ('>3.5', '3.5*') instead of importing 3.5.
// 4. Unicode minus (U+2212, '−0.012') is parsed as -0.012 instead of rejected as 'n.d.'.
// Synthetic data, UI and DOM only (#2224).
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2224_assay_cell_parsing');
  const openQuick = async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
    await p.locator('#assayOpenBtn').click(); await h.wait(200);
    return {p, h, errs, close};
  };

  await T.t('single-space-replicates', async () => {
    const {p, h, errs, close} = await openQuick();
    try {
      const card = p.locator('#assayPanel .assay-card').first();
      await card.locator('[data-ak="mode"]').selectOption('steps'); await h.wait(200);
      await card.locator('[data-entry-add]').click(); await h.wait(200);
      const row = card.locator('tr[data-entry-idx="0"]');
      await row.locator('[data-ek="rawUnit"]').selectOption('U/mL'); await h.wait(150);
      await row.locator('[data-ek="dil"]').fill('10'); await row.locator('[data-ek="dil"]').dispatchEvent('input'); await h.wait(100);
      await row.locator('[data-ek="rawVals"]').fill('0.12 0.13'); await row.locator('[data-ek="rawVals"]').dispatchEvent('input'); await h.wait(250);
      const upml = (await row.locator('.as-upml').textContent()).trim();
      T.check('replicates.single-space-mean-0.125', upml === '1.25', `upml="${upml}"`);
      T.check('replicates.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('tsv-decimal-comma', async () => {
    const {p, h, errs, close} = await openQuick();
    try {
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', '0,5\t0,12\t1,234\n1,0\t0,22\t1,456');
      await p.click('#assayPasteGo'); await h.wait(400);
      const card = p.locator('#assayPanel .assay-card').first(), nRows = await card.locator('tr[data-entry-idx]').count();
      const row0 = nRows > 0 ? await card.locator('tr[data-entry-idx="0"]').evaluate(tr => [...tr.querySelectorAll('input')].slice(0, 2).map(i => i.value)) : [];
      const row1 = nRows > 1 ? await card.locator('tr[data-entry-idx="1"]').evaluate(tr => [...tr.querySelectorAll('input')].slice(0, 2).map(i => i.value)) : [];
      T.check('tsv.decimal-comma-0.12-and-1.234', row0[0] === '0.5' && row0[1] === '0.12, 1.234' && row1[0] === '1' && row1[1] === '0.22, 1.456', JSON.stringify({nRows, row0, row1}));
      T.check('tsv.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('headerless-saturated-cells', async () => {
    const {p, h, errs, close} = await openQuick();
    try {
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', '0.5,0.12,>3.5\n1.0,0.22,3.5*\n2.0,0.32,0.34');
      await p.click('#assayPasteGo'); await h.wait(400);
      const card = p.locator('#assayPanel .assay-card').first();
      const rep0 = await card.locator('tr[data-entry-idx="0"] [data-ek="rawVals"]').inputValue();
      const rep1 = await card.locator('tr[data-entry-idx="1"] [data-ek="rawVals"]').inputValue();
      const rate0 = (await card.locator('tr[data-entry-idx="0"] .ar-val').textContent()).trim();
      const toastTxt = (await h.toasts()).join(' | ');
      T.check('headerless.skips-saturated', rep0 === '0.12' && rep1 === '0.22' && !rate0.includes('1.8') && /skipped 2 cells/.test(toastTxt), JSON.stringify({rep0, rep1, rate0, toastTxt}));
      T.check('headerless.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('unicode-minus', async () => {
    const {p, h, errs, close} = await openQuick();
    try {
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', 'Step,Rate,Unit\nNeg,−0.120,U/mL\nPos,0.250,U/mL');
      await p.click('#assayPasteGo'); await h.wait(400);
      const card = p.locator('#assayPanel .assay-card').first();
      const negUpml = (await card.locator('tr[data-entry-idx="0"] .as-upml').textContent()).trim();
      const inp = card.locator('tr[data-entry-idx="0"] [data-ek="rawVals"]');
      await inp.fill('\u22120.25'); await inp.dispatchEvent('input'); await h.wait(250);
      const negLive = (await card.locator('tr[data-entry-idx="0"] .as-upml').textContent()).trim();
      T.check('minus.unicode-accepted', negUpml === '-0.12' && negLive === '-0.25', JSON.stringify({negUpml, negLive}));
      T.check('minus.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });
  T.done();
})();
