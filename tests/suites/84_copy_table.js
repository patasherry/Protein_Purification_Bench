// 84 copy table (#2175): Copy table puts what the table shows on the clipboard, tab separated and as a table.
// Synthetic data. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('84_copy_table'), {p, errs, close, ctx} = await open(), h = H(p); p.setDefaultTimeout(8000);
  const blur = () => p.evaluate(() => document.activeElement && document.activeElement.blur());
  const rows = async () => (await h.peakTable()).filter(r => /^P\d/.test(r[0])).length;
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const clip = () => p.evaluate(async () => { const it = (await navigator.clipboard.read())[0], g = async t => it.types.includes(t) ? (await it.getType(t)).text() : ''; return {tsv: await g('text/plain'), html: await g('text/html')}; });
  const copy = async id => { await p.click(`[data-copytable=${id}]`, {timeout: 3000}); await h.wait(400); const c = await clip(); return Object.assign(c, {rows: c.tsv.split(/\r?\n/).map(r => r.split('\t'))}); };
  await T.t('peaks', async () => {
    await h.newProject('Copy table'); await h.addRun(src('his')); await p.click('#intAuto'); await h.wait(500);
    T.check('button_is_on_screen', await p.isVisible('[data-copytable=intTable]')); await h.suggest();
    const c = await copy('intTable'), v = await p.$$eval('#intTable [data-ri]', e => e.map(x => x.value));
    T.check('peak_header', c.rows[0].join('|') === 'Region|Start (mL)|End (mL)|Center (mL)|Area (mAU·mL)|% of regions', JSON.stringify(c.rows));
    T.check('peak_row_has_field_values', c.rows[1][0] === 'P1' && c.rows[1][1] === v[0] && c.rows[1][2] === v[1] && c.rows[1][5] === '100.0', JSON.stringify(c.rows));
    T.check('peak_pool_row', c.rows.length === 3 && /^Pool/.test(c.rows[2][0]), JSON.stringify(c.rows));
    T.check('every_row_is_as_wide', c.rows.every(r => r.length === 6), JSON.stringify(c.rows));
    T.check('also_a_word_table', /<table/.test(c.html) && /100\.0/.test(c.html), c.html.slice(0, 200));
    await p.click('#intMore'); await h.wait(300);
    const all = await copy('intTable'); T.check('more_columns_are_copied_when_shown', all.rows[0].length > 6 && all.rows[0].some(x => /^FWHM/.test(x)), JSON.stringify(all.rows[0]));
  });
  await T.t('summary', async () => { await h.step('figure'); await h.wait(400); const c = await copy('sumTable');
    T.check('summary', c.rows[0][0] === 'Step' && /IMAC/.test(c.rows[1].join(' ')), JSON.stringify(c.rows)); });
  await T.t('bands', async () => { await h.step('construct'); await p.setInputFiles('#gelFile', src('gel')); await h.wait(1800); const c = await copy('bandTable');
    T.check('bands', c.rows.length > 2 && c.rows.every(r => r.length === c.rows[0].length) && !/×/.test(c.tsv), c.tsv.slice(0, 400)); });
  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
