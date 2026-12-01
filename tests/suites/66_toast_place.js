// #1929: messages show at the bottom of the window, never over the hint bar (#nextBar) or the top of the figure (#paper).
const {open, H, suite, src} = require('../lib/harness');
(async () => { const T = suite('66_toast_place'), {p, errs, close} = await open({width: 1366, height: 768}), h = H(p);
  await T.t('toast-place', async () => {
    await h.newProject('Toast place'); await h.addRun(src('his')); await h.addRun(src('s200'));
    const r = await p.evaluate(() => {
      const bx = e => { const b = e.getBoundingClientRect(); return {l: b.left, t: b.top, r: b.right, b: b.bottom}; };
      const hit = (a, b) => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;
      const pills = [...document.querySelectorAll('#toast .pill')].map(bx), nb = document.querySelector('#nextBar'), pp = document.querySelector('#paper').getBoundingClientRect();
      const nbb = nb && !nb.hidden ? bx(nb) : null, top = {l: pp.left, t: pp.top, r: pp.right, b: pp.top + 100};
      return {n: pills.length, nb: !!nbb, onHint: pills.some(b => nbb && hit(b, nbb)), onTop: pills.some(b => hit(b, top)),
        outside: pills.some(b => b.l < 0 || b.t < 0 || b.r > innerWidth || b.b > innerHeight)};
    });
    T.check('toast-place/two-shown', r.n >= 2, 'toasts shown: ' + r.n);
    T.check('toast-place/not-on-hint-bar', !r.onHint, 'a message covers #nextBar');
    T.check('toast-place/not-on-figure-top', !r.onTop, 'a message covers the top of the figure');
    T.check('toast-place/inside-window', !r.outside, 'a message is outside the window');
  });
  T.check('no-page-errors', !errs.length, errs.join(' | '));
  await close(); T.done(); process.exit(0);
})();
