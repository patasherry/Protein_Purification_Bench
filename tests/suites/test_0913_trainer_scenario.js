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
  await T.t('construct reference', async () => {
    const {p: p2, errs: e2, close: c2} = await open();
    p2.setDefaultTimeout(3000);
    await p2.click('#practice');
    const refVisible = await p2.isVisible('#practiceRef');
    if (!T.check('construct reference visible in standin', refVisible)) {
      T.check('no page errors (ref)', !e2.length, e2.join(' | '));
      await c2();
      return;
    }
    const summaryText = await p2.innerText('#practiceRef summary');
    T.check('reference summary label', /Construct & reference masses/.test(summaryText) && /Known/.test(summaryText), summaryText);
    const refText = await p2.innerText('#practiceRefBody');
    T.check('expression host and cleavage site', refText.includes('BL21(DE3)') && refText.includes('Ulp1'), refText);
    const rows = await p2.$$eval('#practiceRefBody tbody tr', trs =>
      trs.map(tr => Array.from(tr.cells, td => td.textContent.trim()))
    );
    const expected = [
      ['His6-SUMO-Standin', '64.0 kDa', 'His6'],
      ['Standin', '50.4 kDa', 'None'],
      ['His6-SUMO', '13.5 kDa', 'His6'],
      ['His6-Ulp1 (protease)', '27 kDa', 'His6']
    ];
    T.check('four construct reference rows with masses and tags', JSON.stringify(rows) === JSON.stringify(expected), JSON.stringify(rows));
    T.check('no concealed tube composition or conversion fraction', !/\b90%|\b0\.9\b|\bbackground\b|\b100\b|\b15\b/i.test(refText), refText);

    // Save baseline untouched session to compare A280 on the exact same seed.
    const dlBase = p2.waitForEvent('download');
    await p2.click('#practiceSave');
    const baseData = JSON.parse(require('fs').readFileSync(await (await dlBase).path()));
    const nodesBefore = await p2.locator('#practiceTree button').count();
    const sampleBefore = await p2.innerText('#practiceSample');

    // Collapse and re-expand the reference section.
    await p2.click('#practiceRef summary');
    T.check('reference collapses on click', !(await p2.$eval('#practiceRef', el => el.open)));
    await p2.click('#practiceRef summary');
    T.check('reference re-expands on click', await p2.$eval('#practiceRef', el => el.open));

    const nodesAfterToggle = await p2.locator('#practiceTree button').count();
    const sampleAfterToggle = await p2.innerText('#practiceSample');
    T.check('toggle adds zero nodes and spends zero minutes/volume',
      nodesAfterToggle === nodesBefore && sampleAfterToggle === sampleBefore,
      `nodes ${nodesBefore}->${nodesAfterToggle}; sample ${sampleAfterToggle}`);

    // Measure A280 after toggling.
    await p2.click('button[data-measure="A280"]');
    const a280Toggled = (await p2.innerText('#practiceSample')).match(/\d+\.\d{3} AU/)?.[0] || '';

    // Import the untouched session (same seed) and measure A280 directly.
    await p2.setInputFiles('#practiceFile', {
      name: 'baseline.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(baseData))
    });
    await p2.waitForSelector('button[data-measure="A280"]');
    await p2.click('button[data-measure="A280"]');
    const a280Baseline = (await p2.innerText('#practiceSample')).match(/\d+\.\d{3} AU/)?.[0] || '';
    T.check('same A280 reading as untouched session with same seed',
      Boolean(a280Toggled) && a280Toggled === a280Baseline,
      `toggled=${a280Toggled} baseline=${a280Baseline}`);

    // Switch to demo mode via #trainer-demo hash and assert the construct reference is hidden.
    await p2.goto(p2.url().split('#')[0] + '#trainer-demo');
    await p2.waitForSelector('#practiceStep');
    T.check('construct reference hidden in demo mode', !(await p2.isVisible('#practiceRef')));
    T.check('no page errors (ref)', !e2.length, e2.join(' | '));
    await c2();
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
