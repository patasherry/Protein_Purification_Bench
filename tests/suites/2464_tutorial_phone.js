// quick: ^tutorial
// quick: ^markup and styles
// #2464: at phone width the tutorial's mini-lab figures keep a readable size and scroll sideways inside their
// wrapper (with a "scroll" hint), instead of shrinking to fit; at desktop width they still fit with no scroll.
const {open, suite} = require('../lib/harness');

/* open the tutorial from Home, go to module 3 (IMAC) and measure its lab figure, its wrapper and the hint */
async function measure(T, width, height, isMobile){
  const m = await open({width, height, isMobile});
  try {
    await m.p.locator('#homeTutorial').click({timeout: 3000});
    await m.p.locator('#tutorial').waitFor({state: 'visible', timeout: 3000});
    await m.p.locator('#tutList .tut-nav-btn[data-mod="3"]').click({timeout: 3000});
    await m.p.locator('#tut3Svg svg').waitFor({state: 'visible', timeout: 3000});
    /* the hint follows the wrapper's scroll timeline, which is resolved a frame after layout: give it that frame on both widths */
    await m.p.waitForFunction(() => parseFloat(getComputedStyle(document.getElementById('tut3Svg'), '::before').height) > 0, null, {timeout: 1000, polling: 50}).catch(() => {});
    await m.p.waitForTimeout(isMobile ? 0 : 200);
    const r = await m.p.evaluate(() => { const w = document.getElementById('tut3Svg'), s = w.querySelector('svg'), b = s.getBoundingClientRect(),
      t = [...s.querySelectorAll('text')].map(x => x.getBoundingClientRect().height).filter(h => h > 0), h = getComputedStyle(w, '::before');
      return {svgW: b.width, scrollW: w.scrollWidth, clientW: w.clientWidth, minText: t.length ? Math.min(...t) : 0,
        hintH: parseFloat(h.height) || 0, hintTxt: h.content, hintOp: +h.opacity, pageOver: document.documentElement.scrollWidth - window.innerWidth}; });
    if (m.errs.length) T.check(`no page errors at ${width} px`, false, m.errs.join(' | '));
    return r;
  } finally { await m.close(); }
}

(async () => {
  const T = suite('2464_tutorial_phone');

  await T.t('phone-390-figure-scrolls-not-shrinks', async () => {
    const r = await measure(T, 390, 844, true);
    T.check('IMAC lab figure at least 520 px wide at 390 px', r.svgW >= 520, JSON.stringify(r));
    T.check('IMAC lab figure wrapper scrolls sideways', r.scrollW > r.clientW, `scrollWidth=${r.scrollW} clientWidth=${r.clientW}`);
    T.check('figure text stays readable (rendered text box at least 8 px tall)', r.minText >= 8, `minText=${r.minText}`);
    T.check('scroll hint shown where the figure overflows', r.hintH > 0 && /scroll/i.test(r.hintTxt) && r.hintOp > 0, `h=${r.hintH} content=${r.hintTxt} opacity=${r.hintOp}`);
    T.check('page itself does not scroll sideways', r.pageOver <= 2, `overflow=${r.pageOver}`);
  });

  await T.t('desktop-1366-figure-fits', async () => {
    const r = await measure(T, 1366, 900, false);
    T.check('IMAC lab figure fits its wrapper at 1366 px (no horizontal scroll)', r.scrollW <= r.clientW && r.svgW <= r.clientW + 1, JSON.stringify(r));
    T.check('no scroll hint when nothing overflows', !(r.hintH > 0 && r.hintOp > 0), `h=${r.hintH} opacity=${r.hintOp}`);
  });

  T.done();
})();
