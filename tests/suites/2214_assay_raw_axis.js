// 2214 assay figure raw-unit axis: when rates were never converted to U/mL (e.g. ΔA/min with no ε/volumes, or µM/min),
// the exported SVG y-axis labels the raw unit rather than 'Activity (U/mL)', and selecting nkat/mL or U/mg skips the
// unit conversion instead of multiplying ΔA/min by 16.67 or dividing by mg/mL (#2214). Synthetic data, UI and DOM only.
// quick: ^figure: shared bits$
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2214_assay_raw_axis');
  const openAssay = async (csv) => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(10000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle'); await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(400);
      const tab = p.locator('.figtab[data-fig^="assay:"]').first();
      if (await tab.isVisible()) { await tab.click(); await h.wait(300); }
      return {p, h, errs, close};
    } catch (e) { await close(); throw e; }
  };
  const svgInfo = async (h) => {
    const b = await h.svgBoxes(await h.exportSvg());
    const texts = b.texts.map(t => t.t.replace(/\s+/g, ' ').trim());
    const numBoxes = b.texts.filter(t => /^-?\d+(?:\.\d+)?$/.test(t.t.trim()));
    const xRowY = numBoxes.length ? Math.max(...numBoxes.map(t => t.y)) : 0;
    const yTickVals = numBoxes.filter(t => t.y < xRowY - 5).map(t => Number(t.t.trim()));
    const yMax = yTickVals.length ? Math.max(...yTickVals) : 0;
    return {texts, yMax, clipped: b.clipped};
  };

  const DA_CSV = [
    '[S] (mM),Rep1,Rep2',
    '0.05,0.012,0.013',
    '0.2,0.028,0.030',
    '1.0,0.044,0.046',
    '4.0,0.050,0.052'
  ].join('\n');

  await T.t('unconverted-dA-min', async () => {
    const {p, h, errs, close} = await openAssay(DA_CSV);
    try {
      const card = p.locator('#assayPanel .assay-card').first();
      const unitSel = card.locator('select[data-ad="yUnit"]');
      /* set [E] = 5 µM (0.25 mg/mL at 50 kDa) so U/mg would divide by 0.25 (4×) if conversion were not skipped */
      const enz = card.locator('[data-af="enzConc_uM"]');
      await enz.fill('5'); await enz.dispatchEvent('input'); await h.wait(250);

      const def = await svgInfo(h);
      T.check('da.default-axis-not-upml', !def.texts.some(t => /U\/mL/.test(t)) && def.texts.some(t => /ΔA\/min/.test(t)), JSON.stringify(def.texts));
      T.check('da.default-no-clipped', def.clipped.length === 0, JSON.stringify(def.clipped));

      await unitSel.selectOption('nkat/mL'); await h.wait(300);
      const nkat = await svgInfo(h);
      T.check('da.nkat-skipped-when-unconverted', !nkat.texts.some(t => /nkat\/mL|U\/mL/.test(t)) && nkat.texts.some(t => /ΔA\/min/.test(t)) && Math.abs(nkat.yMax - def.yMax) < 1e-6, JSON.stringify({baseYMax: def.yMax, nkatYMax: nkat.yMax, texts: nkat.texts}));

      await unitSel.selectOption('U/mg'); await h.wait(300);
      const umg = await svgInfo(h);
      T.check('da.umg-skipped-when-unconverted', !umg.texts.some(t => /U\/mg|Specific activity/.test(t)) && umg.texts.some(t => /ΔA\/min/.test(t)) && Math.abs(umg.yMax - def.yMax) < 1e-6, JSON.stringify({baseYMax: def.yMax, umgYMax: umg.yMax, texts: umg.texts}));

      await unitSel.selectOption('rel%'); await h.wait(300);
      const rel = await svgInfo(h);
      T.check('da.relpct-still-works', rel.texts.includes('Relative activity (%)') && rel.texts.includes('100'), JSON.stringify(rel.texts));

      /* once Beer-Lambert parameters are provided, rates convert to U/mL and nkat/mL scales as expected */
      const fillAp = async (k, v) => {
        const l = card.locator(`[data-ap="${k}"]`);
        await l.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });
        await l.fill(String(v)); await l.dispatchEvent('input'); await h.wait(120);
      };
      await fillAp('eps_mM', 6.22);
      await fillAp('rxnVolMl', 1.0);
      await fillAp('enzVolMl', 0.05);
      await unitSel.selectOption('U/mL'); await h.wait(300);
      const convU = await svgInfo(h);
      T.check('da.converted-axis-is-upml', convU.texts.includes('Activity (U/mL)'), JSON.stringify(convU.texts));

      await unitSel.selectOption('nkat/mL'); await h.wait(300);
      const convNkat = await svgInfo(h);
      T.check('da.converted-nkat-scales', convNkat.texts.includes('Activity (nkat/mL)') && convNkat.yMax > convU.yMax * 10, JSON.stringify({uYMax: convU.yMax, nkatYMax: convNkat.yMax, texts: convNkat.texts}));

      T.check('da.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  const UM_CSV = [
    'Substrate (uM),Rate,Unit',
    '5,0.42,uM/min',
    '15,0.95,uM/min',
    '50,1.62,uM/min',
    '200,2.05,uM/min'
  ].join('\n');

  await T.t('unconverted-uM-min', async () => {
    const {p, h, errs, close} = await openAssay(UM_CSV);
    try {
      const card = p.locator('#assayPanel .assay-card').first();
      const unitSel = card.locator('select[data-ad="yUnit"]');

      const def = await svgInfo(h);
      T.check('um.default-axis-uses-raw-unit', !def.texts.some(t => /U\/mL/.test(t)) && def.texts.some(t => /µM\/min/.test(t)), JSON.stringify(def.texts));

      await unitSel.selectOption('nkat/mL'); await h.wait(300);
      const nkat = await svgInfo(h);
      T.check('um.nkat-skipped-for-uM-min', !nkat.texts.some(t => /nkat\/mL|U\/mL/.test(t)) && nkat.texts.some(t => /µM\/min/.test(t)) && Math.abs(nkat.yMax - def.yMax) < 1e-6, JSON.stringify({baseYMax: def.yMax, nkatYMax: nkat.yMax, texts: nkat.texts}));
      T.check('um.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
