// #2126: New-project form has a Choose steps menu (Construct, Transformation, Expression, Lysis),
// all ticked by default. Unticked steps start the project skipped, and the project opens on the
// first step that is not skipped. Everything is driven through the UI and DOM.
const {open, H, suite} = require('../lib/harness');

(async () => {
  const T = suite('2080_step_picker');
  const SKIP_TXT = 'Skipped, left out of the figure and methods';

  await T.t('unticked_steps_start_skipped', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      p.setDefaultTimeout(15000);
      const btn = p.getByRole('button', {name: 'Choose steps'});
      const hasBtn = await btn.isVisible().catch(() => false);
      T.check('choose_steps_button_visible', hasBtn, 'Choose steps button not visible on home screen');
      if (!hasBtn) return;

      await btn.click();
      T.check('menu_opens_expanded', await btn.getAttribute('aria-expanded') === 'true', await btn.getAttribute('aria-expanded'));

      const menu = p.locator('#npStepsMenu');
      const cBox = menu.getByLabel('Construct');
      const tBox = menu.getByLabel('Transformation');
      const eBox = menu.getByLabel('Expression');
      const lBox = menu.getByLabel('Lysis');
      T.check('all_four_ticked_by_default',
        await cBox.isChecked() && await tBox.isChecked() && await eBox.isChecked() && await lBox.isChecked(),
        'expected Construct, Transformation, Expression, Lysis all checked by default');

      await cBox.uncheck();
      await eBox.uncheck();
      await p.fill('#npName', 'Skipped steps prep');
      await p.click('#newProj button[type=submit]');
      await p.waitForFunction(() => document.body.classList.contains('proj') && !!document.querySelector('#tl .tl-i'), null, {timeout: 5000});
      await h.wait(150);

      const tl = await h.timeline();
      const byK = Object.fromEntries(tl.map(x => [x.k, x]));
      T.check('construct_skipped', byK.construct && byK.construct.s === SKIP_TXT, byK.construct && byK.construct.s);
      T.check('expression_skipped', byK.expr && byK.expr.s === SKIP_TXT, byK.expr && byK.expr.s);
      T.check('transform_not_skipped', byK.transform && byK.transform.s !== SKIP_TXT, byK.transform && byK.transform.s);
      T.check('lysis_not_skipped', byK.lysis && byK.lysis.s !== SKIP_TXT, byK.lysis && byK.lysis.s);

      const curStep = await p.$eval('#tl li.cur [data-step]', el => el.dataset.step);
      T.check('selected_step_not_construct', curStep !== 'construct', `curStep=${curStep}`);
      T.check('selected_step_is_first_unskipped', curStep === 'transform', `curStep=${curStep}`);

      // Skipped step can be brought back with "Include this step"
      await h.step('construct');
      const incBtn = p.getByRole('button', {name: 'Include this step'});
      T.check('include_this_step_visible', await incBtn.isVisible(), 'Include this step button not visible on skipped Construct');
      await incBtn.click();
      await h.wait(150);
      const tlAfter = await h.timeline();
      const cAfter = tlAfter.find(x => x.k === 'construct');
      T.check('construct_included_again', cAfter && cAfter.s !== SKIP_TXT, cAfter && cAfter.s);

      // Return home and create a second project with everything ticked (default after reset)
      await p.click('#homeBtn');
      await p.waitForFunction(() => !document.querySelector('#home').hidden && document.querySelector('#npName').offsetParent !== null, null, {timeout: 5000});
      await p.fill('#npName', 'All steps prep');
      await p.click('#newProj button[type=submit]');
      await p.waitForFunction(() => document.body.classList.contains('proj') && !!document.querySelector('#tl .tl-i'), null, {timeout: 5000});
      await h.wait(150);

      const tl2 = await h.timeline();
      const anySkipped = tl2.some(x => x.s === SKIP_TXT);
      T.check('second_project_no_skipped_rows', !anySkipped, JSON.stringify(tl2.filter(x => x.s === SKIP_TXT)));
      const curStep2 = await p.$eval('#tl li.cur [data-step]', el => el.dataset.step);
      T.check('second_project_opens_on_construct', curStep2 === 'construct', `curStep2=${curStep2}`);
      T.check('no_page_errors', errs.length === 0, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('phone_width_and_keyboard', async () => {
    const {p, errs, close} = await open({width: 390});
    try {
      p.setDefaultTimeout(15000);
      const btn = p.getByRole('button', {name: 'Choose steps'});
      if (!(await btn.isVisible().catch(() => false))) {
        T.check('phone_choose_steps_visible', false, 'Choose steps button not visible');
        return;
      }
      await btn.focus();
      await p.keyboard.press('Enter');
      const menu = p.locator('#npStepsMenu');
      T.check('phone_menu_visible', await menu.isVisible(), 'menu did not open on Enter');
      const box = await menu.boundingBox();
      T.check('phone_menu_fits_viewport', !!(box && box.x >= 0 && box.x + box.width <= 390), JSON.stringify(box));
      await p.keyboard.press('Escape');
      T.check('phone_escape_closes_menu', !(await menu.isVisible()), 'Escape did not close menu');
      T.check('phone_no_page_errors', errs.length === 0, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
