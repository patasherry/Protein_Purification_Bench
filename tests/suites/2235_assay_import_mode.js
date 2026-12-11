// 2235 assay import: importing a file whose columns say it is a different mode (a kinetics table with a substrate-concentration column) into
// an active steps assay used to force the steps mode, so the concentrations became steps named '5', '10'... It must start a new kinetics
// assay and leave the steps assay as it was (#2235). Synthetic data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2235_assay_import_mode');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  const paste = async csv => { await p.click('#assayPasteToggle'); await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(500); };
  const cards = () => p.locator('#assayPanel .assay-card').evaluateAll(cs => cs.map(c => ({mode: c.dataset.assayMode,
    rows: [...c.querySelectorAll('.assay-tbl tr[data-entry-idx]')].map(r => { const i = r.querySelector('input'); return i ? i.value : ''; })})));
  try {
    await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
    await p.locator('#assayOpenBtn').click(); await h.wait(200);
    await p.locator('#assayPanel .assay-card select[data-ak="mode"]').first().selectOption('steps'); await h.wait(300);
    await paste('Step,Rate,Unit\nLysate,0.50,U/mL\nIMAC pool,0.80,U/mL');
    await T.t('kinetics-into-steps', async () => {
      const before = await cards();
      T.check('import.steps-first', before.length === 1 && before[0].mode === 'steps' && before[0].rows.join('|') === 'Lysate|IMAC pool', JSON.stringify(before));
      await paste('Substrate (uM),Rate,Unit\n5,0.10,uM/min\n10,0.18,uM/min\n20,0.27,uM/min\n50,0.36,uM/min');
      const after = await cards();
      T.check('import.mode-new-assay', after.length === 2 && after[1].mode === 'kinetics' && after[1].rows.join('|') === '5|10|20|50', JSON.stringify(after));
      T.check('import.mode-steps-unchanged', after[0] && after[0].mode === 'steps' && after[0].rows.join('|') === 'Lysate|IMAC pool', JSON.stringify(after[0]));
    });
    await T.t('same-mode-appends', async () => {
      await paste('Substrate (uM),Rate,Unit\n100,0.40,uM/min');
      const after = await cards();
      T.check('import.same-mode-appends', after.length === 2 && after[1].rows.join('|') === '5|10|20|50|100', JSON.stringify(after));
    });
    await T.t('cell-parsing-2224', async () => {
      /* 1. typing '0.12 0.13' (single space) in a replicates box gives a mean of 0.125 (displayed as 0.13 uM/min, SD 0.00707) */
      const kinCard = p.locator('#assayPanel .assay-card').nth(1);
      const repIn = kinCard.locator('.assay-tbl tr[data-entry-idx="0"] input[data-ek="rawVals"]');
      await repIn.fill('0.12 0.13');
      await h.wait(250);
      const meanTxt = (await kinCard.locator('.assay-tbl tr[data-entry-idx="0"] .ar-val').textContent()).trim();
      const sdTxt = (await kinCard.locator('.assay-tbl tr[data-entry-idx="0"] .ar-sd').textContent()).trim();
      T.check('cell.space-replicates-mean', /0\.13\b/.test(meanTxt) && /0\.00707/.test(sdTxt), `${meanTxt} ± ${sdTxt}`);

      /* 2. Unicode minus U+2212 in replicates box is parsed, not rejected */
      await repIn.fill('\u22120.012 0.032');
      await h.wait(250);
      const negTxt = (await kinCard.locator('.assay-tbl tr[data-entry-idx="0"] .ar-val').textContent()).trim();
      T.check('cell.unicode-minus-replicates', /0\.01\b/.test(negTxt), negTxt);

      /* 3. tab-separated file with decimal commas ('0,12' and '1,234') imports 0.12 and 1.234 (mean 0.677 -> 0.68) */
      await p.click('#assayAdd'); await h.wait(200);
      await p.locator('#assayPanel .assay-card').nth(2).locator('select[data-ak="mode"]').selectOption('kinetics'); await h.wait(200);
      await paste('[S] (mM)\tRep 1\tRep 2\n0,5\t0,12\t1,234\n1,0\t\u22120,012\t0,032');
      const tsvCard = p.locator('#assayPanel .assay-card').nth(2);
      const tsvMean0 = (await tsvCard.locator('.assay-tbl tr[data-entry-idx="0"] .ar-val').textContent()).trim();
      const tsvMean1 = (await tsvCard.locator('.assay-tbl tr[data-entry-idx="1"] .ar-val').textContent()).trim();
      T.check('cell.tsv-decimal-comma', /0\.68\b/.test(tsvMean0), tsvMean0);
      T.check('cell.tsv-unicode-minus', /0\.01\b/.test(tsvMean1), tsvMean1);

      /* 4. header-less path drops saturated cells (>3.5, 3.5*) and keeps valid cells */
      await p.click('#assayAdd'); await h.wait(200);
      await p.locator('#assayPanel .assay-card').nth(3).locator('select[data-ak="mode"]').selectOption('kinetics'); await h.wait(200);
      await paste('0.1\t0.10\t>3.5\n0.5\t0.20\t3.5*');
      const hlCard = p.locator('#assayPanel .assay-card').nth(3);
      const hlMean0 = (await hlCard.locator('.assay-tbl tr[data-entry-idx="0"] .ar-val').textContent()).trim();
      const hlMean1 = (await hlCard.locator('.assay-tbl tr[data-entry-idx="1"] .ar-val').textContent()).trim();
      T.check('cell.headerless-drops-saturated', /0\.10\b/.test(hlMean0) && /0\.20\b/.test(hlMean1), `${hlMean0} | ${hlMean1}`);
    });
    T.check('no-page-errors', !errs.length, errs.join(' | '));
  } finally { await close(); }
  T.done();
})();
