// 2247 assay cards: typical ΔA/min rates (0.001–0.05) keep their significant figures in the Rate and SD cells instead of reading "0.00",
// both when the card is drawn and after a live edit (#2247). Display precision only. Synthetic kinetics rates in dA/min. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2247_assay_rate_digits');
  await T.t('small-rates', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200); await p.click('#assayPasteToggle');
      const S = [0.1, 0.25, 0.5, 1, 2.5, 5], v = S.map(s => 0.05*s/(0.5 + s));
      /* row [S] 0.25: replicates 0.0120 and 0.0126 → mean 0.0123, SD 0.000424 */
      const csv = 'Substrate (mM),R1,R2,Unit\n' + S.map((s, i) => s === 0.25 ? `${s},0.0120,0.0126,dA/min` : `${s},${v[i].toFixed(5)},${v[i].toFixed(5)},dA/min`).join('\n');
      await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(400);
      const card = p.locator('#assayPanel .assay-card').first();
      const cells = async () => card.locator('tr[data-entry-idx="1"]').evaluate(tr => [tr.querySelector('.ar-val').textContent.trim(), tr.querySelector('.ar-sd').textContent.trim()]);
      const [rate, sd] = await cells();
      T.check('render.rate-0.0123', /^0\.0123 dA\/min$/.test(rate), rate);
      T.check('render.sd-sig-figs', /^0\.000424\d*$/.test(sd), sd);
      /* a live edit goes through updateAssayLive, which must format the same way */
      const inp = card.locator('tr[data-entry-idx="1"] [data-ek="rawVals"]'); await inp.fill('0.0230, 0.0236'); await inp.dispatchEvent('input'); await h.wait(400);
      const [rate2] = await cells();
      T.check('live.rate-0.0233', /^0\.0233 dA\/min$/.test(rate2), rate2);
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });
  T.done();
})();
