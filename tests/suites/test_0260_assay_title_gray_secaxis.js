// quick: ^figure: shared bits$
// Standalone assay title wrapping/positioning, grayscale palette compliance in buildAssaySVG/assaySeriesData,
// plotted curve grid sampling in allHigh, and per-run run.secAxis handling in runHasSecAxis (#2443).
// Synthetic data only, measured on exported SVGs via harness and getComputedStyle. UI and DOM only.
const {open, H, suite, src, fits} = require('../lib/harness');
(async () => {
  const T = suite('test_0260_assay_title_gray_secaxis');

  const setOptDom = async (p, id, val) => {
    const loc = p.locator('#' + id);
    if (await loc.isVisible().catch(() => false)) {
      const tag = await loc.evaluate(e => e.tagName + ':' + e.type);
      if (tag === 'INPUT:checkbox') { if ((await loc.isChecked()) !== !!val) await loc.click(); }
      else await loc.selectOption(String(val));
    } else {
      await p.evaluate(([k, v]) => {
        const e = document.getElementById(k);
        if (!e) throw new Error('missing #' + k);
        if (e.type === 'checkbox') e.checked = !!v;
        else e.value = String(v);
        e.dispatchEvent(new Event('input', {bubbles: true}));
        e.dispatchEvent(new Event('change', {bubbles: true}));
      }, [id, val]);
    }
  };

  await T.t('secaxis-title-and-grayscale', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', 'Fraction,Rep1,Rep2\nT1,1.2,1.3\nT2,4.5,4.7');
      await p.click('#assayPasteGo'); await h.wait(400);

      // Link assay to the loaded IMAC run
      const runSel = p.locator('#assayPanel select[data-ak="runId"]').first();
      const runOptVal = await runSel.locator('option:not([value=""])').first().getAttribute('value');
      await runSel.selectOption(runOptVal); await h.wait(250);

      // Default right axis on IMAC run has a %B gradient, so overlay starts disabled
      const ovOpt = p.locator('#assayPanel select[data-ad="placement"] option[value="overlay"]').first();
      const disabledWithGrad = await ovOpt.evaluate(o => o.disabled);
      T.check('secaxis.overlay-disabled-when-grad-active', disabledWithGrad, `disabled=${disabledWithGrad}`);

      // Setting per-run secAxis to 'none' frees the right axis so overlay placement becomes enabled
      const secSel = p.locator('.trace.run.sel select[data-k="secAxis"]').first();
      await secSel.selectOption('none'); await h.wait(250);
      const disabledWhenSecNone = await ovOpt.evaluate(o => o.disabled);
      T.check('secaxis.overlay-enabled-when-run-secaxis-none', !disabledWhenSecNone, `disabled=${disabledWhenSecNone}`);

      // Unlink run, view standalone assay plot, set long title, enable #o-runTitle and #o-palette = 'gray'
      await runSel.selectOption(''); await h.wait(250);
      await p.locator('#assayPanel [data-assay-act="view"]').first().click(); await h.wait(300);
      const nameIn = p.locator('#assayPanel input[data-ak="name"]').first();
      await nameIn.fill('Michaelis-Menten Kinetics of Recombinant Human NAD Kinase');
      await nameIn.dispatchEvent('change');
      await h.wait(250);

      await setOptDom(p, 'o-runTitle', true); await h.wait(200);
      await setOptDom(p, 'o-palette', 'gray'); await h.wait(300);

      const svg = await h.exportSvg();
      const boxes = await h.svgBoxes(svg);
      const hasTitleWords = boxes.texts.some(t => /Michaelis-Menten/.test(t.t)) && boxes.texts.some(t => /Kinase/.test(t.t));
      T.check('title.wrapped-and-unclipped', hasTitleWords && boxes.clipped.length === 0,
        JSON.stringify({clipped: boxes.clipped, texts: boxes.texts.map(t => t.t)}));

      const pg = await p.context().newPage();
      let grayRes;
      try {
        await pg.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0;padding:0">' + svg + '</body>');
        await pg.waitForSelector('svg', {timeout: 5000});
        grayRes = await pg.evaluate(() => {
          const parseRgb = v => {
            if (!v || v === 'none' || v === 'transparent') return {none: true, gray: true, raw: v};
            const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(v);
            if (!m) return {none: false, gray: false, raw: v};
            const r = +m[1], g = +m[2], b = +m[3];
            return {none: false, gray: r === g && g === b, raw: v};
          };
          const checkEls = (els, needFill, needStroke) => els.map(el => {
            const cs = getComputedStyle(el), f = parseRgb(cs.fill), s = parseRgb(cs.stroke);
            return {
              text: (el.textContent || '').trim(),
              fill: f.raw,
              stroke: s.raw,
              ok: f.gray && s.gray && (!needFill || !f.none) && (!needStroke || !s.none)
            };
          });
          const bars = checkEls([...document.querySelectorAll('.assay-bar')], true, true);
          const pts = checkEls([...document.querySelectorAll('.assay-pt')], true, true);
          const errs = checkEls([...document.querySelectorAll('.assay-err')], false, true);
          const axisTitles = checkEls(
            [...document.querySelectorAll('svg text')].filter(el => {
              const t = (el.textContent || '').trim();
              return t === 'Fraction' || /^(Rate|Activity|Specific activity|Relative activity)\b/.test(t);
            }),
            true,
            false
          );
          return {bars, pts, errs, axisTitles};
        });
      } finally {
        await pg.close();
      }
      const allPresent = grayRes.bars.length === 2 && grayRes.pts.length === 2 && grayRes.errs.length === 2 && grayRes.axisTitles.length === 2;
      const badGray = [...grayRes.bars, ...grayRes.pts, ...grayRes.errs, ...grayRes.axisTitles].filter(x => !x.ok);
      T.check('grayscale.bars-pts-errs-and-axis-titles', allPresent && badGray.length === 0,
        JSON.stringify({counts: {bars: grayRes.bars.length, pts: grayRes.pts.length, errs: grayRes.errs.length, axisTitles: grayRes.axisTitles.length}, badGray}));
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('multiseries-grayscale-and-curve-peak-headroom', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await setOptDom(p, 'o-palette', 'gray'); await h.wait(200);
      await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);

      // Haldane curve peaking near S = 0.45 (~71.7) while data points skip [0.15..1.5], so max data y is ~50.4 and predict(xm=12) is ~8.0
      const hal = s => 200 * s / (0.4 + s + s * s / 0.5);
      const S = [0.05, 0.1, 0.15, 1.5, 3, 6, 12];
      const rows = ['Series,[S] (mM),Rep1,Rep2'];
      [['WT', 1], ['Mut', 0.65]].forEach(([nm, k]) => {
        S.forEach(s => {
          const v = hal(s) * k;
          rows.push(`${nm},${s},${(v * 0.99).toFixed(3)},${(v * 1.01).toFixed(3)}`);
        });
      });
      await p.click('#assayPasteToggle');
      await p.fill('#assayPaste', rows.join('\n'));
      await p.click('#assayPasteGo'); await h.wait(400);

      const modelSel = p.locator('#assayPanel .assay-card select[data-af="model"]').first();
      await modelSel.selectOption('subInhib'); await h.wait(400);
      await p.locator('#assayPanel [data-assay-act="view"]').first().click(); await h.wait(300);

      const svg = await h.exportSvg();
      const bCurve = await h.svgBoxes(svg, '.assay-fit-curve');
      const pg = await p.context().newPage();
      let multiRes;
      try {
        await pg.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0;padding:0">' + svg + '</body>');
        await pg.waitForSelector('svg', {timeout: 5000});
        multiRes = await pg.evaluate(() => {
          const isGray = v => {
            const m = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(v || '');
            return !!m && +m[1] === +m[2] && +m[2] === +m[3];
          };
          const curves = [...document.querySelectorAll('.assay-fit-curve')];
          const pts = [...document.querySelectorAll('.assay-pt')];
          const yAxisLine = [...document.querySelectorAll('svg g[stroke="#000000"] line, svg g[stroke="#000000"] rect')]
            .map(e => e.getBoundingClientRect())
            .filter(r => r.height > 40)[0];
          const curveRects = curves.map(c => c.getBoundingClientRect());
          return {
            nCurves: curves.length,
            allCurvesGray: curves.every(c => isGray(getComputedStyle(c).stroke)),
            allPtsGray: pts.every(c => isGray(getComputedStyle(c).fill)),
            plotTop: yAxisLine ? yAxisLine.top : null,
            minCurveTop: curveRects.length ? Math.min(...curveRects.map(r => r.top)) : null
          };
        });
      } finally {
        await pg.close();
      }
      T.check('multiseries.grayscale-curves-and-points',
        multiRes.nCurves === 2 && multiRes.allCurvesGray && multiRes.allPtsGray,
        JSON.stringify(multiRes));
      T.check('kinetics.curve-peak-within-plot-top',
        multiRes.plotTop != null && multiRes.minCurveTop != null && multiRes.minCurveTop >= multiRes.plotTop - 1 && bCurve.clipped.length === 0,
        JSON.stringify({multiRes, clipped: bCurve.clipped}));
      T.check('multiseries.no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
