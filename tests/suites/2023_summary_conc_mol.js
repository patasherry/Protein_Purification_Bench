// 2023 summary table, Concentrated row: with the molar basis (tagged IMAC pool, then cleaved), the Concentrated row shows its Form and nmol,
// as the CSV already does, and its yield is that nmol over step 1's (#2023). Harness stand-ins: GenBank, IMAC, cleavage, reverse IMAC, Concentrate.
const {open, H, suite, src} = require('../lib/harness');
const num = s => { const m = String(s == null ? '' : s).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/); return m ? +m[0] : null; };
(async () => {
  const T = suite('2023_summary_conc_mol');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await h.newProject('Concentrated mol'); await h.gb(src('gb')); await h.addRun(src('his')); await h.suggest(); await h.addRun(src('ortho')); await h.suggest(); await h.wait(400);
    const runs = (await h.timeline()).filter(x => /^run:/.test(x.k));
    await h.step(runs[0].k); await h.wait(300); await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=cleave]'); await h.wait(450);
    await p.locator('#pr-cleaveAfter').selectOption(runs[0].k.replace(/^run:/, '')); await p.locator('#pr-cleaveAfter').dispatchEvent('change'); await h.wait(300);
    await h.step(runs[1].k); await h.wait(300); await h.addConc(src('nd'), 0.5);
    await h.step('figure'); await h.wait(500);
    const st = await h.sumTable(), hd = st[0] || [], iF = hd.indexOf('Form'), iN = hd.findIndex(c => /nmol/.test(c)), iY = hd.findIndex(c => /^Yield/.test(c));
    const first = st[1] || [], conc = st.find(r => r[0] === 'Concentrated') || [];
    const nm = num(conc[iN]), y = num(conc[iY]), n0 = num(first[iN]);
    T.check('conc-row.form', iF >= 0 && conc[iF] === 'cleaved', JSON.stringify({hd, conc}));
    T.check('conc-row.nmol', nm > 0 && n0 > 0 && Math.abs(100*nm/n0 - y) <= 1.5, JSON.stringify({nm, n0, y, conc}));
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
