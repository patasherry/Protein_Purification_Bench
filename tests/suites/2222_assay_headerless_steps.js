// quick: ^activity assays
// 2222 assay import: a header-less paste like "Lysate,1.2,1.3" used to treat row 0 as a header and drop the first data row.
// Count row 0 as a header only when it has no numbers where row 1 has them, or when it matches a known header keyword (#2222). UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2222_assay_headerless_steps');
  const imp = async csv => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle'); await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(400);
      const cards = await p.locator('#assayPanel .assay-card').evaluateAll(cs => cs.map(c => ({
        mode: c.dataset.assayMode,
        rows: [...c.querySelectorAll('.assay-tbl tr[data-entry-idx]')].map(r => [...r.querySelectorAll('input,select')].map(i => i.value).join(',')),
        blanks: ((c.querySelector('.assay-blanks summary') || {}).textContent || '').trim()
      })));
      return {cards, errs: errs.slice()};
    } finally { await close(); }
  };

  await T.t('three-headerless-steps', async () => {
    const r = await imp('Lysate,1.2,1.3\nIMAC,2.4,2.5\nSEC,3.1,3.2');
    T.check('headerless.three-steps', r.cards.length === 1 && r.cards[0].mode === 'steps' && r.cards[0].rows.length === 3, JSON.stringify(r.cards));
    T.check('headerless.first-row-lysate', r.cards[0] && /^Lysate,/.test(r.cards[0].rows[0] || ''), JSON.stringify(r.cards));
    T.check('headerless.no-errors', !r.errs.length, r.errs.join(' | '));
  });

  await T.t('headerless-with-blank-row0', async () => {
    const r = await imp('Blank,0.01,0.01\nLysate,1.2,1.3\nIMAC,2.4,2.5');
    T.check('headerless-blank.two-steps', r.cards.length === 1 && r.cards[0].rows.length === 2, JSON.stringify(r.cards));
    T.check('headerless-blank.first-is-lysate', r.cards[0] && /^Lysate,/.test(r.cards[0].rows[0] || ''), JSON.stringify(r.cards));
    T.check('headerless-blank.has-blank', r.cards[0] && /Blanks \([1-9]/.test(r.cards[0].blanks), JSON.stringify(r.cards));
  });

  await T.t('keyword-header-with-numbers', async () => {
    const r = await imp('Step,1,2\nLysate,1.2,1.3\nIMAC,2.4,2.5');
    T.check('keyword-header.two-steps', r.cards.length === 1 && r.cards[0].rows.length === 2, JSON.stringify(r.cards));
    T.check('keyword-header.first-is-lysate', r.cards[0] && /^Lysate,/.test(r.cards[0].rows[0] || ''), JSON.stringify(r.cards));
  });

  T.done();
})();
