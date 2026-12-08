// 2012 Pool flank baseline: a pool cut partway up a peak flank or in an elevated valley between fused peaks
// must walk out to the outer cluster foot instead of drawing a baseline chord up the flank, and never display
// negative pool protein mg (#2012). Synthetic UNICORN CSV. UI and DOM only.
const {open, H, suite} = require('../lib/harness');

const G = (x, mu, s) => Math.exp(-0.5 * ((x - mu) / s) ** 2);
const num = s => { const m = String(s == null ? '' : s).replace(/[≈~≥,]/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : NaN; };

function makeRun(name, fn){
  const L = ['Chrom.1,,Chrom.1,', 'UV,,Fraction,', 'ml,mAU,ml,Fraction'];
  for (let i = 0; i <= 1500; i++) {
    const x = i * 0.02, y = fn(x);
    const k = Math.round(i / 25);
    const fr = i % 25 === 0 && k < 60 ? `${(k * 0.5).toFixed(2)},F${k + 1}` : ',';
    L.push(`${x.toFixed(2)},${y.toFixed(4)},${fr}`);
  }
  return {name, mimeType: 'text/csv', buffer: Buffer.from(L.join('\n') + '\n')};
}

const trapIntegral = (fn, a, b) => {
  let s = 0; const N = 2000, dx = (b - a) / N;
  for (let i = 0; i < N; i++) s += 0.5 * (fn(a + i * dx) + fn(a + (i + 1) * dx)) * dx;
  return s;
};

async function runCase(id, fn, poolSpec, aTrue, bTrue, tolPct, checkNegativeMgCleared){
  const {p, errs, close} = await open(), h = H(p);
  p.setDefaultTimeout(12000);
  try {
    await h.newProject('Pool Flank ' + id);
    await h.addRun(makeRun(`pool_${id}.csv`, fn));
    await p.evaluate(() => {
      const el = document.getElementById('o-eps');
      if (el) { el.value = '1'; el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); }
    });
    await h.wait(150);
    await h.pool(poolSpec);
    await h.wait(250);

    const t = await h.peakTable(), head = t[0] || [];
    const ac = head.findIndex(c => /^Area/.test(c)), mc = head.findIndex(c => /^Protein \(mg\)/.test(c));
    const pr = t.find(r => /^Pool\b/.test(r[0] || '')) || [];
    const area = ac >= 0 ? num(pr[ac]) : NaN;
    const mg = mc >= 0 && pr[mc] !== '' ? num(pr[mc]) : null;
    const truth = trapIntegral(fn, aTrue, bTrue);

    return {area, mg, truth, errPct: Math.abs(area / truth - 1) * 100, row: pr, errs: errs.slice(), checkNegativeMgCleared};
  } finally {
    await close();
  }
}

(async () => {
  const T = suite('2012_pool_flank_baseline');

  await T.t('rising_flank_pool', async () => {
    const fn = x => 100 * G(x, 12.0, 1.0);
    const r = await runCase('rising', fn, 'F20-F23', 9.5, 11.5, 3);
    T.check('pool_flank.rising_area_within_3pct', Number.isFinite(r.area) && r.area > 0 && r.errPct <= 3, `area=${r.area}, truth=${r.truth.toFixed(2)}, err=${r.errPct.toFixed(2)}%`);
    T.check('pool_flank.rising_mg_positive', r.mg != null && r.mg > 0, `mg=${r.mg}, row=${JSON.stringify(r.row)}`);
    T.check('pool_flank.rising_no_errors', !r.errs.length, r.errs.join(' | '));
  });

  await T.t('fused_valley_pool', async () => {
    const fn = x => 100 * G(x, 12.0, 1.0) + 45 * G(x, 14.5, 1.0);
    const r = await runCase('valley', fn, 'F20-F27', 9.5, 13.5, 3);
    T.check('pool_flank.valley_area_within_3pct', Number.isFinite(r.area) && r.area > 0 && r.errPct <= 3, `area=${r.area}, truth=${r.truth.toFixed(2)}, err=${r.errPct.toFixed(2)}%`);
    T.check('pool_flank.valley_mg_positive', r.mg != null && r.mg > 0, `mg=${r.mg}, row=${JSON.stringify(r.row)}`);
    T.check('pool_flank.valley_no_errors', !r.errs.length, r.errs.join(' | '));
  });

  await T.t('clean_whole_peak_with_vt_dip_and_negative_guard', async () => {
    const fn = x => 100 * G(x, 12.0, 1.0) + 15 * G(x, 18.0, 0.7) - 20 * G(x, 23.0, 0.15);
    const r = await runCase('clean_dip', fn, 'F18-F31', 8.5, 15.5, 1.5);
    T.check('pool_flank.clean_dip_area_unchanged', Number.isFinite(r.area) && r.errPct <= 1.5, `area=${r.area}, truth=${r.truth.toFixed(2)}, err=${r.errPct.toFixed(2)}%`);
    // Negative dip alone pooled under zero/chord: mg must never display negative
    const negFn = x => 20 * G(x, 12.0, 0.8) - 40 * G(x, 22.0, 0.6);
    const neg = await runCase('neg_pool', negFn, 'F43-F47', 21.0, 23.5, 5);
    T.check('pool_flank.negative_pool_mg_never_negative', !(neg.mg < 0), `mg=${neg.mg}, row=${JSON.stringify(neg.row)}`);
    T.check('pool_flank.clean_no_errors', !r.errs.length && !neg.errs.length, r.errs.concat(neg.errs).join(' | '));
  });

  T.done();
  process.exit(0);
})();
