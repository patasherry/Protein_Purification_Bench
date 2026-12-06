// 2080 step picker (#2124): choosing which upstream steps a project uses. Part 1 (#2125): Construct can be skipped like
// Transformation, Expression and Lysis, which leaves its panel and Methods sentence out while the sequence is still used.
// Part 2 (#2126): Choose steps on the new-project form starts unticked steps skipped. UI and DOM only.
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

  /* open Choose steps on the home screen and set its boxes; false when the form has no such menu */
  const chooseSteps = async (p, off) => { const d = await p.$('#npSteps'); if (!d) return false;
    if (!(await d.evaluate(e => e.open))) { await p.click('#npSteps > summary'); await p.waitForTimeout(150); }
    for (const b of await p.$$('#npSteps [data-npstep]')) { const k = await b.getAttribute('data-npstep'); if ((await b.isChecked()) === off.includes(k)) await b.click(); }
    return true; };

  await T.t('new_project_choose_steps', async () => {
    const {p, errs, close} = await open(), h = H(p);
    const has = await chooseSteps(p, ['construct', 'expr']);
    const hint = has ? (await p.textContent('#npStepsHint')).trim() : '';
    T.check('choose_steps_menu_on_form', has && hint === 'Leaving out Construct, Expression', `hint: "${hint}"`);
    await h.newProject('Step picker form');
    const tl = await h.timeline(), s = k => (tl.find(x => x.k === k) || {}).s;
    T.check('unticked_steps_start_skipped', s('construct') === SKIP_TXT && s('expr') === SKIP_TXT, `construct "${s('construct')}", expr "${s('expr')}"`);
    T.check('ticked_steps_stay_in', s('transform') !== SKIP_TXT && s('lysis') !== SKIP_TXT && !!s('transform') && !!s('lysis'), `transform "${s('transform')}", lysis "${s('lysis')}"`);
    const cur = await p.$eval('#tl li.cur [data-step]', e => e.dataset.step).catch(() => '');
    T.check('opens_on_first_step_not_skipped', has && cur === 'transform', `selected: ${cur}`);

    T.check('choose_steps_no_errors', !errs.length, errs.join(' | '));
    await close();
  });

  await T.t('new_project_all_steps_ticked', async () => {
    const {p, errs, close} = await open(), h = H(p);
    const has = !!(await p.$('#npSteps')), all = has ? await p.$$eval('#npSteps [data-npstep]', bs => bs.length === 4 && bs.every(b => b.checked)) : false;
    T.check('choose_steps_all_ticked_by_default', all);
    await h.newProject('Step picker all');
    const tl2 = await h.timeline();
    T.check('all_ticked_skips_nothing', has && !tl2.some(x => x.s === SKIP_TXT) && (await p.$eval('#tl li.cur [data-step]', e => e.dataset.step)) === 'construct', tl2.filter(x => x.s === SKIP_TXT).map(x => x.k).join(','));
    T.check('choose_steps_all_no_errors', !errs.length, errs.join(' | '));
    await close();
  });

  T.done();
})();
