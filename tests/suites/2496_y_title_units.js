// 2496 overlay y-axis title: mixed units across visible traces are both named in the automatic title (without rescaling data),
// user-typed ylabel overrides it, and a 70-character automatic column header fits inside the exported SVG without clipping (#2496).
// quick: ^figure: HPLC overlay
// quick: ^figure: shared bits$
const {open, H, suite} = require('../lib/harness');

(async () => {
  const T = suite('2496_y_title_units');

  const mkCsv = (yHeader, peakH, center) => {
    const rows = [`Volume (mL),${yHeader}`];
    for (let i = 0; i <= 60; i++) {
      const x = (i * 0.25).toFixed(2);
      const y = (peakH * Math.exp(-0.5 * ((i * 0.25 - center) / 0.8) ** 2)).toFixed(4);
      rows.push(`${x},${y}`);
    }
    return rows.join('\n') + '\n';
  };

  await T.t('mixed_units', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    try {
      await p.click('#homeQuick');
      await h.wait(400);
      await p.setInputFiles('#file', [
        {name: 'trace_mau.csv', mimeType: 'text/csv', buffer: Buffer.from(mkCsv('UV 280 (mAU)', 80, 6))},
        {name: 'trace_au.csv', mimeType: 'text/csv', buffer: Buffer.from(mkCsv('UV 280 (AU)', 0.5, 9))}
      ]);
      await h.wait(500);

      const svg = await h.exportSvg(), b = await h.svgBoxes(svg);
      const txts = b.texts.map(t => t.t.trim());
      const hasBoth = txts.some(t => /\bmAU\b/.test(t) && /\bAU\b/.test(t));
      T.check('mixed/both-units-in-y-title', hasBoth, `texts: ${txts.join(' | ')}`);
      T.check('mixed/not-rescaled', !txts.some(t => /^[45]00(?:\.0+)?$/.test(t)), `ticks/texts: ${txts.join(' | ')}`);
      T.check('mixed/no-clipped-text', b.clipped.length === 0, JSON.stringify(b.clipped));

      if (!(await p.isVisible('#o-ylabel'))) {
        await p.fill('#panelSearch', 'Y axis title');
        await h.wait(200);
      }
      await p.fill('#o-ylabel', 'Custom Y (arb. units)');
      await p.dispatchEvent('#o-ylabel', 'change');
      await h.wait(250);

      const svgCustom = await h.exportSvg(), bCustom = await h.svgBoxes(svgCustom);
      const txtsCustom = bCustom.texts.map(t => t.t.trim());
      T.check('mixed/user-ylabel-wins', txtsCustom.includes('Custom Y (arb. units)') && !txtsCustom.some(t => /\bmAU\b/.test(t) && /\bAU\b/.test(t)), `texts: ${txtsCustom.join(' | ')}`);
      T.check('mixed/no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('long_70_char_y_header', async () => {
    const LONG_Y = 'UV 280 nm Analytical SEC Protein Detector Channel A12 Absorbance (mAU)';
    T.check('long/header-is-70-chars', LONG_Y.length === 70, `len=${LONG_Y.length}`);
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    try {
      await p.click('#homeQuick');
      await h.wait(400);
      await p.setInputFiles('#file', {name: 'long_header.csv', mimeType: 'text/csv', buffer: Buffer.from(mkCsv(LONG_Y, 120, 7.5))});
      await h.wait(500);

      const svg = await h.exportSvg(), b = await h.svgBoxes(svg);
      const joined = b.texts.map(t => t.t.trim()).join(' ');
      T.check('long/y-title-present', /UV 280/.test(joined) && /\(mAU\)/.test(joined), `texts: ${joined}`);
      T.check('long/no-clipped-text', b.clipped.length === 0, `clipped: ${JSON.stringify(b.clipped)}`);
      const svgHits = [];
      for (let i = 0; i < b.texts.length; i++) {
        for (let j = i + 1; j < b.texts.length; j++) {
          const a = b.texts[i], c = b.texts[j];
          const w = Math.min(a.right, c.right) - Math.max(a.x, c.x), hgt = Math.min(a.bottom, c.bottom) - Math.max(a.y, c.y);
          if (w > 0.5 && hgt > 0.5) svgHits.push(`${a.t} × ${c.t}`);
        }
      }
      T.check('long/no-exported-svg-overlaps', svgHits.length === 0, `svg overlaps: ${svgHits.join(', ')}`);
      const ov = await h.overlaps();
      T.check('long/no-overlaps', ov.length === 0, `overlaps: ${ov.join(', ')}`);
      T.check('long/no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('non_uv_and_unitless_mixed', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    try {
      await p.click('#homeQuick');
      await h.wait(400);
      await p.setInputFiles('#file', [
        {name: 'det_mv.csv', mimeType: 'text/csv', buffer: Buffer.from(mkCsv('Detector A [mV]', 45, 5))},
        {name: 'det_v.csv', mimeType: 'text/csv', buffer: Buffer.from(mkCsv('Detector B (V)', 1.2, 8))}
      ]);
      await h.wait(500);
      const svg = await h.exportSvg(), b = await h.svgBoxes(svg);
      const txts = b.texts.map(t => t.t.trim());
      T.check('non_uv/signal-both-units', txts.some(t => /^Signal\b/.test(t) && /\bmV\b/.test(t) && /\bV\b/.test(t)), `texts: ${txts.join(' | ')}`);
      T.check('non_uv/no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }

    const q1 = await open(), h1 = H(q1.p);
    q1.p.setDefaultTimeout(10000);
    try {
      await q1.p.click('#homeQuick');
      await h1.wait(400);
      await q1.p.setInputFiles('#file', [
        {name: 'uv_mau.csv', mimeType: 'text/csv', buffer: Buffer.from(mkCsv('UV 280 (mAU)', 90, 5.5))},
        {name: 'raw_sig.csv', mimeType: 'text/csv', buffer: Buffer.from(mkCsv('Signal', 12, 8.5))}
      ]);
      await h1.wait(500);
      const svg1 = await h1.exportSvg(), b1 = await h1.svgBoxes(svg1);
      const tx1 = b1.texts.map(t => t.t.trim());
      T.check('unitless/mau-then-signal', tx1.some(t => /\bmAU\b.*\bunlabelled\b/.test(t)) && !tx1.includes('UV 280 (mAU)'), `texts: ${tx1.join(' | ')}`);
      T.check('unitless/no-page-errors-1', !q1.errs.length, q1.errs.join(' | '));
    } finally { await q1.close(); }

    const q2 = await open(), h2 = H(q2.p);
    q2.p.setDefaultTimeout(10000);
    try {
      await q2.p.click('#homeQuick');
      await h2.wait(400);
      await q2.p.setInputFiles('#file', [
        {name: 'raw_sig.csv', mimeType: 'text/csv', buffer: Buffer.from(mkCsv('Signal', 12, 5.5))},
        {name: 'uv_mau.csv', mimeType: 'text/csv', buffer: Buffer.from(mkCsv('UV 280 (mAU)', 90, 8.5))}
      ]);
      await h2.wait(500);
      const svg2 = await h2.exportSvg(), b2 = await h2.svgBoxes(svg2);
      const tx2 = b2.texts.map(t => t.t.trim());
      T.check('unitless/signal-then-mau', tx2.some(t => /\bunlabelled\b.*\bmAU\b/.test(t)) && !tx2.includes('Signal'), `texts: ${tx2.join(' | ')}`);

      await q2.p.reload();
      await h2.wait(400);
      await q2.p.click('#homeQuick');
      await h2.wait(400);
      await q2.p.setInputFiles('#file', [
        {name: 'bare_mau.csv', mimeType: 'text/csv', buffer: Buffer.from(mkCsv('UV 280 mAU', 70, 5.5))},
        {name: 'brace_au.csv', mimeType: 'text/csv', buffer: Buffer.from(mkCsv('UV 280 {AU}', 0.7, 8.5))}
      ]);
      await h2.wait(500);
      const svg3 = await h2.exportSvg(), b3 = await h2.svgBoxes(svg3);
      const tx3 = b3.texts.map(t => t.t.trim());
      T.check('unparen_and_brace/both-units', tx3.some(t => /^Absorbance\b/.test(t) && /\bmAU\b/.test(t) && /\bAU\b/.test(t)), `texts: ${tx3.join(' | ')}`);
      T.check('unitless/no-page-errors-2', !q2.errs.length, q2.errs.join(' | '));
    } finally { await q2.close(); }
  });

  T.done();
})();
