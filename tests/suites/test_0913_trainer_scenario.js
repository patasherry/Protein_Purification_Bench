// quick: ^trainer: scenarios$
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0913_trainer_scenario');
  const {p, ctx, errs, close} = await open();
  p.setDefaultTimeout(3000);
  await T.t('practice', async () => {
    if (!T.check('#practice available', await p.isVisible('#practice'))) return;
    await p.click('#practice');
    if (!T.check('#practiceGoal available', await p.isVisible('#practiceGoal'))) return;
    T.check('name', (await p.innerText('#practiceTitle')).includes('Standin'));
    T.check('goal and limit', /Compare.*480/.test(await p.innerText('#practiceGoal')));
    const download = p.waitForEvent('download');
    await p.click('#practiceSave');
    const data = JSON.parse(require('fs').readFileSync(await (await download).path()));
    T.check('version', data.scenarioVersion === '1');
    data.scenario = 'demo';
    await p.setInputFiles('#practiceFile', {name:'early.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
    await p.waitForSelector('#practiceStep');
    T.check('early session', (await p.innerText('#practiceIdentity')).includes(data.id));
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
