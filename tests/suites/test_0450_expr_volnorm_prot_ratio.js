// quick: ^upstream steps: figure text and step glyphs$
// Align expression figure solubility wording with q.sol.volNorm and keep unnamed-protease #pr-ratio in protMethods (#2448).
const {open, H, suite, src} = require('../lib/harness');

async function makeSyntheticGelPng(p) {
  return p.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 300;
    c.height = 360;
    const x = c.getContext('2d'), im = x.createImageData(300, 360);
    for (let y = 0; y < 360; y++) {
      for (let a = 0; a < 300; a++) {
        const lane = Math.floor(a / 100), dx = Math.abs((a % 100) - 50), w = Math.exp(-0.5 * (dx / 24) ** 8);
        const bands = lane === 0 ? [[72, 60, 4], [145, 65, 4], [216, 65, 4], [288, 70, 4]] : [[120, 110, 7], [230, 55, 8]];
        const dark = bands.reduce((s, [mu, h, z]) => s + h * Math.exp(-0.5 * ((y - mu) / z) ** 2), 0) * w;
        const v = Math.round(Math.max(0, 235 - dark));
        const j = 4 * (300 * y + a);
        im.data[j] = im.data[j + 1] = im.data[j + 2] = v;
        im.data[j + 3] = 255;
      }
    }
    x.putImageData(im, 0, 0);
    return c.toDataURL('image/png');
  });
}

function makeExprGelProject(im, opts = {}) {
  const protKda = 100 * Math.pow(0.1, (120.5 / 360 - 0.2) / 0.6);
  return {
    app: 'Protein Purification Bench',
    version: 1,
    runs: [],
    traces: [],
    gels: [{
      id: 'g1',
      name: 'synthetic expression gel',
      image: im,
      nLanes: 3,
      labels: opts.labels || 'M, S, P',
      marksManual: true,
      marks: [{kda: 100, y: 0.2}, {kda: 10, y: 0.8}],
      black: 0,
      white: 255,
      autoLv: false,
      tags: [{kind: 'target', lane: 1, y: 120.5 / 360}],
      cl: 0, cr: 0, ct: 0, cb: 0, rot: 0, fine: 0,
      assign: ['marker', 'expr', 'expr'],
      prepDef: {vSamp: 20, vBuf: 5, cBuf: 6, vLoad: 5, preDil: 1},
      ...(opts.lanePrep ? {lanePrep: opts.lanePrep} : {})
    }],
    cur: 'g1',
    opt: {
      gelAutoCrop: false,
      bandSens: 5,
      purBase: 'lane',
      purRow: true,
      knownOn: false,
      tagPreset: 'custom',
      tagSeq: '',
      protKda,
      tidy13: true,
      tidy14: true
    },
    prep: {on: true, expr: true, strain: 'BL21(DE3)', medium: 'LB', cultureL: 1}
  };
}

const normTxt = s => String(s || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();

(async () => {
  const T = suite('test_0450_expr_volnorm_prot_ratio');

  await T.t('unnamed_protease_ratio_kept_in_methods', async () => {
    const {p, errs, close} = await open(), h = H(p);
    await h.newProject('Unnamed Protease Ratio');
    await h.addRun(src('his'));
    await h.suggest();
    await h.addRun(src('ortho'));
    await h.wait(400);

    await p.click('#tl [data-addmenu]');
    await p.click('#tl [data-addstep="cleave"]');
    await h.wait(450);

    await p.locator('#pr-protease').fill('');
    await p.locator('#pr-protease').blur();
    await p.locator('#pr-protBy').selectOption('ratio');
    await h.wait(200);
    await p.locator('#pr-ratio').fill('1:100');
    await p.locator('#pr-ratio').blur();
    await h.wait(350);

    await h.step('figure');
    const mb = p.locator('#methodsBox');
    if (await mb.count()) {
      if (!(await mb.evaluate(e => e.open))) await mb.locator('summary').first().click();
      await h.wait(250);
    }
    const methUnnamed = normTxt(await h.methods());
    T.check(
      'unnamed_protease_ratio_in_methods',
      methUnnamed.includes('with protease at 1:100 (w/w)'),
      methUnnamed
    );

    /* Blank protease + blank ratio does not emit spurious "with protease" */
    await h.step('cleave');
    await p.locator('#pr-ratio').fill('');
    await p.locator('#pr-ratio').blur();
    await h.wait(300);
    await h.step('figure');
    const methBlank = normTxt(await h.methods());
    T.check(
      'blank_protease_and_blank_ratio_omits_with_protease',
      !methBlank.includes('with protease') && /Tag removal[^.]*: the pool was dialyzed\./.test(methBlank),
      methBlank
    );

    /* Named protease + ratio remains unchanged */
    await h.step('cleave');
    await p.locator('#pr-protease').fill('TEV');
    await p.locator('#pr-protease').blur();
    await p.locator('#pr-ratio').fill('1:100');
    await p.locator('#pr-ratio').blur();
    await h.wait(300);
    await h.step('figure');
    const methNamed = normTxt(await h.methods());
    T.check(
      'named_protease_ratio_preserved',
      methNamed.includes('with TEV at 1:100 (w/w)'),
      methNamed
    );

    T.check('methods_no_page_errors', errs.length === 0, errs.join(' | '));
    await close();
  });

  await T.t('expr_figure_solubility_basis_matches_volnorm', async () => {
    const {p, errs, close} = await open(), h = H(p);
    const im = await makeSyntheticGelPng(p);

    /* 1. Fraction-volume-normalized S (20 mL) and P (5 mL) -> 80% soluble, figure says fraction-volume normalized */
    const volNormProj = makeExprGelProject(im, {lanePrep: {1: {vFracMl: 20}, 2: {vFracMl: 5}}});
    await p.setInputFiles('#projFile', {
      name: 'expr_volnorm.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(volNormProj), 'utf8')
    });
    await h.wait(700);
    await h.step('figure');
    const svgNorm = await h.exportSvg();
    const boxesNorm = await h.svgBoxes(svgNorm);
    const txtNorm = normTxt(boxesNorm.texts.map(t => t.t).join(' '));
    T.check(
      'volnorm_figure_says_fraction_volume_normalized',
      txtNorm.includes('≈80% soluble (S vs P)') && txtNorm.includes('S and P fraction-volume normalized') && !txtNorm.includes('equal culture volumes') && boxesNorm.clipped.length === 0,
      JSON.stringify({txtNorm, clipped: boxesNorm.clipped})
    );

    /* 2. Full-word Sup/Pel lane names also render fraction-volume normalized note */
    const supPelProj = makeExprGelProject(im, {labels: 'M, Sup, Pel', lanePrep: {1: {vFracMl: 20}, 2: {vFracMl: 5}}});
    await p.setInputFiles('#projFile', {
      name: 'expr_sup_pel_volnorm.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(supPelProj), 'utf8')
    });
    await h.wait(700);
    await h.step('figure');
    const boxesSupPel = await h.svgBoxes(await h.exportSvg());
    const txtSupPel = normTxt(boxesSupPel.texts.map(t => t.t).join(' '));
    T.check(
      'sup_pel_volnorm_binds_lane_labels',
      txtSupPel.includes('≈80% soluble (Sup vs Pel)') && txtSupPel.includes('Sup and Pel fraction-volume normalized') && !txtSupPel.includes('equal culture volumes') && boxesSupPel.clipped.length === 0,
      JSON.stringify({txtSupPel, clipped: boxesSupPel.clipped})
    );

    /* 3. Equal-volume expression gel (no vFracMl) keeps "S and P from equal culture volumes" */
    const eqProj = makeExprGelProject(im);
    await p.setInputFiles('#projFile', {
      name: 'expr_eqvol.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(eqProj), 'utf8')
    });
    await h.wait(700);
    await h.step('figure');
    const boxesEq = await h.svgBoxes(await h.exportSvg());
    const txtEq = normTxt(boxesEq.texts.map(t => t.t).join(' '));
    T.check(
      'equal_volume_figure_keeps_equal_culture_volumes',
      txtEq.includes('≈50% soluble (S vs P)') && txtEq.includes('S and P from equal culture volumes') && !txtEq.includes('fraction-volume normalized') && boxesEq.clipped.length === 0,
      JSON.stringify({txtEq, clipped: boxesEq.clipped})
    );

    T.check('expr_sol_no_page_errors', errs.length === 0, errs.join(' | '));
    await close();
  });

  T.done();
})();
