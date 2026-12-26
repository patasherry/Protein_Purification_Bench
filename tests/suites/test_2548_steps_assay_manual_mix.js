// quick: ^editing the workflow figure in place: click a panel for its title, arrow note, width and gel size$
// Workflow summary table renders activity columns without throwing when a steps-mode assay binds to a run alongside a manual step with a non-zero concentration (#2548).
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('test_2548_steps_assay_manual_mix');

  await T.t('steps-assay-bound-to-run-with-manual-conc', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await h.newProject('Synth Mix Prep');

      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="man:other"]');
      await h.wait(250);
      await p.fill('#man-name', 'Crude');
      await p.dispatchEvent('#man-name', 'change');
      await p.fill('#man-conc', '2');
      await p.dispatchEvent('#man-conc', 'change');
      await p.fill('#man-vol', '10');
      await p.dispatchEvent('#man-vol', 'change');
      await h.wait(250);

      await h.addRun(src('his'));
      await h.suggest();
      const runStep = (await h.timeline()).find(x => x.k.startsWith('run:'));
      const runName = runStep ? runStep.t : 'IMAC';

      await p.click('#tl [data-addassay="1"]');
      await h.wait(250);
      const card = p.locator('#assayPanel .assay-card').first();
      await card.locator('[data-ak="mode"]').selectOption('steps');
      await h.wait(150);
      await card.locator('[data-entry-add]').click();
      await h.wait(150);
      const row = card.locator('tr[data-entry-idx="0"]');
      await row.locator('[data-ek="name"]').fill(runName);
      await row.locator('[data-ek="rawUnit"]').selectOption('U/mL');
      await row.locator('[data-ek="rawVals"]').fill('24');
      await row.locator('[data-ek="volMl"]').fill('5');
      await row.locator('[data-ek="protMgMl"]').fill('1.5');
      await h.wait(250);

      await h.step('figure');
      await h.wait(300);

      const tbl = await h.sumTable();
      const hdr = tbl[0] || [];
      const totIdx = hdr.indexOf('Total activity (U)');
      const saIdx = hdr.indexOf('Specific activity (U/mg)');
      const foldIdx = hdr.indexOf('Purification fold');
      const yldIdx = hdr.indexOf('Activity yield (%)');
      const manRow = tbl.find(r => r[0] === 'Crude');
      const runRow = tbl.find(r => /^1\.\s/.test(r[0] || ''));

      T.check('no-page-errors', errs.length === 0, errs.join(' | '));
      T.check(
        'activity-columns-and-run-total',
        totIdx >= 0 &&
        saIdx >= 0 &&
        foldIdx >= 0 &&
        yldIdx >= 0 &&
        !!manRow &&
        manRow[totIdx] === '' &&
        !!runRow &&
        runRow[totIdx] === '120.00' &&
        runRow[saIdx] === '16.00' &&
        runRow[foldIdx] === '1.00×' &&
        runRow[yldIdx] === '100.0',
        JSON.stringify({hdr, manRow, runRow})
      );
    } finally {
      await close();
    }
  });

  T.done();
})();
