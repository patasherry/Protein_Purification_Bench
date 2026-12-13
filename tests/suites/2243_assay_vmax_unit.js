// 2243 assay figure Vmax unit: the fit-parameter text and the multi-series legend give Vmax with its rate unit (the y-axis unit) (#2243).
// Synthetic Michaelis-Menten rates in U/mL, no [E], so the figure reports Vmax rather than kcat. Exported SVG only, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2243_assay_vmax_unit');
  /* Quick mode with a run loaded, paste a kinetics table, show the assay figure tab and return the exported SVG's texts */
  const figTexts = async (csv, yUnit) => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200); await p.click('#assayPasteToggle'); await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(400);
      if (yUnit) { const sel = p.locator('#assayPanel .assay-card select[data-ad="yUnit"]').first(); await sel.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } }); await sel.selectOption(yUnit); await h.wait(300); }
      const tab = p.locator('.figtab[data-fig^="assay:"]').first(); if (await tab.isVisible()) { await tab.click(); await h.wait(300); }
      const b = await h.svgBoxes(await h.exportSvg());
      return {texts: b.texts.map(t => t.t.replace(/\s+/g, ' ').trim()), errs: errs.slice(), close};
    } catch (e) { await close(); throw e; }
  };
  const ONE = '[S] (mM),Rep1,Rep2,Rep3,Unit\n0.05,48,50,52,U/mL\n0.2,115,120,125,U/mL\n1.0,175,180,185,U/mL\n4.0,195,200,205,U/mL\n';
  await T.t('single', async () => {
    const r = await figTexts(ONE);
    try {
      const v = r.texts.find(t => /^Vmax =/.test(t)) || '';
      T.check('single.vmax-has-unit', /^Vmax = [\d.]+ U\/mL$/.test(v), JSON.stringify(r.texts));
      T.check('single.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });
  await T.t('single-nkat', async () => {
    const r = await figTexts(ONE, 'nkat/mL');
    try {
      const v = r.texts.find(t => /^Vmax =/.test(t)) || '';
      T.check('single-nkat.vmax-has-unit', /^Vmax = [\d.]+ nkat\/mL$/.test(v), JSON.stringify(r.texts));
    } finally { await r.close(); }
  });
  const MULTI = ['Series,[S] (mM),Rep1,Rep2,Rep3,Unit', 'WT,0.1,46,50,54,U/mL', 'WT,0.25,95,100,105,U/mL', 'WT,1.0,154,160,166,U/mL', 'WT,4.0,185,190,195,U/mL', 'M,0.1,10,12,14,U/mL', 'M,0.25,25,28,31,U/mL', 'M,1.0,66,70,74,U/mL', 'M,4.0,96,100,104,U/mL'].join('\n');
  await T.t('multi', async () => {
    const r = await figTexts(MULTI);
    try {
      const leg = r.texts.filter(t => /^(WT|M):.*Vmax/.test(t));
      T.check('multi.legend-vmax-has-unit', leg.length === 2 && leg.every(t => /Vmax [\d.]+ U\/mL$/.test(t)), JSON.stringify(r.texts));
    } finally { await r.close(); }
  });
  T.done();
})();
