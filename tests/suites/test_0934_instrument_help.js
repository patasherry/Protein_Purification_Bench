// quick: ^instrument: control$
// quick: ^instrument: export$
const fs = require('fs');
const os = require('os');
const path = require('path');
const {open, suite} = require('../lib/harness');

function splitTsvLine(line) {
  const out = [];
  let cur = '';
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) {
      if (ch === '"') {
        if (line[i + 1] === '"') { cur += '"'; i++; }
        else inQ = false;
      } else {
        cur += ch;
      }
    } else if (ch === '"' && cur === '') {
      inQ = true;
    } else if (ch === '\t') {
      out.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function parseElutionMaxUv(csvText) {
  const lines = csvText.split(/\r\n|\n|\r/);
  const names = splitTsvLine(lines[1] || '').map(s => s.trim());
  const uvCol = names.findIndex(h => h.startsWith('UV '));
  const logCol = names.indexOf('Run Log');
  let elutVol = NaN;
  const rows = [];
  for (let i = 3; i < lines.length; i++) {
    if (!lines[i]) continue;
    const cells = splitTsvLine(lines[i]);
    rows.push(cells);
    if (logCol >= 0 && !Number.isFinite(elutVol)) {
      const ev = (cells[logCol + 1] || '').trim();
      if (ev === 'Phase Elution - gradient') {
        const v = parseFloat(cells[logCol]);
        if (Number.isFinite(v)) elutVol = v;
      }
    }
  }
  let maxUv = -Infinity;
  if (uvCol >= 0 && Number.isFinite(elutVol)) {
    for (const cells of rows) {
      const v = parseFloat(cells[uvCol]);
      const uv = parseFloat(cells[uvCol + 1]);
      if (Number.isFinite(v) && Number.isFinite(uv) && v >= elutVol && uv > maxUv) {
        maxUv = uv;
      }
    }
  }
  return {uvCol, logCol, elutVol, maxUv: maxUv === -Infinity ? NaN : maxUv};
}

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

async function runImacAndExport(p, tmpDir, name) {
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
  const csvPath = path.join(tmpDir, name + '.csv');
  await dl.saveAs(csvPath);
  return parseElutionMaxUv(fs.readFileSync(csvPath, 'utf8'));
}

(async () => {
  const T = suite('test_0934_instrument_help');

  await T.t('help text matches engine behavior for sample volume and loop injection', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppb-inst-help-'));
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      // Help text check
      await p.click('#helpDesk');
      await p.waitForSelector('dialog#helpWindow[open]');
      const helpText = await p.locator('dialog#helpWindow').textContent() || '';
      T.check('help text removes false sample-volume and loop claims and states that sample volume sets protein mass',
        !helpText.includes('does not change how much material reaches the column') &&
        !helpText.includes('give exactly the same run') &&
        helpText.includes('The sample volume sets how much protein reaches the column'),
        helpText.slice(0, 400));
      await p.locator('dialog#helpWindow button', {hasText: /^Close$/}).click();
      await p.waitForSelector('dialog#helpWindow[open]', {state: 'detached'});

      // Sample volume 10 mL (pump)
      await p.locator('#modules [data-mod="method"]').click();
      await p.waitForSelector('#m-method.i-on');
      await p.locator('#mPhases button', {hasText: 'Sample Application'}).click();
      const sv10 = p.locator('#mParams [data-field="sampleVol"]');
      await sv10.fill('10');
      await sv10.dispatchEvent('change');
      await p.click('#mSave');
      const r10 = await runImacAndExport(p, tmpDir, 'imac-10ml');

      // Sample volume 5 mL (pump)
      await p.locator('#modules [data-mod="method"]').click();
      await p.waitForSelector('#m-method.i-on');
      await p.locator('#mPhases button', {hasText: 'Sample Application'}).click();
      const sv5 = p.locator('#mParams [data-field="sampleVol"]');
      await sv5.fill('5');
      await sv5.dispatchEvent('change');
      await p.click('#mSave');
      const r5 = await runImacAndExport(p, tmpDir, 'imac-5ml-pump');

      T.check('5 mL elution max UV is below 0.8x the 10 mL elution max UV',
        Number.isFinite(r10.maxUv) && Number.isFinite(r5.maxUv) &&
        r10.maxUv > 0 && r5.maxUv < 0.8 * r10.maxUv,
        `max10=${r10.maxUv} (elutVol=${r10.elutVol}), max5=${r5.maxUv} (elutVol=${r5.elutVol}), ratio=${r5.maxUv / r10.maxUv}`);

      // Loop injection: 5 mL sample, 5 mL loop, 5 mL emptyLoop
      await p.locator('#modules [data-mod="method"]').click();
      await p.waitForSelector('#m-method.i-on');
      await p.locator('#mPhases button', {hasText: 'Sample Application'}).click();
      await p.selectOption('#mParams [data-field="mode"]', 'loop');
      await p.selectOption('#mParams [data-field="loopSize"]', '5');
      const svLoop = p.locator('#mParams [data-field="sampleVol"]');
      await svLoop.fill('5');
      await svLoop.dispatchEvent('change');
      const elLoop = p.locator('#mParams [data-field="emptyLoop"]');
      await elLoop.fill('5');
      await elLoop.dispatchEvent('change');
      await p.click('#mSave');
      const rLoop = await runImacAndExport(p, tmpDir, 'imac-5ml-loop');

      const relDiff = Math.abs(rLoop.maxUv - r5.maxUv) / Math.abs(r5.maxUv);
      T.check('5 mL loop run (emptyLoop=5) matches 5 mL pump elution max UV within 2%',
        Number.isFinite(rLoop.maxUv) && Number.isFinite(r5.maxUv) &&
        r5.maxUv > 0 && relDiff <= 0.02,
        `maxLoop=${rLoop.maxUv} (elutVol=${rLoop.elutVol}), max5=${r5.maxUv}, relDiff=${relDiff}`);

      T.check('no page errors during help and simulation checks', errs.length === 0, errs.join('; '));
    } finally {
      await close();
      fs.rmSync(tmpDir, {recursive: true, force: true});
    }
  });

  T.done();
})();
