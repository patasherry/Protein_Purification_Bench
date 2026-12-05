// 2063 journal presets: choosing "Cell, single column" sets the figure to 85 mm (3.35 in) wide, as the exported SVG shows; the generic presets
// keep their sizes (#2063). Quick mode with the example traces. UI, DOM and the saved SVG only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2063_journal_presets');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000);
  const pick = v => p.evaluate(v => { const el = document.getElementById('o-preset'); let d = el.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); return el.value; }, v);
  const width = async () => parseFloat(((await h.exportSvg()).match(/<svg[^>]*\swidth="([\d.]+)in"/) || [])[1]);
  try {
    await p.click('#homeQuick'); await h.wait(600);
    const got = await pick('cell1'); await h.wait(400); const w1 = await width();
    T.check('preset.cell-single-85mm', got === 'cell1' && Math.abs(w1 - 85/25.4) < 0.02, `preset ${got}, width ${w1} in, expected ${(85/25.4).toFixed(2)}`);
    await pick('single'); await h.wait(400); const w2 = await width();
    T.check('preset.generic-single-unchanged', Math.abs(w2 - 3.5) < 0.02, `width ${w2} in`);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
