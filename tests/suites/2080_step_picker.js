const {open, H, suite} = require('../lib/harness');

(async () => {
  const T = suite('2080_step_picker');
  const {p, errs, close} = await open();
  const h = H(p);

  await T.t('steps_in_this_project_menu', async () => {
    await h.newProject('Step picker test');

    const btn = p.locator('#stepsPanel button', {hasText: 'Steps in this project'});
    T.check('steps_in_project/button_visible', await btn.isVisible(), 'Steps in this project button not visible');

    await btn.click();
    const menu = p.locator('#stepsPickMenu');
    T.check('steps_in_project/menu_opens', await menu.isVisible(), 'Steps in this project menu did not open');

    const boxes = ['construct', 'transform', 'expr', 'lysis'];
    const allChecked = await Promise.all(boxes.map(k => menu.locator(`input[type="checkbox"][data-step-pick="${k}"]`).isChecked()));
    T.check('steps_in_project/all_four_ticked_by_default', allChecked.every(Boolean), JSON.stringify(allChecked));

    const lysisCb = menu.locator('input[type="checkbox"][data-step-pick="lysis"]');
    await lysisCb.uncheck();
    await menu.locator('[data-steps-pick-close]').click();
    T.check('steps_in_project/menu_closes', !(await menu.isVisible()), 'Menu still visible after close');

    const lysisSummaryAfterUntick = await p.locator('#tl [data-step="lysis"] .ts').innerText();
    T.check('steps_in_project/lysis_row_shows_skipped', /Skipped, left out of the figure and methods/i.test(lysisSummaryAfterUntick), lysisSummaryAfterUntick);

    await btn.click();
    T.check('steps_in_project/reopen_lysis_unticked', !(await lysisCb.isChecked()), 'Lysis checkbox should remain unticked on reopen');

    await lysisCb.check();
    await btn.click();
    const lysisSummaryAfterTick = await p.locator('#tl [data-step="lysis"] .ts').innerText();
    T.check('steps_in_project/lysis_row_shows_included', !/Skipped/i.test(lysisSummaryAfterTick) && lysisSummaryAfterTick.trim().length > 0, lysisSummaryAfterTick);
  });

  await T.t('per_step_skip_stays_in_step', async () => {
    await h.step('expr');
    const skipBtn = p.locator('#ssActs [data-skip]');
    await skipBtn.click();
    await h.wait(100);

    const exprSummarySkipped = await p.locator('#tl [data-step="expr"] .ts').innerText();
    T.check('steps_in_project/per_step_skip_works', /Skipped, left out of the figure and methods/i.test(exprSummarySkipped), exprSummarySkipped);

    const btn = p.locator('#stepsPanel button', {hasText: 'Steps in this project'});
    await btn.click();
    const menu = p.locator('#stepsPickMenu');
    const exprCb = menu.locator('input[type="checkbox"][data-step-pick="expr"]');
    T.check('steps_in_project/menu_reflects_per_step_skip', !(await exprCb.isChecked()), 'Expression should be unticked in menu after per-step skip');

    await exprCb.check();
    await menu.locator('[data-steps-pick-close]').click();
    const exprSummaryIncluded = await p.locator('#tl [data-step="expr"] .ts').innerText();
    const skipBtnText = (await skipBtn.innerText()).trim();
    T.check('steps_in_project/per_step_button_reflects_menu_include', !/Skipped/i.test(exprSummaryIncluded) && skipBtnText === 'Skip this step', `${exprSummaryIncluded} | ${skipBtnText}`);
  });

  T.check('no-page-errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
  process.exit(0);
})();
