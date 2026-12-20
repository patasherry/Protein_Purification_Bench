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
  const reopen = async data => {
    await p.click('#practiceNew');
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
  T.check('no page errors',!errs.length,errs.join(' | '));
  await close();
  T.done();
})();
