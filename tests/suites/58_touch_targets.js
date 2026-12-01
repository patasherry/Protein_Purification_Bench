// On touch screens the peak-label remove buttons and the switches are big enough to hit (#1825, WCAG 2.5.8: at least 24x24 px).
const {open, H, suite} = require('../lib/harness');
(async () => { const T = suite('58_touch_targets'), {p, errs, close} = await open({width: 390, height: 844, isMobile: true, hasTouch: true}), h = H(p);
  await T.t('sizes', async () => {
    const coarse = await p.evaluate(() => matchMedia('(pointer:coarse)').matches);
    T.check('touch/pointer-is-coarse', coarse, 'the mobile test page should report a coarse pointer');
    await p.goto(p.url().split('#')[0] + '#quick'); await p.reload(); await p.waitForTimeout(2000); // Quick Figure: the example run with labelled peaks
    await p.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); await p.waitForTimeout(400);
    const m = await p.evaluate(() => { const box = e => { const r = e.getBoundingClientRect(); return {w: Math.round(r.width), h: Math.round(r.height)}; };
      const vis = e => !!(e.offsetWidth || e.offsetHeight);
      return {pdel: [...document.querySelectorAll('.chip [data-act="pdel"]')].filter(vis).map(box), tgl: [...document.querySelectorAll('.tgl, #panel input[type=checkbox]')].filter(vis).map(box)}; });
    const small = (l, k) => l.filter(b => b.w < 24 || b.h < 24);
    T.check('touch/label-remove-buttons-24px', m.pdel.length > 0 && !small(m.pdel).length, JSON.stringify(m.pdel.slice(0, 4)));
    T.check('touch/switches-24px-tall', m.tgl.length > 0 && !m.tgl.filter(b => b.h < 24).length, JSON.stringify(m.tgl.filter(b => b.h < 24).slice(0, 4)));
  });
  T.check('no-page-errors', !errs.length, errs.join(' | '));
  await close(); T.done(); process.exit(0);
})();
