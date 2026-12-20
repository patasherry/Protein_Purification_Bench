// quick: ^trainer: panels$
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0915_trainer_sample_card');
  const {p, ctx, errs, close} = await open();
  p.setDefaultTimeout(3000);
  await T.t('practice', async () => {
    if (!T.check('#practice available', await p.isVisible('#practice'))) return;
    await p.click('#practice');
    if (!T.check('#practiceSample available', await p.isVisible('#practiceSample'))) return;
    const card = p.locator('#practiceSample');
    T.check('neutral', !/fusion|background/i.test(await card.evaluate(el => el.outerHTML)));
    if (await p.isVisible('#practiceDemo')) await p.click('#practiceDemo');
    else await p.goto(p.url().split('#')[0] + '#trainer-demo');
    await p.click('#practiceObserve');
    const download = p.waitForEvent('download');
    await p.click('#practiceSave');
    const path = await (await download).path();
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceConfirmYes')) await p.click('#practiceConfirmYes');
    await p.setInputFiles('#practiceFile',path);
    await p.waitForSelector('#practiceObserve');
    for (const state of ['Known','Measured','Estimated','Unmeasured','Unavailable']) {
      T.check(state, (await card.innerText()).includes(state));
    }
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
