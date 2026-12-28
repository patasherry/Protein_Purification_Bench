// quick: ^instrument: 
// quick: ^home$
// quick: ^protein: sequence properties
const {open, suite, H, src} = require('../lib/harness');

(async () => {
  const T = suite('test_0922_instrument_engine');

  await T.t('instrument engine panel and column library', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(5000);
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');
      T.check('no-page-errors', errs.length === 0, errs.join('; '));

      const readRows = () => p.evaluate(() =>
        [...document.querySelectorAll('#instrumentEngine tbody tr')].map(tr =>
          [...tr.querySelectorAll('td')].map(td => td.textContent.trim()).join('|')
        )
      );
      const expected = [
        'Ni affinity 1 mL|1',
        'Ni affinity 5 mL|5',
        'Q exchange 6 mL|6',
        'SEC Wide 10/300|23.6',
        'SEC Small 5/150|3',
      ];
      const rows = await readRows();
      T.check('column-library-rows',
        rows.length === expected.length && expected.every((v, i) => rows[i] === v),
        JSON.stringify(rows));

      const caption = await p.evaluate(() => {
        const c = document.querySelector('#instrumentEngine caption');
        return c ? c.textContent.trim() : '';
      });
      T.check('net-charge-caption', caption.endsWith('Z = -6.6'), caption);

      // Re-entering instrument mode clears tbody before refilling
      await p.click('#instrumentHome');
      await p.waitForSelector('#home:not([hidden])');
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');
      const rowsAgain = await readRows();
      T.check('reentry-does-not-duplicate-rows', rowsAgain.length === 5, `count=${rowsAgain.length}`);
    } finally {
      await close();
    }
  });

  await T.t('silent-override guard for Bench seqCharge', async () => {
    const {p, errs, close} = await open({width: 1400, height: 1000});
    const h = H(p);
    try {
      await h.newProject('Guard');
      const protInput = p.locator('#protSeq');
      await protInput.fill('MHERA');
      await protInput.dispatchEvent('input');
      await protInput.dispatchEvent('change');
      await p.waitForTimeout(200);

      await h.addRun(src('his'));
      const card = p.locator('.trace.run.sel').first();
      await card.locator('details.runcond').evaluate(d => { d.open = true; });

      const colInput = card.locator('[data-k="mCol"]');
      await colInput.fill('HiTrap Q HP');
      await colInput.dispatchEvent('change');

      const bufAInput = card.locator('[data-k="mBufA"]');
      await bufAInput.fill('50 mM Tris pH 6.4');
      await bufAInput.dispatchEvent('input');
      await bufAInput.dispatchEvent('change');
      await p.waitForTimeout(300);

      const title = await card.locator('[data-charge-badge="mBufA"]').first().getAttribute('title') || '';
      T.check('bench-seqCharge-not-overridden', title.includes('(net charge Z = +0.1)'), title);
      T.check('guard-no-page-errors', errs.length === 0, errs.join('; '));
    } finally {
      await close();
    }
  });

  T.done();
})();
