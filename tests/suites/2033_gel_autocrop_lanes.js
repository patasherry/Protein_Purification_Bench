// 2033 gel auto crop with a typed lane count: an 8-lane gel with Precision Plus-like ladders in both edge lanes, 2 faint and 4 strong sample
// lanes and no padding, with 8 labels typed, is cropped across all 8 lanes (Trim left and right 5% or less), not cut to the strongest lanes (#2033).
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2033_gel_autocrop_lanes');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  const set = async (sel, val) => { await p.evaluate(([s, v]) => { const el = document.querySelector(s); if (el.type === 'checkbox') el.checked = !!v; else el.value = String(v); el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); }, [sel, val]); await h.wait(250); };
  try {
    await h.newProject('Auto crop lanes'); await set('#o-gelAutoCrop', false);
    const url = await p.evaluate(() => {
      const W = 800, Hh = 600, lad = [138, 223, 299, 365, 451, 516, 611, 645, 724, 789].map(y => y*0.7), c = document.createElement('canvas'); c.width = W; c.height = Hh;
      const x = c.getContext('2d'), im = x.createImageData(W, Hh), lane = col => Math.floor(col/100);
      for (let y = 0; y < Hh; y++) for (let col = 0; col < W; col++) { const ln = lane(col), dx = Math.abs(col % 100 - 50), w = Math.exp(-0.5*(dx/30)**8);
        const bs = ln === 0 || ln === 7 ? lad.map(r => [r, 70, 3.5]) : ln === 2 || ln === 5 ? [[300, 25, 6], [420, 15, 5]] : [[300, 200, 9], [250, 40, 5], [420, 30, 5]];
        const d = bs.reduce((s, [mu, hh, z]) => s + hh*Math.exp(-0.5*((y - mu)/z)**2), 0)*w, v = Math.max(0, Math.round(235 - d)), j = 4*(W*y + col);
        im.data[j] = im.data[j+1] = im.data[j+2] = v; im.data[j+3] = 255; }
      x.putImageData(im, 0, 0); return c.toDataURL('image/png'); });
    await p.setInputFiles('#gelFile', {name: 'edge_ladders.png', mimeType: 'image/png', buffer: Buffer.from(url.split(',')[1], 'base64')}); await h.wait(900);
    await set('#g-labels', 'M, 1, 2, 3, 4, 5, 6, M'); await h.wait(300);
    await p.evaluate(() => document.getElementById('g-autoCrop').click()); await h.wait(600);
    const cl = +(await p.$eval('#g-cl', e => e.value)), cr = +(await p.$eval('#g-cr', e => e.value));
    T.check('autocrop.spans-all-lanes', cl <= 5 && cr <= 5, JSON.stringify({cl, cr, toasts: await h.toasts()}));
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
