// quick: ^traces and runs$
// Preserve :label and =label text containing x/X or spaces in parsePeaks and detect flat-top plateaus at their midpoint in detectPeaks (#2433).
const {open, H, suite} = require('../lib/harness');

function makeFlatTopCsv() {
  const lines = ['Time (min),UV 280 (mAU)'];
  for (let i = 0; i <= 500; i++) {
    const x = (i * 10) / 500;
    const y = Math.min(3000, 6000 * Math.exp(-0.5 * ((x - 5) / 0.35) ** 2));
    lines.push(`${x.toFixed(4)},${y.toFixed(3)}`);
  }
  return lines.join('\r\n') + '\r\n';
}

function makeUnsaturatedCsv() {
  const lines = ['Time (min),UV 280 (mAU)'];
  for (let i = 0; i <= 500; i++) {
    const x = (i * 10) / 500;
    const y = 800 * Math.exp(-0.5 * ((x - 3.2) / 0.25) ** 2) + 450 * Math.exp(-0.5 * ((x - 7.4) / 0.3) ** 2);
    lines.push(`${x.toFixed(4)},${y.toFixed(3)}`);
  }
  return lines.join('\r\n') + '\r\n';
}

(async () => {
  const T = suite('test_0180_peaks_flattop_labels');

  await T.t('flattop_plateau_detection_and_label_parsing', async () => {
    const {p, errs, close} = await open(), h = H(p);
    await p.click('#homeQuick');
    await h.wait(600);

    while (await p.locator('.trace button[data-act="del"]').count()) {
      await p.locator('.trace button[data-act="del"]').first().click();
      await h.wait(100);
    }

    await p.setInputFiles('#file', {
      name: 'flattop_hplc.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(makeFlatTopCsv(), 'utf8')
    });
    await h.wait(600);

    const chips0 = await p.$$eval('.trace .chip input[data-k="plabel"]', els => els.map(e => ({ph: e.placeholder, val: e.value})));
    T.check(
      'flattop_plateau_detected_at_midpoint_5_00',
      chips0.length === 1 && Math.abs(parseFloat(chips0[0].ph) - 5.0) <= 0.02,
      JSON.stringify(chips0)
    );

    const pkInput = p.locator('.trace input[data-k="peaks"]').first();
    await pkInput.fill('5.00:Hexamer 1');
    await pkInput.blur();
    await h.wait(400);

    const chips1 = await p.$$eval('.trace .chip input[data-k="plabel"]', els => els.map(e => ({ph: e.placeholder, val: e.value})));
    const boxes1 = await h.svgBoxes(await h.exportSvg());
    const txts1 = boxes1.texts.map(t => t.t.trim());
    T.check(
      'colon_label_with_x_and_space_preserved_in_chip_and_svg',
      chips1.length === 1 && chips1[0].val === 'Hexamer 1' && txts1.includes('Hexamer 1') && boxes1.clipped.length === 0,
      JSON.stringify({chips1, txts1, clipped: boxes1.clipped})
    );

    await pkInput.fill('5.00 = 6xHis Dimer 2');
    await pkInput.blur();
    await h.wait(350);
    const chipsEq = await p.$$eval('.trace .chip input[data-k="plabel"]', els => els.map(e => ({ph: e.placeholder, val: e.value})));
    const boxesEq = await h.svgBoxes(await h.exportSvg());
    T.check(
      'equals_label_with_x_and_spaces_preserved',
      chipsEq.length === 1 && chipsEq[0].val === '6xHis Dimer 2' && boxesEq.texts.some(t => t.t.trim() === '6xHis Dimer 2') && boxesEq.clipped.length === 0,
      JSON.stringify({chipsEq, clipped: boxesEq.clipped})
    );

    await pkInput.fill('3.20:Hexamer 1, 5.00 = Monomer 2x');
    await pkInput.blur();
    await h.wait(350);
    const chipsComma = await p.$$eval('.trace .chip input[data-k="plabel"]', els => els.map(e => ({ph: e.placeholder, val: e.value})));
    T.check(
      'comma_separated_labeled_peaks_preserve_x_and_spaces',
      chipsComma.length === 2 && chipsComma[0].ph === '3.20' && chipsComma[0].val === 'Hexamer 1' && chipsComma[1].ph === '5.00' && chipsComma[1].val === 'Monomer 2x',
      JSON.stringify(chipsComma)
    );

    await pkInput.fill('4.2 x 6.8');
    await pkInput.blur();
    await h.wait(350);
    const chipsLegacyX = await p.$$eval('.trace .chip input[data-k="plabel"]', els => els.map(e => ({ph: e.placeholder, val: e.value})));
    T.check(
      'legacy_bare_x_separator_preserved',
      chipsLegacyX.length === 2 && chipsLegacyX[0].ph === '4.20' && chipsLegacyX[0].val === '' && chipsLegacyX[1].ph === '6.80' && chipsLegacyX[1].val === '',
      JSON.stringify(chipsLegacyX)
    );

    while (await p.locator('.trace button[data-act="del"]').count()) {
      await p.locator('.trace button[data-act="del"]').first().click();
      await h.wait(100);
    }
    await p.setInputFiles('#file', {
      name: 'unsat_hplc.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(makeUnsaturatedCsv(), 'utf8')
    });
    await h.wait(500);
    const chipsUnsat = await p.$$eval('.trace .chip input[data-k="plabel"]', els => els.map(e => e.placeholder));
    T.check(
      'unsaturated_single_apex_peaks_unchanged',
      chipsUnsat.length === 2 && chipsUnsat[0] === '3.20' && chipsUnsat[1] === '7.40',
      JSON.stringify(chipsUnsat)
    );

    T.check('no_page_errors', errs.length === 0, errs.join(' | '));
    await close();
  });

  T.done();
})();
