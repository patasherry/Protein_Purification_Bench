// 2070 SEC Read peaks: #sec-read must read each standard peak at its empirical trace apex (empApex)
// rather than the Gaussian-fit center, which shifts toward a trailing shoulder (#2070). UI and DOM only.
const {open, H, suite, path, DATA} = require('../lib/harness');

function makeStdsCsv(){
  const L = ['Chrom.1,,Chrom.1,', 'UV,,Fraction,', 'ml,mAU,ml,Fraction'];
  const G = (x, mu, s) => Math.exp(-0.5 * ((x - mu) / s) ** 2);
  let empApex = 50.0, bestY = -1;
  for (let i = 0; i <= 1200; i++) {
    const x = i * 0.1;
    const y1 = 300 * G(x, 50.0, 1.3) + 120 * G(x, 52.3, 2.0);
    const y2 = 240 * G(x, 82.0, 1.4);
    const y = y1 + y2;
    if (x >= 44 && x <= 58 && y > bestY) { bestY = y; empApex = x; }
    const fr = i % 20 === 0 && i >= 300 && i <= 1000 ? `${x.toFixed(2)},F${Math.round(i / 20)}` : ',';
    L.push(`${x.toFixed(2)},${y.toFixed(4)},${fr}`);
  }
  return {buf: Buffer.from(L.join('\n') + '\n'), empApex};
}

(async () => {
  const T = suite('2070_sec_read_apex');

  await T.t('read_peaks_uses_empirical_apex', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    p.on('dialog', d => d.accept());
    try {
      const {buf, empApex} = makeStdsCsv();
      await h.newProject('SEC Read Apex');
      await h.addRun(path.join(DATA, 'science/sec_inject2.csv'));
      await h.addRun({name: 'Superdex_200_16_600_stds.csv', mimeType: 'text/csv', buffer: buf});
      await h.wait(400);

      const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
      if (runStep) await h.step(runStep.k);
      await h.wait(300);

      if (await p.isVisible('#moreBtn') && /More options/i.test(await p.locator('#moreBtn').textContent().catch(() => ''))) {
        await p.click('#moreBtn').catch(() => {});
        await h.wait(250);
      }
      const openFolds = loc => loc.evaluate(e => {
        let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
        const grp = e.closest('.grp'); if (grp) grp.classList.remove('collapsed');
      });
      const stdsChk = p.locator('#o-secStds');
      await openFolds(stdsChk);
      if (!(await stdsChk.isChecked())) { await stdsChk.check({force: true}); await h.wait(300); }

      await openFolds(p.locator('#sec-v0'));
      await p.fill('#sec-v0', '40'); await p.dispatchEvent('#sec-v0', 'change');
      await p.fill('#sec-vt', '115'); await p.dispatchEvent('#sec-vt', 'change');
      await h.wait(200);

      while (await p.locator('#secStdList .krow').count() > 2) {
        await p.locator('#secStdList [data-sdel]').last().click();
        await h.wait(100);
      }
      while (await p.locator('#secStdList .krow').count() < 2) {
        await p.click('#sec-addStd');
        await h.wait(100);
      }
      await p.fill('#ss-n0', 'Thyroglobulin'); await p.dispatchEvent('#ss-n0', 'change');
      await p.fill('#ss-k0', '669'); await p.dispatchEvent('#ss-k0', 'change');
      await p.fill('#ss-n1', 'Ovalbumin'); await p.dispatchEvent('#ss-n1', 'change');
      await p.fill('#ss-k1', '44'); await p.dispatchEvent('#ss-k1', 'change');
      await p.locator('#ss-k1').blur();
      await h.wait(200);

      const optVal = await p.$eval('#sec-from', s => {
        const o = [...s.options].find(x => /16 600 stds|\(standards\)/i.test(x.textContent || '')) || s.options[0];
        return o ? o.value : '';
      });
      await p.selectOption('#sec-from', optVal);
      await h.wait(200);
      await p.click('#sec-read');
      await h.wait(500);

      const ve0 = parseFloat(await p.locator('#ss-v0').inputValue());
      const ve1 = parseFloat(await p.locator('#ss-v1').inputValue());

      T.check('sec_read.shouldered_standard_uses_empirical_apex', Number.isFinite(ve0) && Math.abs(ve0 - empApex) <= 0.1, `got Ve=${ve0}, empirical apex=${empApex.toFixed(2)}`);
      T.check('sec_read.second_standard_matches_apex', Number.isFinite(ve1) && Math.abs(ve1 - 82.0) <= 0.1, `got Ve2=${ve1}, expected 82.0`);
      T.check('sec_read.no_page_errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
  process.exit(0);
})();
