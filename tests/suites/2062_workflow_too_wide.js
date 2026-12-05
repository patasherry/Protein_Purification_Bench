// 2062 workflow figure wider than a journal page: when the side-by-side workflow figure is widened past 7.2 in (here 12 pt text, five runs),
// a visible warning names the journal page width and the text size at 183 mm; the saved SVG is that wide (#2062). Harness stand-ins.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2062_workflow_too_wide');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await h.newProject('Wide workflow'); await h.gb(src('gb'));
    for (const s of ['his', 'ortho', 's200', 'his', 'ortho']) { await h.addRun(src(s)); await h.suggest().catch(() => {}); }
    await h.step('figure'); await h.wait(500);
    await p.evaluate(() => { const el = document.getElementById('wf-row'); let d = el.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } el.checked = true; el.dispatchEvent(new Event('change', {bubbles: true}));
      const fs = document.querySelector('[data-opt="fs"]'); fs.value = '12'; fs.dispatchEvent(new Event('input', {bubbles: true})); fs.dispatchEvent(new Event('change', {bubbles: true})); }); await h.wait(800);
    const svg = await h.exportSvg(), wIn = parseFloat((svg.match(/<svg[^>]*\swidth="([\d.]+)in"/) || [])[1]);
    const s2 = await p.$eval('#spec2', e => ({t: e.textContent, warn: e.classList.contains('warn'), vis: e.getClientRects().length > 0}));
    T.check('too-wide.warning', wIn > 7.25 && s2.vis && s2.warn && /Wider than a journal page \(7\.2 in\)/.test(s2.t) && /prints at [\d.]+ pt/.test(s2.t), JSON.stringify({wIn, s2}));
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
