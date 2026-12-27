// quick: ^trainer: history$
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
  const newSession = async () => {
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceNewConfirmBtn')) await p.click('#practiceNewConfirmBtn');
  };
  const reopen = async data => {
    await newSession();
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
    await newSession();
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
    await newSession();
    const startState = await download();
    await p.click('#practiceColumn');
    const baseSession = await download();
    const readTrace = () => p.getAttribute('#practiceResult svg polyline', 'points').then(pts =>
      (pts || '').trim().split(/\s+/).filter(Boolean).map(pair => pair.split(',').map(Number)));
    const tracePlain = await readTrace();
    const resultPlain = await p.innerText('#practiceResult');
    const cardColPlain = await p.innerText('#practiceSample');
    await p.click('[data-output$="-2"]');
    const poolIdPlain = await p.inputValue('#practiceInput');
    const a280Plain = (await measure()).trim();
    const cardAfterA280Plain = await p.innerText('#practiceSample');

    const importReason = 'Tag still attached β <em>literal</em>\nExpect bound target';
    const withImportedPred = structuredClone(baseSession);
    withImportedPred.nodes[0].prediction = {choice:'loss', reason:importReason};
    await reopen(withImportedPred);
    const importedVisible = await text().then(t => t.includes('Expect a loss') && t.includes(importReason));

    const badPred = structuredClone(baseSession);
    badPred.id = 'malformed-pred';
    badPred.nodes[0].prediction = {choice:'bogus', reason:42};
    await upload(badPred);
    await p.waitForFunction(id =>
      document.querySelector('#practiceNotice').textContent.trim().length > 0 ||
      document.querySelector('#practiceIdentity').innerText.includes(id), badPred.id);
    const badNotice = (await p.innerText('#practiceNotice')).trim();
    T.check('malformed imported prediction rejected atomically',
      badNotice.length > 0 && (await download()).id === withImportedPred.id, badNotice);
    if (!T.check('imported decision displays recorded prediction beside result', importedVisible)) return;

    T.check('prediction renders literal markup safely', await p.locator('#practicePrediction em').count() === 0);
    let allVariantsRejected = true;
    for (const malformed of ['loss', [], {choice:'loss'}, {choice:'', reason:'x'}]) {
      const candidate = structuredClone(baseSession);
      candidate.id = 'malformed-variant';
      candidate.nodes[0].prediction = malformed;
      await upload(candidate);
      await p.waitForSelector('#practiceNotice:not(:empty)');
      if ((await download()).id !== withImportedPred.id || !(await p.innerText('#practicePrediction')).includes(importReason)) {
        allVariantsRejected = false;
      }
    }
    T.check('all malformed prediction shapes preserve active session', allVariantsRejected);

    await reopen(startState);
    const uniqueReason = 'SUMO fusion stays on Ni resin — flow-through loses target (' + startState.id.slice(0,8) + ')';
    await p.selectOption('#practiceExpectation', 'loss');
    await p.fill('#practiceReason', uniqueReason);
    await p.click('#practiceColumn');
    T.check('forecast clears after successful operation',
      await p.inputValue('#practiceExpectation') === '' && await p.inputValue('#practiceReason') === '');
    const predText = await p.innerText('#practicePrediction');
    T.check('expect a loss and explanation shown beside result',
      await p.isVisible('#practicePrediction') && predText.includes('Expect a loss') && predText.includes(uniqueReason), predText);

    const tracePred = await readTrace();
    const resultPred = await p.innerText('#practiceResult');
    const cardColPred = await p.innerText('#practiceSample');
    T.check('prediction leaves numeric column trace and resources identical',
      tracePlain.length === 240 &&
      tracePlain.every(pt => pt.length === 2 && Number.isFinite(pt[0]) && Number.isFinite(pt[1])) &&
      tracePlain.some(pt => pt[1] < 150) &&
      JSON.stringify(tracePred) === JSON.stringify(tracePlain) &&
      resultPred === resultPlain && cardColPred === cardColPlain &&
      cardColPred.includes('435 min') && cardColPred.includes('3000 µL'));

    const exportedLoss = await download();
    await reopen(exportedLoss);
    const reopenedPredText = await p.innerText('#practicePrediction');
    T.check('expect a loss survives export and re-import',
      exportedLoss.nodes[0].prediction?.choice === 'loss' &&
      exportedLoss.nodes[0].prediction?.reason === uniqueReason &&
      await p.isVisible('#practicePrediction') &&
      reopenedPredText.includes('Expect a loss') && reopenedPredText.includes(uniqueReason), reopenedPredText);

    await p.click('[data-output$="-2"]');
    const poolIdPred = await p.inputValue('#practiceInput');
    const a280Pred = (await measure()).trim();
    const cardAfterA280Pred = await p.innerText('#practiceSample');
    T.check('prediction leaves comparisonKey A280 reading and measurement budget identical',
      poolIdPred !== poolIdPlain && /^\d+\.\d+ AU$/.test(a280Plain) &&
      a280Pred === a280Plain && cardAfterA280Pred === cardAfterA280Plain &&
      !(await p.isVisible('#practicePrediction')));
    await select(0);
    T.check('revisiting operation decision restores its prediction',
      (await p.innerText('#practicePrediction')).includes(uniqueReason));

    await reopen(startState);
    await p.click('#practiceColumn');
    const skippedText = await p.innerText('#practicePrediction');
    const skippedExport = await download();
    T.check('reopened starting state rerun without prediction records none without leakage',
      await p.isVisible('#practicePrediction') &&
      skippedText.includes('No prediction recorded') &&
      !skippedText.includes('Expect a loss') && !skippedText.includes(uniqueReason) &&
      skippedExport.nodes[0].prediction === null, skippedText);

    await reopen(startState);
    await p.selectOption('#practiceExpectation', 'unsure');
    await p.click('#practiceColumn');
    const unsureText = await p.innerText('#practicePrediction');
    const unsureExport = await download();
    await reopen(unsureExport);
    const unsureReopened = await p.innerText('#practicePrediction');
    T.check('explicit Unsure survives export/re-import and stays distinct from skipped',
      unsureExport.nodes[0].prediction?.choice === 'unsure' &&
      unsureExport.nodes[0].prediction?.reason === '' &&
      unsureText.includes('Unsure') && !unsureText.includes('No prediction recorded') &&
      unsureReopened === unsureText && unsureReopened !== skippedText, unsureReopened);

    await select(-1);
    await p.click('#practiceCleave');
    await p.selectOption('#practiceExpectation', 'improvement');
    await p.fill('#practiceReason', 'Uncommitted draft on branch 2');
    await select(0);
    T.check('switching branch clears uncommitted prediction inputs',
      await p.inputValue('#practiceExpectation') === '' &&
      await p.inputValue('#practiceReason') === '' &&
      (await p.innerText('#practicePrediction')).includes('Unsure'));

    await p.click('[data-output$="-0"]');
    await p.selectOption('#practiceExpectation', 'improvement');
    await p.fill('#practiceReason', 'Should not commit on rejected cleave');
    const nodesBeforeReject = (await download()).nodes.length;
    await p.click('#practiceCleave');
    const rejectNotice = (await p.innerText('#practiceNotice')).trim();
    const afterReject = await download();
    T.check('rejected cleave on Flow-through commits no prediction record',
      /no fusion substrate/i.test(rejectNotice) &&
      afterReject.nodes.length === nodesBeforeReject &&
      !JSON.stringify(afterReject).includes('Should not commit on rejected cleave') &&
      !(await p.innerText('#practicePrediction')).includes('Should not commit on rejected cleave'), rejectNotice);
  });
  await T.t('Tree selection persistence', async () => {
    await newSession();
    await p.click('#practiceColumn');
    await measure();
    const beforeNav = await download();
    const cardAtCol = await (async () => {
      await select(0);
      return p.innerText('#practiceSample');
    })();
    const nodesBefore = await p.locator('#practiceTree button[data-index]').count();
    await p.reload();
    const currentAfterColReload = await p.getAttribute('#practiceTree [aria-current="true"]', 'data-index');
    const svgAfterColReload = await p.locator('#practiceResult svg[aria-label="Simulated UV chromatogram"]').count();
    const cardAfterColReload = await p.innerText('#practiceSample');
    T.check('reload preserves selected column node 0 with chromatogram',
      currentAfterColReload === '0' && svgAfterColReload === 1 && cardAfterColReload === cardAtCol,
      'index=' + currentAfterColReload + ' svg=' + svgAfterColReload);
    const exportedCol = await download();
    T.check('navigation creates no node and spends no budget',
      exportedCol.nodes.length === beforeNav.nodes.length &&
      exportedCol.selectedDecisionId === exportedCol.nodes[0].decisionId &&
      await p.locator('#practiceTree button[data-index]').count() === nodesBefore);
    await reopen(exportedCol);
    T.check('export and re-import reopens on node 0 with chromatogram',
      await p.getAttribute('#practiceTree [aria-current="true"]', 'data-index') === '0' &&
      await p.locator('#practiceResult svg[aria-label="Simulated UV chromatogram"]').count() === 1);

    await select(-1);
    const cardAtStart = await p.innerText('#practiceSample');
    await p.reload();
    const currentAfterStartReload = await p.getAttribute('#practiceTree [aria-current="true"]', 'data-index');
    const selectedLabelReload = await p.locator('#practiceInput option:checked').innerText();
    const notebookHiddenReload = !(await p.isVisible('#practiceNotebook'));
    T.check('reload preserves Start root selection with Capture eluate and hidden notebook',
      currentAfterStartReload === '-1' &&
      selectedLabelReload.includes('Capture eluate') &&
      notebookHiddenReload &&
      await p.innerText('#practiceSample') === cardAtStart,
      'index=' + currentAfterStartReload + ' label=' + selectedLabelReload + ' hidden=' + notebookHiddenReload);
    const exportedStart = await download();
    T.check('Start selection exports explicit null selectedDecisionId without adding nodes',
      exportedStart.selectedDecisionId === null && exportedStart.nodes.length === beforeNav.nodes.length,
      'selectedDecisionId=' + JSON.stringify(exportedStart.selectedDecisionId));
    await reopen(exportedStart);
    T.check('export and re-import reopens on Start with Capture eluate and hidden notebook',
      await p.getAttribute('#practiceTree [aria-current="true"]', 'data-index') === '-1' &&
      (await p.locator('#practiceInput option:checked').innerText()).includes('Capture eluate') &&
      !(await p.isVisible('#practiceNotebook')));

    const legacy = structuredClone(beforeNav);
    delete legacy.selectedDecisionId;
    await reopen(legacy);
    T.check('legacy session without selectedDecisionId resumes on final node',
      await p.getAttribute('#practiceTree [aria-current="true"]', 'data-index') === String(legacy.nodes.length - 1));

    const badSel = structuredClone(legacy);
    badSel.id = 'unknown-sel-id';
    badSel.selectedDecisionId = 'unknown-id';
    await upload(badSel);
    await p.waitForSelector('#practiceNotice:not(:empty)');
    const noticeText = (await p.innerText('#practiceNotice')).trim();
    T.check('unknown selectedDecisionId rejected atomically with notice',
      noticeText.length > 0 &&
      (await download()).id === legacy.id &&
      await p.getAttribute('#practiceTree [aria-current="true"]', 'data-index') === String(legacy.nodes.length - 1),
      noticeText);
  });
  T.check('no page errors',!errs.length,errs.join(' | '));
  await close();
  T.done();
})();
