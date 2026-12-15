// quick: ^quick fill: standard biochemistry procedures, one click per step; every field stays editable$
// Clean up stage 'conc' NanoDrop readings and stepMeta when removing a Concentrate and NanoDrop step (#2461).
const {open, H, suite, src, fits} = require('../lib/harness');

(async () => {
  const T = suite('test_0880_remove_btw_cleanup');

  await T.t('remove_btw_cleans_conc_nd_and_stepmeta', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      p.setDefaultTimeout(15000);
      await h.newProject('Remove Conc Cleanup');
      await h.addRun(src('his'));
      await h.pool('T1-T6');
      await h.addConc(src('nd'), 0.5);

      await p.fill('#ssNotes', 'Spin conc note');
      await h.wait(150);

      await p.click('#ssActs [data-remove="1"]');
      await h.wait(700);
      await p.click('#ssActs [data-remove="1"]');
      await h.wait(300);

      await h.step('figure');
      if (!(await p.locator('#o-qcPassport').isVisible())) {
        await p.click('#wfMore > summary');
        await h.wait(150);
      }
      await p.check('#o-qcPassport');
      await h.wait(250);

      const svg = await h.exportSvg();
      const boxes = await h.svgBoxes(svg, '.passport-nd');
      const ndTexts = boxes.box ? boxes.texts.filter(t => fits(t, boxes.box, 2)).map(t => t.t.trim()) : [];
      T.check(
        'passport_nd_card_shows_no_data_after_btw_remove',
        !!boxes.box &&
          ndTexts.includes('No data') &&
          ndTexts.includes('NanoDrop') &&
          !ndTexts.some(t => /260\s*\/\s*280|A280:/i.test(t)) &&
          boxes.clipped.length === 0,
        JSON.stringify({ndTexts, clipped: boxes.clipped})
      );

      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="conc"]');
      await h.wait(300);

      const btwNdTxt = (await p.locator('#btwNdList').textContent()).trim();
      const notesVal = await p.inputValue('#ssNotes');
      T.check(
        'readded_btw_has_empty_nd_list_and_notes',
        btwNdTxt === '' && notesVal === '',
        JSON.stringify({btwNdTxt, notesVal})
      );
      T.check('cleanup_no_page_errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('remove_btw_preserves_run_pool_and_final_nd', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      p.setDefaultTimeout(15000);
      await h.newProject('Preserve Run ND');
      await h.addRun(src('his'));
      await h.pool('T1-T6');

      await h.step('final');
      await p.click('#ndManual');
      await h.wait(150);
      await p.click('#ndManual');
      await h.wait(150);

      const ids = await p.$$eval('#ndList .ndr', els => els.map(e => e.dataset.nd));
      const runOptVal = await p.locator('#ndList .ndr select[data-ndk="runId"] option').nth(1).getAttribute('value');

      for (let i = 0; i < ids.length; i++) {
        const rowSel = `#ndList .ndr[data-nd="${ids[i]}"]`;
        await p.click(`${rowSel} details.nd-edit > summary`);
        await p.selectOption(`${rowSel} select[data-ndk="runId"]`, runOptVal);
        if (i === 1) {
          await p.click(`${rowSel} details.nd-edit > summary`);
          await p.selectOption(`${rowSel} select[data-ndk="stage"]`, 'final');
        }
        await p.fill(`${rowSel} input[data-ndk="a280"]`, i === 0 ? '1.25' : '2.5');
        await p.dispatchEvent(`${rowSel} input[data-ndk="a280"]`, 'change');
      }
      await h.wait(200);

      await h.addConc(src('nd'), 0.5);
      await p.click('#ssActs [data-remove="1"]');
      await h.wait(700);
      await p.click('#ssActs [data-remove="1"]');
      await h.wait(300);

      await h.step('final');
      await h.wait(200);
      const keptCount = await p.locator('#ndList .ndr').count();
      const keptStages = await p.$$eval('#ndList .ndr select[data-ndk="stage"]', els => els.map(e => e.value));
      T.check(
        'preserves_pool_and_final_run_nd_readings',
        keptCount === 2 && keptStages.includes('pool') && keptStages.includes('final'),
        JSON.stringify({keptCount, keptStages})
      );
      T.check('preserve_no_page_errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
