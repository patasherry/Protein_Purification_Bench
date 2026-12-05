// 2071 elution point in Results: for a gradient run with %B and conductivity curves, Results says where the pooled peak eluted (%B, the
// buffer's imidazole at that %B, and mS/cm, read off the file's curves at the UV apex in the pool) (#2071). IMAC stand-in src('his'). UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2071_elution_point');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  const put = async (k, v) => { const l = p.locator(`.trace.run.sel [data-k=${k}]`).first(); await l.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } }); await l.fill(v); await l.dispatchEvent('change'); await h.wait(200); };
  try {
    await h.newProject('Elution point'); await h.addRun(src('his')); await h.suggest();
    const rs = (await h.timeline()).find(x => /^run:/.test(x.k)); await h.step(rs.k);
    await put('mBufA', '20 mM Tris pH 8, 300 mM NaCl, 20 mM imidazole'); await put('mBufB', '20 mM Tris pH 8, 300 mM NaCl, 500 mM imidazole');
    await h.step('figure'); await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(400);
    const m = await h.methods(), res = m.slice(m.indexOf('Results'));
    T.check('elution-point.results', /eluted at about \d+% B \([\d.]+ mM imidazole\), [\d.]+ mS\/cm/.test(res), res.slice(0, 300));
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
