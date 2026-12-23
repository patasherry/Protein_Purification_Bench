// quick: ^band tags
// quick: ^gels$
// Issue #2493 (F03.4): standalone gel figure with long diagonal lane labels fits within the chosen journal preset width without clipping text.
// Synthetic data, UI, DOM and exported SVG only.
const {open, H, suite} = require('../lib/harness');

(async () => {
  const T = suite('2493_gel_width');

  const ensureVisible = loc => loc.evaluate(e => {
    let cur = e;
    while (cur && cur !== document.body) {
      if (cur.tagName === 'DETAILS') cur.open = true;
      if (cur.classList && cur.classList.contains('collapsed')) cur.classList.remove('collapsed');
      cur = cur.parentElement;
    }
  });

  const setVal = async (p, sel, val) => {
    const loc = p.locator(sel);
    await ensureVisible(loc);
    const type = await loc.evaluate(e => e.type);
    if (type === 'checkbox') {
      await loc.setChecked(!!val);
    } else {
      await loc.evaluate((e, v) => {
        e.value = String(v);
        e.dispatchEvent(new Event('input', {bubbles: true}));
        e.dispatchEvent(new Event('change', {bubbles: true}));
      }, val);
    }
  };

  const svgWidthMm = svg => {
    const m = svg.match(/<svg\b[^>]*?\swidth="([\d.]+)\s*(mm|cm|in|pt|px)?"/i);
    if (!m) return NaN;
    const v = parseFloat(m[1]), u = (m[2] || 'px').toLowerCase();
    return u === 'mm' ? v : u === 'cm' ? v * 10 : u === 'in' ? v * 25.4 : u === 'pt' ? v * 25.4 / 72 : v * 25.4 / 96;
  };

  await T.t('nature-single-column-diagonal-lane-labels-fit-width', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick');
      await h.wait(250);

      const b64 = await p.evaluate(() => {
        const W = 400, Hh = 360, c = document.createElement('canvas');
        c.width = W; c.height = Hh;
        const ctx = c.getContext('2d'), im = ctx.createImageData(W, Hh);
        const lSizes = [250, 150, 100, 75, 50, 37, 25, 20, 15, 10];
        const yFor = kda => 35 + (Math.log10(250) - Math.log10(kda)) / (Math.log10(250) - Math.log10(10)) * 290;
        const ladBands = lSizes.map(k => [yFor(k), 95, 3.2]);
        for (let y = 0; y < Hh; y++) {
          for (let x = 0; x < W; x++) {
            const lane = Math.floor(x / 100), dx = Math.abs((x % 100) - 50);
            const w = Math.exp(-0.5 * Math.pow(dx / 22, 6));
            const bands = lane === 0 ? ladBands : [[yFor(42), 140, 5.5], [yFor(18), 55, 5.5]];
            const dark = bands.reduce((s, [mu, ht, sd]) => s + ht * Math.exp(-0.5 * Math.pow((y - mu) / sd, 2)), 0) * w;
            const v = Math.round(Math.max(18, 240 - dark));
            const j = 4 * (W * y + x);
            im.data[j] = im.data[j + 1] = im.data[j + 2] = v;
            im.data[j + 3] = 255;
          }
        }
        ctx.putImageData(im, 0, 0);
        return c.toDataURL('image/png').split(',')[1];
      });

      await p.setInputFiles('#gelFile', {name: 'synth_nature_2493.png', mimeType: 'image/png', buffer: Buffer.from(b64, 'base64')});
      await p.waitForSelector('#figtabs [data-fig^="g"]', {timeout: 10000});

      const gelTab = p.locator('#figtabs .figtab', {hasText: /Gel:/i}).first();
      if (await gelTab.count() && (await gelTab.getAttribute('aria-selected')) !== 'true') {
        await gelTab.click();
      }

      if (await p.locator('#moreBtn').isVisible().catch(() => false)) await p.click('#moreBtn');
      await setVal(p, '#o-gelAutoCrop', false);
      for (const [sel, val] of [['#g-cl', '0'], ['#g-cr', '0'], ['#g-ct', '0'], ['#g-cb', '0'], ['#g-n', '4']]) {
        await setVal(p, sel, val);
      }
      await setVal(p, '#o-preset', 'nature1');

      const labels30 = [
        'Ladder_BioRad_PrecisionPlus_01',
        'HisTrap_FF_elution_fraction_02',
        'IonExchange_Q_elution_pool_03A',
        'Superdex200_monomer_peak_pool4'
      ];
      await setVal(p, '#g-labels', labels30.join(', '));

      if (await p.locator('#la0').count()) await setVal(p, '#la0', 'marker');
      if (await p.locator('#g-autoLadder').count()) {
        const autoLad = p.locator('#g-autoLadder');
        await ensureVisible(autoLad);
        await autoLad.click();
      }
      await h.wait(150);

      // 1. 30-character diagonal lane labels fit inside Nature single-column width (<= 89.5 mm) with 0 clipped text
      const svg1 = await h.exportSvg();
      const wMm1 = svgWidthMm(svg1);
      const boxes1 = await h.svgBoxes(svg1);
      const diagBoxes = labels30.map(lbl => boxes1.texts.find(t => t.t.trim() === lbl)).filter(Boolean);
      const allDiagonal = diagBoxes.length === 4 && diagBoxes.every(b => b.w > 25 && b.h > 25);

      T.check('nature1-30char.diagonal-and-fits-89mm',
        wMm1 <= 89.5 && allDiagonal && boxes1.clipped.length === 0,
        `width=${wMm1.toFixed(2)} mm, found=${diagBoxes.length}, allDiag=${allDiagonal}, clipped=${JSON.stringify(boxes1.clipped)}`);

      // 2. Adding right-side target arrow + purity row alongside 30-character labels still fits inside 89.5 mm unclipped
      await setVal(p, '#o-taggedName', 'His-SUMO');
      await setVal(p, '#o-targetArrow', true);
      await setVal(p, '#o-purRow', true);
      const lane2Chip = p.locator('#bandTable tbody tr').nth(1).locator('.bchip').first();
      if (await lane2Chip.count()) {
        await ensureVisible(lane2Chip);
        await lane2Chip.click();
      }
      await h.wait(120);
      const svg2 = await h.exportSvg();
      const wMm2 = svgWidthMm(svg2);
      const boxes2 = await h.svgBoxes(svg2);
      T.check('nature1-30char-with-arrow-and-purity.fits-89mm',
        wMm2 <= 89.5 && boxes2.clipped.length === 0,
        `width=${wMm2.toFixed(2)} mm, clipped=${JSON.stringify(boxes2.clipped)}`);

      // 3. Long #o-taggedName triggering view.taMode=1 with extraW=true + 30-character lane labels stays diagonal and <= 89.5 mm
      await setVal(p, '#o-taggedName', 'Recombinant_Human_TGTA_His6_SUMO_Fusion');
      if (await lane2Chip.count()) {
        await ensureVisible(lane2Chip);
        await lane2Chip.click(); // cycle target -> tagged so #o-taggedName applies
      }
      await h.wait(120);
      const svgTa1 = await h.exportSvg();
      const wMmTa1 = svgWidthMm(svgTa1);
      const boxesTa1 = await h.svgBoxes(svgTa1);
      const diagBoxesTa1 = labels30.map(lbl => boxesTa1.texts.find(t => t.t.trim() === lbl)).filter(Boolean);
      const allDiagTa1 = diagBoxesTa1.length === 4 && diagBoxesTa1.every(b => b.w > 25 && b.h > 25);
      T.check('nature1-long-taggedName-taMode1.diagonal-and-fits-89mm',
        wMmTa1 <= 89.5 && allDiagTa1 && boxesTa1.clipped.length === 0,
        `width=${wMmTa1.toFixed(2)} mm, allDiag=${allDiagTa1}, clipped=${JSON.stringify(boxesTa1.clipped)}`);

      // 4. Extreme 80-character lane labels clamp/rotate cleanly so width still stays <= 89.5 mm without clipping
      await setVal(p, '#o-targetArrow', false);
      const labels80 = [1, 2, 3, 4].map(k => (`Lane_${k}_Recombinant_Human_Protein_HisTrap_NiNTA_Affinity_Chromatography_Elution_0` + k).slice(0, 80));
      await setVal(p, '#g-labels', labels80.join(', '));
      await h.wait(120);
      const svg3 = await h.exportSvg();
      const wMm3 = svgWidthMm(svg3);
      const boxes3 = await h.svgBoxes(svg3);
      T.check('nature1-80char-extreme.fits-89mm-unclipped',
        wMm3 <= 89.5 && boxes3.clipped.length === 0 && labels80.every(l => boxes3.texts.some(t => t.t.trim() === l)),
        `width=${wMm3.toFixed(2)} mm, clipped=${JSON.stringify(boxes3.clipped)}`);

      // 5. 8-lane gel where Lane 0 has a ~65-70 char label and Lanes 1-7 are short ('FT', 'W1', 'E1'..'E5'): secant step converges <= 89.5 mm
      const b64Eight = await p.evaluate(() => {
        const W = 640, Hh = 360, c = document.createElement('canvas');
        c.width = W; c.height = Hh;
        const ctx = c.getContext('2d'), im = ctx.createImageData(W, Hh);
        const yFor = kda => 35 + (Math.log10(250) - Math.log10(kda)) / (Math.log10(250) - Math.log10(10)) * 290;
        for (let y = 0; y < Hh; y++) {
          for (let x = 0; x < W; x++) {
            const dx = Math.abs((x % 80) - 40);
            const w = Math.exp(-0.5 * Math.pow(dx / 18, 6));
            const bands = [[yFor(42), 140, 5.5], [yFor(18), 55, 5.5]];
            const dark = bands.reduce((s, [mu, ht, sd]) => s + ht * Math.exp(-0.5 * Math.pow((y - mu) / sd, 2)), 0) * w;
            const v = Math.round(Math.max(18, 240 - dark));
            const j = 4 * (W * y + x);
            im.data[j] = im.data[j + 1] = im.data[j + 2] = v;
            im.data[j + 3] = 255;
          }
        }
        ctx.putImageData(im, 0, 0);
        return c.toDataURL('image/png').split(',')[1];
      });
      const prevTabs = await p.locator('#figtabs [data-fig^="g"]').count();
      await p.setInputFiles('#gelFile', {name: 'synth_8lane_2493.png', mimeType: 'image/png', buffer: Buffer.from(b64Eight, 'base64')});
      await p.waitForFunction(n => document.querySelectorAll('#figtabs [data-fig^="g"]').length > n, prevTabs, {timeout: 10000});
      const lastGelTab = p.locator('#figtabs [data-fig^="g"]').last();
      if ((await lastGelTab.getAttribute('aria-selected')) !== 'true') await lastGelTab.click();

      for (const [sel, val] of [['#g-cl', '0'], ['#g-cr', '0'], ['#g-ct', '0'], ['#g-cb', '0'], ['#g-n', '8']]) {
        await setVal(p, sel, val);
      }
      await setVal(p, '#o-preset', 'nature1');
      await setVal(p, '#o-purRow', true);
      await setVal(p, '#o-purBase', 'tagged');
      const lane0Long = 'Clarified_BL21_DE3_Rosetta_pET28a_SUMO_TGTA_Crude_Lysate_Supernatant_W1';
      const labels8 = [lane0Long, 'FT', 'W1', 'E1', 'E2', 'E3', 'E4', 'E5'];
      await setVal(p, '#g-labels', labels8.join(', '));
      const g2Chip = p.locator('#bandTable tbody tr').nth(3).locator('.bchip').first();
      if (await g2Chip.count()) {
        await ensureVisible(g2Chip);
        await g2Chip.click();
      }
      await h.wait(120);
      const svg8 = await h.exportSvg();
      const wMm8 = svgWidthMm(svg8);
      const boxes8 = await h.svgBoxes(svg8);
      const b0 = boxes8.texts.find(t => t.t.trim() === lane0Long);
      T.check('nature1-8lane-lane0-65char.secant-fits-89mm-unclipped',
        wMm8 <= 89.5 && boxes8.clipped.length === 0 && !!b0,
        `width=${wMm8.toFixed(2)} mm, b0=${JSON.stringify(b0)}, clipped=${JSON.stringify(boxes8.clipped)}`);

      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
