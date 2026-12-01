const {open, H, suite, src, fs, path} = require('../lib/harness');

const num = s => { const m = String(s == null ? '' : s).replace(/[≈~,]/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };

(async () => {
  const T = suite('28_sec_figure'), {p, errs, close} = await open(), h = H(p);
  p.on('dialog', d => d.accept());

  const openFolds = loc => loc.evaluate(e => {
    let d = e.closest('details');
    while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
  });

  const setField = async (sel, v) => {
    const l = p.locator(sel).first();
    await openFolds(l);
    await l.fill(String(v));
    await l.dispatchEvent('change');
    await h.wait(150);
  };

  let mwFromKav, V0 = 8.0, Vt = 24.0, expectedPeaks = [];

  await T.t('setup_sec_run_and_calibration', async () => {
    await h.newProject('SEC Figure Test');
    await h.addRun(src('secZip')); // 'secZip' -> 'chrom/sec_Sup6_basic_unicorn7.zip', it's an SEC run

    // Select the SEC run in timeline
    const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
    if (runStep) await h.step(runStep.k);
    await h.wait(400);

    // Turn off automatic integration
    await p.click('#intAuto').catch(() => {});
    await h.wait(600);

    // Open more options
    if (await p.isVisible('#moreBtn') && /More options/i.test(await p.locator('#moreBtn').textContent().catch(() => ''))) {
      await p.click('#moreBtn').catch(() => {});
      await h.wait(300);
    }

    const stdsChk = p.locator('#o-secStds');
    await openFolds(stdsChk);
    if (!(await stdsChk.isChecked())) {
      await stdsChk.check({force: true});
      await h.wait(300);
    }

    // Set V0 and Vt by hand
    await setField('#sec-v0', V0);
    await setField('#sec-vt', Vt);

    // Enter 4 standards by hand
    const stds = [
      { name: 'S1', kda: 670, ve: 10.0 },
      { name: 'S2', kda: 158, ve: 15.0 },
      { name: 'S3', kda: 44, ve: 20.0 },
      { name: 'S4', kda: 17, ve: 22.0 }
    ];

    while (await p.locator('#secStdList .krow').count() < stds.length) {
      await p.click('#sec-addStd');
      await h.wait(150);
    }

    for (let i = 0; i < stds.length; i++) {
      const s = stds[i], nIn = p.locator(`#ss-n${i}`), kIn = p.locator(`#ss-k${i}`), vIn = p.locator(`#ss-v${i}`);
      await nIn.fill(s.name); await nIn.dispatchEvent('change');
      await kIn.fill(String(s.kda)); await kIn.dispatchEvent('change');
      await vIn.fill(String(s.ve)); await vIn.dispatchEvent('change');
      await h.wait(150);
    }

    // Turn automatic integration back on
    await p.click('#intAuto').catch(() => {});
    await h.wait(600);

    // Read peaks from peak table
    const pt = await h.peakTable();
    if (pt.length >= 2) {
      const head = pt[0];
      const veCol = head.findIndex(c => /^Ve|Center|Elution/i.test(c));
      const mwCol = head.findIndex(c => /^Apparent mass|Apparent MW/i.test(c));
      const sampleRows = pt.slice(1);
      for (let i = 0; i < sampleRows.length; i++) {
        const row = sampleRows[i], veVal = num(row[veCol]), mwVal = num(row[mwCol]);
        if (veVal != null && mwVal != null) {
          expectedPeaks.push({ve: veVal, mw: mwVal});
        }
      }
    }
  });

  await T.t('export_and_check_figure', async () => {
    const download = async (selector, timeout = 10000) => {
      const loc = p.locator(selector);
      if (await loc.count() === 0) return null;
      await loc.scrollIntoViewIfNeeded();
      const [dl] = await Promise.all([
        p.waitForEvent('download', { timeout }).catch(() => null),
        loc.click()
      ]);
      if (!dl) return null;
      const name = dl.suggestedFilename();
      const tmpPath = path.join(path.resolve(__dirname, '../results'), name);
      await dl.saveAs(tmpPath);
      const buf = fs.readFileSync(tmpPath);
      return { name, buf, str: buf.toString('utf8') };
    };

    const svg = await download('#saveSvg');
    T.check('svg_downloaded', !!svg, 'SVG downloaded');
    if (svg) {
       const s = svg.str;

       // "x tick labels are elution volumes in mL counted from the injection."
       const hasVolume = /Volume/i.test(s) || /mL/i.test(s) || /Elution/i.test(s);
       T.check('x_axis_is_volume', hasVolume && !s.includes('Retention time'), 'x axis label is volume (mL), not Retention time');

       // "If the figure shows a molecular weight axis or labels, each labelled peak MW matches the calibration fit shown in the SEC panel (within 2%). Peaks outside the standards range are marked as extrapolated, or not given an MW (record which in the PR)."
       const texts = [...s.matchAll(/<text[^>]*>([^<]+)<\/text>/g)].map(m => m[1]);
       const hasMwAxis = texts.some(t => /kDa/.test(t) || /~/.test(t));

       if (hasMwAxis) {
           T.check('has_mw_axis', true, 'contains Molecular weight labels');

           const extrapolated = texts.filter(t => /~/.test(t));
           // Record extrapolated peaks if requested
           if (extrapolated.length > 0) {
              T.check('has_extrapolated', true, `Extrapolated peaks: ${extrapolated.join(', ')}`);
           }

           // We need to check if the label values match the SEC calibration fit within 2%
           const kdaLabels = texts.filter(t => /kDa/.test(t) || /~/.test(t));

           let allMatch = true;
           for (const label of kdaLabels) {
              // Extract the numeric value
              const m = label.match(/[\d.]+/);
              if (!m) continue;
              const mwOnChart = parseFloat(m[0]);

              // Find the closest expected peak from the SEC panel table
              let matched = false;
              for (const ep of expectedPeaks) {
                 const ratio = mwOnChart / ep.mw;
                 if (Math.abs(ratio - 1) <= 0.02) {
                    matched = true;
                    break;
                 }
              }
              if (!matched) {
                 // Check if it's one of the standard marks drawn on the axis
                 if ([670, 158, 44, 17].some(st => Math.abs(st - mwOnChart) < 1)) {
                    matched = true;
                 }
              }

              if (!matched) {
                 allMatch = false;
                 T.check(`mw_label_match_${mwOnChart}`, false, `Label ${mwOnChart} kDa did not match any peak MW from panel within 2%`);
              }
           }

           T.check('peak_mw_labels_match', allMatch, 'Peak MW labels match expected values within 2%');
       } else {
           T.check('has_mw_axis', false, 'contains Molecular weight axis or label');
       }
    }
  });

  await T.t('baseline_corrected_integration_fill_tracks_uv', async () => {
    const aktaCsv = () => {
      const rows = ['Chrom.1,,Chrom.1,,Chrom.1,', 'UV 1_280,,Gradient Concentration,,Fraction,', 'ml,mAU,ml,%B,ml,Fraction'];
      for (let i = 0; i <= 200; i++) {
        const x = i / 10, peak = 140 * Math.exp(-0.5 * ((x - 10) / 0.9) ** 2), y = 180 + 0.8 * x + peak;
        rows.push(`${x.toFixed(3)},${y.toFixed(3)},${x.toFixed(3)},0.00,,`);
      }
      return rows.join('\n');
    };
    const {p: p2, errs: errs2, close: close2} = await open(), h2 = H(p2);
    try {
      const areas = async () => p2.$$eval('#intTable tr', rs => {
        const head = [...(rs[0] || {}).cells || []].map(c => c.textContent.trim()), i = head.findIndex(t => /^Area/.test(t));
        return i < 0 ? [] : rs.slice(1).map(r => r.cells[i] && r.cells[i].textContent.trim()).filter(Boolean);
      });
      const traceSelector = 'g[fill="none"][stroke-linejoin="round"] path:last-child';
      const checkFill = async (method, baseline) => {
        const svg = await h2.exportSvg(), fillSelector = method === 'gauss' ? 'path[fill-opacity="0.18"]' : 'path[fill-opacity="0.22"]';
        const fill = await h2.svgBoxes(svg, fillSelector), trace = await h2.svgBoxes(svg, traceSelector);
        const delta = fill.box && trace.box ? Math.abs(fill.box.y - trace.box.y) : Infinity;
        T.check(`baseline_${baseline}_${method}_fill_top`, delta <= 5,
          `integration fill top ${fill.box && fill.box.y}, UV trace top ${trace.box && trace.box.y}, delta ${delta.toFixed(2)} px`);
      };

      await h2.newProject('Baseline-shift SVG');
      await h2.addRun({name: 'baseline_offset_akta.csv', mimeType: 'text/csv', buffer: Buffer.from(aktaCsv())});
      const runStep = (await h2.timeline()).find(x => /^run:/.test(x.k));
      if (runStep) await h2.step(runStep.k);
      await openFolds(p2.locator('#o-intMethod'));
      await openFolds(p2.locator('#o-baseline'));

      for (const method of ['gauss', 'trap']) {
        await p2.selectOption('#o-intMethod', method, {force: true});
        await p2.click('#intClear');
        await p2.selectOption('#o-baseline', 'min', {force: true});
        await p2.click('#intAuto');
        await h2.wait(400);
        const minAreas = await areas();
        T.check(`baseline_min_${method}_has_area`, minAreas.length > 0, `areas: ${minAreas.join(', ')}`);
        await checkFill(method, 'min');

        await p2.selectOption('#o-baseline', 'linear', {force: true});
        await h2.wait(300);
        const linearAreas = await areas();
        T.check(`baseline_linear_${method}_area_unchanged`, JSON.stringify(linearAreas) === JSON.stringify(minAreas),
          `min ${minAreas.join(', ')}, linear ${linearAreas.join(', ')}`);
        await checkFill(method, 'linear');
      }
      T.check('baseline_corrected_integration_no_page_errors', !errs2.length, errs2.join(' | '));
    } finally { await close2(); }
  });

  await T.t('sec_peak_near_v0_no_marker_overlap', async () => {
    const {p: p3, errs: errs3, close: close3} = await open(), h3 = H(p3);
    try {
      await h3.newProject('SEC V0 Label Clearance');
      const rows = ['Chrom.1,,Chrom.1,', 'UV 1_280,,Fraction,', 'ml,mAU,ml,Fraction'];
      for (let i = 0; i <= 260; i++) {
        const x = i * 0.1;
        const y = 180 * Math.exp(-0.5 * ((x - 8.35) / 0.22) ** 2) + 60 * Math.exp(-0.5 * ((x - 15.0) / 0.4) ** 2);
        rows.push(`${x.toFixed(2)},${y.toFixed(3)},,`);
      }
      await h3.addRun({name: 'sec_Superdex_200_v0_peak.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.join('\n'))});
      const runStep = (await h3.timeline()).find(x => /^run:/.test(x.k));
      if (runStep) await h3.step(runStep.k);
      if (await p3.isVisible('#moreBtn')) await p3.click('#moreBtn').catch(() => {});
      await p3.evaluate(() => {
        for (const id of ['o-secStds', 'sec-v0']) {
          const el = document.getElementById(id);
          let d = el && el.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
        }
        const st = document.getElementById('o-secStds');
        if (st && !st.checked) { st.checked = true; st.dispatchEvent(new Event('input', {bubbles: true})); st.dispatchEvent(new Event('change', {bubbles: true})); }
      });
      await h3.wait(300);
      await p3.fill('#sec-v0', '8.0'); await p3.dispatchEvent('#sec-v0', 'change');
      await p3.fill('#sec-vt', '24.0'); await p3.dispatchEvent('#sec-vt', 'change');
      const stds = [['S1', 670, 9.0], ['S2', 158, 13.0], ['S3', 44, 17.0], ['S4', 17, 20.5]];
      while (await p3.locator('#secStdList .krow').count() < stds.length) { await p3.click('#sec-addStd'); await h3.wait(100); }
      for (let i = 0; i < stds.length; i++) {
        await p3.fill(`#ss-n${i}`, stds[i][0]); await p3.dispatchEvent(`#ss-n${i}`, 'change');
        await p3.fill(`#ss-k${i}`, String(stds[i][1])); await p3.dispatchEvent(`#ss-k${i}`, 'change');
        await p3.fill(`#ss-v${i}`, String(stds[i][2])); await p3.dispatchEvent(`#ss-v${i}`, 'change');
      }
      await p3.click('#intAuto'); await h3.wait(500);
      const svg = await h3.exportSvg(), m = await h3.svgBoxes(svg);
      const v0 = m.texts.find(t => t.t.trim() === 'V₀'), kda = m.texts.filter(t => /kDa/.test(t.t));
      const hits = v0 ? m.texts.filter(t => t !== v0 && Math.min(t.right, v0.right) - Math.max(t.x, v0.x) > 0.5 && Math.min(t.bottom, v0.bottom) - Math.max(t.y, v0.y) > 0.5) : [m];
      T.check('sec_v0_peak_label_no_overlap', !!v0 && kda.length >= 2 && hits.length === 0 && !errs3.length,
        `v0=${JSON.stringify(v0)} hits=${JSON.stringify(hits.map(x => x.t))} errs=${errs3.join(' | ')}`);
    } finally { await close3(); }
  });

  /* #1602: narrow workflow SEC panel with V0 and Vt < 25 px apart must not shift a late peak's kDa label onto V0 or Vt */
  await T.t('sec_narrow_workflow_vt_peak_no_marker_overlap', async () => {
    const {p: p4, errs: errs4, close: close4} = await open(), h4 = H(p4);
    try {
      await h4.newProject('SEC Narrow Workflow Vt');
      await h4.addRun(src('his'));
      await h4.addRun(src('q'));
      await h4.addRun(src('ortho'));
      const rows = ['Chrom.1,,Chrom.1,', 'UV 1_280,,Fraction,', 'ml,mAU,ml,Fraction'];
      for (let i = 0; i <= 800; i++) {
        const x = i * 0.1;
        const y = 30 * Math.exp(-0.5 * ((x - 8.3) / 0.4) ** 2) + 190 * Math.exp(-0.5 * ((x - 22.0) / 0.5) ** 2);
        rows.push(`${x.toFixed(2)},${y.toFixed(3)},,`);
      }
      await h4.addRun({name: 'sec_Superdex_200_narrow_vt.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.join('\n'))});
      const secStep = (await h4.timeline()).filter(x => /^run:/.test(x.k)).pop();
      if (secStep) await h4.step(secStep.k);
      if (await p4.isVisible('#moreBtn')) await p4.click('#moreBtn').catch(() => {});
      await p4.evaluate(() => {
        for (const id of ['o-secStds', 'sec-v0']) {
          const el = document.getElementById(id);
          let d = el && el.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
        }
        const st = document.getElementById('o-secStds');
        if (st && !st.checked) { st.checked = true; st.dispatchEvent(new Event('input', {bubbles: true})); st.dispatchEvent(new Event('change', {bubbles: true})); }
      });
      await h4.wait(300);
      await p4.fill('#sec-v0', '8.0'); await p4.dispatchEvent('#sec-v0', 'change');
      await p4.fill('#sec-vt', '24.0'); await p4.dispatchEvent('#sec-vt', 'change');
      const stds = [['S1', 670, 9.5], ['S2', 158, 13.5], ['S3', 44, 17.5], ['S4', 17, 21.0]];
      while (await p4.locator('#secStdList .krow').count() < stds.length) { await p4.click('#sec-addStd'); await h4.wait(100); }
      for (let i = 0; i < stds.length; i++) {
        await p4.fill(`#ss-n${i}`, stds[i][0]); await p4.dispatchEvent(`#ss-n${i}`, 'change');
        await p4.fill(`#ss-k${i}`, String(stds[i][1])); await p4.dispatchEvent(`#ss-k${i}`, 'change');
        await p4.fill(`#ss-v${i}`, String(stds[i][2])); await p4.dispatchEvent(`#ss-v${i}`, 'change');
      }
      await p4.click('#intAuto'); await h4.wait(400);
      await h4.step('figure'); await h4.wait(400);
      await p4.evaluate(() => { const e = document.getElementById('o-wfFull'); if (e && !e.checked) e.click(); });
      await h4.wait(500);
      const svg = await h4.exportSvg(), m = await h4.svgBoxes(svg);
      const v0 = m.texts.find(t => t.t.trim() === 'V₀'), vt = m.texts.find(t => t.t.trim() === 'Vₜ');
      const kda = m.texts.filter(t => /kDa/.test(t.t));
      const dx = v0 && vt ? Math.abs(vt.x - v0.x) : Infinity;
      const hits = [];
      for (const k of kda) for (const mk of [v0, vt].filter(Boolean)) {
        const ox = Math.min(k.right, mk.right) - Math.max(k.x, mk.x);
        const oy = Math.min(k.bottom, mk.bottom) - Math.max(k.y, mk.y);
        if (ox > 1 && oy > 1) hits.push(`${k.t}x${mk.t}(${ox.toFixed(1)}x${oy.toFixed(1)})`);
      }
      T.check('sec_narrow_workflow_vt_peak_no_marker_overlap', !!v0 && !!vt && dx < 25 && kda.length >= 1 && hits.length === 0 && !errs4.length,
        `dx=${dx.toFixed(1)} kda=${JSON.stringify(kda.map(x => x.t))} hits=${hits.join(', ')} errs=${errs4.join(' | ')}`);
    } finally { await close4(); }
  });

  /* #1705: SEC calibration curve (buildCalSVG) repels standard and sample peak labels with leader lines and zero clipping */
  await T.t('sec_calibration_curve_label_repulsion', async () => {
    const {p: p5, errs: errs5, close: close5} = await open(), h5 = H(p5);
    try {
      await p5.click('#homeQuick');
      await h5.wait(350);
      const rows = ['Chrom.1,,Chrom.1,', 'UV 1_280,,Fraction,', 'ml,mAU,ml,Fraction'];
      for (let i = 0; i <= 250; i++) {
        const x = i * 0.1;
        const y = 160 * Math.exp(-0.5 * ((x - 14.5) / 0.32) ** 2);
        rows.push(`${x.toFixed(2)},${y.toFixed(3)},,`);
      }
      await p5.setInputFiles('#file', {name: 'sec_Superdex_200_66kda.csv', mimeType: 'text/csv', buffer: Buffer.from(rows.join('\n'))});
      await h5.wait(900);
      await p5.evaluate(() => {
        for (const id of ['o-secStds', 'sec-v0', 'sec-set']) {
          const el = document.getElementById(id);
          let d = el && el.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
        }
        const st = document.getElementById('o-secStds');
        if (st && !st.checked) { st.checked = true; st.dispatchEvent(new Event('input', {bubbles: true})); st.dispatchEvent(new Event('change', {bubbles: true})); }
      });
      await h5.wait(250);
      await p5.selectOption('#sec-set', 'cyHMW'); await p5.dispatchEvent('#sec-set', 'change');
      await h5.wait(200);
      await p5.fill('#sec-v0', '8.0'); await p5.dispatchEvent('#sec-v0', 'change');
      await p5.fill('#sec-vt', '24.0'); await p5.dispatchEvent('#sec-vt', 'change');
      const ves = [9.2, 10.2, 12.3, 14.2, 15.4];
      for (let i = 0; i < ves.length; i++) {
        await p5.fill(`#ss-v${i}`, String(ves[i]));
        await p5.dispatchEvent(`#ss-v${i}`, 'change');
      }
      await h5.wait(300);
      if ((await p5.locator('#intTable tr').count()) < 2) { await p5.click('#intAuto'); await h5.wait(400); }
      const calTab = p5.locator('.figtab[data-fig^="cal:"]').first();
      T.check('cal_curve_tab_present', (await calTab.count()) > 0 && await calTab.isVisible(), 'SEC calibration tab visible');
      await calTab.click();
      await h5.wait(300);
      const svg = await h5.exportSvg(), boxes = await h5.svgBoxes(svg);
      const overlaps = [];
      for (let i = 0; i < boxes.texts.length; i++) {
        for (let j = i + 1; j < boxes.texts.length; j++) {
          const a = boxes.texts[i], b = boxes.texts[j];
          const iw = Math.min(a.right, b.right) - Math.max(a.x, b.x);
          const ih = Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y);
          if (iw > 0.5 && ih > 0.5) overlaps.push(`${a.t.trim()} × ${b.t.trim()} (${iw.toFixed(1)}x${ih.toFixed(1)})`);
        }
      }
      const hasCon = boxes.texts.some(t => /Conalbumin\s*\(75\)/.test(t.t));
      const hasSample = boxes.texts.some(t => /\b6\d\s*kDa\b/.test(t.t));
      T.check('cal_curve_labels_present', hasCon && hasSample, JSON.stringify(boxes.texts.map(x => x.t)));
      T.check('cal_curve_no_clipped_text', boxes.clipped.length === 0, 'clipped: ' + boxes.clipped.join(' | '));
      T.check('cal_curve_zero_text_overlaps', overlaps.length === 0 && !errs5.length, `overlaps (${overlaps.length}): ${overlaps.join('; ')} errs=${errs5.join(' | ')}`);
    } finally { await close5(); }
  });

  await T.t('project_mode_sec_cal_navigation', async () => {
    const {p: pn, errs: en, close: cn} = await open(), hn = H(pn);
    try {
      await hn.newProject('SEC Cal Nav');
      await hn.addRun(src('secZip'));
      const secStep = (await hn.timeline()).find(x => /^run:/.test(x.k));
      if (secStep) await hn.step(secStep.k);
      await hn.wait(300);

      // .tl-menu has 1-line drag-and-drop tip
      await pn.click('#tl [data-addmenu]'); await hn.wait(100);
      const hasTlTip = await pn.locator('#tl .tl-menu').evaluate(el => /drag and drop/i.test(el.textContent || '')).catch(() => false);
      await pn.click('#tl [data-addmenu]'); await hn.wait(100);
      T.check('proj_sec.tl_menu_drag_tip', hasTlTip, 'tl-menu includes 1-line drag-and-drop tip');

      // By default More options is closed and #secPanel is hidden
      const secVis0 = await pn.locator('#secPanel').isVisible().catch(() => false);
      const openBtn = pn.locator('.trace.run [data-open-sec="1"]').first();
      const hasOpenBtn = await openBtn.isVisible().catch(() => false);
      T.check('proj_sec.default_closed_and_card_btn', !secVis0 && hasOpenBtn, `secVis0=${secVis0} hasOpenBtn=${hasOpenBtn}`);

      // Clicking SEC calibration & sizing… opens More options + #secPanel without jumping #stepsPanel off-screen
      if (hasOpenBtn) {
        await openBtn.click(); await hn.wait(250);
      } else if (await pn.isVisible('#moreBtn')) {
        await pn.click('#moreBtn'); await hn.wait(250);
      }
      const afterOpen = await pn.evaluate(() => {
        const sp = document.getElementById('secPanel'), st = document.getElementById('stepsPanel');
        return {
          moreOpen: document.body.classList.contains('moreopen'),
          secVis: !!(sp && !sp.hidden && sp.getClientRects().length > 0 && !sp.classList.contains('collapsed')),
          winY: window.scrollY,
          stepsInDom: !!(st && st.getBoundingClientRect().width > 0)
        };
      });
      T.check('proj_sec.open_sec_btn_activates_panel', hasOpenBtn && afterOpen.moreOpen && afterOpen.secVis && afterOpen.winY < 50 && afterOpen.stepsInDom, JSON.stringify(afterOpen));

      // Configure calibration standards so cal:<id> becomes active
      const stdsChk = pn.locator('#o-secStds');
      if (!(await stdsChk.isChecked())) { await stdsChk.check(); await hn.wait(200); }
      await pn.selectOption('#sec-set', 'cyHMW'); await pn.dispatchEvent('#sec-set', 'change'); await hn.wait(150);
      await pn.fill('#sec-v0', '8.0'); await pn.dispatchEvent('#sec-v0', 'change');
      await pn.fill('#sec-vt', '24.0'); await pn.dispatchEvent('#sec-vt', 'change');
      for (const [i, v] of [[0, '9.5'], [1, '11.2'], [2, '13.8']]) {
        await pn.fill(`#ss-v${i}`, v); await pn.dispatchEvent(`#ss-v${i}`, 'change');
      }
      await hn.wait(250);

      // #sec-viewCal switches to calibration plot and back
      const viewCal = pn.locator('#sec-viewCal');
      const viewCalVis = await viewCal.isVisible().catch(() => false);
      T.check('proj_sec.view_cal_btn_visible', viewCalVis && /View calibration plot/i.test(await viewCal.textContent()), viewCalVis ? await viewCal.textContent() : 'hidden');
      if (viewCalVis) {
        await viewCal.click(); await hn.wait(300);
        const backTxt = await viewCal.textContent();
        T.check('proj_sec.view_cal_toggles_back_label', /Back to SEC run/i.test(backTxt), backTxt);
        await viewCal.click(); await hn.wait(250);
      } else {
        T.check('proj_sec.view_cal_toggles_back_label', false, 'missing #sec-viewCal');
      }

      // Close More options, also add an HPLC trace + assay, and verify at most 1 Analysis header & direct #tl cal:<id> navigation
      if (await pn.locator('#moreBtn').getAttribute('aria-expanded') === 'true') {
        await pn.click('#moreBtn'); await hn.wait(200);
      }
      await pn.setInputFiles('#file', {name: 'analyt.csv', mimeType: 'text/csv', buffer: Buffer.from('Time (min),UV280 (mAU)\n0,0\n5,100\n10,0\n')});
      await hn.wait(500);
      await pn.click('#tl [data-step^="run:"]'); await hn.wait(200);
      if (await pn.locator('#ssGels [data-addassay]').isVisible().catch(() => false)) {
        await pn.click('#ssGels [data-addassay]'); await hn.wait(200);
        await pn.selectOption('#assayPanel [data-ak="mode"]', 'kinetics'); await hn.wait(200);
      }
      const analysisHeads = await pn.$$eval('#tl .tl-h > span:first-child', els => els.map(e => e.textContent.trim()).filter(t => t === 'Analysis'));
      T.check('proj_sec.single_analysis_header', analysisHeads.length === 1, JSON.stringify(analysisHeads));

      const calStepBtn = pn.locator('#tl [data-step^="cal:"]').first();
      const hasCalStep = await calStepBtn.isVisible().catch(() => false);
      T.check('proj_sec.tl_cal_step_present', hasCalStep, 'cal:<id> present in #tl');
      if (hasCalStep) {
        await calStepBtn.click(); await hn.wait(300);
        const calState = await pn.evaluate(() => {
          const sp = document.getElementById('secPanel');
          const txt = [...document.querySelectorAll('#paper svg text')].map(t => t.textContent.trim()).join(' | ');
          return {
            moreOpen: document.body.classList.contains('moreopen'),
            dataCal: document.getElementById('panel').dataset.cal || '',
            secVis: !!(sp && !sp.hidden && sp.getClientRects().length > 0),
            hasCalPlot: /Kav|Elution|Molecular weight|kDa/i.test(txt) && /R²/.test(txt),
            txt
          };
        });
        T.check('proj_sec.tl_cal_renders_with_more_closed', !calState.moreOpen && calState.dataCal === '1' && calState.secVis && calState.hasCalPlot, JSON.stringify(calState));
      } else {
        T.check('proj_sec.tl_cal_renders_with_more_closed', false, 'missing cal:<id> in #tl');
      }
      errs.push(...en);
    } finally { await cn(); }
  });

  await T.t('final_figure_hides_sec_panel', async () => {
    const {p: pf, errs: ef, close: cf} = await open(), hf = H(pf);
    try {
      await hf.newProject('Final Figure SEC');
      await hf.addRun(src('s200'));
      await hf.step('figure');
      await hf.wait(250);
      if (await pf.isVisible('#moreBtn') && (await pf.locator('#moreBtn').getAttribute('aria-expanded')) !== 'true') {
        await pf.click('#moreBtn');
        await hf.wait(250);
      }
      const secColOnWf = await pf.locator('#sec-col').isVisible().catch(() => false);
      T.check('final_figure.sec_col_hidden', !secColOnWf, `secColOnWf=${secColOnWf}`);

      const secStep = (await hf.timeline()).find(x => /^run:/.test(x.k));
      await hf.step(secStep.k);
      await hf.wait(250);
      if (await pf.isVisible('#moreBtn') && (await pf.locator('#moreBtn').getAttribute('aria-expanded')) !== 'true') {
        await pf.click('#moreBtn');
        await hf.wait(250);
      }
      const secColOnRun = await pf.locator('#sec-col').isVisible().catch(() => false);
      T.check('final_figure.sec_col_visible_on_sec_step', secColOnRun, `secColOnRun=${secColOnRun}`);

      const beforeCol = await pf.locator('#sec-col').inputValue();
      const targetCol = beforeCol === 's75i' ? 's200i' : 's75i';
      await pf.selectOption('#sec-col', targetCol);
      await pf.dispatchEvent('#sec-col', 'change');
      await hf.wait(250);
      const afterCol = await pf.locator('#sec-col').inputValue();
      const calName = (await pf.locator('#sec-calname').textContent() || '').trim();
      const expectedName = targetCol === 's75i' ? 'Superdex 75 Increase' : 'Superdex 200 Increase';
      T.check('final_figure.sec_col_updates_run_cal', afterCol === targetCol && calName.includes(expectedName), `before=${beforeCol} after=${afterCol} calName=${calName}`);
      errs.push(...ef);
    } finally { await cf(); }
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();

