// quick: ^projects: everything in one JSON file$
const os = require('os');
const {open, H, suite, path, fs} = require('../lib/harness');

(async () => {
  const T = suite('test_0760_corrupt_curve_and_assay');

  const watchToasts = p => p.evaluate(() => {
    document.documentElement._t0760 = [];
    const box = document.querySelector('#toast');
    if (box) [...box.querySelectorAll('.pill')].forEach(n => { const t = (n.textContent || '').trim(); if (t) document.documentElement._t0760.push(t); });
    new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
      const t = (n.textContent || '').trim();
      if (t && n.nodeType === 1 && (n.closest('#toast, .toast, [role=status]') || /toast|pill/.test(n.className || ''))) document.documentElement._t0760.push(t);
    }))).observe(document.body, {childList: true, subtree: true});
  });
  const clearWatchedToasts = p => p.evaluate(() => {
    document.documentElement._t0760 = [];
    const box = document.querySelector('#toast');
    if (box) { box.replaceChildren(); box.hidden = true; }
  });
  const takeWatchedToasts = p => p.evaluate(() => {
    const out = (document.documentElement._t0760 || []).slice();
    const box = document.querySelector('#toast');
    if (box) [...box.querySelectorAll('.pill')].forEach(n => {
      const t = (n.textContent || '').trim();
      if (t && !out.includes(t)) out.push(t);
    });
    document.documentElement._t0760 = [];
    return out;
  });

  await T.t('corrupt_run_curves_and_damaged_assays_handled_cleanly', async () => {
    const {p, errs, close} = await open(), h = H(p), tmpFiles = [];
    try {
      p.setDefaultTimeout(20000);
      await watchToasts(p);

      // 1. Open synthetic Example project from Home and export baseline JSON via #projSave
      await p.click('#homeExample');
      await p.waitForFunction(() => document.querySelectorAll('#tl [data-step^="run:"]').length >= 3, null, {timeout: 20000});
      await h.wait(1000);

      const [dlBase] = await Promise.all([p.waitForEvent('download', {timeout: 15000}), p.click('#projSave')]);
      const basePath = path.join(os.tmpdir(), `ppb-1944-base-${process.pid}-${Date.now()}.json`);
      tmpFiles.push(basePath);
      await dlBase.saveAs(basePath);
      const base = JSON.parse(fs.readFileSync(basePath, 'utf8'));

      // 2. Corrupt secondary curve fields on runs[0] & runs[1], keep valid curves on runs[1].grad
      const dCurves = JSON.parse(JSON.stringify(base));
      dCurves.name = 'Corrupt Curves 1944';
      dCurves.runs[0].grad = 5;
      dCurves.runs[0].cond = 'bad';
      dCurves.runs[0].flow = true;
      dCurves.runs[0].pres = 9;
      dCurves.runs[0].uv260 = [1, 2, 3];
      dCurves.runs[1].secAxis = 'cond';
      dCurves.runs[1].cond = 'not-an-object';
      const origValidGradLen = dCurves.runs[1].grad && Array.isArray(dCurves.runs[1].grad.xs) ? dCurves.runs[1].grad.xs.length : 0;

      await p.click('#homeBtn');
      await p.locator('#homeImport').waitFor({state: 'visible', timeout: 10000});
      await clearWatchedToasts(p);

      await p.setInputFiles('#projFile', {
        name: 'corrupt_curves_1944.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(dCurves))
      });
      await h.wait(2200);

      const curveToasts = await takeWatchedToasts(p);
      const tlCurves = await h.timeline();
      const runSteps = tlCurves.filter(s => s.k.startsWith('run:'));

      T.check('corrupt_curves_not_refused_as_damaged',
        !curveToasts.some(t => /file is damaged|could not open/i.test(t)) && runSteps.length === 3,
        JSON.stringify({toasts: curveToasts, steps: tlCurves.map(s => s.k)}));

      let allRendered = runSteps.length === 3;
      for (const rs of runSteps) {
        await h.step(rs.k);
        await h.wait(250);
        const nPaths = await p.locator('#paper svg path').count();
        if (!(nPaths > 0)) allRendered = false;
      }
      await h.step('figure');
      await h.wait(400);
      const wfPaths = await p.locator('#paper svg path').count();
      T.check('corrupt_curves_runs_and_workflow_render',
        allRendered && wfPaths > 0,
        `allRendered=${allRendered}, wfPaths=${wfPaths}`);

      const [dlCurves] = await Promise.all([p.waitForEvent('download', {timeout: 15000}), p.click('#projSave')]);
      const reCurvesPath = path.join(os.tmpdir(), `ppb-1944-curves-out-${process.pid}-${Date.now()}.json`);
      tmpFiles.push(reCurvesPath);
      await dlCurves.saveAs(reCurvesPath);
      const reCurves = JSON.parse(fs.readFileSync(reCurvesPath, 'utf8'));
      const r0 = reCurves.runs[0] || {}, r1 = reCurves.runs[1] || {};

      T.check('corrupt_curves_normalised_to_null_and_valid_kept',
        r0.grad === null && r0.cond === null && r0.flow === null && r0.pres === null && r0.uv260 === null &&
        r1.cond === null && origValidGradLen > 1 && !!(r1.grad && Array.isArray(r1.grad.xs) && r1.grad.xs.length === origValidGradLen),
        JSON.stringify({r0: {grad: r0.grad, cond: r0.cond, flow: r0.flow, pres: r0.pres, uv260: r0.uv260}, r1Cond: r1.cond, r1GradLen: r1.grad && r1.grad.xs && r1.grad.xs.length}));

      // 3. Corrupted assay entry (replicates, blanks, volumes, etc. as numbers per #1944) reports skipped item in #toast
      const dBadAssay = JSON.parse(JSON.stringify(base));
      dBadAssay.name = 'Corrupt Assay 1944';
      const corruptAssay = Object.assign({}, base.assays[0], {
        id: 'a_corrupt',
        replicates: 5,
        blanks: 5,
        volumes: 5,
        optics: 5,
        proteinOverride: 5,
        kinetics: 5,
        entries: 5
      });
      dBadAssay.assays = [corruptAssay];

      await clearWatchedToasts(p);
      await p.setInputFiles('#projFile', {
        name: 'corrupt_assay_1944.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(dBadAssay))
      });
      await h.wait(2200);

      const badAssayToasts = await takeWatchedToasts(p);
      const tlBadAssay = await h.timeline();
      T.check('corrupt_numeric_assay_dropped_and_reported_in_toast',
        tlBadAssay.filter(s => s.k.startsWith('run:')).length === 3 &&
        tlBadAssay.filter(s => s.k.startsWith('assay:')).length === 0 &&
        badAssayToasts.some(t => /Skipped 1 damaged or incomplete item/i.test(t)),
        JSON.stringify({toasts: badAssayToasts, assaysOnTl: tlBadAssay.filter(s => s.k.startsWith('assay:'))}));

      // 4. Mixed valid + damaged assays keep valid assay and count only damaged ones; empty assays: [] reports 0 skipped
      const dMixedAssays = JSON.parse(JSON.stringify(base));
      dMixedAssays.name = 'Mixed Assays 1944';
      dMixedAssays.assays = [base.assays[0], corruptAssay, 42];

      await clearWatchedToasts(p);
      await p.setInputFiles('#projFile', {
        name: 'mixed_assays_1944.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(dMixedAssays))
      });
      await h.wait(2200);

      const mixedToasts = await takeWatchedToasts(p);
      const tlMixed = await h.timeline();
      T.check('mixed_assays_keep_valid_and_count_two_skipped',
        tlMixed.filter(s => s.k.startsWith('assay:')).length === 1 &&
        mixedToasts.some(t => /Skipped 2 damaged or incomplete items/i.test(t)),
        JSON.stringify({toasts: mixedToasts, assaysOnTl: tlMixed.filter(s => s.k.startsWith('assay:'))}));

      const dEmptyAssays = JSON.parse(JSON.stringify(base));
      dEmptyAssays.name = 'Empty Assays 1944';
      dEmptyAssays.assays = [];

      await clearWatchedToasts(p);
      await p.setInputFiles('#projFile', {
        name: 'empty_assays_1944.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(dEmptyAssays))
      });
      await h.wait(2200);

      const emptyToasts = await takeWatchedToasts(p);
      T.check('empty_assays_do_not_report_skipped',
        emptyToasts.some(t => /Opened empty_assays_1944\.json/i.test(t)) &&
        !emptyToasts.some(t => /Skipped/i.test(t)),
        JSON.stringify(emptyToasts));

      T.check('no_page_errors', errs.length === 0, errs.join(' | '));
    } finally {
      tmpFiles.forEach(f => { try { fs.unlinkSync(f); } catch (_) {} });
      await close();
    }
  });

  T.done();
})();
