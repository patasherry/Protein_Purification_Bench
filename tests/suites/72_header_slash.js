// 72 header slash: inside a project the header reads "App name / Explorer ... / Project settings". When the header wraps
// (a phone, a narrow window), no "/" separator may start a line on its own. Checked at desktop, tablet and phone width.
// UI and DOM only: compares the boxes of what the header shows.
const {open, H, suite} = require('../lib/harness');

/* every visible separator in the header, and whether something visible sits before it on the same line */
const seps = p => p.evaluate(() => { const hd = document.querySelector('header.top'), vis = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
  const items = [...hd.querySelectorAll('h1, .pb-sep, .crumb-sep, button, summary, a, .savestate, .proj-dir-crumbs > *')].filter(e => vis(e) && e.getBoundingClientRect().width > 0);
  return [...hd.querySelectorAll('.pb-sep, .crumb-sep')].filter(vis).map(s => { const r = s.getBoundingClientRect();
    const before = items.some(o => o !== s && !o.contains(s) && !s.contains(o) && (b => b.right <= r.left + 1 && b.top < r.bottom - 2 && b.bottom > r.top + 2)(o.getBoundingClientRect()));
    return {t: s.textContent.trim(), x: Math.round(r.left), y: Math.round(r.top), before}; }); });

(async () => {
  const T = suite('72_header_slash');
  for (const w of [1440, 760, 390]) {
    const {p, errs, close} = await open({width: w, height: 900}), h = H(p);
    await T.t(`${w}`, async () => {
      await h.newProject('Header slash check');
      const s = await seps(p);
      T.check(`${w}:separators_shown`, s.length > 0, JSON.stringify(s));
      T.check(`${w}:no_separator_starts_a_line`, s.every(x => x.before), JSON.stringify(s));
    });
    T.check(`${w}:no_page_errors`, !errs.length, errs.join(' | '));
    await close();
  }
  T.done();
})();
