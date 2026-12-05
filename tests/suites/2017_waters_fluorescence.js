// 2017 Waters fluorescence channel: an Empower .arw from a 2475 fluorescence detector (channel "2475ChA ex280/em350") is not labelled
// "Absorbance (mAU)" and is not scaled as AU; the y-axis says Fluorescence (#2017). Synthetic .arw. UI, DOM and the exported SVG only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2017_waters_fluorescence');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000);
  try {
    await p.click('#homeQuick'); await h.wait(500);
    const L = ['"SampleName"\t"Vial"\t"Inj"\t"Channel"\t"Date Acquired"', '"Trp_SEC"\t"1:A,2"\t1\t"2475ChA ex280/em350"\t"2026-05-12 14:22:01"'];
    for (let i = 0; i <= 80; i++) { const t = i*0.125; L.push(`${t.toFixed(5)}\t${(2 + 3*Math.exp(-0.5*((t - 5)/0.3)**2)).toFixed(5)}`); }
    await p.setInputFiles('#file', {name: 'flr_2475.arw', mimeType: 'application/octet-stream', buffer: Buffer.from(L.join('\r\n') + '\r\n')}); await h.wait(700);
    const svg = await h.exportSvg(), texts = (await h.svgBoxes(svg)).texts.map(t => t.t);
    T.check('flr.no-absorbance-axis', !texts.some(t => /Absorbance/.test(t)) && texts.some(t => /Fluorescence/.test(t)), texts.join(' | ').slice(0, 500));
    const peak = await p.$$eval('#list .trace input[data-k="name"]', els => els.map(e => e.value));
    T.check('flr.trace-loaded', peak.some(n => /Trp_SEC/.test(n)), peak.join(' | '));
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
