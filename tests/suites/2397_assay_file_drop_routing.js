// 2397 loading assay CSVs via #file / drag-and-drop routes unmistakable steady-state kinetics and purification activity tables to Enzyme activity instead of collapsing rows as HPLC chromatogram traces, while keeping normal HPLC CSVs intact (#2397).
// quick: ^loading$
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2397_assay_file_drop_routing');

  await T.t('kinetics-csv-via-main-file-input-creates-assay-not-hplc-trace', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await h.newProject('Drop Assay 2397');
      const kinCsv = [
        'Substrate (mM),Rate (U/mL),State',
        '0.02,76,treated',
        '0.02,47,treated',
        '0.10,130,treated',
        '0.50,195,treated',
        '1.00,205,treated',
        '0.02,60,untreated',
        '0.10,105,untreated',
        '0.50,150,untreated',
        '1.00,160,untreated'
      ].join('\n');

      await p.setInputFiles('#file', {
        name: 'steady_state_kinetics.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(kinCsv)
      });
      await h.wait(450);

      const hplcSteps = await p.locator('#tl [data-step="hplc"]').count();
      const assayCards = await p.locator('#assayPanel .assay-card').count();
      const fitTxt = assayCards ? ((await p.locator('#assayPanel .assay-card .assay-fit-wrap').first().textContent()) || '').trim() : '';

      T.check('main-file.not-misrouted-to-hplc-traces', hplcSteps === 0, `hplcSteps=${hplcSteps}`);
      T.check('main-file.creates-kinetics-assay-with-fit', assayCards === 1 && /Vmax/.test(fitTxt) && /Km/.test(fitTxt), `cards=${assayCards} fitTxt=${fitTxt}`);

      /* Verify a genuine HPLC CSV still loads into HPLC traces */
      const hplcCsv = 'Time (min),UV 280 (mAU)\n0.0,1.0\n1.0,85.0\n2.0,4.0\n3.0,1.0\n';
      await p.setInputFiles('#file', {
        name: 'analytical_hplc.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(hplcCsv)
      });
      await h.wait(450);
      const hplcStepsAfter = await p.locator('#tl [data-step="hplc"]').count();
      T.check('main-file.genuine-hplc-still-loads-as-trace', hplcStepsAfter === 1, `hplcStepsAfter=${hplcStepsAfter}`);
      T.check('main-file.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
