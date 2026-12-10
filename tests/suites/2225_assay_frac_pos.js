// quick: ^activity assays
// quick: ^figure: ÄKTA
// 2225 assay fraction placement (#2225):
// When a fraction has zero width (next fraction starts at the same x), assayFracMatch must fall back to run.fracs[idx].x
// rather than indexing into the shifted fracSegments array (which placed the activity point on its neighbour's midpoint).
// Synthetic run and fractions assay, measured on the exported SVG. UI and DOM only.
const {open, H, suite} = require('../lib/harness');

(async () => {
  const T = suite('2225_assay_frac_pos');
  await T.t('zero-width-fraction-not-shifted-to-neighbour', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    p.on('dialog', d => d.accept());
    try {
      const proj = {
        app: 'HPLC Figure Bench',
        version: 1,
        cur: 'r1',
        runs: [{
          id: 'r1',
          name: 'IMAC Zero-Width Frac',
          type: 'akta',
          inWf: true,
          uvi: 0,
          uvs: [{name: 'UV1_280', yu: 'mAU', xs: [0, 5, 10, 15, 20, 25], ys: [2, 10, 80, 120, 30, 5]}],
          fracs: [
            {label: 'A1', x: 5},
            {label: 'A2', x: 10},
            {label: 'A3', x: 10},
            {label: 'A4', x: 15},
            {label: 'A5', x: 20}
          ],
          shade: ''
        }],
        traces: [],
        gels: [],
        nanodrop: [],
        prep: {on: true, name: 'Synthetic'},
        assays: [{
          id: 'a1',
          name: 'Fraction activity',
          mode: 'fractions',
          runId: 'r1',
          display: {placement: 'track', visible: true},
          entries: [
            {fracLabel: 'A1', rawVals: [1.0, 1.0], dil: 1},
            {fracLabel: 'A2', rawVals: [2.0, 2.0], dil: 1},
            {fracLabel: 'A3', rawVals: [3.0, 3.0], dil: 1},
            {fracLabel: 'A4', rawVals: [1.5, 1.5], dil: 1}
          ]
        }]
      };

      await p.setInputFiles('#projFile', {
        name: '2225_zero_width_frac.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(proj))
      });
      await h.wait(900);

      // Select the run step in the timeline so the ÄKTA run figure with the assay track is shown
      const tl = await h.timeline();
      const runStep = tl.find(x => /^run:/.test(x.k));
      if (runStep) { await h.step(runStep.k); await h.wait(400); }

      const svg = await h.exportSvg();
      const boxes = await h.svgBoxes(svg);

      // Measure .assay-pt centres in the exported SVG
      const pg = await p.context().newPage();
      let pts = [];
      try {
        await pg.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0;padding:0">' + svg + '</body>');
        pts = await pg.$$eval('.assay-pt', es => es.map(e => {
          const r = e.getBoundingClientRect();
          return {cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2};
        }));
      } finally {
        await pg.close();
      }

      // Fraction labels A1 (5..10 -> 7.5), A3 (10..15 -> 12.5), A4 (15..20 -> 17.5)
      const labA1 = boxes.texts.find(t => t.t.trim() === 'A1');
      const labA3 = boxes.texts.find(t => t.t.trim() === 'A3');
      const cxOf = t => (t.x + t.right) / 2;

      T.check('svg-has-4-assay-points', pts.length === 4, `pts=${pts.length}`);
      T.check('svg-has-A1-A3-labels', !!(labA1 && labA3), `A1=${!!labA1} A3=${!!labA3}`);

      if (pts.length === 4 && labA1 && labA3) {
        const xA1 = cxOf(labA1), xA3 = cxOf(labA3);
        const sorted = pts.slice().sort((a, b) => a.cx - b.cx);
        // Point 0 = A1 (7.5), Point 1 = A2 (should be 10, halfway between 7.5 and 12.5), Point 2 = A3 (12.5), Point 3 = A4 (17.5)
        const expectedA2 = (xA1 + xA3) / 2;
        const pA2 = sorted[1];
        const pA3 = sorted[2];
        // On main, A2 lands on A3's midpoint (pA2.cx === pA3.cx === xA3); with the fix, pA2.cx is at expectedA2 (and well left of pA3.cx)
        const atOwnX = Math.abs(pA2.cx - expectedA2) < 2.5 && (pA3.cx - pA2.cx) > 5;
        T.check('zero-width-fraction.at-own-x-not-neighbour', atOwnX,
          `pA2.cx=${pA2.cx.toFixed(2)} expected=${expectedA2.toFixed(2)} pA3.cx=${pA3.cx.toFixed(2)} xA1=${xA1.toFixed(2)} xA3=${xA3.toFixed(2)}`);
      }
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });
  T.done();
})();
