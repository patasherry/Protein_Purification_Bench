// 2052 summary notes for a Concentrated row: when the Concentrated step reads more than the pool it came from (an assumed 2 mm UV path on the
// SEC run), the notes list is shown and explains it, and the Yield cell is flagged (#2052). Stand-ins: GenBank, SEC s200 with flow 0.5, Concentrate.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2052_summary_conc_notes');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await h.newProject('Concentrated above 100'); await h.gb(src('gb')); await h.addRun(src('s200'));
    const rs = (await h.timeline()).find(x => /^run:/.test(x.k)); await h.step(rs.k); await h.wait(300);
    const flow = p.locator('.trace.run.sel [data-k=mFlow]').first(); await flow.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } });
    await flow.fill('0.5'); await flow.dispatchEvent('change'); await h.wait(300); await h.pool('C11-D4'); await h.addConc(src('nd'), 0.5);
    await h.step('figure'); await h.wait(500);
    const st = await h.sumTable(), conc = st.find(r => r[0] === 'Concentrated') || [], yld = conc[st[0].findIndex(c => /^Yield/.test(c))];
    const notes = await p.$eval('#sumNotes', e => ({hidden: e.hidden, t: e.textContent}));
    T.check('conc-notes.visible-and-explained', !notes.hidden && /Concentrated/.test(notes.t) && notes.t.includes(`${yld}%`) && /UV path/.test(notes.t), JSON.stringify({yld, notes}));
    const flagged = await p.$$eval('#sumTable tr', rs => { const r = rs.find(x => x.cells[0] && x.cells[0].textContent.trim() === 'Concentrated'); const hd = [...rs[0].cells].map(c => c.textContent.trim()), i = hd.findIndex(c => /^Yield/.test(c)); return r && i >= 0 ? r.cells[i].classList.contains('warnc') : null; });
    T.check('conc-notes.yield-cell-flagged', flagged === true, String(flagged));
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
