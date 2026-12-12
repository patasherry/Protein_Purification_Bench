// 2223 assay import: purification table columns (Activity, Total U, SA, Yield, Fold) are not averaged as replicates;
// units are read from headers (U/mL -> U/mL, Total U -> U), SA/Yield/Fold map to reportedSa/reportedYield/reportedFold,
// and Mean/SD/CV/Time/Temp/pH columns are skipped with a toast (#2223). Synthetic data, UI and DOM only.
// quick: ^activity assays
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2223_assay_purif_table');

  const pasteSteps = async (csv) => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', csv);
      await p.click('#assayPasteGo'); await h.wait(400);
      const card = p.locator('#assayPanel .assay-card').first();
      const rows = await card.locator('.assay-tbl tr[data-entry-idx]').evaluateAll(rs => rs.map(r => {
        const val = sel => {
          const el = r.querySelector(sel);
          return el ? (el.tagName === 'INPUT' || el.tagName === 'SELECT' ? el.value : el.textContent).trim() : '';
        };
        return {
          name: val('[data-ek="name"]'),
          rawVals: val('[data-ek="rawVals"]'),
          rawUnit: val('[data-ek="rawUnit"]'),
          upml: val('.as-upml'),
          totu: val('.as-totu'),
          sa: val('.as-sa'),
          yld: val('.as-yld')
        };
      }));
      const warn = (await card.locator('.assay-warns-wrap').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
      const toasts = (await h.toasts()).join(' | ');
      return {rows, warn, toasts, errs, close};
    } catch (e) { await close(); throw e; }
  };

  await T.t('activity-sa-yield-table', async () => {
    const csv = [
      'Step,Volume (mL),Activity (U/mL),SA (U/mg),Yield (%)',
      'Lysate,50,10.0,2.0,100',
      'IMAC pool,10,40.0,20.0,80',
      'SEC pool,5,60.0,50.0,60'
    ].join('\n');
    const r = await pasteSteps(csv);
    try {
      T.check('purif.unit-from-header', r.rows.length === 3 && r.rows.every(x => x.rawUnit === 'U/mL'), JSON.stringify(r.rows));
      T.check('purif.activity-not-averaged', r.rows[0].rawVals === '10' && r.rows[1].rawVals === '40' && r.rows[2].rawVals === '60', JSON.stringify(r.rows));
      T.check('purif.upml-from-activity-only', r.rows[0].upml === '10.00' && r.rows[1].upml === '40.00' && r.rows[2].upml === '60.00', JSON.stringify(r.rows));
      T.check('purif.totu-computed', r.rows[0].totu === '500.00' && r.rows[1].totu === '400.00' && r.rows[2].totu === '300.00', JSON.stringify(r.rows));
      T.check('purif.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });

  await T.t('total-u-and-reported-fields', async () => {
    const csv = [
      'Step,Volume (mL),Protein (mg/mL),Total U,SA (U/mg),Yield (%),Fold',
      'Lysate,50,5.0,500,2.0,100,1.0',
      'IMAC pool,10,2.0,400,25.0,80,10.0'
    ].join('\n');
    const r = await pasteSteps(csv);
    try {
      T.check('totalu.unit-is-U', r.rows.length === 2 && r.rows.every(x => x.rawUnit === 'U'), JSON.stringify(r.rows));
      T.check('totalu.vals-not-averaged', r.rows[0].rawVals === '500' && r.rows[1].rawVals === '400', JSON.stringify(r.rows));
      T.check('totalu.upml-computed', r.rows[0].upml === '10.00' && r.rows[1].upml === '40.00', JSON.stringify(r.rows));
      T.check('totalu.reported-sa-checked', /Reported SA \(25 U\/mg\) differs from computed \(20\.00 U\/mg\)/.test(r.warn), r.warn);
      T.check('totalu.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });

  await T.t('skip-stats-and-meta-columns', async () => {
    const csv = [
      'Step,Volume (mL),Activity (U/mL),Mean,SD,CV (%),Time (min),Temp (C),pH',
      'Lysate,50,12.0,12.1,0.5,4.1,5,25,7.5',
      'IMAC pool,10,48.0,48.2,1.2,2.5,5,25,7.5'
    ].join('\n');
    const r = await pasteSteps(csv);
    try {
      T.check('skip.vals-only-activity', r.rows[0].rawVals === '12' && r.rows[1].rawVals === '48' && r.rows[0].upml === '12.00' && r.rows[1].upml === '48.00', JSON.stringify(r.rows));
      T.check('skip.toast-lists-columns', /skipped 6 columns/i.test(r.toasts) && /Mean/.test(r.toasts) && /SD/.test(r.toasts) && /CV/.test(r.toasts) && /Time/.test(r.toasts) && /Temp/.test(r.toasts) && /pH/.test(r.toasts), r.toasts);
      T.check('skip.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });

  T.done();
})();
