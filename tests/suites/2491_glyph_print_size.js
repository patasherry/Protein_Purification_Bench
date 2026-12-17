// quick: ^upstream steps: figure text
// quick: ^composite
// #2491 (F03.2): Every non-empty <text> in the exported workflow figure (including scaled step schematics for
// transformation, expression, lysis, cleavage, and storage) must print at >= 5 pt after viewBox and CTM scaling.
const {open, H, suite} = require('../lib/harness');

async function measurePrintedFonts(p, svg) {
  const pg = await p.context().newPage();
  try {
    await pg.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0;padding:0">' + svg + '</body>');
    await pg.waitForSelector('svg', {timeout: 5000});
    return await pg.evaluate(() => {
      const root = document.querySelector('svg');
      const wAttr = (root.getAttribute('width') || '').trim();
      const wNum = parseFloat(wAttr) || 0;
      const physicalWidthPt = wAttr.endsWith('in') ? wNum * 72
        : wAttr.endsWith('mm') ? wNum * 72 / 25.4
        : wAttr.endsWith('cm') ? wNum * 72 / 2.54
        : wAttr.endsWith('pt') ? wNum
        : wNum * 0.75;
      const renderedRootWidthPx = root.getBoundingClientRect().width || 1;
      const ptPerPx = physicalWidthPt / renderedRootWidthPx;
      const glyphs = [...root.querySelectorAll('[data-glyph]')].map(g => g.getAttribute('data-glyph'));
      const texts = [...root.querySelectorAll('text')]
        .filter(t => (t.textContent || '').trim().length > 0)
        .map(t => {
          const computedFontSizePx = parseFloat(getComputedStyle(t).fontSize) || 0;
          const ctm = t.getScreenCTM();
          const ctmScale = ctm ? Math.min(Math.hypot(ctm.a, ctm.b), Math.hypot(ctm.c, ctm.d)) : 0;
          const pt = computedFontSizePx * ctmScale * ptPerPx;
          const boxH = t.getBoundingClientRect().height * ptPerPx;
          const glyph = (t.closest('[data-glyph]') || {}).getAttribute ? t.closest('[data-glyph]').getAttribute('data-glyph') : '';
          return {t: t.textContent.trim(), pt: +pt.toFixed(3), boxH: +boxH.toFixed(3), glyph};
        });
      const allBoxes = [...root.querySelectorAll('text')]
        .filter(t => (t.textContent || '').trim().length > 0)
        .map(t => ({el: t, t: t.textContent.trim(), r: t.getBoundingClientRect(), inGlyph: !!t.closest('[data-glyph]')}))
        .filter(x => x.r.width > 0 && x.r.height > 0);
      const glyphOverlaps = [];
      for (let i = 0; i < allBoxes.length; i++) {
        for (let j = i + 1; j < allBoxes.length; j++) {
          if (!allBoxes[i].inGlyph && !allBoxes[j].inGlyph) continue;
          const a = allBoxes[i].r, b = allBoxes[j].r;
          const ow = Math.min(a.right, b.right) - Math.max(a.left, b.left);
          const oh = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
          if (ow > 0 && oh > 0 && ow * oh > 0.2 * Math.min(a.width * a.height, b.width * b.height)) {
            glyphOverlaps.push(`${allBoxes[i].t} × ${allBoxes[j].t}`);
          }
        }
      }
      texts.sort((a, b) => a.pt - b.pt);
      return {
        physicalWidthPt: +physicalWidthPt.toFixed(2),
        glyphs,
        count: texts.length,
        minPt: texts.length ? texts[0].pt : 0,
        smallest: texts.slice(0, 6),
        glyphOverlaps
      };
    });
  } finally {
    await pg.close();
  }
}

(async () => {
  const T = suite('2491_glyph_print_size');
  const {p, errs, close} = await open({width: 1440, height: 1000}), h = H(p);

  await T.t('workflow_glyph_printed_font_floor', async () => {
    await p.click('#homeExample');
    await p.waitForFunction(() => document.querySelectorAll('#tl [data-step^="run:"]').length >= 3, null, {timeout: 20000});
    await h.wait(1500);

    /* 1. Default example workflow figure (Construct, Expression, Lysis, IMAC, Cleavage, Reverse IMAC, SEC) */
    await h.step('figure');
    await h.wait(600);
    const svgDef = await h.exportSvg();
    const boxesDef = await h.svgBoxes(svgDef);
    const mDef = await measurePrintedFonts(p, svgDef);
    T.check('default_wf/min_printed_font_5pt', mDef.count > 10 && mDef.minPt >= 5.0,
      `minPt=${mDef.minPt} smallest=${JSON.stringify(mDef.smallest)}`);
    T.check('default_wf/no_clipped_text', boxesDef.clipped.length === 0, boxesDef.clipped.join(' | '));
    T.check('default_wf/no_glyph_overlap', mDef.glyphOverlaps.length === 0, mDef.glyphOverlaps.join(' | '));

    /* 2. Show Transformation and Final sample upstream/downstream step schematics in the workflow figure */
    await h.step('transform');
    await h.wait(250);
    const trChk = p.locator('#pr-transform');
    if (await trChk.count()) {
      if (!(await trChk.isVisible())) {
        const det = trChk.locator('xpath=ancestor::details[not(@open)]');
        for (let i = 0; i < await det.count(); i++) await det.nth(i).locator('summary').first().click();
      }
      await trChk.check();
      await h.wait(250);
    }

    await h.step('final');
    await h.wait(250);
    const finMore = p.locator('#finQcMore');
    if (await finMore.count() && !(await finMore.evaluate(e => e.open))) {
      await finMore.locator('summary').click();
      await h.wait(100);
    }
    if (await p.locator('#pr-finPanel').count()) {
      await p.locator('#pr-finPanel').check();
      await h.wait(250);
    }

    await h.step('figure');
    await h.wait(500);

    for (const lay of ['row', 'grid', 'stack']) {
      await p.locator(`label[for="wf-${lay}"]`).click();
      await h.wait(450);
      const svg = await h.exportSvg();
      const boxes = await h.svgBoxes(svg);
      const m = await measurePrintedFonts(p, svg);
      const hasAllGlyphs = ['transform', 'expr', 'lysis', 'cleave', 'final_storage'].every(k => m.glyphs.includes(k));
      T.check(`upstream_${lay}/has_step_schematics`, hasAllGlyphs, `glyphs=${m.glyphs.join(',')}`);
      T.check(`upstream_${lay}/min_printed_font_5pt`, m.count > 10 && m.minPt >= 5.0,
        `minPt=${m.minPt} smallest=${JSON.stringify(m.smallest)}`);
      T.check(`upstream_${lay}/no_clipped_text`, boxes.clipped.length === 0, boxes.clipped.join(' | '));
      T.check(`upstream_${lay}/no_glyph_overlap`, m.glyphOverlaps.length === 0, m.glyphOverlaps.slice(0, 6).join(' | '));
    }

    T.check('no_page_errors', errs.length === 0, errs.join(' | '));
  });

  await close();
  T.done();
})();
