// quick: ^(projects: a project per purification|instrument: (state|control))$
const {open, H, suite} = require('../lib/harness');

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
  const T = suite('test_0780_quota_and_result_cap');

  await T.t('25 instant runs cap persisted ppb-instrument.v1 below 4 MB and keep saving locally', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(15000);
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');
      await selectImac(p);
      await p.selectOption('#ctlSpeed', '0');

      const totalRuns = 25;
      for (let i = 1; i <= totalRuns; i++) {
        await p.click('#btnRun');
        await p.waitForSelector('dialog#startProtocol[open]');
        await p.fill('dialog#startProtocol #resultName', `CapRun ${String(i).padStart(2, '0')}`);
        await p.locator('dialog#startProtocol button', {hasText: /^Start$/}).click();
        await p.waitForFunction(
          () => !document.querySelector('dialog#startProtocol[open]') &&
                (document.querySelector('#sbState')?.textContent || '').trim() === 'Run complete',
          null, {timeout: 15000}
        );
      }

      const info = await p.evaluate(() => {
        const raw = localStorage.getItem('ppb-instrument.v1') || '';
        let count = -1;
        try { count = JSON.parse(raw).results.length; } catch (e) {}
        return {
          len: raw.length,
          count,
          logTitle: (document.querySelector('#logTitle')?.textContent || '').trim(),
          exportDisabled: !!document.querySelector('#exportBench')?.disabled,
          histText: (document.querySelector('#linkedHistory')?.textContent || '').trim()
        };
      });

      T.check('ppb-instrument.v1 length stays below 4,000,000 chars after 25 runs',
        info.len > 0 && info.len < 4000000,
        `len=${info.len}`);
      T.check('persisted results count is capped at 20',
        info.count > 0 && info.count <= 20,
        `count=${info.count}`);
      T.check('#logTitle continues reporting saved locally after 25 runs',
        info.logTitle === 'Run log · saved locally',
        `logTitle=${JSON.stringify(info.logTitle)}`);
      T.check('latest run remains exportable via #exportBench',
        !info.exportDisabled,
        `exportDisabled=${info.exportDisabled}`);

      // Verify Saved results dialog shows eviction status note
      await p.click('#linkedHistory');
      await p.waitForSelector('dialog#linkedResults[open]');
      const noteText = await p.evaluate(() =>
        (document.querySelector('dialog#linkedResults [role="status"]')?.textContent || '').trim()
      );
      T.check('Saved results shows a status note when oldest results were evicted',
        /removed from saved history/i.test(noteText),
        JSON.stringify(noteText));
      await p.locator('dialog#linkedResults .dfoot button', {hasText: /^Close$/}).click();
      await p.waitForSelector('dialog#linkedResults[open]', {state: 'detached'});

      T.check('no page errors during 25 instant runs',
        errs.length === 0,
        errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('writePending surfaces a non-empty .err warning in #saveState when localStorage is full', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await h.newProject('Quota Backup Test');
      await p.waitForTimeout(2500);

      // Clear #saveState and fill localStorage until near/at quota with dummy keys
      const filled = await p.evaluate(() => {
        const el = document.querySelector('#saveState');
        if (el) { el.textContent = ''; el.classList.remove('err'); }
        const chunk = 'x'.repeat(100000);
        let i = 0;
        let hitQuota = false;
        while (i < 200) {
          try {
            localStorage.setItem(`__ppb_quota_pad_${i}`, chunk);
            i++;
          } catch (e) {
            hitQuota = true;
            break;
          }
        }
        // Top off remaining space with smaller chunks so even a small backup throws
        let small = 'y'.repeat(1000);
        while (small.length >= 16) {
          try {
            localStorage.setItem(`__ppb_quota_pad_${i++}`, small);
          } catch (e) {
            hitQuota = true;
            small = small.slice(0, Math.floor(small.length / 2));
          }
        }
        return {hitQuota, keys: i};
      });

      T.check('dummy keys filled localStorage to quota', filled.hitQuota, JSON.stringify(filled));

      // Edit a field in the Bench project before the 2500 ms IndexedDB flush completes
      await p.click('#projSettingsSum');
      await p.fill('#projName', 'Quota Backup Edited');
      await p.dispatchEvent('#projName', 'input');

      // Fire beforeunload to trigger writePending() synchronously without flushing IndexedDB
      const saveStateInfo = await p.evaluate(() => {
        window.dispatchEvent(new Event('beforeunload', {cancelable: true}));
        const el = document.querySelector('#saveState');
        return {
          text: el ? el.textContent.trim() : '',
          hasErr: !!(el && el.classList.contains('err'))
        };
      });

      T.check('#saveState displays a non-empty .err warning when crash-backup fails quota',
        saveStateInfo.text.length > 0 && saveStateInfo.hasErr && /crash-backup|full|export/i.test(saveStateInfo.text),
        JSON.stringify(saveStateInfo));

      // Clean up dummy keys
      await p.evaluate(() => {
        for (const k of Object.keys(localStorage)) {
          if (k.startsWith('__ppb_quota_pad_')) localStorage.removeItem(k);
        }
      });

      T.check('no unexpected page errors during quota test',
        !errs.filter(e => !/quota/i.test(e)).length,
        errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
  process.exit(0);
})();
