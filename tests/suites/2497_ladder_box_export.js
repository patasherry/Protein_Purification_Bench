// quick: ^gels
// 2497 ladder box export: the dashed box drawn while marking ladder bands must appear in the preview only, never in exported SVGs.
// Synthetic data. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2497_ladder_box_export'), {p, errs, close, ctx} = await open(), h = H(p);
  p.setDefaultTimeout(10000);
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);

  await T.t('ladder_box_not_in_export', async () => {
    await p.click('#homeQuick');
    await h.dropFiles(src('gel'));
    await p.waitForSelector('#g-mark', {state: 'attached', timeout: 5000});
    if (!(await p.isVisible('#g-mark'))) {
      await p.click('details[data-sub="gladder"] > summary');
    }
    await p.click('#g-mark');
    await h.wait(200);

    // Preview must still show the dashed marking box over the gel
    const previewHasDashed = await p.evaluate(() => {
      const svg = document.querySelector('#paper svg');
      if (!svg) return false;
      const gelImg = svg.querySelector('svg');
      if (!gelImg) return false;
      const ib = gelImg.getBoundingClientRect();
      return [...svg.querySelectorAll('rect[stroke-dasharray]')].some(r => {
        const rb = r.getBoundingClientRect();
        return rb.height >= ib.height * 0.8 && rb.left >= ib.left - 2 && rb.right <= ib.right + 2;
      });
    });
    T.check('preview_shows_dashed_box', previewHasDashed);

    // Exported SVG via Save SVG must not contain the marking box class or a dashed rect over the gel
    const svg = await h.exportSvg();
    T.check('saved_svg_no_mark_box_class', !svg.includes('gel-mark-box'));

    const pg = await ctx.newPage();
    let renderedHasDashed = false;
    try {
      await pg.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0;padding:0">' + svg + '</body>');
      await pg.waitForSelector('svg', {timeout: 5000});
      renderedHasDashed = await pg.evaluate(() => {
        const s = document.querySelector('svg');
        const gelImg = s && s.querySelector('svg');
        if (!s || !gelImg) return false;
        const ib = gelImg.getBoundingClientRect();
        return [...s.querySelectorAll('rect[stroke-dasharray]')].some(r => {
          const rb = r.getBoundingClientRect();
          return rb.height >= ib.height * 0.8 && rb.left >= ib.left - 2 && rb.right <= ib.right + 2;
        });
      });
    } finally {
      await pg.close();
    }
    T.check('saved_svg_no_dashed_rect_over_gel', !renderedHasDashed);

    // Copy SVG must also omit the dashed marking box
    await p.click('#copySvg');
    await h.wait(300);
    const copiedSvg = await p.evaluate(() => navigator.clipboard.readText());
    T.check('copied_svg_no_mark_box', !copiedSvg.includes('gel-mark-box') && !/stroke-dasharray="3 2"/.test(copiedSvg));
  });

  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
