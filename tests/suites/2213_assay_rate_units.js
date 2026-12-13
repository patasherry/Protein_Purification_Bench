// 2213 assay rate units: assayRate and fitAssayKinetics convert all normalized rate units case-insensitively (mU/mL, U/ml, mAU/min, dA/s, µM/min, µmol/min, etc.) and warn on unrecognized units (#2213).
// quick: ^activity assays: calculation engine$
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2213_assay_rate_units');

  await T.t('steps-mU-per-mL-and-case-insensitive-units', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      const csv = [
        'Step,Volume (mL),Protein (mg/mL),Rate,Unit',
        'Clarified lysate,50.0,2.5,2500,mU/mL',
        'IMAC pool,10.0,0.5,8.0,U/ml',
        'SEC pool,5.0,0.2,6.0,mU/mL'
      ].join('\n');
      await p.fill('#assayPaste', csv);
      await p.click('#assayPasteGo'); await h.wait(400);

      const card = p.locator('#assayPanel .assay-card').first();
      const rows = await card.locator('.assay-tbl tr[data-entry-idx]').evaluateAll(rs => rs.map(r => ({
        unit: (r.querySelector('select[data-ek="rawUnit"]') || {}).value || '',
        upml: (r.querySelector('.as-upml') || {}).textContent?.trim() || '',
        totu: (r.querySelector('.as-totu') || {}).textContent?.trim() || '',
        sa: (r.querySelector('.as-sa') || {}).textContent?.trim() || '',
        fold: (r.querySelector('.as-fold') || {}).textContent?.trim() || '',
        yld: (r.querySelector('.as-yld') || {}).textContent?.trim() || ''
      })));

      T.check('steps.mU-unit-preserved', rows[0] && rows[0].unit === 'mU/mL', JSON.stringify(rows[0]));
      T.check('steps.mU-converted-to-upml-and-sa',
        rows[0] && rows[0].upml === '2.50' && rows[0].totu === '125.00' && rows[0].sa === '1.00',
        JSON.stringify(rows[0]));
      T.check('steps.case-insensitive-U-ml',
        rows[1] && rows[1].upml === '8.00' && rows[1].totu === '80.00' && rows[1].sa === '16.00' && rows[1].fold === '16.00×' && rows[1].yld === '64.00%',
        JSON.stringify(rows[1]));
      T.check('steps.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('kinetics-mU-mL-and-unknown-unit-warning', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      /* Exact MM with Vmax = 10 U/mL (10000 mU/mL), Km = 0.2 mM */
      const kinCsv = [
        'Substrate (mM),Rate,Unit',
        '0.05,2000,mU/mL',
        '0.20,5000,mU/mL',
        '1.00,8333.33,mU/mL',
        '4.00,9523.81,mU/mL'
      ].join('\n');
      await p.fill('#assayPaste', kinCsv);
      await p.click('#assayPasteGo'); await h.wait(400);

      const card = p.locator('#assayPanel .assay-card').first();
      const vmaxTxt = (await card.locator('.af-vmax').textContent()).trim();
      T.check('kinetics.mU-converted-to-U-mL-vmax', /Vmax\s+10\.00/.test(vmaxTxt) && /U\/mL/.test(vmaxTxt), vmaxTxt);

      /* Enter an unrecognized unit on row 0 and verify a warning is emitted */
      const uIn = card.locator('.assay-tbl tr[data-entry-idx="0"] input[data-ek="rawUnit"]');
      await uIn.fill('bogus/min'); await uIn.dispatchEvent('input'); await h.wait(300);
      const warns = (await card.locator('.assay-warns').textContent().catch(() => '')).trim();
      T.check('unknown-unit.warns-user', /Unrecognized rate unit:\s*bogus\/min/i.test(warns), warns);
      T.check('kinetics.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
