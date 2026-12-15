// quick: ^helpers$
// Guards ticks(), fmt(), and fmtAuto() against toFixed() RangeError and sub-ULP infinite loops (#2425).

const { open, H, suite } = require('../lib/harness');

async function reveal(p, sel) {
  await p.evaluate(s => {
    const el = document.querySelector(s);
    if (!el) return;
    for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
      if (n.tagName === 'DETAILS') n.open = true;
      if (n.classList && n.classList.contains('collapsed')) {
        n.classList.remove('collapsed');
        const h2 = n.querySelector(':scope > h2');
        if (h2) h2.setAttribute('aria-expanded', 'true');
      }
    }
  }, sel);
}

(async () => {
  const T = suite('test_0100_ticks_fmt_bounds');

  await T.t('tiny_yspan_and_extreme_dec_no_rangeerror', async () => {
    const { p, errs, close } = await open({ width: 1400, height: 1000 });
    const h = H(p);
    try {
      await p.click('#homeQuick');
      await h.wait(400);

      for (const s of ['#o-ymin', '#o-ymax', '#o-xmin', '#o-scalebar', '#o-showPeaks', '#o-peakDec']) {
        await reveal(p, s);
      }

      await p.fill('#o-ymin', '0');
      await p.dispatchEvent('#o-ymin', 'change');
      await p.fill('#o-ymax', '1e-105');
      await p.dispatchEvent('#o-ymax', 'change');
      await h.wait(150);

      const svgAfterTinyY = await p.evaluate(() => {
        const svg = document.querySelector('#paper svg');
        return !!(svg && svg.querySelectorAll('path').length > 0 && svg.querySelectorAll('text').length > 0);
      });
      T.check(
        'tiny_yspan_renders_without_tofixed_error',
        errs.length === 0 && svgAfterTinyY,
        `errs=${JSON.stringify(errs)}, svg=${svgAfterTinyY}`
      );

      // Exercise fmtAuto() via scalebar on 1e-105 span and fmt() via extreme #o-peakDec values
      const sb = p.locator('#o-scalebar');
      if (!(await sb.isChecked())) {
        await sb.check();
        await sb.dispatchEvent('change');
      }
      const sp = p.locator('#o-showPeaks');
      if (!(await sp.isChecked())) {
        await sp.check();
        await sp.dispatchEvent('change');
      }
      await p.click('#detectAll').catch(() => {});
      await p.fill('#o-peakDec', '150');
      await p.dispatchEvent('#o-peakDec', 'change');
      await p.fill('#o-peakDec', '-5');
      await p.dispatchEvent('#o-peakDec', 'change');
      await h.wait(150);

      const svgAfterFmt = await p.evaluate(() => !!document.querySelector('#paper svg'));
      T.check(
        'fmt_and_fmtauto_clamp_extreme_decimals',
        errs.length === 0 && svgAfterFmt,
        `errs=${JSON.stringify(errs)}, svg=${svgAfterFmt}`
      );
    } finally {
      await close();
    }
  });

  await T.t('sub_ulp_xmin_no_infinite_loop', async () => {
    const { p, errs, close } = await open({ width: 1400, height: 1000, freshBrowser: true });
    const h = H(p);
    p.setDefaultTimeout(3500);
    let hung = false;
    try {
      await p.click('#homeQuick');
      await h.wait(300);

      const csv = 'Time (min),UV 280 (mAU)\n0,10\n6,80\n5000000000000000,15\n5000000000000001,60\n';
      await p.setInputFiles('#file', {
        name: 'sub_ulp_trace.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(csv)
      });
      await h.wait(300);

      for (const s of ['#o-ymin', '#o-ymax', '#o-xmin']) {
        await reveal(p, s);
      }

      await p.fill('#o-ymin', '0');
      await p.dispatchEvent('#o-ymin', 'change');
      await p.fill('#o-ymax', '1e-105');
      await p.dispatchEvent('#o-ymax', 'change');
      await p.fill('#o-xmin', '5e15');
      await p.dispatchEvent('#o-xmin', 'change');
      await h.wait(150);

      const svgRendered = await p.evaluate(() => {
        const svg = document.querySelector('#paper svg');
        return !!(svg && svg.querySelectorAll('path').length > 0);
      });
      T.check(
        'ymin_tiny_and_xmin_5e15_renders_without_error_or_hang',
        !hung && errs.length === 0 && svgRendered,
        `hung=${hung}, errs=${JSON.stringify(errs)}, svg=${svgRendered}`
      );
    } catch (e) {
      hung = true;
      T.check(
        'ymin_tiny_and_xmin_5e15_renders_without_error_or_hang',
        false,
        `hung or threw: ${e.message.split('\n')[0]} | errs=${JSON.stringify(errs)}`
      );
    } finally {
      await Promise.race([close(), new Promise(r => setTimeout(r, 800))]);
    }
  });

  T.done();
  process.exit(0);
})();
