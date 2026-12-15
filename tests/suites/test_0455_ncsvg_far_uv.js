// quick: ^upstream steps: panels for Concentrated, growth curves and the construct schematic$
// Guard ncSVG against NaN and -Infinity SVG coordinates on NanoDrop spectra outside 240-340 nm (#2449).
const {open, H, suite, src, fits} = require('../lib/harness');

function makeFarUvA205Csv(opts = {}) {
  const wls = [];
  for (let w = 190; w <= 235; w++) wls.push(w);
  const head = ['Sample Name', 'Date & Time', 'A205 Conc. (mg/mL)', 'A205 (Abs)', 'Sample Type', ...wls].join(',');
  const abs = wls.map(w => (opts.neg ? -0.22 - 0.03 * Math.cos((w - 205) / 6) : 2.4 + 38.1 * Math.exp(-0.5 * ((w - 205) / 7.5) ** 2)).toFixed(3));
  const row = ['IMAC Pool A205', '12/15/2026 10:15', '1.310', opts.neg ? '-0.250' : '40.500', 'Protein A205', ...abs].join(',');
  return head + '\r\n' + row + '\r\n';
}

(async () => {
  const T = suite('test_0455_ncsvg_far_uv');

  await T.t('far_uv_a205_concentrated_spectrum_exports_valid_unclipped_svg', async () => {
    const {p, errs, close} = await open(), h = H(p);
    await h.newProject('Far-UV A205 Concentrated');
    await h.addRun(src('his'));
    await h.suggest();
    await p.click('#tl [data-addmenu]');
    await p.click('#tl [data-addstep="conc"]');
    await h.wait(400);
    await p.setInputFiles('#btwNdFile', {
      name: 'protein_a205_far_uv.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(makeFarUvA205Csv(), 'utf8')
    });
    await h.wait(700);
    if (await p.isVisible('#btw-vOut')) {
      await p.fill('#btw-vOut', '0.5');
      await p.dispatchEvent('#btw-vOut', 'change');
      await h.wait(400);
    }

    await h.step('figure');
    const svg = await h.exportSvg();
    const boxes = await h.svgBoxes(svg, '[data-wfp^="nc:"] path[stroke="#0072B2"]');
    const guideBoxes = await h.svgBoxes(svg, '[data-wfp^="nc:"] line[stroke-dasharray]');
    const axisBoxes = await h.svgBoxes(svg, '[data-wfp^="nc:"] g[stroke="#000000"] path');
    const txts = boxes.texts.map(x => x.t.trim());

    T.check(
      'far_uv_a205_no_nan_or_infinity_and_no_clipped_text',
      !/NaN|Infinity/.test(svg) && boxes.clipped.length === 0 && !!boxes.box && boxes.box.w > 10 && boxes.box.h > 5 && !!axisBoxes.box && fits(boxes.box, axisBoxes.box, 3),
      JSON.stringify({badNum: (svg.match(/.{0,20}(?:NaN|Infinity).{0,20}/g) || []).slice(0, 4), clipped: boxes.clipped, curveBox: boxes.box, axisBox: axisBoxes.box})
    );
    T.check(
      'far_uv_a205_uses_actual_wl_ticks_and_omits_280_guide',
      guideBoxes.box === null && txts.some(t => /^(190|200|210|220|230)$/.test(t)) && !txts.some(t => /^(280|310|340)$/.test(t)),
      JSON.stringify({has280Guide: !!guideBoxes.box, txts})
    );
    T.check('far_uv_a205_no_page_errors', errs.length === 0, errs.join(' | '));
    await close();
  });

  await T.t('nonpositive_absorbance_and_sparse_fallback_and_std_a280', async () => {
    const {p, errs, close} = await open(), h = H(p);
    await h.newProject('Edge Cases Concentrated');
    await h.addRun(src('his'));
    await h.suggest();
    await p.click('#tl [data-addmenu]');
    await p.click('#tl [data-addstep="conc"]');
    await h.wait(400);
    await p.setInputFiles('#btwNdFile', {
      name: 'neg_drift_far_uv.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(makeFarUvA205Csv({neg: true}), 'utf8')
    });
    await h.wait(700);
    await h.step('figure');
    const negSvg = await h.exportSvg();
    const negCurve = await h.svgBoxes(negSvg, '[data-wfp^="nc:"] path[stroke="#0072B2"]');
    const negAxis = await h.svgBoxes(negSvg, '[data-wfp^="nc:"] g[stroke="#000000"] path');
    T.check(
      'nonpositive_spectrum_bounds_y1_above_y0_within_axes',
      !/NaN|Infinity/.test(negSvg) && negCurve.clipped.length === 0 && !!negCurve.box && !!negAxis.box && fits(negCurve.box, negAxis.box, 3),
      JSON.stringify({clipped: negCurve.clipped, curve: negCurve.box, axis: negAxis.box})
    );

    /* Standard 240-340 nm A280 spectrum keeps [250, 280, 310, 340] ticks and 280 nm dashed guide */
    const btwStep = (await h.timeline()).find(x => x.k.startsWith('btw:'));
    await h.step(btwStep.k);
    while (await p.locator('#btwNdList [data-btwndx]').count()) {
      await p.locator('#btwNdList [data-btwndx]').first().click();
      await h.wait(150);
    }
    await p.setInputFiles('#btwNdFile', src('ndSpec'));
    await h.wait(700);
    await h.step('figure');
    const stdSvg = await h.exportSvg();
    const stdGuide = await h.svgBoxes(stdSvg, '[data-wfp^="nc:"] line[stroke-dasharray]');
    const stdTxts = stdGuide.texts.map(x => x.t.trim());
    T.check(
      'std_240_340_keeps_fixed_ticks_and_280_guide',
      !/NaN|Infinity/.test(stdSvg) && stdGuide.clipped.length === 0 && !!stdGuide.box && ['250', '280', '310', '340'].every(w => stdTxts.includes(w)),
      JSON.stringify({hasGuide: !!stdGuide.box, clipped: stdGuide.clipped, stdTxts})
    );

    /* Fewer than 2 finite spectrum points falls back cleanly to concentrator stepGlyphSVG */
    const sparseProj = {
      app: 'Protein Purification Bench',
      version: 1,
      runs: [{id: 'r1', name: 'HisTrap IMAC', inWf: true, uvi: 0, uvs: [{name: 'UV 280', yu: 'mAU', xs: [0, 5, 10], ys: [0, 120, 5]}], fracs: [], phases: [], integ: []}],
      traces: [],
      gels: [],
      nanodrop: [{id: 'nd1', runId: 'r1', stage: 'conc', name: 'Sparse', conc: 1.5, spec: {wl: [205, 210], ab: [1.2, null]}}],
      prep: {on: true, btw: {r1: {how: 'conc', vOut: '0.5', mwco: '10'}}}
    };
    await p.setInputFiles('#projFile', {
      name: 'sparse_nc_spec.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(sparseProj), 'utf8')
    });
    await h.wait(800);
    await h.step('figure');
    const sparseSvg = await h.exportSvg();
    const sparseGlyph = await h.svgBoxes(sparseSvg, '[data-wfp^="nc:"] svg[data-glyph="btw_conc"]');
    T.check(
      'fewer_than_two_finite_points_falls_back_to_concentrator_glyph',
      !/NaN|Infinity/.test(sparseSvg) && sparseGlyph.clipped.length === 0 && !!sparseGlyph.box && sparseGlyph.box.w > 20,
      JSON.stringify({hasGlyph: !!sparseGlyph.box, clipped: sparseGlyph.clipped})
    );

    T.check('edge_cases_no_page_errors', errs.length === 0, errs.join(' | '));
    await close();
  });

  T.done();
})();
