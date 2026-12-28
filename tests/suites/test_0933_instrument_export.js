// quick: ^instrument: (export|control)$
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

(async () => {
  const T = suite('test_0933_instrument_export');

  await T.t('Export for the Bench produces a UNICORN-style CSV that loads into a Bench project', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppb-inst-exp-'));
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');
      await selectImac(p);

      const btn = p.locator('#exportBench');
      const hasBtn = (await btn.count()) > 0;
      T.check('#exportBench exists and starts disabled before a run',
        hasBtn && await btn.isDisabled(),
        `count=${await btn.count()}`);
      if (!hasBtn) return;

      await p.selectOption('#ctlSpeed', '0');
      await p.click('#btnRun');
      await p.waitForSelector('dialog#startProtocol[open]');
      await p.locator('dialog#startProtocol button', {hasText: /^Start$/}).click();
      await p.waitForFunction(
        () => (document.querySelector('#sbState')?.textContent || '').trim() === 'Run complete',
        null, {timeout: 10000}
      );

      T.check('#exportBench is enabled after run completes', !(await btn.isDisabled()));

      const [dl] = await Promise.all([
        p.waitForEvent('download', {timeout: 10000}),
        btn.click(),
      ]);
      const csvPath = path.join(tmpDir, dl.suggestedFilename() || 'imac-export.csv');
      await dl.saveAs(csvPath);
      const raw = fs.readFileSync(csvPath, 'utf8');
      const lines = raw.split(/\r\n|\n|\r/);
      const names = (lines[1] || '').split('\t').map(unquote);
      const fracCol = names.indexOf('Fraction');
      const injCol = names.indexOf('Injection');
      T.check('CSV header includes Fraction and Injection event pairs',
        fracCol >= 0 && injCol >= 0,
        `fracCol=${fracCol}, injCol=${injCol}`);

      let F = 0;
      const injVols = [];
      for (let i = 3; i < lines.length; i++) {
        if (!lines[i]) break;
        const cells = lines[i].split('\t').map(unquote);
        if (fracCol >= 0 && cells[fracCol + 1]) F++;
        if (injCol >= 0 && cells[injCol + 1]) {
          const v = parseFloat(cells[injCol]);
          if (Number.isFinite(v)) injVols.push(v);
        }
      }
      const I = injVols.length === 1 ? injVols[0] : NaN;
      T.check('CSV contains fraction events (F > 0) and a single injection event (I)',
        F > 0 && injVols.length === 1 && Number.isFinite(I),
        `F=${F}, injVols=${JSON.stringify(injVols)}`);

      await p.click('#instrumentHome');
      await p.waitForSelector('#home:not([hidden])');
      const h = H(p);
      await h.newProject('Export check');
      await h.addRun(csvPath);

      const [projDl] = await Promise.all([
        p.waitForEvent('download', {timeout: 10000}),
        p.click('#projSave'),
      ]);
      const proj = JSON.parse(fs.readFileSync(await projDl.path(), 'utf8'));
      const run = (proj.runs || [])[0];
      T.check('exported project contains the imported run', !!run, `runs=${(proj.runs || []).length}`);
      if (!run) return;

      T.check('run.method is IMAC capture', run.method === 'IMAC capture', JSON.stringify(run.method));
      T.check('run.fracs.length matches F and F > 0',
        Array.isArray(run.fracs) && run.fracs.length === F && F > 0,
        `fracs=${run.fracs?.length}, F=${F}`);
      const phaseLabels = (run.phases || []).map(x => x.label);
      T.check('run.phases includes Elution - gradient',
        phaseLabels.includes('Elution - gradient'),
        JSON.stringify(phaseLabels));
      T.check('run.injX equals I within 0.01',
        typeof run.injX === 'number' && Math.abs(run.injX - I) <= 0.01,
        `injX=${run.injX}, I=${I}`);
      T.check('run.flowAuto is within 0.01 of 1',
        typeof run.flowAuto === 'number' && Math.abs(run.flowAuto - 1) <= 0.01,
        `flowAuto=${run.flowAuto}`);
      T.check('no page errors during export and import', errs.length === 0, errs.join('; '));
    } finally {
      await close();
      fs.rmSync(tmpDir, {recursive: true, force: true});
    }
  });

  T.done();
})();
