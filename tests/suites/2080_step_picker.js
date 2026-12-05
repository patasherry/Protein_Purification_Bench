// 2080 Steps in this project: open a project, toggle upstream steps from the Steps in this project menu,
// and verify the step list and per-step Skip this step button stay in sync (#2129). UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2080_step_picker');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000);
  try {
    await h.newProject('Step picker 2080');
    const pickBtn = p.getByRole('button', {name: 'Steps in this project'});
    const hasBtn = (await pickBtn.count()) > 0 && await pickBtn.isVisible();
    T.check('picker.button-visible', hasBtn, 'missing Steps in this project button');
    if (hasBtn) {
      await pickBtn.click();
      const lysisLabel = p.locator('#stepsPick label', {hasText: 'Lysis'}).locator('input[type="checkbox"]');
      const menuBoxes = await p.locator('#stepsPick label').allTextContents();
      T.check('picker.menu-lists-four', ['Construct', 'Transformation', 'Expression', 'Lysis'].every(s => menuBoxes.some(t => t.includes(s))), JSON.stringify(menuBoxes));
      await lysisLabel.uncheck();
      await pickBtn.click();
      const lysisTextAfterSkip = (await p.locator('#tl [data-step="lysis"]').textContent()) || '';
      T.check('picker.lysis-skipped-row', /Skipped,\s*left out of the figure and methods/i.test(lysisTextAfterSkip), lysisTextAfterSkip);
      await pickBtn.click();
      const stillUnticked = !(await lysisLabel.isChecked());
      T.check('picker.lysis-stays-unticked', stillUnticked, String(stillUnticked));
      await lysisLabel.check();
      await pickBtn.click();
      const lysisTextAfterInclude = (await p.locator('#tl [data-step="lysis"]').textContent()) || '';
      T.check('picker.lysis-included-row', !/Skipped/i.test(lysisTextAfterInclude) && /Method,\s*buffer/i.test(lysisTextAfterInclude), lysisTextAfterInclude);
      /* per-step Skip this step stays in step with the menu */
      await p.locator('#tl [data-step="transform"]').click();
      await p.locator('#ssActs [data-skip]').click();
      const trSkipped = /Skipped/i.test((await p.locator('#tl [data-step="transform"]').textContent()) || '');
      await pickBtn.click();
      const trUnticked = !(await p.locator('#stepsPick label', {hasText: 'Transformation'}).locator('input[type="checkbox"]').isChecked());
      T.check('picker.syncs-with-per-step-skip', trSkipped && trUnticked, JSON.stringify({trSkipped, trUnticked}));
      await p.locator('#ssActs [data-skip]').click();
      const trTicked = await p.locator('#stepsPick label', {hasText: 'Transformation'}).locator('input[type="checkbox"]').isChecked();
      T.check('picker.syncs-with-per-step-include', trTicked, String(trTicked));
    }
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
