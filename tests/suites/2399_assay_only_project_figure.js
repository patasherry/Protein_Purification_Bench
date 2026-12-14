// 2399 assay-only projects without a column step can add Enzyme activity directly from Home Choose steps, keep Figure and methods waiting while empty, and build the composite workflow figure + Methods text once an assay has data (#2399).
// quick: ^figures$
// quick: ^home$
// quick: ^upstream steps: construct
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2399_assay_only_project_figure');

  await T.t('home-assay-checkbox-and-assay-only-project-figure-and-methods', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      /* Open Home Choose steps and tick Enzyme activity */
      if (!(await p.$eval('#npSteps', e => e.open))) {
        await p.click('#npSteps > summary');
        await h.wait(150);
      }
      const hasAssayBox = (await p.locator('#npAdd-assay').count()) > 0;
      T.check('home.has-optional-enzyme-activity-checkbox', hasAssayBox, `hasAssayBox=${hasAssayBox}`);
      if (hasAssayBox) await p.click('#npAdd-assay');

      await h.newProject('Assay Only 2399');

      /* Before entering any assay rows, Figure and methods still waits to build */
      const tlBefore = await h.timeline();
      const hasInitialAssayStep = tlBefore.some(s => /^assay:/.test(s.k));
      const figStepBefore = tlBefore.find(s => s.k === 'figure') || {};
      T.check('home.creates-initial-assay-step', hasInitialAssayStep, JSON.stringify(tlBefore.map(s => s.k)));
      T.check('empty-assay.figure-still-waits', figStepBefore.s === 'Builds after you add a purification step.', `summary=${figStepBefore.s}`);

      /* Navigate to the assay step (or import directly via #assayFile so baseline also creates an assay) */
      const kinCsv = [
        'Substrate (mM),Rate (U/mL)',
        '0.05,22',
        '0.20,61',
        '1.00,115',
        '3.00,136'
      ].join('\n');
      await p.setInputFiles('#assayFile', {
        name: 'kinase_kinetics.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(kinCsv)
      });
      await h.wait(400);

      /* Open Figure and methods with zero column runs in the project */
      await h.step('figure');
      await h.wait(300);

      const tlAfter = await h.timeline();
      const figStepAfter = tlAfter.find(s => s.k === 'figure') || {};
      T.check('populated-assay.figure-step-builds', figStepAfter.s !== 'Builds after you add a purification step.', `summary=${figStepAfter.s}`);

      const svg = await h.exportSvg();
      const boxes = await h.svgBoxes(svg, '[data-wfp^="assay:"]');
      T.check('populated-assay.workflow-svg-renders-assay-panel',
        !!boxes.box && boxes.box.w > 80 && boxes.box.h > 60 && boxes.clipped.length === 0,
        JSON.stringify({box: boxes.box, clipped: boxes.clipped}));

      const methodsVis = await p.locator('#methodsText').isVisible();
      const methodsVal = ((await p.locator('#methodsText').inputValue()) || '').trim();
      T.check('populated-assay.methods-text-visible-with-kinetics',
        methodsVis && /Steady-state kinetics/.test(methodsVal) && /Km =/.test(methodsVal) && /Vmax =/.test(methodsVal),
        `vis=${methodsVis} methods=${methodsVal.slice(0, 220)}`);

      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
