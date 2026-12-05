// 2065 SEC near-void peak: a peak at Kav about 0.015 (just past 1.02 x V0, below 0.02) is labelled "≈V₀ (excluded)" with no kDa, not "~1365 kDa"
// beyond the column's exclusion limit (#2065). Stand-in src('s200') in minutes, calibration in minutes, region typed at the near-void apex.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2065_sec_near_void');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  const fold = loc => loc.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });
  const put = async (sel, v) => { const l = p.locator(sel).first(); await fold(l); if (await l.evaluate(e => e.tagName) === 'SELECT') await l.selectOption(String(v)); else await l.fill(String(v)); await l.dispatchEvent('change'); await h.wait(200); };
  try {
    await h.newProject('SEC near void'); await h.addRun(src('s200'));
    const rs = (await h.timeline()).find(x => /^run:/.test(x.k)); await h.step(rs.k); await h.wait(300);
    await put('.trace.run.sel [data-k=mFlow]', '0.5');
    if (await p.isVisible('#moreBtn') && /More options/i.test(await p.locator('#moreBtn').textContent().catch(() => ''))) { await p.click('#moreBtn'); await h.wait(300); }
    const st = p.locator('#o-secStds'); await fold(st); if (!(await st.isChecked())) await st.check({force: true}); await h.wait(300);
    await put('#sec-unit', 'min'); await put('#sec-v0', 17.2); await put('#sec-vt', 48);
    const stds = [['Thyroglobulin', 669, 20.4], ['Ferritin', 440, 23.0], ['Aldolase', 158, 27.6], ['Ovalbumin', 44, 32.2]];
    while (await p.locator('#secStdList .krow').count() < stds.length) { await p.locator('#sec-addStd').click(); await h.wait(150); }
    for (let i = 0; i < stds.length; i++) { await put(`#ss-n${i}`, stds[i][0]); await put(`#ss-k${i}`, stds[i][1]); await put(`#ss-v${i}`, stds[i][2]); }
    /* one region whose apex lands at Kav ≈ 0.013: 17.2 + 0.013 × (48 − 17.2) ≈ 17.6 min; the region is drawn then typed exactly */
    const svg = await p.locator('#paper svg').boundingBox();
    await p.mouse.move(svg.x + svg.width*0.3, svg.y + svg.height*0.5); await p.mouse.down(); await p.mouse.move(svg.x + svg.width*0.35, svg.y + svg.height*0.5, {steps: 6}); await p.mouse.up(); await h.wait(300);
    for (const [id, v] of [['#ia0', 17.45], ['#ib0', 17.75]]) await p.evaluate(([id, v]) => { const f = document.querySelector(id); if (f) { f.value = v; f.dispatchEvent(new Event('change', {bubbles: true})); } }, [id, v]);
    await h.wait(500);
    const pt = await h.peakTable(), hd = pt[0] || [], mwC = hd.findIndex(c => /^Apparent mass|Apparent MW/i.test(c)), kavC = hd.findIndex(c => /^Kav/i.test(c));
    const row = pt.slice(1).find(r => r.length > 2) || [];
    const lab = mwC >= 0 ? row[mwC] : '', kav = kavC >= 0 ? parseFloat(row[kavC]) : NaN;
    T.check('near-void.label', kav > 0 && kav < 0.02 && /V₀/.test(lab) && !/kDa/.test(lab), JSON.stringify({hd, row}));
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
