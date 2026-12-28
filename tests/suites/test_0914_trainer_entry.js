// quick: ^trainer: mode and shell$
// quick: ^tutorial: interactive protein purification guide$
// quick: ^home$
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
  await T.t('new session confirmation and demo fixture access', async () => {
    const d = await open();
    const dp = d.p;
    dp.setDefaultTimeout(3000);
    const readSession = () => dp.evaluate(() => {
      const raw = localStorage.getItem('ppb-trainer-session');
      return {raw, parsed: raw ? JSON.parse(raw) : null};
    });
    try {
      await dp.click('#practice');
      await dp.waitForSelector('#trainer:not([hidden])');
      T.check('practiceDemo hidden on standard #trainer entry', !(await dp.isVisible('#practiceDemo')));
      T.check('demo badge hidden in Guided Standin', !(await dp.isVisible('#practiceDemoBadge')));

      // Empty session without pending form input resets immediately without confirmation.
      const emptyBefore = await readSession();
      await dp.click('#practiceNew');
      const emptyAfter = await readSession();
      T.check('empty session resets immediately without confirmation',
        !(await dp.isVisible('#practiceNewConfirm')) &&
        emptyAfter.parsed && emptyBefore.parsed &&
        emptyAfter.parsed.id !== emptyBefore.parsed.id &&
        emptyAfter.parsed.nodes.length === 0);

      // Pending form input on an empty session still triggers confirmation.
      await dp.fill('#practiceReason', 'Draft reasoning before first op');
      await dp.click('#practiceNew');
      const draftConfirmVisible = await dp.isVisible('#practiceNewConfirm');
      const draftFocusId = await dp.evaluate(() => document.activeElement && document.activeElement.id);
      if (draftConfirmVisible) await dp.click('#practiceNewCancel');
      const draftAfterCancel = await dp.inputValue('#practiceReason');
      T.check('pending form input requires confirmation and cancel preserves draft',
        draftConfirmVisible && draftFocusId === 'practiceNewCancel' &&
        !(await dp.isVisible('#practiceNewConfirm')) &&
        draftAfterCancel === 'Draft reasoning before first op');

      // Record an operation, a prediction, and a notebook entry.
      await dp.selectOption('#practiceExpectation', 'loss');
      await dp.fill('#practiceReason', 'Fusion binds Ni resin; flow-through loses target');
      await dp.click('#practiceColumn');
      await dp.fill('#practiceNoteForm [name=observation]', 'Single peak observed');
      await dp.fill('#practiceNoteForm [name=interpretation]', 'Target retained on column');
      await dp.fill('#practiceNoteForm [name=confidence]', 'Moderate');
      await dp.click('#practiceNoteForm button[type=submit]');

      const beforeReset = await readSession();
      const predBefore = await dp.innerText('#practicePrediction');
      const notesBefore = await dp.innerText('#practiceEntries');

      // Click #practiceNew and cancel: session must remain 100% intact.
      await dp.click('#practiceNew');
      const confirmShown = await dp.isVisible('#practiceNewConfirm');
      if (confirmShown) {
        const focusOnOpen = await dp.evaluate(() => document.activeElement && document.activeElement.id);
        await dp.click('#practiceNewCancel');
        const focusOnCancel = await dp.evaluate(() => document.activeElement && document.activeElement.id);
        T.check('cancel returns focus to #practiceNew',
          focusOnOpen === 'practiceNewCancel' && focusOnCancel === 'practiceNew');
      }
      const afterCancel = await readSession();
      T.check('cancel preserves session id, seed, nodes, selected decision, localStorage, prediction, and notes',
        confirmShown &&
        afterCancel.raw === beforeReset.raw &&
        afterCancel.parsed.id === beforeReset.parsed.id &&
        afterCancel.parsed.seed === beforeReset.parsed.seed &&
        JSON.stringify(afterCancel.parsed.nodes) === JSON.stringify(beforeReset.parsed.nodes) &&
        afterCancel.parsed.selectedDecisionId === beforeReset.parsed.selectedDecisionId &&
        await dp.innerText('#practicePrediction') === predBefore &&
        await dp.innerText('#practiceEntries') === notesBefore,
        confirmShown ? `id ${beforeReset.parsed.id} vs ${afterCancel.parsed.id}` : 'confirmation did not appear; session overwritten immediately');

      // Click #practiceNew and confirm: fresh session replaces old session.
      await dp.click('#practiceNew');
      await dp.waitForSelector('#practiceNewConfirm:not([hidden])');
      await dp.click('#practiceNewConfirmBtn');
      const afterConfirm = await readSession();
      T.check('confirm replaces session with fresh empty session and new id',
        !(await dp.isVisible('#practiceNewConfirm')) &&
        afterConfirm.parsed.id !== beforeReset.parsed.id &&
        afterConfirm.parsed.nodes.length === 0 &&
        !(await dp.isVisible('#practicePrediction')) &&
        (await dp.locator('#practiceEntries article').count()) === 0);

      // Navigate via #trainer-demo hash: enters Practice demo cleanly with indicator and operable controls.
      await dp.goto(dp.url().split('#')[0] + '#trainer-demo');
      await dp.waitForSelector('#practiceStep:not([hidden])');
      T.check('trainer-demo enters Practice demo with badge and operable controls',
        (await dp.innerText('#practiceTitle')) === 'Practice demo' &&
        await dp.isVisible('#practiceDemoBadge') &&
        await dp.isVisible('#practiceStep') &&
        await dp.isVisible('#practiceObserve'));
      await dp.click('#practiceStep');
      await dp.click('#practiceObserve');
      const demoSession = await readSession();
      T.check('demo Step and Observe record nodes',
        demoSession.parsed.scenario === 'demo' && demoSession.parsed.nodes.length === 2);
    } finally {
      T.check('no page errors (confirm/demo)', !d.errs.length, d.errs.join(' | '));
      await d.close();
    }
  });
  await T.t('Home discoverability and Tutorial Module 5 and 8 handoff', async () => {
    const t = await open();
    const tp = t.p;
    tp.setDefaultTimeout(5000);
    async function exportedRuns(){
      const [download] = await Promise.all([tp.waitForEvent('download'), tp.click('#projSave')]);
      return JSON.parse(require('fs').readFileSync(await download.path(), 'utf8')).runs;
    }
    try {
      const practiceTitle = (await tp.getAttribute('#practice', 'title')) || '';
      const tutTitle = (await tp.getAttribute('#homeTutorial', 'title')) || '';
      const exTitle = (await tp.getAttribute('#homeExample', 'title')) || '';
      T.check('Home #practice has descriptive title explaining simulated exercise',
        practiceTitle.trim().length >= 25 &&
        /simulated|trainer|exercise/i.test(practiceTitle) &&
        practiceTitle !== tutTitle && practiceTitle !== exTitle,
        practiceTitle || '(missing title)');

      const th = H(tp);
      await th.newProject('Tutorial trainer isolation');
      await th.addRun(src('his'));
      const beforeRuns = await exportedRuns();
      await tp.click('#homeBtn');
      await tp.waitForSelector('#home:not([hidden])');

      await tp.click('#homeTutorial');
      await tp.waitForSelector('#tutorial:not([hidden])');

      const handoffMods = [];
      const atEndFlags = [];
      for (let i = 0; i < 8; i++) {
        await tp.click(`#tutList .tut-nav-btn[data-mod="${i}"]`);
        const btn = tp.getByRole('button', {name: 'Practice this in Virtual Bench Trainer →'});
        const n = await btn.count();
        if (n > 0 && await btn.first().isVisible()) {
          handoffMods.push(i + 1);
          const belowQuiz = await tp.evaluate(() => {
            const q = document.querySelector('#tutStage .tut-quiz');
            const b = [...document.querySelectorAll('#tutStage button')].find(el => el.textContent.trim() === 'Practice this in Virtual Bench Trainer →');
            if (!q || !b) return false;
            return b.getBoundingClientRect().top >= q.getBoundingClientRect().bottom - 1;
          });
          atEndFlags.push(belowQuiz);
        }
      }
      T.check('Practice handoff button appears at end of Tutorial Modules 5 and 8 only',
        JSON.stringify(handoffMods) === '[5,8]' && atEndFlags.length === 2 && atEndFlags.every(Boolean),
        `modules=${JSON.stringify(handoffMods)} belowQuiz=${JSON.stringify(atEndFlags)}`);

      // Module 5 (0-based data-mod="4"): complete Quick Check, hand off to Virtual Bench Trainer, return Home, resume via #homeTutResume.
      await tp.click('#tutList .tut-nav-btn[data-mod="4"]');
      await tp.click('#tutStage button.tut-opt[data-qi="0"][data-oi="0"]');
      const btn5 = tp.getByRole('button', {name: 'Practice this in Virtual Bench Trainer →'});
      const hasBtn5 = (await btn5.count()) === 1 && await btn5.isVisible();
      if (hasBtn5) {
        await btn5.click();
        await tp.waitForSelector('#trainer:not([hidden])');
        const hash5 = await tp.evaluate(() => location.hash);
        const title5 = (await tp.innerText('#practiceTitle')).trim();
        const standin5 = await tp.isVisible('#trainer') &&
          title5 === 'His6-SUMO-Standin · Guided' &&
          await tp.isVisible('#practiceRef') &&
          !(await tp.isVisible('#practiceDemoBadge')) &&
          !(await tp.isVisible('#tutorial')) &&
          !(await tp.isVisible('.app')) &&
          !(await tp.isVisible('#home')) &&
          !(await tp.isVisible('#homeBtn')) &&
          !(await tp.isVisible('#projOpen')) &&
          !(await tp.isVisible('#projSave')) &&
          hash5 === '#trainer';
        await tp.click('#practiceCleave');
        const cleaveTxt = await tp.innerText('#practiceResult');
        T.check('Module 5 handoff opens Guided Standin at #trainer and hides tutorial, app, and workspace header controls',
          standin5 && /Cleavage step completed/.test(cleaveTxt),
          `title=${title5} hash=${hash5} result=${cleaveTxt}`);

        await tp.click('#practiceHome');
        await tp.waitForSelector('#home:not([hidden])');
        const resume5Visible = await tp.isVisible('#homeTutResume');
        const pcardCount5 = await tp.locator('#projList .pcard').count();
        if (resume5Visible) {
          await tp.click('#homeTutResume');
          await tp.waitForSelector('#tutorial:not([hidden])');
        }
        const kicker5 = ((await tp.textContent('#tutStage .tut-mod-kicker')) || '').trim();
        const cur5 = await tp.getAttribute('#tutList .tut-nav-btn[aria-current="step"]', 'data-mod');
        const prog5 = (await tp.innerText('#tutProgText')).trim();
        T.check('returning Home and clicking #homeTutResume resumes at Module 5 with progress and project card intact',
          resume5Visible && pcardCount5 === 1 &&
          await tp.isVisible('#tutorial') &&
          kicker5 === 'Module 5 of 8' && cur5 === '4' &&
          prog5 === '1 / 8 completed' &&
          await tp.isVisible('#tutStage .tut-fb.ok'),
          `resume=${resume5Visible} pcards=${pcardCount5} kicker=${kicker5} cur=${cur5} prog=${prog5}`);
      } else {
        T.check('Module 5 handoff opens Guided Standin at #trainer and hides tutorial, app, and workspace header controls',
          false, 'Module 5 trainer handoff button missing');
        T.check('returning Home and clicking #homeTutResume resumes at Module 5 with progress and project card intact',
          false, 'Module 5 trainer handoff button missing');
      }

      // Module 8 (0-based data-mod="7"): complete Quick Check, hand off to Virtual Bench Trainer, return Home, resume via #homeTutResume, verify project untouched.
      if (!(await tp.isVisible('#tutorial'))) {
        await tp.click('#homeTutorial');
        await tp.waitForSelector('#tutorial:not([hidden])');
      }
      await tp.click('#tutList .tut-nav-btn[data-mod="7"]');
      await tp.click('#tutStage button.tut-opt[data-qi="0"][data-oi="0"]');
      await tp.click('#tutStage button.tut-opt[data-qi="1"][data-oi="1"]');
      await tp.click('#tutStage button.tut-opt[data-qi="2"][data-oi="2"]');
      const btn8 = tp.getByRole('button', {name: 'Practice this in Virtual Bench Trainer →'});
      const hasBtn8 = (await btn8.count()) === 1 && await btn8.isVisible();
      if (hasBtn8) {
        await btn8.click();
        await tp.waitForSelector('#trainer:not([hidden])');
        const hash8 = await tp.evaluate(() => location.hash);
        const title8 = (await tp.innerText('#practiceTitle')).trim();
        const treeTxt8 = await tp.innerText('#practiceTree');
        const resTxt8 = await tp.innerText('#practiceResult');
        T.check('Module 8 handoff opens Guided Standin at #trainer with prior trainer session intact and tutorial/app hidden',
          await tp.isVisible('#trainer') &&
          title8 === 'His6-SUMO-Standin · Guided' &&
          !(await tp.isVisible('#practiceDemoBadge')) &&
          !(await tp.isVisible('#tutorial')) &&
          !(await tp.isVisible('.app')) &&
          !(await tp.isVisible('#home')) &&
          !(await tp.isVisible('#homeBtn')) &&
          !(await tp.isVisible('#projOpen')) &&
          !(await tp.isVisible('#projSave')) &&
          hash8 === '#trainer' &&
          /Attempt 1 → cleave/.test(treeTxt8) &&
          /Cleavage step completed/.test(resTxt8),
          `title=${title8} hash=${hash8} tree=${treeTxt8}`);

        await tp.click('#practiceHome');
        await tp.waitForSelector('#home:not([hidden])');
        const resume8Visible = await tp.isVisible('#homeTutResume');
        if (resume8Visible) {
          await tp.click('#homeTutResume');
          await tp.waitForSelector('#tutorial:not([hidden])');
        }
        const kicker8 = ((await tp.textContent('#tutStage .tut-mod-kicker')) || '').trim();
        const cur8 = await tp.getAttribute('#tutList .tut-nav-btn[aria-current="step"]', 'data-mod');
        const prog8 = (await tp.innerText('#tutProgText')).trim();
        await tp.click('#homeBtn');
        await tp.waitForSelector('#home:not([hidden])');
        const pcardCount8 = await tp.locator('#projList .pcard').count();
        await tp.locator('.pcard').filter({hasText: 'Tutorial trainer isolation'}).first().click();
        await tp.waitForSelector('#projSave:not([hidden])');
        const afterRuns = await exportedRuns();
        T.check('returning Home and clicking #homeTutResume resumes at Module 8 and research project data is untouched',
          resume8Visible &&
          kicker8 === 'Module 8 of 8' && cur8 === '7' &&
          prog8 === '2 / 8 completed' &&
          pcardCount8 === 1 &&
          beforeRuns.length > 0 && afterRuns.length === beforeRuns.length &&
          afterRuns[0].name === beforeRuns[0].name &&
          JSON.stringify(afterRuns[0].uvs) === JSON.stringify(beforeRuns[0].uvs),
          `resume=${resume8Visible} kicker=${kicker8} cur=${cur8} prog=${prog8} pcards=${pcardCount8}`);
      } else {
        T.check('Module 8 handoff opens Guided Standin at #trainer with prior trainer session intact and tutorial/app hidden',
          false, 'Module 8 trainer handoff button missing');
        T.check('returning Home and clicking #homeTutResume resumes at Module 8 and research project data is untouched',
          false, 'Module 8 trainer handoff button missing');
      }
    } finally {
      T.check('no page errors (tutorial handoff)', !t.errs.length, t.errs.join(' | '));
      await t.close();
    }
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
