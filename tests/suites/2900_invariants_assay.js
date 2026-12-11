// 2900 invariants, activity assays: rules that must hold whatever the input, not only for the case one issue named. A baseline row reads
// 1.00× and 100%, wherever it sits and whatever split comes before it. A fitted curve stays inside its plot box. Each PR in the assay series
// (#2287 to #2325) passed its own check and still broke one of these (review of 2026-12-11). A new number joins this file when such a rule
// applies to it. Synthetic data, UI and DOM only.
// quick: ^activity assays
const fs = require('fs');
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2900_invariants_assay');
  const STEPS = 'Step,Volume (mL),Dilution,Protein (mg/mL),Rep1,Rep2,Rep3\n' +
    'Blank,,,,0.002,0.002,0.003\n' +
    'Clarified lysate,40,10,12.0,0.110,0.112,0.108\n' +
    'IMAC pool,8,5,3.0,0.150,0.148,0.152\n' +
    'SEC pool,4,2,1.2,0.090,0.092,0.091';
  const openDetails = async l => l.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });
  const fillCard = async (h, card) => {
    for (const [k, v] of [['eps_mM', 6.22], ['rxnVolMl', 1], ['enzVolMl', 0.01]]) {
      const l = card.locator(`[data-ap="${k}"]`); await openDetails(l); await l.fill(String(v)); await l.dispatchEvent('input'); await h.wait(120);
    }
    await h.wait(300);
  };
  const readRows = card => card.locator('.assay-tbl tr[data-entry-idx]').evaluateAll(rs => rs.map(r => ({
    fold: (r.querySelector('.as-fold') || {}).textContent?.trim() || '',
    yld: (r.querySelector('.as-yld') || {}).textContent?.trim() || ''
  })));
  const pasteSteps = async (p, h) => {
    await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
    await p.locator('#assayOpenBtn').click(); await h.wait(200); await p.click('#assayPasteToggle');
    await p.fill('#assayPaste', STEPS); await p.click('#assayPasteGo'); await h.wait(400);
    const card = p.locator('#assayPanel .assay-card').first();
    await fillCard(h, card);
    return card;
  };
  const isOne = s => /^1\.00×$/.test(s), isHundred = s => /^100(\.0+)?%$/.test(s);

  /* The first row is the baseline when no row says otherwise. */
  await T.t('baseline-default', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      const rows = await readRows(await pasteSteps(p, h));
      T.check('baseline.default.fold-1', rows[0] && isOne(rows[0].fold), JSON.stringify(rows));
      T.check('baseline.default.yield-100', rows[0] && isHundred(rows[0].yld), JSON.stringify(rows));
      T.check('baseline.default.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  /* A row marked as baseline after a split (half of the lysate kept back) still reads 1.00× and 100%: the split before it is not counted
     against it (#2302 printed 200.0%). The marks are set in a saved project, which is how a project carries them today, and loaded back. */
  await T.t('baseline-after-split', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await pasteSteps(p, h);
      const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('#projSave')]);
      const saved = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
      const a = saved.assays && saved.assays[0], es = a && a.entries;
      T.check('baseline.split.project-has-entries', Array.isArray(es) && es.length >= 3, JSON.stringify(a || null).slice(0, 300));
      if (Array.isArray(es) && es.length >= 3) {
        es[0].splitFactor = 0.5; es.forEach((e, i) => { e.isBaseline = i === 1; });
        await p.click('#homeBtn'); await h.wait(250);
        await p.setInputFiles('#projFile', {name: 'invariant_split.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved))});
        await h.wait(700);
        if (!(await p.locator('#assayPanel .assay-card').count())) { await p.locator('#assayOpenBtn').click().catch(() => {}); await h.wait(300); }
        const card = p.locator('#assayPanel .assay-card').first();
        const rows = await readRows(card);
        T.check('baseline.split.fold-1', rows[1] && isOne(rows[1].fold), JSON.stringify(rows));
        T.check('baseline.split.yield-100', rows[1] && isHundred(rows[1].yld), JSON.stringify(rows));
      }
      T.check('baseline.split.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  /* A fitted curve stays inside the figure on a log [S] axis, even for data far from saturation (#2305 drew it 352 px above a 187 px figure). */
  await T.t('fit-curve-inside-plot', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200); await p.click('#assayPasteToggle');
      const S = [0.001, 0.003, 0.01, 0.03, 0.1], Km = 10, Vmax = 50;  // all well below Km: the fit runs far above the data
      await p.fill('#assayPaste', 'Substrate (mM),Rate,Unit\n' + S.map(s => `${s},${(Vmax*s/(Km + s)).toFixed(5)},U/mL`).join('\n'));
      await p.click('#assayPasteGo'); await h.wait(400);
      const card = p.locator('#assayPanel .assay-card').first();
      const chk = card.locator('[data-ad="logX"]');
      if (await chk.count()) { await chk.check(); await h.wait(250); }
      await card.locator('[data-assay-act="view"]').click(); await h.wait(300);
      const svg = await h.exportSvg();
      const out = await p.evaluate(raw => {
        const doc = new DOMParser().parseFromString(raw, 'image/svg+xml'), root = doc.documentElement;
        const vb = (root.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
        const W = vb.length === 4 ? vb[2] : parseFloat(root.getAttribute('width')), Ht = vb.length === 4 ? vb[3] : parseFloat(root.getAttribute('height'));
        const paths = [...doc.querySelectorAll('.assay-fit-curve')];
        const pts = paths.flatMap(el => [...(el.getAttribute('d') || '').matchAll(/[-+]?\d*\.?\d+(?:e[-+]?\d+)?[\s,]+[-+]?\d*\.?\d+(?:e[-+]?\d+)?/gi)].map(m => m[0].trim().split(/[\s,]+/).map(Number)));
        const clipped = paths.some(el => { for (let n = el; n && n.getAttribute; n = n.parentNode) if (n.getAttribute('clip-path')) return true; return false; });
        return {W, Ht, n: pts.length, clipped, outside: pts.filter(([x, y]) => x < 0 || y < 0 || x > W || y > Ht).slice(0, 5)};
      }, svg);
      T.check('fit-curve.drawn', out.n > 0, JSON.stringify(out));
      T.check('fit-curve.inside-figure', out.n > 0 && (out.clipped || !out.outside.length), JSON.stringify(out));
      T.check('fit-curve.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
