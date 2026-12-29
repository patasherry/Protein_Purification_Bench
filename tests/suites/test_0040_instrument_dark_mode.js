// quick: ^markup and styles$
// quick: ^instrument: (state|shell|admin)$
const {open, suite} = require('../lib/harness');

(async () => {
  const T = suite('test_0040_instrument_dark_mode');

  async function verifyDarkModeScenario(label, enableDarkMode) {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(5000);
    try {
      await enableDarkMode(p);

      const readHomeBody = () => p.evaluate(() => {
        const lum = c => {
          const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
          return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
        };
        const rgba = s => {
          const m = (s || '').match(/[\d.]+/g);
          return m ? [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1] : [0, 0, 0, 0];
        };
        const bg = getComputedStyle(document.body).backgroundColor;
        const c = rgba(bg);
        return {bg, lum: Math.round(lum(c) * 10000) / 10000};
      });

      const homeBefore = await readHomeBody();
      T.check(`${label}: Home starts in dark mode`,
        homeBefore.lum < 0.05,
        JSON.stringify(homeBefore));

      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      const measureContrast = selectorOrKind => p.evaluate(kind => {
        const lum = c => {
          const f = v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
          return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
        };
        const rgba = s => {
          const m = (s || '').match(/[\d.]+/g);
          if (!m) return [0, 0, 0, 0];
          return [+m[0], +m[1], +m[2], m.length > 3 ? +m[3] : 1];
        };
        const over = (top, bot) => {
          const a = top[3];
          return [
            top[0] * a + bot[0] * (1 - a),
            top[1] * a + bot[1] * (1 - a),
            top[2] * a + bot[2] * (1 - a),
            1,
          ];
        };
        const effectiveBg = el => {
          const layers = [];
          for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
            const c = rgba(getComputedStyle(n).backgroundColor);
            if (c[3] > 0) {
              layers.push(c);
              if (c[3] >= 1) break;
            }
          }
          let base = [255, 255, 255, 1];
          if (!layers.length || layers[layers.length - 1][3] < 1) {
            const rootBg = rgba(getComputedStyle(document.documentElement).backgroundColor);
            if (rootBg[3] > 0) base = over(rootBg, base);
          }
          for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base);
          return base;
        };
        const el = kind === 'seqOut'
          ? [...document.querySelectorAll('#instrument dialog[open] div.muted')].find(d => d.textContent.includes('residues'))
          : document.querySelector(kind);
        if (!el) return null;
        const cs = getComputedStyle(el);
        const bg = effectiveBg(el);
        const fg = over(rgba(cs.color), bg);
        const L1 = lum(fg), L2 = lum(bg);
        const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
        return {
          color: cs.color,
          rawBg: cs.backgroundColor,
          effectiveBg: bg.slice(0, 3).map(v => Math.round(v)),
          bgLum: Math.round(L2 * 1000) / 1000,
          ratio: Math.round(ratio * 100) / 100,
          text: (el.textContent || '').trim().slice(0, 80),
        };
      }, selectorOrKind);

      const instColorScheme = await p.$eval('#instrument', el => getComputedStyle(el).colorScheme);
      T.check(`${label}: #instrument computed colorScheme is light`,
        instColorScheme === 'light',
        `colorScheme=${instColorScheme}`);

      const homeBtn = await measureContrast('#instrumentHome');
      T.check(`${label}: #instrumentHome WCAG contrast >= 4.5`,
        !!homeBtn && homeBtn.ratio >= 4.5,
        JSON.stringify(homeBtn));

      await p.click('#btnSwitchUser');
      await p.waitForSelector('#instrument dialog[open] #suU');
      await p.selectOption('#suU', 'admin');
      await p.selectOption('#suModule', 'admin');
      await p.click('#instrument dialog[open] .i-primary');
      await p.waitForSelector('#m-admin.i-on #admTabs');

      await p.click('#admTabs [data-tab="smp"]');
      await p.waitForSelector('#ap-smp.i-on .muted');
      const smpMuted = await measureContrast('#ap-smp.i-on .muted');
      T.check(`${label}: Administration .muted text WCAG contrast >= 4.5`,
        !!smpMuted && smpMuted.ratio >= 4.5,
        JSON.stringify(smpMuted));

      await p.click('#admTabs [data-tab="prot"]');
      await p.waitForSelector('#ap-prot.i-on');
      await p.locator('#ap-prot button').filter({hasText: 'New protein, properties typed'}).click();
      await p.waitForSelector('#instrument dialog[open] #instProtSeq');
      await p.fill('#instProtSeq', 'MHERAKQ');
      await p.locator('#instrument dialog[open] button').filter({hasText: 'Read the sequence'}).click();
      await p.waitForFunction(() =>
        [...document.querySelectorAll('#instrument dialog[open] div.muted')].some(d => d.textContent.includes('residues')));

      const seqInput = await measureContrast('#instProtSeq');
      T.check(`${label}: #instProtSeq input WCAG contrast >= 4.5`,
        !!seqInput && seqInput.ratio >= 4.5,
        JSON.stringify(seqInput));

      const seqOut = await measureContrast('seqOut');
      T.check(`${label}: sequence readout div.muted WCAG contrast >= 4.5 on light surface`,
        !!seqOut && seqOut.bgLum > 0.5 && seqOut.ratio >= 4.5,
        JSON.stringify(seqOut));

      await p.locator('#instrument dialog[open] .dfoot button').filter({hasText: 'Cancel'}).click();
      await p.waitForSelector('#instrument dialog[open]', {state: 'detached'});

      await p.click('#instrumentHome');
      await p.waitForSelector('#home:not([hidden])');

      const homeAfter = await readHomeBody();
      T.check(`${label}: leaving #instrument preserves Bench Dark Mode on Home`,
        homeAfter.bg === homeBefore.bg && homeAfter.lum < 0.05,
        JSON.stringify({homeBefore, homeAfter}));

      T.check(`${label}: no page errors`, errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  }

  await T.t('prefers-color-scheme dark', async () => {
    await verifyDarkModeScenario('prefers-color-scheme:dark', async p => {
      await p.emulateMedia({colorScheme: 'dark', media: 'screen'});
    });
  });

  await T.t('data-theme dark', async () => {
    await verifyDarkModeScenario('data-theme=dark', async p => {
      await p.emulateMedia({colorScheme: 'light', media: 'screen'});
      await p.click('#homeSettings');
      await p.waitForSelector('#homeSettingsModal[open]');
      await p.click('label[for="ht-dark"]');
      await p.click('#homeSettingsClose');
      await p.waitForSelector('#homeSettingsModal:not([open])', {state: 'attached'});
    });
  });

  T.done();
})();
