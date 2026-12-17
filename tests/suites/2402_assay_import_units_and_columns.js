// quick: ^activity assays: calculation engine
// 2402 assay imports keep unlike kinetics units and independently headed Steps tables on separate cards; Steps details start compact unless SDs exist.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2402_assay_import_units_and_columns');
  const KIN_MM = 'Substrate (mM),Rate (U/mL)\n1,1\n2,1.7\n5,3.3\n10,5\n20,6.7';
  const KIN_M = 'Substrate (M),Rate (dA/min)\n0.001,0.010\n0.002,0.017\n0.005,0.033\n0.010,0.050\n0.020,0.067';
  const STEPS = 'Step,Rate (U/mL),Volume (mL),Protein (mg/mL)\nCrude,10,20,2\nEluate,8,5,1';
  const STEPS_SD = 'Step,Volume (mL),Volume SD (mL),Protein (mg/mL),Protein SD (mg/mL),Rate (U/mL)\nCrude,20,1.0,2.0,0.1,10\nEluate,5,0.2,1.0,0.05,8';
  const paste = async (p, h, csv) => { await p.click('#assayPasteToggle'); await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(300); };
  await T.t('split-conflicting-imports-and-toggle-steps-details', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(300); await p.setInputFiles('#file', src('his')); await h.wait(700);
      await p.click('#assayOpenBtn'); await h.wait(200);
      await paste(p, h, KIN_MM);
      const first = p.locator('#assayPanel .assay-card[data-assay-mode="kinetics"]').first();
      const beforeFit = (await first.locator('.assay-fit').textContent()).replace(/\s+/g, ' ').trim();
      await paste(p, h, KIN_M);
      const kinetics = p.locator('#assayPanel .assay-card[data-assay-mode="kinetics"]');
      const firstFit = (await kinetics.nth(0).locator('.assay-fit').textContent()).replace(/\s+/g, ' ').trim();
      T.check('kinetics.conflicting-units-split', await kinetics.count() === 2 && (await kinetics.nth(0).locator('select[data-sunit]').inputValue()) === 'mM' && (await kinetics.nth(0).locator('input[data-ek="rawUnit"]').first().inputValue()) === 'U/mL' && (await kinetics.nth(1).locator('select[data-sunit]').inputValue()) === 'M' && (await kinetics.nth(1).locator('input[data-ek="rawUnit"]').first().inputValue()) === 'dA/min' && firstFit === beforeFit, JSON.stringify({count: await kinetics.count(), beforeFit, firstFit}));
      T.check('kinetics.signal-decreases-visible', await kinetics.nth(0).locator('input[data-ak="signalDecreases"]').count() === 1, await kinetics.nth(0).textContent());

      await p.click('#assayOpenBtn'); await h.wait(200);
      const draft = p.locator('#assayPanel .assay-card').last();
      await draft.locator('select[data-ak="mode"]').selectOption('steps'); await h.wait(200);
      await paste(p, h, STEPS);
      await paste(p, h, STEPS);
      const steps = p.locator('#assayPanel .assay-card[data-assay-mode="steps"]');
      const card = steps.last();
      const detail = card.locator('th.assay-detail');
      const hidden = await detail.evaluateAll(es => es.length === 8 && es.every(e => getComputedStyle(e).display === 'none'));
      const more = card.getByRole('button', {name: 'More columns'});
      let shown = false, hiddenAgain = false;
      if (await more.count()) {
        await more.click();
        shown = await detail.evaluateAll(es => es.length === 8 && es.every(e => getComputedStyle(e).display !== 'none'));
        await card.locator('[data-entry-add]').click(); await h.wait(150);
        const keptOnRerender = await card.locator('th.assay-detail').evaluateAll(es => es.length === 8 && es.every(e => getComputedStyle(e).display !== 'none'));
        shown = shown && keptOnRerender;
        await card.getByRole('button', {name: 'Fewer columns'}).click();
        hiddenAgain = await card.locator('th.assay-detail').evaluateAll(es => es.length === 8 && es.every(e => getComputedStyle(e).display === 'none'));
      }
      T.check('steps.headered-import-split-and-detail-toggle', await steps.count() === 2 && hidden && shown && hiddenAgain, JSON.stringify({count: await steps.count(), hidden, shown, hiddenAgain, more: await more.count()}));

      await paste(p, h, STEPS_SD);
      const sdCard = steps.last();
      const sdDetail = sdCard.locator('th.assay-detail');
      const autoShown = await steps.count() === 3 && await sdDetail.evaluateAll(es => es.length === 8 && es.every(e => getComputedStyle(e).display !== 'none'));
      const fewer = sdCard.getByRole('button', {name: 'Fewer columns'});
      let sdHidden = false;
      if (await fewer.count()) {
        await fewer.click();
        sdHidden = await sdDetail.evaluateAll(es => es.length === 8 && es.every(e => getComputedStyle(e).display === 'none'));
      }
      T.check('steps.populated-sd-auto-expands-and-toggles', autoShown && sdHidden, JSON.stringify({count: await steps.count(), autoShown, sdHidden}));
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });
  T.done();
})();
