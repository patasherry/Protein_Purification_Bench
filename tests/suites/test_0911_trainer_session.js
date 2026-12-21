// quick: ^trainer: session and state$
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0911_trainer_session');
  const {p, ctx, errs, close} = await open();
  p.setDefaultTimeout(3000);
  await T.t('practice', async () => {
    if (!T.check('#practice available', await p.isVisible('#practice'))) return;
    await p.click('#homeSettings');
    await p.click('label[for="ht-dark"]');
    await p.click('#homeSettingsClose');
    await p.click('#homeTutorial');
    await p.click('#tutNext');
    await p.goto(p.url().split('#')[0]);
    await p.reload();
    await p.waitForSelector('#practice');
    const otherStorage = () => p.evaluate(() => Object.entries(localStorage)
      .filter(([key]) => key !== 'ppb-trainer-session').sort());
    const original = await otherStorage();
    await p.click('#practice');
    if (!T.check('#practiceNew available', await p.isVisible('#practiceNew'))) return;
    const identity = () => p.innerText('#practiceIdentity');
    const first = await identity();
    const pending = p.waitForEvent('download');
    await p.click('#practiceSave');
    const path = await (await pending).path();
    await p.click('#practiceNew');
    const second = await identity();
    T.check('new id', first !== second);
    for (const text of ['{', '{}', '{"kind":"ppb-trainer-session","schemaVersion":100}']) {
      await p.setInputFiles('#practiceFile', {name:'bad.json', mimeType:'application/json', buffer:Buffer.from(text)});
      await p.waitForSelector('#practiceNotice:not(:empty)');
      await p.reload();
      T.check('rejected ' + text, await identity() === second);
    }
    const tamperedPath = require('path').join(__dirname, '..', 'data', 'trainer_tampered_a280.json');
    await p.setInputFiles('#practiceFile', tamperedPath);
    await p.waitForFunction(() => document.querySelector('#practiceNotice').textContent.trim().length > 0 || document.querySelector('#trainer').innerText.includes('999.999'));
    const tamperedNotice = await p.innerText('#practiceNotice');
    const tamperedTrainer = await p.innerText('#trainer');
    T.check('tampered notice shown', tamperedNotice.trim().length > 0, tamperedNotice);
    T.check('tampered keeps active session', await identity() === second, await identity());
    T.check('tampered value absent', !tamperedTrainer.includes('999.999'));
    await p.reload();
    T.check('tampered absent after reload', await identity() === second && !(await p.innerText('#trainer')).includes('999.999'));
    await p.setInputFiles('#practiceFile', path);
    await p.getByText(first, {exact:true}).waitFor();
    await p.reload();
    T.check('restored', await identity() === first);
    T.check('storage isolation', JSON.stringify(await otherStorage()) === JSON.stringify(original));
    await p.addInitScript(() => Object.defineProperty(window,'localStorage',{get(){ throw new Error('blocked'); }}));
    await p.reload();
    T.check('fallback', (await p.innerText('#practiceStorage')).includes('unavailable'));
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
