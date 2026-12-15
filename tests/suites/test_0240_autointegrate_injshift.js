// quick: ^size exclusion \(SEC\)$
// Detect wide flat-top peaks in autoIntegrate and shift zoomWinA and zoomWinB in applyInjShift (#2440).
const {open, H, suite, DATA, fs, path} = require('../lib/harness');
const os = require('os');

(async () => {
  const T = suite('test_0240_autointegrate_injshift');

  await T.t('autointegrate_wide_flattop_peak', async () => {
    const csvPath = path.join(os.tmpdir(), `wide_flattop_${process.pid}.csv`);
    const lines = ['Chrom.1,', 'UV 1_280,', 'ml,mAU'];
    for (let i = 0; i <= 800; i++) {
      const x = i * 0.02;
      const y = Math.min(3000, 9000 * Math.exp(-0.5 * ((x - 8) / 1.8) ** 2));
      lines.push(`${x.toFixed(2)},${y.toFixed(3)}`);
    }
    fs.writeFileSync(csvPath, lines.join('\r\n'));

    const {p, errs, close} = await open(), h = H(p);
    p.on('dialog', d => d.accept());
    try {
      await h.newProject('Wide Flat-Top Peak Detection');
      await h.addRun(csvPath);
      const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
      T.check('flattop.run_loaded', !!runStep, 'run step present in timeline');
      if (runStep) await h.step(runStep.k);
      await h.wait(300);

      await p.click('#intAuto');
      await h.wait(500);

      const pt = await h.peakTable();
      const head = pt[0] || [];
      const centerCol = head.findIndex(c => /^(Center|Ve|Apex|Elution)/i.test(c));
      const p1 = pt.slice(1).find(r => r[0] === 'P1');
      const centerVal = p1 && centerCol >= 0 ? parseFloat(p1[centerCol]) : NaN;

      T.check(
        'flattop.detects_p1_centered_near_8ml',
        !!p1 && Number.isFinite(centerVal) && Math.abs(centerVal - 8.0) <= 0.05,
        JSON.stringify({head, rows: pt.slice(1), centerCol, centerVal})
      );
      T.check('flattop.no_page_errors', !errs.length, errs.join(' | '));
    } finally {
      try { fs.unlinkSync(csvPath); } catch (_) {}
      await close();
    }
  });

  await T.t('apply_injshift_shifts_zoom_window', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.on('dialog', d => d.accept());
    try {
      await h.newProject('SEC Injection Shift Zoom Window');
      await h.addRun(path.join(DATA, 'science/sec_inject2.csv'));
      const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
      T.check('injshift.run_loaded', !!runStep, 'sec_inject2 run step present in timeline');
      if (runStep) await h.step(runStep.k);
      await h.wait(300);

      if (await p.isVisible('#moreBtn') && /More options/i.test(await p.locator('#moreBtn').textContent().catch(() => ''))) {
        await p.click('#moreBtn');
        await h.wait(250);
      }

      if (!(await p.isChecked('#o-zoomInset'))) {
        await p.check('#o-zoomInset');
        await h.wait(200);
      }

      await p.fill('#o-zoomWinA', '11');
      await p.dispatchEvent('#o-zoomWinA', 'change');
      await h.wait(150);
      await p.fill('#o-zoomWinB', '13');
      await p.dispatchEvent('#o-zoomWinB', 'change');
      await h.wait(200);

      const secChk = p.locator('.trace.run.sel [data-k="secOn"]');
      T.check('injshift.sec_initially_checked', await secChk.isChecked(), 'sec_inject2 starts with SEC enabled');

      await secChk.uncheck();
      await h.wait(300);

      const winAAfterOff = await p.inputValue('#o-zoomWinA');
      const winBAfterOff = await p.inputValue('#o-zoomWinB');
      T.check(
        'injshift.untick_sec_shifts_zoomwin_to_13_15',
        winAAfterOff === '13' && winBAfterOff === '15',
        JSON.stringify({winAAfterOff, winBAfterOff})
      );

      await secChk.check();
      await h.wait(300);

      const winAAfterOn = await p.inputValue('#o-zoomWinA');
      const winBAfterOn = await p.inputValue('#o-zoomWinB');
      T.check(
        'injshift.retick_sec_shifts_zoomwin_back_to_11_13',
        winAAfterOn === '11' && winBAfterOn === '13',
        JSON.stringify({winAAfterOn, winBAfterOn})
      );

      T.check('injshift.no_page_errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
