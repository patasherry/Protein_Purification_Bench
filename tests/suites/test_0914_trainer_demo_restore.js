// quick: ^trainer: mode and shell$
// quick: ^tutorial: interactive protein purification guide$
const {open, suite} = require('../lib/harness');
(async () => {
  const T = suite('test_0914_trainer_demo_restore');
  const {p, errs, close} = await open();
  p.setDefaultTimeout(4000);

  const extraLocalKeys = page => page.evaluate(() => Object.keys(localStorage)
    .filter(key => key !== 'ppb-trainer-session' && key !== 'hplc-fig-opt' && !key.startsWith('hfb-')).sort());

  await T.t('Guided Standin session survives #trainer-demo detour and Home return', async () => {
    const base = p.url().split('#')[0];

    await p.click('#practice');
    await p.waitForSelector('#trainer:not([hidden])');

    await p.fill('#practiceAssignmentId', 'BIO301-LabB');
    await p.keyboard.press('Enter');
    await p.click('#practiceCleave');

    await p.fill('#practiceNoteForm [name="observation"]', 'Cleaved band shifted');
    await p.fill('#practiceNoteForm [name="interpretation"]', 'SUMO tag removed');
    await p.fill('#practiceNoteForm [name="confidence"]', 'High');
    await p.click('#practiceNoteForm button[type="submit"]');

    const origIdentity = await p.innerText('#practiceIdentity');
    const origTree = await p.innerText('#practiceTree');
    const origEntries = await p.innerText('#practiceEntries');
    const origResult = await p.innerText('#practiceResult');
    T.check('Guided Standin records Assignment ID, Cleave node, and notebook entry before demo detour',
      origIdentity.includes('BIO301-LabB') &&
      origIdentity.includes('standin') &&
      /cleave/i.test(origTree) &&
      origEntries.includes('Cleaved band shifted'),
      origIdentity);

    await p.goto(base + '#trainer-demo');
    await p.waitForSelector('#practiceDemoBadge:not([hidden])');
    await p.waitForSelector('#practiceStep:not([hidden])');
    await p.click('#practiceStep');

    const keysDuringDemo = await extraLocalKeys(p);
    T.check('#trainer-demo visit adds no extra localStorage keys beyond ppb-trainer-session',
      keysDuringDemo.length === 0,
      JSON.stringify(keysDuringDemo));

    await p.click('#practiceHome');
    await p.waitForSelector('#home:not([hidden])');
    await p.click('#practice');
    await p.waitForSelector('#trainer:not([hidden])');

    const restoredIdentity = await p.innerText('#practiceIdentity');
    const restoredTitle = await p.innerText('#practiceTitle');
    const restoredTree = await p.innerText('#practiceTree');
    const restoredEntries = await p.innerText('#practiceEntries');
    const restoredResult = await p.innerText('#practiceResult');
    const restoredAssign = await p.inputValue('#practiceAssignmentId');

    T.check('Home -> Practice restores Guided Standin session after #trainer-demo detour',
      !(await p.isVisible('#practiceDemoBadge')) &&
      restoredTitle.includes('Standin') &&
      await p.isVisible('#practiceRef') &&
      restoredAssign === 'BIO301-LabB' &&
      restoredIdentity === origIdentity &&
      restoredTree === origTree &&
      restoredEntries === origEntries &&
      restoredResult === origResult &&
      (await extraLocalKeys(p)).length === 0,
      `title=${restoredTitle} id=${restoredIdentity}`);

    await p.reload();
    await p.waitForSelector('#trainer:not([hidden])');
    T.check('restored Guided Standin session survives reload with zero extra localStorage keys',
      !(await p.isVisible('#practiceDemoBadge')) &&
      (await p.innerText('#practiceTitle')).includes('Standin') &&
      (await p.inputValue('#practiceAssignmentId')) === 'BIO301-LabB' &&
      (await p.innerText('#practiceIdentity')) === origIdentity &&
      /cleave/i.test(await p.innerText('#practiceTree')) &&
      (await p.innerText('#practiceEntries')).includes('Cleaved band shifted') &&
      (await extraLocalKeys(p)).length === 0);
  });

  await T.t('fresh #trainer-demo load never traps Tutorial or direct #trainer in Demo fixture', async () => {
    const s2 = await open();
    const p2 = s2.p;
    p2.setDefaultTimeout(4000);
    try {
      const base2 = p2.url().split('#')[0];
      await p2.goto(base2 + '#trainer-demo');
      await p2.reload();
      await p2.waitForSelector('#practiceDemoBadge:not([hidden])');
      await p2.waitForSelector('#practiceStep:not([hidden])');
      await p2.click('#practiceStep');

      await p2.click('#practiceHome');
      await p2.waitForSelector('#home:not([hidden])');
      await p2.click('#homeTutorial');
      await p2.waitForSelector('#tutorial:not([hidden])');
      await p2.click('#tutList .tut-nav-btn[data-mod="4"]');
      await p2.click('#tutorial [data-tut-practice]');
      await p2.waitForSelector('#trainer:not([hidden])');

      const tutTitle = await p2.innerText('#practiceTitle');
      const tutHash = await p2.evaluate(() => location.hash);
      T.check('Tutorial Module 5 Practice handoff opens Guided Standin after fresh #trainer-demo visit',
        !(await p2.isVisible('#practiceDemoBadge')) &&
        tutTitle.includes('Standin') &&
        await p2.isVisible('#practiceRef') &&
        tutHash === '#trainer',
        `title=${tutTitle} hash=${tutHash}`);

      await p2.goto(base2 + '#trainer-demo');
      await p2.waitForSelector('#practiceDemoBadge:not([hidden])');
      await p2.click('#practiceStep');
      await p2.goto(base2 + '#trainer');
      await p2.reload();
      await p2.waitForSelector('#trainer:not([hidden])');

      const directTitle = await p2.innerText('#practiceTitle');
      T.check('direct #trainer navigation and reload exits Demo fixture into Guided Standin',
        !(await p2.isVisible('#practiceDemoBadge')) &&
        directTitle.includes('Standin') &&
        await p2.isVisible('#practiceRef'),
        `title=${directTitle}`);
    } finally {
      T.check('no page errors (fresh demo -> tutorial)', !s2.errs.length, s2.errs.join(' | '));
      await s2.close();
    }
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
