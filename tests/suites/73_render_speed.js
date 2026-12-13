// 73 render speed: the example project (8 steps, 4 gels) opens and redraws its workflow figure quickly.
// A layout change redraws the whole figure, which tries several arrangements and reads every gel's bands for each.
// Before the gel auto key was kept for the length of one render, that took 1.4 to 1.9 s on a desktop; now about 0.4 s.
// Budgets are wide (more than twice the new time) so a slow CI runner passes, and a return of the old cost fails.
// UI and DOM only: times clicks to two animation frames after they settle.
// baseline: fresh
const {open, suite} = require('../lib/harness');

(async () => {
  const T = suite('73_render_speed'), {p, errs, close} = await open({width: 1440, height: 900, freshBrowser: true});
  const settle = () => p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(performance.now())))));
  const time = async fn => { const t0 = await p.evaluate(() => performance.now()); await fn(); return (await settle()) - t0; };
  const med = a => a.slice().sort((x, y) => x - y)[a.length >> 1];

  await T.t('example_project', async () => {
    const tOpen = await time(async () => { await p.click('#homeExample'); await p.waitForSelector('#tl .tl-i'); });
    T.check('open_example_under_1500ms', tOpen < 1500, `${tOpen.toFixed(0)} ms`);
    await p.click('#tl [data-step="figure"]'); await settle();
    const lay = [];
    for (const k of ['grid', 'row', 'grid', 'row', 'grid']) lay.push(await time(() => p.click(`label[for="wf-${k}"]`)));
    T.check('layout_change_under_900ms', med(lay) < 900, `median ${med(lay).toFixed(0)} ms of ${lay.map(x => x.toFixed(0)).join(', ')}`);
    const st = [];
    for (const k of ['final', 'figure', 'final', 'figure', 'final']) st.push(await time(() => p.click(`#tl [data-step="${k}"]`)));
    T.check('step_switch_under_700ms', med(st) < 700, `median ${med(st).toFixed(0)} ms of ${st.map(x => x.toFixed(0)).join(', ')}`);
  });

  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
