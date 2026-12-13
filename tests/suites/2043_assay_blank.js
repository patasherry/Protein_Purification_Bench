// 2043 assay blank: the reagent blank is subtracted whatever the rate unit (it is entered in the same unit), and Methods says the data were
// blank-corrected only when a blank was used (#2043). Synthetic kinetics in mAU/min with one blank of 10. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2043_assay_blank');
  /* paste a kinetics table into a new assay (Quick mode with a run loaded), fill protocol (data-ap) and fit (data-af) fields, and read the card back */
  const assayCase = async (csv, ap = {}, af = {}) => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350); await p.setInputFiles('#file', src('his')); await h.wait(1000);
      await p.locator('#assayOpenBtn').click(); await h.wait(200); await p.click('#assayPasteToggle'); await p.fill('#assayPaste', csv); await p.click('#assayPasteGo'); await h.wait(400);
      const card = p.locator('#assayPanel .assay-card').first();
      const fill = async (sel, v) => { const l = card.locator(sel); await l.evaluate(e => { let d = e.closest('details'); while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); } }); await l.fill(String(v)); await l.dispatchEvent('input'); await h.wait(120); };
      for (const [k, v] of Object.entries(ap)) await fill(`[data-ap="${k}"]`, v);
      for (const [k, v] of Object.entries(af)) await fill(`[data-af="${k}"]`, v);
      await h.wait(300);
      const fit = (await card.locator('.assay-fit').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
      const rates = await card.locator('.assay-tbl tr').evaluateAll(rs => rs.slice(1).map(r => [...r.cells].map(c => (c.querySelector('input') ? c.querySelector('input').value : c.textContent).trim())));
      const warn = (await card.textContent()).replace(/\s+/g, ' ');
      await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(300);
      const methods = await h.methods().catch(() => '');
      return {p, h, card, fit, rates, warn, methods, errs, close};
    } catch (e) { await close(); throw e; }
  };

  await T.t('mau-blank', async () => {
    const r = await assayCase('Substrate (mM),Rate,Unit\nBlank,10,mAU/min\n0.1,30,mAU/min\n0.5,70,mAU/min\n1,90,mAU/min\n5,120,mAU/min');
    try {
      const first = (r.rates[0] || [])[5] || '';
      T.check('mau-blank.first-rate-net', /^20\.00 mAU\/min/.test(first), JSON.stringify(r.rates.map(x => x[5])));
      T.check('mau-blank.methods-blank-corrected', /corrected against a reagent blank/.test(r.methods), (r.methods.match(/Enzyme activity[^\n]*/) || [''])[0]);
      T.check('mau-blank.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });
  /* the same rates in dA/min were already blank-corrected: unchanged */
  await T.t('da-blank', async () => {
    const r = await assayCase('Substrate (mM),Rate,Unit\nBlank,0.010,dA/min\n0.1,0.030,dA/min\n0.5,0.070,dA/min\n1,0.090,dA/min\n5,0.120,dA/min');
    try {
      T.check('da-blank.first-rate-net', /^0\.02\d* dA\/min/.test((r.rates[0] || [])[5] || ''), JSON.stringify(r.rates.map(x => x[5])));
    } finally { await r.close(); }
  });
  /* a blank-corrected rate below 3× the blank SD shows an LOQ warning on the card (#2258) */
  await T.t('loq-warn', async () => {
    const r = await assayCase('Substrate (mM),Rate,Unit\nBlank,0.010,dA/min\nBlank,0.014,dA/min\nBlank,0.012,dA/min\n0.1,0.015,dA/min\n0.5,0.030,dA/min\n1,0.050,dA/min\n5,0.080,dA/min');
    try {
      const wTxt = (await r.card.locator('.assay-warns-wrap').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
      const row0Warn = await r.card.locator('tr[data-entry-idx="0"]').evaluate(el => el.classList.contains('warnc'));
      const row2Warn = await r.card.locator('tr[data-entry-idx="2"]').evaluate(el => el.classList.contains('warnc'));
      T.check('loq-warn.shown-on-card', /LOQ/i.test(wTxt) && row0Warn && !row2Warn, JSON.stringify({wTxt, row0Warn, row2Warn}));
      T.check('loq-warn.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });
  /* an absorbance reading above 1.5 in a timecourse is flagged as outside the linear range (#2258) */
  await T.t('abs-linear-range', async () => {
    const ts = [0, 0.5, 1.0, 1.5, 2.0, 2.5];
    const csv = ['Time (min), High A, Normal B'].concat(ts.map(t => `${t}, ${(0.2 + 0.65 * t).toFixed(3)}, ${(0.1 + 0.10 * t).toFixed(3)}`)).join('\n');
    const r = await assayCase(csv);
    try {
      const wTxt = (await r.card.locator('.assay-warns-wrap').textContent().catch(() => '')).replace(/\s+/g, ' ').trim();
      const row0Warn = await r.card.locator('tr[data-entry-idx="0"]').evaluate(el => el.classList.contains('warnc'));
      const row1Warn = await r.card.locator('tr[data-entry-idx="1"]').evaluate(el => el.classList.contains('warnc'));
      T.check('abs-linear-range.flagged', /1\.5|linear/i.test(wTxt) && row0Warn && !row1Warn, JSON.stringify({wTxt, row0Warn, row1Warn}));
      T.check('abs-linear-range.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });
  T.done();
})();
