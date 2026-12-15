// quick: ^parsing: ÄKTA / UNICORN$
// Solo method-derived "UV@01,SHFT" 2-column exports and tidy ml,channel,value[,unit] unit/Injection/diagnostic handling (#2427).

const { open, H, suite } = require('../lib/harness');

const parseNum = s => {
  const m = String(s == null ? '' : s).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
  return m ? +m[0] : NaN;
};

(async () => {
  const T = suite('test_0140_akta_solo_tidy');

  await T.t('solo_uv_shft_and_tidy_unit_injection', async () => {
    const { p, errs, close } = await open();
    const h = H(p);
    p.setDefaultTimeout(10000);
    try {
      await h.newProject('Akta solo tidy');

      // (1) Solo 2-column UNICORN CSV whose only curve is method-derived "UV@01,SHFT"
      const soloLines = ['Chrom.1,', '"UV@01,SHFT",', 'ml,mAU'];
      for (let i = 0; i <= 240; i++) {
        const x = i * 0.1;
        const y = 120 * Math.exp(-0.5 * ((x - 10.0) / 0.7) ** 2);
        soloLines.push(`${x.toFixed(2)},${y.toFixed(3)}`);
      }
      await h.addRun({
        name: 'solo_uv_shft.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(soloLines.join('\r\n') + '\r\n')
      });

      const tl1 = await h.timeline();
      const runs1 = tl1.filter(x => /^run:/.test(x.k));
      T.check(
        'solo_uv_shft_loads_as_akta_run',
        runs1.length === 1 && !tl1.some(x => x.k === 'hplc'),
        JSON.stringify(tl1)
      );

      // (2) Tidy SEC CSV ml,channel,value,unit with empty-label Injection at 3.0 mL and 0.500 AU peak at 15.0 mL
      const tidyLines = [
        'ml,channel,value,unit',
        '3.0,Injection,,'
      ];
      for (let i = 0; i <= 540; i++) {
        const x = i * 0.05;
        const y = 0.500 * Math.exp(-0.5 * ((x - 15.0) / 0.5) ** 2);
        tidyLines.push(`${x.toFixed(3)},UV 1_280,${y.toFixed(6)},AU`);
      }
      await h.addRun({
        name: 'sec_Superdex_200_tidy.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(tidyLines.join('\r\n') + '\r\n')
      });

      const tl2 = await h.timeline();
      const secStep = tl2.filter(x => /^run:/.test(x.k)).find(x => /superdex 200 tidy/i.test(x.t));
      if (secStep) await h.step(secStep.k);

      if (await p.locator('#intAuto').isVisible()) {
        await p.click('#intAuto');
        await h.wait(400);
      }
      if (await p.locator('#intMore').isVisible()) {
        const moreTxt = await p.locator('#intMore').textContent().catch(() => '');
        if (/more columns/i.test(moreTxt || '')) {
          await p.click('#intMore');
          await h.wait(200);
        }
      }

      const tbl = await h.peakTable();
      const head = tbl[0] || [];
      const iv = head.findIndex(c => /^(Ve|Center|Apex|Elution)\b/i.test(c));
      const ih = head.findIndex(c => /^Height\b/i.test(c));
      const ia = head.findIndex(c => /^Area\b/i.test(c));
      const pkRow = tbl.slice(1).find(r => r.length > 3 && !/^Pool\b/i.test(r[0]));
      const ve = pkRow && iv >= 0 ? parseNum(pkRow[iv]) : NaN;
      const height = pkRow && ih >= 0 ? parseNum(pkRow[ih]) : NaN;
      const area = pkRow && ia >= 0 ? parseNum(pkRow[ia]) : NaN;
      const expectedArea = 500 * 0.5 * Math.sqrt(2 * Math.PI); // ~626.66 mAU*mL

      T.check(
        'tidy_sec_empty_injection_shifts_ve_to_12',
        Number.isFinite(ve) && Math.abs(ve - 12.0) < 0.1,
        `expected Ve ~12.00, got ${ve} (table=${JSON.stringify(tbl)})`
      );
      T.check(
        'tidy_sec_au_unit_scales_height_and_area_1000x',
        Number.isFinite(height) && Math.abs(height - 500) < 10 &&
        Number.isFinite(area) && Math.abs(area - expectedArea) < 20,
        `expected height ~500 mAU & area ~${expectedArea.toFixed(1)}, got height=${height}, area=${area} (head=${JSON.stringify(head)})`
      );

      // (3) Tidy CSV with missing UV data points returns {missing, bad} ÄKTA diagnostics rather than falling through to HPLC overlay
      const runCountBefore = (await h.timeline()).filter(x => /^run:/.test(x.k)).length;
      await p.locator('#toast').evaluate(e => e.replaceChildren()).catch(() => {});
      const badTidy = [
        'ml,channel,value,unit',
        '0.0,UV 1_280,,AU',
        '1.0,UV 1_280,,AU',
        '0.0,Conductivity,10.2,mS/cm',
        '1.0,Conductivity,10.4,mS/cm'
      ].join('\r\n') + '\r\n';
      await p.setInputFiles('#file', {
        name: 'tidy_missing_uv_abs.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(badTidy)
      });
      await h.wait(500);
      const toasts = await h.toasts();
      const tl3 = await h.timeline();
      T.check(
        'tidy_missing_uv_points_reports_missing_absorbance_diagnostic',
        tl3.filter(x => /^run:/.test(x.k)).length === runCountBefore &&
        !tl3.some(x => x.k === 'hplc') &&
        toasts.some(t => /no usable UV traces/i.test(t) && /Missing or unreadable required fields:.*UV 1_280 absorbance \(AU\)/i.test(t)),
        `toasts=${JSON.stringify(toasts)}, tl=${JSON.stringify(tl3)}`
      );

      T.check('no_page_errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
