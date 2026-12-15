// quick: ^cloning workflow: the panel, its field and click handlers, and the Include Cloning switch$
// Prune ghost agarose calibration points on ladder change, clear adj/adjImage on gel-restore, and require unflagged select in #clTrLine (#2459).
const {open, H, suite} = require('../lib/harness');

(async () => {
  const T = suite('test_0855_agarose_ladder_restore');
  const cl = p => p.locator('#clonePanel');
  const rows = async h => { await h.allSteps(); return (await h.timeline()).filter(x => /^clone:/.test(x.k)); };
  const go = async (h, title) => { const r = (await rows(h)).find(x => x.t === title); if (!r) throw new Error(`no stage "${title}"`); await h.step(r.k); };

  await T.t('ladder-change-prunes-ghost-points-and-preserves-shared-sizes', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      await h.newProject('Ladder Prune Restore', 'cloning');
      await cl(p).locator('[data-cl="tpl"][data-v="ath"]').click();
      await h.wait(400);
      await h.allSteps();
      await go(h, 'Agarose-gel verification');
      await h.wait(250);

      await p.locator('#ag-ladder-preset').selectOption('neb100');
      await p.locator('#ag-ladder-preset').dispatchEvent('change');
      await h.wait(150);

      await p.locator('[data-cl="ag-pick-band"][data-size="1517"]').click();
      await p.locator('#ag-cal-y-0').fill('10');
      await p.locator('#ag-cal-y-0').dispatchEvent('change');

      await p.locator('[data-cl="ag-pick-band"][data-size="517"]').click();
      await p.locator('#ag-cal-y-1').fill('30');
      await p.locator('#ag-cal-y-1').dispatchEvent('change');

      await p.locator('#ag-lane-migration-1').fill('20');
      await p.locator('#ag-lane-migration-1').dispatchEvent('change');
      await h.wait(150);

      const estBefore = (await p.locator('#ag-estimate-1').textContent()).trim();
      await p.locator('#ag-add-band-1').click();
      await h.wait(150);
      const bandObsBefore = await p.locator('#ag-band-obs-0').inputValue();

      await p.locator('#ag-ladder-preset').selectOption('neb1kb');
      await p.locator('#ag-ladder-preset').dispatchEvent('change');
      await h.wait(200);

      const calCountAfter = await p.locator('#ag-cal-points [data-ag-cal="y"]').count();
      const estAfter = await p.locator('#ag-estimate-1').textContent();
      const statusAfter = await p.locator('#ag-cal-status').textContent();
      const bandObsAfter = await p.locator('#ag-band-obs-0').inputValue();

      T.check(
        'neb100-to-neb1kb-prunes-non-shared-points',
        estBefore === 'Estimated: 886 bp' && bandObsBefore === '886 bp' &&
        calCountAfter === 0 && estAfter === '' && /cannot be estimated/i.test(statusAfter) && bandObsAfter === '',
        JSON.stringify({estBefore, bandObsBefore, calCountAfter, estAfter, statusAfter, bandObsAfter})
      );

      // Shared sizes (1000 bp and 500 bp) must be preserved when switching from neb100 to neb1kb while non-shared 517 bp is pruned
      await p.locator('#ag-ladder-preset').selectOption('neb100');
      await p.locator('#ag-ladder-preset').dispatchEvent('change');
      await h.wait(150);

      await p.locator('[data-cl="ag-pick-band"][data-size="1000"]').click();
      await p.locator('#ag-cal-y-0').fill('10');
      await p.locator('#ag-cal-y-0').dispatchEvent('change');

      await p.locator('[data-cl="ag-pick-band"][data-size="517"]').click();
      await p.locator('#ag-cal-y-1').fill('19');
      await p.locator('#ag-cal-y-1').dispatchEvent('change');

      await p.locator('[data-cl="ag-pick-band"][data-size="500"]').click();
      await p.locator('#ag-cal-y-2').fill('30');
      await p.locator('#ag-cal-y-2').dispatchEvent('change');

      await p.locator('#ag-ladder-preset').selectOption('neb1kb');
      await p.locator('#ag-ladder-preset').dispatchEvent('change');
      await h.wait(200);

      const keptSizes = await p.$$eval('#ag-cal-points [data-ag-cal="bp"]', els => els.map(e => e.value));
      const estShared = (await p.locator('#ag-estimate-1').textContent()).trim();
      T.check(
        'shared-500-and-1000-preserved-on-ladder-switch',
        keptSizes.length === 2 && keptSizes[0] === '1000' && keptSizes[1] === '500' && estShared === 'Estimated: 707 bp',
        JSON.stringify({keptSizes, estShared})
      );
      T.check('ladder-scenario-no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('gel-restore-clears-adj-and-adjimage-and-cltrline-checks-flags', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      await h.newProject('Gel Restore Adj Reset', 'cloning');
      await cl(p).locator('[data-cl="tpl"][data-v="ath"]').click();
      await h.wait(400);
      await h.allSteps();
      await go(h, 'Agarose-gel verification');
      await h.wait(250);

      const {imgA, imgB} = await p.evaluate(() => {
        const mk = color => {
          const c = document.createElement('canvas'); c.width = 4; c.height = 4;
          const x = c.getContext('2d'); x.fillStyle = color; x.fillRect(0, 0, 4, 4);
          return c.toDataURL('image/png');
        };
        return {imgA: mk('#cc2222'), imgB: mk('#2244cc')};
      });

      await p.setInputFiles('#clonePanel .cl-gel-file', {
        name: 'gel_orig_a.png',
        mimeType: 'image/png',
        buffer: Buffer.from(imgA.split(',')[1], 'base64')
      });
      await h.wait(400);

      await p.setInputFiles('#clonePanel .cl-gel-file', {
        name: 'gel_repl_b.png',
        mimeType: 'image/png',
        buffer: Buffer.from(imgB.split(',')[1], 'base64')
      });
      await h.wait(400);

      await p.locator('#ag-bright').fill('160');
      await p.locator('#ag-bright').dispatchEvent('input');
      await p.locator('#ag-bright').dispatchEvent('change');
      await h.wait(250);

      await p.locator('#cl-gen-ag-fig').click();
      await h.wait(300);

      await cl(p).locator('[data-cl="gel-restore"]').click();
      await h.wait(350);

      const svg = await h.exportSvg();
      const m = svg.match(/<image\b[^>]*\bhref="([^"]+)"/);
      const href = m ? m[1] : '';
      const brightVal = await p.locator('#ag-bright').inputValue();
      T.check(
        'gel-restore-exports-original-imga-without-stale-adjimage',
        href === imgA && href !== imgB && brightVal === '100',
        JSON.stringify({matchesImgA: href === imgA, matchesImgB: href === imgB, brightVal, hrefHead: href.slice(0, 48)})
      );

      // Flagged select stage must not render "sequence-verified clone recorded" in #clTrLine at Transformation
      await go(h, 'Selection of a sequence-verified clone');
      await cl(p).locator('[data-cf="ver"]').selectOption('Sequence verified');
      await cl(p).locator('[data-cst]').first().selectOption('done');
      await h.wait(250);

      await h.step('transform');
      await cl(p).locator('[data-cst]').first().selectOption('done');
      await h.wait(250);

      const trLineText = await p.locator('#clTrLine').textContent();
      T.check(
        'cltrline-requires-unflagged-select',
        /verification was not recorded/i.test(trLineText) && !/sequence-verified clone recorded/i.test(trLineText),
        trLineText
      );
      T.check('restore-scenario-no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
