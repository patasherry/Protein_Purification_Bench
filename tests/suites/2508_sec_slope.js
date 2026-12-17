// 2508 SEC calibration slope (#2508): a fit where molecular weight rises with elution volume (b >= 0, e.g. swapped standards
// 670 kDa at 17 mL and 17 kDa at 10 mL) must warn in the SEC panel and print no kDa estimates on figures, tables or methods.
// quick: ^(size exclusion|SEC panel)
const {open, H, suite, path, DATA} = require('../lib/harness');

(async () => {
  const T = suite('2508_sec_slope');
  const {p, errs, close} = await open(), h = H(p);
  p.setDefaultTimeout(15000);
  p.on('dialog', d => d.accept());
  const fold = loc => loc.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });
  const put = async (sel, v) => {
    const l = p.locator(sel).first();
    await fold(l);
    await l.fill(String(v));
    await l.dispatchEvent('change');
    await h.wait(150);
  };

  try {
    await T.t('sec_positive_slope_warns_and_suppresses_kda', async () => {
      await h.newProject('SEC Swapped Standards');
      await h.addRun(path.join(DATA, 'science/sec_inject2.csv'));
      const rs = (await h.timeline()).find(x => /^run:/.test(x.k));
      T.check('ready.sec_run_loaded', !!rs, 'no run step after loading sec_inject2.csv');
      await h.step(rs.k);
      await h.wait(300);

      if (await p.isVisible('#moreBtn') && /More options/i.test(await p.locator('#moreBtn').textContent().catch(() => ''))) {
        await p.click('#moreBtn');
        await h.wait(250);
      }
      const st = p.locator('#o-secStds');
      await fold(st);
      if (!(await st.isChecked())) { await st.check({force: true}); await h.wait(250); }

      await put('#sec-v0', 8);
      await put('#sec-vt', 24);
      while (await p.locator('#secStdList .krow').count() < 2) {
        await p.locator('#sec-addStd').click();
        await h.wait(150);
      }
      const nRows = await p.locator('#secStdList .krow').count();
      const swapped = [['Thyroglobulin', 670, 17], ['Myoglobin', 17, 10]];
      for (let i = 0; i < nRows; i++) {
        if (i < 2) {
          await put(`#ss-n${i}`, swapped[i][0]);
          await put(`#ss-k${i}`, swapped[i][1]);
          await put(`#ss-v${i}`, swapped[i][2]);
        } else {
          await put(`#ss-v${i}`, '');
        }
      }

      await p.click('#intAuto');
      await h.wait(500);
      await h.suggest();
      await h.wait(300);

      const fitMsg = (await p.textContent('#sec-fit') || '').trim();
      T.check('swapped.fit_warns',
        /larger standards must elute first:\s*check for swapped entries/i.test(fitMsg) && !/^Fit from 2 standards/i.test(fitMsg),
        fitMsg);

      const svgSwapped = await h.exportSvg();
      const boxesSwapped = await h.svgBoxes(svgSwapped);
      const swappedTexts = boxesSwapped.texts.map(x => x.t.trim());
      const swappedKda = swappedTexts.filter(t => /\bkDa\b/i.test(t));
      const swappedVe = swappedTexts.filter(t => /^12(\.00)?\s*mL$/.test(t));
      T.check('swapped.svg_no_kda',
        swappedKda.length === 0 && swappedVe.length >= 1,
        `kDa texts: ${JSON.stringify(swappedKda)}; Ve texts: ${JSON.stringify(swappedVe)}; all: ${JSON.stringify(swappedTexts)}`);

      const ptSwapped = await h.peakTable();
      const mwColSwapped = (ptSwapped[0] || []).findIndex(c => /^Apparent mass|Apparent MW/i.test(c));
      T.check('swapped.table_no_kda',
        ptSwapped.length >= 2 && mwColSwapped < 0,
        `headers: ${JSON.stringify(ptSwapped[0])}`);

      await h.step('figure');
      await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; });
      await h.wait(300);
      const mthSwapped = await h.methods();
      T.check('swapped.methods_no_kda',
        !/apparent mass of [~\d.]+\s*kDa/i.test(mthSwapped) && !/The column was calibrated with/i.test(mthSwapped),
        mthSwapped);

      // Positive control: restore valid elution order (670 kDa at 10 mL, 17 kDa at 17 mL)
      await h.step(rs.k);
      await h.wait(300);
      if (await p.isVisible('#moreBtn') && /More options/i.test(await p.locator('#moreBtn').textContent().catch(() => ''))) {
        await p.click('#moreBtn');
        await h.wait(250);
      }
      await put('#ss-v0', 10);
      await put('#ss-v1', 17);
      await h.wait(300);

      const fitMsgValid = (await p.textContent('#sec-fit') || '').trim();
      T.check('valid.fit_ok',
        /^Fit from 2 standards/i.test(fitMsgValid) && !/larger standards must elute first|swapped/i.test(fitMsgValid),
        fitMsgValid);

      const svgValid = await h.exportSvg();
      const boxesValid = await h.svgBoxes(svgValid);
      const validKda = boxesValid.texts.map(x => x.t.trim()).filter(t => /\bkDa\b/i.test(t));
      const parseKda = s => { const m = String(s || '').match(/(\d+(?:\.\d+)?)\s*kDa/i); return m ? +m[1] : NaN; };
      // At Ve ≈ 12 mL and 15 mL between (10 mL, 670 kDa) and (17 mL, 17 kDa): MW ≈ 234.2 kDa and 48.6 kDa
      T.check('valid.svg_shows_kda',
        validKda.some(t => T.near(parseKda(t), 234.2, 2)) && validKda.some(t => T.near(parseKda(t), 48.6, 2)),
        `kDa texts: ${JSON.stringify(validKda)}`);

      const ptValid = await h.peakTable();
      const mwColValid = (ptValid[0] || []).findIndex(c => /^Apparent mass|Apparent MW/i.test(c));
      const mwVals = mwColValid >= 0 ? ptValid.slice(1).map(r => parseFloat(r[mwColValid])).filter(Number.isFinite) : [];
      T.check('valid.table_shows_kda',
        mwColValid >= 0 && mwVals.some(v => T.near(v, 234.2, 2)) && mwVals.some(v => T.near(v, 48.6, 2)),
        `mwCol=${mwColValid}, vals=${JSON.stringify(mwVals)}`);
    });
  } finally {
    T.check('no_page_errors', !errs.length, errs.join(' | '));
    await close();
  }
  T.done();
})();
