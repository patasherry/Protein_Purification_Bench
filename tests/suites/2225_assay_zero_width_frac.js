// 2225 assay figure zero-width fraction: a zero-width fraction skipped by fracSegments falls back to its own logged x,
// not its neighbour's segment midpoint (#2225). Synthetic run and fractions assay, measured on exported SVG. UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2225_assay_zero_width_frac');
  await T.t('zero-width-fraction-x-position', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      const xs = Array.from({length: 13}, (_, i) => i);
      const ys = [2, 3, 5, 15, 40, 80, 100, 80, 40, 15, 5, 3, 2];
      await p.locator('#projFile').setInputFiles({
        name: 'zero_width_frac_2225.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({
          app: 'Protein Purification Bench', version: 1, schemaVersion: 1, name: 'Zero Width Frac 2225',
          opt: {protKda: 50}, prep: {on: true, name: 'Zero Width Frac 2225'},
          runs: [{
            id: 'r1', name: 'SEC Run', type: 'akta', inWf: true, uvi: 0,
            uvs: [{name: 'UV 280', yu: 'mAU', xs, ys}],
            fracs: [{x: 2, label: 'A1'}, {x: 5, label: 'A2'}, {x: 5, label: 'A3'}, {x: 9, label: 'A4'}],
            fracEnd: 11, shade: [], integ: []
          }],
          traces: [], gels: [], ndSamples: [],
          assays: [{
            id: 'a1', name: 'Frac activity', mode: 'fractions', runId: 'r1',
            display: {visible: true, placement: 'panel', yUnit: 'U/mL'},
            entries: [
              {fracLabel: 'A1', rawVals: [2], rawUnit: 'U/mL'},
              {fracLabel: 'A2', rawVals: [8], rawUnit: 'U/mL'},
              {fracLabel: 'A3', rawVals: [12], rawUnit: 'U/mL'},
              {fracLabel: 'A4', rawVals: [3], rawUnit: 'U/mL'}
            ]
          }]
        }))
      });
      await h.wait(450);
      await h.step('assay:a1');
      await h.wait(300);
      const svg = await h.exportSvg();
      const boxes = await h.svgBoxes(svg);
      const pts = await p.evaluate(raw => {
        const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
        const cs = [...doc.querySelectorAll('.assay-pt')].map(el => ({
          cx: parseFloat(el.getAttribute('cx')),
          cy: parseFloat(el.getAttribute('cy'))
        }));
        const ticks = [...doc.querySelectorAll('text')].filter(t => /^\d+$/.test(t.textContent.trim()))
          .map(t => ({v: +t.textContent.trim(), x: parseFloat(t.getAttribute('x')), y: parseFloat(t.getAttribute('y'))}))
          .filter(t => isFinite(t.x) && t.y > 100);
        return {cs, ticks};
      }, svg);
      /* deduce SVG x -> volume mL scale from the x-axis numeric ticks (largest y row of numeric ticks) */
      const maxTickY = Math.max(...pts.ticks.map(t => t.y));
      const xTicks = pts.ticks.filter(t => Math.abs(t.y - maxTickY) < 2 && t.v <= 15).sort((a, b) => a.v - b.v);
      const t0 = xTicks[0], t1 = xTicks[xTicks.length - 1];
      const toVol = cx => t0.v + (cx - t0.x) / (t1.x - t0.x) * (t1.v - t0.v);
      const vols = pts.cs.map(c => toVol(c.cx));
      /* entries order: A1 (x=3.5), A2 (x=5.0), A3 (x=7.0), A4 (x=10.0) */
      T.check('four-points-plotted', vols.length === 4 && boxes.clipped.length === 0, JSON.stringify({vols, clipped: boxes.clipped}));
      T.check('a2-at-logged-x-5-not-neighbour-7', vols.length === 4 && Math.abs(vols[1] - 5.0) < 0.15 && Math.abs(vols[2] - 7.0) < 0.15 && Math.abs(vols[1] - vols[2]) > 1.5, JSON.stringify({vols, xTicks}));
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });
  T.done();
})();
