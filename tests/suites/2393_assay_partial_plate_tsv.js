// 2393 partially filled 96/384-well TSV plate grids: trailing empty-well tabs and empty bottom rows are preserved and parsed as plate grids rather than misclassified as 'Blanks:' / '1' / 'A..H' steps rows (#2393).
// quick: ^activity assays: calculation engine$
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2393_assay_partial_plate_tsv');

  await T.t('partial-96well-tsv-with-empty-right-cols-and-bottom-rows', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);

      const tsv = [
        'Blanks: A1-A3',
        'Samples: B1=Clarified lysate, B2=Clarified lysate, B3=Clarified lysate, B4=IMAC pool, B5=IMAC pool, B6=IMAC pool, B7=SEC pool, B8=SEC pool, B9=SEC pool',
        '\t1\t2\t3\t4\t5\t6\t7\t8\t9\t10\t11\t12',
        'A\t0.012\t0.015\t0.014\t\t\t\t\t\t\t\t\t',
        'B\t0.190\t0.204\t0.197\t0.465\t0.479\t0.472\t0.741\t0.749\t0.745\t\t\t',
        'C\t\t\t\t\t\t\t\t\t\t\t\t',
        'D\t\t\t\t\t\t\t\t\t\t\t\t',
        'E\t\t\t\t\t\t\t\t\t\t\t\t',
        'F\t\t\t\t\t\t\t\t\t\t\t\t',
        'G\t\t\t\t\t\t\t\t\t\t\t\t',
        'H\t\t\t\t\t\t\t\t\t\t\t\t'
      ].join('\n');

      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', tsv);
      await p.click('#assayPasteGo'); await h.wait(400);

      const card = p.locator('#assayPanel .assay-card').first();
      const blanks = await card.locator('.assay-blank-row').evaluateAll(bs => bs.map(b => b.querySelector('[data-bk="val"]')?.value || ''));
      const rows = await card.locator('.assay-tbl tr[data-entry-idx]').evaluateAll(rs => rs.map(r => ({
        name: (r.querySelector('[data-ek="name"]') || r.querySelector('[data-ek="fracLabel"]') || {}).value || '',
        raw: (r.querySelector('[data-ek="rawVals"]') || {}).value || ''
      })));

      T.check('partial96.blanks-extracted', blanks.length === 3 && blanks[0] === '0.012' && blanks[2] === '0.014', JSON.stringify(blanks));
      T.check('partial96.three-grouped-samples-not-row-letters',
        rows.length === 3 &&
        rows[0].name === 'Clarified lysate' &&
        rows[1].name === 'IMAC pool' &&
        rows[2].name === 'SEC pool' &&
        rows[2].raw === '0.741, 0.749, 0.745',
        JSON.stringify(rows));
      T.check('partial96.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
