// 94 tailing fit (#2199): with Peak areas from set to the tailing fit, one tailing peak and an overlapping tailing pair give areas within 2% of the truth.
// The shape is a Gaussian convolved with an exponential by direct sum, not the app's own formula. The Gaussian fit stays the default. UI and DOM only.
const {open, H, suite} = require('../lib/harness');
const tail = (x, h, m, s, t) => { let y = 0; for (let j = 0; j < 80; j++) { const u = (j + 0.5)*t*0.1; y += h*Math.exp(-0.5*((x - u - m)/s)**2)*Math.exp(-u/t)*0.1/(1 - Math.exp(-8)); } return y; }, area = (h, s) => h*s*Math.sqrt(2*Math.PI);
const csv = f => { const L = ['Chrom.1\t\tChrom.1\t', 'UV 1_280\t\tFraction\t', 'ml\tmAU\tml\tFraction']; for (let i = 0; i <= 1600; i++) { const x = i*0.025; L.push(`${x.toFixed(3)}\t${f(x).toFixed(4)}\t${i < 10 ? `${16 + 2*i}.00\tT${i + 1}` : '\t'}`); } return Buffer.from(L.join('\r\n')); };
(async () => { const T = suite('94_tailing_fit');
  const go = async (f, regs) => { const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(15000); try { await h.newProject('Tail'); await h.addRun({name: 'tail.csv', mimeType: 'text/csv', buffer: csv(f)}); await h.wait(400);
    const set = async (id, v) => { await p.evaluate(([id, v]) => { const e = document.querySelector(id); if (!e) return; e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); }, [id, String(v)]); await h.wait(450); };
    for (let k = 0; k < regs.length; k++) { const b = await p.locator('#paper svg').boundingBox(), x0 = 0.35 + 0.25*k; await p.mouse.move(b.x + b.width*x0, b.y + b.height*0.5); await p.mouse.down(); await p.mouse.move(b.x + b.width*(x0 + 0.12), b.y + b.height*0.5, {steps: 8}); await p.mouse.up(); await h.wait(500); }
    for (let k = regs.length - 1; k >= 0; k--) { await set('#ib' + k, regs[k][1]); await set('#ia' + k, regs[k][0]); }
    const read = async () => { const t = await p.$$eval('#intTable tr', rs => rs.map(r => [...r.cells].map(c => (c.querySelector('input') ? c.querySelector('input').value : c.textContent).trim()))), i = t[0].findIndex(x => /^Area/.test(x)); return t.filter(r => /^P\d/.test(r[0])).map(r => parseFloat(r[i].replace(/,/g, ''))); };
    const def = await p.$eval('#o-intMethod', e => e.value), gauss = await read(); await set('#o-intMethod', 'tail'); const tl = await read(); return {def, gauss, tl, errs: errs.slice()}; } finally { await close(); } };
  const ok = (a, t) => Math.abs(a - t)/t < 0.02;
  await T.t('one', async () => { const r = await go(x => tail(x, 800, 22, 0.5, 0.9), [[19.5, 31]]), A = area(800, 0.5);
    T.check('one_peak_within_2pct', r.tl.length === 1 && ok(r.tl[0], A), JSON.stringify({r, A})); T.check('gaussian_still_default', r.def === 'gauss' && r.gauss.length === 1 && r.gauss[0] < 0.97*A, JSON.stringify({r, A})); T.check('no_page_errors', !r.errs.length, r.errs.join(' | ')); });
  await T.t('pair', async () => { const r = await go(x => tail(x, 800, 21, 0.5, 0.6) + tail(x, 500, 23.6, 0.5, 0.6), [[18.5, 23], [23, 30]]), A = [area(800, 0.5), area(500, 0.5)];
    T.check('pair_within_2pct', r.tl.length === 2 && ok(r.tl[0], A[0]) && ok(r.tl[1], A[1]), JSON.stringify({r, A})); });
  T.done();
})();
