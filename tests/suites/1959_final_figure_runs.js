const {open, H, src, suite} = require('../lib/harness');

(async () => {
  const T = suite('1959_final_figure_runs');
  const {p, errs, close} = await open(), h = H(p);

  try {
    await T.t('final_figure_keeps_only_composite_gel_layout', async () => {
      await h.newProject('Final figure runs');
      await h.addRun(src('his'));
      await h.suggest();
      await p.setInputFiles('#gelFile', [src('gel')]);
      await h.wait(900);

      const assignSel = p.locator('#laneTable select[data-lk="assign"]').nth(1);
      const runOptVal = await assignSel.evaluate(sel => {
        const opt = [...sel.options].find(o => o.value && o.value.startsWith('r'));
        return opt ? opt.value : '';
      });
      if (runOptVal) {
        await assignSel.selectOption(runOptVal);
        await h.wait(400);
      }

      await h.step('figure');
      await h.wait(250);

      if ((await p.locator('#moreBtn').getAttribute('aria-expanded')) !== 'true') {
        await p.click('#moreBtn');
        await h.wait(200);
      }
      const rwinMore = p.locator('#panel details.more[data-more="sub:rwin"] > summary');
      if (await rwinMore.isVisible()) {
        const isOpen = await p.locator('#panel details.more[data-more="sub:rwin"]').evaluate(d => d.open);
        if (!isOpen) { await rwinMore.click(); await h.wait(150); }
      }

      const runPadOnWf = await p.locator('#o-runPad').isVisible();
      const gelViewOnWf = await p.locator('#o-gelView').isVisible();
      T.check('final_figure.akta_runs_hidden_on_workflow', !runPadOnWf && !gelViewOnWf,
        `runPad=${runPadOnWf} gelView=${gelViewOnWf}`);

      const wfGelPos = p.locator('#panel [data-step="figure"] [data-opt="gelPos"]');
      const gelPosVis = (await wfGelPos.count()) === 1 && await wfGelPos.isVisible();
      let moved = false, boxBelow = null, boxRight = null;
      if (gelPosVis) {
        const svgBelow = await h.exportSvg();
        boxBelow = (await h.svgBoxes(svgBelow, 'svg:has(use)')).box;
        await wfGelPos.selectOption('right');
        await h.wait(300);
        const svgRight = await h.exportSvg();
        boxRight = (await h.svgBoxes(svgRight, 'svg:has(use)')).box;
        moved = !!(boxBelow && boxRight && boxRight.x > boxBelow.x + 20 && boxRight.y < boxBelow.y - 20);
      }
      T.check('final_figure.gel_pos_in_workflow_moves_gel', gelPosVis && moved,
        `gelPosVis=${gelPosVis} below=${JSON.stringify(boxBelow)} right=${JSON.stringify(boxRight)}`);

      const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
      await h.step(runStep.k);
      await h.wait(250);
      if ((await p.locator('#moreBtn').getAttribute('aria-expanded')) !== 'true') {
        await p.click('#moreBtn');
        await h.wait(200);
      }
      if (await rwinMore.isVisible()) {
        const isOpen = await p.locator('#panel details.more[data-more="sub:rwin"]').evaluate(d => d.open);
        if (!isOpen) { await rwinMore.click(); await h.wait(150); }
      }
      const runPadOnRun = await p.locator('#o-runPad').isVisible();
      T.check('final_figure.run_pad_visible_on_run_step', runPadOnRun, `runPadOnRun=${runPadOnRun}`);
    });
    T.check('no_errors', !errs.length, errs.join('|'));
  } finally {
    await close();
    if (T.done) T.done();
  }
})();
