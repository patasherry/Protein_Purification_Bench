const {open, H, suite, path, DATA, fs} = require('../lib/harness');

const num = s => {
  const m = String(s == null ? '' : s).replace(/[≈~,]/g, '').match(/-?\d+(\.\d+)?/);
  return m ? +m[0] : null;
};

(async () => {
  const T = suite('1785_sec_cleavage_byproducts');
  const {p, errs, close} = await open(), h = H(p);
  p.on('dialog', d => d.accept());

  const openFolds = loc => loc.evaluate(e => {
    let d = e.closest('details');
    while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
  });

  await T.t('sec_cleavage_aware_monomer_mass', async () => {
    await h.newProject('Cleavage-Aware SEC');

    // Load a tagged construct GenBank file (His6-SUMO fusion: ~28.2 kDa tagged, ~15.2 kDa cleaved)
    await h.gb(path.join(DATA, 'standins/sumo_fusion_test.gb'));
    await h.wait(800);

    // Prepare two synthetic SEC runs from sec_inject2.csv (peaks at Ve = 12 mL and 15 mL)
    const secCsv = fs.readFileSync(path.join(DATA, 'science/sec_inject2.csv'));
    await p.click('#tl [data-addmenu]');
    await p.click('#tl [data-addstep=run]');
    await p.setInputFiles('#file', [
      {name: 'pre_cleave_sec.csv', mimeType: 'text/csv', buffer: secCsv},
      {name: 'post_cleave_sec.csv', mimeType: 'text/csv', buffer: secCsv}
    ]);
    await h.wait(1500);

    const runSteps = (await h.timeline()).filter(x => /^run:/.test(x.k));
    T.check('two_sec_runs_loaded', runSteps.length === 2, `got ${runSteps.length} runs`);
    if (runSteps.length !== 2) return;

    // Add a protease cleavage step after the first SEC run
    await h.step(runSteps[0].k);
    await h.wait(300);
    await p.click('#tl [data-addmenu]');
    await p.click('#tl [data-addstep=cleave]');
    await h.wait(500);

    // Ensure cleaveAfter points to the first run
    const preRunId = runSteps[0].k.replace(/^run:/, '');
    await p.locator('#pr-cleaveAfter').selectOption(preRunId);
    await p.locator('#pr-cleaveAfter').dispatchEvent('change');
    await h.wait(400);

    // Configure SEC calibration on the first SEC run (V0=8, Vt=24, 100 kDa @ 12 mL, 10 kDa @ 16 mL)
    await h.step(runSteps[0].k);
    await h.wait(400);
    await p.click('#moreBtn').catch(() => {});
    const stdsChk = p.locator('#o-secStds');
    await openFolds(stdsChk);
    if (!(await stdsChk.isChecked())) {
      await stdsChk.check({force: true});
      await h.wait(300);
    }
    await p.locator('#sec-v0').fill('8'); await p.locator('#sec-v0').dispatchEvent('change');
    await p.locator('#sec-vt').fill('24'); await p.locator('#sec-vt').dispatchEvent('change');
    while (await p.locator('#secStdList .krow').count() < 2) {
      await p.click('#sec-addStd');
      await h.wait(150);
    }
    await p.locator('#ss-n0').fill('Std1'); await p.locator('#ss-k0').fill('100'); await p.locator('#ss-v0').fill('12');
    await p.locator('#ss-n0').dispatchEvent('change'); await p.locator('#ss-k0').dispatchEvent('change'); await p.locator('#ss-v0').dispatchEvent('change');
    await p.locator('#ss-n1').fill('Std2'); await p.locator('#ss-k1').fill('10'); await p.locator('#ss-v1').fill('16');
    await p.locator('#ss-n1').dispatchEvent('change'); await p.locator('#ss-k1').dispatchEvent('change'); await p.locator('#ss-v1').dispatchEvent('change');
    await h.wait(400);

    const getRatioAtVe = async targetVe => {
      const pt = await h.peakTable();
      const head = pt[0] || [];
      const veCol = head.findIndex(c => /^Ve|Center|Elution/i.test(c));
      const olCol = head.findIndex(c => /× monomer/i.test(c));
      if (veCol < 0 || olCol < 0) return {veCol, olCol, ratio: null, head};
      const row = pt.slice(1).find(r => T.near(num(r[veCol]), targetVe, 0.2));
      return {veCol, olCol, ratio: row ? num(row[olCol]) : null, cell: row ? row[olCol] : null};
    };

    // Integrate pre-cleavage SEC run and check oligomer ratio (100 kDa / 28.2 kDa ≈ 3.5x)
    await p.click('#intAuto').catch(() => {});
    await h.wait(500);
    const preRes = await getRatioAtVe(12);
    T.check('pre_cleavage_uses_fusion_mass', preRes.ratio != null && T.near(preRes.ratio, 100 / 28.2, 0.25),
      `pre-cleavage 12 mL peak: expected ~3.5x (100 / 28.2 kDa), got ${JSON.stringify(preRes)}`);

    // Integrate post-cleavage SEC run and check oligomer ratio (100 kDa / 15.2 kDa ≈ 6.6x)
    await h.step(runSteps[1].k);
    await h.wait(400);
    await p.click('#intAuto').catch(() => {});
    await h.wait(500);
    const postRes = await getRatioAtVe(12);
    T.check('post_cleavage_uses_cut_mass', postRes.ratio != null && T.near(postRes.ratio, 100 / 15.2, 0.35),
      `post-cleavage 12 mL peak: expected ~6.6x (100 / 15.2 kDa), got ${JSON.stringify(postRes)}`);

    // Explicit user override in #o-secMono overrides both pre- and post-cleavage runs (100 kDa / 50 kDa = 2.0x)
    const monoInp = p.locator('#o-secMono');
    await openFolds(monoInp);
    await monoInp.fill('50');
    await monoInp.dispatchEvent('input');
    await monoInp.dispatchEvent('change');
    await h.wait(400);
    const postOverride = await getRatioAtVe(12);
    T.check('override_post_cleavage_uses_secMono', postOverride.ratio != null && T.near(postOverride.ratio, 2.0, 0.15),
      `post-cleavage with secMono=50: expected 2.0x, got ${JSON.stringify(postOverride)}`);

    await h.step(runSteps[0].k);
    await h.wait(400);
    const preOverride = await getRatioAtVe(12);
    T.check('override_pre_cleavage_uses_secMono', preOverride.ratio != null && T.near(preOverride.ratio, 2.0, 0.15),
      `pre-cleavage with secMono=50: expected 2.0x, got ${JSON.stringify(preOverride)}`);

    // Clearing #o-secMono restores cleavage-aware construct mass
    await openFolds(monoInp);
    await monoInp.fill('');
    await monoInp.dispatchEvent('input');
    await monoInp.dispatchEvent('change');
    await h.wait(400);
    const preRestored = await getRatioAtVe(12);
    T.check('cleared_override_restores_fusion_mass', preRestored.ratio != null && T.near(preRestored.ratio, 100 / 28.2, 0.25),
      `pre-cleavage after clearing secMono: expected ~3.5x, got ${JSON.stringify(preRestored)}`);
  });

  const makeSecCsv = peaks => {
    const rows = ['Chrom.1,,Chrom.1,', 'UV 1_280,,Fraction,', 'ml,mAU,ml,Fraction'];
    for (let i = 0; i <= 2400; i++) {
      const x = i * 0.01;
      let y = 0;
      for (const [mu, amp, sig] of peaks) y += amp * Math.exp(-0.5 * ((x - mu) / sig) ** 2);
      rows.push(`${x.toFixed(2)},${y.toFixed(3)},,`);
    }
    return Buffer.from(rows.join('\n'));
  };

  await T.t('sec_cleavage_byproduct_annotations_and_toggle', async () => {
    const {p: p2, errs: errs2, close: close2} = await open(), h2 = H(p2);
    p2.on('dialog', d => d.accept());
    const openFolds2 = loc => loc.evaluate(e => {
      let d = e.closest('details');
      while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
    });
    try {
      await h2.newProject('Cleavage Byproducts & Toggle');
      await h2.gb(path.join(DATA, 'standins/sumo_fusion_test.gb'));
      await h2.wait(800);

      // Calibration: V0=8, Vt=24, 100 kDa @ 11.0 mL, 10 kDa @ 21.0 mL => Ve = 31 - 10*log10(MW)
      // Peaks: 75 kDa (12.25 mL, unrelated), 28.5 kDa (16.45 mL, uncut precursor ~28.2),
      //        15.2 kDa (19.18 mL, cleaved target ~15.2), 12.8 kDa (19.93 mL, cleaved SUMO tag ~13.0)
      const buf = makeSecCsv([
        [12.25, 80, 0.16],
        [16.45, 110, 0.16],
        [19.18, 180, 0.13],
        [19.93, 95, 0.13]
      ]);
      await p2.click('#tl [data-addmenu]');
      await p2.click('#tl [data-addstep=run]');
      await p2.setInputFiles('#file', [
        {name: 'sec_Superdex_200_pre_cleave.csv', mimeType: 'text/csv', buffer: buf},
        {name: 'sec_Superdex_200_post_cleave.csv', mimeType: 'text/csv', buffer: buf}
      ]);
      await h2.wait(1500);

      const runSteps = (await h2.timeline()).filter(x => /^run:/.test(x.k));
      T.check('bp_two_runs_loaded', runSteps.length === 2, `got ${runSteps.length}`);
      if (runSteps.length !== 2) return;

      // Add cleavage step after first SEC run
      await h2.step(runSteps[0].k);
      await h2.wait(300);
      await p2.click('#tl [data-addmenu]');
      await p2.click('#tl [data-addstep=cleave]');
      await h2.wait(500);
      const preRunId = runSteps[0].k.replace(/^run:/, '');
      await p2.locator('#pr-cleaveAfter').selectOption(preRunId);
      await p2.locator('#pr-cleaveAfter').dispatchEvent('change');
      await h2.wait(350);

      // Configure SEC standards on first run
      await h2.step(runSteps[0].k);
      await h2.wait(350);
      await p2.click('#moreBtn').catch(() => {});
      const stdsChk = p2.locator('#o-secStds');
      await openFolds2(stdsChk);
      if (!(await stdsChk.isChecked())) { await stdsChk.check({force: true}); await h2.wait(250); }
      await p2.locator('#sec-v0').fill('8'); await p2.locator('#sec-v0').dispatchEvent('change');
      await p2.locator('#sec-vt').fill('24'); await p2.locator('#sec-vt').dispatchEvent('change');
      while (await p2.locator('#secStdList .krow').count() < 2) { await p2.click('#sec-addStd'); await h2.wait(120); }
      await p2.locator('#ss-n0').fill('Std1'); await p2.locator('#ss-k0').fill('100'); await p2.locator('#ss-v0').fill('11');
      await p2.locator('#ss-n0').dispatchEvent('change'); await p2.locator('#ss-k0').dispatchEvent('change'); await p2.locator('#ss-v0').dispatchEvent('change');
      await p2.locator('#ss-n1').fill('Std2'); await p2.locator('#ss-k1').fill('10'); await p2.locator('#ss-v1').fill('21');
      await p2.locator('#ss-n1').dispatchEvent('change'); await p2.locator('#ss-k1').dispatchEvent('change'); await p2.locator('#ss-v1').dispatchEvent('change');
      await h2.wait(350);

      // Integrate pre-cleavage run: must NOT have post-cleavage byproduct annotations
      await p2.click('#intAuto');
      await h2.wait(500);
      const prePt = await h2.peakTable();
      const preText = prePt.flat().join(' | ');
      T.check('pre_cleavage_no_byproduct_annotations', !/Cleaved tag|Uncut precursor/i.test(preText), preText.slice(0, 300));

      // Switch to post-cleavage run and integrate
      await h2.step(runSteps[1].k);
      await h2.wait(400);
      await p2.click('#intAuto');
      await h2.wait(500);

      const postPt = await h2.peakTable();
      const head = postPt[0] || [];
      const veCol = head.findIndex(c => /^Ve|Center|Elution/i.test(c));
      const mwCol = head.findIndex(c => /^Apparent mass|Apparent MW/i.test(c));
      const olCol = head.findIndex(c => /× monomer/i.test(c));
      const rowAt = targetVe => postPt.slice(1).find(r => T.near(num(r[veCol]), targetVe, 0.2));

      const r75 = rowAt(12.25), rPre = rowAt(16.45), rTgt = rowAt(19.18), rTag = rowAt(19.93);
      T.check('post_cleavage_uncut_precursor_table',
        !!rPre && /Uncut precursor/i.test(rPre[mwCol]) && /28\.6/.test(rPre[mwCol]),
        `rPre=${JSON.stringify(rPre)}`);
      T.check('post_cleavage_cleaved_tag_table',
        !!rTag && /Cleaved tag/i.test(rTag[mwCol]) && /13(?:\.0)?/.test(rTag[mwCol]),
        `rTag=${JSON.stringify(rTag)}`);
      T.check('post_cleavage_target_not_mislabeled',
        !!rTgt && !/Cleaved tag|Uncut precursor|protease/i.test(rTgt[mwCol]),
        `rTgt=${JSON.stringify(rTgt)}`);
      T.check('post_cleavage_outside_15pct_not_labeled',
        !!r75 && !/Cleaved tag|Uncut precursor|protease/i.test(r75[mwCol]),
        `r75=${JSON.stringify(r75)}`);

      // Check exported SVG figure callouts contain annotations and theoretical masses without clipping or overlaps
      const svg = await h2.exportSvg();
      const boxes = await h2.svgBoxes(svg);
      const figTxt = boxes.texts.map(x => x.t).join(' | ');
      T.check('post_cleavage_figure_callout_uncut',
        /Uncut precursor/i.test(figTxt) && /28\.6/.test(figTxt),
        figTxt);
      T.check('post_cleavage_figure_callout_tag',
        /Cleaved tag/i.test(figTxt) && /13(?:\.0)?/.test(figTxt),
        figTxt);
      T.check('post_cleavage_figure_no_clipped_text',
        boxes.clipped.length === 0,
        'clipped: ' + boxes.clipped.join(' | '));
      const ovs = [];
      for (let i = 0; i < boxes.texts.length; i++) {
        for (let j = i + 1; j < boxes.texts.length; j++) {
          const a = boxes.texts[i], b = boxes.texts[j];
          const iw = Math.min(a.right, b.right) - Math.max(a.x, b.x);
          const ih = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
          if (iw > 1 && ih > 1) ovs.push(`${a.t.trim()} × ${b.t.trim()}`);
        }
      }
      T.check('post_cleavage_figure_no_text_overlaps', ovs.length === 0, ovs.join('; '));

      // Subtle toggle in SEC panel: default checked (construct-aware ON); unchecking overrides
      const autoChk = p2.locator('#o-secAutoMono');
      const hasAuto = (await autoChk.count()) === 1;
      if (hasAuto) await openFolds2(autoChk);
      T.check('sec_auto_toggle_default_checked', hasAuto && (await autoChk.isChecked()), 'construct-aware toggle present and checked by default');

      if (hasAuto) {
        await autoChk.uncheck({force: true});
        await h2.wait(400);
        const offPt = await h2.peakTable();
        const offText = offPt.flat().join(' | ');
        T.check('sec_auto_toggle_off_clears_table_byproducts',
          !/Cleaved tag|Uncut precursor/i.test(offText),
          offText.slice(0, 300));

        const offSvg = await h2.exportSvg();
        const offBoxes = await h2.svgBoxes(offSvg);
        const offFigTxt = offBoxes.texts.map(x => x.t).join(' | ');
        T.check('sec_auto_toggle_off_clears_figure_byproducts',
          !/Cleaved tag|Uncut precursor/i.test(offFigTxt),
          offFigTxt);

        // Turning toggle off also disables construct-aware pre-cleavage fusion mass switching (falls back to protKda ~15.2)
        await h2.step(runSteps[0].k);
        await h2.wait(350);
        const preOffPt = await h2.peakTable();
        const preOffRow = preOffPt.slice(1).find(r => T.near(num(r[veCol]), 12.25, 0.2));
        const preOffRatio = preOffRow && olCol >= 0 ? num(preOffRow[olCol]) : null;
        T.check('sec_auto_toggle_off_disables_construct_mass',
          preOffRatio != null && T.near(preOffRatio, 75 / 15.2, 0.4),
          `expected ~4.9x (75/15.2) with construct-aware OFF, got ${preOffRatio}`);

        // Re-enabling toggle restores construct-aware mass and post-cleavage annotations
        await openFolds2(autoChk);
        await autoChk.check({force: true});
        await h2.wait(350);
        await h2.step(runSteps[1].k);
        await h2.wait(350);
        const restoredPt = await h2.peakTable();
        const restoredText = restoredPt.flat().join(' | ');
        T.check('sec_auto_toggle_on_restores_byproducts',
          /Uncut precursor/i.test(restoredText) && /Cleaved tag/i.test(restoredText),
          restoredText.slice(0, 300));
      } else {
        T.check('sec_auto_toggle_off_clears_table_byproducts', false, '#o-secAutoMono not found');
        T.check('sec_auto_toggle_off_clears_figure_byproducts', false, '#o-secAutoMono not found');
        T.check('sec_auto_toggle_off_disables_construct_mass', false, '#o-secAutoMono not found');
        T.check('sec_auto_toggle_on_restores_byproducts', false, '#o-secAutoMono not found');
      }

      T.check('byproducts_toggle_no_page_errors', !errs2.length, errs2.join(' | '));
    } finally {
      await close2();
    }
  });

  await T.t('sec_gst_dimer_and_protease_byproducts', async () => {
    const {p: p3, errs: errs3, close: close3} = await open(), h3 = H(p3);
    p3.on('dialog', d => d.accept());
    const openFolds3 = loc => loc.evaluate(e => {
      let d = e.closest('details');
      while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
    });
    try {
      await h3.newProject('GST Dimer & TEV Protease SEC');

      // Enter ~40.2 kDa untagged protein sequence and select GST tag (26 kDa monomer => 52 kDa homodimer in SEC, ~66.2 kDa uncut)
      await h3.step('construct');
      await h3.wait(300);
      await p3.locator('#protSeq').fill('M' + 'AE'.repeat(200));
      await p3.locator('#protSeq').dispatchEvent('input');
      await p3.selectOption('#o-tagPreset2', 'gst');
      await p3.dispatchEvent('#o-tagPreset2', 'input');
      await p3.dispatchEvent('#o-tagPreset2', 'change');
      await h3.wait(250);
      await p3.click('#protUse');
      await h3.wait(300);

      // Peaks with Ve = 31 - 10*log10(MW):
      // 66.0 kDa (12.80 mL, uncut precursor), 51.5 kDa (13.88 mL, cleaved GST homodimer ~52 kDa),
      // 40.0 kDa (14.98 mL, target monomer), 27.2 kDa (16.65 mL, TEV protease ~27 kDa), 15.0 kDa (19.24 mL, unrelated)
      const buf = makeSecCsv([
        [12.80, 90, 0.16],
        [13.88, 120, 0.16],
        [14.98, 200, 0.16],
        [16.65, 80, 0.16],
        [19.24, 60, 0.16]
      ]);
      await p3.click('#tl [data-addmenu]');
      await p3.click('#tl [data-addstep=run]');
      await p3.setInputFiles('#file', [
        {name: 'imac_first_step.csv', mimeType: 'text/csv', buffer: buf},
        {name: 'sec_Superdex_200_post_gst.csv', mimeType: 'text/csv', buffer: buf}
      ]);
      await h3.wait(1500);

      const runSteps = (await h3.timeline()).filter(x => /^run:/.test(x.k));
      if (runSteps.length !== 2) { T.check('gst_two_runs_loaded', false, `got ${runSteps.length}`); return; }

      // Add TEV cleavage step after first run
      await h3.step(runSteps[0].k);
      await h3.wait(300);
      await p3.click('#tl [data-addmenu]');
      await p3.click('#tl [data-addstep=cleave]');
      await h3.wait(450);
      const firstRunId = runSteps[0].k.replace(/^run:/, '');
      await p3.locator('#pr-cleaveAfter').selectOption(firstRunId);
      await p3.locator('#pr-cleaveAfter').dispatchEvent('change');
      await p3.locator('#pr-protease').fill('TEV');
      await p3.locator('#pr-protease').dispatchEvent('input');
      await p3.locator('#pr-protease').dispatchEvent('change');
      await h3.wait(350);

      // Go to post-cleavage SEC run, calibrate, and auto-integrate
      await h3.step(runSteps[1].k);
      await h3.wait(350);
      await p3.click('#moreBtn').catch(() => {});
      const stdsChk = p3.locator('#o-secStds');
      await openFolds3(stdsChk);
      if (!(await stdsChk.isChecked())) { await stdsChk.check({force: true}); await h3.wait(250); }
      await p3.locator('#sec-v0').fill('8'); await p3.locator('#sec-v0').dispatchEvent('change');
      await p3.locator('#sec-vt').fill('24'); await p3.locator('#sec-vt').dispatchEvent('change');
      while (await p3.locator('#secStdList .krow').count() < 2) { await p3.click('#sec-addStd'); await h3.wait(120); }
      await p3.locator('#ss-n0').fill('Std1'); await p3.locator('#ss-k0').fill('100'); await p3.locator('#ss-v0').fill('11');
      await p3.locator('#ss-n0').dispatchEvent('change'); await p3.locator('#ss-k0').dispatchEvent('change'); await p3.locator('#ss-v0').dispatchEvent('change');
      await p3.locator('#ss-n1').fill('Std2'); await p3.locator('#ss-k1').fill('10'); await p3.locator('#ss-v1').fill('21');
      await p3.locator('#ss-n1').dispatchEvent('change'); await p3.locator('#ss-k1').dispatchEvent('change'); await p3.locator('#ss-v1').dispatchEvent('change');
      await h3.wait(350);

      await p3.click('#intAuto');
      await h3.wait(500);

      const pt = await h3.peakTable();
      const head = pt[0] || [];
      const veCol = head.findIndex(c => /^Ve|Center|Elution/i.test(c));
      const mwCol = head.findIndex(c => /^Apparent mass|Apparent MW/i.test(c));
      const rowAt = targetVe => pt.slice(1).find(r => T.near(num(r[veCol]), targetVe, 0.2));

      const rPre = rowAt(12.80), rGst = rowAt(13.88), rTgt = rowAt(14.98), rTev = rowAt(16.65), rUnrel = rowAt(19.24);
      T.check('gst_uncut_precursor_annotated', !!rPre && /Uncut precursor/i.test(rPre[mwCol]) && /66/.test(rPre[mwCol]), `rPre=${JSON.stringify(rPre)}`);
      T.check('gst_homodimer_cleaved_tag_annotated', !!rGst && /Cleaved tag/i.test(rGst[mwCol]) && /52/.test(rGst[mwCol]), `rGst=${JSON.stringify(rGst)}`);
      T.check('gst_target_not_mislabeled', !!rTgt && !/Cleaved tag|Uncut precursor|protease/i.test(rTgt[mwCol]), `rTgt=${JSON.stringify(rTgt)}`);
      T.check('gst_tev_protease_annotated', !!rTev && /TEV protease/i.test(rTev[mwCol]) && /27/.test(rTev[mwCol]), `rTev=${JSON.stringify(rTev)}`);
      T.check('gst_unrelated_peak_not_labeled', !!rUnrel && !/Cleaved tag|Uncut precursor|protease/i.test(rUnrel[mwCol]), `rUnrel=${JSON.stringify(rUnrel)}`);
      T.check('gst_no_page_errors', !errs3.length, errs3.join(' | '));
    } finally {
      await close3();
    }
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
