// quick: ^export
// 2494: Control characters in names (e.g. U+000B) must not make saved SVG invalid XML or break PNG export.
// UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('2494_svg_control_chars');
  const {p, errs, close} = await open(), h = H(p);

  try {
    await T.t('svg_and_png_with_control_char_in_run_name', async () => {
      await h.newProject('Control char test');
      await h.addRun(src('his'));

      const nameInput = p.locator('.trace.run.sel [data-k="name"]');
      await nameInput.fill('His\u000BTrap');
      await h.wait(400);

      const svg = await h.exportSvg();
      T.check('export.svg.non_empty', typeof svg === 'string' && svg.includes('<svg'), `len=${svg ? svg.length : 0}`);

      const parseErr = await p.evaluate(s => {
        const doc = new DOMParser().parseFromString(s, 'image/svg+xml');
        const err = doc.querySelector('parsererror');
        return err ? err.textContent.trim().slice(0, 200) : null;
      }, svg);
      T.check('export.svg.valid_xml', parseErr === null, parseErr || 'valid XML');

      await p.locator('#savePng').scrollIntoViewIfNeeded();
      const [pngDl] = await Promise.all([
        p.waitForEvent('download', {timeout: 10000}).catch(() => null),
        p.click('#savePng')
      ]);
      T.check('export.png.download', !!(pngDl && /\.png$/i.test(pngDl.suggestedFilename())),
        pngDl ? pngDl.suggestedFilename() : 'no PNG download');
    });

    T.check('no_page_errors', errs.length === 0, errs.join('; '));
  } finally {
    await close();
    T.done();
  }
})();
