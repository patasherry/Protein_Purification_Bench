// 2246 assay figure: kinetics plots offer a log10 [S] x-axis toggle that places ticks at powers of ten with equal decade spacing, samples the
// fitted curve logarithmically, and leaves all fitted values unchanged (#2246). Synthetic data, UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2246_assay_log_x');
  await T.t('log10-kinetics-x-axis', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      const S = [0.01, 0.03, 0.1, 0.3, 1, 3, 10, 30, 100];
      await p.fill('#assayPaste', 'Substrate (mM),Rate,Unit\n' + S.map(s => `${s},${(50*s/(1 + s)).toFixed(4)},U/mL`).join('\n'));
      await p.click('#assayPasteGo'); await h.wait(400);
      const card = p.locator('#assayPanel .assay-card').first();
      const fitBefore = ((await card.locator('.assay-fit').textContent().catch(() => '')) || '').trim();
      const chk = card.locator('[data-ad="logX"]');
      const hasChk = (await chk.count()) > 0;
      T.check('logx.checkbox-present', hasChk);
      if (hasChk) {
        await chk.check(); await h.wait(250);
        const fitAfter = ((await card.locator('.assay-fit').textContent().catch(() => '')) || '').trim();
        T.check('logx.fit-numbers-unchanged', fitAfter === fitBefore && /Vmax 50\./.test(fitAfter), JSON.stringify({fitBefore, fitAfter}));
        await card.locator('[data-assay-act="view"]').click(); await h.wait(300);
        const svg = await h.exportSvg(), boxes = await h.svgBoxes(svg);
        const expLabels = ['0.01', '0.1', '1', '10', '100'];
        const byLbl = Object.fromEntries(expLabels.map(lbl => [lbl, boxes.texts.find(t => t.t.trim() === lbl)]));
        const foundAll = expLabels.every(lbl => !!byLbl[lbl]);
        let equalDecades = false;
        if (foundAll) {
          const xs = expLabels.map(l => byLbl[l].x + byLbl[l].w/2);
          const diffs = xs.slice(1).map((x, i) => x - xs[i]);
          equalDecades = diffs.every(d => d > 5 && Math.abs(d - diffs[0]) < 4);
        }
        const curvePts = await p.evaluate(raw => {
          const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
          const path = doc.querySelector('.assay-fit-curve');
          const d = path ? (path.getAttribute('d') || '') : '';
          return [...d.matchAll(/[-+]?\d+(?:\.\d+)?\s+[-+]?\d+(?:\.\d+)?/g)].map(m => m[0].trim().split(/\s+/).map(Number));
        }, svg);
        const midX = foundAll ? ((byLbl['0.01'].x + byLbl['0.01'].w/2) + (byLbl['100'].x + byLbl['100'].w/2))/2 : (boxes.root.x + boxes.root.w/2);
        const leftHalfCount = curvePts.filter(([cx]) => cx <= midX).length;
        T.check('logx.powers-of-ten-equal-decade-ticks', foundAll && equalDecades, JSON.stringify({foundAll, byLbl}));
        T.check('logx.curve-sampled-on-log-scale', curvePts.length > 80 && leftHalfCount >= 40, JSON.stringify({total: curvePts.length, leftHalfCount, midX}));
        T.check('logx.no-clipped-text', boxes.clipped.length === 0, JSON.stringify(boxes.clipped));
      } else {
        T.check('logx.powers-of-ten-equal-decade-ticks', false, 'logX toggle missing');
      }
      T.check('logx.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });
  T.done();
})();
