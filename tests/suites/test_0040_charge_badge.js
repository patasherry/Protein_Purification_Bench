// quick: ^markup and styles$
// Charge-warning badge contrast under default auto UI theme on light/dark OS color schemes,
// and @media print token reset specificity under a dark OS color scheme (#2424).

const { open, H, suite, src } = require('../lib/harness');

(async () => {
  const T = suite('test_0040_charge_badge');

  await T.t('charge_badge_and_print_dark_os', async () => {
    const { p, errs, close } = await open({ width: 1400, height: 1000 });
    const h = H(p);
    try {
      await p.emulateMedia({ colorScheme: 'light', media: 'screen' });
      await h.newProject('Charge contrast');

      const protInput = p.locator('#protSeq');
      await protInput.fill('MHERA');
      await protInput.dispatchEvent('input');
      await protInput.dispatchEvent('change');
      await h.wait(200);

      await h.addRun(src('his'));
      const card = p.locator('.trace.run.sel').first();
      await card.locator('details.runcond').evaluate(d => { d.open = true; });

      const colInput = card.locator('[data-k="mCol"]');
      await colInput.fill('HiTrap Q HP');
      await colInput.dispatchEvent('change');

      const bufAInput = card.locator('[data-k="mBufA"]');
      await bufAInput.fill('50 mM Tris pH 6.4');
      await bufAInput.dispatchEvent('input');
      await bufAInput.dispatchEvent('change');
      await card.locator('[data-charge-badge="mBufA"]').waitFor({ state: 'visible', timeout: 5000 });

      const measureBadge = () => p.evaluate(() => {
        const lum = c => {
          const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
          return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
        };
        const rgba = s => {
          const m = (s || '').match(/[\d.]+/g);
          if (!m) return [0, 0, 0, 0];
          return [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1];
        };
        const over = (top, bot) => {
          const a = top[3];
          return [top[0] * a + bot[0] * (1 - a), top[1] * a + bot[1] * (1 - a), top[2] * a + bot[2] * (1 - a), 1];
        };
        const bgOf = e => {
          const st = [];
          for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
            const c = rgba(getComputedStyle(n).backgroundColor);
            if (c[3] > 0) { st.push(c); if (c[3] >= 1) break; }
          }
          let c = [255, 255, 255, 1];
          if (!st.length || st[st.length - 1][3] < 1) {
            const rc = rgba(getComputedStyle(document.documentElement).backgroundColor);
            if (rc[3] > 0) c = rc;
          }
          for (let i = st.length - 1; i >= 0; i--) c = over(st[i], c);
          return c;
        };
        const b = document.querySelector('.trace.run.sel [data-charge-badge="mBufA"]');
        if (!b) return null;
        const cs = getComputedStyle(b);
        const bg = bgOf(b);
        const fg = over(rgba(cs.color), bg);
        const L1 = lum(fg), L2 = lum(bg);
        const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
        return {
          noDataTheme: !document.documentElement.hasAttribute('data-theme'),
          color: cs.color,
          bg: bg.slice(0, 3).map(v => Math.round(v)),
          ratio: Math.round(ratio * 100) / 100
        };
      });

      const lightBadge = await measureBadge();
      T.check(
        'charge_badge_auto_light_contrast',
        !!lightBadge && lightBadge.noDataTheme && lightBadge.ratio >= 4.5,
        JSON.stringify(lightBadge)
      );

      await p.emulateMedia({ colorScheme: 'dark', media: 'screen' });
      await h.wait(100);
      const darkBadge = await measureBadge();
      T.check(
        'charge_badge_auto_dark_contrast',
        !!darkBadge && darkBadge.noDataTheme && darkBadge.ratio >= 4.5,
        JSON.stringify(darkBadge)
      );

      await p.emulateMedia({ colorScheme: 'dark', media: 'print' });
      await h.wait(100);
      const printStyles = await p.evaluate(() => {
        const bodyCs = getComputedStyle(document.body);
        const rootCs = getComputedStyle(document.documentElement);
        const spec = document.getElementById('spec');
        return {
          bodyColor: bodyCs.color,
          bodyBg: bodyCs.backgroundColor,
          specColor: spec ? getComputedStyle(spec).color : null,
          colorScheme: rootCs.colorScheme
        };
      });
      T.check(
        'print_dark_os_black_on_white',
        printStyles.bodyColor === 'rgb(0, 0, 0)' &&
          printStyles.bodyBg === 'rgb(255, 255, 255)' &&
          printStyles.specColor === 'rgb(0, 0, 0)' &&
          printStyles.colorScheme === 'light',
        JSON.stringify(printStyles)
      );

      T.check('no_page_errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
