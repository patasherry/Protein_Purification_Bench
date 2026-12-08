// 2245 assay figure Okabe-Ito colours: all 8 series use true Okabe-Ito colours (#2245), checked via computed styles on the exported SVG.
// Synthetic 8-series Michaelis-Menten kinetics dataset. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2245_assay_okabe_colors');
  const OKABE_RGB = new Set([
    'rgb(26, 26, 26)', 'rgb(0, 0, 0)', 'rgb(213, 94, 0)', 'rgb(0, 114, 178)',
    'rgb(0, 158, 115)', 'rgb(204, 121, 167)', 'rgb(230, 159, 0)', 'rgb(86, 180, 233)'
  ]);
  await T.t('eight-series-okabe-ito', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      const S = [0.1, 0.25, 0.5, 1.0, 2.5];
      const rows = ['Series,[S] (mM),Rep1,Rep2'];
      for (let i = 1; i <= 8; i++) {
        const vmax = 10 + i * 2;
        S.forEach(s => {
          const v = (vmax * s / (0.4 + s)).toFixed(4);
          rows.push(`S${i},${s},${v},${(parseFloat(v) * 1.01).toFixed(4)}`);
        });
      }
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', rows.join('\n'));
      await p.click('#assayPasteGo'); await h.wait(400);
      const tab = p.locator('.figtab[data-fig^="assay:"]').first();
      if (await tab.isVisible()) { await tab.click(); await h.wait(300); }
      const svg = await h.exportSvg();
      const res = await p.evaluate(raw => {
        const host = document.createElement('div');
        host.style.cssText = 'position:fixed;left:-9999px;top:0;visibility:hidden';
        host.innerHTML = raw;
        document.body.appendChild(host);
        try {
          const curves = [...host.querySelectorAll('.assay-fit-curve')].map(el => ({
            series: el.getAttribute('data-series') || '',
            stroke: getComputedStyle(el).stroke
          }));
          const pts = [...host.querySelectorAll('.assay-pt')].map(el => getComputedStyle(el).fill);
          return {curves, pts};
        } finally {
          host.remove();
        }
      }, svg);
      T.check('eight-series-rendered', res.curves.length === 8, `curves=${res.curves.length}`);
      const badCurves = res.curves.filter(c => !OKABE_RGB.has(c.stroke));
      const badPts = res.pts.filter(f => !OKABE_RGB.has(f));
      T.check('all-series-okabe-ito-colors', badCurves.length === 0 && badPts.length === 0,
        `badCurves=${JSON.stringify(badCurves)} badPts=${JSON.stringify([...new Set(badPts)])}`);
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });
  T.done();
})();
