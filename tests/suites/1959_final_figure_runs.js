// 1959_final_figure_runs: Final figure hides ÄKTA runs except composite gel layout moved to Purification workflow. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('1959_final_figure_runs');
  const {p, errs, close} = await open(), h = H(p);

  try {
    await T.t('final_figure_hides_akta_runs_and_moves_gel_layout', async () => {
      await h.newProject('Final figure runs');
      await h.addRun(src('his'));
      await h.suggest();
      await p.setInputFiles('#gelFile', src('gel'));
      await h.wait(2500);
      if (await p.isVisible('#g-fill')) {
        await p.click('#g-fill');
        await h.wait(500);
      }

      await h.step('figure');
      await h.wait(500);
      if ((await p.locator('#moreBtn').getAttribute('aria-expanded')) !== 'true') {
        await p.click('#moreBtn');
        await h.wait(200);
      }

      const aktaHead = p.locator('#panel > .grp > h2', {hasText: 'ÄKTA runs'});
      const rwinMore = p.locator('#panel details.more[data-more="sub:rwin"] > summary');
      if (await aktaHead.isVisible()) {
        if ((await aktaHead.getAttribute('aria-expanded')) === 'false') {
          await aktaHead.click();
          await h.wait(150);
        }
        if (await rwinMore.isVisible() && !(await p.locator('#o-runPad').isVisible())) {
          await rwinMore.click();
          await h.wait(150);
        }
      }

      const runPadOnWf = await p.locator('#o-runPad').isVisible();
      const gelViewOnWf = await p.locator('#o-gelView').isVisible();
      T.check('final_figure.run_controls_hidden', !runPadOnWf && !gelViewOnWf,
        `runPad=${runPadOnWf} gelView=${gelViewOnWf}`);

      const wfGelPos = p.locator('#panel > section.grp[data-step~="figure"] select[data-opt="gelPos"]');
      const wfGelPosVis = await wfGelPos.isVisible();
      T.check('final_figure.gel_pos_in_workflow_visible', wfGelPosVis,
        `wfGelPosVis=${wfGelPosVis}`);

      if (wfGelPosVis) {
        const svgBelow = await h.exportSvg();
        const mBelow = await h.svgBoxes(svgBelow, 'svg[viewBox]:has(use)');
        await wfGelPos.selectOption('right');
        await h.wait(400);
        const svgRight = await h.exportSvg();
        const mRight = await h.svgBoxes(svgRight, 'svg[viewBox]:has(use)');
        const moved = !!(mBelow.box && mRight.box && mRight.box.x > mBelow.box.x + 20 && mRight.box.y < mBelow.box.y - 20);
        T.check('final_figure.gel_pos_moves_gel_in_svg', moved,
          `below=${JSON.stringify(mBelow.box)} right=${JSON.stringify(mRight.box)}`);
      } else {
        T.check('final_figure.gel_pos_moves_gel_in_svg', false, 'wfGelPos not visible');
      }

      const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
      await h.step(runStep.k);
      await h.wait(300);
      if ((await p.locator('#moreBtn').getAttribute('aria-expanded')) !== 'true') {
        await p.click('#moreBtn');
        await h.wait(200);
      }
      if ((await aktaHead.isVisible()) && (await aktaHead.getAttribute('aria-expanded')) === 'false') {
        await aktaHead.click();
        await h.wait(150);
      }
      if ((await rwinMore.isVisible()) && !(await p.locator('#o-runPad').isVisible())) {
        await rwinMore.click();
        await h.wait(150);
      }
      const runPadOnRun = await p.locator('#o-runPad').isVisible();
      T.check('run_step.run_pad_visible', runPadOnRun, `runPad=${runPadOnRun}`);
    });

    T.check('no_errors', !errs.length, errs.join('|'));
  } finally {
    await close();
  }
  if (T.done) T.done();
})();
