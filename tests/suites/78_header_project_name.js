// 78 header project name: inside a project the header says which project is open. Since Project settings became a
// menu (#2162) the name field sits inside the closed menu, so the header showed no project name at all. The menu's
// summary now carries the name, follows a rename, and a long name is cut short instead of wrapping the header.
// UI and DOM only: what is visible on screen.
const {open, H, suite} = require('../lib/harness');

(async () => {
  const T = suite('78_header_project_name');
  for (const w of [1440, 390]) {
    const {p, errs, close} = await open({width: w, height: 900}), h = H(p);
    await T.t(`${w}`, async () => {
      await h.newProject('Kinase prep 7');
      /* the header text a reader sees with every menu closed */
      const shown = () => p.evaluate(() => { const hd = document.querySelector('header.top'); return [...hd.querySelectorAll('*')].filter(e => e.children.length === 0 && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('details:not([open]) > :not(summary)')).map(e => e.textContent.trim()).join(' '); });
      T.check(`${w}:name_in_header`, (await shown()).includes('Kinase prep 7'), await shown());
      /* a rename in the menu shows in the header at once */
      await p.click('#projSettings > summary'); await h.wait(150);
      await p.fill('#projName', 'Kinase prep 8'); await h.wait(150);
      await p.keyboard.press('Escape'); await h.wait(150);
      T.check(`${w}:rename_follows`, (await shown()).includes('Kinase prep 8'), await shown());
      /* a very long name is cut short: one line, and the summary stays inside the window */
      await p.click('#projSettings > summary'); await h.wait(150);
      await p.fill('#projName', 'A very long project name for the kinase preparation that goes on and on past any header'); await h.wait(150);
      await p.keyboard.press('Escape'); await h.wait(150);
      const b = await p.evaluate(() => { const s = document.querySelector('#projSettings > summary'), r = s.getBoundingClientRect(); return {h: Math.round(r.height), r: Math.round(r.right), w: innerWidth}; });
      T.check(`${w}:long_name_one_line`, b.h <= 30 && b.r <= b.w, JSON.stringify(b));
    });
    T.check(`${w}:no_page_errors`, !errs.length, errs.join(' | '));
    await close();
  }
  T.done();
})();
