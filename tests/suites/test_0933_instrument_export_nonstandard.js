// quick: ^instrument: (export|control|state)$
// quick: ^parsing: ÄKTA / UNICORN$
const fs = require('fs');
const os = require('os');
const path = require('path');
const {open, suite, H} = require('../lib/harness');

function unquote(s) {
  const t = (s || '').trim();
  return t.startsWith('"') && t.endsWith('"') ? t.slice(1, -1).replace(/""/g, '"') : t;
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

async function readDisplayedVolume(p) {
  return p.evaluate(() => {
    const cell = [...document.querySelectorAll('#ctlRead .ro')]
      .find(el => (el.querySelector('.i-k')?.textContent || '').trim() === 'Volume');
    const v = parseFloat(cell?.querySelector('.v')?.textContent || '');
    return Number.isFinite(v) ? v : NaN;
  });
}

async function waitVolumeAtLeast(p, minVol) {
  await p.waitForFunction(min => {
    const cell = [...document.querySelectorAll('#ctlRead .ro')]
      .find(el => (el.querySelector('.i-k')?.textContent || '').trim() === 'Volume');
    const v = parseFloat(cell?.querySelector('.v')?.textContent || '');
    return Number.isFinite(v) && v >= min;
  }, minVol, {timeout: 10000});
}

(async () => {
  const T = suite('test_0933_instrument_export_nonstandard');

  await T.t('Manual run ended while paused at 0.00 mL (1 sample) disables Export for the Bench in toolbar and Saved results', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      await p.click('#btnManual');
      await p.waitForSelector('dialog#manualStart[open]');
      await p.locator('dialog#manualStart button', {hasText: /^Start paused$/}).click();
      await p.waitForFunction(
        () => !document.querySelector('dialog#manualStart[open]') &&
              (document.querySelector('#sbState')?.textContent || '').trim() === 'Pause',
        null, {timeout: 10000}
      );

      const pts = ((await p.locator('#points').textContent()) || '').trim();
      const vol0 = await readDisplayedVolume(p);
      T.check('Manual run starts paused at 0.00 mL with 1 sample',
        pts === '1 samples' && vol0 === 0,
        `points=${JSON.stringify(pts)}, vol=${vol0}`);

      p.once('dialog', d => d.accept());
      await p.click('#btnEnd');
      await p.waitForFunction(
        () => (document.querySelector('#sbState')?.textContent || '').trim() === 'Ended early',
        null, {timeout: 10000}
      );

      const toastText = ((await p.locator('#instrument .i-toast').textContent()) || '').trim();
      const toolbarExportDisabled = await p.locator('#exportBench').isDisabled();
      T.check('#exportBench stays disabled after 1-sample manual run ends early',
        toolbarExportDisabled,
        `disabled=${toolbarExportDisabled}`);
      T.check('early-end toast omits Export for the Bench prompt on 1-sample run',
        toastText === 'Run ended early.' && !toastText.includes('Export for the Bench'),
        JSON.stringify(toastText));

      await p.click('#linkedHistory');
      await p.waitForSelector('dialog#linkedResults[open]');
      const rowExportBtn = p.locator('dialog#linkedResults tbody tr button', {hasText: /^Export for the Bench$/});
      const rowBtnCount = await rowExportBtn.count();
      const rowExportDisabled = rowBtnCount === 1 && await rowExportBtn.isDisabled();
      T.check('Saved results row Export for the Bench button is disabled for 1-sample result',
        rowExportDisabled,
        `count=${rowBtnCount}, disabled=${rowExportDisabled}`);

      T.check('no page errors during 1-sample manual run guard check', errs.length === 0, errs.join('; '));
    } finally {
      await close();
    }
  });

  await T.t('Manual run on SEC Wide 10/300 with manual Direct inject exports Injection event and sets run.injX in Bench', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppb-inst-maninj-'));
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      await p.click('#btnManual');
      await p.waitForSelector('dialog#manualStart[open]');
      await p.selectOption('dialog#manualStart #manualColumn', {label: 'SEC Wide 10/300'});
      await p.selectOption('dialog#manualStart #manualSpeed', '300');
      await p.fill('dialog#manualStart #manualVolume', '30');
      await p.locator('dialog#manualStart button', {hasText: /^Start paused$/}).click();
      await p.waitForFunction(
        () => !document.querySelector('dialog#manualStart[open]') &&
              (document.querySelector('#sbState')?.textContent || '').trim() === 'Pause',
        null, {timeout: 10000}
      );

      await p.click('#btnContinue');
      await waitVolumeAtLeast(p, 1.5);
      await p.click('#btnPause');
      await p.waitForFunction(
        () => (document.querySelector('#sbState')?.textContent || '').trim() === 'Pause',
        null, {timeout: 10000}
      );

      const injVol = await readDisplayedVolume(p);
      T.check('Manual run paused past 1.0 mL before Direct inject',
        Number.isFinite(injVol) && injVol > 1.0,
        `injVol=${injVol}`);

      await p.click('#btnManual');
      await p.waitForSelector('dialog#instructions[open]');
      await p.selectOption('dialog#instructions #mi', {label: 'Injection valve'});
      await p.selectOption('dialog#instructions #mv', {label: 'Direct inject'});
      await p.fill('dialog#instructions #valveVol', '0.5');
      await p.locator('dialog#instructions button', {hasText: /^Execute$/}).click();
      await p.waitForSelector('dialog#instructions[open]', {state: 'detached'});

      await p.click('#btnContinue');
      await waitVolumeAtLeast(p, injVol + 2.0);
      p.once('dialog', d => d.accept());
      await p.click('#btnEnd');
      await p.waitForFunction(
        () => (document.querySelector('#sbState')?.textContent || '').trim() === 'Ended early',
        null, {timeout: 10000}
      );

      const [dl] = await Promise.all([
        p.waitForEvent('download', {timeout: 10000}),
        p.click('#exportBench'),
      ]);
      const csvPath = path.join(tmpDir, dl.suggestedFilename() || 'manual-sec.csv');
      await dl.saveAs(csvPath);

      const raw = fs.readFileSync(csvPath, 'utf8');
      const lines = raw.split(/\r\n|\n|\r/);
      const names = (lines[1] || '').split('\t').map(unquote);
      const injCol = names.indexOf('Injection');
      const injVols = [];
      for (let i = 3; i < lines.length; i++) {
        if (!lines[i]) break;
        const cells = lines[i].split('\t').map(unquote);
        if (injCol >= 0 && cells[injCol + 1]) {
          const v = parseFloat(cells[injCol]);
          if (Number.isFinite(v)) injVols.push(v);
        }
      }
      T.check('Manual run CSV contains single Injection event matching manual Direct inject volume',
        injVols.length === 1 && Math.abs(injVols[0] - injVol) <= 0.01,
        `injVols=${JSON.stringify(injVols)}, expected=${injVol}`);

      await p.click('#instrumentHome');
      await p.waitForSelector('#home:not([hidden])');
      const h = H(p);
      await h.newProject('Manual SEC injection');
      await h.addRun(csvPath);

      const [projDl] = await Promise.all([
        p.waitForEvent('download', {timeout: 10000}),
        p.click('#projSave'),
      ]);
      const proj = JSON.parse(fs.readFileSync(await projDl.path(), 'utf8'));
      const run = (proj.runs || [])[0];
      T.check('Bench imports Manual SEC run with run.injX matching manual Direct inject volume',
        !!run && typeof run.injX === 'number' && run.injX > 1.0 && Math.abs(run.injX - injVol) <= 0.01,
        `injX=${run?.injX}, injShift=${run?.injShift}, expected=${injVol}`);

      T.check('no page errors during manual valve injection export and import', errs.length === 0, errs.join('; '));
    } finally {
      await close();
      fs.rmSync(tmpDir, {recursive: true, force: true});
    }
  });

  await T.t('Legacy cpb.v150 result without data.FL exports from Saved results and imports into Bench with UV curve and flowAuto', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppb-inst-nofl-'));
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');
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

      await p.click('#instrumentHome');
      await p.waitForSelector('#home:not([hidden])');

      const seeded = await p.evaluate(() => {
        const raw = localStorage.getItem('ppb-instrument.v1');
        if (!raw) return false;
        const db = JSON.parse(raw);
        if (!Array.isArray(db.results) || !db.results[0]?.data) return false;
        delete db.results[0].data.FL;
        localStorage.removeItem('ppb-instrument.v1');
        localStorage.setItem('cpb.v150', JSON.stringify(db));
        return !('FL' in db.results[0].data) && localStorage.getItem('ppb-instrument.v1') === null;
      });
      T.check('seeded cpb.v150 result without data.FL before entering #instrument', seeded);
      if (!seeded) return;

      await p.reload();
      await p.waitForSelector('#home:not([hidden])');
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      const unreadCount = await p.locator('#unreadNotice').count();
      const histText = ((await p.locator('#linkedHistory').textContent()) || '').trim();
      T.check('cpb.v150 database without data.FL carries over cleanly with Saved results (1)',
        unreadCount === 0 && histText === 'Saved results (1)',
        `unread=${unreadCount}, hist=${JSON.stringify(histText)}`);

      await p.click('#linkedHistory');
      await p.waitForSelector('dialog#linkedResults[open]');
      const [dl] = await Promise.all([
        p.waitForEvent('download', {timeout: 10000}),
        p.locator('dialog#linkedResults tbody tr button', {hasText: /^Export for the Bench$/}).click(),
      ]);
      const csvPath = path.join(tmpDir, dl.suggestedFilename() || 'legacy-nofl.csv');
      await dl.saveAs(csvPath);

      await p.locator('dialog#linkedResults .dfoot button', {hasText: /^Close$/}).click();
      await p.waitForSelector('dialog#linkedResults[open]', {state: 'detached'});

      await p.click('#instrumentHome');
      await p.waitForSelector('#home:not([hidden])');
      const h = H(p);
      await h.newProject('Legacy FL fallback');
      await h.addRun(csvPath);

      const runCardCount = await p.locator('#list .trace.run').count();
      let run = null;
      if (runCardCount > 0) {
        const [projDl] = await Promise.all([
          p.waitForEvent('download', {timeout: 10000}),
          p.click('#projSave'),
        ]);
        const proj = JSON.parse(fs.readFileSync(await projDl.path(), 'utf8'));
        run = (proj.runs || [])[0] || null;
      }
      const uvLen = run?.uvs?.[0]?.xs?.length || 0;
      const flowAuto = run?.flowAuto;
      T.check('legacy result without data.FL imports UV curve (>100 points) and scalar flowAuto (~1 mL/min)',
        !!run && uvLen > 100 && typeof flowAuto === 'number' && Math.abs(flowAuto - 1) <= 0.01,
        `runCards=${runCardCount}, hasRun=${!!run}, uvLen=${uvLen}, flowAuto=${flowAuto}`);

      T.check('no page errors during legacy data.FL fallback export and import', errs.length === 0, errs.join('; '));
    } finally {
      await close();
      fs.rmSync(tmpDir, {recursive: true, force: true});
    }
  });

  T.done();
})();
