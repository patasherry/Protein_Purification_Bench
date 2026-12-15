// quick: ^UI: gel buttons, band table, lane profiles and figure clicks$
const {open, H, src, fs, suite} = require('../lib/harness');

function parseCsv(s){
  return s.trim().split(/\r?\n/).map(l => {
    const a = []; let v = '', q = false;
    for (let i = 0; i < l.length; i++) {
      const c = l[i];
      if (c === '"') { if (q && l[i + 1] === '"') { v += '"'; i++; } else q = !q; }
      else if (c === ',' && !q) { a.push(v); v = ''; }
      else v += c;
    }
    a.push(v); return a;
  });
}

(async () => {
  const T = suite('test_0515_band_goes_with');
  const {p, errs, close} = await open(), h = H(p);
  p.setDefaultTimeout(15000);
  try {
    await T.t('upstream_and_manual_goes_with', async () => {
      await h.newProject('Band goes with');

      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="man:column"]');
      await h.wait(300);
      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="cleave"]');
      await h.wait(300);

      const tl = await h.timeline();
      const manStep = tl.find(x => /^man:/.test(x.k));
      const manId = manStep ? manStep.k.slice(4) : '';
      T.check('manual_step_added', !!manId && manStep.t === 'Gravity column', JSON.stringify(tl));

      await p.setInputFiles('#gelFile', src('gel'));
      await p.waitForFunction(() => document.querySelector('#g-n') && document.querySelectorAll('#bandTable tr').length >= 2, null, {timeout: 15000});

      if (!(await p.isVisible('#g-n'))) await p.click('details[data-sub="glanes"] > summary');
      await p.fill('#g-n', '6');
      await p.dispatchEvent('#g-n', 'change');
      await p.waitForFunction(() => document.querySelector('#la4') && document.querySelectorAll('#bandTable .bchip').length >= 4, null, {timeout: 10000});

      await p.selectOption('#la1', 'lysis');
      await p.selectOption('#la2', manId);
      await p.selectOption('#la3', 'expr');
      await p.selectOption('#la4', 'cleave');
      await h.wait(250);

      const table = await p.evaluate(() => {
        const headers = [...document.querySelectorAll('#bandTable th')].map(th => th.textContent.trim());
        const rows = [...document.querySelectorAll('#bandTable tr')].filter(tr => tr.cells.length >= 3 && !tr.querySelector('th')).map(tr => [...tr.cells].map(td => td.textContent.trim()));
        return {headers, rows};
      });
      const laneCol = table.headers.indexOf('Lane'), goesCol = table.headers.indexOf('Goes with');
      const row2 = table.rows.find(r => r[laneCol] === '2');
      const row3 = table.rows.find(r => r[laneCol] === '3');
      const row4 = table.rows.find(r => r[laneCol] === '4');
      const row5 = table.rows.find(r => r[laneCol] === '5');
      T.check('band_table_goes_with_lysis_and_manual', goesCol >= 0 && !!row2 && row2[goesCol] === 'Lysis' && !!row3 && row3[goesCol] === 'Gravity column', JSON.stringify({goesCol, row2, row3}));
      T.check('band_table_goes_with_expr_and_cleave', goesCol >= 0 && !!row4 && row4[goesCol] === 'Expression' && !!row5 && row5[goesCol] === 'Dialysis and cleavage', JSON.stringify({row4, row5}));

      const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('#bandCsv')]);
      const csvRows = parseCsv(fs.readFileSync(await dl.path(), 'utf8'));
      const cHead = csvRows[0] || [], cLane = cHead.indexOf('Lane'), cGoes = cHead.indexOf('Goes with');
      const cRows2 = csvRows.slice(1).filter(r => r[cLane] === '2');
      const cRows3 = csvRows.slice(1).filter(r => r[cLane] === '3');
      const cRows4 = csvRows.slice(1).filter(r => r[cLane] === '4');
      const cRows5 = csvRows.slice(1).filter(r => r[cLane] === '5');
      T.check('band_csv_goes_with_lysis_and_manual', cGoes >= 0 && cRows2.length > 0 && cRows2.every(r => r[cGoes] === 'Lysis') && cRows3.length > 0 && cRows3.every(r => r[cGoes] === 'Gravity column'), JSON.stringify({cGoes, cRows2: cRows2.slice(0, 2), cRows3: cRows3.slice(0, 2)}));
      T.check('band_csv_goes_with_expr_and_cleave', cGoes >= 0 && cRows4.length > 0 && cRows4.every(r => r[cGoes] === 'Expression') && cRows5.length > 0 && cRows5.every(r => r[cGoes] === 'Dialysis and cleavage'), JSON.stringify({cRows4: cRows4.slice(0, 2), cRows5: cRows5.slice(0, 2)}));

      /* Verify HTML escaping in #bandTable and CSV quoting in #bandCsv for custom manual step names */
      const customName = 'Ni-NTA <"A" & B>, col';
      await h.step(manStep.k);
      await p.fill('#man-name', customName);
      await p.dispatchEvent('#man-name', 'change');
      await h.wait(250);
      await p.click('#ssGels [data-gelopen]');
      await p.waitForSelector('#bandTable tr', {timeout: 10000});

      const customCheck = await p.evaluate(([colIdx]) => {
        const tr = [...document.querySelectorAll('#bandTable tr')].find(r => r.cells.length > colIdx && r.cells[0].textContent.trim() === '3');
        const cell = tr ? tr.cells[colIdx] : null;
        return cell ? {text: cell.textContent.trim(), childTags: cell.children.length} : null;
      }, [goesCol]);
      T.check('band_table_escapes_custom_manual_name', !!customCheck && customCheck.text === customName && customCheck.childTags === 0, JSON.stringify(customCheck));

      const [dl2] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('#bandCsv')]);
      const csvRows2 = parseCsv(fs.readFileSync(await dl2.path(), 'utf8'));
      const cRows3Custom = csvRows2.slice(1).filter(r => r[cLane] === '3');
      T.check('band_csv_quotes_custom_manual_name', cRows3Custom.length > 0 && cRows3Custom.every(r => r[cGoes] === customName), JSON.stringify(cRows3Custom.slice(0, 2)));
    });
    T.check('no_page_errors', !errs.length, errs.join(' | '));
  } finally {
    await close();
  }
  T.done();
})();
