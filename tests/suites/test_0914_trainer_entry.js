// quick: ^trainer: mode and shell$
const {open, suite, H, src, fs} = require('../lib/harness');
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
  await T.t('session reset confirmation and demo entry', async () => {
    const s = await open();
    const sp = s.p;
    sp.setDefaultTimeout(3000);
    const dlJson = async () => {
      const dl = sp.waitForEvent('download');
      await sp.click('#practiceSave');
      return JSON.parse(fs.readFileSync(await (await dl).path(), 'utf8'));
    };
    try {
      await sp.click('#practice');
      await sp.waitForSelector('#trainer:not([hidden])');

      const emptyId0 = await sp.innerText('#practiceIdentity');
      await sp.click('#practiceNew');
      const emptyId1 = await sp.innerText('#practiceIdentity');
      T.check('empty session resets immediately without confirmation',
        !(await sp.isVisible('#practiceConfirm')) && emptyId1 !== emptyId0);

      await sp.selectOption('#practiceExpectation', 'improvement');
      await sp.fill('#practiceReason', 'Expect His6-SUMO-Standin to bind Ni-NTA');
      const rawDraftBefore = await sp.evaluate(() => localStorage.getItem('ppb-trainer-session'));
      await sp.click('#practiceNew');
      const draftPromptShown = await sp.isVisible('#practiceConfirm') &&
        await sp.isVisible('#practiceConfirmYes') && await sp.isVisible('#practiceConfirmNo');
      if (await sp.isVisible('#practiceConfirmNo')) await sp.click('#practiceConfirmNo');
      const rawDraftAfter = await sp.evaluate(() => localStorage.getItem('ppb-trainer-session'));
      T.check('pending prediction input requires confirmation and cancel preserves draft',
        draftPromptShown && !(await sp.isVisible('#practiceConfirm')) &&
        rawDraftAfter === rawDraftBefore &&
        (await sp.inputValue('#practiceExpectation')) === 'improvement' &&
        (await sp.inputValue('#practiceReason')) === 'Expect His6-SUMO-Standin to bind Ni-NTA');

      if ((await sp.inputValue('#practiceExpectation')) !== 'improvement') {
        await sp.selectOption('#practiceExpectation', 'improvement');
        await sp.fill('#practiceReason', 'Expect His6-SUMO-Standin to bind Ni-NTA');
      }
      await sp.click('#practiceColumn');
      await sp.click('[data-measure=A280]');
      await sp.click('#practiceTree [data-index="0"]');
      await sp.fill('#practiceNoteForm [name=observation]', 'Strong elution peak at 280 nm');
      await sp.fill('#practiceNoteForm [name=interpretation]', 'Tagged His6-SUMO-Standin captured on Ni-NTA');
      await sp.fill('#practiceNoteForm [name=confidence]', 'High given N-terminal His6 tag');
      await sp.click('#practiceNoteForm button');

      const beforeRaw = await sp.evaluate(() => localStorage.getItem('ppb-trainer-session'));
      const beforeSession = JSON.parse(beforeRaw);
      const beforeExport = await dlJson();
      const beforeEntries = await sp.innerText('#practiceEntries');
      const beforePrediction = await sp.innerText('#practicePrediction');
      const beforeCurrent = await sp.getAttribute('#practiceTree [aria-current=true]', 'data-index');

      await sp.click('#practiceNew');
      const confirmVisible = await sp.isVisible('#practiceConfirm') &&
        await sp.isVisible('#practiceConfirmYes') && await sp.isVisible('#practiceConfirmNo');
      const focusOnPrompt = await sp.evaluate(() =>
        ['practiceConfirmNo', 'practiceConfirmYes'].includes(document.activeElement?.id));
      const midRaw = await sp.evaluate(() => localStorage.getItem('ppb-trainer-session'));
      if (await sp.isVisible('#practiceConfirmNo')) await sp.click('#practiceConfirmNo');
      const focusReturned = await sp.evaluate(() => document.activeElement?.id === 'practiceNew');
      const confirmHidden = !(await sp.isVisible('#practiceConfirm'));

      const afterRaw = await sp.evaluate(() => localStorage.getItem('ppb-trainer-session'));
      const afterSession = JSON.parse(afterRaw);
      const afterExport = await dlJson();
      const afterEntries = await sp.innerText('#practiceEntries');
      const afterPrediction = await sp.innerText('#practicePrediction');
      const afterCurrent = await sp.getAttribute('#practiceTree [aria-current=true]', 'data-index');

      T.check('cancel #practiceNew preserves Standin session, notes and predictions',
        confirmVisible && focusOnPrompt && confirmHidden && focusReturned &&
        midRaw === beforeRaw && afterRaw === beforeRaw &&
        afterSession.id === beforeSession.id &&
        afterSession.seed === beforeSession.seed &&
        afterSession.nodes.length === 2 &&
        afterSession.selectedDecisionId === beforeSession.nodes[0].decisionId &&
        JSON.stringify(afterExport) === JSON.stringify(beforeExport) &&
        beforeCurrent === '0' && afterCurrent === '0' &&
        afterEntries === beforeEntries &&
        afterEntries.includes('Tagged His6-SUMO-Standin captured on Ni-NTA') &&
        afterPrediction === beforePrediction &&
        afterPrediction.includes('Expect an improvement') &&
        afterPrediction.includes('Expect His6-SUMO-Standin to bind Ni-NTA'),
        `confirm=${confirmVisible} nodes=${afterSession.nodes.length} sameRaw=${afterRaw === beforeRaw}`);

      if (afterSession.nodes.length === 0) await sp.click('#practiceColumn');
      const preReset = JSON.parse(await sp.evaluate(() => localStorage.getItem('ppb-trainer-session')));
      await sp.click('#practiceNew');
      const confirmBtnShown = await sp.isVisible('#practiceConfirmYes');
      if (confirmBtnShown) await sp.click('#practiceConfirmYes');
      const focusAfterConfirm = await sp.evaluate(() => document.activeElement?.id === 'practiceNew');
      const postReset = JSON.parse(await sp.evaluate(() => localStorage.getItem('ppb-trainer-session')));
      T.check('confirm #practiceNew replaces session with fresh empty Standin session',
        confirmBtnShown && focusAfterConfirm && !(await sp.isVisible('#practiceConfirm')) &&
        postReset.scenario === 'standin' && postReset.nodes.length === 0 &&
        postReset.id !== preReset.id && await sp.locator('#practiceTree li').count() === 0 &&
        !(await sp.isVisible('#practiceNotebook')),
        `confirmBtn=${confirmBtnShown} nodes=${postReset.nodes.length} newId=${postReset.id !== preReset.id}`);

      const demoHiddenInStandin = !(await sp.isVisible('#practiceDemo')) && !(await sp.isVisible('#practiceDemoBadge'));
      await sp.goto(sp.url().split('#')[0] + '#trainer-demo');
      const inDemoViaHash = sp.url().endsWith('#trainer-demo') &&
        (await sp.innerText('#practiceTitle')) === 'Practice demo' &&
        await sp.isVisible('#practiceDemoBadge') &&
        !(await sp.isVisible('#practiceDemo')) &&
        await sp.isVisible('#practiceStep') &&
        await sp.isVisible('#practiceObserve');
      let stepOk = false, obsOk = false, reloadDemoOk = false, bootDemoOk = false, importDemoOk = false;
      if (await sp.isVisible('#practiceStep') && await sp.isVisible('#practiceObserve')) {
        await sp.click('#practiceStep');
        stepOk = (await sp.innerText('#practiceResult')).includes('Practice step 1');
        await sp.click('#practiceObserve');
        obsOk = (await sp.innerText('#practiceResult')).includes('Observation 1');
        const demoExport = await dlJson();
        await sp.reload();
        reloadDemoOk = (await sp.innerText('#practiceTitle')) === 'Practice demo' &&
          await sp.isVisible('#practiceDemoBadge') &&
          await sp.locator('#practiceTree li').count() === 2;
        await sp.evaluate(() => localStorage.removeItem('ppb-trainer-session'));
        await sp.reload();
        bootDemoOk = (await sp.innerText('#practiceTitle')) === 'Practice demo' &&
          await sp.isVisible('#practiceDemoBadge') &&
          await sp.locator('#practiceTree li').count() === 0;
        await sp.click('#practiceNew');
        const backToStandin = sp.url().endsWith('#trainer') &&
          !(await sp.isVisible('#practiceDemoBadge')) &&
          (await sp.innerText('#practiceTitle')).includes('Standin');
        await sp.setInputFiles('#practiceFile', {
          name: 'demo-session.json',
          mimeType: 'application/json',
          buffer: Buffer.from(JSON.stringify(demoExport))
        });
        await sp.getByText('Session ' + demoExport.id, {exact: false}).first().waitFor();
        importDemoOk = backToStandin &&
          (await sp.innerText('#practiceTitle')) === 'Practice demo' &&
          await sp.isVisible('#practiceDemoBadge') &&
          await sp.isVisible('#practiceStep') &&
          await sp.isVisible('#practiceObserve') &&
          await sp.locator('#practiceTree li').count() === 2;
      }
      T.check('#practiceDemo hidden in standin while #trainer-demo and demo import work',
        demoHiddenInStandin && inDemoViaHash && stepOk && obsOk && reloadDemoOk && bootDemoOk && importDemoOk,
        `hidden=${demoHiddenInStandin} hash=${inDemoViaHash} step=${stepOk} obs=${obsOk} reload=${reloadDemoOk} boot=${bootDemoOk} import=${importDemoOk}`);
    } finally {
      T.check('no page errors (reset & demo)', !s.errs.length, s.errs.join(' | '));
      await s.close();
    }
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
