// quick: ^size exclusion \(SEC\)$
// quick: ^SEC panel$
// Issue #2589: warn in #sec-warn when an SEC peak lies beyond the calibration standard range even when V0/Vt are blank.
const {open, H, suite, fs, path} = require('../lib/harness');
const os = require('os');

function writeSecMlCsv(filePath, peakMl){
  const lines = ['UV 1_280,', 'ml,mAU'];
  for (let x = 0; x <= 30.0001; x += 0.05) {
    const y = 0.5 + 240 * Math.exp(-0.5 * ((x - peakMl) / 0.35) ** 2);
    lines.push(`${x.toFixed(2)},${y.toFixed(3)}`);
  }
  fs.writeFileSync(filePath, lines.join('\n'));
}

(async () => {
  const T = suite('test_2589_sec_blank_v0_range_warn');
  const outCsv = path.join(os.tmpdir(), `sec_blank_v0_26ml_${process.pid}.csv`);
  const inCsv = path.join(os.tmpdir(), `sec_blank_v0_13ml_${process.pid}.csv`);
  writeSecMlCsv(outCsv, 26.0);
  writeSecMlCsv(inCsv, 13.0);

  const stds = [
    ['Thyroglobulin', 670, 10.0],
    ['γ-globulin', 158, 12.5],
    ['Ovalbumin', 44, 15.0],
    ['Myoglobin', 17, 17.0]
  ];

  const fold = loc => loc.evaluate(e => {
    let d = e.closest('details');
    while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
  });

  const setupBlankCal = async (p, h, colKey) => {
    const put = async (sel, v) => {
      const l = p.locator(sel).first();
      await fold(l);
      if (await l.evaluate(e => e.tagName) === 'SELECT') await l.selectOption(String(v));
      else await l.fill(String(v));
      await l.dispatchEvent('change');
      await h.wait(150);
    };
    if (await p.isVisible('#moreBtn') && /More options/i.test(await p.locator('#moreBtn').textContent().catch(() => ''))) {
      await p.click('#moreBtn');
      await h.wait(250);
    }
    const st = p.locator('#o-secStds');
    await fold(st);
    if (!(await st.isChecked())) {
      await st.check({force: true});
      await h.wait(250);
    }
    await put('#sec-col', colKey);
    await put('#sec-unit', 'mL');
    await put('#sec-v0', '');
    await put('#sec-vt', '');
    while (await p.locator('#secStdList .krow').count() < stds.length) {
      await p.locator('#sec-addStd').click();
      await h.wait(120);
    }
    const nRows = await p.locator('#secStdList .krow').count();
    for (let i = 0; i < nRows; i++) {
      if (i < stds.length) {
        await put(`#ss-n${i}`, stds[i][0]);
        await put(`#ss-k${i}`, stds[i][1]);
        await put(`#ss-v${i}`, stds[i][2]);
      } else {
        await put(`#ss-v${i}`, '');
      }
    }
    await p.click('#intAuto');
    await h.wait(400);
  };

  try {
    await T.t('custom_col_blank_v0_vt_out_of_range_warns', async () => {
      const {p, errs, close} = await open(), h = H(p);
      p.setDefaultTimeout(15000);
      p.on('dialog', d => d.accept());
      try {
        await h.newProject('SEC Blank V0 Custom 26 mL');
        await h.addRun(outCsv);
        const rs = (await h.timeline()).find(x => /^run:/.test(x.k));
        T.check('custom_26ml.run_loaded', !!rs, 'SEC run step missing');
        await h.step(rs.k);
        await h.wait(300);

        await setupBlankCal(p, h, 'custom');

        const state = await p.evaluate(() => {
          const w = document.getElementById('sec-warn');
          return {
            v0: document.getElementById('sec-v0')?.value,
            vt: document.getElementById('sec-vt')?.value,
            hidden: w ? w.hidden : true,
            text: w ? w.textContent.trim() : ''
          };
        });
        const vis = await p.locator('#sec-warn').isVisible();
        T.check(
          'custom_26ml.beyond_cal_range_warns',
          state.v0 === '' && state.vt === '' && !state.hidden && vis && /beyond calibration range/i.test(state.text),
          JSON.stringify({vis, ...state})
        );
        T.check('custom_26ml.no_page_errors', !errs.length, errs.join(' | '));
      } finally {
        await close();
      }
    });

    await T.t('named_col_cleared_v0_vt_out_of_range_warns', async () => {
      const {p, errs, close} = await open(), h = H(p);
      p.setDefaultTimeout(15000);
      p.on('dialog', d => d.accept());
      try {
        await h.newProject('SEC Blank V0 Named 26 mL');
        await h.addRun(outCsv);
        const rs = (await h.timeline()).find(x => /^run:/.test(x.k));
        T.check('named_26ml.run_loaded', !!rs, 'SEC run step missing');
        await h.step(rs.k);
        await h.wait(300);

        await setupBlankCal(p, h, 's200i');

        const state = await p.evaluate(() => {
          const w = document.getElementById('sec-warn');
          return {
            col: document.getElementById('sec-col')?.value,
            v0: document.getElementById('sec-v0')?.value,
            vt: document.getElementById('sec-vt')?.value,
            hidden: w ? w.hidden : true,
            text: w ? w.textContent.trim() : ''
          };
        });
        const vis = await p.locator('#sec-warn').isVisible();
        T.check(
          'named_26ml.beyond_cal_range_warns',
          state.col === 's200i' && state.v0 === '' && state.vt === '' && !state.hidden && vis && /beyond calibration range/i.test(state.text),
          JSON.stringify({vis, ...state})
        );
        T.check('named_26ml.no_page_errors', !errs.length, errs.join(' | '));
      } finally {
        await close();
      }
    });

    await T.t('in_range_13ml_blank_v0_vt_no_range_warning', async () => {
      const {p, errs, close} = await open(), h = H(p);
      p.setDefaultTimeout(15000);
      p.on('dialog', d => d.accept());
      try {
        await h.newProject('SEC Blank V0 In Range 13 mL');
        await h.addRun(inCsv);
        const rs = (await h.timeline()).find(x => /^run:/.test(x.k));
        T.check('inrange_13ml.run_loaded', !!rs, 'SEC run step missing');
        await h.step(rs.k);
        await h.wait(300);

        await setupBlankCal(p, h, 'custom');
        const customState = await p.evaluate(() => {
          const w = document.getElementById('sec-warn');
          return {hidden: w ? w.hidden : true, text: w ? w.textContent.trim() : ''};
        });
        T.check(
          'inrange_13ml.custom_no_warn',
          customState.hidden === true && !/beyond calibration range/i.test(customState.text),
          JSON.stringify(customState)
        );

        await setupBlankCal(p, h, 's200i');
        const namedState = await p.evaluate(() => {
          const w = document.getElementById('sec-warn');
          return {hidden: w ? w.hidden : true, text: w ? w.textContent.trim() : ''};
        });
        T.check(
          'inrange_13ml.named_no_warn',
          namedState.hidden === true && !/beyond calibration range/i.test(namedState.text),
          JSON.stringify(namedState)
        );
        T.check('inrange_13ml.no_page_errors', !errs.length, errs.join(' | '));
      } finally {
        await close();
      }
    });
  } finally {
    try { fs.unlinkSync(outCsv); } catch (_) {}
    try { fs.unlinkSync(inCsv); } catch (_) {}
  }

  T.done();
})();
