// 2228 assay baseline: fold and yield use row 0 (or an explicit baseline row), never silently promoting a later row when row 0 lacks protein or volume; missing baseline shows n.d. (#2228). UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2228_assay_baseline');
  const pasteAndRead = async csv => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200); await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(400);
      const card = p.locator('#assayPanel .assay-card').first();
      const fill = async (k, v) => { const l = card.locator(`[data-ap="${k}"]`); await l.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } }); await l.fill(String(v)); await l.dispatchEvent('input'); await h.wait(120); };
      await fill('eps_mM', 6.22); await fill('rxnVolMl', 1); await fill('enzVolMl', 0.01); await h.wait(300);
      const rows = await card.locator('.assay-tbl tr[data-entry-idx]').evaluateAll(rs => rs.map(r => ({
        fold: (r.querySelector('.as-fold') || {}).textContent?.trim() || '',
        yld: (r.querySelector('.as-yld') || {}).textContent?.trim() || '',
        warn: r.classList.contains('warnc'),
        title: r.getAttribute('title') || ''
      })));
      const warns = await card.locator('.assay-warns li').allTextContents();
      return {rows, warns, errs, close};
    } catch (e) { await close(); throw e; }
  };

  await T.t('lysate-without-protein', async () => {
    const {rows, warns, errs, close} = await pasteAndRead(
      'Step,Volume (mL),Dilution,Protein (mg/mL),Rep1,Rep2,Rep3\n' +
      'Blank,,,,0.002,0.002,0.003\n' +
      'Clarified lysate,40,10,,0.110,0.112,0.108\n' +
      'IMAC pool,8,5,3.0,0.150,0.148,0.152\n' +
      'SEC pool,4,2,1.2,0.090,0.092,0.091'
    );
    try {
      T.check('lysate.fold-nd', rows[0] && rows[0].fold === 'n.d.', JSON.stringify(rows));
      T.check('step2.fold-nd-not-1', rows[1] && rows[1].fold === 'n.d.', JSON.stringify(rows));
      T.check('step3.fold-nd', rows[2] && rows[2].fold === 'n.d.', JSON.stringify(rows));
      T.check('lysate.yield-100', rows[0] && rows[0].yld === '100.00%', JSON.stringify(rows));
      T.check('lysate.no-protein.baseline-warn', rows[0] && rows[0].warn && /baseline/i.test(rows[0].title) && warns.some(w => /Clarified lysate/i.test(w) && /baseline/i.test(w)), JSON.stringify({row0: rows[0], warns}));
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('lysate-without-volume', async () => {
    const {rows, warns, errs, close} = await pasteAndRead(
      'Step,Volume (mL),Dilution,Protein (mg/mL),Rep1,Rep2,Rep3\n' +
      'Blank,,,,0.002,0.002,0.003\n' +
      'Clarified lysate,,10,12.0,0.110,0.112,0.108\n' +
      'IMAC pool,8,5,3.0,0.150,0.148,0.152\n' +
      'SEC pool,4,2,1.2,0.090,0.092,0.091'
    );
    try {
      T.check('lysate.fold-1', rows[0] && rows[0].fold === '1.00×', JSON.stringify(rows));
      T.check('lysate.yield-nd', rows[0] && rows[0].yld === 'n.d.', JSON.stringify(rows));
      T.check('step2.yield-nd-not-100', rows[1] && rows[1].yld === 'n.d.', JSON.stringify(rows));
      T.check('step3.yield-nd', rows[2] && rows[2].yld === 'n.d.', JSON.stringify(rows));
      T.check('lysate.no-volume.baseline-warn', rows[0] && rows[0].warn && /baseline/i.test(rows[0].title) && warns.some(w => /Clarified lysate/i.test(w) && /baseline/i.test(w)), JSON.stringify({row0: rows[0], warns}));
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('yield-over-105-warn', async () => {
    const {rows, warns, errs, close} = await pasteAndRead(
      'Step,Volume (mL),Dilution,Protein (mg/mL),Rep1,Rep2,Rep3\n' +
      'Blank,,,,0.002,0.002,0.003\n' +
      'Clarified lysate,40,10,12.0,0.100,0.100,0.100\n' +
      'IMAC pool,40,10,3.0,0.120,0.120,0.120'
    );
    try {
      T.check('yield-over-105.row-warned', rows[1] && rows[1].warn && /105%/.test(rows[1].title) && warns.some(w => /IMAC pool/i.test(w) && /105%/.test(w)), JSON.stringify({row1: rows[1], warns}));
      T.check('yield-over-105.row0-clean', rows[0] && !rows[0].warn, JSON.stringify(rows[0]));
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
