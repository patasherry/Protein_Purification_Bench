// 89 lane profiles (#2187): the bands panel plots a lane's stain with its background and bands, overlays lanes, and changes no number.
// Synthetic data. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('89_lane_profiles'), {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(8000);
  const plot = () => p.evaluate(() => { const pts = e => e.getAttribute('d').slice(1).split('L').map(q => q.split(' ').map(Number)), q = s => [...document.querySelectorAll('#lpPlot ' + s)];
    return {curves: q('.lp-curve').map(e => ({lane: +e.dataset.lane, col: getComputedStyle(e).stroke, pts: pts(e)})), bg: q('.lp-bg').map(pts), bands: q('.lp-band').map(e => { const r = e.getBBox(); return {x: r.x + r.width/2}; })}; });
  const lane = async (i, on) => { await p.locator(`#lpLanes [data-lp="${i}"]`).setChecked(on); await h.wait(150); };
  await T.t('plot', async () => {
    await h.newProject('Profiles'); await h.step('construct'); await p.setInputFiles('#gelFile', src('gel')); await h.wait(2000);
    const table = await p.textContent('#bandTable');
    T.check('offered_under_the_table', await p.isVisible('#laneProf > summary'));
    await p.click('#laneProf > summary', {timeout: 3000}); await h.wait(300);
    const chosen = await p.$$eval('#lpLanes input:checked', e => e.map(x => +x.dataset.lp)); T.check('starts_with_one_lane', chosen.length === 1, chosen.join());
    const a = await plot(), n = await p.$$eval(`#bandTable .bchip[data-bl="${chosen[0]}"]`, e => e.length);
    T.check('a_marker_for_every_band', n > 0 && a.bands.length === n, `${a.bands.length} of ${n}`);
    const c = a.curves[0].pts, top = x => { let k = 0; c.forEach((q, j) => { if (Math.abs(q[0] - x) < Math.abs(c[k][0] - x)) k = j; }); const w = c.slice(Math.max(0, k - 4), k + 5); return c[k][1] <= Math.min(...w.map(q => q[1])) + 3; };
    T.check('bands_sit_on_the_peaks', a.bands.every(b => top(b.x)), JSON.stringify(a.bands));
    T.check('background_never_above_the_stain', a.bg.length === 1 && a.bg[0].every((q, j) => q[1] >= c[j][1] - 0.02));
    const other = await p.$$eval('#bandTable .bchip', (e, f) => e.map(x => +x.dataset.bl).find(x => x !== f), chosen[0]);
    await lane(other, true); const b = await plot();
    T.check('two_lanes_two_curves', b.curves.length === 2 && b.curves[0].col !== b.curves[1].col && JSON.stringify(b.curves[0].pts) !== JSON.stringify(b.curves[1].pts));
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#lpSave')]); const svg = require('fs').readFileSync(await dl.path(), 'utf8'), box = await h.svgBoxes(svg);
    T.check('saved_plot_has_both_and_nothing_cut', /\.svg$/.test(dl.suggestedFilename()) && (svg.match(/lp-curve/g) || []).length === 2 && !box.clipped.length, JSON.stringify(box.clipped));
    T.check('saved_overlay_names_its_lanes', (svg.match(/lp-leg/g) || []).length === 2);
    await lane(other, false); await lane(chosen[0], false); T.check('no_lane_says_so', /Select a lane/.test(await p.textContent('#lpNote')) && (await plot()).curves.length === 0);
    T.check('band_table_is_unchanged', await p.textContent('#bandTable') === table);
    await lane(chosen[0], true);
  });
  await T.t('remove_band', async () => { const i = +(await p.$eval('#lpLanes input:checked', e => e.dataset.lp)), n = (await plot()).bands.length;
    await p.locator(`#bandTable .bchip[data-bl="${i}"] [data-bdel]`).first().click(); await h.wait(400); T.check('plot_follows_the_table', (await plot()).bands.length === n - 1); });
  await T.t('phone', async () => { await p.setViewportSize({width: 390, height: 800}); await h.wait(500);
    const f = await p.$eval('#lpPlot svg text', e => e.getBoundingClientRect().height); T.check('phone_text_is_readable', f >= 9 && !(await h.hScroll()), 'text height ' + f); });
  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
