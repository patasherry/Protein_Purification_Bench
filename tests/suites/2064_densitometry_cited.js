// 2064 densitometry citation: Methods cites gel densitometry (Gassmann et al.) only when a gel lane gives a reported purity, not as soon as a gel
// image is loaded (#2064). Synthetic 3-lane gel, no construct and no tags: every purity is n.d. UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2064_densitometry_cited');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await h.newProject('Gel no lanes');
    const url = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 300; c.height = 300; const x = c.getContext('2d'), im = x.createImageData(300, 300);
      for (let y = 0; y < 300; y++) for (let col = 0; col < 300; col++) { const ln = Math.floor(col/100), w = Math.exp(-0.5*((Math.abs(col % 100 - 50))/24)**8);
        const bs = ln === 0 ? [[60, 70], [120, 70], [180, 70], [240, 70]] : [[150, 90]], d = bs.reduce((s, [mu, hh]) => s + hh*Math.exp(-0.5*((y - mu)/4)**2), 0)*w, v = Math.round(235 - d), j = 4*(300*y + col);
        im.data[j] = im.data[j+1] = im.data[j+2] = v; im.data[j+3] = 255; }
      x.putImageData(im, 0, 0); return c.toDataURL('image/png'); });
    await p.setInputFiles('#gelFile', {name: 'gel_no_lanes.png', mimeType: 'image/png', buffer: Buffer.from(url.split(',')[1], 'base64')}); await h.wait(900);
    await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(400);
    const m = await h.methods();
    T.check('no-lanes.no-densitometry-sentence', !/densitometry/i.test(m) && !/Gassmann/.test(m), (m.match(/[^.]*densitometry[^.]*\./i) || ['(none)'])[0]);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
