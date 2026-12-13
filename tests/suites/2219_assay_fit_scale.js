// quick: ^activity assays
// quick: ^figure: shared bits
// 2219 assay figure: fitted curve and plotted points must use the same per-entry scale
// (rawUnit:'U' with volMl, and per-point protMgMl when displaying U/mg) (#2219).
// Synthetic project JSON, exported SVG geometry, UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2219_assay_fit_scale');

  /* Measure max |curveY(cx) - cy| across all .assay-pt circles and .assay-fit-curve in an exported SVG */
  const maxCurvePointDist = async (p, svg) => p.evaluate(svgText => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden';
    wrap.innerHTML = svgText;
    document.body.appendChild(wrap);
    try {
      const s = wrap.querySelector('svg');
      if (!s) return {err: 'no svg'};
      const curve = s.querySelector('path.assay-fit-curve');
      if (!curve) return {err: 'no assay-fit-curve'};
      const d = curve.getAttribute('d') || '';
      const segs = [];
      const re = /([ML])\s*([-+]?\d*\.?\d+(?:e[-+]?\d+)?)\s+([-+]?\d*\.?\d+(?:e[-+]?\d+)?)/gi;
      let m;
      while ((m = re.exec(d)) !== null) segs.push([Number(m[2]), Number(m[3])]);
      if (segs.length < 2) return {err: 'curve too short'};
      const pts = Array.from(s.querySelectorAll('circle.assay-pt')).map(c => ({
        cx: Number(c.getAttribute('cx')),
        cy: Number(c.getAttribute('cy'))
      }));
      if (!pts.length) return {err: 'no assay-pt circles'};
      const evalCurveY = x => {
        for (let i = 0; i < segs.length - 1; i++) {
          const [x0, y0] = segs[i], [x1, y1] = segs[i + 1];
          if ((x >= x0 && x <= x1) || (x >= x1 && x <= x0)) {
            const dx = x1 - x0;
            return dx === 0 ? (y0 + y1) / 2 : y0 + (y1 - y0) * (x - x0) / dx;
          }
        }
        return null;
      };
      const dists = pts.map(pt => {
        const cyFit = evalCurveY(pt.cx);
        return cyFit == null ? Infinity : Math.abs(cyFit - pt.cy);
      });
      return {nPts: pts.length, maxDist: Math.max(...dists), dists};
    } finally { wrap.remove(); }
  }, svg);

  const makeProj = (entries, yUnit) => ({
    app: 'Protein Purification Bench', version: 1, schemaVersion: 1, name: 'Assay Scale 2219',
    opt: {protKda: 50}, prep: {on: true, name: 'Assay Scale 2219'},
    runs: [{id: 'r1', name: 'IMAC', type: 'akta', uvs: [{name: 'UV 280', unit: 'mAU', xs: [0, 5, 10], ys: [0, 100, 0]}]}],
    traces: [], gels: [], nanodrop: [],
    assays: [{
      id: 'a1', name: 'Kinetics 2219', mode: 'kinetics', runId: 'r1', stepId: 'r1',
      entries,
      display: {yUnit: yUnit || 'U/mL', placement: 'panel', showErr: 'sd'}
    }]
  });

  await T.t('kinetics-u-with-volml', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      /* Exact MM: Vmax = 100 U/mL, Km = 0.2 mM, stored as rawUnit:'U' with volMl = 0.5 mL (so raw U = 50 * [S]/(0.2+[S])) */
      const entries = [
        {conc: 0.05, concUnit: 'mM', rawVals: [10], rawUnit: 'U', dil: 1, volMl: 0.5},
        {conc: 0.2, concUnit: 'mM', rawVals: [25], rawUnit: 'U', dil: 1, volMl: 0.5},
        {conc: 1.0, concUnit: 'mM', rawVals: [41.6667], rawUnit: 'U', dil: 1, volMl: 0.5},
        {conc: 4.0, concUnit: 'mM', rawVals: [47.619], rawUnit: 'U', dil: 1, volMl: 0.5}
      ];
      await p.locator('#projFile').setInputFiles({
        name: 'u_vol_2219.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(makeProj(entries, 'U/mL')))
      });
      await h.wait(400);
      await h.step('assay:a1');
      await h.wait(300);
      const svg = await h.exportSvg();
      const res = await maxCurvePointDist(p, svg);
      T.check('u-volml.curve-passes-through-points', !res.err && res.nPts === 4 && res.maxDist < 2, JSON.stringify(res));
      T.check('u-volml.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('kinetics-per-point-mgml', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      /* Exact MM in U/mg: Vmax = 100 U/mg, Km = 0.2 mM, with different protMgMl per point */
      const entries = [
        {conc: 0.05, concUnit: 'mM', rawVals: [20], rawUnit: 'U/mL', dil: 1, protMgMl: 1.0},
        {conc: 0.2, concUnit: 'mM', rawVals: [100], rawUnit: 'U/mL', dil: 1, protMgMl: 2.0},
        {conc: 1.0, concUnit: 'mM', rawVals: [333.3333], rawUnit: 'U/mL', dil: 1, protMgMl: 4.0},
        {conc: 4.0, concUnit: 'mM', rawVals: [47.619], rawUnit: 'U/mL', dil: 1, protMgMl: 0.5}
      ];
      await p.locator('#projFile').setInputFiles({
        name: 'per_pt_mgml_2219.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(makeProj(entries, 'U/mg')))
      });
      await h.wait(400);
      await h.step('assay:a1');
      await h.wait(300);
      const svg = await h.exportSvg();
      const res = await maxCurvePointDist(p, svg);
      T.check('per-pt-mgml.curve-passes-through-points', !res.err && res.nPts === 4 && res.maxDist < 2, JSON.stringify(res));
      T.check('per-pt-mgml.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
