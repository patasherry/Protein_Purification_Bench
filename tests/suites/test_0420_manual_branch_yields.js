// quick: ^composite: run with gels, and the workflow$
// Preserve parallel manual-step branches and terminal manual-step attribution in finalYield, finalYields, and yieldLine (#2429).
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('test_0420_manual_branch_yields');
  const openFolds = loc => loc.evaluate(e => {
    let d = e.closest('details');
    while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
  });
  const enableWfYield = async (p, h) => {
    await h.step('figure');
    const cb = p.locator('#o-wfYield');
    await openFolds(cb);
    if (!(await cb.isChecked())) await cb.check();
    await h.wait(300);
  };
  const setMan = async (p, h, vol, conc) => {
    await p.locator('#man-vol').fill(vol);
    await p.locator('#man-vol').dispatchEvent('change');
    await p.locator('#man-conc').fill(conc);
    await p.locator('#man-conc').dispatchEvent('change');
    await h.wait(250);
  };

  await T.t('parallel-manual-branches-and-terminal-attribution', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await h.newProject('Manual Branch Yields');
      await h.gb(src('gb'));
      await h.addRun(src('his'));
      await h.pool('T1-T6');

      const imacKey = (await h.timeline()).find(x => x.k.startsWith('run:')).k;
      const imacId = imacKey.slice(4);

      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="man:column"]');
      await h.wait(300);
      await setMan(p, h, '1.0', '1.80');

      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="man:batch"]');
      await h.wait(300);
      await p.selectOption('#ssFrom', imacId);
      await h.wait(300);
      await setMan(p, h, '1.0', '1.20');

      await enableWfYield(p, h);
      const svg = await h.exportSvg();
      const bx = await h.svgBoxes(svg);
      const finLines = bx.texts.map(x => x.t).filter(t => /^Final sample/.test(t));

      T.check(
        'parallel-manual-branches-render-both-attributed-final-samples',
        finLines.length === 2 &&
        finLines.some(t => t.includes('(C, Gravity column): 1.80 mg')) &&
        finLines.some(t => t.includes('(D, Batch binding): 1.20 mg')) &&
        bx.clipped.length === 0,
        JSON.stringify({finLines, clipped: bx.clipped})
      );
      T.check('parallel-manual-no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('manload-uses-pm-and-loaded-r-names-manstep', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await h.newProject('Manual Load Attribution');
      await h.addRun(src('s200'));
      await h.suggest();

      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="conc"]');
      await h.wait(350);
      await openFolds(p.locator('#btw-conc'));
      await p.fill('#btw-conc', '1.00');
      await p.dispatchEvent('#btw-conc', 'change');
      await openFolds(p.locator('#btw-vOut'));
      await p.fill('#btw-vOut', '1.50');
      await p.dispatchEvent('#btw-vOut', 'change');
      await h.wait(300);

      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="man:dialysis"]');
      await h.wait(300);
      await setMan(p, h, '1.0', '2.00');

      await enableWfYield(p, h);
      const svg = await h.exportSvg();
      const bx = await h.svgBoxes(svg);
      const allTxt = bx.texts.map(x => x.t).join(' ');
      const meth = await h.methods();

      T.check(
        'manload-pm-and-loaded-r-dialysis-attribution',
        allTxt.includes('Final sample: 2.00 mg') &&
        allTxt.includes('exceeds the amount loaded on dialysis') &&
        meth.includes('more than the 1.50 mg loaded onto dialysis'),
        JSON.stringify({allTxt, meth})
      );
      T.check('manload-no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('post-fin-manual-scan-stops-at-downstream-chromatogram', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await h.newProject('Downstream Column Boundary');
      await h.gb(src('gb'));
      await h.addRun(src('his'));
      await h.pool('T1-T6');
      await h.addRun(src('q'));
      await h.pool('');

      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="man:dialysis"]');
      await h.wait(300);
      await setMan(p, h, '1.0', '0.85');

      await enableWfYield(p, h);
      const svg = await h.exportSvg();
      const bx = await h.svgBoxes(svg);
      const finTxt = bx.texts.map(x => x.t).filter(t => /^Final (pool|sample)/.test(t));

      T.check(
        'downstream-unpooled-column-blocks-post-fin-manual-adoption',
        finTxt.length === 1 &&
        /^Final pool/.test(finTxt[0]) &&
        !finTxt[0].includes('0.85 mg'),
        JSON.stringify(finTxt)
      );
      T.check('downstream-boundary-no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
