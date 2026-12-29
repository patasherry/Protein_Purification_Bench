// quick: ^instrument: (export|control|admin)$
// quick: ^parsing: ÄKTA / UNICORN$
const fs = require('fs');
const os = require('os');
const path = require('path');
const {open, suite, H} = require('../lib/harness');

async function selectImac(p) {
  const val = await p.evaluate(() => {
    const sel = document.querySelector('#ctlMethod');
    if (!sel) return null;
    const opt = [...sel.options].find(o => o.textContent.trim().startsWith('IMAC capture'));
    return opt ? opt.value : null;
  });
  if (val != null) await p.selectOption('#ctlMethod', val);
  return val;
}

async function readMethodsText(p, h) {
  await h.step('figure');
  await p.evaluate(() => {
    const b = document.getElementById('methodsBox');
    if (b) {
      b.open = true;
      b.dispatchEvent(new Event('toggle'));
    }
  });
  await h.wait(300);
  return h.methods();
}

(async () => {
  const T = suite('test_0933_instrument_export_fidelity');

  await T.t('Export for the Bench preserves timestamp, 5 mm UV path, non-doubled column name, and final fraction end', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppb-inst-fid-'));
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      await p.click('#btnSwitchUser');
      await p.waitForSelector('dialog[open] #suU');
      await p.selectOption('#suU', 'admin');
      await p.selectOption('#suModule', 'admin');
      await p.locator('dialog[open] button', {hasText: /^Log in$/}).click();
      await p.waitForSelector('#m-admin.i-on');

      await p.locator('#ap-sys .toolbar button', {hasText: /^Edit…$/}).click();
      await p.waitForSelector('dialog#systemProperties[open]');
      await p.fill('#sysPath', '5');
      await p.locator('dialog#systemProperties button', {hasText: /^Save$/}).click();
      await p.waitForSelector('dialog#systemProperties[open]', {state: 'detached'});

      await p.locator('#modules [data-mod="control"]').click();
      await p.waitForSelector('#m-control.i-on');
      await selectImac(p);
      await p.selectOption('#ctlSpeed', '0');
      await p.click('#btnRun');
      await p.waitForSelector('dialog#startProtocol[open]');
      await p.locator('dialog#startProtocol button', {hasText: /^Start$/}).click();
      await p.waitForFunction(
        () => !document.querySelector('dialog#startProtocol[open]') &&
              (document.querySelector('#sbState')?.textContent || '').trim() === 'Run complete',
        null, {timeout: 10000}
      );

      const [dl] = await Promise.all([
        p.waitForEvent('download', {timeout: 10000}),
        p.click('#exportBench'),
      ]);
      const csvPath = path.join(tmpDir, dl.suggestedFilename() || 'imac-5mm.csv');
      await dl.saveAs(csvPath);

      await p.click('#instrumentHome');
      await p.waitForSelector('#home:not([hidden])');
      const h = H(p);
      await h.newProject('Export fidelity');
      await h.addRun(csvPath);

      await h.pool('1.E.2');
      const mTxt = await readMethodsText(p, h);
      await p.locator('#tl [data-step^="run:"]').first().click();
      await h.wait(200);

      const metaText = await p.locator('.trace.run.sel .meta').first().innerText();
      const spanLoc = p.locator('.trace.run.sel .meta > span:not(.mk)');
      const timeSpan = (await spanLoc.count()) > 0 ? await spanLoc.first().textContent() : '';
      const pathInput = p.locator('.trace.run.sel [data-k="path"]').first();
      await pathInput.evaluate(e => {
        let d = e.closest('details');
        while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
      });
      const pathUiVal = await pathInput.inputValue();

      T.check('run card displays parsed run timestamp',
        /^\d{1,2}\/\d{1,2}\s+\d{1,2}:\d{2}\b/.test((timeSpan || '').trim()),
        `timeSpan=${JSON.stringify(timeSpan)}, meta=${metaText}`);
      T.check('pooling final fraction does not trigger unlogged-end warning',
        !/was not logged, so it is taken as one median fraction width/i.test(metaText),
        metaText);
      T.check('run card UV path field imports 5 mm from CSV',
        pathUiVal === '5',
        `pathUiVal=${JSON.stringify(pathUiVal)}`);
      T.check('methods text reports Ni affinity 1 mL without doubled 1 mL 1 mL',
        mTxt.includes('Ni affinity 1 mL') && !mTxt.includes('1 mL 1 mL'),
        mTxt);

      const [projDl] = await Promise.all([
        p.waitForEvent('download', {timeout: 10000}),
        p.click('#projSave'),
      ]);
      const proj = JSON.parse(fs.readFileSync(await projDl.path(), 'utf8'));
      const run = (proj.runs || [])[0];
      T.check('imported run exists in exported project JSON', !!run);
      if (run) {
        T.check('run.time is finite and run.timeStr is non-empty',
          Number.isFinite(run.time) && Boolean(run.timeStr),
          `time=${run.time}, timeStr=${JSON.stringify(run.timeStr)}`);
        T.check('run.path is 5 and run.pathFromFile is true',
          Number(run.path) === 5 && run.pathFromFile === true,
          `path=${JSON.stringify(run.path)}, pathFromFile=${run.pathFromFile}`);
        T.check('run.fracEnd is finite and positive',
          Number.isFinite(run.fracEnd) && run.fracEnd > 0,
          `fracEnd=${run.fracEnd}`);
        T.check('run.colLog is Ni affinity 1 mL',
          run.colLog === 'Ni affinity 1 mL',
          `colLog=${JSON.stringify(run.colLog)}`);
      }
      T.check('no page errors during 5 mm export and import', errs.length === 0, errs.join('; '));
    } finally {
      await close();
      fs.rmSync(tmpDir, {recursive: true, force: true});
    }
  });

  await T.t('Export for the Bench emits Waste across mid-run collection gaps so pre-gap fractions keep exact bounds', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    p.on('dialog', d => d.accept());
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppb-inst-gap-'));
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      await p.locator('#modules [data-mod="method"]').click();
      await p.waitForSelector('#m-method.i-on');

      await p.locator('#mPhases .phase', {hasText: 'Column Wash'}).click();
      await p.locator('#lib .tile button', {hasText: 'CIP / Strip'}).first().click();
      await p.click('#insertPhase');
      await p.click('#mSave');
      await p.click('#mRunNow');
      await p.waitForSelector('#m-control.i-on');

      await p.selectOption('#ctlSpeed', '0');
      await p.click('#btnRun');
      await p.waitForSelector('dialog#startProtocol[open]');
      await p.locator('dialog#startProtocol button', {hasText: /^Start$/}).click();
      await p.waitForFunction(
        () => !document.querySelector('dialog#startProtocol[open]') &&
              (document.querySelector('#sbState')?.textContent || '').trim() === 'Run complete',
        null, {timeout: 10000}
      );

      const [dl] = await Promise.all([
        p.waitForEvent('download', {timeout: 10000}),
        p.click('#exportBench'),
      ]);
      const gapCsvPath = path.join(tmpDir, dl.suggestedFilename() || 'imac-gap.csv');
      await dl.saveAs(gapCsvPath);

      await p.click('#instrumentHome');
      await p.waitForSelector('#home:not([hidden])');
      const h = H(p);
      await h.newProject('Export gap fidelity');
      await h.addRun(gapCsvPath);

      await h.pool('1.C.6');
      const gapMethods = await readMethodsText(p, h);
      await p.locator('#tl [data-step^="run:"]').first().click();
      await h.wait(200);
      const gapMeta = await p.locator('.trace.run.sel .meta').first().innerText();
      T.check('pre-gap fraction 1.C.6 does not stretch across uncollected CIP gap',
        !/more than 1\.5 times the median fraction width/i.test(gapMeta),
        gapMeta);
      T.check('pooled pre-gap fraction reports 1.0 mL volume rather than 6.0 mL',
        /\(1\.0 mL\)\s+were pooled/.test(gapMethods) && !/\(6\.0 mL\)/.test(gapMethods),
        gapMethods);

      const [projDl] = await Promise.all([
        p.waitForEvent('download', {timeout: 10000}),
        p.click('#projSave'),
      ]);
      const proj = JSON.parse(fs.readFileSync(await projDl.path(), 'utf8'));
      const run = (proj.runs || [])[0];
      T.check('run.fracs records Waste boundary at start of mid-run collection gap',
        Array.isArray(run?.fracs) && run.fracs.some(f => f.label === 'Waste' && Math.abs(f.x - 35) < 0.01),
        JSON.stringify(run?.fracs?.slice(28, 33)));
      T.check('no page errors during mid-run gap export and import', errs.length === 0, errs.join('; '));
    } finally {
      await close();
      fs.rmSync(tmpDir, {recursive: true, force: true});
    }
  });

  T.done();
})();
