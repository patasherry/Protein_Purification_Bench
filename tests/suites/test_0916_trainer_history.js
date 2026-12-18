// quick: ^trainer: history$
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0916_trainer_history');
  const {p, ctx, errs, close} = await open();
  p.setDefaultTimeout(3000);
  await T.t('practice', async () => {
    if (!T.check('#practice available', await p.isVisible('#practice'))) return;
    await p.click('#practice');
    await ctx.setOffline(true);
    await p.reload();
    if (!T.check('#practiceStep available', await p.isVisible('#practiceStep'))) return;
    await p.click('#practiceStep');
    const value = await p.innerText('#practiceResult');
    await p.click('[data-index="-1"]');
    await p.click('#practiceStep');
    await p.click('#practiceTree [data-index="0"]');
    T.check('preserved', await p.innerText('#practiceResult') === value);
    const download = p.waitForEvent('download');
    await p.click('#practiceSave');
    const path = await (await download).path();
    await p.click('#practiceNew');
    await p.setInputFiles('#practiceFile', path);
    await p.waitForSelector('#practiceTree [data-index="1"]');
    T.check('two siblings', await p.locator('#practiceTree > ul > li').count() === 2);
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
