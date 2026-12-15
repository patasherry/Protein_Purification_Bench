// quick: ^NanoDrop: file recognition, parsing, readings and figure$
// Include A280/eps-converted NanoDrop readings in step totals, summary table, and Methods when file unit was unconverted, while keeping unconverted instrument concentrations quarantined (#2453).
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('test_0660_nanodrop_eps_unconverted_unit');
  const openFolds = loc => loc.evaluate(e => {
    let d = e.closest('details');
    while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
  });

  await T.t('eps-converted-reading-with-unconverted-file-unit-contributes-to-totals', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await h.newProject('ND Eps Unconverted Unit');
      await h.addRun(src('his'));
      await h.pool('T2-T5');

      await h.step('construct');
      const epsIn = p.locator('#o-eps');
      await openFolds(epsIn);
      await epsIn.fill('1.4');
      await epsIn.dispatchEvent('input');
      await epsIn.dispatchEvent('change');
      await h.wait(200);

      await h.step('final');
      const tsv = [
        'Sample Name\tSample Type\tConcentration\tUnits\tA280\tA260/A280',
        'HisTrap pool\tProtein A280\t28.0\tµM\t1.400\t0.57'
      ].join('\n');
      await p.setInputFiles('#ndFile', {
        name: 'um_export.tsv',
        mimeType: 'text/tab-separated-values',
        buffer: Buffer.from(tsv, 'utf8')
      });
      await p.locator('.ndr').first().waitFor();

      const row = p.locator('.ndr').first();
      if (!(await row.locator('select[data-ndk="runId"]').isVisible())) {
        await row.locator('.nd-edit summary').click();
      }
      await row.locator('select[data-ndk="runId"]').selectOption({index: 1});
      await h.wait(200);

      const volIn = p.locator('.ndg-h input[data-ndr="ndVol"]').first();
      await volIn.fill('5');
      await volIn.dispatchEvent('input');
      await volIn.dispatchEvent('change');
      await h.wait(200);

      const ndVal = (await row.locator('.nd-v').textContent()).trim();
      const ndUnitBadgeCount = await row.locator('.nd-unit').count();
      const stepMean = (await p.locator('.ndg-h .ndg-s').first().textContent()).trim();
      const stepMg = (await p.locator('.ndg-h .ndg-mg').first().textContent()).trim();

      T.check(
        'eps-converted-reading-updates-step-mean-and-mg',
        ndVal === '1.00 mg/mL' &&
        ndUnitBadgeCount === 0 &&
        stepMean === '1.00 mg/mL' &&
        stepMg === '5.00 mg',
        JSON.stringify({ndVal, ndUnitBadgeCount, stepMean, stepMg})
      );

      await h.step('figure');
      await h.wait(250);
      const sumTxt = (await h.sumTable()).map(r => r.join(' | ')).join('\n');
      const meth = await h.methods();
      T.check(
        'eps-converted-reading-propagates-to-summary-and-methods-eps-phrase',
        sumTxt.includes('| 1.00 | 5.00 |') &&
        meth.includes('5.00 mg in 5.0 mL (1.00 mg/mL)') &&
        meth.includes('NanoDrop A280') &&
        meth.includes('A280 of 1.40 for 1 mg/mL of the protein'),
        JSON.stringify({sumTxt, meth})
      );

      // Replicate reading also converted via A280/eps updates SD and replicate count
      await h.step('final');
      const tsv2 = [
        'Sample Name\tSample Type\tConcentration\tUnits\tA280\tA260/A280',
        'HisTrap pool rep2\tProtein A280\t56.0\tµM\t2.800\t0.59'
      ].join('\n');
      await p.setInputFiles('#ndFile', {
        name: 'um_export_rep2.tsv',
        mimeType: 'text/tab-separated-values',
        buffer: Buffer.from(tsv2, 'utf8')
      });
      await p.locator('.ndr').nth(1).waitFor();
      const row2 = p.locator('.ndr').nth(1);
      if (!(await row2.locator('select[data-ndk="runId"]').isVisible())) {
        await row2.locator('.nd-edit summary').click();
      }
      await row2.locator('select[data-ndk="runId"]').selectOption({index: 1});
      await h.wait(200);

      const repMean = (await p.locator('.ndg-h .ndg-s').first().textContent()).trim();
      const repMg = (await p.locator('.ndg-h .ndg-mg').first().textContent()).trim();
      await h.step('figure');
      await h.wait(250);
      const repMeth = await h.methods();
      T.check(
        'eps-converted-replicates-report-mean-sd-mg-and-methods-sd',
        repMean === '1.50 ± 0.71 mg/mL, n 2' &&
        repMg === '7.50 mg' &&
        repMeth.includes('± 0.71 SD (mean of 2 readings)'),
        JSON.stringify({repMean, repMg, repMeth})
      );

      // Clearing #o-eps falls back to unconverted instrument column (1 Abs = 1 mg/mL not used when conc != null -> 'instrument'), restoring quarantine
      await h.step('construct');
      await openFolds(epsIn);
      await epsIn.fill('');
      await epsIn.dispatchEvent('input');
      await epsIn.dispatchEvent('change');
      await h.wait(200);

      await h.step('final');
      await h.wait(200);
      const qBadges = await p.locator('.ndr .nd-unit').count();
      const qMean = (await p.locator('.ndg-h .ndg-s').first().textContent()).trim();
      const qMg = (await p.locator('.ndg-h .ndg-mg').first().textContent()).trim();
      T.check(
        'unconverted-instrument-readings-remain-quarantined-without-eps',
        qBadges === 2 && qMean === '' && qMg === '',
        JSON.stringify({qBadges, qMean, qMg})
      );

      T.check('no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
