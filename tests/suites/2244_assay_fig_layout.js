// 2244 assay figure layout: the single-series fit-parameter text stays off the data points (a substrate-inhibition curve falls
// at the bottom right, where the text used to be pinned), and rotated step labels stay clear of the x-axis title (#2244).
// Synthetic data only, measured on the exported SVG with the harness. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2244_assay_fig_layout');
  const ov = (a, b) => a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom;
  /* Quick mode with a run loaded, paste an assay table, optionally pick a fit model, show the assay tab, export the SVG */
  const figBoxes = async (csv, model) => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200); await p.click('#assayPasteToggle'); await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(400);
      if (model) { const sel = p.locator('#assayPanel .assay-card select[data-af="model"]').first(); await sel.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } }); await sel.selectOption(model); await h.wait(400); }
      const tab = p.locator('.figtab[data-fig^="assay:"]').first(); if (await tab.isVisible()) { await tab.click(); await h.wait(300); }
      const svg = await h.exportSvg(), b = await h.svgBoxes(svg);
      /* every data glyph's box, rendered from the same saved SVG */
      const pg = await p.context().newPage();
      let pts = [];
      try { await pg.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0;padding:0">' + svg + '</body>'); pts = await pg.$$eval('.assay-pt', es => es.map(e => { const r = e.getBoundingClientRect(); return {x: r.x, y: r.y, right: r.right, bottom: r.bottom}; })); } finally { await pg.close(); }
      return {b, pts, errs: errs.slice(), close};
    } catch (e) { await close(); throw e; }
  };
  /* Haldane data: v = 200 S / (0.4 + S + S²/0.5), peaking near S = 0.45 and falling to a tenth of the peak by S = 12, so the
     high-[S] points lie in the bottom-right corner where main pinned the fit text */
  const hal = s => 200*s/(0.4 + s + s*s/0.5);
  const SI = '[S] (mM),Rep1,Rep2\n' + [0.05, 0.1, 0.2, 0.4, 0.8, 1.5, 3, 5, 8, 12].map(s => `${s},${(hal(s)*0.99).toFixed(2)},${(hal(s)*1.01).toFixed(2)}`).join('\n');
  await T.t('haldane', async () => {
    const r = await figBoxes(SI, 'subInhib');
    try {
      const par = r.b.texts.filter(t => /^(Km|Vmax|kcat|R²|Ki) =/.test(t.t.trim()));
      const hits = par.filter(t => r.pts.some(q => ov(t, q))).map(t => t.t);
      T.check('haldane.params-shown', par.length >= 2 && r.pts.length >= 8, JSON.stringify({par: par.map(t => t.t), n: r.pts.length}));
      T.check('haldane.params-off-points', par.length >= 2 && hits.length === 0, JSON.stringify({hits, par, pts: r.pts}));
      T.check('haldane.no-clipped-text', r.b.clipped.length === 0, JSON.stringify(r.b.clipped));
      T.check('haldane.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });
  /* steps with long, wide names: rotated labels (truncated at 12 characters) must end above the x-axis title */
  const STEPS = 'Step,Rep1,Rep2\nWWWWWWWWWWWWWW lysate,1.2,1.3\nMMMMMMMMMMMMMM IMAC,0.9,1.0\nWWWWWWWWWWWWWW SEC,0.6,0.7\nMMMMMMMMMMMMMM pool,0.5,0.6\nWWWWWWWWWWWWWW final,0.4,0.45';
  await T.t('rot-labels', async () => {
    const r = await figBoxes(STEPS);
    try {
      const title = r.b.texts.find(t => t.t.trim() === 'Purification step');
      const cats = r.b.texts.filter(t => /^[WM]{3,}/.test(t.t.trim()));
      const hits = title ? cats.filter(t => ov(t, title)).map(t => ({t: t.t, bottom: t.bottom})) : ['no title'];
      T.check('rot-labels.clear-of-axis-title', !!title && cats.length >= 3 && hits.length === 0, JSON.stringify({hits, title, n: cats.length}));
      T.check('rot-labels.no-clipped-text', r.b.clipped.length === 0, JSON.stringify(r.b.clipped));
    } finally { await r.close(); }
  });
  T.done();
})();
