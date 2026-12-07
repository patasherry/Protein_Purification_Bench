// 76 home wording: the home screen says what it needs to in few words. Buttons sit on one line on a phone, and the tagline, the where-saved note and the empty-list message are each one short sentence or two.
// UI and DOM only: reads the text and boxes on screen.
const {open, suite} = require('../lib/harness');

(async () => {
  const T = suite('76_home_wording');
  for (const w of [1440, 390]) {
    const {p, errs, close} = await open({width: w, height: 900});
    await T.t(`${w}`, async () => {
      const R = await p.evaluate(() => { const t = s => ((document.querySelector(s) || {}).textContent || '').trim();
        const lines = e => { const rg = document.createRange(); rg.selectNodeContents(e); return new Set([...rg.getClientRects()].filter(q => q.width > 0).map(q => Math.round(q.top))).size; };
        const btns = ['#homeQuick', '#homeExample', '#projOpen'].map(s => document.querySelector(s)).filter(b => b && b.getClientRects().length).map(b => ({t: b.textContent.trim(), lines: lines(b)}));
        return {tag: t('#homeTitle + p'), where: t('#homeWhere'), empty: t('#projList .empty-p'), btns}; });
      T.check(`${w}:buttons_one_line`, R.btns.length >= 2 && R.btns.every(b => b.lines === 1), JSON.stringify(R.btns)); /* labels are named in README and keyed by 51_readme_labels, so they keep their wording */
      T.check(`${w}:tagline_short`, R.tag.length > 0 && R.tag.length <= 80, `${R.tag.length}: ${R.tag}`);
      T.check(`${w}:where_note_short`, R.where.length > 0 && R.where.length <= 110, `${R.where.length}: ${R.where}`);
      T.check(`${w}:empty_list_short`, R.empty.length > 0 && R.empty.length <= 70, `${R.empty.length}: ${R.empty}`);
    });
    T.check(`${w}:no_page_errors`, !errs.length, errs.join(' | '));
    await close();
  }
  T.done();
})();
