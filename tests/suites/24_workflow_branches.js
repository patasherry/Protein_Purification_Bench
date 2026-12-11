// Workflow branches: a step can come from an earlier step (Comes from), so one fraction goes to one next step and another fraction to a second.
const {open, H, suite, src, DATA, path, fs} = require('../lib/harness');
  const openFolds = loc => loc.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });
(async () => { const T = suite('24_workflow_branches');
  const boxes = p => p.$$eval('#paper svg g[data-wfp]', gs => gs.map(g => { const b = g.getBoundingClientRect(); return {id: g.dataset.wfp, l: b.left, r: b.right, t: b.top, b: b.bottom}; }));
  const edges = p => p.$$eval('#paper svg [data-wfe]', es => es.map(e => { const b = e.getBoundingClientRect(); return {e: e.dataset.wfe, l: b.left, r: b.right, t: b.top, b: b.bottom}; }));
  const openWf = async (p) => { await p.click('#tl [data-step=figure]'); await p.waitForTimeout(700); };
  const setFrom = async (p, h, stepKey, value) => { await h.step(stepKey); await p.selectOption('#ssFrom', value); await p.waitForTimeout(500); };
  const layout = async (p, v) => { await p.evaluate(v => { const r = document.querySelector(`#wf-${v}`); r.click(); }, v); await p.waitForTimeout(600); };
  const build = async (p, h, name) => { await h.newProject(name); await h.addRun(src('his')); await h.addRun(src('ortho')); await h.addRun(src('q'));
    const tl = (await h.timeline()).filter(x => x.k.startsWith('run:')); return tl.map(x => x.k); };

  await T.t('branches-row', async () => { const {p, errs, close} = await open(), h = H(p);
    const ks = await build(p, h, 'Branches'); T.check('three runs', ks.length === 3, ks.join());
    const ids = ks.map(k => k.slice(4)); await openWf(p);
    const before = await boxes(p); T.check('default: three panels in one row, in order', before.length === 3 && before[0].r <= before[1].l + 1 && before[1].r <= before[2].l + 1 && Math.abs(before[0].t - before[2].t) < 3, JSON.stringify(before));
    T.check('default: no extra branch routes', (await edges(p)).length === 2);
    const svg0 = await p.$eval('#paper svg', e => e.outerHTML);
    /* explicitly choosing the step before changes nothing */
    await setFrom(p, h, ks[1], ids[0]); await openWf(p);
    T.check('Comes from the previous step draws as before', (await p.$eval('#paper svg', e => e.outerHTML)) === svg0);
    /* the third run comes from the first: a fork after the first step */
    await setFrom(p, h, ks[2], ids[0]);
    const opts = await p.$$eval('#ssFrom option', o => o.map(x => x.value)); T.check('editor offers the earlier steps', opts.includes(ids[0]) && opts.includes(ids[1]) && !opts.includes(ids[2]), opts.join());
    await p.fill('#ssFromNote', 'Fractions B5-B8'); await p.waitForTimeout(500); await openWf(p);
    const bx = await boxes(p), by = Object.fromEntries(bx.map(b => [b.id, b])), ed = await edges(p);
    T.check('branch: three panels', bx.length === 3);
    T.check('branch: the two branches sit side by side', by[ids[1]] && by[ids[2]] && Math.min(by[ids[1]].b, by[ids[2]].b) > Math.max(by[ids[1]].t, by[ids[2]].t) && (by[ids[1]].r <= by[ids[2]].l + 1 || by[ids[2]].r <= by[ids[1]].l + 1), JSON.stringify(bx));
    const out = ed.filter(e => e.e.startsWith(ids[0] + '>'));
    T.check('branch: the first step has an arrow to each branch', out.length === 2 && out.some(e => e.e.endsWith('>' + ids[1])) && out.some(e => e.e.endsWith('>' + ids[2])), JSON.stringify(ed));
    T.check('branch: both arrows start at the first panel\'s right edge', out.every(e => Math.abs(e.l - by[ids[0]].r) < 40), JSON.stringify(out) + ' ' + by[ids[0]].r);
    T.check('branch: the note is on the arrow', (await h.svgTexts()).some(x => /Fractions B5/.test(x.t)));
    T.check('branch: no overlapping texts', (await h.overlaps()).length === 0, (await h.overlaps()).join('; '));
    const svgW = await p.$eval('#paper svg', e => e.getBoundingClientRect().width), allR = Math.max(...bx.map(b => b.r)), svgL = await p.$eval('#paper svg', e => e.getBoundingClientRect().left);
    T.check('branch: nothing is clipped on the right', allR <= svgL + svgW + 1);
    for (const lay of ['stack', 'grid']) { await layout(p, lay); const b2 = await boxes(p), e2 = await edges(p);
      T.check(`branch ${lay}: three panels, two arrows from the first, no overlap`, b2.length === 3 && e2.filter(e => e.e.startsWith(ids[0] + '>')).length === 2 && b2.every((a, i) => b2.every((c, j) => i >= j || a.r <= c.l + 1 || c.r <= a.l + 1 || a.b <= c.t + 1 || c.b <= a.t + 1)), JSON.stringify(b2));
      if (lay === 'grid') { const c = by[ids[2]] && b2.find(x => x.id === ids[2]), a = b2.find(x => x.id === ids[1]); T.check('branch grid: the second branch starts a new row', c && a && c.t >= a.b - 1, JSON.stringify(b2)); } }
    await layout(p, 'row');
    T.check('methods text names the branch parent', /\(from /.test(await h.methods()));
    /* the summary table still works */
    T.check('summary table renders', (await h.sumTable()).length >= 1);
    /* back to the default */
    await setFrom(p, h, ks[2], ''); await openWf(p);
    T.check('clearing Comes from returns to one row', (await edges(p)).length === 2 && (await boxes(p)).length === 3);
    T.check('no page errors', !errs.length, errs.join(' | ')); await close(); });

  await T.t('branches-cycle', async () => { const {p, errs, close} = await open(), h = H(p);
    const ks = await build(p, h, 'Cycle'); const ids = ks.map(k => k.slice(4));
    await setFrom(p, h, ks[2], ids[1]);   // third run comes from the second
    await h.step(ks[2]); await p.click('#ssActs [data-move="-1"]'); await p.waitForTimeout(600);   // now the third run sits above the second
    await h.step(ks[1]); const opts = await p.$$eval('#ssFrom option', o => o.map(x => x.value)); T.check('cycle: the moved step is offered', opts.includes(ids[2]), opts.join());
    await p.selectOption('#ssFrom', ids[2]); await p.waitForTimeout(500);
    T.check('cycle: refused with a message', (await h.toasts()).some(t => /cannot come from/.test(t)), (await h.toasts()).join('|'));
    T.check('cycle: the choice is put back', (await p.$eval('#ssFrom', s => s.value)) === '');
    await openWf(p); T.check('cycle: the figure still has three panels', (await boxes(p)).length === 3);
    T.check('no page errors', !errs.length, errs.join(' | ')); await close(); });

  await T.t('branches-save', async () => { const {p, errs, close} = await open(), h = H(p);
    const ks = await build(p, h, 'Saved'); const ids = ks.map(k => k.slice(4)); await setFrom(p, h, ks[2], ids[0]);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#projSave')]); const d = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    T.check('save: the link is in the project file', (d.runs || []).some(r => r.id === ids[2] && r.wfFrom === ids[0]));
    await close(); });

  await T.t('branches-legacy', async () => { const {p, errs, close} = await open(), h = H(p);
    await p.locator('#homeQuick').evaluate(e => e.click()); await p.setInputFiles('#projFile', require('path').join(__dirname, '..', 'data', 'legacy_project.json')); await p.waitForTimeout(2500);
    const tab = p.locator('#tl [data-step=figure]');
    if (await tab.count()) { await tab.click(); await p.waitForTimeout(700); const b = await boxes(p);
      T.check('legacy: panels in one row, in order', b.every((x, i) => i === 0 || (b[i - 1].r <= x.l + 1 && Math.abs(b[i - 1].t - x.t) < 3)), JSON.stringify(b)); T.check('legacy: one plain arrow between neighbours, no branch routes', (await edges(p)).length === Math.max(0, b.length - 1)); }
    else T.check('legacy: no workflow figure in this fixture (skipped)', true);
    T.check('no page errors', !errs.length, errs.join(' | ')); await close(); });
  const yieldCases = [
    {
      name: 'split allocation',
      setup: async (p, h, tl, ids) => {
        await setFrom(p, h, tl[2].k, ids[0]);
        await p.fill('#ssFromNote', 'fractions B9-B12'); await p.dispatchEvent('#ssFromNote', 'change'); await h.wait(300);
        await h.step(tl[1].k); await p.fill('#ssFromNote', 'fractions B5-B8'); await p.dispatchEvent('#ssFromNote', 'change'); await h.wait(300);

        await h.step(tl[1].k); await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=conc]'); await h.wait(400);
        await openFolds(p.locator('#btw-conc')); await p.fill('#btw-conc', '1.42'); await p.dispatchEvent('#btw-conc', 'change');
        await openFolds(p.locator('#btw-vOut')); await p.fill('#btw-vOut', '2.0'); await p.dispatchEvent('#btw-vOut', 'change'); await h.wait(400);

        await h.step(tl[2].k); await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=conc]'); await h.wait(400);
        await openFolds(p.locator('#btw-conc')); await p.fill('#btw-conc', '1.42'); await p.dispatchEvent('#btw-conc', 'change');
        await openFolds(p.locator('#btw-vOut')); await p.fill('#btw-vOut', '1.5'); await p.dispatchEvent('#btw-vOut', 'change'); await h.wait(400);
      },
      expectSvg: ['Final pool (C, Size exclusion): 2.84 mg', 'Final pool (E, Anion exchange): 2.13 mg'],
      expectMeth: [
        'The IMAC pool was split: fractions B5-B8 were applied to a Superdex 200 Increase 10/300 GL column (step 2, panel C) and fractions B9-B12 to a Q 6 mL column (step 3, panel E).',
        'After size exclusion, concentration left 2.84 mg',
        'After anion exchange, concentration left 2.13 mg'
      ],
      expectMethMissing: []
    },
    {
      name: 'recombination', // "recombination" means the yields end up in a single reporting or a single unified path, though UI represents it linearly
      setup: async (p, h, tl, ids) => {
        // Just linear SEC and AEX without wfFrom set (meaning linear recombination)
        await h.step(tl[1].k); await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=conc]'); await h.wait(400);
        await openFolds(p.locator('#btw-conc')); await p.fill('#btw-conc', '2.0'); await p.dispatchEvent('#btw-conc', 'change');
        await openFolds(p.locator('#btw-vOut')); await p.fill('#btw-vOut', '5.0'); await p.dispatchEvent('#btw-vOut', 'change'); await h.wait(400);
      },
      expectSvg: ['Final pool (E, Anion exchange):'], // AEX area determines final yield because no manual conc is given after AEX
      expectMeth: [],
      expectMethMissing: ['split']
    },
    {
      name: 'missing values',
      setup: async (p, h, tl, ids) => {
        await setFrom(p, h, tl[2].k, ids[0]); await h.wait(300);
        await h.step(tl[1].k); await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=conc]'); await h.wait(400);
        await openFolds(p.locator('#btw-conc')); await p.fill('#btw-conc', '1.0'); await p.dispatchEvent('#btw-conc', 'change');
        await openFolds(p.locator('#btw-vOut')); await p.fill('#btw-vOut', '2.0'); await p.dispatchEvent('#btw-vOut', 'change'); await h.wait(400);
        await h.step(tl[2].k); await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=conc]'); await h.wait(400);
        await openFolds(p.locator('#btw-conc')); await p.fill('#btw-conc', ''); await p.dispatchEvent('#btw-conc', 'change');
        await openFolds(p.locator('#btw-vOut')); await p.fill('#btw-vOut', '1.5'); await p.dispatchEvent('#btw-vOut', 'change'); await h.wait(400);
      },
      expectSvg: ['Final pool (C, Size exclusion): 2.00 mg', 'Final pool (E, Anion exchange): 1.28 mg'],
      expectMeth: [],
      expectMethMissing: []
    },
    {
      name: 'zero versus unknown',
      setup: async (p, h, tl, ids) => {
        await setFrom(p, h, tl[2].k, ids[0]); await h.wait(300);
        await h.step(tl[1].k); await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=conc]'); await h.wait(400);
        await openFolds(p.locator('#btw-conc')); await p.fill('#btw-conc', '0'); await p.dispatchEvent('#btw-conc', 'change');
        await openFolds(p.locator('#btw-vOut')); await p.fill('#btw-vOut', '2.0'); await p.dispatchEvent('#btw-vOut', 'change'); await h.wait(400);
        await h.step(tl[2].k); await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=conc]'); await h.wait(400);
        await openFolds(p.locator('#btw-conc')); await p.fill('#btw-conc', ''); await p.dispatchEvent('#btw-conc', 'change');
        await openFolds(p.locator('#btw-vOut')); await p.fill('#btw-vOut', '1.5'); await p.dispatchEvent('#btw-vOut', 'change'); await h.wait(400);
      },
      expectSvg: [
        'Final pool (C, Size exclusion): 0.00 mg His6-SUMO-standin, purity not measured by gel (from the A280 area)',
        'Final pool (E, Anion exchange): 1.28 mg His6-SUMO-standin, purity not measured by gel (from the A280 area)'
      ],
      expectMeth: [
        'After size exclusion, concentration left 0.00 mg (0.0 mg/mL in 2.0 mL).',
        'The Anion exchange pool held 1.28 mg',
        'Its purity was not measured by gel.'
      ],
      expectMethMissing: []
    }
  ];

  for (const c of yieldCases) {
    await T.t(`branches-yields-${c.name.replace(/\s+/g, '-')}`, async () => {
      const {p, errs, close} = await open(), h = H(p);
      const F = {gb: src('gb'), imac: src('his'), sec: path.join(DATA, 'science/sec_inject2.csv'), q: src('q')};

      await h.newProject(`Branch - ${c.name}`);
      await h.gb(F.gb);
      await h.addRun(F.imac); await h.pool('T1-T6');
      await h.addRun(F.sec); await h.suggest();
      await h.addRun(F.q); await h.suggest();

      const tl = (await h.timeline()).filter(x => x.k.startsWith('run:'));
      const ids = tl.map(x => x.k.slice(4));

      await openWf(p);
      await p.evaluate(() => {
        const el = document.getElementById('o-wfYield');
        if (el) { el.checked = true; el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); }
      });
      await h.wait(500);

      await c.setup(p, h, tl, ids);
      await openWf(p);

      const texts = (await h.svgTexts()).filter(t => /Final (pool|sample)/.test(t.t));
      for (const e of c.expectSvg) {
        const matched = texts.some(t => t.t.includes(e));
        T.check(`${c.name}: svg contains ${e}`, matched, texts.map(x => x.t).join(' | '));
      }
      const meth = await h.methods();
      for (const e of c.expectMeth) {
        T.check(`${c.name}: methods contains text`, meth.includes(e), meth);
      }
      for (const e of c.expectMethMissing) {
        T.check(`${c.name}: methods does not contain text`, !meth.includes(e), meth);
      }

      T.check('no page errors', !errs.length, errs.join(' | '));
      await close();
    });
  }


  await T.t('split-and-pool-yields', async () => {
    const {p, errs, close} = await open(), h = H(p);
    const F = {gb: src('gb'), imac: src('his'), sec: path.join(DATA, 'science/sec_inject2.csv'), q: src('q')};
    await h.newProject('Split and Pool Yields');
    await h.gb(F.gb);
    await h.addRun(F.imac);
    await h.pool('T1-T6');
    await h.addRun(F.sec);
    await h.suggest();
    await h.addRun(F.q);
    await h.suggest();
    const tl = (await h.timeline()).filter(x => x.k.startsWith('run:'));
    const ids = tl.map(x => x.k.slice(4));
    const setFrom = async (p, h, stepKey, value) => { await h.step(stepKey); await p.selectOption('#ssFrom', value); await p.waitForTimeout(500); };
    await setFrom(p, h, tl[2].k, ids[0]);
    await p.fill('#ssFromNote', 'fractions B9-B12');
    await p.dispatchEvent('#ssFromNote', 'change');
    await h.wait(300);
    await h.step(tl[1].k);
    await p.fill('#ssFromNote', 'fractions B5-B8');
    await p.dispatchEvent('#ssFromNote', 'change');
    await h.wait(300);
    await h.step(tl[2].k);
    await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep="man:batch"]'); await h.wait(400);
    await p.click('#tl [data-step=figure]'); await p.waitForTimeout(700);
    await p.evaluate(() => {
      const el = document.getElementById('o-wfYield');
      if (el) { el.checked = true; el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); }
    });
    await h.wait(500);
    const brTexts = (await h.svgTexts()).filter(t => /Final (pool|sample)/.test(t.t));
    T.check('split-pool: multiple final yield lines', brTexts.length > 0, brTexts.map(x => x.t).join(' | '));
    const meth = await h.methods();
    T.check('split-pool: methods text contains split', meth.includes('The IMAC pool was split: fractions B5-B8 were applied to a Superdex 200 Increase 10/300 GL column (step 2, panel C) and fractions B9-B12 to a Q 6 mL column (step 3, panel D).'), meth);
    T.check('no page errors', !errs.length, errs.join(' | ')); await close(); });

  await T.t('split-and-discard-yields', async () => {
    const {p, errs, close} = await open(), h = H(p);
    const F = {gb: src('gb'), imac: src('his'), sec: path.join(DATA, 'science/sec_inject2.csv'), q: src('q')};
    await h.newProject('Split and Discard Yields');
    await h.gb(F.gb);
    await h.addRun(F.imac);
    await h.pool('T1-T6');
    await h.addRun(F.sec);
    await h.suggest();
    await h.addRun(F.q);
    await h.suggest();
    const tl = (await h.timeline()).filter(x => x.k.startsWith('run:'));
    const ids = tl.map(x => x.k.slice(4));
    const setFrom = async (p, h, stepKey, value) => { await h.step(stepKey); await p.selectOption('#ssFrom', value); await p.waitForTimeout(500); };
    await setFrom(p, h, tl[2].k, ids[0]);
    await p.fill('#ssFromNote', 'fractions B9-B12');
    await p.dispatchEvent('#ssFromNote', 'change');
    await h.wait(300);
    await h.step(tl[1].k);
    await p.fill('#ssFromNote', 'fractions B5-B8');
    await p.dispatchEvent('#ssFromNote', 'change');
    await h.wait(300);
    await h.step(tl[2].k);
    await p.evaluate(id => { const el = document.getElementById('wf' + id); if (el && el.checked) el.click(); }, ids[2]);
    await h.wait(500);
    await p.click('#tl [data-step=figure]'); await p.waitForTimeout(700);
    await p.evaluate(() => {
      const el = document.getElementById('o-wfYield');
      if (el) { el.checked = true; el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); }
    });
    await h.wait(500);
    const brTexts = (await h.svgTexts()).filter(t => /Final (pool|sample)/.test(t.t));
    T.check('split-discard: one final yield line', brTexts.length === 1, brTexts.map(x => x.t).join(' | '));
    const meth = await h.methods();
    T.check('split-discard: methods text contains split', meth.includes('The IMAC pool was split: fractions B5-B8 were applied to a Superdex 200 Increase 10/300 GL column (step 2, panel C) and fractions B9-B12 were set aside.'), meth);
    T.check('no page errors', !errs.length, errs.join(' | ')); await close(); });

  /* #618: a branch end's yield against the amount where its branch splits off (here step 2), not only against step 1 */
  await T.t('branch-yield-from-split', async () => {
    const {p, errs, close} = await open(), h = H(p);
    await h.newProject('Branch yield'); await h.gb(src('gb'));
    await h.addRun(src('his')); await h.pool('T1-T6');
    await h.addRun(src('q')); await h.suggest();
    await h.addRun(path.join(DATA, 'science/sec_inject2.csv')); await h.suggest();
    await h.addRun(src('ortho')); await h.suggest();
    const tl = (await h.timeline()).filter(x => x.k.startsWith('run:')), ids = tl.map(x => x.k.slice(4));
    await setFrom(p, h, tl[3].k, ids[1]);   // the fourth run comes from the second, beside the third
    await openWf(p);
    const tb = await h.sumTable(), hd = tb[0] || [], yc = hd.indexOf('Yield (%)'), body = tb.slice(1).filter(r => /^\d+\./.test(r[0] || ''));
    const yl = body.map(r => parseFloat(r[yc]));
    T.check('branch yield: four run rows, the shared steps with yields', body.length === 4 && yl[0] > 0 && yl[1] > 0, JSON.stringify(tb));
    const notes = await p.$$eval('#sumNotes li', ls => ls.map(l => l.textContent)), ends = [3, 4].filter(k => yl[k - 1] > 0);
    T.check('branch yield: at least one branch end has a yield', ends.length > 0, 'yields ' + yl.join(', '));
    for (const k of ends) { const n = notes.find(t => t.startsWith(`Step ${k} `) && /branch yield/.test(t)), m = n && n.match(/: (\d+)% of step 2 /);
      /* the table's yields are whole percents: the branch yield must lie within what their rounding allows */
      const lo = 100*(yl[k - 1] - 0.5)/(yl[1] + 0.5) - 0.5, hi = 100*(yl[k - 1] + 0.5)/(yl[1] - 0.5) + 0.5;
      T.check(`branch yield: step ${k} is stated against step 2, where the branch splits`, !!m && +m[1] >= lo && +m[1] <= hi, (n || 'no note') + ' | yields ' + yl.join(', ')); }
    T.check('branch yield: no note for steps on the shared path', !notes.some(t => /^Step [12] /.test(t) && /branch yield/.test(t)), notes.join(' | '));
    T.check('no page errors', !errs.length, errs.join(' | ')); await close(); });

  await T.t('branch-cleavage-ancestor-form', async () => {
    const {p, errs, close} = await open(), h = H(p);
    await h.newProject('Branch cleavage form'); await h.gb(src('gb'));
    await h.addRun(src('his')); await h.pool('T1-T6');
    await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=cleave]'); await h.wait(400);
    await h.addRun(src('ortho')); await h.suggest();
    await h.addRun(path.join(DATA, 'science/sec_inject2.csv')); await h.suggest();
    const tl = (await h.timeline()).filter(x => x.k.startsWith('run:')), ids = tl.map(x => x.k.slice(4));
    await setFrom(p, h, tl[2].k, ids[0]); // step 3 (SEC) branches directly from step 1 (IMAC), bypassing cleavage
    await openWf(p);
    await p.evaluate(() => {
      const el = document.getElementById('o-wfYield');
      if (el && !el.checked) { el.checked = true; el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); }
    });
    await h.wait(500);
    const tb = await h.sumTable(), hd = tb[0] || [], fc = hd.indexOf('Form'), mc = hd.indexOf('Protein (mg)');
    const body = tb.slice(1).filter(r => /^\d+\./.test(r[0] || ''));
    T.check('branch cleavage: Form column present with 3 run rows', fc >= 0 && body.length === 3, JSON.stringify(tb));
    T.check('branch cleavage: IMAC is tagged, Reverse IMAC is cleaved, uncleaved SEC branch stays tagged',
      body.length === 3 && body[0][fc] === 'tagged' && body[1][fc] === 'cleaved' && body[2][fc] === 'tagged', JSON.stringify(body));
    const nc = hd.indexOf('Protein (nmol)');
    T.check('branch cleavage: uncleaved SEC branch uses tagged extinction coefficient and MW (0.19 mg, 2.95 nmol; not cleaved 0.25 mg, 5.04 nmol)',
      mc >= 0 && nc >= 0 && body.length === 3 && Math.abs(parseFloat(String(body[2][mc]).replace(/[^0-9.]/g, '')) - 0.19) <= 0.01 && Math.abs(parseFloat(body[2][nc]) - 2.95) <= 0.05, JSON.stringify(body));
    const finals = (await h.svgTexts()).filter(t => /Final (pool|sample)/.test(t.t)).map(x => x.t);
    T.check('branch cleavage: figure yield line names His6-SUMO-standin on uncleaved SEC branch',
      finals.some(t => /Size exclusion/.test(t) && /His6-SUMO-standin/.test(t)), finals.join(' | '));
    T.check('no page errors', !errs.length, errs.join(' | ')); await close(); });

  // #1582: side-branched manual step between IMAC/cleavage and SEC keeps SEC on the cleaved trunk, and nc:<id> parents resolve in wfList
  await T.t('side-branch-manual-trunk-cleavage', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      await h.newProject('Side-branch manual trunk'); await h.gb(src('gb'));
      await h.addRun(src('his')); await h.pool('T1-T6');
      await h.addConc(null, 2.0);
      await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=cleave]'); await h.wait(400);
      await h.addRun(path.join(DATA, 'science/sec_inject2.csv')); await h.suggest();
      await h.addRun(src('q')); await h.suggest();
      const runsTl = (await h.timeline()).filter(x => x.k.startsWith('run:'));
      const ids = runsTl.map(x => x.k.slice(4));
      // Insert a side-branched manual step after cleavage (between cleavage and SEC), coming from IMAC
      await h.step('cleave');
      await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep="man:batch"]'); await h.wait(400);
      const manStep = (await h.timeline()).find(x => x.k.startsWith('man:'));
      const manId = manStep.k.slice(4);
      await p.selectOption('#man-after', 'cleave'); await h.wait(300);
      await setFrom(p, h, manStep.k, ids[0]);
      // Also branch Q from the Concentrated step after IMAC (nc:<imacId>) to verify nc:<id> resolution
      await setFrom(p, h, runsTl[2].k, 'nc:' + ids[0]);
      await openWf(p);
      const ed = await edges(p);
      T.check('side-branch manual: SEC follows cleavage on main trunk, not the side-branched manual step',
        ed.some(e => e.e === `cleave>${ids[1]}`) && !ed.some(e => e.e === `${manId}>${ids[1]}`), JSON.stringify(ed));
      const tb = await h.sumTable(), hd = tb[0] || [], fc = hd.indexOf('Form');
      const body = tb.slice(1).filter(r => /^\d+\./.test(r[0] || ''));
      T.check('side-branch manual: SEC inherits cleaved form on main trunk',
        fc >= 0 && body.length === 3 && body[1][fc] === 'cleaved', JSON.stringify(body));
      T.check('side-branch manual: Q branching from nc:<IMAC> resolves to uncleaved tagged form',
        fc >= 0 && body.length === 3 && body[2][fc] === 'tagged', JSON.stringify(body));
      T.check('no page errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  /* #1538: manual purification steps on a parallel branch compute Step yield (%) against their parent step, not preceding sibling */
  await T.t('manual_step_branch_yield', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      await h.newProject('Branch manual step yield');
      await h.gb(src('gb'));
      await h.addRun(src('his')); await h.pool('T1-T6');
      await h.addRun(path.join(DATA, 'science/sec_inject2.csv')); await h.suggest();
      const runsTl = (await h.timeline()).filter(x => x.k.startsWith('run:'));
      await h.step(runsTl[1].k);
      await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep="man:batch"]'); await h.wait(400);
      await p.selectOption('#ssFrom', runsTl[0].k.slice(4)); await h.wait(300);
      await p.fill('#man-vol', '1.0'); await p.dispatchEvent('#man-vol', 'change');
      await p.fill('#man-conc', '1.765'); await p.dispatchEvent('#man-conc', 'change'); await h.wait(400);
      await h.step('figure'); await h.wait(400);
      const tb = await h.sumTable(), hd = tb[0] || [];
      const syc = hd.indexOf('Step yield (%)'), ylc = hd.indexOf('Yield (%)');
      const manRow = tb.slice(1).find(r => /Batch binding/.test(r[0] || ''));
      T.check('manual row rendered in summary table', !!manRow && syc >= 0 && ylc >= 0, JSON.stringify(tb));
      T.check('manual branch step yield is 50% of IMAC parent (not >800% of sibling SEC)', !!manRow && Math.abs(parseFloat(manRow[syc]) - 50) <= 1 && Math.abs(parseFloat(manRow[ylc]) - 50) <= 1, JSON.stringify(manRow));
      const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('#sumCsv')]);
      const csvMan = fs.readFileSync(await dl.path(), 'utf8').split(/\r?\n/).find(l => /Batch binding/.test(l)) || '';
      T.check('summary CSV manual step yield matches 50.0%', /,50\.0,50\.0,/.test(csvMan), csvMan);
      T.check('manual branch: no page errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  /* #1540: unverified-yield warnings (y.odd) in branched workflow captions and Methods text name that branch's offending step */
  await T.t('branch_scoped_odd_yield_warning', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      await h.newProject('Branch odd yield');
      await h.gb(src('gb'));
      await h.addRun(path.join(DATA, 'science/sec_inject2.csv')); await h.suggest();
      await h.addRun(src('q')); await h.suggest();
      await h.addRun(src('his')); await h.pool('T1-T6');
      const tl = (await h.timeline()).filter(x => x.k.startsWith('run:'));
      await h.step(tl[2].k);
      await p.selectOption('#ssFrom', tl[0].k.slice(4)); await h.wait(400);
      await h.step('figure');
      await p.evaluate(() => {
        const el = document.getElementById('o-wfYield');
        if (el && !el.checked) { el.checked = true; el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); }
      });
      await h.wait(400);
      const res = (await h.methods()).split('Results: ')[1] || '';
      const aexLine = (res.split('The Anion exchange pool held')[1] || '').split('The IMAC pool held')[0];
      const imacLine = res.split('The IMAC pool held')[1] || '';
      T.check('Branch A (Anion exchange) Methods warning names anion exchange step', /This amount is unverified, because the anion exchange step yield/i.test(aexLine), aexLine || res);
      T.check('Branch B (IMAC) Methods warning names IMAC step (not Branch A anion exchange)', /This amount is unverified, because the imac step yield/i.test(imacLine) && !/anion exchange/i.test(imacLine), imacLine || res);
      const svgAll = (await h.svgTexts()).map(x => x.t).join(' ');
      const imacCap = (svgAll.split(/Final pool \([^)]*IMAC\):/)[1] || '').split(/Final pool/)[0];
      T.check('Branch B (IMAC) SVG yield caption names imac step yield (not anion exchange)', /imac step yield/i.test(imacCap) && !/anion exchange/i.test(imacCap), imacCap || svgAll);
      T.check('odd yield: no page errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  /* #1921: with a construct, the steps above the runs form a band, and its arrow into the first column is a straight drop
     when the band spans the point it lands on. It used to turn twice (down, across, down) in a figure nobody had touched.
     Read from the saved SVG: the downward arrowhead, then the shaft that ends at it. */
  await T.t('band-arrow-straight', async () => { const {p, errs, close} = await open(), h = H(p);
    try {
      await h.newProject('Band arrow'); await h.gb(src('gb')); for (const k of ['his', 'ortho', 'q']) await h.addRun(src(k));
      await openWf(p); await layout(p, 'row');
      const shaftOf = svg => p.evaluate(t => { const d = new DOMParser().parseFromString(t, 'image/svg+xml'), num = s => s.match(/-?\d+(?:\.\d+)?/g).map(Number);
        const heads = [...d.querySelectorAll('path')].map(e => e.getAttribute('d') || '').filter(x => /^M[\d.\s-]+L[\d.\s-]+L[\d.\s-]+Z$/.test(x)).map(num)
          .filter(v => Math.abs(v[3] - (v[1] - 5)) < 0.05 && Math.abs(v[5] - (v[1] - 5)) < 0.05 && Math.abs(v[2] - (v[0] - 2.6)) < 0.05); // pointing down
        const out = heads.map(([x, y]) => { const sh = [...d.querySelectorAll('path')].map(e => e.getAttribute('d') || '').find(x2 => { const m = x2.match(/V(-?[\d.]+)$/); return m && Math.abs(+m[1] - (y - 5)) < 0.05; });
          return {x, y, d: sh || ''}; });
        return out; }, svg);
      const a = (await shaftOf(await h.exportSvg())).filter(q => q.d);
      T.check('band-arrow: found in the saved figure', a.length === 1, JSON.stringify(a));
      T.check('band-arrow: straight drop by default', a.length === 1 && !/H/.test(a[0].d) && (a[0].d.match(/V/g) || []).length === 1, JSON.stringify(a));
      /* moved: the Construct panel dragged right no longer covers the point the arrow lands on, so the arrow turns; Reset position straightens it again */
      const P = (await boxes(p))[0]; await p.mouse.click(P.l + 30, P.t + 20); await h.wait(250);
      await p.mouse.move(P.l + 30, P.t + 20); await p.mouse.down(); await p.mouse.move(P.l + 40, P.t + 20, {steps: 3}); await p.mouse.move(P.l + 110, P.t + 20, {steps: 6}); await p.mouse.up(); await h.wait(400);
      const b = (await shaftOf(await h.exportSvg())).filter(q => q.d);
      T.check('band-arrow: turns once the band panel is moved off it', b.length === 1 && /H/.test(b[0].d), JSON.stringify({before: a, after: b}));
      const rs = p.locator('#wfTool [data-wf=reset]'); if (!(await rs.isVisible().catch(() => false))) { await p.mouse.click(P.l + 110, P.t + 20); await h.wait(250); }
      await rs.click(); await h.wait(400);
      const c = (await shaftOf(await h.exportSvg())).filter(q => q.d);
      T.check('band-arrow: straight again after Reset position', c.length === 1 && !/H/.test(c[0].d), JSON.stringify(c));
      T.check('band-arrow: no page errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  /* #2022: IMAC, then SEC on a minutes axis with no flow (no UV mass), then a measured Concentrated step: the final pool and the yield line use the
     concentrated amount, not the earlier IMAC pool */
  await T.t('final-pool-from-concentrated-step', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    const set = async (sel, val) => { await p.evaluate(([s, v]) => { const el = document.querySelector(s); if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); }, [sel, val]); await h.wait(250); };
    try {
      await h.newProject('Final from concentrate'); await h.gb(src('gb')); await h.addRun(src('his')); await h.suggest(); await h.addRun(src('s200')); await h.suggest(); await h.addConc(src('nd'), 0.5);
      await set('#o-wfYield', true); await h.step('figure'); await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(600);
      const m = await h.methods(), res = m.slice(m.indexOf('Results')), left = (res.match(/concentration left ([\d.]+) mg/) || [])[1];
      const line = (await h.svgTexts()).map(x => x.t.replace(/\u00a0/g, ' ')).find(t => /^Final (pool|sample)/.test(t)) || '';
      T.check('final-from-conc: Results give no earlier pool as the final pool', !!left && !/The final pool held/.test(res), res);
      T.check('final-from-conc: yield line names the concentrated amount', !!left && line.includes(`${left} mg`) && !/IMAC/.test(line) && /NanoDrop/.test(line), JSON.stringify({left, line}));
      T.check('final-from-conc: no page errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  /* #2322: when one pooled parent feeds multiple parallel branches, each child's Step yield (%) compares against the shared parent amount
     rather than a per-branch loaded amount; flag those Step yield cells with a tooltip and an explanatory item in #sumNotes without changing
     any reported yield numbers, CSV values or project JSON. */
  await T.t('unallocated-parallel-branch-step-yields', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000);
    const parseCsvLine = line => { const out = []; let cur = '', q = false; for (let i = 0; i < line.length; i++) { const ch = line[i]; if (q) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') q = false; else cur += ch; } else if (ch === '"') q = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
    try {
      await h.newProject('Parallel branch step yields');
      await h.gb(src('gb'));
      await h.addRun(src('his')); await h.pool('T1-T6');
      await h.addRun(path.join(DATA, 'science/sec_inject2.csv')); await h.suggest();
      await h.addRun(src('q')); await h.suggest();
      const tl = (await h.timeline()).filter(x => x.k.startsWith('run:')), ids = tl.map(x => x.k.slice(4));
      await setFrom(p, h, tl[1].k, ids[0]);
      await setFrom(p, h, tl[2].k, ids[0]);
      await openWf(p);

      const info = await p.evaluate(() => {
        const tb = document.getElementById('sumTable');
        const trs = tb ? [...tb.querySelectorAll('tr')] : [];
        const hd = trs[0] ? [...trs[0].cells].map(c => c.textContent.trim()) : [];
        const syc = hd.indexOf('Step yield (%)'), yc = hd.indexOf('Yield (%)');
        const runRows = trs.slice(1).filter(tr => tr.cells[0] && /^\d+\./.test(tr.cells[0].textContent.trim())).map(tr => {
          const sy = syc >= 0 ? tr.cells[syc] : null, yl = yc >= 0 ? tr.cells[yc] : null;
          return {
            step: tr.cells[0].textContent.trim(),
            yld: yl ? yl.textContent.trim() : '',
            yldColor: yl ? getComputedStyle(yl).color : '',
            stepY: sy ? sy.textContent.trim() : '',
            stepYTitle: sy ? (sy.getAttribute('title') || '') : '',
            stepYColor: sy ? getComputedStyle(sy).color : '',
            stepYWeight: sy ? getComputedStyle(sy).fontWeight : '',
            stepYWarn: sy ? sy.classList.contains('warnc') : false
          };
        });
        const nEl = document.getElementById('sumNotes');
        const notes = nEl ? [...nEl.querySelectorAll('li')].map(li => li.textContent.trim()) : [];
        return {syc, yc, runRows, notesHidden: !nEl || nEl.hidden, notes};
      });

      const [r1, r2, r3] = info.runRows;
      T.check('parallel-branch: three run rows with numeric Step yield (%) on both children',
        info.syc >= 0 && info.runRows.length === 3 && /^\d+$/.test(r2.stepY) && /^\d+$/.test(r3.stepY), JSON.stringify(info.runRows));
      T.check('parallel-branch: child Step yield (%) values preserve existing full-parent calculations',
        r2 && r3 && Math.abs(parseFloat(r2.stepY) - 5) <= 1 && Math.abs(parseFloat(r3.stepY) - 36) <= 1, JSON.stringify(info.runRows));
      const tipOk = t => /unverified/i.test(t) && /parallel[- ]branch/i.test(t) && /shared|full/i.test(t) && /per-branch loaded/i.test(t);
      T.check('parallel-branch: both child Step yield cells are visibly flagged with warning style',
        !!r2 && !!r3 && r2.stepYWarn && r3.stepYWarn && r3.stepYColor !== r1.yldColor, JSON.stringify({r1, r2, r3}));
      T.check('parallel-branch: child 1 Step yield cell has parallel-branch tooltip',
        !!r2 && tipOk(r2.stepYTitle), JSON.stringify(r2));
      T.check('parallel-branch: child 2 Step yield cell has parallel-branch tooltip',
        !!r3 && tipOk(r3.stepYTitle), JSON.stringify(r3));
      T.check('parallel-branch: source row Step yield cell has no parallel-branch tooltip',
        !!r1 && !/parallel[- ]branch/i.test(r1.stepYTitle), JSON.stringify(r1));

      const parNote = info.notes.find(t => /parallel branch/i.test(t) && /unverified/i.test(t) && /shared|full/i.test(t) && /per-branch loaded/i.test(t));
      T.check('parallel-branch: #sumNotes is visible and explains shared-parent Step yield comparison naming source and both children',
        !info.notesHidden && !!parNote && /step 1|IMAC/i.test(parNote) && /step 2|Size exclusion/i.test(parNote) && /step 3|Anion exchange/i.test(parNote), JSON.stringify({notesHidden: info.notesHidden, notes: info.notes}));
      const brNotes = info.notes.filter(t => /branch yield/i.test(t));
      T.check('parallel-branch: legacy branch-end branch yield notes still coexist in #sumNotes',
        brNotes.length >= 2 && brNotes.some(t => /^Step 2 /.test(t)) && brNotes.some(t => /^Step 3 /.test(t)), JSON.stringify(info.notes));

      const [csvDl] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('#sumCsv')]);
      const csvLines = fs.readFileSync(await csvDl.path(), 'utf8').trim().split(/\r?\n/).map(parseCsvLine);
      const csvHd = csvLines[0] || [], csvSyIdx = csvHd.indexOf('Step yield (%)');
      const csvR2 = csvLines.find(r => r[0] === '2'), csvR3 = csvLines.find(r => r[0] === '3');
      T.check('parallel-branch: CSV Step yield (%) values match existing displayed values',
        csvSyIdx >= 0 && !!csvR2 && !!csvR3 && Math.abs(parseFloat(csvR2[csvSyIdx]) - parseFloat(r2.stepY)) <= 0.6 && Math.abs(parseFloat(csvR3[csvSyIdx]) - parseFloat(r3.stepY)) <= 0.6,
        JSON.stringify({csvSyIdx, csvR2: csvR2 && csvR2[csvSyIdx], csvR3: csvR3 && csvR3[csvSyIdx], disp: [r2 && r2.stepY, r3 && r3.stepY]}));

      const [projDl] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('#projSave')]);
      const projText = fs.readFileSync(await projDl.path(), 'utf8');
      const proj = JSON.parse(projText);
      const pRuns = proj.runs || [];
      const pr0 = pRuns.find(r => r.id === ids[0]), pr1 = pRuns.find(r => r.id === ids[1]), pr2 = pRuns.find(r => r.id === ids[2]);
      T.check('parallel-branch: project JSON keeps only expected wfFrom links and adds no allocation field',
        !!pr0 && !pr0.wfFrom && !!pr1 && pr1.wfFrom === ids[0] && !!pr2 && pr2.wfFrom === ids[0] && !/"(?:parFrom|parSplit|branchAlloc|branchLoad|alloc(?:ation)?|unallocBranch)"\s*:/.test(projText),
        JSON.stringify(pRuns.map(r => ({id: r.id, wfFrom: r.wfFrom, keys: Object.keys(r)}))));

      T.check('parallel-branch: no page errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done(); })();
