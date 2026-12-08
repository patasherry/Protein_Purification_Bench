// 2249 assay cards accessibility and visible fraction-mismatch warnings (#2249):
// #assayPaste has an aria-label, and fraction labels that do not match the linked run display a visible warning line on initial render and live edit.
// Synthetic run and fractions assay, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2249_assay_frac_warn_a11y');
  await T.t('aria-label-and-visible-frac-warn', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      const aria = await p.locator('#assayPaste').getAttribute('aria-label');
      T.check('paste-box-has-aria-label', !!(aria && aria.trim().length > 0), String(aria));
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', 'Fraction,Rep1,Rep2\nNOPE1,1.2,1.3\nBAD99,2.1,2.2');
      await p.click('#assayPasteGo'); await h.wait(400);
      const card = p.locator('#assayPanel .assay-card').first();
      const warnBox = card.locator('.assay-frac-warns');
      const warnVis = (await warnBox.count()) > 0 && await warnBox.isVisible();
      const warnTxt = warnVis ? (await warnBox.textContent()).trim() : '';
      T.check('render.visible-fraction-mismatch-warning', warnVis && /NOPE1/.test(warnTxt) && /BAD99/.test(warnTxt), warnTxt);
      /* Fixing one unmatched label via live input updates the visible warning line */
      const inp0 = card.locator('tr[data-entry-idx="0"] [data-ek="fracLabel"]');
      await inp0.fill('T3');
      await inp0.dispatchEvent('input');
      await h.wait(250);
      const warnLive = (await warnBox.count()) > 0 ? (await warnBox.textContent()).trim() : '';
      T.check('live.updates-fraction-mismatch-warning', /BAD99/.test(warnLive) && !/NOPE1/.test(warnLive), warnLive);
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });
  T.done();
})();
