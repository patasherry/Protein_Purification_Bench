// 2047 substrate-inhibition fit on data without inhibition: Ki runs away (to ~1e158), so the card and Results say no substrate inhibition
// was detected in the range instead of printing Ki (#2047). Plain Michaelis-Menten rates, Model set to Substrate inhibition. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2047_assay_ki_runaway');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
    await p.locator('#assayOpenBtn').click(); await h.wait(200); await p.click('#assayPasteToggle');
    const S = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10];
    await p.fill('#assayPaste', 'Substrate (mM),Rate\n' + S.map(s => `${s},${(0.12*s/(0.4 + s)).toFixed(5)}`).join('\n')); await p.click('#assayPasteGo'); await h.wait(400);
    const card = p.locator('#assayPanel .assay-card').first();
    await card.locator('select[data-af="model"]').selectOption(await card.locator('select[data-af="model"] option').evaluateAll(os => (os.find(o => /inhib/i.test(o.textContent + o.value)) || {}).value)); await h.wait(500);
    const fit = (await card.locator('.assay-fit').textContent()).replace(/\s+/g, ' ');
    await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(300);
    const res = ((await h.methods()).match(/Steady-state kinetics[^\n]*/) || [''])[0];
    T.check('ki-runaway.card', !/e\+\d/.test(fit) && /no substrate inhibition/i.test(fit), fit);
    T.check('ki-runaway.results', !/Ki = /.test(res) && /no substrate inhibition/i.test(res), res);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
