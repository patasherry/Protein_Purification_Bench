// 81 undo scope (#2172): Ctrl+Z never reports undoing a change that belongs to another preparation.
// Synthetic data. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('81_undo_scope'), {p, errs, close, ctx} = await open(), h = H(p); p.setDefaultTimeout(8000);
  const blur = () => p.evaluate(() => document.activeElement && document.activeElement.blur());
  const rows = async () => (await h.peakTable()).filter(r => /^P\d/.test(r[0])).length;
  await T.t('switch', async () => {
    await h.newProject('Undo scope'); await h.addRun(src('his')); await p.click('#intAuto'); await h.wait(500);
    await p.click('#openDirBtn'); await h.wait(300); await p.click('#dirContent [data-dir-type=prep] [data-dir-dup]'); await h.wait(500); await p.click('#projExplorerClose');
    await p.click('#intClear'); await h.wait(300);
    T.check('regions_cleared', await rows() === 0, 'rows ' + await rows());
    await blur(); await p.keyboard.press('Control+z'); await h.wait(300);
    T.check('undo_works_in_its_own_preparation', await rows() === 1, 'rows ' + await rows());
    await p.click('#intClear'); await h.wait(300);
    await p.evaluate(() => document.querySelectorAll('#toast .pill').forEach(x => x.click()));
    await p.click('#openDirBtn'); await h.wait(300); await p.click('#dirContent [data-dir-name$="(Copy)"] [data-dir-open]'); await h.wait(900);
    T.check('copy_is_open', /\(Copy\)/.test(await p.textContent('#projDirCrumbs')), await p.textContent('#projDirCrumbs'));
    await blur(); await p.keyboard.press('Control+z'); await h.wait(400);
    const t = (await h.toasts()).join(' | ');
    T.check('no_false_undo_after_switching', !/Undid/.test(t), t);
  });
  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
