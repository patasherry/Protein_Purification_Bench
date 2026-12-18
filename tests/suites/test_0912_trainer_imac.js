// quick: ^trainer: operations$
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0912_trainer_imac');
  const {p, ctx, errs, close} = await open();
  p.setDefaultTimeout(3000);
  await T.t('practice', async () => {
    if (!T.check('#practice available', await p.isVisible('#practice'))) return;
    await p.click('#practice');
    if (!T.check('#practiceColumn available', await p.isVisible('#practiceColumn'))) return;
    T.check('fit', (await p.innerText('#practiceHint')).includes('tag'));
    await p.click('#practiceColumn');
    const outputs = await p.locator('[data-output]').evaluateAll(items => items.map(el => el.dataset.output));
    T.check('four outputs', outputs.length === 4 && new Set(outputs).size === 4);
    const plot = p.locator('#practiceResult svg');
    T.check('data', (await plot.locator('polyline').getAttribute('points')).split(' ').length === 240);
    T.check('axes', /mAU.*mL/.test(await plot.textContent()));
    T.check('alternative', (await p.innerText('#practiceResult')).includes('Peak height'));
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
