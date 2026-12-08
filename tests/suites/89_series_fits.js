// 89 series fits (#2193): two series in one kinetics assay (WT Vmax 10, mutant Vmax 2, both Km 0.5 mM) give one fit each on the card and in Results,
// not one blended Vmax of 6. Synthetic Michaelis-Menten rates. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => { const T = suite('89_series_fits'), {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000);
  const S = [0.05, 0.1, 0.2, 0.5, 1, 2, 5], nz = [1.01, 0.99, 1.02, 0.98, 1.01, 0.99, 1], mm = (v, s, i) => (v*s/(0.5 + s)*nz[i]).toFixed(5);
  try { await T.t('two', async () => {
    await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
    await p.locator('#assayOpenBtn').click(); await h.wait(200); await p.click('#assayPasteToggle');
    await p.fill('#assayPaste', 'Substrate (mM),Series,Rate,Unit\n' + [['WT', 10], ['mutant', 2]].map(([n, v]) => S.map((s, i) => `${s},${n},${mm(v, s, i)},U/mL`).join('\n')).join('\n'));
    await p.click('#assayPasteGo'); await h.wait(500);
    const card = (await p.locator('.assay-fit-wrap').first().innerText()).replace(/\s+/g, ' '), vm = [...card.matchAll(/Vmax ([\d.]+)/g)].map(m => +m[1]);
    T.check('card_one_fit_per_series', vm.length === 2 && Math.abs(vm[0] - 10) < 0.5 && Math.abs(vm[1] - 2) < 0.1 && /WT/.test(card) && /mutant/.test(card), card);
    await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(300);
    const m = await h.methods(), all = [...m.matchAll(/Steady-state kinetics \(([^)]*)\): .*?Vmax = ([\d.]+)/g)].map(x => [x[1], +x[2]]);
    T.check('results_one_line_per_series', all.length === 2 && /WT/.test(all[0][0]) && Math.abs(all[0][1] - 10) < 0.5 && /mutant/.test(all[1][0]) && Math.abs(all[1][1] - 2) < 0.1, JSON.stringify(all) + m.slice(-700));
    T.check('methods_say_so', /each series separately/.test(m), m.slice(0, 600));
  }); T.check('no_page_errors', !errs.length, errs.join(' | ')); } finally { await close(); }
  const {p: p2, errs: e2, close: c2} = await open(), h2 = H(p2); p2.setDefaultTimeout(10000);
  try { await T.t('one_named_and_unlabelled', async () => {
    await p2.click('#homeQuick'); await h2.wait(350); await p2.setInputFiles('#file', src('his')); await h2.wait(1000);
    await p2.locator('#assayOpenBtn').click(); await h2.wait(200); await p2.click('#assayPasteToggle');
    await p2.fill('#assayPaste', 'Substrate (mM),Series,Rate,Unit\n' + [['Mut', 2], ['', 10]].map(([n, v]) => S.map((s, i) => `${s},${n},${mm(v, s, i)},U/mL`).join('\n')).join('\n'));
    await p2.click('#assayPasteGo'); await h2.wait(500);
    const card = (await p2.locator('.assay-fit-wrap').first().innerText()).replace(/\s+/g, ' '), vm = [...card.matchAll(/Vmax ([\d.]+)/g)].map(m => +m[1]);
    T.check('unlabelled_two_fits_on_card', vm.length === 2 && Math.abs(vm[0] - 2) < 0.1 && Math.abs(vm[1] - 10) < 0.5 && /Mut/.test(card) && /\(unlabelled\)/.test(card), card);
    await p2.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h2.wait(300);
    const m = await h2.methods(), all = [...m.matchAll(/Steady-state kinetics \(([^\n]*?)\): .*?Vmax = ([\d.]+)/g)].map(x => [x[1], +x[2]]);
    T.check('unlabelled_two_lines_in_results', all.length === 2 && /Mut/.test(all[0][0]) && Math.abs(all[0][1] - 2) < 0.1 && /\(unlabelled\)/.test(all[1][0]) && Math.abs(all[1][1] - 10) < 0.5, JSON.stringify(all) + m.slice(-700));
    await p2.locator('[data-assay-act="view"]').first().click(); await h2.wait(300);
    const curves = await p2.locator('#paper svg .assay-fit-curve').evaluateAll(els => els.map(el => el.getAttribute('data-series')));
    T.check('unlabelled_two_curves_in_svg', curves.length === 2 && curves.includes('Mut') && curves.includes('(unlabelled)'), JSON.stringify(curves));
  }); T.check('no_page_errors_unlabelled', !e2.length, e2.join(' | ')); } finally { await c2(); }
  T.done();
})();

