// quick: ^trainer: history$
// quick: ^trainer: mode and shell$
// quick: ^trainer: panels$
// quick: ^trainer: session and state$
const {open, suite, fs} = require('../lib/harness');
(async () => {
  const T = suite('test_0916_trainer_notebook');
  const {p,errs,close} = await open();
  p.setDefaultTimeout(5000);
  const download = async () => {
    const file = p.waitForEvent('download');
    await p.click('#practiceSave');
    return JSON.parse(fs.readFileSync(await (await file).path(), 'utf8'));
  };
  const upload = data => p.setInputFiles('#practiceFile', {
    name:'session.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(data))
  });
  const reopen = async data => {
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceConfirmYes')) await p.click('#practiceConfirmYes');
    await upload(data);
    await p.getByText(data.id,{exact:false}).first().waitFor();
  };
  const select = i => p.click('#practiceTree [data-index="' + i + '"]');
  const measure = async () => {
    await p.click('[data-measure=A280]');
    return p.innerText('#practiceResult');
  };
  const note = async values => {
    for (const [name,value] of Object.entries(values)) await p.fill('#practiceNoteForm [name='+name+']', value);
    await p.click('#practiceNoteForm button');
  };
  const text = () => p.innerText('#trainer');
  const fields = {observation:'α <em>literal</em>\nSecond line', interpretation:'Two possibilities', confidence:'Still uncertain'};
  await T.t('Standin notebook', async () => {
    await p.click('#practice');
    await p.click('#practiceNew');
    T.check('Guided Standin', /Standin.*Guided/.test(await p.innerText('#practiceTitle')));
    await p.click('#practiceColumn');
    const legacy = await download();
    delete legacy.selectedDecisionId;
    for (const key of ['notes','decisionId','attemptId']) delete legacy.nodes[0][key];
    // Import a known annotation on both builds. Check its content before using the new form.
    const fixture = structuredClone(legacy);
    fixture.nodes[0].notes = [fields];
    await reopen(fixture);
    if (!T.check('imported decision displays its three recorded fields',
        await text().then(t => Object.values(fields).every(v => t.includes(v))))) return;
    T.check('literal markup',await p.locator('#practiceEntries em').count() === 0);
    await reopen(legacy);
    T.check('old history retained without notes',await p.locator('#practiceTree li').count() === 1 &&
      await p.locator('#practiceEntries article').count() === 0);
    const saved = await download();
    const plain = await measure();
    await reopen(saved);
    await note({ ...fields, observation:'Neutrality' });
    const annotated = await measure();
    T.check('same sample and ordinal give identical finite AU', /^\d+\.\d+ AU$/.test(plain) && annotated === plain);
    await reopen(saved);
    await measure();
    await select(0);
    await p.click('[data-measure=activity]');
    await select(1);
    const state = async () => JSON.stringify([await p.innerText('#practiceSample'),
      await p.innerText('#practiceInput'),await p.inputValue('#practiceInput'),
      await p.innerText('#practiceResult'),await p.locator('#practiceTree li').count()]);
    const before = await state();
    await note(fields);
    T.check('annotation preserves earlier decision and resources',before === await state() &&
      await p.getAttribute('#practiceTree [aria-current=true]','data-index') === '1');
    await p.reload();
    const entries = () => p.innerText('#practiceEntries');
    const branch = async () => {
      const t = await entries();
      return Object.values(fields).every(v => t.includes(v));
    };
    T.check('reload restores decision and note',await branch() && before === await state());
    await select(2);
    T.check('sibling isolation',!(await entries()).includes(fields.confidence));
    await select(0);
    await note({...fields,observation:'Shared observation',confidence:'Shared confidence'});
    const data = await download();
    T.check('stable identities', new Set(data.nodes.map(n=>n.decisionId)).size === 3 &&
      data.nodes[1].attemptId !== data.nodes[2].attemptId);
    await reopen(data);
    for (const i of [1,2]) {
      await select(i);
      T.check('shared once and correct branch '+i,(await entries()).split('Shared observation').length === 2 &&
        await branch() === (i === 1));
    }
    const invalid = {...data,id:'invalid',selectedDecisionId:'dangling'};
    await upload(invalid);
    await p.waitForSelector('#practiceNotice:not(:empty)');
    T.check('bad reference preserves active session',(await download()).id === data.id);
  });
  await T.t('Standin predictions', async () => {
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceConfirmYes')) await p.click('#practiceConfirmYes');
    const start = await download();
    T.check('prediction scenario',start.scenario === 'standin');
    await p.click('#practiceColumn');
    const fixture = await download();
    fixture.nodes[0].prediction = {choice:'loss',reason:'I expect fewer peaks <b>here</b>'};
    await reopen(fixture);
    const imported = await text();
    if (!T.check('recorded expectation and reason accompany the column result',
      imported.includes('Expect a loss') && imported.includes(fixture.nodes[0].prediction.reason) &&
      imported.includes('Peak height'))) return;
    const prediction = () => p.innerText('#practicePrediction');
    const trace = async () => {
      const points = await p.getAttribute('#practiceResult polyline','points');
      return points.trim().split(/[ ,]+/).map(Number);
    };
    await reopen(start);
    const balance = await p.innerText('#practiceSample');
    await p.selectOption('#practiceExpectation','loss');
    await p.fill('#practiceReason','The second peak could be smaller.');
    T.check('no resource charge for predicting',balance === await p.innerText('#practiceSample'));
    await p.click('#practiceColumn');
    const firstTrace = await trace();
    const expected = await prediction();
    T.check('loss and explanation',expected.includes('Expect a loss') && expected.includes('second peak'));
    const column = await download();
    await reopen(column);
    T.check('prediction survives round trip',await prediction() === expected);
    await reopen(start);
    await p.click('#practiceColumn');
    const skipped = await download();
    const secondTrace = await trace();
    T.check('skipped action completes without inheritance',skipped.nodes.length === 1 &&
      skipped.nodes[0].prediction === null && (await prediction()).includes('No prediction'));
    T.check('complete numeric trace unchanged',firstTrace.length > 2 && firstTrace.every(Number.isFinite) &&
      firstTrace.length === secondTrace.length && firstTrace.every((v,i) => v === secondTrace[i]));
    const noPrediction = await measure();
    await reopen(skipped);
    await p.selectOption('#practiceExpectation','unsure');
    const unsure = await measure();
    T.check('matched observation unchanged',/^\d+\.\d+ AU$/.test(unsure) && unsure === noPrediction);
    await reopen(await download());
    T.check('explicit Unsure survives', (await prediction()).includes('Unsure'));
    await p.selectOption('#practiceExpectation','little');
    await p.fill('#practiceReason','Only this branch');
    await select(0);
    T.check('branch change clears pending response and restores skip',
      !await p.inputValue('#practiceExpectation') && !await p.inputValue('#practiceReason') &&
      (await prediction()).includes('No prediction'));
    await p.selectOption('#practiceExpectation','improvement');
    const before = await download();
    await p.click('#practiceCleave');
    T.check('rejected action commits no response', (await p.innerText('#practiceNotice')).length > 0 &&
      JSON.stringify((await download()).nodes) === JSON.stringify(before.nodes));
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceConfirmYes')) await p.click('#practiceConfirmYes');
    T.check('session change clears pending response',!await p.inputValue('#practiceExpectation'));
  });
  await T.t('Standin tree selection persistence', async () => {
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceConfirmYes')) await p.click('#practiceConfirmYes');
    await p.click('#practiceColumn');
    const oneNode = await download();
    const sampleAt0 = await p.innerText('#practiceSample');
    const firstA280 = await measure();

    await select(0);
    const exportedAt0 = await download();
    await p.reload();
    await p.waitForSelector('#trainer:not([hidden])');
    const currentIndex = () => p.getAttribute('#practiceTree [aria-current="true"]', 'data-index');
    const hasChromatogram = async () => await p.locator('#practiceResult svg polyline').count() === 1 &&
      (await p.innerText('#practiceResult')).includes('Peak height (mAU)');
    T.check('reload keeps selected earlier decision and chromatogram',
      await currentIndex() === '0' && await hasChromatogram());
    await reopen(exportedAt0);
    T.check('export and re-import reopens on selected earlier decision',
      exportedAt0.selectedDecisionId === exportedAt0.nodes[0].decisionId &&
      await currentIndex() === '0' && await hasChromatogram());

    await select(-1);
    const exportedAtRoot = await download();
    await p.reload();
    await p.waitForSelector('#trainer:not([hidden])');
    const atRootView = async () => await currentIndex() === '-1' &&
      (await p.innerText('#practiceSample')).includes('Capture eluate') &&
      await p.inputValue('#practiceInput') === 'root' &&
      !(await p.isVisible('#practiceNotebook'));
    T.check('reload keeps Start selected with Capture eluate and hidden notebook', await atRootView());
    await reopen(exportedAtRoot);
    T.check('export and re-import reopens on Start with selectedDecisionId null',
      exportedAtRoot.selectedDecisionId === null && await atRootView());

    const legacyBatch1 = structuredClone(exportedAt0);
    delete legacyBatch1.selectedDecisionId;
    for (const node of legacyBatch1.nodes) {
      for (const k of ['decisionId','attemptId','notes','prediction']) delete node[k];
    }
    await reopen(legacyBatch1);
    T.check('legacy Batch 1 session without selectedDecisionId resumes on final node',
      await currentIndex() === String(legacyBatch1.nodes.length - 1) &&
      await p.innerText('#practiceResult') === firstA280);

    const active = await download();
    const activeSample = await p.innerText('#practiceSample');
    const activeIdx = await currentIndex();
    await upload({...active, id:'malformed-selected', selectedDecisionId:'unknown-id'});
    await p.waitForSelector('#practiceNotice:not(:empty)');
    T.check('unknown selectedDecisionId atomically rejected with notice',
      (await p.innerText('#practiceNotice')).includes('Cannot open this file') &&
      (await download()).id === active.id &&
      await currentIndex() === activeIdx &&
      await p.innerText('#practiceSample') === activeSample);

    await reopen(oneNode);
    await select(-1);
    await select(0);
    await select(-1);
    await select(0);
    const afterNav = await download();
    const sampleAfterNav = await p.innerText('#practiceSample');
    const navA280 = await measure();
    T.check('tree navigation adds zero nodes, spends zero budget, and preserves A280 draw',
      afterNav.nodes.length === 1 && sampleAfterNav === sampleAt0 &&
      /^\d+\.\d+ AU$/.test(firstA280) && navA280 === firstA280);
  });
  T.check('no page errors',!errs.length,errs.join(' | '));
  await close();
  T.done();
})();
