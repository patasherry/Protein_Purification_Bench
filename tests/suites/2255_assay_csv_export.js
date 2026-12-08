// 2255 assay CSV export: Export CSV on the panel and per-card exports kinetics parameters (+- SE, 95% CI, R2, AICc, n) and purification steps tables cleanly as CSV (#2255). Synthetic data, UI and DOM only.
const {open, H, suite, src, fs} = require('../lib/harness');

function parseCsv(str) {
  const lines = str.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(l => l.trim().length > 0);
  if (!lines.length) return [];
  return lines.map(line => {
    const cells = []; let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') { if (inQ && line[i + 1] === '"') { cur += '"'; i++; } else inQ = !inQ; }
      else if (c === ',' && !inQ) { cells.push(cur); cur = ''; }
      else cur += c;
    }
    cells.push(cur);
    return cells;
  });
}

(async () => {
  const T = suite('2255_assay_csv_export');

  await T.t('kinetics-csv-export', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', [
        'Substrate (uM),Rep1,Rep2,Unit',
        '5,16.2,17.0,U/mL',
        '10,28.1,29.1,U/mL',
        '25,49.5,50.8,U/mL',
        '50,66.0,67.2,U/mL',
        '100,79.5,80.6,U/mL',
        '250,90.4,91.5,U/mL'
      ].join('\n'));
      await p.click('#assayPasteGo'); await h.wait(350);

      const card = p.locator('#assayPanel .assay-card').first();
      const kmTxt = ((await card.locator('.af-km').textContent().catch(() => '')) || '').trim();
      const mKm = kmTxt.match(/Km\s+([0-9.]+)/);
      const cardKm = mKm ? mKm[1] : '';
      T.check('kinetics.card-km-rendered', !!cardKm, `kmTxt="${kmTxt}"`);

      const btn = p.locator('#assayCsvBtn');
      const hasBtn = (await btn.count()) > 0 && await btn.isVisible();
      T.check('kinetics.export-btn-visible', hasBtn);
      if (hasBtn) {
        const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 5000}), btn.click()]);
        const fname = dl.suggestedFilename();
        const csvStr = fs.readFileSync(await dl.path(), 'utf8');
        const rows = parseCsv(csvStr);
        const hdr = rows[0] || [], row = rows[1] || [];
        const col = nm => { const i = hdr.indexOf(nm); return i >= 0 ? row[i] : undefined; };
        const noBad = rows.length >= 2 && rows.every(r => r.length === hdr.length && r.every(c => !/\b(NaN|undefined|null)\b/i.test(c)));
        const kmVal = +(col('Km / K0.5')), lo = +(col('Km 95% CI low')), hi = +(col('Km 95% CI high'));
        T.check('kinetics.csv-filename', /\.csv$/i.test(fname), fname);
        T.check('kinetics.csv-rectangular-no-nan', noBad, `rows=${rows.length} cols=${hdr.length}`);
        T.check('kinetics.csv-contains-card-km', !!cardKm && col('Km / K0.5') === cardKm && csvStr.includes(cardKm), `cardKm=${cardKm} csvKm=${col('Km / K0.5')}`);
        T.check('kinetics.csv-se-ci-r2-aicc-n',
          Number.isFinite(+(col('Km SE'))) && +(col('Km SE')) > 0 &&
          Number.isFinite(lo) && Number.isFinite(hi) && lo < kmVal && kmVal < hi &&
          Number.isFinite(+(col('R2'))) && +(col('R2')) > 0.99 &&
          Number.isFinite(+(col('AICc'))) && col('n') === '12',
          JSON.stringify({km: col('Km / K0.5'), se: col('Km SE'), lo, hi, r2: col('R2'), aicc: col('AICc'), n: col('n')}));
      } else {
        T.check('kinetics.csv-contains-card-km', false, '#assayCsvBtn missing');
      }
      T.check('kinetics.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('steps-purification-csv-export', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await h.newProject('Steps CSV 2255');
      await h.step('final');
      await p.click('#finAssayBtn'); await h.wait(200);
      const card = p.locator('#assayPanel .assay-card').first();
      await card.locator('[data-ak="mode"]').selectOption('steps'); await h.wait(150);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', [
        'Step, Volume (mL), Dilution, Protein (mg/mL), Rep1, Rep2, Unit',
        'Clarified Lysate, 10, 1, 5.0, 2.0, 2.2, U/mL',
        'Eluate Pool, 2, 1, 0.5, 4.0, 4.2, U/mL'
      ].join('\n'));
      await p.click('#assayPasteGo'); await h.wait(300);

      const cardSa1 = (await card.locator('tr[data-entry-idx="1"] .as-sa').textContent()).trim();
      const cardFold1 = (await card.locator('tr[data-entry-idx="1"] .as-fold').textContent()).trim().replace('×', '');
      const cardYld1 = (await card.locator('tr[data-entry-idx="1"] .as-yld').textContent()).trim().replace('%', '');

      const cardBtn = card.locator('[data-assay-act="csv"]');
      const hasCardBtn = (await cardBtn.count()) > 0 && await cardBtn.isVisible();
      T.check('steps.card-csv-btn-visible', hasCardBtn);
      if (hasCardBtn) {
        const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 5000}), cardBtn.click()]);
        const csvStr = fs.readFileSync(await dl.path(), 'utf8');
        const rows = parseCsv(csvStr);
        const hdr = rows[0] || [];
        const lys = rows[1] || [], elu = rows[2] || [];
        const at = (r, nm) => r[hdr.indexOf(nm)];
        T.check('steps.csv-rectangular-2-rows', rows.length === 3 && rows.every(r => r.length === hdr.length) && at(lys, 'Step') === 'Clarified Lysate' && at(elu, 'Step') === 'Eluate Pool', `rows=${rows.length}`);
        T.check('steps.csv-matches-table-values',
          at(elu, 'Specific activity (U/mg)') === cardSa1 &&
          at(elu, 'Purification fold') === cardFold1 &&
          at(elu, 'Activity yield (%)') === cardYld1,
          JSON.stringify({csvSa: at(elu, 'Specific activity (U/mg)'), cardSa1, csvFold: at(elu, 'Purification fold'), cardFold1, csvYld: at(elu, 'Activity yield (%)'), cardYld1}));
      } else {
        T.check('steps.csv-matches-table-values', false, '[data-assay-act="csv"] missing');
      }
      T.check('steps.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
