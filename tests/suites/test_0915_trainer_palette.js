// quick: ^trainer: panels$
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0915_trainer_palette');
  const {p, ctx, errs, close} = await open();
  p.setDefaultTimeout(3000);
  await T.t('practice', async () => {
    if (!T.check('#practice available', await p.isVisible('#practice'))) return;
    await p.click('#practice');
    if (!T.check('#practicePalette button available', await p.isVisible('#practicePalette button'))) return;
    const action = p.locator('#practicePalette button').first();
    T.check('guidance', (await p.innerText('#practicePalette')).includes('Guided default'));
    T.check('hint', await p.isVisible('#practiceHint') && await action.isEnabled());
    await action.focus();
    await p.keyboard.press('Enter');
    T.check('action', await p.locator('#practiceTree li').count() === 1);
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
