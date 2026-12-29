// quick: ^instrument: control$
const fs = require('fs');
const os = require('os');
const path = require('path');
const {open, suite} = require('../lib/harness');

async function selectImac(p) {
  const val = await p.evaluate(() => {
    const sel = document.querySelector('#ctlMethod');
    if (!sel) return null;
    const opt = [...sel.options].find(o => o.textContent.trim().startsWith('IMAC capture'));
    return opt ? opt.value : null;
  });
  if (val != null) await p.selectOption('#ctlMethod', val);
  return val;
}

async function runNamedImac(p, resultName) {
  await selectImac(p);
  await p.selectOption('#ctlSpeed', '0');
  await p.click('#btnRun');
  await p.waitForSelector('dialog#startProtocol[open]');
  await p.fill('dialog#startProtocol #resultName', resultName);
  await p.locator('dialog#startProtocol button', {hasText: /^Start$/}).click();
  await p.waitForFunction(
    () => !document.querySelector('dialog#startProtocol[open]') &&
          (document.querySelector('#sbState')?.textContent || '').trim() === 'Run complete',
    null, {timeout: 10000}
  );
}

(async () => {
  const T = suite('test_0930_instrument_saved_results');

  await T.t('Help heading shows PB v1.7.0 and System Control exports or deletes saved results', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppb-inst-saved-'));
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      // (a) Help window heading version
      await p.click('#helpDesk');
      await p.waitForSelector('dialog#helpWindow[open]');
      const helpHeading = ((await p.locator('dialog#helpWindow > h3').textContent()) || '').trim();
      T.check('#helpWindow heading displays PB v1.7.0 instead of --',
        helpHeading.includes('Chromatography Practice Bench') &&
        helpHeading.includes('PB v1.7.0') &&
        !helpHeading.includes('--'),
        JSON.stringify(helpHeading));
      await p.locator('dialog#helpWindow button', {hasText: /^Close$/}).click();
      await p.waitForSelector('dialog#helpWindow[open]', {state: 'detached'});

      // Default Student profile and initial absence of #linkedHistory
      const who = ((await p.locator('#whoName').textContent()) || '').trim();
      const initialHistCount = await p.locator('#linkedHistory').count();
      T.check('starts as Student with no #linkedHistory when no results are saved',
        who === 'Student' && initialHistCount === 0,
        `who=${JSON.stringify(who)}, count=${initialHistCount}`);

      // Complete two simulated runs with distinct names
      await runNamedImac(p, 'Run Alpha');
      await runNamedImac(p, 'Run Beta');

      const histBtn = p.locator('#linkedHistory');
      const hasHist = (await histBtn.count()) > 0;
      const histText = hasHist ? ((await histBtn.textContent()) || '').trim() : '';
      T.check('#linkedHistory appears in System Control as Saved results (2)',
        hasHist && histText === 'Saved results (2)',
        `count=${await histBtn.count()}, text=${JSON.stringify(histText)}`);
      if (!hasHist) return;

      // Open #linkedResults and export the earlier run ('Run Alpha')
      await histBtn.click();
      await p.waitForSelector('dialog#linkedResults[open]');

      const rowNamesBefore = await p.locator('dialog#linkedResults tbody tr td:nth-child(3)').allTextContents();
      T.check('#linkedResults lists both Run Beta and Run Alpha',
        rowNamesBefore.length === 2 &&
        rowNamesBefore.includes('Run Beta') &&
        rowNamesBefore.includes('Run Alpha'),
        JSON.stringify(rowNamesBefore));

      const alphaRow = p.locator('dialog#linkedResults tbody tr', {hasText: 'Run Alpha'});
      const [dl] = await Promise.all([
        p.waitForEvent('download', {timeout: 10000}),
        alphaRow.locator('button', {hasText: /^Export for the Bench$/}).click(),
      ]);
      const suggested = dl.suggestedFilename();
      const csvPath = path.join(tmpDir, suggested || 'run-alpha.csv');
      await dl.saveAs(csvPath);
      const csvRaw = fs.readFileSync(csvPath, 'utf8');
      T.check('Export for the Bench on earlier row downloads Run Alpha CSV',
        suggested === 'Run Alpha.csv' &&
        csvRaw.includes('"Run Log"\t"Run Alpha"') &&
        csvRaw.includes('Phase Elution - gradient') &&
        !csvRaw.includes('Run Beta'),
        `filename=${JSON.stringify(suggested)}, len=${csvRaw.length}`);

      // Delete earlier run ('Run Alpha') and verify live update while keeping latest RUN.result exportable
      await alphaRow.locator('button', {hasText: /^Delete$/}).click();
      const rowNamesAfterDel = await p.locator('dialog#linkedResults tbody tr td:nth-child(3)').allTextContents();
      const histAfterDel = ((await histBtn.textContent()) || '').trim();
      const exportBenchStillEnabled = !(await p.locator('#exportBench').isDisabled());
      T.check('deleting Run Alpha leaves Run Beta, updates count to Saved results (1), and keeps #exportBench enabled',
        JSON.stringify(rowNamesAfterDel) === JSON.stringify(['Run Beta']) &&
        histAfterDel === 'Saved results (1)' &&
        exportBenchStillEnabled,
        `rows=${JSON.stringify(rowNamesAfterDel)}, hist=${JSON.stringify(histAfterDel)}, exportEnabled=${exportBenchStillEnabled}`);

      await p.locator('dialog#linkedResults .dfoot button', {hasText: /^Close$/}).click();
      await p.waitForSelector('dialog#linkedResults[open]', {state: 'detached'});

      // Reload persistence check
      await p.reload();
      await p.waitForSelector('#instrument:not([hidden])');
      await p.waitForSelector('#ctlMethod');
      const histReloadCount = await p.locator('#linkedHistory').count();
      const histReloadText = histReloadCount ? ((await p.locator('#linkedHistory').textContent()) || '').trim() : '';
      T.check('Saved results (1) persists across page reload',
        histReloadCount === 1 && histReloadText === 'Saved results (1)',
        `count=${histReloadCount}, text=${JSON.stringify(histReloadText)}`);

      // Run one more run so RUN.result is set and #exportBench is enabled, then Delete all
      await runNamedImac(p, 'Run Gamma');
      const exportBeforeClear = !(await p.locator('#exportBench').isDisabled());
      await p.click('#linkedHistory');
      await p.waitForSelector('dialog#linkedResults[open]');

      let confirmMsg = '';
      p.once('dialog', d => {
        confirmMsg = d.message();
        d.accept();
      });
      await p.locator('dialog#linkedResults button', {hasText: /^Delete all$/}).click();
      await p.waitForSelector('dialog#linkedResults[open]', {state: 'detached'});

      const histAfterClear = await p.locator('#linkedHistory').count();
      const exportAfterClearDisabled = await p.locator('#exportBench').isDisabled();
      T.check('confirmed Delete all closes #linkedResults, removes #linkedHistory, and disables #exportBench when RUN.result was deleted',
        exportBeforeClear &&
        confirmMsg.includes('2') &&
        histAfterClear === 0 &&
        exportAfterClearDisabled,
        `exportBefore=${exportBeforeClear}, confirm=${JSON.stringify(confirmMsg)}, histCount=${histAfterClear}, exportDisabled=${exportAfterClearDisabled}`);

      T.check('no page errors during Help and saved results workflow', errs.length === 0, errs.join('; '));
    } finally {
      await close();
      fs.rmSync(tmpDir, {recursive: true, force: true});
    }
  });

  T.done();
})();
