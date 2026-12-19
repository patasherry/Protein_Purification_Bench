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
  await T.t('deferred workspace save ordering', async () => {
    const c = await open({cloud: true});
    const cp = c.p;
    cp.setDefaultTimeout(3000);
    let activeGate = null;
    const rename = async name => {
      if (!(await cp.isVisible('#projName'))) await cp.click('#projSettings > summary');
      await cp.fill('#projName', name);
      if (await cp.isVisible('#projName')) await cp.click('#projSettings > summary');
    };
    const readProjName = async () => {
      if (!(await cp.isVisible('#projName'))) await cp.click('#projSettings > summary');
      const v = await cp.inputValue('#projName');
      if (await cp.isVisible('#projName')) await cp.click('#projSettings > summary');
      return v;
    };
    try {
      const ch = H(cp);
      await ch.newProject('Save order initial');
      await rename('Save order edited');
      const gate1 = activeGate = c.storage.deferSetDoc();
      await cp.click('#homeBtn');
      await gate1.started;
      const callsBefore = c.storage.docCalls;
      await cp.click('#practice');
      await cp.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      T.check('trainer inactive while save pending',
        !(await cp.isVisible('#trainer')) && await cp.isVisible('#home') && !cp.url().endsWith('#trainer'));
      await cp.click('#practice');
      await cp.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      T.check('repeated activation ignored while pending',
        !(await cp.isVisible('#trainer')) && !cp.url().endsWith('#trainer') && c.storage.docCalls === callsBefore);
      gate1.release(); activeGate = null;
      await cp.waitForSelector('#trainer:not([hidden])');
      T.check('transition completes after save released',
        await cp.isVisible('#trainer') && cp.url().endsWith('#trainer'));
      await cp.click('#practiceHome');
      await cp.locator('.pcard').filter({hasText: 'Save order edited'}).first().click();
      await cp.waitForSelector('#projSettings');
      T.check('edit preserved after reopening project',
        (await readProjName()) === 'Save order edited');

      // Superseded by #homeQuick (which also awaits leaveWorkspace)
      await rename('Save order quick');
      const gate2 = activeGate = c.storage.deferSetDoc();
      await cp.click('#homeBtn');
      await gate2.started;
      await cp.click('#practice');
      await cp.click('#homeQuick');
      gate2.release(); activeGate = null;
      await cp.waitForSelector('.app:not([hidden])');
      await cp.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      T.check('superseded by quick does not reopen trainer',
        !(await cp.isVisible('#trainer')) && await cp.isVisible('.app') && !cp.url().endsWith('#trainer'));

      // Superseded by #homeTutorial
      await cp.click('#homeBtn');
      await cp.locator('.pcard').filter({hasText: 'Save order quick'}).first().click();
      await cp.waitForSelector('#projSettings');
      await rename('Save order tutorial');
      const gate3 = activeGate = c.storage.deferSetDoc();
      await cp.click('#homeBtn');
      await gate3.started;
      await cp.click('#practice');
      await cp.click('#homeTutorial');
      gate3.release(); activeGate = null;
      await cp.waitForSelector('#tutorial:not([hidden])');
      await cp.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      T.check('superseded by tutorial does not reopen trainer',
        !(await cp.isVisible('#trainer')) && await cp.isVisible('#tutorial') && cp.url().endsWith('#tutorial'));
    } finally {
      if (activeGate) { activeGate.release(); activeGate = null; }
      T.check('no page errors (deferred)', !c.errs.length, c.errs.join(' | '));
      await c.close();
    }
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
