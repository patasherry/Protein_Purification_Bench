// #1927: on large screens the figure preview scales to column width but never taller than the window leaves room for,
// so the figure, its caption line and the export buttons (#saveSvg) fit on screen together and the peak table starts in view,
// while the exported SVG dimensions stay unchanged.
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('64_preview_fits');
  const sizes = [[1920, 1080], [2560, 1440]];

  for (const [width, height] of sizes) {
    await T.t(`preview-${width}x${height}`, async () => {
      const {p, errs, close} = await open({width, height}), h = H(p);
      try {
        await h.newProject(`Preview ${width}x${height}`);
        await h.addRun(src('his'));
        const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
        T.check(`preview-fits/${width}x${height}/has-run-step`, !!runStep, JSON.stringify(await h.timeline()));
        if (runStep) await h.step(runStep.k);
        await h.wait(300);
        await p.evaluate(() => window.scrollTo(0, 0));
        await h.wait(150);

        const m = await p.evaluate(() => {
          const paper = document.querySelector('#paper');
          const svg = document.querySelector('#paper svg');
          const save = document.querySelector('#saveSvg');
          const spec = document.querySelector('.canvas-foot .spec');
          const intTbl = document.querySelector('#intTable');
          const pr = paper.getBoundingClientRect();
          const sr = svg.getBoundingClientRect();
          const br = save.getBoundingClientRect();
          const sp = spec.getBoundingClientRect();
          const ir = intTbl.getBoundingClientRect();
          const vb = (svg.getAttribute('viewBox') || '').trim().split(/\s+/).map(Number);
          return {
            paperH: Math.round(pr.height * 10) / 10,
            svgW: Math.round(sr.width * 10) / 10,
            svgH: Math.round(sr.height * 10) / 10,
            vbRatio: vb.length === 4 && vb[3] > 0 ? vb[2] / vb[3] : 0,
            saveBottom: Math.round(br.bottom * 10) / 10,
            specBottom: Math.round(sp.bottom * 10) / 10,
            intBottom: Math.round(ir.bottom * 10) / 10,
            innerHeight,
            scrollY
          };
        });

        T.check(`preview-fits/${width}x${height}/preview-height-le-70pct`,
          m.svgH > 0 && m.svgH <= 0.7 * m.innerHeight && m.paperH <= 0.7 * m.innerHeight,
          `paperH=${m.paperH} svgH=${m.svgH} vs 70% of ${m.innerHeight} (${0.7 * m.innerHeight})`);
        T.check(`preview-fits/${width}x${height}/save-svg-on-screen`,
          m.scrollY === 0 && m.saveBottom <= m.innerHeight && m.specBottom <= m.innerHeight,
          JSON.stringify(m));
        T.check(`preview-fits/${width}x${height}/peak-table-in-view`,
          m.intBottom <= m.innerHeight,
          `intBottom=${m.intBottom} innerHeight=${m.innerHeight}`);
        T.check(`preview-fits/${width}x${height}/svg-keeps-aspect`,
          m.vbRatio > 0 && Math.abs(m.svgW / m.svgH - m.vbRatio) < 0.02,
          JSON.stringify(m));

        const saved = await h.exportSvg();
        const attrs = await p.evaluate(raw => {
          const doc = new DOMParser().parseFromString(raw, 'image/svg+xml');
          const root = doc.querySelector('svg');
          return root ? {w: root.getAttribute('width'), h: root.getAttribute('height'), vb: root.getAttribute('viewBox')} : null;
        }, saved);
        T.check(`preview-fits/${width}x${height}/export-dimensions-unchanged`,
          !!attrs && attrs.w === '3.5in' && attrs.h === '2.6in' && attrs.vb === '0 0 252 187.2',
          JSON.stringify(attrs));

        T.check(`preview-fits/${width}x${height}/no-page-errors`, !errs.length, errs.join(' | '));
      } finally {
        await close();
      }
    });
  }

  T.done();
  process.exit(0);
})();
