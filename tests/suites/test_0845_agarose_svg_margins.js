// quick: ^cloning workflow: agarose ladders, band sizes and the gel figure$
const {open, H, suite} = require('../lib/harness');

(async () => {
  const T = suite('test_0845_agarose_svg_margins');
  const openAgaroseStage = async (p, h, name) => {
    await h.newProject(name, 'cloning');
    await p.locator('#clonePanel [data-cl="tpl"][data-v="ath"]').click();
    await h.wait(450);
    await h.allSteps();
    const row = (await h.timeline()).find(x => x.t === 'Agarose-gel verification');
    if (!row) throw new Error('Agarose-gel verification stage not found');
    await h.step(row.k);
    await h.wait(250);
  };

  await T.t('large_font_size_agarose_svg_margins_and_migration_clearance', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      p.setDefaultTimeout(15000);
      await openAgaroseStage(p, h, 'Agarose Margins');

      await p.locator('#ag-ladder-preset').selectOption('neb1kbplus');
      await p.locator('#ag-ladder-preset').dispatchEvent('change');
      await p.locator('#ag-lane-exp-1').fill('950 bp');
      await p.locator('#ag-lane-exp-1').dispatchEvent('change');
      await p.locator('#ag-show-migration').check();
      await p.locator('#ag-show-migration').dispatchEvent('change');
      await p.locator('#cl-gen-ag-fig').click();
      await h.wait(300);

      await p.fill('#panelSearch', 'Font size');
      await h.wait(200);

      await p.fill('#o-fs', '18');
      await p.locator('#o-fs').dispatchEvent('input');
      await p.locator('#o-fs').dispatchEvent('change');
      await h.wait(250);

      const svg18 = await h.exportSvg();
      const boxes18 = await h.svgBoxes(svg18);
      const ov18 = await h.overlaps();
      T.check('fs18_no_clipped_text', boxes18.clipped.length === 0, 'clipped: ' + boxes18.clipped.join(' | '));
      T.check('fs18_no_overlaps', ov18.length === 0, 'overlaps: ' + ov18.join(' | '));

      await p.fill('#o-fs', '24');
      await p.locator('#o-fs').dispatchEvent('input');
      await p.locator('#o-fs').dispatchEvent('change');
      await h.wait(250);

      const svg24 = await h.exportSvg();
      const boxes24 = await h.svgBoxes(svg24);
      const ov24 = await h.overlaps();
      const lad10k = boxes24.texts.find(x => x.t.trim() === '10000');
      const callout950 = boxes24.texts.find(x => x.t.trim() === 'Expected product: 950 bp');
      const migTxt = boxes24.texts.find(x => x.t.trim() === 'Migration');

      T.check('fs24_no_clipped_text', boxes24.clipped.length === 0, 'clipped: ' + boxes24.clipped.join(' | '));
      T.check('fs24_no_overlaps', ov24.length === 0, 'overlaps: ' + ov24.join(' | '));
      T.check('fs24_callout_clears_migration',
        !!(lad10k && callout950 && migTxt && callout950.right < migTxt.x),
        JSON.stringify({lad10k, callout950, migTxt}));

      await p.fill('#panelSearch', '');
      await h.wait(200);
      await p.locator('#ag-bottom-to-top').check();
      await p.locator('#ag-bottom-to-top').dispatchEvent('change');
      await h.wait(250);

      const svgBtt = await h.exportSvg();
      const boxesBtt = await h.svgBoxes(svgBtt);
      const ovBtt = await h.overlaps();
      T.check('fs24_bottom_to_top_no_clipped_or_overlaps',
        boxesBtt.clipped.length === 0 && ovBtt.length === 0,
        'clipped: ' + boxesBtt.clipped.join(' | ') + ' ; overlaps: ' + ovBtt.join(' | '));

      T.check('margins_no_page_errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('uncalibrated_clears_stale_auto_estimated_band_size', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      p.setDefaultTimeout(15000);
      await openAgaroseStage(p, h, 'Agarose Uncalibrate');

      await p.locator('#ag-ladder-preset').selectOption('neb1kbplus');
      await p.locator('#ag-ladder-preset').dispatchEvent('change');
      await h.wait(150);

      await p.locator('[data-cl="ag-pick-band"][data-size="1000"]').click();
      await p.locator('#ag-cal-y-0').fill('10');
      await p.locator('#ag-cal-y-0').dispatchEvent('change');
      await p.locator('[data-cl="ag-pick-band"][data-size="500"]').click();
      await p.locator('#ag-cal-y-1').fill('30');
      await p.locator('#ag-cal-y-1').dispatchEvent('change');

      await p.locator('#ag-lane-migration-1').fill('20');
      await p.locator('#ag-lane-migration-1').dispatchEvent('change');
      await p.locator('#ag-add-band-1').click();
      await h.wait(150);

      T.check('calibrated_autofills_707_bp', (await p.inputValue('#ag-band-obs-0')) === '707 bp', await p.inputValue('#ag-band-obs-0'));

      await p.locator('[data-cl="ag-remove-cal"]').last().click();
      await h.wait(150);

      T.check('uncalibrated_clears_auto_observed', (await p.inputValue('#ag-band-obs-0')) === '', `got "${await p.inputValue('#ag-band-obs-0')}"`);

      // Re-calibrate, then enter a manual observed value and ensure removing calibration preserves user input
      await p.locator('[data-cl="ag-pick-band"][data-size="500"]').click();
      await p.locator('#ag-cal-y-1').fill('30');
      await p.locator('#ag-cal-y-1').dispatchEvent('change');
      await h.wait(150);
      T.check('recalibrated_restores_707_bp', (await p.inputValue('#ag-band-obs-0')) === '707 bp', await p.inputValue('#ag-band-obs-0'));

      await p.locator('#ag-band-obs-0').fill('720 bp');
      await p.locator('#ag-band-obs-0').dispatchEvent('input');
      await p.locator('#ag-band-obs-0').dispatchEvent('change');
      await p.locator('[data-cl="ag-remove-cal"]').last().click();
      await h.wait(150);
      T.check('user_entered_observed_preserved_when_uncalibrated', (await p.inputValue('#ag-band-obs-0')) === '720 bp', await p.inputValue('#ag-band-obs-0'));

      T.check('uncalibrate_no_page_errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
