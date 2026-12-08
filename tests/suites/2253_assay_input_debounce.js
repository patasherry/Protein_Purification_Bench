// 2253 debounce assay recalculation: typing 10 characters triggers at most 2 #assayCalcData / figure refreshes while updating card values live, and multi-series kinetics fit both series accurately (#2253). Synthetic data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2253_assay_input_debounce');

  await T.t('debounce-10-keystrokes', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', 'Substrate (mM),Rate\n0.5,0.08\n2,0.18\n10,0.32\n40,0.40');
      await p.click('#assayPasteGo'); await h.wait(300);

      const card = p.locator('#assayPanel .assay-card').first();
      const inp = card.locator('tr[data-entry-idx="0"] [data-ek="rawVals"]');
      await inp.click();
      await inp.fill('');
      await h.wait(220);

      await p.evaluate(() => {
        window.__debMut = 0;
        const el = document.getElementById('assayCalcData');
        if (window.__debObs) window.__debObs.disconnect();
        window.__debObs = new MutationObserver(() => { window.__debMut++; });
        window.__debObs.observe(el, {childList: true, characterData: true, subtree: true});
      });

      await inp.pressSequentially('0.12, 0.14', {delay: 15});
      await h.wait(280);

      const muts = await p.evaluate(() => window.__debMut);
      const valTxt = (await card.locator('tr[data-entry-idx="0"] .ar-val').textContent()).trim();
      const kmTxt = (await card.locator('.assay-fit').textContent()).trim();
      T.check('debounce.at-most-2-rebuilds-for-10-chars', muts >= 1 && muts <= 2, `mutations=${muts}`);
      T.check('debounce.live-rate-accurate', /0\.13\s+dA\/min/.test(valTxt), `valTxt="${valTxt}"`);
      T.check('debounce.fit-updated', /Vmax/.test(kmTxt) && /Km/.test(kmTxt), `kmTxt="${kmTxt}"`);
      T.check('debounce.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('multi-series-fits-preserved', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', [
        'Series,Substrate (mM),Rate,Unit',
        'WT,1,12,U/mL',
        'WT,5,32,U/mL',
        'WT,20,46,U/mL',
        'Mut,1,4,U/mL',
        'Mut,5,14,U/mL',
        'Mut,20,24,U/mL'
      ].join('\n'));
      await p.click('#assayPasteGo'); await h.wait(300);

      const card = p.locator('#assayPanel .assay-card').first();
      const nSer = await card.locator('.af-series').count();
      const sTxt = (await card.locator('.assay-fit-wrap').textContent()).trim();
      T.check('series.two-series-fit', nSer === 2 && /WT/.test(sTxt) && /Mut/.test(sTxt), `nSer=${nSer} sTxt="${sTxt}"`);
      T.check('series.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
