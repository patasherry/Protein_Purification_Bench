// 88 baseline tail (#2186): a decaying flow-through before the elution peak does not lift the integration baseline, so areas match the known peak.
// Synthetic data. UI and DOM only.
const {open, H, suite} = require('../lib/harness');
/* flow-through of ft mAU to 8 mL, then a decay; a Gaussian elution peak at 24 mL, sigma 0.6; optional noise from a fixed sequence */
function run(ft, tau, hgt, noise){
  const L = ['Chrom.1,,Chrom.1,,Chrom.1,', 'UV,,Gradient Concentration,,Fraction,', 'ml,mAU,ml,%B,ml,Fraction']; let seed = 7;
  const rnd = () => { seed = (seed*16807) % 2147483647; return seed/2147483647 - 0.5; };
  for (let i = 0; i <= 2000; i++) { const x = i*0.02, y = (x < 2 ? 0 : x < 8 ? ft : ft*Math.exp(-(x - 8)/tau)) + hgt*Math.exp(-((x - 24)**2)/0.72) + (noise || 0)*rnd();
    L.push(`${x.toFixed(4)},${y.toFixed(3)},${x.toFixed(4)},${x < 20 ? 0 : 100},${i < 20 ? `${20 + i}.00,T${i + 1}` : ','}`); }
  return {name: 'tail.csv', mimeType: 'text/csv', buffer: Buffer.from(L.join('\n'))};
}
(async () => {
  const T = suite('88_baseline_tail');
  /* area of the elution peak alone: the whole peak, and its 23 to 25 mL stretch (pool T4-T5) */
  const whole = h => h*0.6*Math.sqrt(2*Math.PI), part = h => { let s = 0; for (let x = 23; x < 25; x += 0.001) s += h*Math.exp(-((x - 24)**2)/0.72)*0.001; return s; };
  for (const [name, ft, tau, hgt, noise] of [['no_flow_through', 0, 2, 1000, 0], ['tail', 1500, 2, 1000, 0], ['small_peak', 2500, 2, 200, 0], ['noisy', 1500, 2, 1000, 1]]) await T.t(name, async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(8000);
    try {
      await h.newProject('Tail ' + name); await h.addRun(run(ft, tau, hgt, noise)); await p.click('#intAuto'); await h.wait(500); await h.suggest(); await h.wait(400);
      const t = await h.peakTable(), ac = t[0].findIndex(c => /^Area/.test(c)), val = re => { const r = t.find(x => re.test(x[0])); return r ? +String(r[ac]).replace(/,/g, '') : NaN; };
      const pk = val(/^P\d/), pool = val(/^Pool T4/);
      T.check(name + '.peak_area', Math.abs(pk/whole(hgt) - 1) < 0.02, `${pk}, truth ${whole(hgt).toFixed(0)}`);
      T.check(name + '.pool_area', Math.abs(pool/part(hgt) - 1) < 0.02, `${pool}, truth ${part(hgt).toFixed(0)}`);
      T.check(name + '.no_page_errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });
  T.done();
})();
