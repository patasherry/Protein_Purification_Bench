// 2241 steps-table app. kcat: the steps table header reads 'app. kcat' with an explanatory tooltip,
// and kcat is shown only for the final step (not lysate or intermediate steps) (#2241). Synthetic steps data, UI and DOM only.
// quick: ^activity assays
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2241_assay_apparent_kcat');
  await T.t('steps-table-apparent-kcat', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(12000);
    try {
      await p.locator('#projFile').setInputFiles({
        name: 'app_kcat_2241.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify({
          app: 'Protein Purification Bench', version: 1, schemaVersion: 1, name: 'App kcat 2241',
          opt: {protKda: 50}, prep: {on: true, name: 'App kcat 2241'},
          runs: [], traces: [], gels: [], ndSamples: [],
          assays: [{
            id: 'a1', name: 'Purification steps', mode: 'steps',
            entries: [
              {name: 'Clarified lysate', stepRef: 'lysis', volMl: 50, protMgMl: 4.0, dil: 1, rawVals: [2.0], rawUnit: 'U/mL'},
              {name: 'IMAC', volMl: 10, protMgMl: 2.0, dil: 1, rawVals: [4.0], rawUnit: 'U/mL'},
              {name: 'SEC', volMl: 2.5, protMgMl: 0.6, dil: 1, rawVals: [6.0], rawUnit: 'U/mL'}
            ]
          }]
        }))
      });
      await h.wait(450);
      await h.step('assay:a1');
      await h.wait(250);
      const card = p.locator('#assayPanel .assay-card').first();
      const hdrInfo = await card.locator('.assay-tbl th').evaluateAll(ths =>
        ths.map(th => ({text: th.textContent.trim(), title: th.getAttribute('title') || ''}))
      );
      const kcatTh = hdrInfo.find(x => /kcat/i.test(x.text));
      T.check('header-reads-app-kcat-with-tooltip', !!(kcatTh && /^app\. kcat \(s⁻¹\)$/.test(kcatTh.text) && /pure|site|final/i.test(kcatTh.title)), JSON.stringify(hdrInfo));
      const cells = await card.locator('tr[data-entry-idx] .as-kcat').evaluateAll(tds => tds.map(td => td.textContent.trim()));
      T.check('render.only-final-step-has-kcat', cells.length === 3 && cells[0] === '' && cells[1] === '' && parseFloat(cells[2]) > 0, JSON.stringify(cells));
      /* Verify live edit updates also withhold kcat from non-final steps and update final step */
      const inp0 = card.locator('tr[data-entry-idx="0"] [data-ek="rawVals"]');
      await inp0.fill('3.0');
      await inp0.dispatchEvent('input');
      await h.wait(200);
      const cellsLive = await card.locator('tr[data-entry-idx] .as-kcat').evaluateAll(tds => tds.map(td => td.textContent.trim()));
      T.check('live.only-final-step-has-kcat', cellsLive.length === 3 && cellsLive[0] === '' && cellsLive[1] === '' && parseFloat(cellsLive[2]) > 0, JSON.stringify(cellsLive));
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });
  T.done();
})();
