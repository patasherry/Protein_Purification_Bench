// 82 redo (#2173): what Ctrl+Z undoes, Ctrl+Y, Ctrl+Shift+Z and the Redo button do again, and the buttons say what they will do.
// Synthetic data. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('82_redo'), {p, errs, close, ctx} = await open(), h = H(p); p.setDefaultTimeout(8000);
  const blur = () => p.evaluate(() => document.activeElement && document.activeElement.blur());
  const rows = async () => (await h.peakTable()).filter(r => /^P\d/.test(r[0])).length;
  const key = async k => { await blur(); await p.keyboard.press(k); await h.wait(300); };
  await T.t('redo', async () => {
    await h.newProject('Redo'); await h.addRun(src('his')); await p.click('#intAuto'); await h.wait(500);
    T.check('undo_button_is_on', await p.isEnabled('#undoBtn') && !(await p.isEnabled('#redoBtn')));
    await p.click('#intClear'); await h.wait(300);
    await key('Control+z'); T.check('undo_brings_region_back', await rows() === 1, 'rows ' + await rows());
    await key('Control+y'); T.check('ctrl_y_redoes', await rows() === 0, 'rows ' + await rows());
    await key('Control+z'); await key('Control+Shift+z'); T.check('ctrl_shift_z_redoes', await rows() === 0, 'rows ' + await rows());
    await p.click('#undoBtn'); await h.wait(300); T.check('undo_button', await rows() === 1, 'rows ' + await rows());
    T.check('redo_button_names_the_change', /clear regions/.test(await p.getAttribute('#redoBtn', 'title')), await p.getAttribute('#redoBtn', 'title'));
    await p.click('#undoBtn'); await h.wait(300); T.check('second_undo', await rows() === 0, 'rows ' + await rows());
    await p.click('#redoBtn'); await h.wait(300); T.check('redo_detection', await rows() === 1, 'rows ' + await rows());
    await p.click('#redoBtn'); await h.wait(300); T.check('redo_clear', await rows() === 0 && !(await p.isEnabled('#redoBtn')), 'rows ' + await rows());
    await p.click('#undoBtn'); await h.wait(300);
    await p.locator('#intTable [data-rk=b]').first().fill('23'); await p.locator('#intTable [data-rk=b]').first().blur(); await h.wait(300);
    T.check('new_change_empties_redo', !(await p.isEnabled('#redoBtn')));
    await p.click('#undoBtn'); await h.wait(300); const back = await p.locator('#intTable [data-rk=b]').first().inputValue();
    await p.click('#redoBtn'); await h.wait(300); const again = await p.locator('#intTable [data-rk=b]').first().inputValue();
    T.check('edited_end_undone_and_redone', +back !== 23 && +again === 23, `${back} then ${again}`);
  });
  await T.t('panel', async () => {
    await h.step('figure'); await h.wait(500);
    const s = await p.$eval('#paper svg', e => { const r = e.getBoundingClientRect(); return {x: r.x + r.width/2, y: r.y + r.height/2}; });
    const vb = () => p.$eval('#paper svg', e => e.innerHTML.length + ':' + e.getAttribute('viewBox') + ':' + e.querySelector('text').getBoundingClientRect().x.toFixed(1));
    await p.mouse.click(s.x, s.y); await h.wait(400); await blur(); const a = await vb();
    for (let i = 0; i < 4; i++) await p.keyboard.press('Shift+ArrowRight'); await h.wait(400); const b = await vb();
    await key('Control+z'); const c = await vb(); await key('Control+y'); const d = await vb();
    T.check('panel_nudge_undone_and_redone', a !== b && c === a && d === b, [a, b, c, d].join(' | '));
  });
  await T.t('project_change', async () => {
    await key('Control+z'); await p.click('#homeBtn'); await p.waitForSelector('#npName'); await h.newProject('Other');
    T.check('other_project_starts_empty', !(await p.isEnabled('#undoBtn')) && !(await p.isEnabled('#redoBtn')));
  });
  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
