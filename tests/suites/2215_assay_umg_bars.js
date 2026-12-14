// 2215 assay U/mg bars: steps mode uses assayStepSummary row.sa (including Total Protein mg + Volume mL), and missing protein/MW shows 'needs protein concentration / MW' instead of falling back to 1 mg/mL, ε(0.1%)=1 or 50 kDa (#2215).
// quick: ^figure: shared bits$
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2215_assay_umg_bars');

  const measureBars = async (p, svg) => {
    return p.evaluate(raw => {
      const host = document.createElement('div');
      host.style.cssText = 'position:fixed;left:-99999px;top:0;visibility:hidden';
      host.innerHTML = raw;
      document.body.appendChild(host);
      const root = host.querySelector('svg');
      const texts = [...root.querySelectorAll('text')].map(el => {
        const b = el.getBoundingClientRect(), rb = root.getBoundingClientRect();
        return {t: (el.textContent || '').trim(), x: b.x - rb.x, y: b.y - rb.y, w: b.width, h: b.height};
      }).filter(q => q.t);
      const bars = [...root.querySelectorAll('rect.assay-bar')].map(el => {
        const bb = el.getBoundingClientRect();
        return {x: bb.x, y: bb.y, w: bb.width, h: bb.height};
      });
      const rb = root.getBoundingClientRect();
      const yTicks = texts.filter(q => /^-?\d+(?:\.\d+)?$/.test(q.t) && q.x < rb.width * 0.35).map(q => ({v: +q.t, cy: q.y + q.h / 2}));
      yTicks.sort((a, b) => a.v - b.v);
      let barVals = [];
      if (yTicks.length >= 2) {
        const t0 = yTicks[0], t1 = yTicks[yTicks.length - 1];
        const pxPerUnit = (t0.cy - t1.cy) / (t1.v - t0.v);
        barVals = bars.map(b => t0.v + (b.h / pxPerUnit));
      }
      host.remove();
      return {texts: texts.map(q => q.t), barVals, yTickVals: yTicks.map(q => q.v)};
    }, svg);
  };

  await T.t('steps-total-mg-and-volume-bars-match-table-sa', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      await p.click('#assayPasteToggle');
      const csv = [
        'Step,Volume (mL),Total Protein (mg),Total Activity (U)',
        'Clarified lysate,100.0,200.0,400.0',
        'IMAC pool,10.0,5.0,150.0',
        'SEC purified,2.0,0.5,40.0'
      ].join('\n');
      await p.fill('#assayPaste', csv);
      await p.click('#assayPasteGo'); await h.wait(400);

      const card = p.locator('#assayPanel .assay-card').first();
      const tableSa = await card.locator('.as-sa').evaluateAll(els => els.map(e => +e.textContent.trim()));
      T.check('steps.table-sa-computed', tableSa.length === 3 && Math.abs(tableSa[0] - 2) < 0.05 && Math.abs(tableSa[1] - 30) < 0.05 && Math.abs(tableSa[2] - 80) < 0.05, JSON.stringify(tableSa));

      await card.locator('select[data-ad="yUnit"]').selectOption('U/mg'); await h.wait(250);
      await card.locator('[data-assay-act="view"]').click(); await h.wait(300);

      const m = await measureBars(p, await h.exportSvg());
      T.check('steps.umg-axis-labeled', m.texts.includes('Specific activity (U/mg)'), JSON.stringify(m.texts));
      T.check('steps.bar-heights-equal-table-sa',
        m.barVals.length === 3 &&
        Math.abs(m.barVals[0] - tableSa[0]) < 1.5 &&
        Math.abs(m.barVals[1] - tableSa[1]) < 1.5 &&
        Math.abs(m.barVals[2] - tableSa[2]) < 1.5,
        JSON.stringify({barVals: m.barVals, tableSa, yTicks: m.yTickVals}));
      T.check('steps.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('missing-protein-shows-note-instead-of-hidden-constants', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(900);
      await p.locator('#assayOpenBtn').click(); await h.wait(200);
      const card = p.locator('#assayPanel .assay-card').first();
      await card.locator('select[data-ak="mode"]').selectOption('kinetics'); await h.wait(200);
      await card.locator('input[data-af="enzConc_uM"]').fill('1');
      await card.locator('input[data-af="enzConc_uM"]').dispatchEvent('input'); await h.wait(150);
      await card.locator('[data-entry-add]').click(); await h.wait(150);
      const row = card.locator('.assay-tbl tr[data-entry-idx="0"]');
      await row.locator('input[data-ek="conc"]').fill('5'); await row.locator('input[data-ek="conc"]').dispatchEvent('input');
      await row.locator('input[data-ek="rawVals"]').fill('10'); await row.locator('input[data-ek="rawVals"]').dispatchEvent('input');
      await row.locator('input[data-ek="rawUnit"]').fill('U/mL'); await row.locator('input[data-ek="rawUnit"]').dispatchEvent('input');
      await h.wait(200);
      await card.locator('select[data-ad="yUnit"]').selectOption('U/mg'); await h.wait(200);
      await card.locator('[data-assay-act="view"]').click(); await h.wait(300);

      const b = await h.svgBoxes(await h.exportSvg());
      const texts = b.texts.map(q => q.t.trim());
      T.check('missing-mw.shows-needs-protein-mw-note', texts.some(t => /needs protein concentration \/ MW/i.test(t)) && !texts.includes('Specific activity (U/mg)'), JSON.stringify(texts));
      T.check('missing-mw.no-clipped-text', b.clipped.length === 0, JSON.stringify(b.clipped));
      T.check('missing-mw.no-page-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
