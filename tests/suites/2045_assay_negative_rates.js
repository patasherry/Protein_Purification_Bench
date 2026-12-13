// 2045 assay negative rates: falling-signal rates (NADH consumed), exported negative by plate readers, are fitted by their size with a note,
// and a runaway fit (Km far beyond the highest [S], or R² below 0) is refused with a reason instead of printing Km = 1.5e+21 (#2045). UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2045_assay_negative_rates');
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

  const S = [2.5, 5, 10, 20, 50, 100, 250, 500];
  await T.t('negative', async () => {
    const csv = 'Substrate (uM),Rate\n' + S.map(s => `${s},${(-0.06*s/(15 + s)).toFixed(5)}`).join('\n');
    const r = await assayCase(csv);
    try {
      const km = +((r.fit.match(/Km ([\d.]+)/) || [])[1]);
      T.check('negative.no-runaway', !/e\+/.test(r.fit) && km > 12 && km < 18, r.fit);
      T.check('negative.note-shown', /Rates are negative/.test(r.fit), r.fit);
      const tab = r.p.locator('.figtab[data-fig^="assay:"]').first();
      if (await tab.isVisible()) { await tab.click(); await r.h.wait(300); }
      const svg = await r.h.exportSvg();
      const boxes = await r.h.svgBoxes(svg);
      const fig = await r.p.evaluate(svgText => {
        const d = document.createElement('div');
        d.style.cssText = 'position:fixed;left:-9999px;top:0';
        d.innerHTML = svgText;
        document.body.appendChild(d);
        try {
          const curve = d.querySelector('.assay-fit-curve');
          const pts = [...d.querySelectorAll('.assay-pt')];
          if (!curve || !pts.length) return {ok: false, reason: 'missing curve or pts'};
          const cb = curve.getBBox();
          const pbs = pts.map(pt => pt.getBBox());
          const ptMinY = Math.min(...pbs.map(b => b.y + b.height/2));
          const ptMaxY = Math.max(...pbs.map(b => b.y + b.height/2));
          /* curve starts near y=0 (bottom of curve bbox) and rises (smaller y); all points must sit within the curve's vertical span, not below y=0 */
          const sameSide = ptMaxY <= cb.y + cb.height + 4 && ptMinY >= cb.y - 4;
          return {ok: true, sameSide, curveY: [cb.y, cb.y + cb.height], ptY: [ptMinY, ptMaxY]};
        } finally { d.remove(); }
      }, svg);
      T.check('negative.figure-curve-and-pts-same-side', fig.ok && fig.sameSide, JSON.stringify(fig));
      T.check('negative.figure-flip-legend', boxes.texts.some(t => /falling signal/i.test(t.t)) && boxes.clipped.length === 0, JSON.stringify({texts: boxes.texts.map(t => t.t), clipped: boxes.clipped}));
      T.check('negative.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });
  /* a straight line with no saturation: Km runs away, so no fit is printed and the card says why */
  await T.t('runaway', async () => {
    const r = await assayCase('Substrate (mM),Rate\n1,0.010\n2,0.020\n3,0.030\n4,0.040\n5,0.050');
    try {
      T.check('runaway.refused-with-reason', !/e\+/.test(r.fit) && !/Vmax/.test(r.fit) && /No fit/.test(r.fit) && !/Steady-state kinetics[^\n]*e\+/.test(r.methods), JSON.stringify({fit: r.fit, res: (r.methods.match(/Steady-state kinetics[^\n]*/) || [''])[0]}));
    } finally { await r.close(); }
  });
  /* steps path: checking 'Signal decreases' flips negative NADH slopes to positive U/mL, SA, fold and yield */
  await T.t('steps-signal-decreases', async () => {
    const csv = [
      'Step,Volume (mL),Protein (mg/mL),Rate',
      'Lysate,50,5.0,-0.020',
      'IMAC pool,10,1.0,-0.080'
    ].join('\n');
    const r = await assayCase(csv, {eps_mM: 6.22, rxnVolMl: 1.0, enzVolMl: 0.05});
    try {
      const readRows = () => r.card.locator('.assay-tbl tr[data-entry-idx]').evaluateAll(rs => rs.map(tr => ({
        upml: (tr.querySelector('.as-upml')?.textContent || '').trim(),
        sa: (tr.querySelector('.as-sa')?.textContent || '').trim(),
        fold: (tr.querySelector('.as-fold')?.textContent || '').trim(),
        yld: (tr.querySelector('.as-yld')?.textContent || '').trim()
      })));
      const before = await readRows();
      const chk = r.card.locator('[data-ak="signalDecreases"]');
      await chk.check();
      await r.h.wait(300);
      const after = await readRows();
      T.check('steps.negative-before-flip', Number(before[0].upml) < 0 && Number(before[1].upml) < 0, JSON.stringify(before));
      T.check('steps.positive-after-flip', Number(after[0].upml) > 0 && Number(after[1].upml) > 0 && Number(after[1].sa) > Number(after[0].sa) && /20\.00×/.test(after[1].fold) && after[1].yld === '80.00%', JSON.stringify(after));
      T.check('steps.no-page-errors', !r.errs.length, r.errs.join(' | '));
    } finally { await r.close(); }
  });
  T.done();
})();
