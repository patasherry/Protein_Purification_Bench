// quick: ^projects: a project per purification, saved with the page \(db \+ assets\) or in this browser$
const {open, H, suite, src, fs, path, RES} = require('../lib/harness');

function zipEntryNames(buf) {
  const names = [];
  let pos = 0;
  while (pos + 30 <= buf.length && buf.readUInt32LE(pos) === 0x04034b50) {
    const sz = buf.readUInt32LE(pos + 18);
    const nlen = buf.readUInt16LE(pos + 26);
    const elen = buf.readUInt16LE(pos + 28);
    names.push(buf.subarray(pos + 30, pos + 30 + nlen).toString('utf8'));
    pos += 30 + nlen + elen + sz;
  }
  return names;
}

(async () => {
  const T = suite('test_0780_inactive_prep_refs');

  await T.t('inactive-prep-refs-and-rawzip-duplicates', async () => {
    const {p, errs, close} = await open({cloud: true}), h = H(p);
    const tmpBase = path.join(RES, `tmp-2444-${process.pid}-${Date.now()}`);
    const runFiles = [];
    try {
      const hisBytes = fs.readFileSync(src('his'));
      for (let i = 1; i <= 3; i++) {
        const dir = path.join(tmpBase, String(i));
        fs.mkdirSync(dir, {recursive: true});
        const fp = path.join(dir, 'run.csv');
        fs.writeFileSync(fp, hisBytes);
        const ts = 1700000000 + i;
        fs.utimesSync(fp, ts, ts);
        runFiles.push(fp);
      }

      const clearSaveState = async () => {
        await p.waitForFunction(() => {
          const el = document.querySelector('#saveState');
          return !el || !/Saving/.test(el.textContent || '');
        }, null, {timeout: 15000});
        await p.evaluate(() => {
          const el = document.querySelector('#saveState');
          if (el) el.textContent = '';
        });
      };

      const waitSaved = async () => {
        await p.waitForFunction(() => {
          const el = document.querySelector('#saveState');
          return !!(el && el.textContent.trim() === 'Saved');
        }, null, {timeout: 15000});
      };

      await h.newProject('Prep 001');
      await waitSaved();

      await clearSaveState();
      await h.addRun(runFiles);

      if (!(await p.locator('#rawList [data-rawzip="1"]').isVisible())) {
        await p.click('#rawSum');
      }
      const [zipDl] = await Promise.all([
        p.waitForEvent('download', {timeout: 10000}),
        p.click('#rawList [data-rawzip="1"]')
      ]);
      const zipBuf = fs.readFileSync(await zipDl.path());
      const entryNames = zipEntryNames(zipBuf);
      T.check(
        'rawzip-3rd-duplicate-suffix',
        JSON.stringify(entryNames) === JSON.stringify(['run.csv', 'run_2.csv', 'run_3.csv']),
        `ZIP entries: ${JSON.stringify(entryNames)}`
      );

      await waitSaved();

      await p.click('#openDirBtn');
      await p.locator('#projExplorerModal').waitFor({state: 'visible', timeout: 5000});
      await p.click('#dirNewPrep');
      await p.locator('#dirPromptInput').waitFor({state: 'visible', timeout: 5000});
      await p.fill('#dirPromptInput', 'Prep 002');
      await p.click('#dirPromptConfirm');
      await p.locator('#dirContent [data-dir-name="Prep 002"]').waitFor({state: 'visible', timeout: 5000});
      await p.click('#projExplorerClose');
      await p.locator('#projExplorerModal').waitFor({state: 'hidden', timeout: 5000});

      const switcher = p.locator('#projDirCrumbs .crumb-prep-sel');
      await switcher.waitFor({state: 'visible', timeout: 5000});
      await clearSaveState();
      await switcher.selectOption({label: 'Prep 002'});
      await waitSaved();

      await clearSaveState();
      await switcher.selectOption({label: 'Prep 001'});
      await waitSaved();

      await p.reload();
      const card = p.locator('#projList [data-pid]').first();
      await card.waitFor({state: 'visible', timeout: 10000});
      await card.click();
      await p.waitForFunction(() => {
        const el = document.querySelector('#saveState');
        return document.body.classList.contains('proj') && !!(el && el.textContent.trim());
      }, null, {timeout: 10000});

      const tl = await h.timeline();
      const hasRuns = tl.some(x => x.k.startsWith('run:'));
      const saveStateText = await p.$eval('#saveState', el => el.textContent.trim());
      T.check(
        'inactive-prep-refs-retained',
        hasRuns === true && saveStateText === 'Saved' && !/did not load/i.test(saveStateText),
        `hasRuns=${hasRuns} timeline=${JSON.stringify(tl.map(x => x.k))} saveState="${saveStateText}"`
      );
      T.check('no-page-errors', !errs.length, errs.join(' | '));
    } finally {
      try { fs.rmSync(tmpBase, {recursive: true, force: true}); } catch (_) {}
      await close();
    }
  });

  T.done();
})();
