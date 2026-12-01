// On a phone the figure keeps its printed size and scrolls sideways (#1824): a hint says so, since touch screens show no scrollbar
// and a cut-off legend reads as a cropped figure. On a wide screen, where the figure fits, there is no hint.
const {open, suite} = require('../lib/harness');
(async () => { const T = suite('57_mobile_preview');
  const look = async opts => { const o = await open(opts), p = o.p;
    try { await p.goto(p.url().split('#')[0] + '#quick'); await p.reload(); await p.waitForTimeout(2000);
      return await p.evaluate(() => { const pp = document.querySelector('#paper'), h = document.querySelector('#paperScrollHint');
        return {over: pp.scrollWidth > pp.clientWidth + 2, hint: !!h && !h.hidden && !!(h.offsetWidth || h.offsetHeight), errs: 0}; });
    } finally { await o.close(); } };
  await T.t('phone', async () => { const r = await look({width: 390, height: 844, isMobile: true});
    T.check('mobile-preview/figure-scrolls-sideways', r.over, JSON.stringify(r));
    T.check('mobile-preview/hint-shown', r.over && r.hint, JSON.stringify(r)); });
  await T.t('desktop', async () => { const r = await look({width: 1500, height: 1000});
    T.check('mobile-preview/no-hint-when-it-fits', !r.over && !r.hint, JSON.stringify(r)); });
  T.done(); process.exit(0);
})();
