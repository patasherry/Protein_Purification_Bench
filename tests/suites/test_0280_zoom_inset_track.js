// quick: ^figure: zoom inset$
// Zoom inset composition on a chromatogram with an activity track (#2446): preserves expanded figure height in SVG and PNG exports,
// avoids stray '>' when slicing m.svg, and keeps #zoom-region and the inset above .assay-track.
// Synthetic data only, measured on exported SVG and PNG via harness. UI and DOM only.
const {open, H, suite, src, fs, path, RES} = require('../lib/harness');
(async () => {
  const T = suite('test_0280_zoom_inset_track');

  await T.t('zoom-inset-with-activity-track', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', 'Fraction,Rep1,Rep2\nT1,2.5,2.7');
      await p.click('#assayPasteGo'); await h.wait(400);

      const runSel = p.locator('#assayPanel select[data-ak="runId"]').first();
      const runId = await runSel.locator('option:not([value=""])').first().getAttribute('value');
      await runSel.selectOption(runId); await h.wait(250);

      const placeSel = p.locator('#assayPanel select[data-ad="placement"]').first();
      await placeSel.selectOption('track'); await h.wait(250);

      const runTab = p.locator(`.figtab[data-fig="${runId}"]`).first();
      if (await runTab.isVisible()) { await runTab.click(); await h.wait(250); }

      await p.check('#o-zoomInset'); await h.wait(400);

      const svg = await h.exportSvg();
      const bReg = await h.svgBoxes(svg, '#zoom-region rect');
      const bTrk = await h.svgBoxes(svg, '.assay-track');
      const bIns = await h.svgBoxes(svg, '.zoom-inset-bg');

      T.check('svg.no-stray-gt-on-main-group', !svg.includes('data-plot="main">>'),
        svg.slice(0, 360));
      T.check('svg.no-clipped-text', bReg.clipped.length === 0,
        JSON.stringify(bReg.clipped));
      T.check('svg.zoom-region-stops-above-assay-track',
        !!bReg.box && !!bTrk.box && bReg.box.bottom <= bTrk.box.y + 1,
        JSON.stringify({reg: bReg.box, trk: bTrk.box}));
      T.check('svg.zoom-inset-stays-above-assay-track',
        !!bIns.box && !!bTrk.box && bIns.box.bottom <= bTrk.box.y + 1,
        JSON.stringify({ins: bIns.box, trk: bTrk.box}));

      const [dl] = await Promise.all([
        p.waitForEvent('download', {timeout: 20000}),
        p.click('#savePng')
      ]);
      const pngPath = path.join(RES, 'zoom-track-' + Date.now() + '.png');
      await dl.saveAs(pngPath);
      const pngBuf = fs.readFileSync(pngPath);
      // PNG signature (8 bytes) + IHDR length/type (8 bytes) -> width (4B BE at 16), height (4B BE at 20)
      const pngW = pngBuf.length >= 24 ? pngBuf.readUInt32BE(16) : 0;
      const pngH = pngBuf.length >= 24 ? pngBuf.readUInt32BE(20) : 0;
      // Default 3.5 x 2.6 in @ 600 dpi is 2100 x 1560 px; with activity track expanded height exceeds 1900 px
      T.check('png.preserves-expanded-track-height',
        pngW === 2100 && pngH > 1900,
        `pngW=${pngW} pngH=${pngH}`);

      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
