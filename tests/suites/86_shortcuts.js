// 86 shortcuts (#2177): the ? key or button opens the list of keys, and typing ? in a field still types it.
// Synthetic data. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('86_shortcuts'), {p, errs, close, ctx} = await open(), h = H(p); p.setDefaultTimeout(8000);
  const blur = () => p.evaluate(() => document.activeElement && document.activeElement.blur());
  const rows = async () => (await h.peakTable()).filter(r => /^P\d/.test(r[0])).length;
  const shown = q => (q || p).evaluate(() => { const d = document.querySelector('#keysModal'); return !!d && d.open && d.getClientRects().length > 0; });
  await T.t('home', async () => {
    await blur(); await p.keyboard.press('Shift+Slash'); await p.keyboard.press('?'); await h.wait(200); T.check('question_mark_opens', await shown());
    T.check('lists_undo', /Ctrl\+Z/.test(await p.textContent('#keysModal').catch(() => '')));
    await p.keyboard.press('Escape'); await h.wait(200); T.check('escape_closes', !(await shown()));
    await p.click('#npName'); await p.keyboard.type('Why?'); T.check('field_keeps_question_mark', await p.inputValue('#npName') === 'Why?' && !(await shown()), await p.inputValue('#npName'));
  });
  await T.t('project', async () => {
    await h.newProject('Keys'); await p.click('#keysBtn', {timeout: 3000}); await h.wait(200); T.check('button_opens_in_a_project', await shown());
    await p.click('#keysClose'); await h.wait(200); T.check('done_closes', !(await shown()));
  });
  await T.t('phone', async () => { const m = await open({width: 390, height: 800}); try { await H(m.p).newProject('Phone keys'); await m.p.click('#keysBtn', {timeout: 3000}); await m.p.waitForTimeout(200);
    const b = await m.p.$eval('#keysModal', e => { const r = e.getBoundingClientRect(); return {l: r.left, r: r.right, s: e.scrollWidth - e.clientWidth}; });
    T.check('phone_fits', b.l >= 0 && b.r <= 390 && b.s <= 1 && !(await H(m.p).hScroll()), JSON.stringify(b)); } finally { await m.close(); } });
  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
