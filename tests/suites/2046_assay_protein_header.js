// 2046 assay steps header: "Protein (mg/mL)" is the protein concentration only, not also the total protein, so no false "Rounded protein
// mass ... shifts SA" warnings appear (#2046). Steps table with a Blank row; ε 6.22, reaction 1 mL, enzyme 0.01 mL. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2046_assay_protein_header');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
    await p.locator('#assayOpenBtn').click(); await h.wait(200); await p.click('#assayPasteToggle');
    await p.fill('#assayPaste', 'Step,Volume (mL),Dilution,Protein (mg/mL),Rep1,Rep2,Rep3\nBlank,,,,0.002,0.002,0.003\nClarified lysate,40,10,12.0,0.110,0.112,0.108\nIMAC pool,8,5,3.0,0.150,0.148,0.152\nSEC pool,4,2,1.2,0.090,0.092,0.091\nConcentrated,0.5,10,6.0,0.120,0.118,0.121');
    await p.click('#assayPasteGo'); await h.wait(400);
    const card = p.locator('#assayPanel .assay-card').first();
    const fill = async (k, v) => { const l = card.locator(`[data-ap="${k}"]`); await l.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } }); await l.fill(String(v)); await l.dispatchEvent('input'); await h.wait(120); };
    await fill('eps_mM', 6.22); await fill('rxnVolMl', 1); await fill('enzVolMl', 0.01); await h.wait(300);
    const txt = (await card.textContent()).replace(/\s+/g, ' ');
    T.check('protein-header.no-false-rounding-warning', !/Rounded protein mass/.test(txt), (txt.match(/[^.]*Rounded protein mass[^.]*/) || [''])[0]);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
