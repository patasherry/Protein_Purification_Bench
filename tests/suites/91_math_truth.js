// 91 math truth (#2196): the app's peak and kinetics math on hundreds of simulated cases whose true answer is known.
// Unlike every other suite it calls calculation functions directly, through tests/lib/math.js. Fixed seed, so each run is the same.
const {suite} = require('../lib/harness'), {openMath} = require('../lib/math');
const FN = ['gaussRows', 'integrateRegion', 'fitAssayKinetics'];
/* runs inside the page: the error, in % of the true area, of 100 simulated peaks of one kind */
const peaks = kind => {
  const M = window.__math; let s = 20261207; const R = () => (s = s*16807 % 2147483647)/2147483647, U = (a, b) => a + (b - a)*R(), G = (x, h, m, w) => h*Math.exp(-((x - m)**2)/(2*w*w)), out = {gauss: [], trace: []};
  Object.assign(M.opt, {intBase: 'line', intMethod: 'gauss'});
  for (let n = 0; n < 100; n++) {
    const h = U(100, 1500), w = U(0.3, 0.8), m = 25, ft = kind === 'flowthrough' ? U(800, 2500) : 0, tau = U(0.7, 2.5), sep = U(3, 4.5)*w, h2 = h*U(0.3, 1), tl = U(1, 2)*w, xs = [], ys = [];
    for (let i = 0; i <= 2250; i++) { const x = i*0.02; let y = ft ? (x < 3 ? ft*Math.min(1, x) : ft*Math.exp(-(x - 3)/tau)) : 0;
      if (kind === 'tailing') { for (let j = 0; j < 24; j++) { const u = (j + 0.5)*tl/4; y += G(x - u, h, m, w)*Math.exp(-u/tl)*0.25/(1 - Math.exp(-6)); } } else y += G(x, h, m, w);
      if (kind === 'overlap') y += G(x, h2, m + sep, w);
      xs.push(x); ys.push(y + R() - 0.5); }
    const A = h*w*Math.sqrt(2*Math.PI), cut = m + sep*0.55, regs = kind === 'overlap' ? [{a: m - 4*w, b: cut}, {a: cut, b: m + sep + 4*w}] : [{a: m - 4*w, b: m + 4*w + (kind === 'tailing' ? 6*tl : 0)}];
    const g = M.gaussRows({xs, ys}, regs); out.gauss.push(g[0] ? 100*g[0].area/A - 100 : NaN); if (g[1]) out.gauss.push(100*g[1].area/(h2*w*Math.sqrt(2*Math.PI)) - 100);
    if (kind !== 'overlap') { const t = M.integrateRegion(xs, ys, regs[0].a, regs[0].b, 'line'); out.trace.push(t ? 100*t.area/A - 100 : NaN); }
  }
  return out;
};
/* a Michaelis-Menten enzyme of known Km and Vmax, 50 times: the largest error in % */
const kinetics = () => { const M = window.__math; let s = 20261207; const R = () => (s = s*16807 % 2147483647)/2147483647; let worst = 0, n = 0;
  for (let i = 0; i < 50; i++) { const Km = 10**(R()*3 - 2), V = 10**(R()*3 - 1), entries = [0.1, 0.25, 0.5, 1, 2, 5, 10].map(f => ({conc: f*Km, rawVals: [V*f/(1 + f)], rawUnit: 'U/mL'}));
    const f = M.fitAssayKinetics({id: 'm' + i, mode: 'kinetics', entries, blanks: [], protocol: {}, fit: {model: 'mm'}}); if (!f) return {n, worst: Infinity, keys: 'no fit'};
    const v = f.vmax != null ? f.vmax : f.Vmax, k = f.km != null ? f.km : f.Km; n++; worst = Math.max(worst, Math.abs(100*v/V - 100), Math.abs(100*k/Km - 100)); if (!isFinite(worst)) return {n, worst, keys: Object.keys(f).join()}; }
  return {n, worst}; };
const sum = v => { const q = v.slice().sort((a, b) => a - b); return {n: q.length, within2: q.filter(e => Math.abs(e) <= 2).length, low: +q[0].toFixed(1), median: +q[q.length >> 1].toFixed(1), high: +q[q.length - 1].toFixed(1), bad: q.filter(e => !isFinite(e)).length}; };
(async () => { const T = suite('91_math_truth');
  const all = s => s.bad === 0 && s.within2 === s.n;
  await T.t('peaks', async () => { const {p, errs, close} = await openMath(FN); try {
    const r = {}; for (const k of ['clean', 'overlap', 'flowthrough', 'tailing']) r[k] = await p.evaluate(peaks, k);
    const c = sum(r.clean.gauss), o = sum(r.overlap.gauss), f = sum(r.flowthrough.gauss), t = sum(r.tailing.gauss), S = JSON.stringify;
    T.check('clean_gaussian_within_2pct', c.n === 100 && all(c), S(c)); T.check('overlap_gaussian_within_2pct', o.n === 200 && all(o), S(o));
    const ct = sum(r.clean.trace), tt = sum(r.tailing.trace);
    T.check('clean_trace_within_2pct', all(ct), S(ct)); T.check('tailing_trace_within_2pct', all(tt), S(tt));
    /* two known weaknesses, held so they cannot get worse. Tighten the first to all(f) when #2191 merges; the second is why #2199 adds a tailing peak shape */
    T.check('flowthrough_gaussian_no_worse', f.bad === 0 && f.median > -12, S(f)); T.check('tailing_gaussian_no_worse', t.bad === 0 && t.median > -6, S(t));
    T.check('no_page_errors', !errs.length, errs.join(' | ')); } finally { await close(); } });
  await T.t('kinetics', async () => { const {p, close} = await openMath(FN); try { const k = await p.evaluate(kinetics); T.check('michaelis_menten_within_1pct', k.n === 50 && k.worst < 1, JSON.stringify(k)); } finally { await close(); } });
  /* the suite itself: an app whose fitted areas are 5% too high must be caught */
  await T.t('catches', async () => { let hit = 0; const {p, close} = await openMath(FN, src => src.replace(/area: H\*sg\*Math\.sqrt\(2\*Math\.PI\)/g, m => { hit++; return m + '*1.05'; })); try {
    const c = sum((await p.evaluate(peaks, 'clean')).gauss); T.check('a_broken_app_fails', hit === 1 && !all(c), JSON.stringify({hit, c})); } finally { await close(); } });
  T.done();
})();
