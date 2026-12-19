// quick: ^trainer: operations$
// quick: ^trainer: measurements$
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0912_trainer_reverse_imac');
  const {p, ctx, errs, close} = await open();
  p.setDefaultTimeout(3000);
  await T.t('practice', async () => {
    if (!T.check('#practice available', await p.isVisible('#practice'))) return;
    await p.click('#practice');
    if (!T.check('#practiceCleave available', await p.isVisible('#practiceCleave'))) return;
    if (!T.check('#practiceColumn available', await p.isVisible('#practiceColumn'))) return;
    async function inspect(){
      await p.click('#practiceColumn');
      await p.getByRole('button',{name:'Flow-through',exact:true}).click();
      await p.click('[data-measure=gel]');
      return p.innerText('#practiceResult');
    }
    const original = await inspect();
    T.check('first observation', original.includes('No visible bands'));
    await p.click('#practiceTree [data-index="-1"]');
    await p.click('#practiceCleave');
    T.check('alternative', (await inspect()).includes('50.4'));
    await p.click('#practiceTree [data-index="1"]');
    T.check('first gel preserved', await p.innerText('#practiceResult') === original);
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
