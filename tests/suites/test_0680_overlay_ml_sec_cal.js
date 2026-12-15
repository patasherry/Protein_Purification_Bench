// quick: ^SEC panel$
// Allow mL SEC calibrations on overlay figures in activeCal and sec-new (#2454).
const {open, H, suite, fs, path} = require('../lib/harness');
const os = require('os');

(async () => {
  const T = suite('test_0680_overlay_ml_sec_cal');

  await T.t('overlay_ml_sec_calibration', async () => {
    const mlCsv = path.join(os.tmpdir(), `overlay_sec_ml_${process.pid}.csv`);
    const rows = ['Volume (mL),UV 280 (mAU)'];
    for (let x = 0; x <= 24.0001; x += 0.05) {
      const y = 1 + 250 * Math.exp(-0.5 * ((x - 12.5) / 0.35) ** 2) + 180 * Math.exp(-0.5 * ((x - 15.8) / 0.35) ** 2);
      rows.push(`${x.toFixed(2)},${y.toFixed(3)}`);
    }
    fs.writeFileSync(mlCsv, rows.join('\n'));
    const {p, errs, close} = await open(), h = H(p);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick');
      await p.locator('#file').waitFor({state: 'attached', timeout: 10000});
      await p.setInputFiles('#file', [mlCsv]);
      await p.waitForFunction(() => { const pn = document.getElementById('secPanel'); return !!(pn && !pn.hidden); }, null, {timeout: 10000});
      await h.wait(250);

      const defaultUnit = await p.inputValue('#sec-unit');
      T.check('overlay_ml_defaults_to_ml', defaultUnit === 'mL', `default sec-unit: ${defaultUnit}`);

      if (!(await p.isChecked('#o-secStds'))) {
        await p.check('#o-secStds');
        await h.wait(250);
      }

      await p.selectOption('#sec-unit', 'min');
      await p.dispatchEvent('#sec-unit', 'change');
      await h.wait(200);
      await p.selectOption('#sec-unit', 'mL');
      await p.dispatchEvent('#sec-unit', 'change');
      await h.wait(250);

      const unitVal = await p.inputValue('#sec-unit');
      T.check('overlay_ml_unit_retained', unitVal === 'mL', `sec-unit after selecting mL: ${unitVal}`);

      const fromOpts = await p.$$eval('#sec-from option', os => os.map(o => o.textContent.trim()));
      T.check(
        'overlay_ml_trace_in_sec_from',
        fromOpts.some(t => t.includes(`overlay_sec_ml_${process.pid}`)) && !fromOpts.includes('No runs in these units'),
        JSON.stringify(fromOpts)
      );

      const prevCalId = await p.inputValue('#sec-cal');
      const prevCalCount = await p.locator('#sec-cal option').count();
      await p.click('#sec-new');
      await h.wait(250);

      const newCalId = await p.inputValue('#sec-cal');
      const newCalCount = await p.locator('#sec-cal option').count();
      const newCalText = await p.$eval('#sec-cal option:checked', o => o.textContent.trim());
      const newUnit = await p.inputValue('#sec-unit');
      T.check(
        'sec_new_inherits_ml_and_stays_selected',
        newCalCount === prevCalCount + 1 && newCalId !== prevCalId && /\(mL\)$/.test(newCalText) && newUnit === 'mL',
        JSON.stringify({prevCalId, newCalId, prevCalCount, newCalCount, newCalText, newUnit})
      );

      T.check('overlay_ml.no_page_errors', !errs.length, errs.join(' | '));
    } finally {
      try { fs.unlinkSync(mlCsv); } catch (_) {}
      await close();
    }
  });

  await T.t('overlay_min_sec_calibration_preserved', async () => {
    const minCsv = path.join(os.tmpdir(), `overlay_sec_min_${process.pid}.csv`);
    const rows = ['Time (min),UV 280 (mAU)'];
    for (let x = 0; x <= 15.0001; x += 0.05) {
      const y = 1 + 220 * Math.exp(-0.5 * ((x - 6.2) / 0.2) ** 2) + 140 * Math.exp(-0.5 * ((x - 8.9) / 0.25) ** 2);
      rows.push(`${x.toFixed(2)},${y.toFixed(3)}`);
    }
    fs.writeFileSync(minCsv, rows.join('\n'));
    const {p, errs, close} = await open(), h = H(p);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick');
      await p.locator('#file').waitFor({state: 'attached', timeout: 10000});
      await p.setInputFiles('#file', [minCsv]);
      await p.waitForFunction(() => { const pn = document.getElementById('secPanel'); return !!(pn && !pn.hidden); }, null, {timeout: 10000});
      await h.wait(250);

      if (!(await p.isChecked('#o-secStds'))) {
        await p.check('#o-secStds');
        await h.wait(250);
      }

      const defaultUnit = await p.inputValue('#sec-unit');
      const fromOpts = await p.$$eval('#sec-from option', os => os.map(o => o.textContent.trim()));
      T.check(
        'overlay_min_defaults_to_min',
        defaultUnit === 'min' && fromOpts.some(t => t.includes(`overlay_sec_min_${process.pid}`)),
        JSON.stringify({defaultUnit, fromOpts})
      );

      const prevCalId = await p.inputValue('#sec-cal');
      await p.click('#sec-new');
      await h.wait(250);
      const newCalId = await p.inputValue('#sec-cal');
      const newUnit = await p.inputValue('#sec-unit');
      T.check(
        'sec_new_inherits_min_on_time_overlay',
        newCalId !== prevCalId && newUnit === 'min',
        JSON.stringify({prevCalId, newCalId, newUnit})
      );

      T.check('overlay_min.no_page_errors', !errs.length, errs.join(' | '));
    } finally {
      try { fs.unlinkSync(minCsv); } catch (_) {}
      await close();
    }
  });

  T.done();
})();
