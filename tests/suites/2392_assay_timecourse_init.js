// 2392 continuous time-course initial-rate extraction: early pre-depletion windowing preserves low-[S] fast-depleting slopes and avoids mid-run noise spikes, routes 0 uM controls to blanks, and groups underscored replicate columns (#2392).
// quick: ^activity assays: calculation engine$
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2392_assay_timecourse_init');

  await T.t('falling-progress-curves-fast-depletion-and-midrun-spikes', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await h.newProject('TC Early Window 2392');
      await h.step('final');
      await p.click('#finAssayBtn'); await h.wait(200);

      /* Synthetic falling-A340 coupled assay: true Vmax = 0.060 dA/min, Km = 20 uM, Time 0..600 s (dt = 10 s, 61 pts).
         - 0 uM: flat baseline noise
         - 5 uM: v0 = 0.012 dA/min, total substrate capacity dA_max = 0.014 -> depletes in ~70 s with +/-0.0022 noise (so 6-pt R2 < 0.96 and full-trace R2 < 0.25!)
         - 20 uM: v0 = 0.030 dA/min, dA_max = 0.055 -> depletes by ~130 s
         - 50 uM_1, 50 uM_2: underscored replicate columns, v0 = 0.04286 dA/min, dA_max = 0.14
         - 200 uM: v0 = 0.05455 dA/min, with an artificial mid-run 6-point steep dip (-0.085 dA/min, R2 > 0.995) at t = 300..350 s */
      const concs = [
        {hdr: '0 uM', v0: 0, cap: 0, seed: 1},
        {hdr: '5 uM', v0: 0.012, cap: 0.014, seed: 2},
        {hdr: '20 uM', v0: 0.030, cap: 0.055, seed: 3},
        {hdr: '50 uM_1', v0: 0.04286, cap: 0.14, seed: 4},
        {hdr: '50 uM_2', v0: 0.04286, cap: 0.14, seed: 5},
        {hdr: '200 uM', v0: 0.05455, cap: 0.60, seed: 6, spike: true}
      ];
      const lines = [['Time (s)', ...concs.map(c => c.hdr)].join(',')];
      for (let i = 0; i <= 60; i++) {
        const tSec = i * 10, tMin = tSec / 60;
        const cells = [tSec.toFixed(1)];
        for (const c of concs) {
          const nz = (((i * 7 + c.seed * 3) % 5) - 2) * 0.0009;
          if (c.v0 === 0) { cells.push(nz.toFixed(5)); continue; }
          const drop = c.v0 * tMin <= c.cap * 0.85 ? c.v0 * tMin : c.cap * (1 - 0.15 * Math.exp(-(c.v0 * tMin - c.cap * 0.85) / (c.cap * 0.15)));
          let a = 0.80 - drop + nz;
          if (c.spike && tSec >= 300 && tSec <= 350) {
            /* Mid-run linear steep segment (-0.090 dA/min over 6 points) that old tcFit picked via top*0.998 */
            a = 0.52 - 0.090 * ((tSec - 300) / 60);
          } else if (c.spike && tSec > 350) {
            a -= 0.025;
          }
          cells.push(a.toFixed(5));
        }
        lines.push(cells.join(','));
      }

      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', lines.join('\n'));
      await p.click('#assayPasteGo'); await h.wait(400);

      const card = p.locator('#assayPanel .assay-card').first();
      const modeAttr = await card.getAttribute('data-assay-mode');
      const blankCount = await card.locator('[data-blank-idx]').count();
      const rowData = await card.locator('tr[data-entry-idx]').evaluateAll(rs => rs.map(r => ({
        conc: +((r.querySelector('[data-ek="conc"]') || {}).value || 'NaN'),
        raw: ((r.querySelector('[data-ek="rawVals"]') || {}).value || '').trim()
      })));

      T.check('tc.kinetics-mode-and-0uM-in-blanks', modeAttr === 'kinetics' && blankCount === 1 && rowData.length === 4 && rowData.every(r => r.conc > 0), JSON.stringify({modeAttr, blankCount, rowData}));
      const r5 = rowData.find(r => r.conc === 5);
      const r50 = rowData.find(r => r.conc === 50);
      const r200 = rowData.find(r => r.conc === 200);
      T.check('tc.underscored-replicates-grouped', !!(r50 && r50.raw.split(',').length === 2), JSON.stringify(r50));
      T.check('tc.low-S-fast-depletion-not-crushed', !!(r5 && Math.abs(parseFloat(r5.raw) - (-0.012)) < 0.003), JSON.stringify(r5));
      T.check('tc.high-S-ignores-midrun-spike', !!(r200 && Math.abs(parseFloat(r200.raw) - (-0.05455)) < 0.004), JSON.stringify(r200));

      const vmaxLoc = card.locator('.af-vmax'), kmLoc = card.locator('.af-km');
      const vmaxTxt = (await vmaxLoc.count()) ? ((await vmaxLoc.textContent()) || '').trim() : '';
      const kmTxt = (await kmLoc.count()) ? ((await kmLoc.textContent()) || '').trim() : '';
      const vmM = vmaxTxt.match(/Vmax\s+([0-9.]+)/), kmM = kmTxt.match(/Km\s+([0-9.]+)/);
      const vmax = vmM ? +vmM[1] : NaN, km = kmM ? +kmM[1] : NaN;
      T.check('tc.fitted-vmax-and-km-within-10pct', Math.abs(vmax - 0.060) < 0.005 && Math.abs(km - 20) < 3.0, JSON.stringify({vmaxTxt, kmTxt, vmax, km}));
      T.check('tc.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
