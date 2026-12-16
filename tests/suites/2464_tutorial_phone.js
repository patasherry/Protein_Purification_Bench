// quick: ^tutorial
// quick: ^markup and styles
// #2464: at phone width the tutorial's mini-lab figures keep a readable size and scroll sideways inside their
// wrapper (with a "scroll" hint), instead of shrinking to fit; at desktop width they still fit with no scroll.
// #2558: the mini-lab tables share that affordance, so the purification table's last two columns are not silently
// off-screen at desktop width, and a table that fits still shows no hint.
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

  /* #2558: the module 8 purification table is 1188 px wide in a wrapper that stops growing at 830 px, so Specific activity
     and Fold purification are off-screen at every desktop width. Measure the two tables of that module and their hints. */
  await T.t('desktop-1280-wide-table-shows-the-same-scroll-hint', async () => {
    const m = await open({width: 1280, height: 900});
    try {
      await m.p.locator('#homeTutorial').click({timeout: 5000});
      await m.p.locator('#tutorial').waitFor({state: 'visible', timeout: 5000});
      await m.p.locator('#tutList .tut-nav-btn[data-mod="7"]').click({timeout: 3000});
      await m.p.locator('#tut7Table').waitFor({state: 'visible', timeout: 5000});
      /* the hint follows the wrapper's scroll timeline, resolved a frame after layout */
      await m.p.waitForFunction(() => { const w = document.getElementById('tut7Table').closest('.tut-table-wrap');
        return parseFloat(getComputedStyle(w, '::before').height) > 0; }, null, {timeout: 2000, polling: 50}).catch(() => {});
      const r = await m.p.evaluate(() => {
        const read = id => { const t = document.getElementById(id), w = t.closest('.tut-table-wrap'), h = getComputedStyle(w, '::before');
          const last = [...t.querySelectorAll('thead th')].slice(-2).map(x => x.textContent.trim());
          const wb = w.getBoundingClientRect(), lastCell = t.querySelector('thead th:last-child').getBoundingClientRect();
          return {over: w.scrollWidth - w.clientWidth, hintH: parseFloat(h.height) || 0, hintOp: +h.opacity, txt: h.content,
            lastCols: last, pastEdge: Math.round(lastCell.right - wb.right)}; };
        return {wide: read('tut7Table'), fold: read('tutFoldTable')};
      });
      T.check('the purification table overflows its wrapper at 1280 px', r.wide.over > 100, JSON.stringify(r.wide));
      T.check('its last two columns are the ones off the visible edge', /Specific activity/.test(r.wide.lastCols.join('|')) && /Fold/.test(r.wide.lastCols.join('|')) && r.wide.pastEdge > 0, JSON.stringify(r.wide.lastCols) + ' pastEdge=' + r.wide.pastEdge);
      T.check('the table shows the same scroll hint the figures show', r.wide.hintH > 0 && r.wide.hintOp > 0 && /scroll/i.test(r.wide.txt), JSON.stringify(r.wide));
      T.check('the fold table in the same module fits at 1280 px', r.fold.over <= 2, JSON.stringify(r.fold));
      T.check('no hint on the table that fits', !(r.fold.hintH > 0 && r.fold.hintOp > 0), JSON.stringify(r.fold));
      if (m.errs.length) T.check('no page errors at 1280 px', false, m.errs.join(' | '));
    } finally { await m.close(); }
  });

  await T.t('desktop-1366-figure-fits', async () => {
    const r = await measure(T, 1366, 900, false);
    T.check('IMAC lab figure fits its wrapper at 1366 px (no horizontal scroll)', r.scrollW <= r.clientW && r.svgW <= r.clientW + 1, JSON.stringify(r));
    T.check('no scroll hint when nothing overflows', !(r.hintH > 0 && r.hintOp > 0), `h=${r.hintH} opacity=${r.hintOp}`);
  });

  T.done();
})();
