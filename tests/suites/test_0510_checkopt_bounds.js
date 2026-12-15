// quick: ^UI: settings, undo and sliders$
const {open, H, suite} = require('../lib/harness');
const fs = require('fs');

(async () => {
  const T = suite('test_0510_checkopt_bounds');

  await T.t('reject_blank_negative_and_ceiling_on_import', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      const proj = {
        app: 'Protein Purification Bench',
        version: 1,
        schemaVersion: 1,
        name: 'Bounds Check',
        prep: {name: 'Bounds Check'},
        runs: [],
        opt: {w: '', wfGelH: -5, gelScale: 1e6}
      };
      await p.setInputFiles('#projFile', {
        name: 'bounds_check_project.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(proj))
      });
      await p.waitForFunction(() => document.body.classList.contains('proj'), null, {timeout: 10000});
      await h.wait(300);

      const toasts = await h.toasts();
      const vals = await p.evaluate(() => ({
        w: document.getElementById('o-w').value,
        gelScale: document.getElementById('o-gelScale').value
      }));
      const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('#projSave')]);
      const exported = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));

      T.check(
        'resets_blank_negative_and_ceiling_with_toast',
        vals.w === '3.5' &&
          vals.gelScale === '100' &&
          exported.opt.wfGelH === 1.3 &&
          toasts.some(t => /3 saved settings were not usable/.test(t)) &&
          !errs.length,
        JSON.stringify({vals, wfGelH: exported.opt && exported.opt.wfGelH, toasts, errs})
      );
    } finally {
      await close();
    }
  });

  await T.t('range_layout_ceilings_and_optional_blanks_preserved', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      const proj = {
        app: 'Protein Purification Bench',
        version: 1,
        schemaVersion: 1,
        name: 'Ceilings And Blanks',
        prep: {name: 'Ceilings And Blanks'},
        runs: [],
        opt: {
          laneAlpha: 5,
          poolAlpha: 5,
          zoomInsetSize: 5,
          panelW: 9000,
          eps: '',
          sbValue: '',
          xmin: '',
          ymin: -25,
          zoomInsetX: null,
          futureSettingFromNewerApp: 'keep_me'
        }
      };
      await p.setInputFiles('#projFile', {
        name: 'ceilings_blanks_project.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(proj))
      });
      await p.waitForFunction(() => document.body.classList.contains('proj'), null, {timeout: 10000});
      await h.wait(300);

      const toasts = await h.toasts();
      const vals = await p.evaluate(() => ({
        laneAlpha: document.getElementById('o-laneAlpha').value,
        poolAlpha: document.getElementById('o-poolAlpha').value,
        zoomInsetSize: document.getElementById('o-zoomInsetSize').value,
        eps: document.getElementById('o-eps').value,
        sbValue: document.getElementById('o-sbValue').value
      }));
      const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('#projSave')]);
      const exported = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));

      T.check(
        'enforces_sane_max_and_preserves_blanks_and_unknown_keys',
        vals.laneAlpha === '0.55' &&
          vals.poolAlpha === '0.3' &&
          vals.zoomInsetSize === '0.4' &&
          vals.eps === '' &&
          vals.sbValue === '' &&
          exported.opt.futureSettingFromNewerApp === 'keep_me' &&
          toasts.some(t => /4 saved settings were not usable/.test(t)) &&
          !errs.length,
        JSON.stringify({vals, future: exported.opt && exported.opt.futureSettingFromNewerApp, toasts, errs})
      );
    } finally {
      await close();
    }
  });

  T.done();
})();
