// 2396 multi-series assay legends stay inside narrow composite workflow panels (measured on exported SVG) and single-series Hill / Haldane plots annotate nH and Ki (#2396).
// quick: ^figure: shared bits$
const {open, H, suite, fits} = require('../lib/harness');
(async () => {
  const T = suite('2396_assay_legend_fit_annot');

  await T.t('workflow-narrow-panel-legend-fits-and-hill-ki-annotated', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      const S = [0.02, 0.06, 0.12, 0.25, 0.5, 1.0];
      const hillS = [10, 20, 40, 60, 80, 100, 140];
      const siS = [0.01, 0.02, 0.05, 0.1, 0.3, 1.0, 3.0];
      const mkRun = (id, nm) => ({
        id, name: nm, type: 'akta', inWf: true,
        uvs: [{name: 'UV 280', unit: 'mAU', xs: [0, 5, 10], ys: [0, 100, 0]}]
      });
      const proj = {
        app: 'Protein Purification Bench', version: 1, schemaVersion: 1, name: 'Legend & Annot 2396',
        opt: {wfLayout: 'row', wfW: 7.2}, prep: {on: true, name: 'Legend 2396'},
        runs: [mkRun('r1', 'IMAC'), mkRun('r2', 'IEX'), mkRun('r3', 'SEC')],
        traces: [], gels: [], ndSamples: [],
        assays: [
          {
            id: 'a_multi', name: 'Multi-series MM', mode: 'kinetics',
            display: {visible: true, placement: 'panel'},
            entries: [
              ...S.map(s => ({conc: s, concUnit: 'mM', series: 'WWWWWWWWWWWWWWWT', rawVals: [+(200 * s / (0.06 + s)).toFixed(2)], rawUnit: 'U/mL'})),
              ...S.map(s => ({conc: s, concUnit: 'mM', series: 'MMMMMMMMMMMMMUT', rawVals: [+(120 * s / (0.08 + s)).toFixed(2)], rawUnit: 'U/mL'}))
            ]
          },
          {
            id: 'a_hill', name: 'Hill Cooperativity', mode: 'kinetics',
            fit: {model: 'hill'},
            display: {visible: true, placement: 'panel'},
            entries: hillS.map(s => ({conc: s, concUnit: 'µM', rawVals: [+(100 * Math.pow(s, 2.7) / (Math.pow(27, 2.7) + Math.pow(s, 2.7))).toFixed(3)], rawUnit: 'U/mL'}))
          },
          {
            id: 'a_si', name: 'Haldane Inhibition', mode: 'kinetics',
            fit: {model: 'subInhib'},
            display: {visible: true, placement: 'panel'},
            entries: siS.map(s => ({conc: s, concUnit: 'M', rawVals: [+(0.09 * s / (0.02 + s + (s * s) / 1.5)).toFixed(5)], rawUnit: 'dA/min'}))
          }
        ]
      };

      await p.locator('#projFile').setInputFiles({
        name: 'legend_2396.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(proj))
      });
      await h.wait(500);
      await h.step('figure'); await h.wait(350);

      const wfSvg = await h.exportSvg();
      const wfBox = await h.svgBoxes(wfSvg);
      T.check('wf.no-clipped-text', wfBox.clipped.length === 0, JSON.stringify(wfBox.clipped));

      /* Measure the multi-series legend items against their own sub-panel's x-axis line in the exported workflow SVG */
      const legGeom = await p.evaluate(raw => {
        const host = document.createElement('div');
        host.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden';
        host.innerHTML = raw;
        document.body.appendChild(host);
        const gPlot = host.querySelector('g.assay-panel-plot[data-assay-id="a_multi"]');
        const panelG = gPlot && gPlot.parentElement;
        const axisLines = panelG ? [...panelG.querySelectorAll('line')].map(l => l.getBoundingClientRect()) : [];
        const maxAxisRight = axisLines.length ? Math.max(...axisLines.map(r => r.right)) : 0;
        const legItems = gPlot ? [...gPlot.querySelectorAll('text.assay-legend-item')].map(t => {
          const r = t.getBoundingClientRect();
          return {t: t.textContent, right: r.right, w: r.width};
        }) : [];
        host.remove();
        return {maxAxisRight, legItems};
      }, wfSvg);

      T.check('wf.multi-legend-fits-within-panel-plot-width',
        legGeom.legItems.length === 2 && legGeom.maxAxisRight > 0 && legGeom.legItems.every(it => it.right <= legGeom.maxAxisRight + 2),
        JSON.stringify(legGeom));

      const texts = wfBox.texts.map(q => q.t.trim());
      T.check('annot.hill-nH-shown-in-svg', texts.some(t => /^nH = 2\.70$/.test(t)), JSON.stringify(texts));
      T.check('annot.subInhib-Ki-shown-in-svg', texts.some(t => /^Ki = 1\.50 M$/.test(t)), JSON.stringify(texts));
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
