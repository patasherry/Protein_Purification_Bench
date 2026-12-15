// quick: ^UI$
const {open, H, src, suite} = require('../lib/harness');

(async () => {
  const T = suite('test_0500_gel_meta_manual');
  const {p, errs, close} = await open(), h = H(p);
  p.setDefaultTimeout(15000);
  try {
    await T.t('manual_step_in_gel_meta', async () => {
      await h.newProject('Manual gel meta');

      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="man:column"]');
      await p.waitForSelector('#ssGels [data-gelfor]', {state: 'visible', timeout: 10000});

      const tl = await h.timeline();
      const manStep = tl.find(x => /^man:/.test(x.k));
      T.check('manual_column_added', !!manStep && manStep.t === 'Gravity column', JSON.stringify(tl));

      await p.click('#ssGels [data-gelfor]');
      await p.setInputFiles('#gelFile', src('gel'));
      await p.waitForSelector('#list .gelc.sel .meta', {timeout: 15000});

      const metaText = await p.$eval('#list .gelc.sel .meta', e => e.textContent.trim());
      T.check('gel_meta_shows_gravity_column', metaText.includes('Gravity column ×') && !metaText.includes('No lanes assigned'), metaText);

      /* Verify long custom manual step name with HTML special chars is escaped, shortened (>18 -> 17 + '…'), and titled */
      const customName = 'Ni-NTA <"A" & B> gravity column';
      await h.step(manStep.k);
      await p.fill('#man-name', customName);
      await p.dispatchEvent('#man-name', 'change');
      await h.wait(250);

      const spanInfo = await p.$eval('#list .gelc .meta', e => {
        const sp = e.querySelector('span');
        return {
          metaText: e.textContent.trim(),
          hasSpan: !!sp,
          title: sp ? sp.getAttribute('title') : null,
          spanText: sp ? sp.textContent : null,
          childTags: sp ? sp.children.length : -1
        };
      });
      const expectedShort = customName.slice(0, 17) + '…';
      T.check('gel_meta_shortens_titles_and_escapes_custom_name',
        spanInfo.hasSpan &&
        spanInfo.title === customName &&
        spanInfo.spanText === expectedShort &&
        spanInfo.childTags === 0 &&
        spanInfo.metaText.includes(expectedShort + ' ×') &&
        !spanInfo.metaText.includes('No lanes assigned'),
        JSON.stringify(spanInfo));
    });
    T.check('no_page_errors', !errs.length, errs.join(' | '));
  } finally {
    await close();
  }
  T.done();
})();
