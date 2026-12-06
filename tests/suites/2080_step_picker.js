// 2080 step picker (#2124): choosing which upstream steps a project uses. Part 1 (#2125): Construct can be skipped like
// Transformation, Expression and Lysis, which leaves its panel and Methods sentence out while the sequence is still used. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('2080_step_picker');
  const SKIP_TXT = 'Skipped, left out of the figure and methods';
  const row = async (h, k) => (await h.timeline()).find(x => x.k === k) || {};
  const skipBtn = p => p.$('#ssActs [data-skip]');

  await T.t('construct_can_be_skipped', async () => {
    const {p, errs, close} = await open(), h = H(p);
    await h.newProject('Step picker construct');
    await h.gb(src('gb')); await h.addRun(src('his')); await h.suggest();
    const fin0 = (await row(h, 'final')).s || '';
    await h.step('figure');
    const before = await h.svgBoxes(await h.exportSvg()), m0 = await h.methods();
    const hasPanel = b => b.texts.some(t => /^[A-Z]?\s*Construct$/.test(t.t.trim())), hasPlasmid = b => b.texts.some(t => /pET28-SUMO-standin,\s*[\d,]+\s*bp/.test(t.t));
    T.check('construct_panel_drawn_before_skip', hasPanel(before) && hasPlasmid(before), before.texts.slice(0, 12).map(t => t.t).join(' | '));
    T.check('construct_methods_before_skip', /was encoded in pET28-SUMO-standin/.test(m0), m0.slice(0, 200));

    await h.step('construct');
    const b = await skipBtn(p), label = b ? (await b.textContent()).trim() : '';
    T.check('construct_has_skip_button', label === 'Skip this step', `button: "${label}"`);
    if (b) { await b.click(); await h.wait(400); }
    const r = await row(h, 'construct');
    T.check('construct_row_says_skipped', r.s === SKIP_TXT, `row: "${r.s}"`);

    await h.step('figure');
    const after = await h.svgBoxes(await h.exportSvg()), m1 = await h.methods();
    T.check('construct_panel_left_out_when_skipped', !!b && !hasPanel(after) && !hasPlasmid(after), after.texts.slice(0, 12).map(t => t.t).join(' | '));
    T.check('construct_methods_left_out_when_skipped', !!b && !/was encoded in/.test(m1), m1.slice(0, 200));
    /* the sequence is still used: the final pool's protein mass, which needs its A280, does not change */
    const fin1 = (await row(h, 'final')).s || '';
    T.check('construct_skip_keeps_numbers', /mg/.test(fin0) && fin1 === fin0, `before "${fin0}", after "${fin1}"`);

    await h.step('construct');
    const b2 = await skipBtn(p), label2 = b2 ? (await b2.textContent()).trim() : '';
    if (b2 && label2 === 'Include this step') { await b2.click(); await h.wait(400); }
    await h.step('figure');
    const back = await h.svgBoxes(await h.exportSvg());
    T.check('construct_include_brings_it_back', label2 === 'Include this step' && hasPanel(back) && (await row(h, 'construct')).s !== SKIP_TXT, `button: "${label2}"`);
    T.check('construct_skip_no_errors', !errs.length, errs.join(' | '));
    await close();
  });

  T.done();
})();
