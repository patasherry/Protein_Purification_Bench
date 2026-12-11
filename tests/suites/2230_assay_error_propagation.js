// quick: ^activity assays
// 2230 assay error propagation: SA SD propagates protein concentration SD/CV in quadrature, total U SD propagates
// volume SD, fold and yield carry propagated SD (null on baseline), and a single sample with n > 1 blanks does not
// report the blank SD alone (#2230). Synthetic data, UI and DOM only.
const {open, H, suite, src, fs} = require('../lib/harness');

function parseCsv(str) {
  const lines = str.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(l => l.trim().length > 0);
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
  const T = suite('2230_assay_error_propagation');

  await T.t('steps-protein-vol-fold-yield-and-cv', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    p.on('dialog', d => d.accept());
    try {
      await h.newProject('Error Prop 2230');
      await h.step('final');
      await p.click('#finAssayBtn'); await h.wait(250);
      const card = p.locator('#assayPanel .assay-card').first();
      await card.locator('[data-ak="mode"]').selectOption('steps'); await h.wait(150);

      // Step 0 (Lysate): rate 2.0 +- 0.1 (5%), vol 10 +- 0.5 (5%), prot 4.0 +- 0.2 (5%) -> SA 0.50 +- 0.0354, Total 20.0 +- 1.41
      // Step 1 (IMAC):   rate 8.0 +- 0.2 (2.5%), vol 2 +- 0.1 (5%), prot 1.0 +- 0.1 (10%) -> SA 8.00 +- 0.8246, Total 16.0 +- 0.8944
      // Fold 1 = 16.00 +- 2.00 (exact: 16 * sqrt(0.025^2 + 0.10^2 + 0.05^2 + 0.05^2) = 16 * 0.125 = 2.00)
      // Yield 1 = 80.00% +- 7.21% (80 * sqrt(0.025^2 + 0.05^2 + 0.05^2 + 0.05^2) = 7.2111%)
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', [
        'Step,Volume (mL),Volume SD (mL),Protein (mg/mL),Protein SD (mg/mL),Rep1,Rep2,Rep3,Unit',
        'Clarified Lysate,10,0.5,4.0,0.2,1.9,2.0,2.1,U/mL',
        'IMAC Pool,2,0.1,1.0,0.1,7.8,8.0,8.2,U/mL'
      ].join('\n'));
      await p.click('#assayPasteGo'); await h.wait(350);

      const exportStepsCsv = async () => {
        const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 6000}), card.locator('[data-assay-act="csv"]').click()]);
        const rows = parseCsv(fs.readFileSync(await dl.path(), 'utf8'));
        const hdr = rows[0] || [];
        const at = (r, nm) => { const i = hdr.indexOf(nm); return i >= 0 ? r[i] : undefined; };
        return {hdr, lys: rows[1] || [], imac: rows[2] || [], at};
      };

      const c1 = await exportStepsCsv();
      const sa1 = +c1.at(c1.imac, 'Specific activity (U/mg)');
      const sdSa1 = +c1.at(c1.imac, 'Specific activity SD (U/mg)');
      const rate1 = +c1.at(c1.imac, 'Activity (U/mL)');
      const sdRate1 = +c1.at(c1.imac, 'Activity SD (U/mL)');
      const tot1 = +c1.at(c1.imac, 'Total activity (U)');
      const sdTot1 = +c1.at(c1.imac, 'Total activity SD (U)');
      const fold1 = +c1.at(c1.imac, 'Purification fold');
      const sdFold1 = +(c1.at(c1.imac, 'Purification fold SD') || NaN);
      const sdFold0 = c1.at(c1.lys, 'Purification fold SD');
      const yld1 = +c1.at(c1.imac, 'Activity yield (%)');
      const sdYld1 = +(c1.at(c1.imac, 'Activity yield SD (%)') || NaN);
      const sdYld0 = c1.at(c1.lys, 'Activity yield SD (%)');

      const relSa1 = sdSa1 / sa1, relRate1 = sdRate1 / rate1;
      T.check('steps.sa-sd-exceeds-rate-rel-sd',
        Number.isFinite(relSa1) && Number.isFinite(relRate1) && relSa1 > relRate1 && T.near(sdSa1, 0.82, 0.015),
        `sa=${sa1}, sdSa=${sdSa1} (rel ${(relSa1 * 100).toFixed(2)}%), rate=${rate1}, sdRate=${sdRate1} (rel ${(relRate1 * 100).toFixed(2)}%)`);
      T.check('steps.total-u-sd-includes-vol-sd',
        Number.isFinite(sdTot1) && sdTot1 / tot1 > relRate1 && T.near(sdTot1, 0.89, 0.015),
        `tot=${tot1}, sdTot=${sdTot1} (expected 0.89; rate-only would be 0.40)`);
      T.check('steps.fold-sd-propagated-and-baseline-empty',
        Number.isFinite(sdFold1) && T.near(fold1, 16.0, 0.02) && T.near(sdFold1, 2.00, 0.02) && sdFold0 === '',
        `fold1=${fold1}, sdFold1=${sdFold1}, sdFold0="${sdFold0}"`);
      T.check('steps.yield-sd-propagated-and-baseline-empty',
        Number.isFinite(sdYld1) && T.near(yld1, 80.0, 0.05) && T.near(sdYld1, 7.21, 0.05) && sdYld0 === '',
        `yld1=${yld1}, sdYld1=${sdYld1}, sdYld0="${sdYld0}"`);

      // Live UI cells reflect the same propagated SDs
      const uiSaSd = ((await card.locator('tr[data-entry-idx="1"] .as-sa-sd').textContent().catch(() => '')) || '').trim();
      const uiFoldSd = ((await card.locator('tr[data-entry-idx="1"] .as-fold-sd').textContent().catch(() => '')) || '').trim();
      const uiYldSd = ((await card.locator('tr[data-entry-idx="1"] .as-yld-sd').textContent().catch(() => '')) || '').trim();
      T.check('steps.ui-shows-propagated-sds',
        uiSaSd === '0.82' && uiFoldSd === '2.00×' && uiYldSd === '7.21%',
        JSON.stringify({uiSaSd, uiFoldSd, uiYldSd}));

      // Clear per-row Prot SD and set optional protocol Protein CV (%) = 10 -> IMAC SA SD matches 0.82 again
      const protSd0 = card.locator('tr[data-entry-idx="0"] [data-ek="protSd"]');
      const protSd1 = card.locator('tr[data-entry-idx="1"] [data-ek="protSd"]');
      await card.locator('details.assay-proto').evaluate(d => { d.open = true; });
      const cvInp = card.locator('[data-ap="protCvPct"]');
      const hasCvUi = (await protSd0.count()) > 0 && (await protSd1.count()) > 0 && (await cvInp.count()) > 0;
      let uiSaSdRateOnly = '', uiSaSdFromCv = '';
      if (hasCvUi) {
        await protSd0.fill(''); await protSd0.dispatchEvent('input');
        await protSd1.fill(''); await protSd1.dispatchEvent('input');
        await h.wait(200);
        uiSaSdRateOnly = ((await card.locator('tr[data-entry-idx="1"] .as-sa-sd').textContent().catch(() => '')) || '').trim();
        await cvInp.fill('10'); await cvInp.dispatchEvent('input'); await h.wait(250);
        uiSaSdFromCv = ((await card.locator('tr[data-entry-idx="1"] .as-sa-sd').textContent().catch(() => '')) || '').trim();
      }
      T.check('steps.optional-protein-cv-propagates',
        hasCvUi && uiSaSdRateOnly === '0.20' && uiSaSdFromCv === '0.82',
        JSON.stringify({hasCvUi, uiSaSdRateOnly, uiSaSdFromCv}));

      T.check('steps.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('single-sample-with-multi-blanks-no-blank-only-sd', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', [
        'Substrate (mM),Rep1,Rep2,Rep3,Unit',
        'Blank,0.010,0.014,0.012,U/mL',
        '0.5,0.100,,,U/mL',
        '2.0,0.198,0.200,0.202,U/mL'
      ].join('\n'));
      await p.click('#assayPasteGo'); await h.wait(350);

      const card = p.locator('#assayPanel .assay-card').first();
      const singleSd = ((await card.locator('tr[data-entry-idx="0"] .ar-sd').textContent().catch(() => '')) || '').trim();
      const repSd = ((await card.locator('tr[data-entry-idx="1"] .ar-sd').textContent().catch(() => '')) || '').trim();
      // Sample SD = 0.002, Blank SD = 0.002 -> quadrature = sqrt(2)*0.002 = 0.002828...
      T.check('blank.single-sample-has-no-sd', singleSd === '', `singleSd="${singleSd}" (main falsely reports blank SD 0.002)`);
      T.check('blank.replicated-sample-keeps-quadrature-sd',
        Number.isFinite(+repSd) && T.near(+repSd, Math.SQRT2 * 0.002, 0.0001),
        `repSd="${repSd}"`);
      T.check('blank.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('calc-specific-and-nanodrop-sd-propagation', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      const proj = {
        app: 'Protein Purification Bench', version: 1, schemaVersion: 1, cur: 'workflow',
        prep: {on: true, name: 'Quad Calc Test'},
        runs: [{
          id: 'r1', name: 'IMAC', stepName: 'IMAC', inWf: true, ndVol: 2.0, uvi: 0,
          uvs: [{name: 'UV 280', unit: 'mAU', xs: [0, 1, 2, 3, 4], ys: [2, 10, 120, 40, 2]}],
          fracs: [], shade: ''
        }],
        traces: [], gels: [],
        nanodrop: [
          {id: 'nd1', name: 'IMAC 1', conc: 1.8, a280: 1.8, unit: 'mg/mL', runId: 'r1', stage: 'pool'},
          {id: 'nd2', name: 'IMAC 2', conc: 2.0, a280: 2.0, unit: 'mg/mL', runId: 'r1', stage: 'pool'},
          {id: 'nd3', name: 'IMAC 3', conc: 2.2, a280: 2.2, unit: 'mg/mL', runId: 'r1', stage: 'pool'}
        ],
        assays: [
          {
            id: 'a1', name: 'Lysate', kind: 'continuous', rawUnit: 'U/mL', stepId: 'lysis',
            replicates: [1.9, 2.0, 2.1], blanks: [], dilution: 1,
            proteinOverride: {conc: 4.0, concSd: 0.2, vol: 10.0, volSd: 0.5, unit: 'mg/mL'}
          },
          {
            id: 'a2', name: 'IMAC (NanoDrop SD)', kind: 'continuous', rawUnit: 'U/mL', stepId: 'r1', runId: 'r1',
            replicates: [15.6, 16.0, 16.4], blanks: [], dilution: 1,
            proteinOverride: {vol: 2.0, volSd: 0.1, unit: 'mg/mL'}
          }
        ]
      };
      await p.setInputFiles('#projFile', {
        name: 'assay_2230_calc.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(proj))
      });
      await h.wait(900);
      const calc = await p.evaluate(() => {
        const el = document.getElementById('assayCalcData');
        return el && el.textContent ? JSON.parse(el.textContent) : null;
      });
      T.check('calc.loaded', !!(calc && calc.assays && calc.assays.length === 2 && calc.table && calc.table.rows.length === 2));
      if (calc && calc.assays && calc.table) {
        const sp0 = calc.assays[0].specific, sp1 = calc.assays[1].specific;
        const [r0, r1] = calc.table.rows;
        // Lysate: SA = 0.50, relRate = 0.05, relProt = 0.05 -> sdSa = 0.50 * sqrt(0.005) = 0.035355
        // Total = 20.0, relRate = 0.05, relVol = 0.05 -> sdTot = 20.0 * sqrt(0.005) = 1.41421
        // IMAC (NanoDrop mean=2.0, sd=0.2 -> 10%): rate = 16.0 +- 0.4 (2.5%) -> SA = 8.0, sdSa = 8 * sqrt(0.025^2 + 0.10^2) = 0.824621
        // Total = 32.0, relRate = 0.025, relVol = 0.05 -> sdTot = 32 * sqrt(0.025^2 + 0.05^2) = 1.788854
        // Fold = 16.0, foldSd = 16.0 * 0.125 = 2.0
        // Yield = 160.0%, yieldSd = 160.0 * sqrt(0.025^2 + 0.05^2 + 0.05^2 + 0.05^2) = 14.422205
        T.check('calc.override-sa-and-total-sd',
          T.near(sp0.specificActivitySd_U_mg, 0.5 * Math.hypot(0.05, 0.05), 1e-6) &&
          T.near(sp0.totalActivitySd_U, 20.0 * Math.hypot(0.05, 0.05), 1e-5),
          JSON.stringify({saSd: sp0.specificActivitySd_U_mg, totSd: sp0.totalActivitySd_U}));
        T.check('calc.nanodrop-sd-propagates-into-sa',
          sp1.protein.concSrc === 'nanodrop' &&
          T.near(sp1.specificActivitySd_U_mg, 8.0 * Math.hypot(0.025, 0.10), 1e-5) &&
          T.near(sp1.totalActivitySd_U, 32.0 * Math.hypot(0.025, 0.05), 1e-5),
          JSON.stringify({src: sp1.protein.concSrc, concSd: sp1.protein.concSd_mg_mL, saSd: sp1.specificActivitySd_U_mg, totSd: sp1.totalActivitySd_U}));
        T.check('calc.table-fold-and-yield-sd',
          r0.foldSd === null && r0.activityYieldSdPct === null &&
          T.near(r1.foldSd, 2.0, 1e-5) &&
          T.near(r1.activityYieldSdPct, 160.0 * Math.sqrt(0.025 ** 2 + 0.05 ** 2 + 0.05 ** 2 + 0.05 ** 2), 1e-4),
          JSON.stringify({r0FoldSd: r0.foldSd, r0YldSd: r0.activityYieldSdPct, r1FoldSd: r1.foldSd, r1YldSd: r1.activityYieldSdPct}));
      }
      T.check('calc.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
