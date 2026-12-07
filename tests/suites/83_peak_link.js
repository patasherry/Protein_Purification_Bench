// 83 peak link (#2174): a peak table row outlines its range on the chromatogram, the chromatogram marks its row, and no saved figure changes.
// Synthetic data. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('83_peak_link'), {p, errs, close, ctx} = await open(), h = H(p); p.setDefaultTimeout(8000);
  const blur = () => p.evaluate(() => document.activeElement && document.activeElement.blur());
  const rows = async () => (await h.peakTable()).filter(r => /^P\d/.test(r[0])).length;
  /* where x (mL) sits on the screen, read from the x axis tick labels, and the middle height of the figure */
  const axis = async () => p.evaluate(() => { const T = [...document.querySelectorAll('#paper svg text')].map(t => ({t: t.textContent.trim(), r: t.getBoundingClientRect()})).filter(x => /^\d+$/.test(x.t)), rowsY = {};
    T.forEach(x => { const k = Math.round(x.r.y/3); (rowsY[k] = rowsY[k] || []).push(x); }); const L = Object.values(rowsY).sort((a, b) => b.length - a.length)[0].sort((a, b) => a.r.x - b.r.x), q = x => x.r.x + x.r.width/2, a = L[0], b = L[L.length - 1];
    const s = document.querySelector('#paper svg').getBoundingClientRect(); return {x0: q(a), v0: +a.t, k: (q(b) - q(a))/(+b.t - +a.t), y: s.y + s.height*0.45, y2: s.y + s.height*0.6}; });
  await T.t('link', async () => {
    await h.newProject('Peak link'); await h.addRun(src('his')); await p.click('#intAuto'); await h.wait(500);
    const ax = await axis(), v = await p.$$eval('#intTable [data-ri]', e => e.map(x => +x.value)), X = u => ax.x0 + (u - ax.v0)*ax.k;
    const svg0 = await h.exportSvg();
    const row = p.locator('#intTable tr', {has: p.locator('[data-ri]')}).first();
    await row.locator('td').first().hover(); await h.wait(150);
    const box = await p.$eval('#peakHi', e => { const r = e.getBoundingClientRect(); return e.hidden ? null : {l: r.left, r: r.right, h: r.height}; }).catch(() => null);
    T.check('row_outlines_its_range', !!box && Math.abs(box.l - X(v[0])) < 4 && Math.abs(box.r - X(v[1])) < 4 && box.h > 80, JSON.stringify({box, want: [X(v[0]), X(v[1])]}));
    T.check('saved_figure_is_unchanged', await h.exportSvg() === svg0);
    await p.mouse.move(X((v[0] + v[1])/2), ax.y); await h.wait(150);
    T.check('chart_marks_its_row', await row.evaluate(e => e.classList.contains('pk-on') && getComputedStyle(e.cells[0]).boxShadow !== 'none'));
    await p.mouse.move(X(v[1] + 8), ax.y); await h.wait(150);
    T.check('off_the_peak_nothing_is_marked', await p.$eval('#intTable', e => !e.querySelector('.pk-on')) && await p.evaluate(() => !document.querySelector('#peakHi') || document.querySelector('#peakHi').hidden));
    await p.locator('#intTable [data-rk=a]').first().focus(); await h.wait(150);
    T.check('keyboard_focus_outlines_too', await p.$eval('#peakHi', e => !e.hidden).catch(() => false));
    await h.suggest(); await p.locator('#intTable tr.pool td').first().hover(); await h.wait(150);
    T.check('pool_row_outlines_too', await p.$eval('#peakHi', e => !e.hidden).catch(() => false));
  });
  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
