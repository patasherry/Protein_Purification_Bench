// 2237 assay fits: the kinetics card warns when the design leaves the fit poorly determined (STRENDA: [S] should span about 0.2–5 Km):
// Km above the highest [S] (Vmax extrapolated), lowest [S] above Km, relative SE over 50%, fewer than 5 distinct [S], and Ki over 10× the
// highest [S]. The fitted values are unchanged (#2237). Synthetic Michaelis-Menten / Haldane rates in µM/min, pasted. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2237_assay_fit_design');
  const assayCase = async (csv, model) => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200); await p.click('#assayPasteToggle'); await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(400);
      const card = () => p.locator('#assayPanel .assay-card').first();
      if (model) { await card().locator('[data-af="model"]').selectOption(model); await h.wait(500); }
      const fit = (await card().locator('.assay-fit').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
      const warn = (await card().locator('.af-warn').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
      return {fit, warn, errs, close};
    } catch (e) { await close(); throw e; }
  };
  const mm = (S, Vm, Km, noise = []) => 'Substrate (uM),Rate,Unit\n' + S.map((s, i) => `${s},${(Vm*s/(Km + s)*(1 + (noise[i % noise.length] || 0))).toFixed(6)},uM/min`).join('\n');
  const nz = [0.01, -0.012, 0.008, -0.009, 0.011, -0.007, 0.006];

  await T.t('extrapolated', async () => {
    /* Km = 30 µM, highest [S] = 10 µM = Km/3 */
    const r = await assayCase(mm([0.5, 1, 2, 4, 6, 8, 10], 50, 30, nz));
    try {
      T.check('extrapolated.fit-shown', /Km [\d.]+/.test(r.fit), r.fit);
      T.check('extrapolated.warns-vmax-extrapolated', /Vmax extrapolated/.test(r.warn), r.warn);
      T.check('no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });
  await T.t('well-designed', async () => {
    /* Km = 1 µM, [S] 0.2–5 µM, 6 distinct, 1% noise: no design warning */
    const r = await assayCase(mm([0.2, 0.5, 1, 2, 3, 5], 50, 1, nz));
    try { T.check('good.no-design-warning', !/extrapolated|lowest \[S\]|Poorly determined|Fewer than 5|barely sampled/.test(r.warn), r.warn); } finally { await r.close(); }
  });
  await T.t('low-s-above-km', async () => {
    /* Km = 0.1 µM, lowest [S] = 0.5 µM */
    const r = await assayCase(mm([0.5, 1, 2, 4, 8], 50, 0.1, nz));
    try { T.check('low.warns-lowest-above-km', /lowest \[S\] is above Km/.test(r.warn), r.warn); } finally { await r.close(); }
  });
  await T.t('few-distinct', async () => {
    /* three distinct [S] in duplicate */
    const r = await assayCase(mm([0.2, 0.2, 1, 1, 5, 5], 50, 1, nz));
    try { T.check('few.warns-fewer-than-5', /Fewer than 5 distinct \[S\] \(3\)/.test(r.warn), r.warn); } finally { await r.close(); }
  });
  await T.t('noisy', async () => {
    /* ±35% noise around Km = 1 µM: Km's relative SE is over 50% */
    const r = await assayCase(mm([0.2, 0.5, 1, 2, 3, 5], 50, 1, [0.35, -0.35, 0.3, -0.3, 0.35, -0.35]));
    try { T.check('noisy.warns-relative-se', /Poorly determined: relative SE over 50% for [^.]*Km/.test(r.warn), r.warn + ' || ' + r.fit); } finally { await r.close(); }
  });
  await T.t('ki-far', async () => {
    /* Haldane, Km = 0.5 µM, Ki = 50 µM, highest [S] = 4 µM: Ki = 12.5× max [S] */
    const S = [0.1, 0.25, 0.5, 1, 2, 3, 4], csv = 'Substrate (uM),Rate,Unit\n' + S.map((s, i) => `${s},${(80*s/(0.5 + s + s*s/50)*(1 + nz[i]*0.1)).toFixed(6)},uM/min`).join('\n');
    const r = await assayCase(csv, 'subInhib');
    try { T.check('ki.warns-over-10x', /Ki is over 10× the highest \[S\]/.test(r.warn), r.warn + ' || ' + r.fit); } finally { await r.close(); }
  });
  T.done();
})();
