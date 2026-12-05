// 2018 summary pool volume on a minutes axis: with the flow entered, the summary table's Volume cell shows the pool volume (minutes × flow),
// not a blank (#2018). Minutes-axis SEC stand-in src('s200'), Flow 0.75 mL/min, pool by fractions. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
const num = s => { const m = String(s == null ? '' : s).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/); return m ? +m[0] : null; };
(async () => {
  const T = suite('2018_summary_minutes_volume');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await h.newProject('Minutes volume'); await h.addRun(src('s200'));
    const rs = (await h.timeline()).find(x => /^run:/.test(x.k)); await h.step(rs.k); await h.wait(300);
    const flow = p.locator('.trace.run.sel [data-k=mFlow]').first();
    await flow.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });
    await flow.fill('0.75'); await flow.dispatchEvent('change'); await h.wait(300);
    await h.pool('C11-D4'); await h.wait(400);
    /* C11-D4 spans 30.0 to 33.0 min on the stand-in: 3.0 min × 0.75 mL/min = 2.25 mL */
    const exp = 2.25;
    await h.step('figure'); await h.wait(400);
    const st = await h.sumTable(), hd = st[0] || [], iv = hd.findIndex(c => /^Volume/.test(c)), row = st.slice(1).find(r => r.length > 2 && /Size|SEC|s200|exclusion/i.test(r.join(' '))) || st[1] || [];
    T.check('minutes-volume.summary-cell', iv >= 0 && num(row[iv]) != null && Math.abs(num(row[iv]) - exp) <= 0.06, `expected ${exp} mL; table: ${st.map(r => r.join(' | ')).join(' / ').slice(0, 400)}`);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
