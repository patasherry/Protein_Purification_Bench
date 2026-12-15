// quick: ^runs: windows and fractions$
// Right-axis buffer concentration parsing (#2436): parenthesized formulas such as (NH4)2SO4 in Buffer A/B with Buffer A floor,
// and case-insensitive molarity unit normalization (m -> M -> mM, mm -> mM, um/µm -> µM) in parseBufB, compsOf, and axisConc.
// Synthetic data only, measured on exported SVGs via harness. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0200_buffer_axis_conc');

  const openDetailsFor = async loc => {
    await loc.evaluate(el => {
      let d = el.closest('details');
      while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
    });
  };

  const rightAxisNumericTicks = boxes => {
    const rightNums = boxes.texts
      .filter(t => /^-?\d+(?:\.\d+)?$/.test(t.t.trim()) && t.x > boxes.root.x + boxes.root.w * 0.72)
      .map(t => ({v: +t.t.trim(), x: t.x, y: t.y}));
    if (!rightNums.length) return [];
    // Right-axis tick labels share a common left edge (x = R + tOut + 3) stacked vertically along the right spine
    let bestCluster = [];
    for (const q of rightNums) {
      const cl = rightNums.filter(r => Math.abs(r.x - q.x) < 2);
      if (cl.length > bestCluster.length) bestCluster = cl;
    }
    return bestCluster.map(q => q.v).sort((a, b) => a - b);
  };

  await T.t('nh4-2-so4-and-unit-case', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    p.on('dialog', d => d.accept());
    try {
      await h.newProject('Buffer axis conc');
      await h.addRun(src('q'));

      const card = p.locator('.trace.run.sel').first();
      const rc = card.locator('details.runcond');
      if (!(await rc.evaluate(d => d.open))) { await rc.locator('summary').first().click(); await h.wait(150); }

      const bufA = card.locator('[data-k="mBufA"]');
      const bufB = card.locator('[data-k="mBufB"]');
      await bufA.fill('50 mM Tris pH 8.0, 200 mM (NH4)2SO4');
      await bufB.fill('50 mM Tris pH 8.0, 1.5 M (NH4)2SO4');
      await h.wait(300);

      const svg1 = await h.exportSvg();
      const b1 = await h.svgBoxes(svg1);
      const hasNh4Title = b1.texts.some(t => t.t.trim() === '(NH4)2SO4 (mM)');
      const hasFallbackPct = b1.texts.some(t => t.t.trim() === 'Buffer B (%)');
      const rTicks1 = rightAxisNumericTicks(b1);
      const minTick1 = rTicks1.length ? Math.min(...rTicks1) : -1;
      T.check('nh4so4.right-axis-title-and-floor',
        hasNh4Title && !hasFallbackPct && rTicks1.length >= 3 && minTick1 >= 200 && b1.clipped.length === 0,
        JSON.stringify({hasNh4Title, hasFallbackPct, rTicks1, clipped: b1.clipped, texts: b1.texts.map(t => t.t)}));

      // Lowercase '500 mm imidazole' on bufB normalizes unit to 'Imidazole (mM)'
      const axIn = card.locator('[data-k="bufB"]');
      await openDetailsFor(axIn);
      await h.wait(100);
      await axIn.fill('500 mm imidazole');
      await h.wait(300);

      const svg2 = await h.exportSvg();
      const b2 = await h.svgBoxes(svg2);
      const hasImidMm = b2.texts.some(t => t.t.trim() === 'Imidazole (mM)');
      const hasImidLower = b2.texts.some(t => t.t.trim() === 'Imidazole (mm)');
      T.check('unit-case.mm-normalized-to-mM',
        hasImidMm && !hasImidLower && b2.clipped.length === 0,
        JSON.stringify({hasImidMm, hasImidLower, texts: b2.texts.map(t => t.t)}));

      // Lowercase '1.2 m nacl' and '250 um peptide' normalize molarity units and standard salt casing
      await axIn.fill('1.2 m nacl');
      await h.wait(250);
      const b3 = await h.svgBoxes(await h.exportSvg());
      const rTicks3 = rightAxisNumericTicks(b3);
      T.check('unit-case.m-converts-to-mM-and-NaCl',
        b3.texts.some(t => t.t.trim() === 'NaCl (mM)') && rTicks3.some(v => v >= 1000),
        JSON.stringify({texts: b3.texts.map(t => t.t), rTicks3}));

      await axIn.fill('250 um peptide');
      await h.wait(250);
      const b4 = await h.svgBoxes(await h.exportSvg());
      T.check('unit-case.um-normalized-to-uM',
        b4.texts.some(t => t.t.trim() === 'Peptide (µM)') && !b4.texts.some(t => /\(um\)/i.test(t.t)),
        JSON.stringify({texts: b4.texts.map(t => t.t)}));

      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
