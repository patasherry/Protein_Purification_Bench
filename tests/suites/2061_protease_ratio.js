// 2061 protease ratio: a ratio with its own unit ("1 U per mg", "10 U/mg") is written as typed, not "1:1 U per mg (w/w)"; a bare number N stays
// "1:N (w/w)" (#2061). Two IMAC runs from the harness stand-in, a cleavage step between them; read Methods. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2061_protease_ratio');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  const put = async (sel, v) => { const l = p.locator(sel); await l.fill(String(v)); await l.dispatchEvent('input'); await l.dispatchEvent('change'); await h.wait(250); };
  const methods = async () => { await h.step('figure'); await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(400); return h.methods(); };
  try {
    await h.newProject('Protease ratio'); await h.addRun(src('his')); await h.suggest(); await h.addRun(src('ortho')); await h.wait(500);
    const runs = (await h.timeline()).filter(x => /^run:/.test(x.k));
    await h.step(runs[0].k); await h.wait(300); await p.click('#tl [data-addmenu]'); await p.click('#tl [data-addstep=cleave]'); await h.wait(450);
    await p.locator('#pr-cleaveAfter').selectOption(runs[0].k.replace(/^run:/, '')); await p.locator('#pr-cleaveAfter').dispatchEvent('change');
    await put('#pr-protease', 'Thrombin'); if (await p.locator('#pr-protBy').count()) await p.locator('#pr-protBy').selectOption('ratio'); await put('#pr-ratio', '1 U per mg');
    const m1 = await methods(), s1 = (m1.match(/[^.]*Thrombin[^.]*\./) || [''])[0];
    T.check('ratio.unit-as-typed', /Thrombin at 1 U per mg\b/.test(m1) && !/1:1 U per mg/.test(m1) && !/U per mg \(w\/w\)/.test(m1), s1);
    const cl = (await h.timeline()).find(x => /cleave/.test(x.k)); if (cl) { await h.step(cl.k); await h.wait(300); }
    await put('#pr-ratio', '100');
    const m2 = await methods(), s2 = (m2.match(/[^.]*Thrombin[^.]*\./) || [''])[0];
    T.check('ratio.bare-number-is-w-w', /Thrombin at 1:100 \(w\/w\)/.test(m2), s2);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
