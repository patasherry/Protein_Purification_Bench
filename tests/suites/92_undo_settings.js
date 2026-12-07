// 92 undo settings (#2200): font size, integration baseline, UV path and pooled fractions can be undone and redone, and a run of quick changes to one
// control is one step. Ctrl+Z works with the focus on a menu. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => { const T = suite('92_undo_settings'), {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000);
  const val = s => p.$eval(s, e => e.value), set = async (s, v) => { await p.$eval(s, (e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }, v); await h.wait(250); };
  const can = id => p.$eval(id, b => !b.disabled), undo = async () => { if (await can('#undoBtn')) await p.click('#undoBtn'); await h.wait(350); }, redo = async () => { if (await can('#redoBtn')) await p.click('#redoBtn'); await h.wait(350); };
  const big = () => p.$$eval('#paper svg text', ts => Math.max(...ts.map(t => parseFloat(getComputedStyle(t).fontSize))));
  try { await T.t('settings', async () => {
    await h.newProject('Undo'); await h.addRun(src('his')); await h.wait(500);
    const size0 = await big();
    for (const [id, s, v] of [['font_size', '#o-fs', '14'], ['baseline', '#o-intBase', 'zero'], ['uv_path', '#o-path', '9']]) {
      const was = await val(s); await set(s, v); const changed = await val(s); await h.wait(1300); await undo(); const back = await val(s); await redo(); const again = await val(s); await undo();
      T.check(`${id}_undo_redo`, changed === v && back === was && again === v && await val(s) === was, JSON.stringify({was, changed, back, again})); }
    T.check('figure_text_size_restored', Math.abs(await big() - size0) < 0.01, `${size0} vs ${await big()}`);
    for (const v of ['9', '10', '11']) await set('#o-fs', v); await undo();
    T.check('quick_changes_are_one_step', await val('#o-fs') === '8', await val('#o-fs'));
  });
  await T.t('pool', async () => { const s = '.trace.run.sel [data-k=shade]'; await h.pool('T3-T6'); await h.wait(1300); await h.pool('T4-T5'); await h.wait(1300);
    const rows = async () => (await h.peakTable()).map(r => r[0]).join('|'); await undo(); const a = await val(s), ta = await rows(); await redo(); const b = await val(s); await undo(); await undo(); const c = await val(s);
    T.check('pool_undo_redo', a === 'T3-T6' && /T3/.test(ta) && b === 'T4-T5' && c === '', JSON.stringify({a, ta, b, c})); });
  await T.t('menu', async () => {
    const q = await open(), p2 = q.p; try { await p2.click('#homeQuick'); await p2.waitForTimeout(800);
    /* the first settings menu in view: pick another choice, then Ctrl+Z with the focus still on it */
    const m = await p2.evaluate(() => { document.querySelectorAll('#panel details').forEach(d => { d.open = true; }); const e = [...document.querySelectorAll('#panel select[data-opt]')].find(x => x.offsetParent && x.options.length > 1); if (!e) return null;
      const was = e.value; e.focus(); e.value = [...e.options].find(o => o.value !== was).value; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); return {id: e.id, was, now: e.value, focus: document.activeElement === e}; });
    await p2.waitForTimeout(400); if (m) await p2.keyboard.press('Control+z'); await p2.waitForTimeout(400); const after = m && await p2.$eval('#' + m.id, e => e.value);
    T.check('ctrl_z_on_a_menu', !!m && m.focus && m.now !== m.was && after === m.was, JSON.stringify({m, after})); } finally { await q.close(); }
  });
  T.check('no_page_errors', !errs.length, errs.join(' | ')); } finally { await close(); }
  T.done();
})();
