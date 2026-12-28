// quick: ^instrument: (structure|chart|control|method editor|admin)$
// quick: ^instrument: (state|shell)$
// quick: ^home$
// quick: ^UI: settings
// quick: ^quick fill:
const {open, suite} = require('../lib/harness');

function maxPathPairs(p) {
  return p.evaluate(() => {
    let best = 0;
    for (const path of document.querySelectorAll('#ctlChart svg path')) {
      const d = path.getAttribute('d') || '';
      const pairs = d.match(/-?\d+(?:\.\d+)?[ ,]-?\d+(?:\.\d+)?/g);
      if (pairs && pairs.length > best) best = pairs.length;
    }
    return best;
  });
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
  const T = suite('test_0930_instrument_run');

  await T.t('tabs, preview, instant run, method edit persistence, profiles, and integrity', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      // Tabs
      const tabs = await p.evaluate(() =>
        [...document.querySelectorAll('#modules [data-mod]')]
          .filter(b => !b.hidden && getComputedStyle(b).display !== 'none')
          .map(b => b.textContent.trim())
      );
      T.check('visible module tabs are Administration, Method Editor, System Control (no Evaluation)',
        JSON.stringify(tabs) === JSON.stringify(['Administration', 'Method Editor', 'System Control']) &&
        !tabs.includes('Evaluation'),
        JSON.stringify(tabs));

      // Preview
      const imacVal = await selectImac(p);
      const pts0 = (await p.locator('#points').textContent() || '').trim();
      T.check('IMAC capture preview reads 63.0 mL  /  63.0 min',
        imacVal != null && pts0 === '63.0 mL  /  63.0 min', JSON.stringify(pts0));

      // Run (Instant)
      await p.selectOption('#ctlSpeed', '0');
      await p.click('#btnRun');
      await p.waitForSelector('dialog#startProtocol[open]');
      await p.locator('dialog#startProtocol button', {hasText: /^Start$/}).click();
      await p.waitForFunction(
        () => (document.querySelector('#sbState')?.textContent || '').trim() === 'Run complete',
        null, {timeout: 10000}
      );
      const sbDone = (await p.locator('#sbState').textContent() || '').trim();
      const logText = await p.locator('#ctlLog').textContent() || '';
      const pairs = await maxPathPairs(p);
      T.check('instant IMAC run completes with log and >=100 SVG path pairs',
        sbDone === 'Run complete' && logText.includes('IMAC capture started on') && pairs >= 100,
        `sbState=${JSON.stringify(sbDone)}, hasLog=${logText.includes('IMAC capture started on')}, maxPairs=${pairs}`);

      // Edit
      await p.locator('#modules [data-mod="method"]').click();
      await p.waitForSelector('#m-method.i-on');
      await p.locator('#mPhases button', {hasText: 'Elution - gradient'}).click();
      const volInput = p.locator('#mParams [data-field="volume"]');
      const volBefore = await volInput.inputValue();
      T.check('Elution - gradient volume starts at 20', volBefore === '20', JSON.stringify(volBefore));

      await volInput.fill('5');
      await volInput.dispatchEvent('change');
      await p.click('#mSave');
      await p.locator('#modules [data-mod="control"]').click();
      await p.waitForSelector('#m-control.i-on');
      await selectImac(p);
      const pts1 = (await p.locator('#points').textContent() || '').trim();
      T.check('after saving 5 CV gradient, IMAC preview reads 48.0 mL  /  48.0 min',
        pts1 === '48.0 mL  /  48.0 min', JSON.stringify(pts1));

      await p.reload();
      await p.waitForSelector('#instrument:not([hidden])');
      await p.waitForSelector('#ctlMethod');
      await selectImac(p);
      const ptsReload = (await p.locator('#points').textContent() || '').trim();
      T.check('edited 48.0 mL  /  48.0 min persists across reload',
        ptsReload === '48.0 mL  /  48.0 min', JSON.stringify(ptsReload));

      // Profiles
      await p.locator('#modules [data-mod="admin"]').click();
      await p.waitForSelector('#m-admin.i-on');
      await p.locator('#admTabs [data-tab="prot"]').click();
      const newProtBtn = p.locator('#m-admin button', {hasText: 'New protein, properties typed in…'});
      const disabledAsStudent = await newProtBtn.isDisabled();
      T.check('New protein button disabled as Student', disabledAsStudent);

      await p.click('#btnSwitchUser');
      await p.waitForSelector('dialog[open] #suU');
      await p.selectOption('#suU', 'admin');
      await p.locator('dialog[open] button', {hasText: /^Log in$/}).click();
      const whoName = (await p.locator('#whoName').textContent() || '').trim();
      await p.locator('#modules [data-mod="admin"]').click();
      await p.locator('#admTabs [data-tab="prot"]').click();
      const enabledAsAdmin = !(await newProtBtn.isDisabled());
      T.check('Switch user to admin sets #whoName and enables New protein button',
        whoName === 'Lab administrator' && enabledAsAdmin,
        `whoName=${JSON.stringify(whoName)}, enabled=${enabledAsAdmin}`);

      // Integrity (after visiting all three tabs)
      const integrity = await p.evaluate(() => {
        const inst = document.querySelector('#instrument');
        const inside = [...inst.querySelectorAll('[id]')].map(e => e.id);
        const insideSet = new Set();
        const dupInside = [];
        for (const id of inside) {
          if (insideSet.has(id)) dupInside.push(id);
          else insideSet.add(id);
        }
        const outsideSet = new Set(
          [...document.querySelectorAll('[id]')]
            .filter(e => !inst.contains(e))
            .map(e => e.id)
        );
        const crossDups = [...insideSet].filter(id => outsideSet.has(id));
        const sel = document.querySelector('#instrumentApp select');
        const cs = sel ? getComputedStyle(sel) : null;
        return {
          dupInside,
          crossDups,
          minHeight: cs ? cs.minHeight : '',
          appearance: cs ? cs.appearance : '',
        };
      });
      T.check('no duplicate ids inside #instrument or shared with outside',
        integrity.dupInside.length === 0 && integrity.crossDups.length === 0,
        JSON.stringify({dupInside: integrity.dupInside, crossDups: integrity.crossDups}));
      T.check('#instrumentApp select has min-height 0px and appearance != none',
        integrity.minHeight === '0px' && integrity.appearance !== 'none' && integrity.appearance !== '',
        JSON.stringify({minHeight: integrity.minHeight, appearance: integrity.appearance}));

      T.check('no page errors in main flow', errs.length === 0, errs.join('; '));
    } finally {
      await close();
    }
  });

  await T.t('teardown pauses active run and stops chart growth while on home', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');
      await selectImac(p);
      await p.selectOption('#ctlSpeed', '300');
      await p.click('#btnRun');
      await p.waitForSelector('dialog#startProtocol[open]');
      await p.locator('dialog#startProtocol button', {hasText: /^Start$/}).click();
      await p.waitForTimeout(1000);

      await p.click('#instrumentHome');
      await p.waitForSelector('#home:not([hidden])');
      const pairsAfterLeave = await maxPathPairs(p);

      await p.waitForTimeout(2000);
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');
      const sbState = (await p.locator('#sbState').textContent() || '').trim();
      const pairsAfterReturn = await maxPathPairs(p);

      T.check('teardown pauses run and freezes chart points across home round-trip',
        sbState === 'Pause' && pairsAfterLeave > 0 && pairsAfterReturn === pairsAfterLeave,
        `sbState=${JSON.stringify(sbState)}, before=${pairsAfterLeave}, after=${pairsAfterReturn}`);
      T.check('no page errors in teardown flow', errs.length === 0, errs.join('; '));
    } finally {
      await close();
    }
  });

  await T.t('global key guards isolate F1, Ctrl+S, and ?', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(10000);
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');
      await p.locator('#modules [data-mod="method"]').click();
      await p.locator('#mPhases button', {hasText: 'Elution - gradient'}).click();
      const volInput = p.locator('#mParams [data-field="volume"]');
      await volInput.fill('7');
      await volInput.dispatchEvent('change');

      await p.click('#instrumentHome');
      await p.waitForSelector('#home:not([hidden])');
      const storedBefore = await p.evaluate(() => localStorage.getItem('ppb-instrument.v1'));

      await p.keyboard.press('F1');
      await p.keyboard.press('Control+s');
      await p.waitForTimeout(200);
      const openDlgCount = await p.locator('#instrument dialog[open]').count();
      const storedAfter = await p.evaluate(() => localStorage.getItem('ppb-instrument.v1'));
      T.check('F1 and Control+S on home do not open PB dialog or save method',
        openDlgCount === 0 && storedAfter === storedBefore,
        `openDlgCount=${openDlgCount}, storedChanged=${storedAfter !== storedBefore}`);

      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');
      await p.click('#instrumentApp #titlebar');
      await p.keyboard.press('?');
      await p.waitForTimeout(150);
      const keysOpen = await p.evaluate(() => !!document.querySelector('#keysModal[open]'));
      T.check('? inside instrument mode does not open #keysModal', !keysOpen, `keysOpen=${keysOpen}`);
      T.check('no page errors in keys flow', errs.length === 0, errs.join('; '));
    } finally {
      await close();
    }
  });

  await T.t('beforeunload fires only while in instrument mode', async () => {
    // Page 1: unsaved edit, then return home -> 0 dialogs on close
    let dialogsHome = 0;
    {
      const {p, close} = await open();
      p.setDefaultTimeout(10000);
      try {
        await p.click('#homeInstrument');
        await p.waitForSelector('#instrument:not([hidden])');
        await p.locator('#modules [data-mod="method"]').click();
        await p.locator('#mPhases button', {hasText: 'Elution - gradient'}).click();
        const volInput = p.locator('#mParams [data-field="volume"]');
        await volInput.fill('7');
        await volInput.dispatchEvent('change');
        await p.click('#instrumentHome');
        await p.waitForSelector('#home:not([hidden])');
        p.on('dialog', async d => { dialogsHome++; try { await d.dismiss(); } catch {} });
        await p.close({runBeforeUnload: true});
        await new Promise(r => setTimeout(r, 200));
      } finally {
        await close();
      }
    }
    T.check('beforeunload raises 0 dialogs after leaving instrument mode', dialogsHome === 0, `dialogs=${dialogsHome}`);

    // Page 2: unsaved edit, stay in instrument mode -> 1 dialog on close
    let dialogsInMode = 0;
    {
      const {p, close} = await open();
      p.setDefaultTimeout(10000);
      try {
        await p.click('#homeInstrument');
        await p.waitForSelector('#instrument:not([hidden])');
        await p.locator('#modules [data-mod="method"]').click();
        await p.locator('#mPhases button', {hasText: 'Elution - gradient'}).click();
        const volInput = p.locator('#mParams [data-field="volume"]');
        await volInput.fill('7');
        await volInput.dispatchEvent('change');
        const waitDlg = p.waitForEvent('dialog', {timeout: 3000}).then(async d => {
          dialogsInMode++;
          await d.dismiss();
        }).catch(() => {});
        await p.close({runBeforeUnload: true});
        await waitDlg;
      } finally {
        await close();
      }
    }
    T.check('beforeunload raises 1 dialog when staying in instrument mode with unsaved edit', dialogsInMode === 1, `dialogs=${dialogsInMode}`);
  });

  T.done();
})();
