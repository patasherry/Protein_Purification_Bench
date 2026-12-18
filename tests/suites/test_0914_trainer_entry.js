// quick: ^trainer: mode and shell$
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0914_trainer_entry');
  const {p, ctx, errs, close} = await open();
  p.setDefaultTimeout(3000);
  await T.t('practice', async () => {
    if (!T.check('#practice available', await p.isVisible('#practice'))) return;
    await p.click('#practice');
    T.check('route', p.url().endsWith('#trainer'));
    await p.reload();
    T.check('marker', await p.isVisible('#trainer strong'));
    await p.focus('#practiceHome');
    await p.keyboard.press('Enter');
    T.check('home', !p.url().includes('#') && await p.isVisible('#home'));
    const h = H(p);
    await h.newProject('Practice isolation');
    await h.addRun(src('his'));
    async function exportedRuns(){
      const download = p.waitForEvent('download');
      await p.click('#projSave');
      return JSON.parse(require('fs').readFileSync(await (await download).path())).runs;
    }
    const before = await exportedRuns();
    await p.click('#homeBtn');
    await p.focus('#practice');
    await p.keyboard.press('Enter');
    await p.click('#practiceHome');
    await p.locator('.pcard').filter({hasText:'Practice isolation'}).first().click();
    await p.waitForSelector('#projSave');
    const after = await exportedRuns();
    T.check('run retained', before.length > 0 && before.length === after.length &&
      after[0].name === before[0].name && JSON.stringify(before[0].uvs) === JSON.stringify(after[0].uvs));
    await p.goto(p.url().split('#')[0] + '#tutorial');
    await p.reload();
    T.check('tutorial', await p.isVisible('#tutorial'));
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
