// quick: ^activity assays: calculation engine$
// Preserve rate units and dilution on imported fractions and profile activity assays, and inherit rawUnit on [data-entry-add] (#2452). Synthetic data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0640_assay_frac_profile_units');

  await T.t('fractions-and-profile-units-and-dilution', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    p.on('dialog', d => d.accept());
    try {
      await h.newProject('Assay Frac Profile Units 2452');
      await h.addRun(src('his'));
      await h.step('final');
      await p.locator('#assayOpenBtn').click();
      await h.wait(250);

      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', 'Fraction,Volume (mL),Activity (nkat/mL)\nT2,1.0,60\nT3,1.0,120');
      await p.click('#assayPasteGo');
      await h.wait(400);

      const fracCard = p.locator('#assayPanel .assay-card[data-assay-mode="fractions"]');
      const fVals = await fracCard.locator('.assay-tbl tr[data-entry-idx] .ar-val').evaluateAll(els => els.map(e => e.textContent.trim()));
      T.check('fractions.imported-nkat-converted',
        fVals[0] === '3.60 U/mL' && fVals[1] === '7.20 U/mL',
        JSON.stringify(fVals));

      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', 'Group,Condition,Dilution,Activity (mU/mL)\npH,7.5,10,500\npH,8.0,10,800');
      await p.click('#assayPasteGo');
      await h.wait(400);

      const profCard = p.locator('#assayPanel .assay-card[data-assay-mode="profile"]');
      const pVals = await profCard.locator('.assay-tbl tr[data-entry-idx] .ar-val').evaluateAll(els => els.map(e => e.textContent.trim()));
      T.check('profile.imported-mU-and-dilution-converted',
        pVals[0] === '5.00 U/mL' && pVals[1] === '8.00 U/mL',
        JSON.stringify(pVals));

      await fracCard.locator('[data-entry-add]').click();
      await h.wait(200);
      const fRow2 = fracCard.locator('.assay-tbl tr[data-entry-idx="2"]');
      await fRow2.locator('input[data-ek="fracLabel"]').fill('T4');
      await fRow2.locator('input[data-ek="fracLabel"]').dispatchEvent('input');
      await fRow2.locator('input[data-ek="rawVals"]').fill('180');
      await fRow2.locator('input[data-ek="rawVals"]').dispatchEvent('input');
      await h.wait(250);
      const fAdded = (await fRow2.locator('.ar-val').textContent()).trim();
      T.check('fractions.entry-add-inherits-unit', fAdded === '10.80 U/mL', fAdded);

      await profCard.locator('[data-entry-add]').click();
      await h.wait(200);
      const pRow2 = profCard.locator('.assay-tbl tr[data-entry-idx="2"]');
      await pRow2.locator('input[data-ek="xLabel"]').fill('8.5');
      await pRow2.locator('input[data-ek="xLabel"]').dispatchEvent('input');
      await pRow2.locator('input[data-ek="rawVals"]').fill('1500');
      await pRow2.locator('input[data-ek="rawVals"]').dispatchEvent('input');
      await h.wait(250);
      const pAdded = (await pRow2.locator('.ar-val').textContent()).trim();
      T.check('profile.entry-add-inherits-unit-and-dil1', pAdded === '1.50 U/mL', pAdded);

      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
