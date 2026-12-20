// quick: ^trainer: scenarios$
// quick: ^trainer: mode and shell$
const {open, suite, H, src, fs} = require('../lib/harness');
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
    await p.click('#practiceHome');
    await p.click('#practice');
    await p.waitForSelector('#trainer:not([hidden])');
    await p.click('#practiceNew');
    const ref = await p.evaluate(() => {
      const root = document.querySelector('#trainer');
      const vis = el => !!(el && !el.closest('[hidden]') && el.getClientRects().length);
      const det = root.querySelector('#practiceConstruct');
      const summary = det?.querySelector('summary');
      const headers = det ? [...det.querySelectorAll('thead th')].filter(vis).map(c => c.innerText.trim()) : [];
      const rows = det ? [...det.querySelectorAll('tbody tr')].filter(vis).map(tr =>
        [...tr.querySelectorAll('th,td')].map(c => c.innerText.trim())
      ) : [];
      return {
        summaryText: summary && vis(summary) ? summary.innerText.trim() : '',
        metaText: det && vis(det) ? det.innerText : '',
        html: det ? det.outerHTML : '',
        headers,
        rows
      };
    });
    const expectedRows = [
      ['His6-SUMO-Standin', '64.0 kDa', 'His6'],
      ['Standin', '50.4 kDa', 'None'],
      ['His6-SUMO', '13.5 kDa', 'His6'],
      ['His6-Ulp1 (protease)', '27 kDa', 'His6']
    ];
    const okRef = ref.summaryText.includes('Construct & reference masses (Known)') &&
      ref.metaText.includes('BL21(DE3)') &&
      ref.metaText.includes('Ulp1') &&
      JSON.stringify(ref.headers) === JSON.stringify(['Known component', 'Expected mass', 'Affinity tag']) &&
      JSON.stringify(ref.rows) === JSON.stringify(expectedRows) &&
      !/background|90%|0\.9\b|\b15\b|\b100\b|\bparts\b|\bfusion\b/i.test(ref.html);
    if (!T.check('construct reference table in Guided Standin', okRef, JSON.stringify(ref))) return;

    const downloadSession = async () => {
      const dl = p.waitForEvent('download');
      await p.click('#practiceSave');
      return JSON.parse(fs.readFileSync(await (await dl).path(), 'utf8'));
    };
    const reopenSession = async session => {
      await p.click('#practiceNew');
      if (await p.isVisible('#practiceConfirmYes')) await p.click('#practiceConfirmYes');
      await p.setInputFiles('#practiceFile', {
        name:'standin-seed.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(session))
      });
      await p.getByText('Session ' + session.id, {exact:false}).first().waitFor();
    };

    const untouchedSeedSession = await downloadSession();
    const initialSampleText = await p.innerText('#practiceSample');
    await p.click('[data-measure=A280]');
    const untouchedA280 = (await p.innerText('#practiceResult')).trim();

    await reopenSession(untouchedSeedSession);
    await p.click('#practiceConstruct > summary');
    const collapsedHidden = !(await p.isVisible('#practiceConstruct table'));
    await p.click('#practiceConstruct > summary');
    const reexpandedVisible = await p.isVisible('#practiceConstruct table');
    const afterToggleSession = await downloadSession();
    const afterToggleSampleText = await p.innerText('#practiceSample');
    T.check('collapse and re-expand toggles table with zero nodes and zero cost',
      collapsedHidden && reexpandedVisible &&
      await p.locator('#practiceTree li').count() === 0 &&
      afterToggleSession.nodes.length === 0 &&
      afterToggleSampleText === initialSampleText &&
      afterToggleSampleText.includes('6000 µL') &&
      afterToggleSampleText.includes('480 min'));

    await p.click('[data-measure=A280]');
    const toggledA280 = (await p.innerText('#practiceResult')).trim();
    T.check('A280 after collapse and re-expand matches untouched session with same seed',
      /\b\d+\.\d+ AU$/.test(untouchedA280) && toggledA280 === untouchedA280,
      `untouched=${untouchedA280} toggled=${toggledA280}`);

    await p.click('#practiceConstruct > summary');
    await p.click('[data-measure=A280]');
    T.check('collapsed state preserved across renderPractice', !(await p.isVisible('#practiceConstruct table')));
    await p.click('#practiceConstruct > summary');

    if (await p.isVisible('#practiceDemo')) await p.click('#practiceDemo');
    else await p.goto(p.url().split('#')[0] + '#trainer-demo');
    await p.waitForSelector('#practiceStep');
    T.check('construct reference hidden in #practiceDemo',
      !(await p.isVisible('#practiceConstruct')) &&
      !(await p.innerText('#trainer')).includes('BL21(DE3)'));

    await p.click('#practiceNew');
    T.check('construct reference restored on #practiceNew',
      await p.isVisible('#practiceConstruct') &&
      await p.isVisible('#practiceConstruct table'));

    const demoImport = {...untouchedSeedSession, id:'demo-import', scenario:'demo', nodes:[]};
    await p.setInputFiles('#practiceFile', {
      name:'demo.json', mimeType:'application/json', buffer:Buffer.from(JSON.stringify(demoImport))
    });
    await p.getByText('Session demo-import', {exact:false}).first().waitFor();
    T.check('construct reference hidden in imported demo session',
      !(await p.isVisible('#practiceConstruct')) &&
      !(await p.innerText('#trainer')).includes('His6-Ulp1'));
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();

