// 2058 SEC text units: on a minutes-axis SEC run with the flow known, Results gives Ve in mL (not "Ve = 28.40 min"), Methods gives V0 and Vt
// in mL and the fraction size in mL (not "0.50 min fractions") (#2058). Stand-in src('s200'), flow 0.5, calibration in minutes.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2058_sec_units_text');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  const fold = loc => loc.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });
  const put = async (sel, v) => { const l = p.locator(sel).first(); await fold(l); if (await l.evaluate(e => e.tagName) === 'SELECT') await l.selectOption(String(v)); else await l.fill(String(v)); await l.dispatchEvent('change'); await h.wait(200); };
  try {
    await h.newProject('SEC units'); await h.addRun(src('s200'));
    const rs = (await h.timeline()).find(x => /^run:/.test(x.k)); await h.step(rs.k); await h.wait(300);
    await put('.trace.run.sel [data-k=mCol]', 'Superdex 200 Increase 10/300 GL'); await put('.trace.run.sel [data-k=mFlow]', '0.5');
    if (await p.isVisible('#moreBtn') && /More options/i.test(await p.locator('#moreBtn').textContent().catch(() => ''))) { await p.click('#moreBtn'); await h.wait(300); }
    const st = p.locator('#o-secStds'); await fold(st); if (!(await st.isChecked())) await st.check({force: true}); await h.wait(300);
    await put('#sec-unit', 'min'); await put('#sec-v0', 17.2); await put('#sec-vt', 48);
    const stds = [['Thyroglobulin', 669, 20.4], ['Ferritin', 440, 23.0], ['Aldolase', 158, 27.6], ['Ovalbumin', 44, 32.2]];
    while (await p.locator('#secStdList .krow').count() < stds.length) { await p.locator('#sec-addStd').click(); await h.wait(150); }
    for (let i = 0; i < stds.length; i++) { await put(`#ss-n${i}`, stds[i][0]); await put(`#ss-k${i}`, stds[i][1]); await put(`#ss-v${i}`, stds[i][2]); }
    await h.pool('C11-D4'); await h.step('figure'); await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(500);
    const m = await h.methods();
    T.check('sec-units.results-ve-in-ml', /eluted at Ve = [\d.]+ mL/.test(m) && !/Ve = [\d.]+ min/.test(m), (m.match(/[^.]*eluted at[^.]*\.[^.]*/) || [''])[0]);
    T.check('sec-units.methods-v0-vt-in-ml', /V₀ = [\d.]+ mL/.test(m) && /Vt = [\d.]+ mL/.test(m), (m.match(/V₀[^)]*/) || [''])[0]);
    T.check('sec-units.no-minute-fractions', !/[\d.]+ min fractions/.test(m) && !/fractions of [\d.]+ (to [\d.]+ )?min/.test(m), (m.match(/collecting[^.,]*/) || [''])[0]);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
