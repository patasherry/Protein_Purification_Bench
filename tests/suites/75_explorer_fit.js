// 75 explorer fit: the Project Explorer shows every row action and date inside its window, on a desktop and on a phone.
// On a phone the folder tree sits above the list rather than beside it, so the list keeps the width it needs.
// UI and DOM only: boxes of what is on screen.
const {open, suite} = require('../lib/harness');

(async () => {
  const T = suite('75_explorer_fit');
  for (const w of [1440, 390]) {
    const {p, errs, close} = await open({width: w, height: 900});
    await T.t(`${w}`, async () => {
      await p.click('#homeExample'); await p.waitForSelector('#tl .tl-i'); await p.waitForTimeout(400);
      await p.click('#openDirBtn'); await p.waitForTimeout(500);
      const R = await p.evaluate(() => { const c = document.querySelector('#dirContent'); if (!c) return null; const cb = c.getBoundingClientRect();
        const btns = [...c.querySelectorAll('.dir-row button')].filter(b => b.getClientRects().length).map(b => { const r = b.getBoundingClientRect(); return {t: b.textContent.trim(), l: Math.round(r.left), r: Math.round(r.right)}; });
        const dates = [...c.querySelectorAll('.dir-row td:nth-child(4)')].filter(d => d.getClientRects().length).map(d => { const rg = document.createRange(); rg.selectNodeContents(d); const ys = new Set([...rg.getClientRects()].filter(q => q.width > 0).map(q => Math.round(q.top))); return ys.size === 1; });
        return {box: {l: Math.round(cb.left), r: Math.round(cb.right), w: Math.round(cb.width)}, btns, dates, scroll: c.scrollWidth > c.clientWidth + 1}; });
      T.check(`${w}:explorer_open`, !!R && R.btns.length >= 3, JSON.stringify(R));
      T.check(`${w}:row_actions_inside`, !!R && R.btns.every(b => b.l >= R.box.l - 1 && b.r <= R.box.r + 1) && !R.scroll, JSON.stringify(R));
      if (w > 600) T.check(`${w}:dates_on_one_line`, !!R && R.dates.length > 0 && R.dates.every(Boolean), JSON.stringify(R && R.dates));
      else T.check(`${w}:list_gets_the_width`, !!R && R.box.w >= 300, JSON.stringify(R && R.box));
    });
    T.check(`${w}:no_page_errors`, !errs.length, errs.join(' | '));
    await close();
  }
  T.done();
})();
