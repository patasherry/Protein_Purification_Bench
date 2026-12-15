// quick: ^figure: HPLC overlay$
// HPLC overlay X-axis tick clamping and direct-legend trace label placement (#2447):
// multi-digit edge X ticks stay inside the SVG bounds on non-compact plots, and direct trace labels
// stay unclipped and non-overlapping inside [T + fs*0.85, B - 2] when traces plateau near the top.
// Synthetic data only, measured on exported SVGs via harness. UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('test_0300_overlay_direct_xticks');

  const mkPlateauCsv = endVal => {
    const xs = [];
    for (let i = 0; i <= 41; i++) xs.push(+(i * 0.25).toFixed(2));
    return Buffer.from(
      'Time (min),UV (mAU)\n' +
      xs.map(t => `${t.toFixed(2)},${(t < 5 ? 2 : endVal).toFixed(2)}`).join('\n')
    );
  };

  await T.t('xticks-and-direct-legend', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(400);

      // Remove existing example traces via UI delete buttons
      while ((await p.locator('#list .trace [data-act="del"]').count()) > 0) {
        await p.locator('#list .trace [data-act="del"]').first().click();
        await h.wait(100);
      }

      await p.setInputFiles('#file', [
        {name: 'Sample_Alpha.csv', mimeType: 'text/csv', buffer: mkPlateauCsv(100)},
        {name: 'Sample_Beta.csv', mimeType: 'text/csv', buffer: mkPlateauCsv(99)},
        {name: 'Sample_Gamma.csv', mimeType: 'text/csv', buffer: mkPlateauCsv(98)}
      ]);
      await h.wait(600);

      // (1) Edge X-axis tick clamping on non-compact plot (10 .. 10.25 min)
      await p.fill('#o-xmin', '10'); await p.dispatchEvent('#o-xmin', 'change');
      await p.fill('#o-xmax', '10.25'); await p.dispatchEvent('#o-xmax', 'change');
      await h.wait(300);

      const svg1 = await h.exportSvg();
      const b1 = await h.svgBoxes(svg1);
      T.check('xticks.edge-tick-not-clipped',
        b1.texts.some(t => t.t.trim() === '10.25') && b1.clipped.length === 0,
        JSON.stringify({clipped: b1.clipped, texts: b1.texts.map(t => t.t)}));

      // (2) Direct trace labels with high-signal step plateaus
      await p.fill('#o-xmin', ''); await p.dispatchEvent('#o-xmin', 'change');
      await p.fill('#o-xmax', ''); await p.dispatchEvent('#o-xmax', 'change');
      if (!(await p.locator('#o-legend').isVisible())) {
        await p.locator('#o-legend').locator('xpath=ancestor::section[contains(@class,"grp")]/h2').click();
        await h.wait(150);
      }
      await p.selectOption('#o-legend', 'direct');
      await h.wait(300);

      const svg2 = await h.exportSvg();
      const b2 = await h.svgBoxes(svg2);
      const ov2 = await h.overlaps();
      const hasAll3 = ['Sample_Alpha', 'Sample_Beta', 'Sample_Gamma'].every(nm => b2.texts.some(t => t.t.trim() === nm));
      T.check('direct-legend.high-plateau-unclipped-and-clear',
        hasAll3 && b2.clipped.length === 0 && ov2.length === 0,
        JSON.stringify({hasAll3, clipped: b2.clipped, overlaps: ov2}));

      // (3) Pinned #o-ymax = 100 forces two-pass downward spreading inside [T + fs*0.85, B - 2]
      await p.fill('#o-ymax', '100'); await p.dispatchEvent('#o-ymax', 'change');
      await h.wait(300);

      const svg3 = await h.exportSvg();
      const b3 = await h.svgBoxes(svg3);
      const ov3 = await h.overlaps();
      T.check('direct-legend.pinned-ymax-spreads-downward-unclipped',
        b3.clipped.length === 0 && ov3.length === 0,
        JSON.stringify({clipped: b3.clipped, overlaps: ov3}));

      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
