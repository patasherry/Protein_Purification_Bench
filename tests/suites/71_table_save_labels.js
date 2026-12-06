// 71 table save labels: every table's save button says the same thing, so the peak table, the gel bands table and the
// purification summary read as one app. Visits the run, gel and figure steps and collects each visible table save button.
// UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('71_table_save_labels'), {p, errs, close} = await open(), h = H(p);
  const seen = new Map(); /* label -> where it was seen */
  const collect = async where => { const L = await p.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.getClientRects().length && /\bcsv\b/i.test(b.textContent) && /table/i.test(b.textContent))
    .map(b => ({t: b.textContent.trim(), a: b.getAttribute('aria-label')})));
    L.forEach(x => { seen.set(x.t, (seen.get(x.t) || []).concat(where)); if (x.a) seen.set('aria:' + x.a, (seen.get('aria:' + x.a) || []).concat(where)); }); return L.length; };

  await T.t('collect', async () => {
    await h.newProject('Table labels'); await h.addRun(src('his')); await h.suggest();
    const run = await collect('run');
    await p.setInputFiles('#gelFile', src('gel')); await h.wait(1500);
    const gel = await collect('gel');
    await h.step('figure'); await h.wait(400);
    const fig = await collect('figure');
    T.check('found_buttons_on_each_step', run > 0 && gel > 0 && fig > 0, `run ${run}, gel ${gel}, figure ${fig}`);
  });
  const labels = [...seen.keys()].filter(k => !k.startsWith('aria:')), arias = [...seen.keys()].filter(k => k.startsWith('aria:')).map(k => k.slice(5));
  T.check('one_wording', labels.length === 1, JSON.stringify([...seen]));
  T.check('aria_matches_wording', arias.every(a => labels.includes(a)), JSON.stringify({labels, arias}));
  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
