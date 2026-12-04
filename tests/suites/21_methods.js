const {open, H, suite, path, fs, DATA, src} = require('../lib/harness');
const F = {gb: src('gb'), imac: src('his'), q: src('q'), sec: path.join(DATA, 'science/sec_inject2.csv'), nd: path.join(DATA, 'science/nd3.csv')};

(async () => {
  const T = suite('21_methods');
  const {p, errs, close} = await open();
  const h = H(p);
  p.on('dialog', d => d.accept());

  const openFolds = loc => loc.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });

  const setRun = async (k, v) => { const l = p.locator(`.trace.run.sel [data-k=${k}]`).first(); await openFolds(l); await l.fill(String(v)); await l.dispatchEvent('change'); await h.wait(250); };
  const setField = async (sel, v) => { const l = p.locator(sel).first(); await openFolds(l); await l.fill(String(v)); await l.dispatchEvent('change'); await h.wait(150); };

  const methods = async () => { await h.step('figure'); await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(400); return h.methods(); };
  const table = async () => { await h.step('figure'); const rs = await h.sumTable(); if (!rs.length) return {head: [], rows: []}; const head = rs[0];
    return {head, rows: rs.slice(1).filter(r => r.length === head.length).map(r => Object.fromEntries(head.map((k, i) => [k, r[i]])))}; };
  const col = (t, re) => t.head.find(k => re.test(k));
  const num = s => { const m = String(s == null ? '' : s).replace(/[≈~,]/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };

  const JUNK = [/NaN/, /undefined/, /\[object/, /\(, /, / {2}/, /(?<!\.)\.\.(?!\.)/, / \./, /,,/, /\bnull\b/];


  await T.t('uneven_fractions', async () => {
    await p.click('text=All projects').catch(() => {}); await h.wait(600);
    await h.newProject('Methods Uneven');
    await h.addRun(path.join(DATA, 'chrom/fixture_frac_uneven.csv'));
    await h.pool('F2-F4');
    const m = await methods();
    T.check('uneven_methods', !/collecting 2.0 mL fractions/.test(m), 'Methods asserts a single 2.0 mL fraction size for uneven fractions');
    T.check('uneven_methods_range', /fractions of 1\.0 to 3\.0 mL/.test(m), 'Methods should state the range of fraction sizes: ' + m);
  });

  await T.t('p1_imac_sec', async () => {
    await p.click('text=All projects').catch(() => {}); await h.wait(600);
    await h.newProject('Methods P1');
    await h.addRun(F.imac);
    await h.pool('T1-T6');
    await setRun('mCol', 'My HisTrap FF 1 mL');
    // Note: cv and flow are tied to mCV and mFlow if they exist, but the UI actually binds them to cv and flow for runs.
    await setRun('mFlow', '1.0');
    await setRun('mBufA', 'IMAC Buffer A');
    await setRun('mBufB', 'IMAC Buffer B');

    await h.addRun(F.sec);
    await h.suggest();
    await setRun('mCol', 'My Superdex 200');
    await setRun('mFlow', '0.5');
    await setRun('mBufA', 'SEC Buffer A');

    const m = await methods();
    const t = await table();

    T.check('p1_no_junk', !JUNK.some(re => re.test(m)), 'Junk found in methods');

    T.check('p1_cols', /My HisTrap FF 1 mL/.test(m) && /My Superdex 200/.test(m), 'Methods missing column names');
    T.check('p1_cv_flow', /1(\.0)? mL\/min/.test(m) && /0\.5 mL\/min/.test(m), 'Methods missing CV or flow');
    T.check('p1_buffers', /IMAC Buffer A/.test(m) && /IMAC Buffer B/.test(m) && /SEC Buffer A/.test(m), 'Methods missing buffers');

    const vK = col(t, /^Volume/);
    const finalVol = num(t.rows[t.rows.length - 1][vK]);

    T.check('p1_vol_match', new RegExp(`\\(${finalVol.toFixed(1)}\\d? mL\\)`).test(m) || new RegExp(`\\(${finalVol}\\d? mL\\)`).test(m) || new RegExp(`${finalVol} mL`).test(m), `Final volume ${finalVol} not in methods`);

    T.check('p1_no_phantom_steps', !/cleavage|anion|cation|concentrated/i.test(m), 'Mentioned phantom steps');
  });

  await T.t('dimensioned_column_volume', async () => {
    await p.click('text=All projects').catch(() => {}); await h.wait(600);
    await h.newProject('Methods Column Volume');
    await h.addRun(F.imac);
    await setRun('mCol', 'Superdex 200 10/300 GL');
    await setRun('mCV', 24);
    let m = await methods();
    T.check('dimensioned-column-includes-volume', m.includes('Superdex 200 10/300 GL (24 mL) column'), m);

    const run = (await h.timeline()).find(x => x.k.startsWith('run:'));
    await h.step(run.k);
    await setRun('mCol', 'HisTrap HP 5 mL');
    await setRun('mCV', 5);
    m = await methods();
    T.check('explicit-column-volume-not-duplicated', !m.includes('HisTrap HP 5 mL (5 mL) column'), m);
  });

  await T.t('p2_imac_cleave_reverse_sec', async () => {
    await p.click('text=All projects').catch(() => {}); await h.wait(600);
    await h.newProject('Methods P2');

    await h.addRun(F.imac);
    await h.pool('T1-T6');
    await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=cleave]'); await h.wait(400);
    await setField('#pr-protease', 'TEV');
    await setField('#pr-dialBuffer', 'O/N at 4C'); // The dialBuffer field is used for conds

    await h.addRun(F.imac);
    await h.pool('FT');
    await setRun('mCol', 'Reverse HisTrap');

    await h.addRun(F.sec);
    await h.suggest();

    const m = await methods();

    T.check('p2_no_junk', !JUNK.some(re => re.test(m)), 'Junk found in methods');
    T.check('p2_protease', /TEV/.test(m) && /O\/N at 4C/.test(m), 'Cleavage details missing');
    T.check('p2_reverse', /Reverse HisTrap/i.test(m) || /HisTrap/i.test(m), 'Reverse IMAC details missing');
  });

  await T.t('p3_final_nd', async () => {
    await p.click('text=All projects').catch(() => {}); await h.wait(600);
    await h.newProject('Methods P3');
    await h.gb(F.gb);
    await h.addRun(F.imac);
    await h.pool('T1-T6');
    await h.addConc(F.nd, 0.5);

    const m = await methods();
    const t = await table();
    const vK = col(t, /^Volume/);
    const finalVol = num(t.rows[t.rows.length - 1][vK]);
    const cK = col(t, /^Protein/);
    const finalAmount = num(t.rows[t.rows.length - 1][cK]);

    T.check('p3_no_junk', !JUNK.some(re => re.test(m)), 'Junk found in methods');
    T.check('p3_vol_match', new RegExp(`${finalVol}`).test(m), `Final volume ${finalVol} not in methods`);
    if(finalAmount != null) {
      T.check('p3_amount_match', new RegExp(`${finalAmount}`).test(m), `Final amount ${finalAmount} not in methods`);
    }
  });

  await T.t('timeline_methods_progress', async () => {
    const {p: narrow, close: closeNarrow} = await open({width: 390, height: 860}); const hn = H(narrow);
    const set = async (sel, val) => { await narrow.locator(sel).fill(val); await narrow.locator(sel).dispatchEvent('change'); await hn.wait(250); };
    await hn.newProject('Methods progress'); await hn.addRun(F.imac); await hn.pool('T1-T6');
    const text = () => narrow.locator('#tl [data-step="figure"] .ts').textContent();
    T.check('methods_progress_plural', await text() === '4 details still needed for Methods text', await text());
    // #1266: the step names what is missing, not only how many
    const names = async () => (await narrow.locator('#tl [data-step="figure"] .tg').count()) ? (await narrow.locator('#tl [data-step="figure"] .tg').textContent()) : '';
    const tip = () => narrow.locator('#tl [data-step="figure"]').getAttribute('title');
    T.check('methods_progress_names', await names() === 'Missing: Transformation, Expression, flow rate, buffer', await names());
    T.check('methods_progress_names_tip', await tip() === 'Still to fill in: Transformation, Expression, flow rate, buffer', String(await tip()));
    await hn.step('transform'); await set('#pr-trMethod', 'heat shock');
    await hn.step('expr'); await set('#pr-medium', 'LB');
    const run = (await hn.timeline()).find(x => x.k.startsWith('run:')); await hn.step(run.k); await set('.trace.run.sel [data-k=mFlow]', '1');
    T.check('methods_progress_singular', await text() === '1 detail still needed for Methods text', await text());
    T.check('methods_progress_names_singular', await names() === 'Missing: buffer', await names());
    const clipped = await narrow.locator('#tl [data-step="figure"] .ts').evaluate(e => { const r = e.getBoundingClientRect(), p = e.closest('button').getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1 || r.bottom > p.bottom + 1; });
    T.check('methods_progress_narrow_unclipped', !clipped, 'Methods progress is clipped at 390 px');
    await closeNarrow();
  });

  await T.t('imac_missing_conditions_inline_mobile', async () => {
    const {p: narrow, close: closeNarrow} = await open({width: 390, height: 860}); const hn = H(narrow);
    await hn.newProject('IMAC inline conditions'); await hn.addRun(F.imac);
    const notes = () => narrow.$$eval('.trace.run.sel [data-condwarn]', els => els.map(e => ({field: e.dataset.condwarn, text: e.textContent.trim(), shown: !e.hidden, invalid: e.closest('label').querySelector('input').getAttribute('aria-invalid') === 'true'})));
    const initial = await notes();
    T.check('imac/missing-conditions-inline', JSON.stringify(initial.filter(x => x.shown)) === JSON.stringify([{field: 'mBufA', text: 'Enter buffer A.', shown: true, invalid: true}, {field: 'mFlow', text: 'Enter the flow rate.', shown: true, invalid: true}]), JSON.stringify(initial));
    const unclipped = await narrow.$$eval('.trace.run.sel [data-condwarn]:not([hidden])', els => els.every(e => { const r = e.getBoundingClientRect(), p = e.closest('label').getBoundingClientRect(); return r.left >= p.left - 1 && r.right <= p.right + 1 && e.scrollWidth <= e.clientWidth + 1; }));
    T.check('imac/missing-conditions-mobile-unclipped', unclipped, 'Inline IMAC condition messages clip at 390 px');
    await narrow.locator('.trace.run.sel [data-k=mBufA]').fill('50 mM Tris pH 8.0'); await hn.wait(150);
    { const afterBuffer = await notes(), buf = afterBuffer.find(x => x.field === 'mBufA'), flow = afterBuffer.find(x => x.field === 'mFlow');
      T.check('imac/buffer-warning-clears', !!buf && !buf.shown && !!flow && flow.shown, JSON.stringify(afterBuffer)); }
    await narrow.locator('.trace.run.sel [data-k=mFlow]').fill('1'); await hn.wait(150);
    T.check('imac/condition-warnings-clear', !(await notes()).some(x => x.shown), JSON.stringify(await notes()));
    await closeNarrow();
  });

  await T.t('measured_buffer_ph', async () => {
    await p.click('text=All projects').catch(() => {}); await h.wait(600);
    await h.newProject('Methods Measured pH');
    await h.addRun(F.imac);
    await h.pool('T1-T6');
    await setRun('mCol', 'HisTrap FF 1 mL');
    await setRun('mFlow', '1.0');
    await setRun('mBufA', '50 mM Tris, 300 mM NaCl, 20 mM imidazole');
    const phInput = p.locator('.trace.run.sel [data-k=mPh]').first();
    if (await phInput.count() > 0) {
      await setRun('mPh', '7.45');
    }
    const m = await methods();
    T.check('methods_ph_exact_unit', /\bpH 7\.45\b/.test(m), 'Methods paragraph should contain the exact entered pH value with the unit pH: ' + m);
    T.check('methods_ph_no_junk', !JUNK.some(re => re.test(m)), 'Junk found in methods with pH: ' + m);
  });

  /* #1089: clicking missing detail chips in #methodsGaps navigates to the step and focuses the field */
  await T.t('actionable_methods_gaps', async () => {
    await p.click('#homeBtn').catch(() => {}); await h.wait(400);
    await h.newProject('Methods Gaps Test');
    const figEmptySummary = (await p.locator('#tl [data-step="figure"] .ts').textContent())?.trim();
    T.check('figure-empty-summary', figEmptySummary === 'Builds after you add a purification step.', `summary: ${figEmptySummary}`);
    await h.addRun(F.imac);
    await h.pool('T1-T6');
    await h.step('figure');
    const gapsEl = p.locator('#methodsGaps');
    T.check('methods-gaps-visible', await gapsEl.isVisible() && await gapsEl.locator('button.gap-btn').count() > 0, 'gap buttons visible');
    const flowBtn = p.locator('#methodsGaps button.gap-btn[data-gap*="flow"]').first();
    T.check('flow-rate-gap-button-found', await flowBtn.count() > 0);
    if (await flowBtn.count() > 0) {
      await flowBtn.click(); await h.wait(350);
      const activeId = await p.evaluate(() => document.activeElement ? document.activeElement.id : '');
      const stepSel = await p.evaluate(() => document.querySelector('.tl li.cur button')?.dataset.step || '');
      T.check('flow-rate-field-focused-and-navigated', activeId.startsWith('mFlow') && stepSel.startsWith('run:'), `activeId=${activeId} step=${stepSel}`);
    }
    await h.step('figure');
    const trBtn = p.locator('#methodsGaps button.gap-btn[data-gap="Transformation"]').first();
    T.check('transformation-gap-button-found', await trBtn.count() > 0);
    if (await trBtn.count() > 0) {
      await trBtn.click(); await h.wait(350);
      const activeIdTr = await p.evaluate(() => document.activeElement ? document.activeElement.id : '');
      const stepSelTr = await p.evaluate(() => document.querySelector('.tl li.cur button')?.dataset.step || '');
      T.check('transform-field-focused-and-navigated', (activeIdTr === 'pr-trPlasmid' || activeIdTr === 'pr-strain2') && stepSelTr === 'transform', `activeId=${activeIdTr} step=${stepSelTr}`);
    }

    // #1712: GenBank + IMAC + pooled fractions without manual UV path -> 'UV path' gap chip focuses #up<runId>, #sumBasis surfaces bench yield, and upstream summaries name OD600 / Clarification
    await h.gb(F.gb);
    await h.step('expr');
    const expSum = (await p.locator('#expMore > summary').textContent()).trim();
    T.check('expMore-summary-names-od600', expSum === 'OD600, starter, harvest and figure details (optional)', expSum);
    await setField('#pr-cultureL', '2');
    await setField('#pr-pellet', '8');
    await h.step('lysis');
    const lysSum = (await p.locator('#lysMore > summary').textContent()).trim();
    T.check('lysMore-summary-names-clarification', lysSum === 'Clarification spin, additives and sonication settings (optional)', lysSum);

    const runStep = (await h.timeline()).find(x => x.k.startsWith('run:'));
    const runId = runStep ? runStep.k.slice(4) : '';
    await h.step('figure'); await h.wait(300);

    const sumBasisTxt = (await p.locator('#sumBasis').textContent()).trim();
    T.check('sumBasis-surfaces-bench-yield', /mg\/L culture/.test(sumBasisTxt) && /mg\/g cells/.test(sumBasisTxt), sumBasisTxt);

    const gapsTxt = (await gapsEl.textContent()) || '';
    const uvBtn = p.locator('#methodsGaps button.gap-btn[data-gap="UV path"]').first();
    T.check('uv-path-gap-normalized', (await uvBtn.count()) === 1 && !/assumed,\s*check/i.test(gapsTxt), gapsTxt);
    if ((await uvBtn.count()) > 0) {
      await uvBtn.click(); await h.wait(350);
      const activeUv = await p.evaluate(() => document.activeElement ? document.activeElement.id : '');
      const stepUv = await p.evaluate(() => document.querySelector('.tl li.cur button')?.dataset.step || '');
      T.check('uv-path-gap-focuses-up-runId', activeUv === 'up' + runId && stepUv === 'run:' + runId, `active=${activeUv} expected=up${runId} step=${stepUv}`);
    } else {
      T.check('uv-path-gap-focuses-up-runId', false, 'UV path gap button missing');
    }
  });

  /* #1468: Methods text respects run/step volume unit (µL vs mL) for between-step and manual steps (UI/DOM only) */
  await T.t('between_step_volume_units', async () => {
    const loadUnitProj = async (unit, fname) => {
      const proj = {
        app: 'HPLC Figure Bench', version: 1,
        opt: {preset: 'column', fs: 9, w: 7, h: 5, wfH: 0.9, tidy13: true, tidy14: true},
        runs: [{id: 'r1', name: 'IMAC', inWf: true, xu: unit, uvi: 0, uvs: [{name: 'UV', yu: 'mAU', xs: [0, 100], ys: [0, 100]}], fracs: [], phases: [], integ: []}],
        traces: [], gels: [],
        prep: {on: true, btw: {'r1': {how: 'conc', vOut: 50}}, manual: [{id: 'm1', kind: 'conc', name: 'Concentration step', vol: 50, inWf: true, unit}]}
      };
      await p.click('#homeBtn').catch(() => {}); await h.wait(400);
      await p.click('#homeQuick'); await h.wait(400);
      await p.setInputFiles('#projFile', {name: fname, mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(proj))});
      await h.wait(500);
      return methods();
    };
    const mUl = await loadUnitProj('µL', 'test_ul.json');
    T.check('methods-dom-ul-contains-50-ul', mUl.includes('50 µL') && !mUl.includes('50 mL'), `Methods text: ${mUl}`);
    const mMl = await loadUnitProj('mL', 'test_ml.json');
    T.check('methods-dom-ml-contains-50-ml', mMl.includes('50 mL'), `Methods text: ${mMl}`);
  });

  /* #1883: Keep manually entered fraction sizes in millilitres */
  await T.t('manual_fraction_ml_unit', async () => {
    const proj = {
      app: 'HPLC Figure Bench', version: 1,
      opt: {preset: 'column', fs: 9, w: 7, h: 5, wfH: 0.9, tidy13: true, tidy14: true},
      runs: [{id: 'r1', name: 'Micro-SEC', inWf: true, xu: 'µL', uvi: 0, uvs: [{name: 'UV', yu: 'mAU', xs: [0, 100], ys: [0, 100]}], fracs: [], phases: [], integ: []}],
      traces: [], gels: [],
      prep: {on: false}
    };
    await p.click('#homeBtn').catch(() => {}); await h.wait(400);
    await p.click('#homeQuick'); await h.wait(400);
    await p.setInputFiles('#projFile', {name: 'test_frac_ul.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(proj))});
    await h.wait(500);
    await h.step('run:r1');
    const rcLoc = p.locator('.trace.run.sel details.runcond').first();
    if (await rcLoc.count() > 0 && !(await rcLoc.evaluate(d => d.open))) {
      await rcLoc.locator(':scope > summary').click();
      await h.wait(100);
    }
    const moreLoc = p.locator('.trace.run.sel details.runcond-more').first();
    if (await moreLoc.count() > 0 && !(await moreLoc.evaluate(d => d.open))) {
      await moreLoc.locator(':scope > summary').click();
      await h.wait(100);
    }
    await moreLoc.evaluate(d => { d.open = true; });
    const fracInput = p.locator('.trace.run.sel [data-k="mFrac"]').first();
    await fracInput.fill('0.05');
    await fracInput.dispatchEvent('change');
    await h.wait(250);
    const m = await methods();
    const mText = await p.locator('#methodsText').inputValue();
    T.check('methods_mfrac_ml_unit', mText.includes('collecting 0.05 mL fractions') && !mText.includes('0.05 µL fractions'), `Methods text: ${mText}`);
  });

  /* #2025: an overnight cleavage reads "overnight", not "for Overnight"; a pool followed by a Concentrate step is described once,
     not as "Its concentration was adjusted. The pool was then concentrated ..." */
  await T.t('overnight_and_single_concentration', async () => { const {p: px, errs: ex, close: cx} = await open(), hx = H(px); px.setDefaultTimeout(10000);
    try { await px.click('#homeExample'); await px.waitForFunction(() => document.querySelectorAll('#tl [data-step^="run:"]').length >= 3, null, {timeout: 20000}).catch(() => {}); await hx.wait(1200);
      await hx.step('figure'); await hx.wait(500); const ex1 = await hx.methods(), tr = (ex1.match(/Tag removal[^\n]*/) || [''])[0];
      T.check('overnight_and_single_concentration.example_overnight', /\bovernight\./.test(tr) && !/for overnight/i.test(ex1), tr);
    } finally { errs.push(...ex); await cx(); }
    const {p: py, errs: ey, close: cy} = await open(), hy = H(py); py.setDefaultTimeout(10000);
    try { await hy.newProject('Pool then concentrate'); await hy.addRun(src('his')); await hy.suggest(); await hy.addConc(src('nd'), 0.5); await hy.step('figure'); await hy.wait(500);
      const st = ((await hy.methods()).match(/Step 1 [^\n]*/) || [''])[0];
      T.check('overnight_and_single_concentration.said_once', (st.match(/\bconcentrat/g) || []).length === 1 && /concentrated from 2\.0 mL to 0\.50 mL/.test(st), st);
    } finally { errs.push(...ey); await cy(); } });

  /* #2057: an SEC calibration in minutes (Vt 48 min at 0.5 mL/min) gives the column as 24 mL, not "(48 mL)" */
  await T.t('sec_cv_from_minutes_calibration', async () => { const {p: pz, errs: ez, close: cz} = await open(), hz = H(pz); pz.setDefaultTimeout(10000); pz.on('dialog', d => d.accept());
    const fold = loc => loc.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });
    const put = async (sel, v) => { const l = pz.locator(sel).first(); await fold(l); if (await l.evaluate(e => e.tagName) === 'SELECT') await l.selectOption(String(v)); else await l.fill(String(v)); await l.dispatchEvent('change'); await hz.wait(200); };
    try { await hz.newProject('SEC minutes CV'); await hz.addRun(src('s200'));
      const rs = (await hz.timeline()).find(x => /^run:/.test(x.k)); if (rs) await hz.step(rs.k); await hz.wait(400);
      await put('.trace.run.sel [data-k=mCol]', 'Superdex 200 Increase 10/300 GL'); await put('.trace.run.sel [data-k=mFlow]', '0.5');
      if (await pz.isVisible('#moreBtn') && /More options/i.test(await pz.locator('#moreBtn').textContent().catch(() => ''))) { await pz.click('#moreBtn'); await hz.wait(300); }
      const st = pz.locator('#o-secStds'); await fold(st); if (!(await st.isChecked())) await st.check({force: true}); await hz.wait(300);
      await put('#sec-unit', 'min'); await put('#sec-v0', 17.2); await put('#sec-vt', 48);
      await hz.step('figure'); await pz.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await hz.wait(400);
      const m = await hz.methods(), s1 = (m.match(/[^.]*Superdex 200 Increase[^.]*/) || [''])[0];
      T.check('sec_cv_from_minutes_calibration.methods_24_ml', /Superdex 200 Increase 10\/300 GL \(24 mL\) column/.test(m) && !/\(48 mL\)/.test(m), s1);
    } finally { errs.push(...ez); await cz(); } });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
