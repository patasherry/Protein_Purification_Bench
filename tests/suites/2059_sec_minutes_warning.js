// 2059 SEC calibration in minutes: with V0, Vt and the standards all in minutes (as the Units setting says) and the flow known, the
// "outside the void-to-total range" warning stays hidden; a standard really outside V0..Vt still warns (#2059). Synthetic minutes-axis run.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2059_sec_minutes_warning');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  const fold = loc => loc.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });
  const put = async (sel, v) => { const l = p.locator(sel).first(); await fold(l); if (await l.evaluate(e => e.tagName) === 'SELECT') await l.selectOption(String(v)); else await l.fill(String(v)); await l.dispatchEvent('change'); await h.wait(200); };
  try {
    await h.newProject('SEC minutes warning'); await h.addRun(src('s200'));
    const rs = (await h.timeline()).find(x => /^run:/.test(x.k)); await h.step(rs.k); await h.wait(300);
    await put('.trace.run.sel [data-k=mCol]', 'Superdex 200 Increase 10/300 GL'); await put('.trace.run.sel [data-k=mFlow]', '0.5');
    if (await p.isVisible('#moreBtn') && /More options/i.test(await p.locator('#moreBtn').textContent().catch(() => ''))) { await p.click('#moreBtn'); await h.wait(300); }
    const st = p.locator('#o-secStds'); await fold(st); if (!(await st.isChecked())) await st.check({force: true}); await h.wait(300);
    await put('#sec-unit', 'min'); await put('#sec-v0', 17.2); await put('#sec-vt', 48);
    const stds = [['Thyroglobulin', 669, 20.4], ['Ferritin', 440, 23.0], ['Aldolase', 158, 27.6], ['Ovalbumin', 44, 32.2]];
    while (await p.locator('#secStdList .krow').count() < stds.length) { await p.locator('#sec-addStd').click(); await h.wait(150); }
    for (let i = 0; i < stds.length; i++) { await put(`#ss-n${i}`, stds[i][0]); await put(`#ss-k${i}`, stds[i][1]); await put(`#ss-v${i}`, stds[i][2]); }
    const w1 = await p.$eval('#sec-warn', e => e.hidden || !e.textContent.trim() ? '' : e.textContent.trim());
    T.check('minutes-cal.no-false-warning', !/outside/.test(w1), w1);
    await put('#ss-v3', 55); const w2 = await p.$eval('#sec-warn', e => e.hidden ? '' : e.textContent.trim());
    T.check('minutes-cal.real-outlier-warns', /outside/.test(w2) && /same unit/.test(w2), w2);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
