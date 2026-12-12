// 2227 assay unlabelled series: blank series cells form their own fitted series beside a named mutant, in the card and assay figure.
// Synthetic Michaelis-Menten kinetics pasted through the UI; exported SVG is acquired through the Save SVG UI.
// quick: ^(activity assays: calculation engine|figure: shared bits)$
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2227_assay_unlabelled_series');
  await T.t('named-and-unlabelled-series-have-separate-fits', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(1000);
      const rows = ['Series,[S] (mM),Rep1,Rep2,Rep3'];
      [0.05, 0.1, 0.25, 0.5, 1, 2.5].forEach(s => {
        const mut = 120*s/(0.3 + s), unl = 60*s/(0.8 + s);
        rows.push(`Mut,${s},${mut.toFixed(4)},${(mut*1.01).toFixed(4)},${(mut*0.99).toFixed(4)}`);
        rows.push(`,${s},${unl.toFixed(4)},${(unl*1.01).toFixed(4)},${(unl*0.99).toFixed(4)}`);
      });
      await p.click('#assayOpenBtn'); await h.wait(200);
      await p.click('#assayPasteToggle'); await p.fill('#assayPaste', rows.join('\n'));
      await p.click('#assayPasteGo'); await h.wait(500);
      const cardSeries = await p.locator('#assayPanel .assay-fit-wrap .af-series').evaluateAll(es => es.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
      T.check('card-shows-two-series-fits', cardSeries.length === 2 && cardSeries.some(t => /^Mut\b/.test(t)) && cardSeries.some(t => /^\(unlabelled\)/.test(t)), JSON.stringify(cardSeries));
      const vmax = label => { const text = cardSeries.find(t => new RegExp(`^${label}`).test(t)) || '', m = /Vmax ([\d.]+)/.exec(text); return m ? +m[1] : NaN; };
      T.check('card-series-vmax-values-are-separate', Math.abs(vmax('Mut') - 120) < 0.2 && Math.abs(vmax('\\(unlabelled\\)') - 60) < 0.2, JSON.stringify(cardSeries));
      const tab = p.locator('.figtab[data-fig^="assay:"]').first();
      if (await tab.isVisible()) { await tab.click(); await h.wait(300); }
      const svg = await h.exportSvg();
      const curveSeries = [...svg.matchAll(/class="assay-fit-curve" data-series="([^"]+)"/g)].map(m => m[1]);
      T.check('figure-shows-two-series-fits', curveSeries.length === 2 && curveSeries.includes('Mut') && curveSeries.includes('(unlabelled)'), JSON.stringify(curveSeries));
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });
  T.done();
})();
