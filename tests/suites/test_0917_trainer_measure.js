// quick: ^trainer: measurements$
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0917_trainer_measure');
  const {p, ctx, errs, close} = await open();
  p.setDefaultTimeout(3000);
  await T.t('practice', async () => {
    if (!T.check('#practice available', await p.isVisible('#practice'))) return;
    await p.click('#practice');
    const card = () => p.innerText('#practiceSample');
    if (!T.check('[data-measure=A280] available', await p.isVisible('[data-measure=A280]'))) return;
    await p.click('[data-measure=A280]');
    const result = await card();
    T.check('paid', result.includes('5998 µL') && result.includes('478 min') && result.includes('Measured'));
    await p.reload();
    T.check('no extra charge', await card() === result);
    if (!T.check('[data-measure=gel] available', await p.isVisible('[data-measure=gel]'))) return;
    await p.click('[data-measure=gel]');
    const gel = await p.innerText('#practiceResult');
    T.check('gel', await p.isVisible('#practiceResult svg') && gel.includes('Authored teaching material'));
    T.check('neutral', !gel.includes('Late IMAC') && (await card()).includes('358 min'));
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
