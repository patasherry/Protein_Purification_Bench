// 2261 assay coverage: profile mode + 'Optimal activity', multi-series rel%, Hill & Haldane curves in exported SVG,
// and summary table fraction-pool activity row (#2261). Synthetic data, UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2261_assay_coverage');
  const loadProj = async (p, h, name, data) => {
    await p.locator('#projFile').setInputFiles({
      name,
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(Object.assign({
        app: 'Protein Purification Bench', version: 1, schemaVersion: 1, name,
        opt: {protKda: 50}, prep: {on: true, name}, runs: [], traces: [], gels: [], ndSamples: [], assays: []
      }, data)))
    });
    await h.wait(450);
  };

  await T.t('profile-mode-and-optimal-activity', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      await loadProj(p, h, 'prof_2261.json', {
        assays: [{
          id: 'a_prof', name: 'pH profile', mode: 'profile',
          protocol: {substrate: 'ATP', buffer: '50 mM Bis-Tris/Tris', tempC: 25},
          display: {visible: true, placement: 'panel', yUnit: 'U/mL'},
          entries: [
            {group: 'pH', xLabel: '6.0', xNum: 6.0, rawVals: [2.1, 2.3], rawUnit: 'U/mL'},
            {group: 'pH', xLabel: '7.0', xNum: 7.0, rawVals: [6.4, 6.6], rawUnit: 'U/mL'},
            {group: 'pH', xLabel: '7.5', xNum: 7.5, rawVals: [9.8, 10.2], rawUnit: 'U/mL'},
            {group: 'pH', xLabel: '8.0', xNum: 8.0, rawVals: [7.5, 7.7], rawUnit: 'U/mL'},
            {group: 'pH', xLabel: '9.0', xNum: 9.0, rawVals: [3.1, 3.3], rawUnit: 'U/mL'}
          ]
        }]
      });
      await h.step('assay:a_prof');
      await h.wait(300);
      const svg = await h.exportSvg();
      const boxes = await h.svgBoxes(svg);
      const ptCount = await p.evaluate(raw => new DOMParser().parseFromString(raw, 'image/svg+xml').querySelectorAll('.assay-pt').length, svg);
      const texts = boxes.texts.map(t => t.t.replace(/\s+/g, ' ').trim());
      T.check('profile.svg-renders-points-and-ph', ptCount === 5 && texts.includes('pH') && boxes.clipped.length === 0, JSON.stringify({ptCount, texts, clipped: boxes.clipped}));
      await h.step('figure');
      await h.wait(250);
      const m = await h.methods();
      T.check('profile.methods-optimal-activity', /Optimal activity \(pH profile\) was observed at 7\.5 \(10\.00 U\/mL\)/.test(m), m);
      T.check('profile.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('relpct-multi-series', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      const S = [0.1, 0.25, 0.5, 1.0, 2.5, 5.0];
      await loadProj(p, h, 'relpct_2261.json', {
        assays: [{
          id: 'a_rel', name: 'Rel% kinetics', mode: 'kinetics',
          protocol: {substrate: 'NAD+', buffer: '50 mM Tris', pH: 7.5, tempC: 25},
          display: {visible: true, placement: 'panel', yUnit: 'rel%'},
          fit: {model: 'mm', weight: 'none'},
          entries: [
            ...S.map(s => ({conc: s, concUnit: 'mM', series: 'WT', rawVals: [+(20 * s / (0.5 + s)).toFixed(4)], rawUnit: 'U/mL'})),
            ...S.map(s => ({conc: s, concUnit: 'mM', series: 'Mut', rawVals: [+(8 * s / (1.0 + s)).toFixed(4)], rawUnit: 'U/mL'}))
          ]
        }]
      });
      await h.step('assay:a_rel');
      await h.wait(300);
      const svg = await h.exportSvg();
      const boxes = await h.svgBoxes(svg);
      const texts = boxes.texts.map(t => t.t.replace(/\s+/g, ' ').trim());
      const curves = await p.evaluate(raw => new DOMParser().parseFromString(raw, 'image/svg+xml').querySelectorAll('.assay-fit-curve').length, svg);
      T.check('relpct.axis-100-and-two-series', curves === 2 && texts.includes('Relative activity (%)') && texts.includes('100') && texts.some(t => /^WT:/.test(t)) && texts.some(t => /^Mut:/.test(t)) && boxes.clipped.length === 0, JSON.stringify({curves, texts, clipped: boxes.clipped}));
      T.check('relpct.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('hill-and-haldane-curves-in-svg', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      const hillS = [0.25, 0.5, 1.0, 1.5, 2.0, 3.0, 5.0, 10.0];
      const siS = [0.05, 0.1, 0.25, 0.5, 1.0, 2.0, 4.0, 8.0, 15.0, 30.0];
      await loadProj(p, h, 'curves_2261.json', {
        assays: [
          {
            id: 'a_hill', name: 'Hill enzyme', mode: 'kinetics',
            protocol: {substrate: 'ATP', buffer: '50 mM Tris', pH: 7.5, tempC: 25},
            display: {visible: true, placement: 'panel', yUnit: 'U/mL'},
            fit: {model: 'hill', weight: 'none'},
            entries: hillS.map(s => ({conc: s, concUnit: 'mM', rawVals: [+(80 * Math.pow(s, 2.5) / (Math.pow(2.0, 2.5) + Math.pow(s, 2.5))).toFixed(4)], rawUnit: 'U/mL'}))
          },
          {
            id: 'a_haldane', name: 'Haldane enzyme', mode: 'kinetics',
            protocol: {substrate: 'S', buffer: '50 mM Tris', pH: 7.5, tempC: 25},
            display: {visible: true, placement: 'panel', yUnit: 'U/mL'},
            fit: {model: 'subInhib', weight: 'none'},
            entries: siS.map(s => ({conc: s, concUnit: 'mM', rawVals: [+(200 * s / (0.4 + s * (1 + s / 10.0))).toFixed(4)], rawUnit: 'U/mL'}))
          }
        ]
      });
      const parseCurveYs = raw => {
        const d = new DOMParser().parseFromString(raw, 'image/svg+xml').querySelector('.assay-fit-curve')?.getAttribute('d') || '';
        return [...d.matchAll(/[ML]([\d.-]+) ([\d.-]+)/g)].map(m => ({x: +m[1], y: +m[2]}));
      };
      await h.step('assay:a_hill');
      await h.wait(300);
      const svgHill = await h.exportSvg();
      const boxesHill = await h.svgBoxes(svgHill);
      const hillPts = await p.evaluate(parseCurveYs, svgHill);
      const hillTexts = boxesHill.texts.map(t => t.t.replace(/\s+/g, ' ').trim());
      const hillCard = (await p.locator('.assay-card[data-assay-id="a_hill"] .assay-fit').textContent().catch(() => '')).replace(/\s+/g, ' ');
      /* Sigmoidal Hill curve (nH = 2.5): initial slope near S=0 is much flatter than near K0.5 */
      const dy0 = hillPts.length > 5 ? hillPts[0].y - hillPts[2].y : 0;
      const dyMid = hillPts.length > 25 ? hillPts[15].y - hillPts[25].y : 0;
      T.check('hill.curve-and-params-in-svg', hillPts.length > 50 && dyMid > dy0 && hillTexts.some(t => /K₀\.₅ = 2\.00 mM/.test(t)) && /n 2\.5/.test(hillCard) && boxesHill.clipped.length === 0, JSON.stringify({len: hillPts.length, dy0, dyMid, hillTexts, hillCard, clipped: boxesHill.clipped}));

      await h.step('assay:a_haldane');
      await h.wait(300);
      const svgHal = await h.exportSvg();
      const boxesHal = await h.svgBoxes(svgHal);
      const halPts = await p.evaluate(parseCurveYs, svgHal);
      const halTexts = boxesHal.texts.map(t => t.t.replace(/\s+/g, ' ').trim());
      const halCard = (await p.locator('.assay-card[data-assay-id="a_haldane"] .assay-fit').textContent().catch(() => '')).replace(/\s+/g, ' ');
      /* Substrate-inhibition curve peaks early (min SVG y) then drops back down toward the right edge */
      const minSvgY = halPts.length ? Math.min(...halPts.map(q => q.y)) : 0;
      const endSvgY = halPts.length ? halPts[halPts.length - 1].y : 0;
      T.check('haldane.curve-and-ki-in-svg', halPts.length > 50 && endSvgY - minSvgY > 40 && halTexts.some(t => /Km = 0\.40 mM/.test(t)) && /Ki 10\./.test(halCard) && boxesHal.clipped.length === 0, JSON.stringify({len: halPts.length, minSvgY, endSvgY, halTexts, halCard, clipped: boxesHal.clipped}));
      T.check('curves.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('summary-fraction-pool-row', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      const xs = Array.from({length: 11}, (_, i) => i);
      const ys = [1, 30, 80, 30, 5, 2, 1, 1, 1, 1, 1];
      await loadProj(p, h, 'sum_pool_2261.json', {
        runs: [{
          id: 'r1', name: 'SEC Pool Run', type: 'akta', inWf: true, uvi: 0,
          uvs: [{name: 'UV 280', yu: 'mAU', xs, ys}],
          fracs: [{x: 0, label: 'F1'}, {x: 2, label: 'F2'}, {x: 4, label: 'F3'}],
          fracEnd: 6, shade: 'F1-F2', integ: []
        }],
        ndSamples: [{id: 'nd1', name: 'SEC Pool', conc: 2.0, runId: 'r1', vol: 4.0}],
        assays: [{
          id: 'a_frac', name: 'Fraction activity', mode: 'fractions', runId: 'r1',
          display: {visible: true, placement: 'track', yUnit: 'U/mL'},
          entries: [
            {fracLabel: 'F1', rawVals: [4.0], rawUnit: 'U/mL'},
            {fracLabel: 'F2', rawVals: [8.0], rawUnit: 'U/mL'}
          ]
        }]
      });
      await h.step('figure');
      await h.wait(350);
      const tbl = await h.sumTable();
      const hdr = tbl[0] || [];
      const iTot = hdr.indexOf('Total activity (U)');
      const iSa = hdr.indexOf('Specific activity (U/mg)');
      const row = tbl.find(r => /Size exclusion|SEC Pool/i.test(r[0]));
      T.check('summary.pool-activity-row', !!(row && iTot >= 0 && iSa >= 0 && row[iTot] === '24.00' && row[iSa] === '3.00'), JSON.stringify({hdr, row}));
      T.check('summary.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });
  T.done();
})();
