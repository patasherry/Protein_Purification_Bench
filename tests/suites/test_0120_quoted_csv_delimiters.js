// quick: ^parsing: generic$
// RFC-4180 quote-aware delimiter scoring and quoted European decimal-comma CSV/ARW parsing (#2426).

const { open, H, suite } = require('../lib/harness');

(async () => {
  const T = suite('test_0120_quoted_csv_delimiters');

  await T.t('quoted_metadata_and_quoted_decimal_comma_csvs', async () => {
    const { p, errs, close } = await open({ width: 1400, height: 1000 });
    const h = H(p);
    try {
      await p.click('#homeQuick');
      await h.wait(400);
      await p.locator('#toast').evaluate(e => e.replaceChildren());

      // (1) 25-row CSV with comma-containing quoted metadata columns + Gaussian peak at 6.00 min
      const rows1 = ['Sample,Column,Time (min),UV 280 (mAU)'];
      for (let i = 0; i < 25; i++) {
        const t = i * 0.5;
        const y = 10 + 90 * Math.exp(-0.5 * Math.pow((t - 6) / 0.6, 2));
        rows1.push(`"Target A, prep 1","Superdex 200, 10/300",${t.toFixed(2)},${y.toFixed(2)}`);
      }

      // (2) 25-row quoted European decimal-comma CSV + Gaussian peak at 5.00 min
      const rows2 = ['"Time (min)","UV 280 (mAU)"'];
      for (let i = 0; i < 25; i++) {
        const t = i * 0.5;
        const y = 10.5 + 85 * Math.exp(-0.5 * Math.pow((t - 5) / 0.5, 2));
        rows2.push(`"${t.toFixed(2).replace('.', ',')}","${y.toFixed(2).replace('.', ',')}"`);
      }

      await p.setInputFiles('#file', [
        { name: 'quoted_meta_trace.csv', mimeType: 'text/csv', buffer: Buffer.from(rows1.join('\n') + '\n') },
        { name: 'quoted_eu_decimal_trace.csv', mimeType: 'text/csv', buffer: Buffer.from(rows2.join('\n') + '\n') }
      ]);
      await h.wait(600);

      const toasts = await h.toasts();
      T.check(
        'no_has_no_data_points_toast',
        !toasts.some(t => /has no data points|no columns of numbers/i.test(t)),
        `toasts=${JSON.stringify(toasts)}`
      );

      const traceNames = await p.$$eval('#list .trace input[data-k="name"]', els => els.map(e => e.value.trim()));
      T.check(
        'both_quoted_csv_traces_loaded',
        traceNames.includes('quoted_meta_trace') && traceNames.includes('quoted_eu_decimal_trace'),
        `traceNames=${JSON.stringify(traceNames)}`
      );

      const svg = await h.exportSvg();
      const plotInfo = await p.evaluate(raw => {
        const host = document.createElement('div');
        host.innerHTML = raw;
        const paths = [...host.querySelectorAll('g[clip-path*="plot-area"] > path')].map(el => el.getAttribute('d') || '');
        return {
          pathCount: paths.length,
          allValidCurves: paths.length === 2 && paths.every(d => /^M[\d.-]+\s+[\d.-]+/.test(d) && d.includes('L') && !/NaN/.test(d))
        };
      }, svg);
      T.check(
        'exported_svg_plots_both_trace_curves',
        plotInfo.pathCount === 2 && plotInfo.allValidCurves,
        JSON.stringify(plotInfo)
      );

      const boxes = await h.svgBoxes(svg);
      const tickTexts = boxes.texts.map(t => t.t.trim());
      T.check(
        'exported_svg_reaches_12_min_without_clipping',
        tickTexts.includes('12') && boxes.clipped.length === 0,
        JSON.stringify({ ticks: tickTexts.slice(0, 15), clipped: boxes.clipped })
      );

      T.check('no_page_errors_csv', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('empower_arw_quoted_decimal_commas_and_ischrom', async () => {
    const { p, errs, close } = await open({ width: 1400, height: 1000 });
    const h = H(p);
    try {
      await p.click('#homeQuick');
      await h.wait(400);
      await p.locator('#toast').evaluate(e => e.replaceChildren());

      const arwLines = [
        '"SampleName","Vial","Channel"',
        '"Target A, prep 1","1:A,2","PDA 280.0 nm"'
      ];
      for (let i = 0; i < 25; i++) {
        const t = i * 0.5;
        const y = 0.01 + 0.45 * Math.exp(-0.5 * Math.pow((t - 6) / 0.5, 2));
        arwLines.push(`"${t.toFixed(2).replace('.', ',')}","${y.toFixed(4).replace('.', ',')}"`);
      }

      await p.setInputFiles('#file', {
        name: 'empower_quoted_dc.arw',
        mimeType: 'application/octet-stream',
        buffer: Buffer.from(arwLines.join('\r\n') + '\r\n')
      });
      await h.wait(500);

      const arwToasts = await h.toasts();
      const arwNames = await p.$$eval('#list .trace input[data-k="name"]', els => els.map(e => e.value.trim()));
      T.check(
        'empower_arw_quoted_decimal_comma_loads',
        !arwToasts.some(t => /has no data points/i.test(t)) && arwNames.some(n => /Target A, prep 1/.test(n)),
        JSON.stringify({ arwToasts, arwNames })
      );

      // Header-only quoted chromatogram with embedded commas reports "has no data points" via quote-aware isChrom
      await p.locator('#toast').evaluate(e => e.replaceChildren());
      await p.setInputFiles('#file', {
        name: 'empty_quoted_headers.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from('"Time, min","UV, 280 nm"\n')
      });
      await h.wait(400);
      const emptyToasts = await h.toasts();
      T.check(
        'quoted_header_only_csv_reports_no_data_points',
        emptyToasts.some(t => /has no data points/i.test(t)),
        `emptyToasts=${JSON.stringify(emptyToasts)}`
      );

      T.check('no_page_errors_arw', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
