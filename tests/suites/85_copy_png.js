// 85 copy png (#2176): Copy PNG puts the picture on the clipboard at the chosen resolution, and says so plainly when the browser cannot.
// Synthetic data. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('85_copy_png'), {p, errs, close, ctx} = await open(), h = H(p); p.setDefaultTimeout(8000);
  const blur = () => p.evaluate(() => document.activeElement && document.activeElement.blur());
  const rows = async () => (await h.peakTable()).filter(r => /^P\d/.test(r[0])).length;
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const size = () => p.evaluate(async () => { const it = (await navigator.clipboard.read())[0]; if (!it.types.includes('image/png')) return null; const b = await createImageBitmap(await it.getType('image/png')); return [b.width, b.height]; });
  await T.t('copy', async () => {
    await h.newProject('Copy PNG'); await h.addRun(src('his')); await p.click('#intAuto'); await h.wait(500);
    T.check('button_is_on_screen', await p.isVisible('#copyPng'));
    const spec = /([\d.]+) × ([\d.]+) in/.exec(await p.textContent('#spec'));
    for (const dpi of ['300', '600']) { await p.selectOption('#o-dpi', dpi); await p.click('#copyPng', {timeout: 3000}); await h.wait(2000); const s = await size();
      T.check('picture_' + dpi, !!s && Math.abs(s[0] - spec[1]*dpi) <= 0.006*dpi && Math.abs(s[1] - spec[2]*dpi) <= 0.006*dpi, JSON.stringify({s, spec: spec.slice(1)})); }
    T.check('says_copied', /PNG copied \(600 dpi\)/.test((await h.toasts()).join(' ')), (await h.toasts()).join(' '));
    await p.evaluate(() => { navigator.clipboard.write = () => Promise.reject(new Error('no')); }); await p.click('#copyPng'); await h.wait(1500);
    T.check('says_when_it_cannot', /Use Save PNG/.test((await h.toasts()).join(' ')), (await h.toasts()).join(' '));
  });
  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
