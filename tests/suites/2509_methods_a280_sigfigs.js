// quick: ^NanoDrop
// quick: ^protein:
// Methods text and protein table print A280 of 1 mg/mL with at least 3 significant figures for low-epsilon proteins (< 0.1) while keeping 2 decimals for >= 0.1 (#2509).
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('2509_methods_a280_sigfigs');

  const BLK = 'GSAEKLVTDQ';
  // 583 aa (~60.1 kDa), 1 Tyr and 0 Trp -> A280 (1 mg/mL) = 1490 / 60072.13 = 0.0248035...
  const SEQ_60K = 'MY' + BLK.repeat(58) + 'A';
  // 2946 aa (~302.8 kDa), 1 Tyr and 0 Trp -> A280 (1 mg/mL) = 1490 / 302838.15 = 0.00492012...
  const SEQ_303K = 'MY' + BLK.repeat(293) + 'A'.repeat(14);
  // 191 aa (~20.1 kDa), 5 Trp and 5 Tyr -> A280 (1 mg/mL) = 34950 / 20073.84 = 1.741072...
  const SEQ_NORM = 'M' + 'WY'.repeat(5) + BLK.repeat(17) + 'AAAAAAAAGG';

  const setSeq = async (p, h, seq) => {
    await h.step('construct');
    if (await p.isVisible('#o-tagPreset2')) {
      await p.selectOption('#o-tagPreset2', '');
      await p.dispatchEvent('#o-tagPreset2', 'change');
    }
    if (await p.isVisible('#o-eps')) {
      await p.fill('#o-eps', '');
      await p.dispatchEvent('#o-eps', 'input');
      await p.dispatchEvent('#o-eps', 'change');
    }
    await p.fill('#protSeq', seq);
    await p.dispatchEvent('#protSeq', 'input');
    await p.dispatchEvent('#protSeq', 'change');
    await h.wait(250);
  };

  const readProtA280 = p => p.$$eval('#protTable tr', rows => {
    if (rows.length < 2) return '';
    const cells = [...rows[1].cells].map(c => c.textContent.trim());
    return cells[cells.length - 1] || '';
  });

  const readMethods = async (p, h) => {
    await h.step('figure');
    await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; });
    await h.wait(250);
    return h.methods();
  };

  await T.t('a280-sigfigs-in-protein-table-and-methods', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await h.newProject('Low Epsilon A280 Sigfigs');
      await h.addRun(src('his'));
      await h.pool('T2-T5');

      await setSeq(p, h, SEQ_60K);
      const cell60 = await readProtA280(p);
      const eps60 = await p.$eval('#protEps', e => e.textContent.trim());
      T.check(
        'low-eps-60k-protein-table-and-proteps',
        cell60 === '0.0248' && eps60.includes('A₂₈₀ of 1 mg/mL 0.0248'),
        JSON.stringify({cell60, eps60})
      );

      await h.step('final');
      const tsv = [
        'Sample Name\tSample Type\tA280\tA260/A280',
        'HisTrap pool\tProtein A280\t0.124\t0.57'
      ].join('\n');
      await p.setInputFiles('#ndFile', {
        name: 'low_eps_nd.tsv',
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

      const meth60 = await readMethods(p, h);
      T.check(
        'low-eps-60k-methods-phrase',
        meth60.includes('A280 of 0.0248 for 1 mg/mL of the untagged form') &&
        !meth60.includes('A280 of 0.02 '),
        meth60
      );

      await setSeq(p, h, SEQ_303K);
      const cell303 = await readProtA280(p);
      const eps303 = await p.$eval('#protEps', e => e.textContent.trim());
      const meth303 = await readMethods(p, h);
      T.check(
        'very-low-eps-protein-table-and-methods',
        cell303 === '0.00492' &&
        eps303.includes('A₂₈₀ of 1 mg/mL 0.00492') &&
        meth303.includes('A280 of 0.00492 for 1 mg/mL of the untagged form') &&
        !meth303.includes('A280 of 0.00 '),
        JSON.stringify({cell303, eps303, meth303})
      );

      await setSeq(p, h, SEQ_NORM);
      const cellNorm = await readProtA280(p);
      const epsNorm = await p.$eval('#protEps', e => e.textContent.trim());
      const methNorm = await readMethods(p, h);
      T.check(
        'normal-eps-keeps-two-decimals',
        cellNorm === '1.74' &&
        epsNorm.includes('A₂₈₀ of 1 mg/mL 1.741') &&
        methNorm.includes('A280 of 1.74 for 1 mg/mL of the untagged form'),
        JSON.stringify({cellNorm, epsNorm, methNorm})
      );

      T.check('no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
