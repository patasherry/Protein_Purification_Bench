// quick: ^instrument: (engine|method editor|control)$
const {open, suite} = require('../lib/harness');

async function selectByPrefix(p, sel, prefix) {
  const val = await p.evaluate(({sel, prefix}) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const opt = [...el.options].find(o => o.textContent.trim().startsWith(prefix));
    return opt ? opt.value : null;
  }, {sel, prefix});
  if (val != null) await p.selectOption(sel, val);
  return val;
}

async function setMethodFlow(p, flow) {
  await p.locator('#mPhases button').first().click();
  const input = p.locator('#mParams [data-field="flow"]');
  await input.fill(String(flow));
  await input.dispatchEvent('change');
}

async function runInstantImac(p) {
  await p.locator('#modules [data-mod="control"]').click();
  await p.waitForSelector('#m-control.i-on');
  await selectByPrefix(p, '#ctlMethod', 'IMAC capture');
  await p.selectOption('#ctlSpeed', '0');
  await p.click('#btnRun');
  await p.waitForSelector('dialog#startProtocol[open]');
  await p.locator('dialog#startProtocol button', {hasText: /^Start$/}).click();
  await p.waitForFunction(() => {
    const s = (document.querySelector('#sbState')?.textContent || '').trim();
    return s === 'Run complete' || /alarm|pause/i.test(s);
  }, null, {timeout: 15000});
  return {
    sbState: ((await p.locator('#sbState').textContent()) || '').trim(),
    log: ((await p.locator('#ctlLog').textContent()) || '').trim(),
  };
}

(async () => {
  const T = suite('test_0931_instrument_pressure_warning');

  await T.t('IMAC capture at 2.2 mL/min reports Equilibration first and safe flow completes cleanly', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');
      await p.locator('#modules [data-mod="method"]').click();
      await p.waitForSelector('#m-method.i-on');

      await setMethodFlow(p, '2.2');
      await p.click('#mCheck');
      await p.waitForSelector('#mParams .issue');
      const issuesText = await p.evaluate(() =>
        [...document.querySelectorAll('#mParams .issue')].map(n => n.textContent.trim()).join('\n')
      );
      const pressIssue = issuesText.split('\n').find(t => /MPa/i.test(t) && /mL\/min/i.test(t)) || issuesText;

      T.check('warning names Equilibration as first over-limit phase above 0.30 MPa (not 20% ethanol)',
        /first exceeds the 0\.30 MPa limit in Equilibration/i.test(pressIssue) &&
        !/alarms and pauses on 20% ethanol/i.test(pressIssue) &&
        !/reaches about 0\.59 MPa on 20% ethanol/i.test(pressIssue),
        pressIssue);

      T.check('warning notes later higher peak in Storage',
        /peaking later.*0\.59 MPa.*Storage/i.test(pressIssue),
        pressIssue);

      const m = pressIssue.match(/Run at\s+([\d.]+)\s+mL\/min or less/i);
      const safeFlow = m ? parseFloat(m[1]) : NaN;
      T.check('recommended safe flow rate is <= 1.1 mL/min',
        Number.isFinite(safeFlow) && safeFlow > 0 && safeFlow <= 1.1,
        `safeFlow=${safeFlow}, msg=${pressIssue}`);

      if (Number.isFinite(safeFlow) && safeFlow > 0) {
        await setMethodFlow(p, String(safeFlow));
        await p.click('#mSave');
        const res = await runInstantImac(p);
        T.check('running IMAC capture at recommended safe flow finishes with no pressure alarm',
          res.sbState === 'Run complete' && !/pressure alarm|overpressure|alarmed/i.test(res.log),
          `sbState=${JSON.stringify(res.sbState)}, log=${res.log.slice(0, 300)}`);
      }

      T.check('no page errors', errs.length === 0, errs.join('; '));
    } finally {
      await close();
    }
  });

  await T.t('concentrated 50 mg/mL sample makes Sample Application the first over-limit phase and names it', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    try {
      const sampleName = 'Dense 50 mg/mL load';
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      // Switch to Lab administrator so Sample Library editing is enabled
      await p.click('#btnSwitchUser');
      await p.waitForSelector('dialog[open] #suU');
      await selectByPrefix(p, '#suU', 'Lab administrator');
      await p.locator('dialog[open] button', {hasText: /^Log in$/}).click();

      // Design a concentrated 50 mg/mL sample through the Administration UI
      await p.locator('#modules [data-mod="admin"]').click();
      await p.waitForSelector('#m-admin.i-on');
      await p.locator('#admTabs [data-tab="smp"]').click();
      await p.waitForSelector('#ap-smp.i-on');
      await p.locator('#ap-smp button', {hasText: /Design a sample from a protein/i}).click();
      await p.waitForSelector('dialog[open] #dsTitre');
      await p.fill('#dsName', 'Dense Target');
      await p.fill('#dsTitre', '50');
      await p.fill('#dsSample', sampleName);
      await p.locator('dialog[open] button', {hasText: /^Save the sample$/}).click();
      await p.waitForFunction(name =>
        [...document.querySelectorAll('#sampleGrid td')].some(td => td.textContent.includes(name)),
        sampleName, {timeout: 10000});

      // Select the new sample in System Control
      await p.locator('#modules [data-mod="control"]').click();
      await p.waitForSelector('#m-control.i-on');
      await selectByPrefix(p, '#ctlMethod', 'IMAC capture');
      const smpVal = await selectByPrefix(p, '#ctlSample', sampleName);
      T.check('designed sample is selectable in #ctlSample', smpVal != null, `smpVal=${smpVal}`);

      // At 1.6 mL/min, Ni A Equilibration (~0.26 MPa) stays below 0.30 MPa while the 50 mg/mL load exceeds it
      await p.locator('#modules [data-mod="method"]').click();
      await p.waitForSelector('#m-method.i-on');
      await setMethodFlow(p, '1.6');
      await p.click('#mCheck');
      await p.waitForSelector('#mParams .issue');
      const issuesText = await p.evaluate(() =>
        [...document.querySelectorAll('#mParams .issue')].map(n => n.textContent.trim()).join('\n')
      );
      const pressIssue = issuesText.split('\n').find(t => /MPa/i.test(t) && /mL\/min/i.test(t)) || issuesText;

      T.check('warning names Sample Application and the selected concentrated sample',
        /first exceeds the 0\.30 MPa limit in Sample Application/i.test(pressIssue) &&
        pressIssue.includes(sampleName),
        pressIssue);

      // Save and run in System Control to verify it alarms on Sample Application
      await p.click('#mSave');
      const res = await runInstantImac(p);
      T.check('run alarms in Sample Application for concentrated sample',
        /alarm|pause/i.test(res.sbState) || /pressure alarm|overpressure|Sample Application/i.test(res.log),
        `sbState=${JSON.stringify(res.sbState)}, log=${res.log.slice(0, 400)}`);

      T.check('no page errors', errs.length === 0, errs.join('; '));
    } finally {
      await close();
    }
  });

  T.done();
})();
