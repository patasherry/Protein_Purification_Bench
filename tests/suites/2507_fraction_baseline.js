// quick: ^band tags and purity
// quick: ^gels$
// #2507: Fraction mass, fraction yield and gel-lane load use a local baseline (footWalk or enclosing region),
// not a whole-run chord that rises under step elutions ending at high UV. Driven strictly via UI and DOM; synthetic data only.
const {open, H, suite, fs} = require('../lib/harness');

const G = (x, mu, s) => Math.exp(-0.5 * ((x - mu) / s) ** 2);
const num = s => {
  const m = String(s == null ? '' : s).replace(/[≈~,%]/g, '').trim().match(/-?\d+(?:\.\d+)?/);
  return m ? +m[0] : null;
};

function makeStepElutionImacCsv() {
  const lines = [
    'Chrom.1\t\tChrom.1\t',
    'UV 1_280\t\tFraction\t',
    'ml\tmAU\tml\tFraction'
  ];
  // Flat 20 mAU baseline, Gaussian (height 800, sigma 1.5) centered at 30 mL, +580 mAU step from 45 mL to 60 mL.
  // B5 covers 29-31 mL (local-baseline area ~1489 mAU*mL vs whole-run chord ~909 mAU*mL); B10 covers empty 40-42 mL.
  const fracs = [
    [27.0, 'B4'],
    [29.0, 'B5'],
    [31.0, 'B6'],
    [33.0, 'B7'],
    [40.0, 'B10'],
    [42.0, 'Waste']
  ];
  for (let i = 0; i <= 1200; i++) {
    const x = +(i * 0.05).toFixed(2);
    const y = +(20 + 800 * G(x, 30.0, 1.5) + (x >= 45.0 ? 580 : 0)).toFixed(4);
    const f = i < fracs.length ? `${fracs[i][0].toFixed(2)}\t"${fracs[i][1]}"` : '\t';
    lines.push(`${x.toFixed(2)}\t${y}\t${f}`);
  }
  return lines.join('\r\n');
}

async function makeSynthGelPng(p) {
  const b64 = await p.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 300;
    c.height = 360;
    const ctx = c.getContext('2d');
    const im = ctx.createImageData(300, 360);
    for (let y = 0; y < 360; y++) {
      for (let x = 0; x < 300; x++) {
        const lane = Math.floor(x / 100);
        const dx = Math.abs((x % 100) - 50);
        const w = Math.exp(-0.5 * Math.pow(dx / 22, 6));
        // Lane 0: ladder; Lane 1 (B5): ~80% target band at y=130 + ~20% contaminant at y=230; Lane 2 (B10): faint trace band
        const bands = lane === 0
          ? [[72, 65, 4], [145, 65, 4], [216, 65, 4], [288, 70, 4]]
          : lane === 1
            ? [[130, 140, 7], [230, 35, 7]]
            : [[130, 25, 7]];
        const dark = bands.reduce((s, [mu, h, sd]) => s + h * Math.exp(-0.5 * Math.pow((y - mu) / sd, 2)), 0) * w;
        const v = Math.round(Math.max(20, 240 - dark));
        const j = 4 * (300 * y + x);
        im.data[j] = im.data[j + 1] = im.data[j + 2] = v;
        im.data[j + 3] = 255;
      }
    }
    ctx.putImageData(im, 0, 0);
    return c.toDataURL('image/png').split(',')[1];
  });
  return Buffer.from(b64, 'base64');
}

function parseCsv(text) {
  return text.trim().split(/\r?\n/).map(line => {
    const out = [];
    let cur = '', q = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (q && line[i + 1] === '"') { cur += '"'; i++; }
        else q = !q;
      } else if (ch === ',' && !q) {
        out.push(cur); cur = '';
      } else cur += ch;
    }
    out.push(cur);
    return out;
  });
}

(async () => {
  const T = suite('2507_fraction_baseline');
  const {p, errs, close} = await open(), h = H(p);
  p.on('dialog', d => d.accept());
  p.setDefaultTimeout(15000);

  const ensureVisible = loc => loc.evaluate(e => {
    let cur = e;
    while (cur && cur !== document.body) {
      if (cur.tagName === 'DETAILS') cur.open = true;
      if (cur.classList && cur.classList.contains('collapsed')) cur.classList.remove('collapsed');
      cur = cur.parentElement;
    }
  });

  try {
    await T.t('step_elution_local_baseline_for_fraction_mass_and_gel_lane_load', async () => {
      await h.newProject('Step Elution Fraction Baseline');

      // 1. Load synthetic IMAC CSV with +580 mAU step from 45 to 60 mL
      await h.addRun({name: 'imac_step_elution.csv', mimeType: 'text/csv', buffer: Buffer.from(makeStepElutionImacCsv())});
      const runStep = (await h.timeline()).find(x => /^run:/.test(x.k));
      T.check('run_loaded', !!runStep, 'synthetic IMAC step-elution run loaded');
      await h.step(runStep.k);
      const runId = runStep.k.slice(4);

      // Set extinction = 1.0 (A280 of 1 mg/mL, 1 cm), line baseline, and UV path = 10 mm (1.0 cm)
      // Local-baseline area of B5 (29-31 mL) = 1488.9 mAU*mL -> total protein = 1.4889 mg, conc = 0.7445 mg/mL.
      // Whole-run chord on main gives ~909 mAU*mL -> 0.909 mg (-39%), conc = 0.4545 mg/mL.
      await p.click('#moreBtn').catch(() => {});
      await h.wait(150);
      for (const [sel, val] of [['#o-extinction', '1.0'], ['#o-intBase', 'line']]) {
        const el = p.locator(sel);
        if (await el.count()) {
          await ensureVisible(el);
          if (sel === '#o-intBase') await el.selectOption(val);
          else await el.fill(val);
          await el.dispatchEvent('input');
          await el.dispatchEvent('change');
        }
      }
      const pathInp = p.locator('.trace.run.sel [data-k="path"]');
      await ensureVisible(pathInp);
      await pathInp.fill('10');
      await pathInp.dispatchEvent('input');
      await pathInp.dispatchEvent('change');
      await h.wait(250);

      // 2. Load synthetic 3-lane gel: M, B5, B10 (with no peak regions on the run yet)
      const gelBuf = await makeSynthGelPng(p);
      await p.setInputFiles('#gelFile', {name: 'imac_step_gel.png', mimeType: 'image/png', buffer: gelBuf});
      await h.wait(1100);

      const gelStep = (await h.timeline()).find(x => /^gel:/.test(x.k));
      if (gelStep) await h.step(gelStep.k);
      await h.wait(300);

      await p.click('#moreBtn').catch(() => {});
      await h.wait(150);
      const autoCropCb = p.locator('#o-gelAutoCrop');
      if (await autoCropCb.count()) {
        await ensureVisible(autoCropCb);
        if (await autoCropCb.isChecked()) await autoCropCb.uncheck();
      }
      for (const [sel, val] of [['#g-cl', '0'], ['#g-cr', '0'], ['#g-ct', '0'], ['#g-cb', '0'], ['#g-n', '3'], ['#g-labels', 'M, B5, B10']]) {
        const el = p.locator(sel);
        await ensureVisible(el);
        await el.fill(val);
        await el.dispatchEvent('input');
        await el.dispatchEvent('change');
      }
      await h.wait(350);

      for (const [sel, val] of [['#la0', 'marker'], ['#la1', runId], ['#la2', runId]]) {
        const el = p.locator(sel);
        if (await el.count()) {
          await ensureVisible(el);
          await el.selectOption(val);
        }
      }
      await h.wait(300);

      // Configure 10 uL neat load (V_eff = 10 uL) and Coomassie R-250 so #gloadWarns displays estimated lane load (ug)
      // Expected B5 lane load = (1.4889 mg / 2.0 mL) * 10 uL = 7.444 ug (vs 4.54 ug with whole-run chord)
      const stainSel = p.locator('#g-stain');
      await ensureVisible(stainSel);
      await stainSel.selectOption('coomassie_r250');
      await stainSel.dispatchEvent('change');
      const vLoadInp = p.locator('#gp-vLoad');
      await ensureVisible(vLoadInp);
      await vLoadInp.fill('10');
      await vLoadInp.dispatchEvent('input');
      await vLoadInp.dispatchEvent('change');
      await h.wait(300);

      // Tag target band in B5 and B10
      for (const lbl of ['B5', 'B10']) {
        const chip = p.locator('#bandTable tr').filter({has: p.locator('td:nth-child(2)', {hasText: new RegExp(`^${lbl}$`)})}).locator('.bchip').first();
        await ensureVisible(chip);
        await chip.click();
        await h.wait(200);
      }

      // Check 1: Gel-lane load warning (#gloadWarns) and exported band CSV (est_load_ug) match local-baseline 7.444 ug within 5%
      const warnTxt = await p.locator('#gloadWarns').textContent();
      const warnMatch = String(warnTxt || '').match(/Estimated load \(([0-9.]+)\s*µg\)/);
      const warnUg = warnMatch ? +warnMatch[1] : null;
      const expectedLaneUg = (1488.9 / 1000) / 2.0 * 10.0; // 7.4445 ug
      T.check('gel_lane_warn_ug_matches_local_baseline',
        warnUg != null && Math.abs(warnUg - expectedLaneUg) <= 0.05 * expectedLaneUg,
        `warnUg=${warnUg}, expected=${expectedLaneUg.toFixed(3)}, warnTxt="${warnTxt}"`);

      const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('#bandCsv')]);
      const csvRows = parseCsv(fs.readFileSync(await dl.path(), 'utf8'));
      const csvHead = csvRows[0] || [];
      const cEstUg = csvHead.indexOf('est_load_ug');
      const cFracMg = csvHead.indexOf('Fraction protein (mg)');
      const b5Bands = csvRows.filter(r => r[2] === 'B5');
      const b10Bands = csvRows.filter(r => r[2] === 'B10');
      const b5LaneUg = b5Bands.reduce((s, r) => s + (+r[cEstUg] || 0), 0);
      T.check('band_csv_est_load_ug_matches_local_baseline',
        cEstUg >= 0 && b5Bands.length > 0 && Math.abs(b5LaneUg - expectedLaneUg) <= 0.05 * expectedLaneUg,
        `b5LaneUg=${b5LaneUg.toFixed(3)}, expected=${expectedLaneUg.toFixed(3)}`);
      T.check('empty_fraction_b10_no_negative_or_bogus_load',
        b10Bands.every(r => r[cEstUg] === '' || +r[cEstUg] >= 0) && b10Bands.every(r => !r[cFracMg]),
        `b10Bands=${JSON.stringify(b10Bands)}`);

      // Check 2: Lane table (#bandTable) and Workflow Fraction Yield table (#fracYieldTable) match local-baseline 1489 mAU*mL
      const bandTbl = await p.evaluate(() => {
        const ths = [...document.querySelectorAll('#bandTable th')].map(t => t.textContent.trim());
        const findRow = lbl => {
          const tr = [...document.querySelectorAll('#bandTable tr')].find(r => r.cells[1] && r.cells[1].textContent.trim() === lbl);
          return tr ? [...tr.cells].map(c => c.textContent.trim()) : null;
        };
        return {ths, b5: findRow('B5'), b10: findRow('B10')};
      });
      const purCol = bandTbl.ths.findIndex(h => /^Purity/i.test(h));
      const mgCol = bandTbl.ths.findIndex(h => /^Fraction \(mg\)/i.test(h));
      const yldCol = bandTbl.ths.findIndex(h => /^Fraction yield/i.test(h));
      const b5Pur = bandTbl.b5 && purCol >= 0 ? num(bandTbl.b5[purCol]) : null;
      const b5Mg = bandTbl.b5 && mgCol >= 0 ? num(bandTbl.b5[mgCol]) : null;
      const b5Yld = bandTbl.b5 && yldCol >= 0 ? num(bandTbl.b5[yldCol]) : null;
      const expectedTargetMg = 1.4889 * ((b5Pur || 0) / 100);
      T.check('band_table_fraction_mg_matches_local_baseline',
        b5Pur != null && b5Mg != null && Math.abs(b5Mg - expectedTargetMg) <= 0.05 * expectedTargetMg,
        `b5Mg=${b5Mg}, expected=${expectedTargetMg.toFixed(3)}, purity=${b5Pur}%`);
      // B5 holds 1489 / 3008 = 49.5% of the Gaussian peak, so yield = ~49.5% * purity (must be < purity, not 100% * purity)
      const expectedYld = (1488.9 / 3007.9) * (b5Pur || 0);
      T.check('band_table_fraction_yield_uses_local_peak_reference',
        b5Yld != null && Math.abs(b5Yld - expectedYld) <= 4,
        `b5Yld=${b5Yld}%, expected=${expectedYld.toFixed(1)}%`);

      await h.step('figure');
      await h.wait(350);
      const wfFy = await p.evaluate(() => {
        const tbl = document.querySelector('#fracYieldTable');
        const rows = tbl ? [...tbl.rows].map(r => [...r.cells].map(c => c.textContent.trim())) : [];
        return {head: rows[0] || [], rows: rows.slice(1)};
      });
      const iArea = wfFy.head.findIndex(c => /UV area/i.test(c));
      const iPur = wfFy.head.findIndex(c => /purity/i.test(c));
      const iMass = wfFy.head.findIndex(c => /mass/i.test(c));
      const fyB5 = wfFy.rows.find(r => r[0] === 'B5');
      const fyB10 = wfFy.rows.find(r => r[0] === 'B10');
      const fyArea = fyB5 && iArea >= 0 ? num(fyB5[iArea]) : null;
      const fyPur = fyB5 && iPur >= 0 ? num(fyB5[iPur]) : null;
      const fyMass = fyB5 && iMass >= 0 ? num(fyB5[iMass]) : null;
      T.check('workflow_frac_yield_uv_area_matches_1489',
        fyArea != null && Math.abs(fyArea - 1488.9) <= 0.05 * 1488.9,
        `fyArea=${fyArea}, row=${JSON.stringify(fyB5)}`);
      T.check('workflow_frac_yield_mass_matches_local_baseline',
        fyPur != null && fyMass != null && Math.abs(fyMass - 1.4889 * (fyPur / 100)) <= 0.05 * (1.4889 * (fyPur / 100)),
        `fyMass=${fyMass}, fyPur=${fyPur}, row=${JSON.stringify(fyB5)}`);
      T.check('workflow_frac_yield_omits_empty_b10', !fyB10, `fyB10=${JSON.stringify(fyB10)}`);

      // Check 3: Enclosing peak integration region and pool numbers remain unchanged (~3008 mAU*mL peak, ~1489 mAU*mL pool B5)
      await h.step(runStep.k);
      await h.wait(250);
      await h.pool('B5');
      await h.wait(250);
      await p.click('#intAuto');
      await h.wait(350);
      const pkTbl = await h.peakTable(), pkHead = pkTbl[0] || [];
      const ac = pkHead.findIndex(c => /^Area/i.test(c));
      const mc = pkHead.findIndex(c => /^Protein \(mg\)/i.test(c));
      const p1Row = pkTbl.find(r => r[0] === 'P1') || [];
      const poolRow = pkTbl.find(r => /^Pool\b/.test(r[0] || '')) || [];
      const p1Area = ac >= 0 ? num(p1Row[ac]) : null;
      const p1Mg = mc >= 0 ? num(p1Row[mc]) : null;
      const poolArea = ac >= 0 ? num(poolRow[ac]) : null;
      const poolMg = mc >= 0 ? num(poolRow[mc]) : null;
      T.check('peak_region_area_and_mg_unchanged',
        p1Area != null && Math.abs(p1Area - 3007.9) <= 0.03 * 3007.9 && p1Mg != null && Math.abs(p1Mg - 3.01) <= 0.08,
        `p1Area=${p1Area}, p1Mg=${p1Mg}, row=${JSON.stringify(p1Row)}`);
      T.check('pool_b5_area_and_mg_unchanged',
        poolArea != null && Math.abs(poolArea - 1488.9) <= 0.03 * 1488.9 && poolMg != null && Math.abs(poolMg - 1.49) <= 0.05,
        `poolArea=${poolArea}, poolMg=${poolMg}, row=${JSON.stringify(poolRow)}`);

      // With enclosing peak region present, fraction yield table still reports ~1489 mAU*mL
      await h.step('figure');
      await h.wait(300);
      const wfFyWithReg = await p.evaluate(() => {
        const tbl = document.querySelector('#fracYieldTable');
        const rows = tbl ? [...tbl.rows].map(r => [...r.cells].map(c => c.textContent.trim())) : [];
        return rows.slice(1).find(r => r[0] === 'B5') || null;
      });
      const fyAreaWithReg = wfFyWithReg && iArea >= 0 ? num(wfFyWithReg[iArea]) : null;
      T.check('enclosing_region_fraction_area_consistent',
        fyAreaWithReg != null && Math.abs(fyAreaWithReg - 1488.9) <= 0.05 * 1488.9,
        `fyAreaWithReg=${fyAreaWithReg}, row=${JSON.stringify(wfFyWithReg)}`);
    });

    T.check('no_page_errors', !errs.length, errs.join(' | '));
  } finally {
    await close();
  }
  T.done();
})();
