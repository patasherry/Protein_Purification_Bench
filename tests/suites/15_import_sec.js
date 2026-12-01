// Synthetic regression checks for SEC matching, UNICORN numbers, column names and NanoDrop imports.
// Controls and downloaded project files are the only interface to the app.
const {open, H, suite, fs, path, DATA} = require('../lib/harness');
const F = require('../data/gen_import_sec');
const T = suite('15_import_sec');
const SEL = {quick: '#homeQuick', project: '#projFile', save: '#projSave', file: '#file', nd: '#ndFile',
  read: '#sec-read', volumes: '#secStdList [data-f=ve]', column: '#sec-col', vt: '#sec-vt'};
const click = (p, sel) => p.locator(sel).evaluate(e => e.click());
async function loadProject(p, data){
  await click(p, SEL.quick);
  await p.setInputFiles(SEL.project, F.file('synthetic.json', JSON.stringify(data)));
  await p.waitForTimeout(400);
}
async function saved(p){
  const download = p.waitForEvent('download'); await click(p, SEL.save);
  return JSON.parse(fs.readFileSync(await (await download).path(), 'utf8'));
}
async function fresh(id, fn){
  await T.t(id, async () => { const app = await open();
    try { await fn(app.p, H(app.p)); }
    finally { T.check(id + '/no-page-errors', !app.errs.length, app.errs.join(' | ')); await app.close(); }
  });
}
(async () => {
  await fresh('sec-matching', async p => {
    const fixture = F.project(); await loadProject(p, fixture);
    const volumes = () => p.$$eval(SEL.volumes, es => es.map(e => +e.value));
    const old = await volumes(); let proposal = '', accept = false, dialogs = 0;
    p.on('dialog', async d => { proposal = d.message(); dialogs++; await (accept ? d.accept() : d.dismiss()); });
    await click(p, SEL.read);
    // Guards: cancellation must leave all previous standard volumes untouched.
    T.check('sec/cancel-keeps-volumes', JSON.stringify(await volumes()) === JSON.stringify(old), JSON.stringify(await volumes()));
    // Guards: review includes identities, sizes, units and proposed volumes, excluding the unticked standard.
    T.check('sec/proposed-mapping', dialogs === 1 && /Large \(300 kDa\): 2 mL/.test(proposal) &&
      /Middle \(100 kDa\): 4 mL/.test(proposal) && /Small \(30 kDa\): 6 mL/.test(proposal) && !/Unticked/.test(proposal), proposal);
    accept = true; await click(p, SEL.read);
    const got = await volumes();
    // Guards: elution order wins over area; the huge peaks outside V0/Vt and the late large peak do not shift the standards.
    T.check('sec/elution-order-and-limits', JSON.stringify(got) === JSON.stringify([6, 2, 3.3, 4]), JSON.stringify(got));
    // Guards: unticked standards keep their stored volume and remain unticked after accepting.
    T.check('sec/unticked-unchanged', got[2] === 3.3 && !(await p.locator('#ss-u2').isChecked()));
    const data = await saved(p);
    // Guards: confirmed matches survive an ordinary project export.
    T.check('sec/export-matches', data.opt.secCals.find(c => c.id === 'scTest').stds[1].ve === 2);
  });
  await fresh('legacy-unit-default', async (p, h) => {
    // Guards: legacy projects lacking SEC calibration unit/stds fields properly default to 'mL' and [] so MW displays properly (in kDa).
    const fixture = F.project();
    const cal = fixture.opt.secCals.find(c => c.id === 'scTest');
    delete cal.unit;
    fixture.opt.secCals.push({id: 'scTestNoUnit', name: 'Custom', col: 'custom', v0: 8, vt: 24, set: 'custom'});

    await loadProject(p, fixture);

    const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
    if (runStep) await h.step(runStep.k);
    await h.wait(400);

    await p.click('#intAuto').catch(() => {});
    await h.wait(400);

    const peakTable = await h.peakTable();
    const head = peakTable[0];
    const mwCol = head.findIndex(c => /^Apparent mass|Apparent MW/i.test(c));
    T.check('sec/legacy-unit-default', mwCol >= 0 && head[mwCol].includes('kDa'), 'SEC mass column should include kDa unit even when missing from project JSON');

    const data = await saved(p);
    const bare = data.opt.secCals.find(c => c.id === 'scTestNoUnit');
    T.check('sec/legacy-stds-array-default', !!bare && bare.unit === 'mL' && Array.isArray(bare.stds), JSON.stringify(bare));
  });

  await fresh('sec-unmatched', async p => {
    const fixture = F.project(); fixture.opt.secCals.find(c => c.id === 'scTest').vt = 5; await loadProject(p, fixture);
    let proposal = ''; p.on('dialog', async d => { proposal = d.message(); await d.accept(); });
    await click(p, SEL.read); const stds = (await saved(p)).opt.secCals.find(c => c.id === 'scTest').stds;
    // Guards: with Vt at 5 mL only two standard peaks remain, the dialog names the standard left over, and its old volume is cleared rather than mixed with this run.
    T.check('sec/unmatched-listed', /Small \(30 kDa\)/.test(proposal.split('cleared')[1] || ''), proposal);
    T.check('sec/unmatched-cleared', stds[0].ve === '' && stds[1].ve === 2, JSON.stringify(stds.map(q => q.ve)));
  });
  const secMatrix = [
    // Note: The unicorn-semicolon fixture addresses issues #215, #248, #398, #551, #576, and #593
    // It acts as the single canonical acceptance matrix for semicolon-separated SEC parsing.
    { id: 'synth-comma', synth: true, file: 'sec_comma.tsv', comma: true, peaks: [4.5], check: r => r.uvs[0].xs[1] === 0.25 && r.uvs[0].ys[0] === 2.5 && r.cond.ys[0] === 12.5 },
    { id: 'synth-dot', synth: true, file: 'sec_dot.tsv', comma: false, peaks: [4.5], check: r => r.uvs[0].xs[1] === 0.25 && r.uvs[0].ys[0] === 2.5 },
    { id: 'unicorn-semicolon', file: 'sec_semicolon_unicorn7.csv', flow: '0.5', peaks: [12, 14], check: r => r.uvs[0].xs.includes(0.02) || r.uvs[0].xs.includes(0.25) || r.uvs[0].xs.includes(14.48) },
    { id: 'unicorn-tab', file: 'sec_Superose6_plates_u7_tab.csv', peaks: [9, 15.6, 18.4], check: r => r.uvs[0].xs.length > 1000 && r.uvs[0].xs.includes(4.01) }
  ];
  for (const tc of secMatrix) await fresh('sec-matrix-' + tc.id, async (p, h) => {
    await h.newProject('Matrix ' + tc.id);
    if (tc.synth) await h.addRun(F.unicorn(tc.file, tc.comma));
    else await h.addRun(path.join(DATA, 'chrom', tc.file));
    await p.waitForTimeout(500);
    const data = await saved(p);
    const run = tc.synth ? data.runs.find(x => x.file === tc.file.replace('.tsv', '')) || data.runs[0] : data.runs.find(x => x.file === tc.file.replace('.csv', ''));

    T.check(`matrix/${tc.id}/parsed`, run && tc.check(run), 'Format parsed correctly with decimal precision');

    const step = (await h.timeline()).find(x => x.k.startsWith('run:')); if (step) await h.step(step.k);
    if (tc.flow) {
      const flow = p.locator('.trace.run.sel [data-k=mFlow]'); await flow.fill(tc.flow); await flow.dispatchEvent('change');
    }
    await click(p, '#intAuto'); await p.waitForTimeout(900);
    const table = await h.peakTable(), ve = table[0].findIndex(c => /^(Ve|Center|Apex|Elution time)\b/.test(c));
    const vals = table.slice(1).filter(r => r.length > 3).map(r => +String(r[ve]).replace(/[^0-9.-]/g, ''));
    T.check(`matrix/${tc.id}/peaks`, ve >= 0 && tc.peaks.every(x => vals.some(v => Math.abs(v - x) <= 0.3)), `expected ${tc.peaks.join(', ')}, peak table has ${vals.join(', ') || 'none'}`);
  });
  for (const size of [75, 200]) await fresh('column-' + size, async (p, h) => {
    await h.newProject('Synthetic column ' + size);
    await h.addRun(F.unicorn('sec_Superdex ' + size + ' Increase 5-150 GL.tsv'));
    // Guards: both 5/150 columns get their own preset and 3 mL volume.
    T.check('column/' + size + '-5-150', await p.locator(SEL.column).inputValue() === 's' + size + 'i5',
      await p.locator(SEL.column).inputValue());
    T.check('column/' + size + '-volume', +(await p.locator(SEL.vt).inputValue()) === 3);
  });
  await fresh('uv-only-csv', async (p, h) => {
    await h.newProject('Synthetic UV-only export');
    await h.addRun(F.uvOnly('uv_only_u7.csv'));
    const toasts = (await h.toasts()).join(' | '), data = await saved(p), r = data.runs[0];
    // Guards: a UNICORN export of the UV curve alone loads as an ÄKTA run, not as a plain trace outside the workflow.
    T.check('uvonly/loads-as-run', data.runs.length === 1 && /Loaded 1 ÄKTA run/.test(toasts), `runs: ${data.runs.length}, traces: ${data.traces.length}, toasts: ${toasts || 'none'}`);
    // Guards: the mL axis, the mAU unit and all 501 points survive; the apex stays at 12 mL and 81.5 mAU.
    T.check('uvonly/units-and-points', !!r && r.xu === 'ml' && r.uvs[0].yu === 'mAU' && r.uvs[0].xs.length === 501 && r.uvs[0].xs[240] === 12 && r.uvs[0].ys[240] === 81.5,
      r ? JSON.stringify({xu: r.xu, yu: r.uvs[0].yu, n: r.uvs[0].xs.length, x: r.uvs[0].xs[240], y: r.uvs[0].ys[240]}) : 'no run');
  });
  await fresh('zip-curve-without-points', async (p, h) => {
    await h.newProject('Synthetic incomplete archive');
    await h.addRun(F.unicornZip('complete_rebuilt.zip'));
    const whole = (await h.toasts()).join(' | ');
    // Guards: the rebuilt archive with every curve loads as usual and reports nothing left out (no false alarm).
    T.check('zip/complete-no-warning', /Loaded 1 ÄKTA run/.test(whole) && !/left out/.test(whole), whole || 'none');
    await h.addRun(F.unicornZip('cond_points_missing.zip', [2]));
    const toasts = (await h.toasts()).join(' | '), r = (await saved(p)).runs.find(x => x.file === 'cond_points_missing');
    // Guards: the curve whose points are missing is named, rather than dropped without a word.
    T.check('zip/names-lost-curve', /Conductivity in cond_points_missing\.zip/.test(toasts) && /no readable data points/.test(toasts), toasts || 'none');
    // Guards: the UV curve, its units and the other curves still load.
    T.check('zip/uv-kept', !!r && r.xu === 'ml' && r.uvs[0].yu === 'mAU' && r.uvs[0].xs.length > 1000 && !r.cond && !!r.grad,
      r ? JSON.stringify({xu: r.xu, yu: r.uvs[0].yu, n: r.uvs[0].xs.length, cond: !!r.cond, grad: !!r.grad}) : 'no run');
  });
  await fresh('zip-uv-without-points', async (p, h) => {
    await h.newProject('Synthetic archive without UV points');
    await h.addRun(F.unicornZip('uv_points_missing.zip', [1]));
    const toasts = (await h.toasts()).join(' | ');
    // Guards: a UNICORN archive whose UV points are missing says so and what to do, instead of "not a UNICORN result archive".
    T.check('zip/uv-missing-message', /UV curve \(UV\) has no readable data points/.test(toasts) && /export the result from UNICORN again/.test(toasts) && !/not a UNICORN result archive/.test(toasts), toasts || 'none');
  });
  await fresh('nanodrop', async p => {
    const legacy = F.project();
    legacy.nanodrop = [{id: 'ndLegacy', name: 'Legacy reading', a280: 2.5, kind: 'protein', stage: 'pool', dil: 1}];
    await loadProject(p, legacy);
    const add = async f => { await p.setInputFiles(SEL.nd, f); await p.waitForTimeout(150); };
    await add(F.nd('numbers.tsv', [['Thousands', '1,234', '1,234', '2026-01-01', '09:00'],
      ['Decimal', '1,25', '1,25', '2026-01-01', '09:00'],
      ['Mixed', '1,234.5', '1,234.5', '2026-01-01', '09:00'],
      ['Grouped', '1,234,567', '1,234,567', '2026-01-01', '09:00'],
      ['Leading decimal', ',5', ',5', '2026-01-01', '09:00'],
      ['Zero decimal', '0,123', '0,123', '2026-01-01', '09:00']]));
    let data = await saved(p), ns = data.nanodrop;
    // Guards: a three-digit comma group is thousands, while a lone two-digit comma is decimal.
    T.check('nd/thousands', ns.find(s => s.name === 'Thousands').a280 === 1234, ns.find(s => s.name === 'Thousands').a280);
    T.check('nd/decimal', ns.find(s => s.name === 'Decimal').a280 === 1.25);
    // Guards: decimal commas without a leading zero remain supported.
    T.check('nd/leading-decimal', ns.find(s => s.name === 'Leading decimal')?.a280 === 0.5);
    // Guards: a European export's 0,123 is 0.123, never 123 (a thousands group cannot start with 0).
    T.check('nd/zero-decimal', ns.find(s => s.name === 'Zero decimal')?.a280 === 0.123, ns.find(s => s.name === 'Zero decimal')?.a280);
    T.check('nd/mixed-separators', ns.find(s => s.name === 'Mixed').a280 === 1234.5, ns.find(s => s.name === 'Mixed').a280);
    T.check('nd/multiple-groups', ns.find(s => s.name === 'Grouped').a280 === 1234567, ns.find(s => s.name === 'Grouped').a280);
    const first = F.nd('replicate1.tsv', [['Replicate', '2.25', '2.25', '2026-01-01', '09:00']]);
    const second = F.nd('replicate2.tsv', [['Replicate', '2.25', '2.25', '2026-01-01', '09:01']]);
    await add(first); await add(second); data = await saved(p);
    // Guards: equal name and A280 do not discard a later measurement.
    T.check('nd/timestamp-replicates', data.nanodrop.filter(s => s.name === 'Replicate').length === 2);
    const beforeReimport = data.nanodrop.length; await add(second); data = await saved(p);
    // Guards: importing the same dated reading twice still avoids duplicates.
    T.check('nd/reimport-same-reading', data.nanodrop.length === beforeReimport);
    await add(F.nd('row1.tsv', [['Row replicate', '3.5', '3.5']], false));
    await add(F.nd('row2.tsv', [['Row replicate', '3.5', '3.5'], ['Row replicate', '3.5', '3.5']], false));
    data = await saved(p);
    // Guards: row positions distinguish equal measurements even without a timestamp.
    T.check('nd/row-replicates', data.nanodrop.filter(s => s.name === 'Row replicate').length === 2);
    // Guards: old projects without timestamp or row metadata retain their readings.
    T.check('nd/legacy-reading', data.nanodrop.find(s => s.id === 'ndLegacy').a280 === 2.5);
    const n = data.nanodrop.length; await add(F.nd('legacy.tsv', [['Legacy reading', '2.5', '2.5']], false)); data = await saved(p);
    // Guards: re-importing a reading that an older project saved without row or time does not add it twice.
    T.check('nd/legacy-reimport', data.nanodrop.length === n, data.nanodrop.length + ' vs ' + n);
  });
  await fresh('sec-calibration-name', async (p, h) => {
    await h.newProject('Synthetic SEC Calibration Name');
    await h.addRun(F.unicorn('sec_Superose6_plates_u7_tab.csv', false)); // just a synthetic file to trigger SEC parsing
    await p.waitForTimeout(500);

    const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
    if (runStep) await h.step(runStep.k);
    await p.waitForTimeout(400);

    // Expand the More Options section if it exists so SEC Panel is shown
    await p.evaluate(() => { const e = document.getElementById('moreBtn'); if (e) e.click(); });
    await p.waitForTimeout(400);

    const colSelect = p.locator('#sec-col');
    // Ensure element is visible
    await colSelect.waitFor({state: 'visible'});

    await colSelect.selectOption({value: 's6i'}); // 'Superose 6 Increase 10/300 GL'
    // Fire a change event so the select triggers onSec
    await colSelect.dispatchEvent('change');
    await p.waitForTimeout(400);

    const calname = await p.locator('#sec-calname').first().textContent();

    T.check('sec/calibration-name-displayed', calname && calname.includes('Superose 6 Increase 10/300 GL'), 'SEC calibration preset full name is visible when option is truncated: ' + calname);
  });

  /* #1812: HiLoad and Sepharose also name ion-exchange and HIC columns, so they alone must not switch a run to SEC */
  await fresh('sec-detect-column-names', async (p, h) => {
    const csv = fs.readFileSync(require('../lib/harness').src('his'));
    const names = {'HiLoad_16_10_Q_Sepharose_HP.csv': false, 'HiLoad_26_10_Phenyl_Sepharose_HP.csv': false, 'HiTrap_Phenyl_Sepharose_6_Fast_Flow.csv': false,
      'HiLoad_16_600_Superdex_200_pg.csv': true};
    await h.newProject('SEC detection by column name');
    for (const n of Object.keys(names)) await h.addRun({name: n, mimeType: 'text/csv', buffer: csv});
    const runs = (await saved(p)).runs || [];
    for (const [n, want] of Object.entries(names)) { const r = runs.find(x => x.file === n.replace(/\.csv$/, ''));
      T.check(`sec-detect/${n.replace(/\.csv$/, '')}`, !!r && !!r.secAuto === want, r ? `secAuto ${r.secAuto}, expected ${want}` : 'run not loaded'); }
  });

  /* #1940: SEC runs named after their load (S200_IMAC_pool, SEC after HisTrap) must still auto-detect as SEC without a UNICORN column log */
  await fresh('sec-detect-load-names', async (p, h) => {
    const names = {'S200_IMAC_pool.csv': true, 'SEC_Q_pool.csv': true, 'sec after histrap.csv': true,
      'S75 of HisTrap eluate.csv': true, 'SD200 ff.csv': true,
      'HiLoad_16_10_Q_Sepharose_HP.csv': false, 'HiLoad_26_10_Phenyl_Sepharose_HP.csv': false,
      'HiTrap_Phenyl_Sepharose_6_Fast_Flow.csv': false, 'HiLoad_16_60_Q_Sepharose.csv': false,
      'HisTrap_after_SEC.csv': false};
    await h.newProject('SEC detection by load name');
    for (const n of Object.keys(names)) await h.addRun(F.uvOnly(n));
    const runs = (await saved(p)).runs || [];
    for (const [n, want] of Object.entries(names)) { const stem = n.replace(/\.csv$/, ''), r = runs.find(x => x.file === stem);
      T.check(`sec-load/${stem}`, !!r && !!r.secAuto === want, r ? `secAuto ${r.secAuto}, expected ${want}` : 'run not loaded'); }
  });

  T.done();
})();
