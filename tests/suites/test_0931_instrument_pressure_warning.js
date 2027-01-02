// quick: ^instrument: (method editor|control)$
const {open, suite} = require('../lib/harness');

(async () => {
  const T = suite('test_0931_instrument_pressure_warning');

  await T.t('columnWarnings reports first over-limit phase (Equilibration) and a safe flow rate', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      // Open Method Editor and make sure IMAC capture is loaded
      await p.locator('#modules [data-mod="method"]').click();
      await p.waitForSelector('#m-method.i-on');
      await p.waitForSelector('#mPhases');

      // Ensure we are on IMAC capture
      const title = (await p.locator('#editorTitle').textContent() || '').trim();
      if (!title.includes('IMAC capture')) {
        await p.click('#mOpen');
        await p.waitForSelector('dialog[open]');
        await p.locator('dialog[open] button, dialog[open] tr', {hasText: 'IMAC capture'}).first().click();
        await p.waitForFunction(() => (document.querySelector('#editorTitle')?.textContent || '').includes('IMAC capture'));
      }

      // Select Method Settings (phase 0) and set flow rate to 2.2 mL/min
      await p.locator('#mPhases button').first().click();
      const flowInput = p.locator('#mParams [data-field="flow"]');
      await flowInput.waitFor();
      await flowInput.fill('2.2');
      await flowInput.dispatchEvent('input');

      // Click Check method
      await p.click('#mCheck');
      await p.waitForSelector('#mParams .issue');
      const issues = await p.locator('#mParams .issue').allTextContents();
      const pressureMsg = issues.find(t => t.includes('MPa limit')) || issues.join(' | ');

      T.check('Check method warning names Equilibration as the phase that first exceeds 0.30 MPa and pauses',
        /first reaches about \d+\.\d{2} MPa in Equilibration, above the 0\.30 MPa limit, so the run alarms and pauses there/.test(pressureMsg),
        JSON.stringify(pressureMsg));

      // Extract recommended safe flow rate
      const mSafe = pressureMsg.match(/Run at (\d+(?:\.\d+)?) mL\/min or less/);
      const safeFlow = mSafe ? parseFloat(mSafe[1]) : NaN;
      T.check('Check method recommends a safe flow rate <= 1.1 mL/min',
        Number.isFinite(safeFlow) && safeFlow > 0 && safeFlow <= 1.1,
        `safeFlow=${safeFlow}, msg=${JSON.stringify(pressureMsg)}`);

      // Verify method is still non-blocking (can save and run)
      const hint = (await p.locator('#mParams .i-hint').textContent() || '').trim();
      T.check('pressure warning remains non-blocking',
        hint.includes('The method can be saved and run.'),
        JSON.stringify(hint));

      // Apply the recommended safe flow rate, save, send to System Control, and run
      const flowToRun = Number.isFinite(safeFlow) && safeFlow > 0 ? String(safeFlow) : '1.1';
      await p.locator('#mPhases button').first().click();
      await flowInput.waitFor();
      await flowInput.fill(flowToRun);
      await flowInput.dispatchEvent('input');
      await p.click('#mSave');

      // Switch to System Control, select IMAC capture, run at Instant speed
      await p.locator('#modules [data-mod="control"]').click();
      await p.waitForSelector('#m-control.i-on');
      const val = await p.evaluate(() => {
        const sel = document.querySelector('#ctlMethod');
        const opt = sel ? [...sel.options].find(o => o.textContent.trim().startsWith('IMAC capture')) : null;
        return opt ? opt.value : null;
      });
      if (val != null) await p.selectOption('#ctlMethod', val);
      await p.selectOption('#ctlSpeed', '0');
      await p.click('#btnRun');
      await p.waitForSelector('dialog#startProtocol[open]');
      await p.locator('dialog#startProtocol button', {hasText: /^Start$/}).click();
      await p.waitForFunction(
        () => ['Run complete', 'Ended early', 'Paused · alarm'].includes((document.querySelector('#sbState')?.textContent || '').trim()),
        null, {timeout: 10000}
      );
      const sbState = (await p.locator('#sbState').textContent() || '').trim();
      const logText = (await p.locator('#ctlLog').textContent() || '').trim();
      T.check(`running IMAC capture at recommended ${flowToRun} mL/min completes without pressure alarm`,
        sbState === 'Run complete' && !/alarm.*pressure|pressure.*alarm|above the.*MPa limit/i.test(logText),
        `sbState=${JSON.stringify(sbState)}, log=${JSON.stringify(logText.slice(-400))}`);

      T.check('no console or page errors', errs.length === 0, errs.join('; '));
    } finally {
      await close();
    }
  });

  T.done();
})();
