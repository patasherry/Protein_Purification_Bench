// 2234 assay import: a short or invalid paste ("0.5,0.1", no header) used to throw 'No numeric columns found' out of the click handler, so
// nothing happened on screen. It must show a toast instead, log no page error, and leave the assay list as it was (#2234). UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2234_assay_import_errors');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
    await p.locator('#assayOpenBtn').click(); await h.wait(200);
    const cards0 = await p.locator('#assayPanel .assay-card').count();
    await T.t('short-paste', async () => {
      const before = (await h.toasts()).join('|');
      await p.click('#assayPasteToggle'); await p.fill('#assayPaste', '0.5,0.1'); await p.click('#assayPasteGo'); await h.wait(500);
      const after = (await h.toasts()).join('|');
      T.check('import.short-paste-toast', after !== before && /assay|read|numeric|column|row/i.test(after), after);
      T.check('import.short-paste-no-error', !errs.length, errs.join(' | '));
      T.check('import.short-paste-kept', (await p.inputValue('#assayPaste')) === '0.5,0.1', 'the pasted text stays so it can be corrected');
      T.check('import.short-paste-no-new-card', (await p.locator('#assayPanel .assay-card').count()) === cards0);
    });
  } finally { await close(); }
  T.done();
})();
