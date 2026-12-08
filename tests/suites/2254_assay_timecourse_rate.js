// 2254 absorbance time-course initial rate: sliding-window linear regression picks the steepest window with R2 > 0.98 (or <10% conversion), stores slope +- SE, separates blanks, converts Time (s) to dA/min, and notes provenance (#2254). Synthetic data, UI and DOM only.
const {open, H, suite, src, fs} = require('../lib/harness');
(async () => {
  const T = suite('2254_assay_timecourse_rate');

  await T.t('timecourse-initial-rate-with-late-curvature', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      const card = p.locator('#assayPanel .assay-card').first();
      await card.locator('[data-ak="mode"]').selectOption('steps'); await h.wait(150);

      const lines = ['Time (min), Sample A, Blank'];
      for (let i = 0; i <= 20; i++) {
        const t = i * 0.5;
        const jitter = (i > 0 && t <= 2.5) ? (i % 2 ? 0.00015 : -0.00015) : 0;
        const a = t <= 2.5 ? 0.05 * t + jitter : 0.125 + 0.07 * (1 - Math.exp(-(t - 2.5) / 2.2));
        const b = 0.01 + ((i % 3) - 1) * 0.00005;
        lines.push(`${t.toFixed(1)}, ${a.toFixed(5)}, ${b.toFixed(5)}`);
      }
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', lines.join('\n'));
      await p.click('#assayPasteGo'); await h.wait(300);

      const rows = await card.locator('tr[data-entry-idx]').count();
      const blanks = await card.locator('[data-blank-idx]').count();
      const noteLoc = card.locator('.assay-tc-note');
      const hasNote = (await noteLoc.count()) > 0 && await noteLoc.isVisible();
      const noteTxt = hasNote ? ((await noteLoc.textContent()) || '').trim() : '';
      const rawRateStr = rows === 1 ? (await card.locator('tr[data-entry-idx="0"] [data-ek="rawVals"]').inputValue()) : '';
      const rateVal = parseFloat(rawRateStr);

      T.check('tc.single-entry-and-blank-separated', rows === 1 && blanks === 1, `rows=${rows} blanks=${blanks}`);
      T.check('tc.rate-within-2pct-of-0.05', rows === 1 && Number.isFinite(rateVal) && Math.abs(rateVal - 0.05) <= 0.001, `rawRateStr="${rawRateStr}"`);
      T.check('tc.provenance-note-shown', hasNote && /A vs time/.test(noteTxt) && /R²/.test(noteTxt), `noteTxt="${noteTxt}"`);

      const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 5000}), p.click('#projSave')]);
      const saved = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
      const ent = saved.assays && saved.assays[0] && saved.assays[0].entries && saved.assays[0].entries[0];
      T.check('tc.se-stored-on-entry', !!(ent && ent.rawSd > 0 && ent.rawUnit === 'dA/min'), JSON.stringify(ent));
      T.check('tc.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('timecourse-seconds-kinetics', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await h.newProject('TC Kinetics 2254');
      await h.step('final');
      await p.click('#finAssayBtn'); await h.wait(200);
      const ts = [0, 15, 30, 45, 60, 90, 120, 180];
      const trace = (r, t) => t <= 60 ? (r / 60) * t : r * (1 + 0.35 * (1 - Math.exp(-(t - 60) / 45)));
      const csv = ['Time (s), 10 uM, 50 uM, 200 uM']
        .concat(ts.map(t => `${t}, ${trace(0.02, t).toFixed(5)}, ${trace(0.05, t).toFixed(5)}, ${trace(0.08, t).toFixed(5)}`))
        .join('\n');
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', csv);
      await p.click('#assayPasteGo'); await h.wait(350);

      const card = p.locator('#assayPanel .assay-card').first();
      const modeAttr = await card.getAttribute('data-assay-mode');
      const rows = await card.locator('tr[data-entry-idx]').count();
      const r0 = rows >= 1 ? parseFloat(await card.locator('tr[data-entry-idx="0"] [data-ek="rawVals"]').inputValue()) : NaN;
      const r2 = rows >= 3 ? parseFloat(await card.locator('tr[data-entry-idx="2"] [data-ek="rawVals"]').inputValue()) : NaN;
      const fitTxt = ((await card.locator('.assay-fit').textContent().catch(() => '')) || '').trim();
      T.check('tc-kin.kinetics-mode-and-3-rows', modeAttr === 'kinetics' && rows === 3, `mode=${modeAttr} rows=${rows}`);
      T.check('tc-kin.seconds-converted-to-dA-per-min', Number.isFinite(r0) && Number.isFinite(r2) && Math.abs(r0 - 0.02) < 0.0005 && Math.abs(r2 - 0.08) < 0.002, JSON.stringify({r0, r2}));
      T.check('tc-kin.km-fitted', /Km\s+[0-9.]+/.test(fitTxt) && /Vmax\s+[0-9.]+/.test(fitTxt), `fitTxt="${fitTxt}"`);
      T.check('tc-kin.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
