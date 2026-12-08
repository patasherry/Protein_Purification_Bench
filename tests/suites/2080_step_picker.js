// 2080 step picker (#2124): choosing which upstream steps a project uses. Part 1 (#2125): Construct can be skipped like
// Transformation, Expression and Lysis, which leaves its panel and Methods sentence out while the sequence is still used.
// Part 2 (#2126): Choose steps on the new-project form starts unticked steps skipped.
// Part 3 (#2127): the last choice is the next project's default, across a reload; the example project ignores it.
// Part 4 (#2128): purification steps without a chromatogram, and protease cleavage, can be added from the form.
// Part 5 (#2129): Choose steps, beside the Upstream heading, changes which upstream steps are included, in step with each step's own button. UI and DOM only.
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

  await T.t('choose_steps_remembered', async () => {
    const {p, errs, close} = await open(), h = H(p);
    const toHome = async () => { if (!(await p.isVisible('#npName'))) { await p.click('#homeBtn'); } await p.waitForSelector('#npName', {state: 'visible', timeout: 8000}); };
    const boxes = () => p.$$eval('#npSteps [data-npstep]', bs => Object.fromEntries(bs.map(b => [b.dataset.npstep, b.checked]))).catch(() => ({}));
    const has = await chooseSteps(p, ['construct']);
    await h.newProject('Step picker remembered 1');
    await toHome(); await p.reload(); await h.wait(900); await toHome();
    const b1 = await boxes(), hint = has ? (await p.textContent('#npStepsHint')).trim() : '';
    T.check('choice_kept_after_reload', has && b1.construct === false && b1.transform === true && b1.expr === true && b1.lysis === true && hint === 'Leaving out Construct', `${JSON.stringify(b1)} hint "${hint}"`);
    await h.newProject('Step picker remembered 2');
    const r2 = await row(h, 'construct');
    T.check('next_project_uses_kept_choice', has && r2.s === SKIP_TXT, `construct "${r2.s}"`);

    await toHome(); await p.click('#homeExample');
    await p.waitForFunction(() => document.body.classList.contains('proj') && !!document.querySelector('#tl [data-step="construct"]'), null, {timeout: 20000});
    await h.wait(400);
    const rx = await row(h, 'construct');
    T.check('example_project_ignores_kept_choice', has && !!rx.s && rx.s !== SKIP_TXT, `example construct "${rx.s}"`);

    await toHome(); const rb = await p.$('#npStepsReset');
    if (rb) { if (!(await p.$eval('#npSteps', e => e.open))) await p.click('#npSteps > summary'); await rb.click(); await h.wait(150); }
    await p.reload(); await h.wait(900); await toHome();
    const b2 = await boxes();
    T.check('reset_to_all_steps_is_kept', !!rb && Object.keys(b2).length === 4 && Object.values(b2).every(Boolean), JSON.stringify(b2));
    /* a project saved while Construct was left out keeps that in its own settings; opening it must not bring the old choice back */
    await p.locator('[data-pid]', {hasText: 'Step picker remembered 1'}).first().click();
    await p.waitForFunction(() => document.body.classList.contains('proj') && !!document.querySelector('#tl .tl-i'), null, {timeout: 15000}); await h.wait(600);
    await toHome(); await p.reload(); await h.wait(900); await toHome();
    const b3 = await boxes();
    T.check('opening_a_project_keeps_the_latest_choice', !!rb && Object.keys(b3).length === 4 && Object.values(b3).every(Boolean), JSON.stringify(b3));
    T.check('remembered_no_errors', !errs.length, errs.join(' | '));
    await close();
  });

  await T.t('choose_steps_adds_purification_steps', async () => {
    const {p, errs, close} = await open(), h = H(p);
    const has = await chooseSteps(p, []), boxes = has ? await p.$$('#npSteps [data-npadd]') : [];
    T.check('add_boxes_unticked_by_default', boxes.length === 4 && (await Promise.all(boxes.map(b => b.isChecked()))).every(x => !x), `${boxes.length} boxes`);
    for (const id of ['#npAdd-column', '#npAdd-precip', '#npAdd-cleave']) if (await p.$(id)) await p.click(id);
    const hint = has ? (await p.textContent('#npStepsHint')).trim() : '';
    T.check('hint_names_added_steps', hint === 'All steps, adding Gravity or spin column, Precipitation, Protease cleavage', `hint "${hint}"`);
    await h.newProject('Step picker adds');
    const man = (await h.timeline()).filter(x => /^man:/.test(x.k));
    T.check('added_steps_in_order', man.length === 2 && man[0].t === 'Gravity column' && man[1].t === 'Precipitation', man.map(x => x.t).join(', '));
    /* cleavage sits after a column, as when it is added with Add a step: it appears once the first column is loaded */
    await h.addRun(src('his'));
    const ks = (await h.timeline()).map(x => x.k), ri = ks.findIndex(k => /^run:/.test(k)), ci = ks.indexOf('cleave');
    T.check('cleavage_follows_first_column', ri >= 0 && ci === ri + 1, ks.join(' / '));
    if (man[0]) { await h.step(man[0].k); for (let i = 0; i < 2; i++) { const rm = await p.$('#ssActs [data-remove]'); if (rm) { await rm.click(); await h.wait(700); } } }
    const left = (await h.timeline()).filter(x => /^man:/.test(x.k)).map(x => x.t);
    T.check('removing_one_leaves_the_other', man.length === 2 && left.length === 1 && left[0] === 'Precipitation', left.join(', '));
    await p.click('#homeBtn'); await p.waitForSelector('#npName', {state: 'visible', timeout: 8000});
    const after = has ? await p.$$eval('#npSteps [data-npadd]', bs => bs.every(b => !b.checked)) : false;
    T.check('add_boxes_cleared_after_start', after);
    T.check('adds_no_errors', !errs.length, errs.join(' | '));
    await close();
  });

  await T.t('steps_in_this_project', async () => {
    const {p, errs, close} = await open(), h = H(p);
    await h.newProject('Step picker in project');
    const menu = await p.$('#stepsPick'), box = k => p.$(`#stepsPick [data-pickstep="${k}"]`);
    const openMenu = async () => { if (menu && (await p.$('#stepsPickBtn')) && !(await p.isVisible('#stepsPick'))) { await p.click('#stepsPickBtn'); await h.wait(150); } };
    const closed = menu ? !(await p.isVisible('#stepsPick')) : false;
    await openMenu();
    const vis = !!menu && await p.isVisible('#stepsPick [data-pickstep="lysis"]');
    const all = vis ? await p.$$eval('#stepsPick [data-pickstep]', bs => bs.length === 4 && bs.every(b => b.checked)) : false;
    /* closed until asked for, and opening it does not fold the Steps section */
    T.check('steps_menu_in_project', closed && vis && all && (await p.getAttribute('#stepsPickBtn', 'aria-expanded')) === 'true' && !(await p.$eval('#stepsPanel', e => e.classList.contains('collapsed'))));
    if (vis) { await (await box('lysis')).click(); await h.wait(400); }
    T.check('menu_untick_skips_step', vis && (await row(h, 'lysis')).s === SKIP_TXT, `lysis "${(await row(h, 'lysis')).s}"`);
    await openMenu();
    T.check('menu_shows_skipped_step_unticked', vis && !(await (await box('lysis')).isChecked()) && (await (await box('expr')).isChecked()));
    /* the step's own button and the menu stay in step */
    await h.step('lysis'); const sb = await skipBtn(p), lbl = sb ? (await sb.textContent()).trim() : '';
    T.check('step_button_agrees_with_menu', vis && lbl === 'Include this step', `button "${lbl}"`);
    if (sb && lbl === 'Include this step') { await sb.click(); await h.wait(400); }
    T.check('step_button_reticks_menu', vis && (await (await box('lysis')).isChecked()) && (await row(h, 'lysis')).s !== SKIP_TXT, `lysis "${(await row(h, 'lysis')).s}"`);
    if (vis) { await openMenu(); await (await box('construct')).click(); await h.wait(400); await (await box('construct')).click(); await h.wait(400); }
    T.check('menu_tick_includes_again', vis && (await row(h, 'construct')).s !== SKIP_TXT && (await (await box('construct')).isChecked()), `construct "${(await row(h, 'construct')).s}"`);
    /* where it is and what it says: between the Upstream heading and Construct, named for what it does, with each step's state in words */
    const at = await p.evaluate(() => { const r = q => { const e = document.querySelector(q); return e ? e.getBoundingClientRect() : null; };
      const hd = [...document.querySelectorAll('#tl .tl-h')].find(e => /^Upstream/.test(e.textContent)), H = hd && hd.getBoundingClientRect(), b = r('#stepsPickBtn'), m = r('#stepsPick'), c = r('#tl [data-step="construct"]');
      return {row: !!(H && b && b.top >= H.top - 2 && b.bottom <= H.bottom + 2), under: !!(H && m && c && m.top >= H.bottom - 2 && m.bottom <= c.top + 2)}; });
    T.check('menu_sits_with_upstream_steps', at.row && at.under, JSON.stringify(at));
    const btnTxt = async () => ((await p.textContent('#stepsPickBtn')) || '').trim(), lysTxt = () => p.$eval('#stepsPick [data-pickstep="lysis"]', e => e.parentElement.innerText.replace(/\s+/g, ' ').trim());
    const t0 = [await btnTxt(), await lysTxt()]; await (await box('lysis')).focus(); await p.keyboard.press('Space'); await h.wait(400);
    const t1 = [await btnTxt(), await lysTxt()], foc = await p.evaluate(() => document.activeElement && document.activeElement.dataset.pickstep);
    T.check('menu_says_what_is_skipped', t0.join('|') === 'Choose steps|Lysis Included' && t1.join('|') === 'Choose steps (1 skipped)|Lysis Skipped', `${t0} / ${t1}`);
    T.check('menu_keeps_keyboard_focus', foc === 'lysis', `focus: ${foc}`);
    T.check('skipped_row_looks_skipped', (await p.$eval('#tl [data-step="lysis"] .tt', e => getComputedStyle(e).textDecorationLine)) === 'line-through');
    const dn = await p.$('#stepsPickDone'); if (dn) { await dn.click(); await h.wait(200); }
    T.check('done_closes_menu', !!dn && !(await p.isVisible('#stepsPick')) && (await p.getAttribute('#stepsPickBtn', 'aria-expanded')) === 'false');
    T.check('steps_menu_no_errors', !errs.length, errs.join(' | '));
    await close();
  });

  T.done();
})();
