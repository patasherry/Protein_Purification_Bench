// quick: ^More options inside each section \(open or closed remembered\), and the settings search$
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('test_0720_panel_search_sync');

  await T.t('nd_panel_and_data_panel_stay_synced_across_render_and_step_switches', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      p.setDefaultTimeout(15000);
      await h.newProject('Panel Search Sync');
      await h.addRun(src('his'));
      await h.dropFiles(src('ndSpec'));

      await h.step('figure');
      await h.wait(200);

      await p.fill('#panelSearch', 'Sample 2');
      await h.wait(200);

      const row = p.locator('#ndList .ndr:not(.srchmiss)').first();
      T.check('nd_panel_revealed_by_search_on_figure',
        (await p.locator('#ndPanel').isVisible()) === true && (await row.isVisible()) === true,
        'searching Sample 2 on figure step reveals #ndPanel');

      const editDet = row.locator('details.nd-edit');
      if (!(await editDet.evaluate(d => d.open))) {
        await editDet.locator('summary').click();
        await h.wait(100);
      }
      const dil = row.locator('input[data-ndk="dil"]');
      await dil.fill('2');
      await dil.dispatchEvent('input');
      await dil.dispatchEvent('change');
      await h.wait(250);

      T.check('nd_panel_stays_visible_after_midsearch_edit',
        (await p.locator('#ndPanel').isVisible()) === true && (await row.isVisible()) === true && (await dil.inputValue()) === '2',
        `ndPanel visible=${await p.locator('#ndPanel').isVisible()}`);

      await h.step('final');
      await h.wait(200);
      await p.fill('#panelSearch', '');
      await h.wait(200);

      T.check('nd_panel_stays_visible_on_final_after_clear',
        (await p.locator('#ndPanel').isVisible()) === true && (await p.locator('#ndList .ndr').count()) >= 3 && (await p.locator('#ndList .ndr').first().isVisible()) === true,
        `ndPanel visible on final=${await p.locator('#ndPanel').isVisible()}`);

      // Also verify #dataPanel mid-search edit on figure + switch to run step + remembered collapse restoration
      const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
      await h.step(runStep.k);
      await h.wait(200);
      const figMore = p.locator('#panel details.more[data-more="Figure style"]');
      const procCollapsedBefore = await p.evaluate(() => {
        const g = [...document.querySelectorAll('#panel > .grp')].find(s => s.querySelector(':scope > h2') && s.querySelector(':scope > h2').firstChild.textContent.trim() === 'Processing');
        return !!(g && g.classList.contains('collapsed'));
      });
      const figMoreOpenBefore = await figMore.evaluate(d => d.open);

      await h.step('figure');
      await h.wait(200);
      await p.fill('#panelSearch', 'imac');
      await h.wait(200);

      const traceCard = p.locator('#list .trace:not(.srchmiss)').first();
      const shadeInput = traceCard.locator('[data-k="shade"]');
      await shadeInput.fill('A2-A4');
      await shadeInput.dispatchEvent('input');
      await shadeInput.dispatchEvent('change');
      await h.wait(300);

      T.check('data_panel_stays_visible_after_midsearch_edit',
        (await p.locator('#dataPanel').isVisible()) === true && (await traceCard.isVisible()) === true,
        `dataPanel visible=${await p.locator('#dataPanel').isVisible()}`);

      await h.step(runStep.k);
      await h.wait(200);
      await p.fill('#panelSearch', '');
      await h.wait(200);

      const procCollapsedAfter = await p.evaluate(() => {
        const g = [...document.querySelectorAll('#panel > .grp')].find(s => s.querySelector(':scope > h2') && s.querySelector(':scope > h2').firstChild.textContent.trim() === 'Processing');
        return !!(g && g.classList.contains('collapsed'));
      });
      const figMoreOpenAfter = await figMore.evaluate(d => d.open);

      T.check('data_panel_stays_visible_on_run_after_clear',
        (await p.locator('#dataPanel').isVisible()) === true && (await p.locator('#list .trace').first().isVisible()) === true,
        `dataPanel visible on run=${await p.locator('#dataPanel').isVisible()}`);
      T.check('remembered_collapse_states_restored_on_clear',
        procCollapsedAfter === procCollapsedBefore && figMoreOpenAfter === figMoreOpenBefore,
        `proc=${procCollapsedBefore}->${procCollapsedAfter} figMore=${figMoreOpenBefore}->${figMoreOpenAfter}`);

      T.check('no_page_errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
