// 2236 assay import: plate-reader exports (Gen5, BMG, SoftMax) start with metadata lines (software version, path, plate, date) before the
// table header. Those lines used to be taken as the header and the delimiter, so the table imported wrong. With 4 preamble lines the same
// rows must import as without them (#2236). Synthetic data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2236_assay_preamble');
  /* paste into a fresh page with no assay, so the file's own columns choose the mode; return each card's mode and every row's inputs */
  const imp = async csv => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle'); await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(500);
      const cards = await p.locator('#assayPanel .assay-card').evaluateAll(cs => cs.map(c => ({mode: c.dataset.assayMode,
        rows: [...c.querySelectorAll('.assay-tbl tr[data-entry-idx]')].map(r => [...r.querySelectorAll('input,select')].map(i => i.value).join(','))})));
      return {cards, errs: errs.slice()};
    } finally { await close(); }
  };
  const steps = 'Step,Rate 1,Rate 2,Unit\nLysate,0.50,0.52,U/mL\nIMAC pool,0.80,0.82,U/mL\nSEC pool,0.60,0.61,U/mL';
  const gen5 = 'Software Version,3.11\nExperiment File Path:,C:\\Data\\assay.xpt\nPlate Number,Plate 1\nDate,12/07/2026\n';
  await T.t('gen5-steps', async () => {
    const a = await imp(steps), b = await imp(gen5 + steps);
    T.check('preamble.steps-baseline', a.cards.length === 1 && a.cards[0].rows.length === 3, JSON.stringify(a.cards));
    T.check('preamble.steps-same-rows', JSON.stringify(b.cards) === JSON.stringify(a.cards), JSON.stringify(b.cards));
    T.check('preamble.steps-no-errors', !b.errs.length, b.errs.join(' | '));
  });
  const kin = 'Substrate (uM)\tRate 1\tRate 2\tUnit\n5\t0.10\t0.11\tuM/min\n10\t0.18\t0.19\tuM/min\n20\t0.27\t0.26\tuM/min\n50\t0.36\t0.37\tuM/min';
  const bmg = 'User: USER\nPath: C:\\Program Files\\BMG\\Data\nTest ID: 42\nTest Name: ONPG kinetics\n';
  await T.t('bmg-kinetics', async () => {
    const a = await imp(kin), b = await imp(bmg + kin);
    T.check('preamble.kin-baseline', a.cards.length === 1 && a.cards[0].mode === 'kinetics' && a.cards[0].rows.length === 4, JSON.stringify(a.cards));
    T.check('preamble.kin-same-rows', JSON.stringify(b.cards) === JSON.stringify(a.cards), JSON.stringify(b.cards));
  });
  /* no preamble: a text-only row inside the table ("n.d." readings) after a shorter row must not be taken for a header and cut the rows above */
  await T.t('nd-row-kept', async () => {
    const a = await imp('Step,Rate 1,Rate 2,Unit\nLysate,0.50,0.52,U/mL\nIMAC pool,0.80\nSEC pool,n.d.,n.d.,n.d.\nFinal,0.60,0.61,U/mL\nFinal 2,0.62,0.63,U/mL\nFinal 3,0.64,0.65,U/mL');
    T.check('preamble.nd-row-kept', a.cards.length === 1 && a.cards[0].rows.length === 6 && /^Lysate,/.test(a.cards[0].rows[0]), JSON.stringify(a.cards));
  });
  T.done();
})();
