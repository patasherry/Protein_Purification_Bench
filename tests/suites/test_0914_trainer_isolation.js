// quick: ^trainer: mode and shell$
// quick: ^home$
// quick: ^loading$
// quick: ^editing the workflow figure in place
// quick: ^UI: settings
// quick: ^quick fill:
const fs = require('fs');
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0914_trainer_isolation');
  const {p, errs, close} = await open();
  p.setDefaultTimeout(4000);

  await T.t('direct #instrument boot hides workspace header buttons', async () => {
    const base = p.url().split('#')[0];
    await p.goto(base + '#instrument');
    await p.reload();
    await p.waitForSelector('#instrument:not([hidden])');
    const hdr = await p.evaluate(() => ({
      homeBtnHidden: document.querySelector('#homeBtn').hidden === true,
      projOpenHidden: document.querySelector('#projOpen').hidden === true,
      projSaveHidden: document.querySelector('#projSave').hidden === true,
      appHidden: document.querySelector('.app').hidden === true,
    }));
    T.check('#projOpen and #projSave are hidden on direct #instrument boot',
      hdr.homeBtnHidden && hdr.projOpenHidden && hdr.projSaveHidden && hdr.appHidden,
      JSON.stringify(hdr));
  });

  await T.t('#trainer-demo clears to #trainer on standin reset or import and survives reload', async () => {
    const base = p.url().split('#')[0];
    await p.goto(base + '#trainer-demo');
    await p.reload();
    await p.waitForSelector('#trainer:not([hidden])');
    T.check('#trainer-demo shows #practiceDemoBadge initially', await p.isVisible('#practiceDemoBadge'));

    await p.click('#practiceNew');
    if (await p.isVisible('#practiceNewConfirmBtn')) await p.click('#practiceNewConfirmBtn');
    const hashAfterNew = await p.evaluate(() => location.hash);
    T.check('New session from #trainer-demo rewrites hash to #trainer and hides demo badge',
      hashAfterNew === '#trainer' && !(await p.isVisible('#practiceDemoBadge')),
      `hash=${hashAfterNew}`);

    await p.click('#practiceCleave');
    const treeBeforeReload = await p.innerText('#practiceTree');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#practiceSave')]);
    const standinPath = await dl.path();

    await p.reload();
    await p.waitForSelector('#trainer:not([hidden])');
    const hashAfterReload = await p.evaluate(() => location.hash);
    const treeAfterReload = await p.innerText('#practiceTree');
    T.check('1-node standin session survives reload after starting from #trainer-demo',
      hashAfterReload === '#trainer' &&
      !(await p.isVisible('#practiceDemoBadge')) &&
      /cleave/i.test(treeBeforeReload) &&
      /cleave/i.test(treeAfterReload),
      `hash=${hashAfterReload} tree=${treeAfterReload}`);

    await p.goto(base + '#trainer-demo');
    await p.waitForSelector('#practiceDemoBadge:not([hidden])');
    await p.setInputFiles('#practiceFile', standinPath);
    await p.waitForFunction(() => document.querySelector('#practiceDemoBadge').hidden === true);
    const hashAfterImport = await p.evaluate(() => location.hash);
    await p.reload();
    await p.waitForSelector('#trainer:not([hidden])');
    T.check('importing standin session at #trainer-demo clears hash to #trainer and survives reload',
      hashAfterImport === '#trainer' &&
      !(await p.isVisible('#practiceDemoBadge')) &&
      /cleave/i.test(await p.innerText('#practiceTree')),
      `hash=${hashAfterImport}`);
  });

  await T.t('global drag/drop and ? shortcut are ignored in #trainer and #tutorial', async () => {
    await p.click('#practiceHome');
    await p.waitForSelector('#home:not([hidden])');
    const h = H(p);
    await h.newProject('Drop Isolation Project');
    await h.addRun(src('his'));
    const [projDl] = await Promise.all([p.waitForEvent('download'), p.click('#projSave')]);
    const projJson = fs.readFileSync(await projDl.path(), 'utf8');

    await p.click('#homeBtn');
    await p.waitForSelector('#home:not([hidden])');
    await p.click('#practice');
    await p.waitForSelector('#trainer:not([hidden])');
    await p.evaluate(() => document.querySelectorAll('#toast .pill').forEach(el => el.click()));

    const snap = sel => p.evaluate(s => ({
      traces: document.querySelectorAll('#list .trace').length,
      toastText: (document.querySelector('#toast') || {}).textContent || '',
      toastPills: document.querySelectorAll('#toast .pill').length,
      appHidden: !!(document.querySelector('.app') && document.querySelector('.app').hidden),
      homeHidden: !!(document.querySelector('#home') && document.querySelector('#home').hidden),
      modeVisible: !!(document.querySelector(s) && !document.querySelector(s).hidden),
      dropOver: !!(document.querySelector('#drop') && document.querySelector('#drop').classList.contains('over')),
    }), sel);

    const preTrainer = await snap('#trainer');
    const trainerCsv = await p.evaluate(() => {
      const target = document.querySelector('#trainer');
      const dt1 = new DataTransfer();
      dt1.items.add(new File(['time,uv\n0,1\n1,5\n2,1\n'], 'synth.csv', {type: 'text/csv'}));
      target.dispatchEvent(new DragEvent('dragenter', {dataTransfer: dt1, bubbles: true, cancelable: true}));
      const dropOverAfterEnter = document.querySelector('#drop').classList.contains('over');
      const dt2 = new DataTransfer();
      dt2.items.add(new File(['time,uv\n0,1\n1,5\n2,1\n'], 'synth.csv', {type: 'text/csv'}));
      const dropEv = new DragEvent('drop', {dataTransfer: dt2, bubbles: true, cancelable: true});
      target.dispatchEvent(dropEv);
      return {dropOverAfterEnter, defaultPrevented: dropEv.defaultPrevented};
    });
    await p.waitForTimeout(300);
    const postTrainerCsv = await snap('#trainer');
    T.check('CSV dragenter/drop inside #trainer prevents default without #drop.over or trace load',
      !trainerCsv.dropOverAfterEnter &&
      trainerCsv.defaultPrevented === true &&
      postTrainerCsv.modeVisible &&
      postTrainerCsv.appHidden &&
      postTrainerCsv.traces === preTrainer.traces &&
      postTrainerCsv.toastPills === 0 &&
      postTrainerCsv.toastText === '',
      JSON.stringify({trainerCsv, preTrainer, postTrainerCsv}));

    const trainerJson = await p.evaluate(rawProj => {
      const target = document.querySelector('#trainer');
      const dt1 = new DataTransfer();
      dt1.items.add(new File([rawProj], 'bench-proj.json', {type: 'application/json'}));
      const ev1 = new DragEvent('drop', {dataTransfer: dt1, bubbles: true, cancelable: true});
      target.dispatchEvent(ev1);
      const dt2 = new DataTransfer();
      dt2.items.add(new File(['{}'], 'not-proj.json', {type: 'application/json'}));
      const ev2 = new DragEvent('drop', {dataTransfer: dt2, bubbles: true, cancelable: true});
      target.dispatchEvent(ev2);
      return {p1: ev1.defaultPrevented, p2: ev2.defaultPrevented};
    }, projJson);
    await p.waitForTimeout(400);
    const postTrainerJson = await snap('#trainer');
    T.check('Bench project and arbitrary JSON drops inside #trainer stay in #trainer with no project import or toast',
      trainerJson.p1 === true &&
      trainerJson.p2 === true &&
      postTrainerJson.modeVisible &&
      postTrainerJson.appHidden &&
      postTrainerJson.homeHidden &&
      postTrainerJson.toastPills === 0 &&
      postTrainerJson.toastText === '',
      JSON.stringify({trainerJson, postTrainerJson}));

    if (!(await p.isVisible('#trainer'))) {
      await p.goto(p.url().split('#')[0] + '#trainer');
      await p.waitForSelector('#trainer:not([hidden])');
    }
    await p.focus('#practiceNew');
    await p.keyboard.press('?');
    await p.waitForTimeout(150);
    const keysOpenInTrainer = await p.evaluate(() => {
      const d = document.querySelector('#keysModal');
      return !!(d && (d.open || d.classList.contains('open')));
    });
    T.check('pressing ? inside #trainer does not open #keysModal',
      !keysOpenInTrainer && !(await p.isVisible('#keysModal')),
      `keysOpen=${keysOpenInTrainer}`);
    if (keysOpenInTrainer) await p.keyboard.press('Escape');

    await p.click('#practiceHome');
    await p.waitForSelector('#home:not([hidden])');
    await p.click('#homeTutorial');
    await p.waitForSelector('#tutorial:not([hidden])');
    await p.evaluate(() => document.querySelectorAll('#toast .pill').forEach(el => el.click()));

    await p.focus('#tutNext');
    await p.keyboard.press('?');
    await p.waitForTimeout(150);
    const keysOpenInTut = await p.evaluate(() => {
      const d = document.querySelector('#keysModal');
      return !!(d && (d.open || d.classList.contains('open')));
    });
    if (keysOpenInTut) await p.keyboard.press('Escape');

    const preTut = await snap('#tutorial');
    await p.evaluate(rawProj => {
      const target = document.querySelector('#tutorial');
      const dt = new DataTransfer();
      dt.items.add(new File([rawProj], 'bench-proj.json', {type: 'application/json'}));
      target.dispatchEvent(new DragEvent('drop', {dataTransfer: dt, bubbles: true, cancelable: true}));
    }, projJson);
    await p.waitForTimeout(300);
    const postTut = await snap('#tutorial');
    T.check('JSON drop and ? shortcut inside #tutorial do not import project or open #keysModal',
      postTut.modeVisible &&
      postTut.appHidden &&
      postTut.traces === preTut.traces &&
      postTut.toastPills === 0 &&
      !keysOpenInTut,
      JSON.stringify({postTut, keysOpenInTut}));
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
