// 2081 cloning in options: the cloning switch is called "Cloning" and lives in the new-project form's Choose steps menu,
// with the other choices about which steps a project starts with. The menu's summary says when cloning is on, so the
// choice is visible with the menu closed. In a project, Project settings shows the same short label. UI and DOM only.
const {open, H, suite} = require('../lib/harness');

(async () => {
  const T = suite('2081_cloning_in_options'), {p, errs, close} = await open(), h = H(p);
  const sw = p.locator('#npCloning');

  await T.t('home', async () => {
    const inMenu = await p.evaluate(() => { const b = document.querySelector('#npCloning'); return !!(b && b.closest('details#npSteps')); });
    T.check('switch_in_choose_steps_menu', inMenu, 'the switch is inside #npSteps');
    T.check('form_row_has_no_switch_when_closed', await sw.count() === 1 && !(await sw.isVisible()), 'hidden while the menu is closed');
    if (await p.locator('#npSteps > summary').count()) { await p.click('#npSteps > summary'); await h.wait(150); }
    T.check('label_is_cloning', (await sw.innerText()).trim() === 'Cloning', await sw.innerText());
    const hintOff = (await p.textContent('#npStepsHint').catch(() => '')).trim();
    await sw.click(); await h.wait(150);
    const hintOn = (await p.textContent('#npStepsHint').catch(() => '')).trim();
    T.check('summary_names_cloning_when_on', /^Cloning\b/.test(hintOn) && !/Cloning/.test(hintOff), `off "${hintOff}" on "${hintOn}"`);
    await sw.click(); await h.wait(150);
  });

  await T.t('project', async () => {
    await h.newProject('Cloning label');
    await p.evaluate(() => { const d = document.querySelector('details.proj-settings'); if (d) d.open = true; });
    const t = (await p.locator('#projType').innerText()).trim();
    T.check('project_settings_label_is_cloning', t === 'Cloning', t);
  });

  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
