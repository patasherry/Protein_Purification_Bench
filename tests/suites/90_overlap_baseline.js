// 90 overlapping HPLC peaks (#2013): Gaussians of 100 and 50 mAU, 3 sigma apart (true areas 66.7% and 33.3%), share one baseline with a drop line at the valley.
// A chord up to the valley used to give 100% and 0%. Two resolved peaks keep their areas (guard). Synthetic traces. UI and DOM only.
const {open, H, suite} = require('../lib/harness');
const G = (x, h, m, s) => h*Math.exp(-0.5*((x - m)/s)**2);
(async () => { const T = suite('90_overlap_baseline');
  const rows = async (f, base) => { const {p, errs, close} = await open(), h = H(p); try { await p.click('#homeQuick'); await h.wait(800); let csv = 'Time (min),UV (mAU)\n'; for (let i = 0; i <= 2000; i++) csv += `${(i/100).toFixed(2)},${f(i/100).toFixed(4)}\n`;
    await p.setInputFiles('#file', {name: 'pair.csv', mimeType: 'text/csv', buffer: Buffer.from(csv)}); await h.wait(700); await p.evaluate(() => document.querySelector('#detectAll').click()); await h.wait(500);
    if (base) { await p.evaluate(v => { const e = document.querySelector('#o-ovIntBase'); if (e) { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); } }, base); await h.wait(400); }
    return {t: (await p.$$eval('#intTable tr', rs => rs.slice(1).map(r => [...r.cells].map(c => c.textContent.trim())))).filter(r => /^pair/.test(r[0])), errs: errs.slice()}; } finally { await close(); } };
  await T.t('overlap', async () => { const {t, errs} = await rows(x => G(x, 100, 9, 1) + G(x, 50, 12, 1)), n = t.map(r => [parseFloat(r[4]), parseFloat(r[5])]);
    T.check('overlap_share', n.length === 2 && Math.abs(n[0][1] - 66.7) < 3 && Math.abs(n[1][1] - 33.3) < 3, JSON.stringify(t));
    T.check('overlap_area', n.length === 2 && Math.abs(n[0][0] + n[1][0] - 376)/376 < 0.03, JSON.stringify(t)); T.check('no_page_errors', !errs.length, errs.join(' | ')); });
  await T.t('valley', async () => { const {t} = await rows(x => G(x, 100, 9, 1) + G(x, 50, 12, 1), 'line');
    T.check('valley_to_valley_still_offered', t.length === 2 && Math.abs(parseFloat(t[0][4]) - 23) < 1, JSON.stringify(t)); T.check('negative_area_is_a_dash_not_zero', t.length === 2 && t[1][4] === '—' && t[1][5] === '—', JSON.stringify(t)); });
  await T.t('resolved', async () => { const {t} = await rows(x => G(x, 100, 8, 0.2) + G(x, 30, 13, 0.3)), n = t.map(r => parseFloat(r[4]));
    T.check('resolved_areas_unchanged', n.length === 2 && Math.abs(n[0] - 50.13) < 1.5 && Math.abs(n[1] - 22.56) < 1, JSON.stringify(t)); });
  T.done();
})();
