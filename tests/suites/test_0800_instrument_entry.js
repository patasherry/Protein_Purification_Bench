// quick: ^home$
// quick: ^app boot$
// quick: ^loading$
const fs = require('fs');
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0800_instrument_entry');
  const {p, errs, close} = await open();
  p.setDefaultTimeout(3000);

  await T.t('entry, overlay, reload, project survival, and drop isolation', async () => {
    if (!T.check('#homeInstrument visible on home', await p.isVisible('#homeInstrument'))) return;

    await p.click('#homeInstrument');
    await p.waitForSelector('#instrument:not([hidden])');
    T.check('clicking #homeInstrument shows #instrument, hides #home, sets #instrument hash',
      await p.isVisible('#instrument') && !(await p.isVisible('#home')) && p.url().endsWith('#instrument'),
      p.url());

    const coversHeader = await p.evaluate(() => {
      const el = document.elementFromPoint(innerWidth / 2, 10);
      return !!(el && el.closest && el.closest('#instrument'));
    });
    T.check('overlay covers header', coversHeader);

    await p.reload();
    await p.waitForSelector('#instrument:not([hidden])');
    T.check('reload at #instrument keeps #instrument visible', await p.isVisible('#instrument'));

    await p.click('#instrumentHome');
    await p.waitForSelector('#home:not([hidden])');
    T.check('#instrumentHome returns to #home with no hash',
      await p.isVisible('#home') && !p.url().includes('#'), p.url());

    // Project survival
    const h = H(p);
    await h.newProject('Keep me');
    await h.addRun(src('his'));
    async function exportedRuns() {
      const download = p.waitForEvent('download');
      await p.click('#projSave');
      return JSON.parse(fs.readFileSync(await (await download).path(), 'utf8')).runs;
    }
    const before = await exportedRuns();
    await p.click('#homeBtn');
    await p.waitForSelector('#homeInstrument');
    await p.click('#homeInstrument');
    await p.waitForSelector('#instrument:not([hidden])');
    await p.click('#instrumentHome');
    await p.waitForSelector('#home:not([hidden])');
    await p.locator('.pcard').filter({hasText: 'Keep me'}).first().click();
    await p.waitForSelector('#projSave');
    const after = await exportedRuns();
    T.check('project runs survive instrument round-trip',
      before.length > 0 && before.length === after.length && after[0].name === before[0].name,
      `before=${before.length} (${before[0] && before[0].name}), after=${after.length} (${after[0] && after[0].name})`);

    // Drops inside the mode are ignored
    await p.click('#homeBtn');
    await p.waitForSelector('#homeInstrument');
    await p.click('#homeInstrument');
    await p.waitForSelector('#instrument:not([hidden])');

    // Dismiss any visible toast pills before recording baseline so auto-dismiss cannot flake the assertion
    await p.evaluate(() => {
      document.querySelectorAll('#toast .pill').forEach(el => el.click());
    });

    const snap = () => p.evaluate(() => ({
      traces: document.querySelectorAll('#list .trace').length,
      toastText: (document.querySelector('#toast') || {}).textContent || '',
      toastPills: document.querySelectorAll('#toast .pill').length,
      appHidden: !!(document.querySelector('.app') && document.querySelector('.app').hidden),
      instVisible: !!(document.querySelector('#instrument') && !document.querySelector('#instrument').hidden),
      dropOver: !!(document.querySelector('#drop') && document.querySelector('#drop').classList.contains('over')),
    }));

    const preDrop = await snap();
    const csvRes = await p.evaluate(() => {
      const target = document.querySelector('#instrument');
      const dt1 = new DataTransfer();
      dt1.items.add(new File(['time,uv\n0,1\n1,5\n2,1\n'], 'synth.csv', {type: 'text/csv'}));
      target.dispatchEvent(new DragEvent('dragenter', {dataTransfer: dt1, bubbles: true, cancelable: true}));
      const dropOverAfterEnter = document.querySelector('#drop').classList.contains('over');
      const dt2 = new DataTransfer();
      dt2.items.add(new File(['time,uv\n0,1\n1,5\n2,1\n'], 'synth.csv', {type: 'text/csv'}));
      const dropEv = new DragEvent('drop', {dataTransfer: dt2, bubbles: true, cancelable: true});
      target.dispatchEvent(dropEv);
      return {dropOverAfterEnter, defaultPrevented: dropEv.defaultPrevented};
    });
    T.check('dragenter inside #instrument does not set #drop.over', !csvRes.dropOverAfterEnter);
    T.check('CSV drop inside #instrument keeps defaultPrevented', csvRes.defaultPrevented === true);
    await p.waitForTimeout(600);
    const postCsv = await snap();
    T.check('CSV drop inside #instrument is ignored',
      postCsv.appHidden && postCsv.instVisible &&
      postCsv.traces === preDrop.traces &&
      postCsv.toastText === preDrop.toastText &&
      postCsv.toastPills === preDrop.toastPills,
      JSON.stringify({preDrop, postCsv}));

    // Repeat with x.json to exercise 0520:581 capture-phase guard
    const jsonRes = await p.evaluate(() => {
      const target = document.querySelector('#instrument');
      const dt = new DataTransfer();
      dt.items.add(new File(['{}'], 'x.json', {type: 'application/json'}));
      const dropEv = new DragEvent('drop', {dataTransfer: dt, bubbles: true, cancelable: true});
      target.dispatchEvent(dropEv);
      return {defaultPrevented: dropEv.defaultPrevented};
    });
    T.check('JSON drop inside #instrument keeps defaultPrevented', jsonRes.defaultPrevented === true);
    await p.waitForTimeout(600);
    const postJson = await snap();
    T.check('JSON drop inside #instrument is ignored',
      postJson.appHidden && postJson.instVisible &&
      postJson.traces === preDrop.traces &&
      postJson.toastText === preDrop.toastText &&
      postJson.toastPills === preDrop.toastPills,
      JSON.stringify({preDrop, postJson}));
  });

  await T.t('pending-save race superseded by #homeQuick', async () => {
    const c = await open({cloud: true});
    const cp = c.p;
    cp.setDefaultTimeout(3000);
    let activeGate = null;
    try {
      const ch = H(cp);
      await ch.newProject('Instrument race initial');
      if (!(await cp.isVisible('#projName'))) await cp.click('#projSettings > summary');
      await cp.fill('#projName', 'Instrument race edited');
      if (await cp.isVisible('#projName')) await cp.click('#projSettings > summary');
      const gate = activeGate = c.storage.deferSetDoc();
      await cp.click('#homeBtn');
      await gate.started;
      if (!T.check('#homeInstrument available in cloud race', await cp.isVisible('#homeInstrument'))) return;
      await cp.click('#homeInstrument');
      await cp.click('#homeQuick');
      gate.release();
      activeGate = null;
      await cp.waitForSelector('.app:not([hidden])');
      await cp.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
      T.check('superseded by #homeQuick leaves .app visible and #instrument hidden',
        await cp.isVisible('.app') && !(await cp.isVisible('#instrument')) && !cp.url().endsWith('#instrument'),
        cp.url());
    } finally {
      if (activeGate) { activeGate.release(); activeGate = null; }
      T.check('no page errors (cloud race)', !c.errs.length, c.errs.join(' | '));
      await c.close();
    }
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
