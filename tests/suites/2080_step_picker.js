const { open, H, src, suite } = require('../lib/harness');

(async () => {
  const T = suite('2080_step_picker');

  await T.t('skip_construct_step', async () => {
    const { p, errs, close } = await open(), h = H(p);
    await h.newProject('Skip Construct Test');
    await h.gb(src('gb'));
    await h.addRun(src('his'));

    /* Read Protein section tagged mass before skipping Construct */
    await h.step('construct');
    await h.wait(200);
    const protBefore = ((await p.textContent('#protTable')) || '').replace(/\u00a0/g, ' ').trim();
    T.check('prot_table_has_mass_before', /Tagged\d+\.\d+/.test(protBefore), `protBefore=${protBefore}`);

    /* Export workflow SVG and check Methods before skipping Construct */
    await h.step('figure');
    await h.wait(300);
    const svgBefore = await h.exportSvg();
    T.check('svg_has_construct_before', svgBefore.includes('data-wfp="construct"'), 'Expected construct panel in workflow SVG before skipping');

    const mBox = p.locator('#methodsBox');
    if (!(await mBox.evaluate(el => el.open))) {
      await p.click('#methodsBox summary');
      await h.wait(150);
    }
    const methodsBefore = ((await p.inputValue('#methodsText')) || '').replace(/\u00a0/g, ' ');
    T.check('methods_has_construct_before', /was encoded in|separates the tag from/i.test(methodsBefore), `methodsBefore=${methodsBefore}`);

    /* Click Construct in the timeline and click Skip this step */
    await h.step('construct');
    await h.wait(200);
    const skipBtn = p.locator('#ssActs button[data-skip="1"]');
    const skipVis = await skipBtn.isVisible().catch(() => false);
    T.check('construct_has_skip_button', skipVis, 'Expected Skip this step button on Construct step sheet');

    if (skipVis) {
      await skipBtn.click();
      await h.wait(250);

      const rowText = ((await p.textContent('#tl [data-step="construct"]')) || '').replace(/\u00a0/g, ' ').trim();
      T.check('construct_row_skipped_text', rowText.includes('Skipped, left out of the figure and methods'), `rowText=${rowText}`);

      const btnTextAfter = ((await skipBtn.textContent()) || '').trim();
      T.check('construct_button_include_after_skip', btnTextAfter === 'Include this step', `btnText=${btnTextAfter}`);

      /* Protein section tagged mass must remain unchanged */
      const protAfter = ((await p.textContent('#protTable')) || '').replace(/\u00a0/g, ' ').trim();
      T.check('prot_table_mass_unchanged', protAfter === protBefore, `before=${protBefore} after=${protAfter}`);

      /* Export workflow SVG and check Methods after skipping Construct */
      await h.step('figure');
      await h.wait(300);
      const svgAfter = await h.exportSvg();
      T.check('svg_omits_construct_after_skip', !svgAfter.includes('data-wfp="construct"'), 'Expected construct panel to be omitted from workflow SVG after skipping');

      if (!(await mBox.evaluate(el => el.open))) {
        await p.click('#methodsBox summary');
        await h.wait(150);
      }
      const methodsAfter = ((await p.inputValue('#methodsText')) || '').replace(/\u00a0/g, ' ');
      T.check('methods_omits_construct_after_skip', !/was encoded in|separates the tag from/i.test(methodsAfter), `methodsAfter=${methodsAfter}`);

      /* Re-include Construct and verify it returns */
      await h.step('construct');
      await h.wait(200);
      await skipBtn.click();
      await h.wait(250);
      const rowReincluded = ((await p.textContent('#tl [data-step="construct"]')) || '').replace(/\u00a0/g, ' ').trim();
      T.check('construct_row_restored_after_include', !rowReincluded.includes('Skipped, left out'), `rowReincluded=${rowReincluded}`);

      await h.step('figure');
      await h.wait(300);
      const svgRestored = await h.exportSvg();
      T.check('svg_has_construct_after_include', svgRestored.includes('data-wfp="construct"'), 'Expected construct panel back in workflow SVG after re-including');
    }

    T.check('no_page_errors', errs.length === 0, errs.join('; '));
    await close();
  });

  T.done();
})();
