// 2016 LabSolutions ASCII: a key-value line ("Intensity Multiplier,0.001") just above the column header is not merged into the axis titles;
// the x title stays "R.Time (min)" (#2016). Synthetic export in Quick mode; read from the exported SVG.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2016_labsolutions_header');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000);
  try {
    await p.click('#homeQuick'); await h.wait(500);
    const L = ['[LC Chromatogram(Detector A-Ch1)]', 'Interval(msec),500', 'Intensity Multiplier,0.001', 'R.Time (min),Intensity'];
    for (let i = 0; i <= 200; i++) { const t = i*0.05; L.push(`${t.toFixed(3)},${Math.round(1000 + 50000*Math.exp(-0.5*((t - 5)/0.2)**2))}`); }
    await p.setInputFiles('#file', {name: 'shimadzu_ascii.txt', mimeType: 'text/plain', buffer: Buffer.from(L.join('\r\n') + '\r\n')}); await h.wait(700);
    const texts = (await h.svgBoxes(await h.exportSvg())).texts.map(t => t.t);
    T.check('labsolutions.x-title', texts.includes('R.Time (min)') && !texts.some(t => /Multiplier|Interval/.test(t)), texts.join(' | ').slice(0, 400));
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
