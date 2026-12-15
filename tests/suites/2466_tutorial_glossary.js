// quick: ^tutorial
// Tutorial glossary (#2466): the jargon the tutorial itself uses has an entry, and the Buffer entry says what a buffer
// is (a weak acid and its conjugate base) rather than "salt water tuned to a steady pH".
const {open, suite} = require('../lib/harness');

(async () => {
  const T = suite('2466_tutorial_glossary'), {p, errs, close} = await open({width: 1366, height: 900});
  const filter = async q => {
    await p.locator('#tutGlossSearch').fill(q, {timeout: 3000});
    return p.evaluate(() => [...document.querySelectorAll('#tutGlossList .tut-gloss-item')].map(el => ({t: el.querySelector('dt')?.textContent || '', d: el.querySelector('dd')?.textContent || ''})));
  };

  await T.t('open-glossary', async () => {
    await p.locator('#homeTutorial').click({timeout: 3000});
    await p.locator('#tutorial').waitFor({state: 'visible', timeout: 3000});
    await p.locator('#tutGlossaryBtn').click({timeout: 3000});
    await p.locator('#tutGlossaryModal').waitFor({state: 'visible', timeout: 3000});
    T.check('glossary opens', await p.locator('#tutGlossList').isVisible());
  });

  await T.t('new-terms-found', async () => {
    for (const q of ['TCEP', 'Coomassie', 'K_av', 'mAU', 'IPTG', 'Stokes', 'densitometry', 'FPLC', 'BCA', 'DnaK', 'fraction collector', 'sonication', 'BL21(DE3)', 'T7 promoter', 'column volume']) {
      const rows = await filter(q);
      const own = rows.filter(r => r.t.toLowerCase().includes(q.toLowerCase()));
      T.check(`glossary has an entry titled "${q}"`, own.length >= 1, JSON.stringify(rows.map(r => r.t)));
    }
  });

  await T.t('buffer-definition', async () => {
    const rows = await filter('Buffer');
    const b = rows.find(r => r.t.trim() === 'Buffer');
    T.check('Buffer entry says weak acid and conjugate base', !!b && /weak acid/.test(b.d) && /conjugate base/.test(b.d), b ? b.d : JSON.stringify(rows.map(r => r.t)));
    T.check('Buffer entry no longer calls a buffer salt water', !!b && !/Salt water/i.test(b.d), b ? b.d : '');
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
