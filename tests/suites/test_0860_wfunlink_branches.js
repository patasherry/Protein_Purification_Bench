// quick: ^the step timeline$
// Preserve downstream parallel wfFrom branches in wfUnlink when an intermediate step is removed (#2460).
const {open, H, suite, src, DATA, path} = require('../lib/harness');

(async () => {
  const T = suite('test_0860_wfunlink_branches');

  await T.t('unlink_default_parent_preserves_parallel_fork', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      p.setDefaultTimeout(15000);
      await h.newProject('Unlink Parallel Branches');
      await h.addRun(src('his'));
      await h.addRun(src('ortho'));
      await h.addRun(src('q'));
      await h.addRun(src('s200'));

      const ids = (await h.timeline()).filter(x => x.k.startsWith('run:')).map(x => x.k.slice(4));
      T.check('four_runs_added', ids.join(',') === 'r1,r2,r3,r4', ids.join(','));

      await h.step('run:r4');
      await p.selectOption('#ssFrom', 'r2');
      await h.wait(300);

      await h.step('run:r2');
      await p.click('#ssActs [data-remove="1"]');
      await h.wait(700);
      await p.click('#ssActs [data-remove="1"]');
      await h.wait(400);

      await h.step('run:r4');
      const fromVal = await p.inputValue('#ssFrom');
      T.check('r4_ssfrom_handed_to_r1', fromVal === 'r1', `ssFrom=${fromVal}`);

      await h.step('figure');
      await h.wait(400);
      const svg = await h.exportSvg();
      const boxes = await h.svgBoxes(svg);
      T.check(
        'exported_svg_keeps_both_fork_edges_from_r1',
        svg.includes('data-wfe="r1>r3"') &&
          svg.includes('data-wfe="r1>r4"') &&
          !svg.includes('data-wfe="r3>r4"') &&
          boxes.clipped.length === 0,
        JSON.stringify({
          edges: (svg.match(/data-wfe="[^"]+"/g) || []),
          clipped: boxes.clipped
        })
      );
      T.check('unlink_fork_no_page_errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('unlink_nonrelocated_conc_chains_upstream_and_preserves_branch_yields', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      p.setDefaultTimeout(15000);
      await h.newProject('Unlink Conc Chain and Yields');
      await h.gb(src('gb'));
      await h.addRun(src('his'));
      await h.pool('T1-T6');
      await h.addConc(null, 2.0);

      await h.addRun(src('ortho'));
      await h.suggest();
      await h.addConc(null, 1.5);

      await h.addRun(src('q'));
      await h.suggest();

      await h.addRun(path.join(DATA, 'science/sec_inject2.csv'));
      await h.suggest();

      const ids = (await h.timeline()).filter(x => x.k.startsWith('run:')).map(x => x.k.slice(4));
      const [r1, r2, r3, r4] = ids;

      await h.step('run:' + r3);
      await p.fill('#ssFromNote', 'fractions B5-B8');
      await p.dispatchEvent('#ssFromNote', 'change');
      await h.wait(200);

      await h.step('run:' + r4);
      await p.selectOption('#ssFrom', 'nc:' + r2);
      await h.wait(250);
      await p.fill('#ssFromNote', 'fractions B9-B12');
      await p.dispatchEvent('#ssFromNote', 'change');
      await h.wait(200);

      await h.step('run:' + r2);
      await p.click('#ssActs [data-remove="1"]');
      await h.wait(700);
      await p.click('#ssActs [data-remove="1"]');
      await h.wait(400);

      await h.step('run:' + r4);
      const fromVal = await p.inputValue('#ssFrom');
      T.check('r4_ssfrom_chained_from_nc_r2_to_nc_r1', fromVal === 'nc:' + r1, `ssFrom=${fromVal}`);

      await h.step('figure');
      await p.evaluate(() => {
        const el = document.getElementById('o-wfYield');
        if (el && !el.checked) {
          el.checked = true;
          el.dispatchEvent(new Event('input', {bubbles: true}));
          el.dispatchEvent(new Event('change', {bubbles: true}));
        }
      });
      await h.wait(500);

      const svg = await h.exportSvg();
      T.check(
        'exported_svg_keeps_fork_edges_from_nc_r1',
        svg.includes(`data-wfe="nc:${r1}>${r3}"`) &&
          svg.includes(`data-wfe="nc:${r1}>${r4}"`) &&
          !svg.includes(`data-wfe="${r3}>${r4}"`),
        JSON.stringify(svg.match(/data-wfe="[^"]+"/g) || [])
      );

      const tb = await h.sumTable(), hd = tb[0] || [], syc = hd.indexOf('Step yield (%)');
      const runRows = tb.slice(1).filter(r => /^\d+\./.test(r[0] || ''));
      const secStepY = runRows[2] && syc >= 0 ? parseFloat(runRows[2][syc]) : NaN;
      T.check(
        'sec_branch_step_yield_referenced_to_imac_parent_not_q_sibling',
        runRows.length === 3 && Math.abs(secStepY - 5) <= 1,
        JSON.stringify({secStepY, runRows})
      );

      const finals = (await h.svgTexts()).filter(t => /Final (pool|sample)/.test(t.t)).map(x => x.t);
      const meth = await h.methods();
      T.check(
        'both_branch_final_pools_and_methods_split_preserved',
        finals.length === 2 &&
          finals.some(t => /Anion exchange/.test(t)) &&
          finals.some(t => /Size exclusion/.test(t)) &&
          /was split/.test(meth),
        JSON.stringify({finals, meth})
      );

      T.check('unlink_conc_chain_no_page_errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
