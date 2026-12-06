// 69 heading status caps: the side panel's section headings are set in small caps, but the plain-text status beside them
// ("0 of 7 steps done", a folded section's summary) is ordinary text and must not inherit the small caps.
// UI and DOM only: reads the computed style of what is on screen.
const {open, H, suite, src} = require('../lib/harness');

(async () => {
  const T = suite('69_heading_status_caps'), {p, errs, close} = await open(), h = H(p);
  const caps = sel => p.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length && e.textContent.trim())
    .map(e => ({t: e.textContent.trim(), caps: getComputedStyle(e).fontVariantCaps, head: getComputedStyle(e.closest('h2')).fontVariantCaps})), sel);

  await T.t('steps_progress', async () => {
    await h.newProject('Heading caps'); await h.addRun(src('his'));
    const prog = await caps('#panel > .grp > h2 .steps-prog');
    T.check('steps_progress/shown', prog.length > 0 && /steps done/.test(prog[0].t), JSON.stringify(prog));
    T.check('steps_progress/heading_in_small_caps', prog.length > 0 && prog[0].head !== 'normal', JSON.stringify(prog)); /* the heading style itself is kept */
    T.check('steps_progress/plain_text', prog.length > 0 && prog.every(x => x.caps === 'normal'), JSON.stringify(prog));
  });

  await T.t('folded_section_status', async () => {
    /* a fresh page: the quick figure shows the option sections (Window, Axes, Figure style...) whose folded heading carries a status */
    const q = await open(), qp = q.p;
    await qp.click('#homeQuick'); await qp.waitForTimeout(900);
    const n = await qp.evaluate(() => { let k = 0; document.querySelectorAll('#panel > .grp:not(.collapsed) > h2[role="button"]').forEach(e => { if (e.getClientRects().length && e.querySelector('.st')) { e.click(); k++; } }); return k; });
    await qp.waitForTimeout(300);
    const st = await qp.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length && e.textContent.trim())
      .map(e => ({t: e.textContent.trim(), caps: getComputedStyle(e).fontVariantCaps})), '#panel > .grp > h2 .st');
    T.check('folded_section_status/shown', n > 0 && st.length > 0, `folded ${n}: ${JSON.stringify(st)}`);
    T.check('folded_section_status/plain_text', st.length > 0 && st.every(x => x.caps === 'normal'), JSON.stringify(st));
    T.check('folded_section_status/no_page_errors', !q.errs.length, q.errs.join(' | '));
    await q.close();
  });

  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
