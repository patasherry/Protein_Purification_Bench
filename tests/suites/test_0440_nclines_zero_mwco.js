// quick: ^upstream steps: construct, expression and lysis, drawn before the first column$
// Fix "NaN mg/mL" on zero concentration, unpooled mg omission, and "kDa kDa" duplication in ncLines (#2431).
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('test_0440_nclines_zero_mwco');

  await T.t('nclines_zero_conc_unpooled_mg_and_mwco_dedup', async () => {
    const {p, errs, close} = await open(), h = H(p);
    try {
      p.setDefaultTimeout(15000);
      await h.newProject('Unpooled Concentrated Panel');
      await h.addRun(src('his'));

      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="conc"]');
      await h.wait(300);

      const btwKey = (await h.timeline()).find(x => x.k.startsWith('btw:')).k;

      await p.fill('#btw-conc', '0');
      await p.dispatchEvent('#btw-conc', 'change');
      await p.fill('#btw-vOut', '2.0');
      await p.dispatchEvent('#btw-vOut', 'change');
      await h.wait(300);

      await h.step('figure');
      await h.wait(400);
      const svg1 = await h.exportSvg();
      const boxes1 = await h.svgBoxes(svg1);
      const texts1 = boxes1.texts.map(x => x.t.trim());

      T.check(
        'zero_conc_renders_0_00_mgml_without_nan',
        texts1.includes('0.00 mg/mL') && !texts1.some(t => /NaN/i.test(t)),
        JSON.stringify(texts1)
      );
      T.check(
        'zero_conc_unpooled_renders_volume_and_0_00_mg',
        texts1.includes('2.0 mL, 0.00 mg') && boxes1.clipped.length === 0,
        JSON.stringify({texts1, clipped: boxes1.clipped})
      );

      await h.step(btwKey);
      await p.fill('#btw-conc', '1.5');
      await p.dispatchEvent('#btw-conc', 'change');
      if (!(await p.locator('#btw-mwco').isVisible())) {
        await p.click('#btwMore > summary');
        await h.wait(150);
      }
      await p.fill('#btw-mwco', '10 kDa');
      await p.dispatchEvent('#btw-mwco', 'change');
      await h.wait(300);

      await h.step('figure');
      await h.wait(400);
      const svg2 = await h.exportSvg();
      const boxes2 = await h.svgBoxes(svg2);
      const texts2 = boxes2.texts.map(x => x.t.trim());

      T.check(
        'unpooled_positive_conc_renders_mgml_and_total_mg',
        texts2.includes('1.50 mg/mL') && texts2.includes('2.0 mL, 3.00 mg'),
        JSON.stringify(texts2)
      );
      T.check(
        'mwco_strips_trailing_kda_without_duplication',
        texts2.includes('10 kDa') &&
          !texts2.some(t => /kDa\s+kDa/i.test(t)) &&
          boxes2.clipped.length === 0,
        JSON.stringify({texts2, clipped: boxes2.clipped})
      );
      T.check('nclines_no_page_errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
