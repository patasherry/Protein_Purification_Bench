// 2235 assay import: importing a file whose columns say it is a different mode (a kinetics table with a substrate-concentration column) into
// an active steps assay used to force the steps mode, so the concentrations became steps named '5', '10'... It must start a new kinetics
// assay and leave the steps assay as it was (#2235). Synthetic data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2235_assay_import_mode');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  const paste = async csv => { await p.click('#assayPasteToggle'); await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(500); };
  const cards = () => p.locator('#assayPanel .assay-card').evaluateAll(cs => cs.map(c => ({mode: c.dataset.assayMode,
    rows: [...c.querySelectorAll('.assay-tbl tr[data-entry-idx]')].map(r => { const i = r.querySelector('input'); return i ? i.value : ''; })})));
  try {
    await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
    await p.locator('#assayOpenBtn').click(); await h.wait(200);
    await p.locator('#assayPanel .assay-card select[data-ak="mode"]').first().selectOption('steps'); await h.wait(300);
    await paste('Step,Rate,Unit\nLysate,0.50,U/mL\nIMAC pool,0.80,U/mL');
    await T.t('kinetics-into-steps', async () => {
      const before = await cards();
      T.check('import.steps-first', before.length === 1 && before[0].mode === 'steps' && before[0].rows.join('|') === 'Lysate|IMAC pool', JSON.stringify(before));
      await paste('Substrate (uM),Rate,Unit\n5,0.10,uM/min\n10,0.18,uM/min\n20,0.27,uM/min\n50,0.36,uM/min');
      const after = await cards();
      T.check('import.mode-new-assay', after.length === 2 && after[1].mode === 'kinetics' && after[1].rows.join('|') === '5|10|20|50', JSON.stringify(after));
      T.check('import.mode-steps-unchanged', after[0] && after[0].mode === 'steps' && after[0].rows.join('|') === 'Lysate|IMAC pool', JSON.stringify(after[0]));
    });
    await T.t('same-mode-appends', async () => {
      await paste('Substrate (uM),Rate,Unit\n100,0.40,uM/min');
      const after = await cards();
      T.check('import.same-mode-appends', after.length === 2 && after[1].rows.join('|') === '5|10|20|50|100', JSON.stringify(after));
    });
    T.check('no-page-errors', !errs.length, errs.join(' | '));
  } finally { await close(); }
  T.done();
})();
