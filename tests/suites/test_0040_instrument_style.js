// quick: ^markup and styles$
// quick: ^instrument: (state|shell)$
const {open, suite} = require('../lib/harness');

(async () => {
  const T = suite('test_0040_instrument_style');

  await T.t('instrument shell, scoped styles, and no id collisions', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(5000);
    try {
      const readBenchBaseline = () => p.evaluate(() => {
        const q = document.querySelector('#homeQuick');
        const qs = q ? getComputedStyle(q) : null;
        return {
          ink: getComputedStyle(document.documentElement).getPropertyValue('--ink').trim(),
          margin: qs ? qs.margin : '',
          fontFamily: qs ? qs.fontFamily : '',
          padding: qs ? qs.padding : '',
          bodyOverflow: getComputedStyle(document.body).overflow,
        };
      });

      const before = await readBenchBaseline();
      const hadKeyBefore = await p.evaluate(() => localStorage.getItem('ppb-instrument.v1') !== null);
      T.check('fresh page has no ppb-instrument.v1 before entering mode', !hadKeyBefore);

      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      const appVisible = await p.isVisible('#instrumentApp');
      const noticeVisible = await p.isVisible('#independence');
      const hideNoticeExists = (await p.locator('#hideNotice').count()) > 0;
      T.check('#instrumentApp and #independence visible, #hideNotice absent',
        appVisible && noticeVisible && !hideNoticeExists,
        `app=${appVisible}, notice=${noticeVisible}, hideNotice=${hideNoticeExists}`);

      if (appVisible) {
        const styles = await p.evaluate(() => {
          const tb = document.querySelector('#instrumentApp #titlebar');
          const hd = document.querySelector('#helpDesk');
          const pill = document.querySelector('#sbState .i-pill');
          const inst = document.querySelector('#instrument');
          const homeBtn = document.querySelector('#instrumentHome');
          const badCls = document.querySelectorAll('#instrumentApp .btn, #instrumentApp .pill, #instrumentApp .toast').length;
          const ids = [...document.querySelectorAll('[id]')].map(el => el.id);
          const seen = new Set(), dups = [];
          for (const id of ids) { if (seen.has(id)) dups.push(id); else seen.add(id); }
          return {
            tbBg: tb ? getComputedStyle(tb).backgroundColor : '',
            hdRadius: hd ? getComputedStyle(hd).borderRadius : '',
            hdFontSize: hd ? getComputedStyle(hd).fontSize : '',
            pillFontSize: pill ? getComputedStyle(pill).fontSize : '',
            pillRadius: pill ? getComputedStyle(pill).borderRadius : '',
            badCls,
            instPadTop: inst ? getComputedStyle(inst).paddingTop : '',
            homePadLeft: homeBtn ? parseFloat(getComputedStyle(homeBtn).paddingLeft) : 0,
            dups,
          };
        });

        T.check('#titlebar background-color is rgb(16, 45, 65)',
          styles.tbBg === 'rgb(16, 45, 65)', styles.tbBg);
        T.check('#helpDesk has border-radius 3px and font-size 11px',
          styles.hdRadius === '3px' && styles.hdFontSize === '11px',
          `radius=${styles.hdRadius}, size=${styles.hdFontSize}`);
        T.check('#sbState .i-pill has font-size 10px and border-radius 9px',
          styles.pillFontSize === '10px' && styles.pillRadius === '9px',
          `size=${styles.pillFontSize}, radius=${styles.pillRadius}`);
        T.check('no element inside #instrumentApp matches .btn, .pill or .toast',
          styles.badCls === 0, `count=${styles.badCls}`);
        T.check('#instrument has padding-top 16px',
          styles.instPadTop === '16px', styles.instPadTop);
        T.check('#instrumentHome has non-zero padding-left',
          styles.homePadLeft > 0, `paddingLeft=${styles.homePadLeft}`);
        T.check('no two elements in document share an id',
          styles.dups.length === 0, styles.dups.join(', '));
      }

      const dbMethods = await p.evaluate(() => {
        const raw = localStorage.getItem('ppb-instrument.v1');
        if (!raw) return null;
        try { return JSON.parse(raw).methods.map(m => m.name); } catch (e) { return null; }
      });
      const wantMethods = ['IMAC capture', 'Anion exchange polish', 'Size exclusion'];
      T.check('ppb-instrument.v1 created with default methods',
        Array.isArray(dbMethods) && wantMethods.every(n => dbMethods.includes(n)) && dbMethods.length === wantMethods.length,
        JSON.stringify(dbMethods));

      await p.click('#instrumentHome');
      await p.waitForSelector('#home:not([hidden])');
      const after = await readBenchBaseline();
      T.check('Bench styles and body overflow unchanged after round-trip',
        before.ink === after.ink &&
        before.margin === after.margin &&
        before.fontFamily === after.fontFamily &&
        before.padding === after.padding &&
        before.bodyOverflow === after.bodyOverflow,
        JSON.stringify({before, after}));

      T.check('no page errors (shell and styles)', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('cpb.v150 carry-over preserves old key byte-for-byte', async () => {
    const {p, errs, close} = await open();
    p.setDefaultTimeout(5000);
    try {
      await p.click('#homeInstrument');
      await p.waitForSelector('#instrument:not([hidden])');

      const seededRaw = await p.evaluate(() => {
        const raw = localStorage.getItem('ppb-instrument.v1');
        if (!raw) return null;
        const db = JSON.parse(raw);
        db.methods[0].name = 'Seeded method';
        const out = JSON.stringify(db);
        localStorage.setItem('cpb.v150', out);
        localStorage.removeItem('ppb-instrument.v1');
        return out;
      });
      if (!T.check('seeded cpb.v150 from fresh ppb-instrument.v1', typeof seededRaw === 'string' && seededRaw.length > 0)) return;

      await p.reload();
      await p.waitForSelector('#instrumentApp:not([hidden])', {state: 'visible'});

      const res = await p.evaluate(() => {
        const curRaw = localStorage.getItem('ppb-instrument.v1');
        const oldRaw = localStorage.getItem('cpb.v150');
        let names = null;
        try { names = curRaw ? JSON.parse(curRaw).methods.map(m => m.name) : null; } catch (e) {}
        return {hasNew: curRaw !== null, names, oldRaw};
      });

      T.check('ppb-instrument.v1 populated with Seeded method from cpb.v150',
        res.hasNew && Array.isArray(res.names) && res.names.includes('Seeded method'),
        JSON.stringify(res.names));
      T.check('cpb.v150 remains byte-identical after carry-over',
        res.oldRaw === seededRaw,
        `len old=${res.oldRaw && res.oldRaw.length}, seeded=${seededRaw.length}`);
      T.check('no page errors (carry-over)', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
