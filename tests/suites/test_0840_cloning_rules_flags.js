// quick: ^cloning workflow: stages, attempts and lineage$
// Enforce unflagged/unskipped sequence verification at transfer, skip d.rule on failed/skipped attempts, and preserve _userSetObs (#2456).
const {open, H, suite, fs} = require('../lib/harness');

(async () => {
  const T = suite('test_0840_cloning_rules_flags');
  const cl = p => p.locator('#clonePanel');
  const rows = async h => { await h.allSteps(); return (await h.timeline()).filter(x => /^clone:/.test(x.k)); };
  const row = async (h, title) => (await rows(h)).find(x => x.t === title);
  const go = async (h, title) => { const r = await row(h, title); if (!r) throw new Error(`no stage "${title}"`); await h.step(r.k); return r.k; };

  await T.t('transfer-requires-unflagged-select-and-failed-attempts-skip-rules', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      await h.newProject('Cloning Rules Check', 'cloning');
      await cl(p).locator('[data-cl="tpl"][data-v="ath"]').click();
      await h.wait(400);
      await h.allSteps();

      // 1. Flagged select stage (Sequencing not completed) must not satisfy sequence verification at Transformation
      await go(h, 'Selection of a sequence-verified clone');
      await cl(p).locator('[data-cf="ver"]').selectOption('Sequence verified');
      await h.wait(200);
      await cl(p).locator('[data-cst]').first().selectOption('done');
      await h.wait(250);

      await h.step('transform');
      await cl(p).locator('[data-cst]').first().selectOption('done');
      await h.wait(250);

      const trTimeline = (await h.timeline()).find(x => x.k === 'transform');
      T.check('transfer-warns-when-select-flagged', !!(trTimeline && trTimeline.warn), JSON.stringify(trTimeline));

      // Also verify that completing Sequencing, linking select to it, then skipping Sequencing still flags select
      await go(h, 'Sequencing and alignment');
      await cl(p).locator('[data-cst]').first().selectOption('done');
      await h.wait(200);
      await go(h, 'Selection of a sequence-verified clone');
      await cl(p).locator('[data-cfrom]').first().selectOption({index: 1});
      await h.wait(200);
      await go(h, 'Sequencing and alignment');
      await cl(p).locator('[data-cl="skip"]').click();
      await h.wait(250);
      const selAfterSkipSeq = await row(h, 'Selection of a sequence-verified clone');
      T.check('skipped-seq-does-not-satisfy-select', !!(selAfterSkipSeq && selAfterSkipSeq.warn && !selAfterSkipSeq.done), JSON.stringify(selAfterSkipSeq));

      // 2. Failed attempt on cc_growth with out-of-range OD600 must not keep stage flagged after valid completed attempt
      await h.step('clone:setup');
      await cl(p).locator('select[data-cadd="1"]').selectOption('cc_growth');
      await h.wait(300);

      const activeScope = () => cl(p).locator(':is(.cl-single, .cl-at[open])');
      await activeScope().locator('[data-cf="od"]').fill('0.9');
      await activeScope().locator('[data-cf="od"]').dispatchEvent('change');
      await h.wait(200);
      await activeScope().locator('[data-cst]').selectOption('fail');
      await h.wait(250);

      await cl(p).locator('[data-cl="addat"]').click();
      await h.wait(250);
      await activeScope().locator('[data-cf="od"]').fill('0.5');
      await activeScope().locator('[data-cf="od"]').dispatchEvent('change');
      await h.wait(200);
      await activeScope().locator('[data-cst]').selectOption('done');
      await h.wait(250);

      await h.allSteps();
      const ccRow = (await h.timeline()).find(x => x.t === 'Competent cells: growth and harvest');
      T.check('failed-attempt-skips-rule-on-cc-growth', !!(ccRow && ccRow.done === true && ccRow.warn === false), JSON.stringify(ccRow));
      T.check('rules-scenario-no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('agarose-auto-estimated-band-size-stays-live-across-reload', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      await h.newProject('Agarose Band Live Obs', 'cloning');
      await cl(p).locator('[data-cl="tpl"][data-v="ath"]').click();
      await h.wait(400);
      await go(h, 'Agarose-gel verification');
      await h.wait(250);

      const png1x1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFElEQVQIW2Nk+M/wn4GBgYGRAQQAAP//AwA6EQbO1s4ZtwAAAABJRU5ErkJggg==', 'base64');
      await p.setInputFiles('#clonePanel .cl-gel-file', {name: 'cal_gel.png', mimeType: 'image/png', buffer: png1x1});
      await h.wait(400);

      await p.locator('#ag-ladder-preset').selectOption('neb100');
      await p.locator('#ag-ladder-preset').dispatchEvent('change');
      await p.locator('[data-cl="ag-pick-band"][data-size="1000"]').click();
      await p.locator('#ag-cal-y-0').fill('10');
      await p.locator('#ag-cal-y-0').dispatchEvent('change');
      await p.locator('[data-cl="ag-pick-band"][data-size="500"]').click();
      await p.locator('#ag-cal-y-1').fill('20');
      await p.locator('#ag-cal-y-1').dispatchEvent('change');

      await p.locator('#ag-lane-migration-1').fill('15');
      await p.locator('#ag-lane-migration-1').dispatchEvent('change');
      await p.locator('#ag-add-band-1').click();
      await h.wait(200);

      const obsBefore = await p.locator('#ag-band-obs-0').inputValue();

      // Export and re-import via #projFile so canonCloning / canonAgBand runs on saved band records
      const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 8000}), p.click('#projSave')]);
      const savedJson = fs.readFileSync(await dl.path(), 'utf8');
      await p.setInputFiles('#projFile', {name: 'ag_band_reload.json', mimeType: 'application/json', buffer: Buffer.from(savedJson)});
      await h.wait(1200);

      await go(h, 'Agarose-gel verification');
      await h.wait(250);
      await p.locator('#ag-cal-y-1').fill('15');
      await p.locator('#ag-cal-y-1').dispatchEvent('change');
      await h.wait(200);

      const obsAfter = await p.locator('#ag-band-obs-0').inputValue();
      T.check('auto-estimated-band-updates-after-reload', obsBefore === '707 bp' && obsAfter === '500 bp', JSON.stringify({obsBefore, obsAfter}));
      T.check('agarose-scenario-no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
