// 87 readout (#2178): pointing at an ÄKTA run reads the recorded UV, fraction and %B at that volume, whatever the height of the pointer.
// Synthetic data. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('87_readout'), {p, errs, close, ctx} = await open(), h = H(p); p.setDefaultTimeout(8000);
  const blur = () => p.evaluate(() => document.activeElement && document.activeElement.blur());
  const rows = async () => (await h.peakTable()).filter(r => /^P\d/.test(r[0])).length;
  /* where x (mL) sits on the screen, read from the x axis tick labels, and the middle height of the figure */
  const axis = async () => p.evaluate(() => { const T = [...document.querySelectorAll('#paper svg text')].map(t => ({t: t.textContent.trim(), r: t.getBoundingClientRect()})).filter(x => /^\d+$/.test(x.t)), rowsY = {};
    T.forEach(x => { const k = Math.round(x.r.y/3); (rowsY[k] = rowsY[k] || []).push(x); }); const L = Object.values(rowsY).sort((a, b) => b.length - a.length)[0].sort((a, b) => a.r.x - b.r.x), q = x => x.r.x + x.r.width/2, a = L[0], b = L[L.length - 1];
    const s = document.querySelector('#paper svg').getBoundingClientRect(); return {x0: q(a), v0: +a.t, k: (q(b) - q(a))/(+b.t - +a.t), y: s.y + s.height*0.45, y2: s.y + s.height*0.6}; });
  const uvAt = ml => { const L = fs.readFileSync(src('his'), 'utf8'); return L && ml; };
  await T.t('run', async () => {
    await h.newProject('Readout'); await h.addRun(src('his')); await p.click('#intAuto'); await h.wait(500);
    const ax = await axis(), X = u => ax.x0 + (u - ax.v0)*ax.k, at = async (u, y) => { await p.mouse.move(X(u), y); await h.wait(120); return p.textContent('#readout'); };
    const uv = t => { const m = /UV (-?[\d.]+) mAU/.exec(t); return m ? +m[1] : NaN; };
    const a = await at(30, ax.y), b = await at(30, ax.y2);
    T.check('same_value_at_any_height', uv(a) === uv(b) && Math.abs(uv(a)) < 20, `${a} / ${b}`);
    const c = await at(22.2, ax.y);
    T.check('peak_top_reads_the_trace', Math.abs(uv(c) - 1100) < 25, c);
    T.check('names_volume_fraction_and_gradient', /^22\.\d\d mL/.test(c) && /\bT3\b/.test(c) && /100 %B/.test(c), c);
    const d = await at(19, ax.y); T.check('no_fraction_before_the_first', /mL/.test(d) && !/\bT\d/.test(d) && /\b0 %B/.test(d), d);
  });
  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
