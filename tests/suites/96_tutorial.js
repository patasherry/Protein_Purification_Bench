// quick: ^tutorial
// Verifies the interactive Protein Purification Tutorial (#2366): Home entry, #tutorial hash,
// all 8 modules with synthetic SVG mini-labs, Quick Check feedback & progress, Glossary search,
// isolation from user projects/settings, dark mode, and mobile layout.
const {open, suite} = require('../lib/harness');

(async () => {
  const T = suite('96_tutorial'), {p, errs, close} = await open();

  await T.t('open-from-home-and-isolation', async () => {
    const btn = p.locator('#homeTutorial');
    T.check('home Tutorial button visible', await btn.isVisible());
    await btn.click({timeout: 3000});
    await p.locator('#tutorial').waitFor({state: 'visible', timeout: 3000});
    T.check('home hidden', await p.locator('#home').isHidden());
    T.check('app hidden', await p.locator('.app').isHidden());
    T.check('All projects button visible', await p.locator('#homeBtn').isVisible());
    T.check('Export project hidden in tutorial', await p.locator('#projSave').isHidden());
    const navCount = await p.locator('#tutList .tut-nav-btn').count();
    T.check('8 modules listed', navCount === 8, `count=${navCount}`);
  });

  await T.t('all-8-modules-render-synthetic-visuals', async () => {
    for (let i = 0; i < 8; i++) {
      await p.locator(`#tutList .tut-nav-btn[data-mod="${i}"]`).click({timeout: 3000});
      const tldr = (await p.locator('.tut-tldr').innerText({timeout: 3000})).trim();
      T.check(`mod ${i} has Main Point`, tldr.length > 30, tldr.slice(0, 60));
      const box = await p.locator('.tut-lab svg').first().boundingBox({timeout: 3000});
      T.check(`mod ${i} synthetic SVG rendered`, !!(box && box.width > 100 && box.height > 40), JSON.stringify(box));
    }
  });

  await T.t('interactive-minilabs', async () => {
    // Module 3: IMAC fraction pooling challenge
    await p.locator('#tutList .tut-nav-btn[data-mod="3"]').click({timeout: 3000});
    await p.locator('#tut3Check').click({timeout: 3000});
    const okTxt = await p.locator('#tut3PoolOut').innerText({timeout: 3000});
    T.check('IMAC optimal pool A8-A10 recognized', /Optimal pool/i.test(okTxt), okTxt);
    await p.locator('#tut3FracBar button[data-fr="A12"]').click({timeout: 3000});
    await p.locator('#tut3Check').click({timeout: 3000});
    const warnTxt = await p.locator('#tut3PoolOut').innerText({timeout: 3000});
    T.check('IMAC contaminant shoulder A12 flagged', /contaminant/i.test(warnTxt), warnTxt);

    // Module 5: SEC healthy vs aggregated toggle
    await p.locator('#tutList .tut-nav-btn[data-mod="5"]').click({timeout: 3000});
    await p.locator('#tut5Bar button[data-agg="1"]').click({timeout: 3000});
    const aggTxt = await p.locator('#tut5Out').innerText({timeout: 3000});
    T.check('SEC aggregated prep warning shown', /Aggregated Prep Warning/i.test(aggTxt), aggTxt);

    // Module 7: NanoDrop spectrum toggle + Beer-Lambert slider (Standin A280 0.1% = 1.741)
    await p.locator('#tutList .tut-nav-btn[data-mod="7"]').click({timeout: 3000});
    await p.locator('#tut7Bar button[data-s="dna"]').click({timeout: 3000});
    const dnaTxt = await p.locator('#tut7Out').innerText({timeout: 3000});
    T.check('NanoDrop DNA contamination explained', /OVERESTIMATE/i.test(dnaTxt), dnaTxt);
    const calcTxt = await p.locator('#tut7Calc').innerText({timeout: 3000});
    T.check('Beer-Lambert default 6.80 AU gives 3.91 mg/mL and 5.86 mg', /3\.91 mg\/mL/.test(calcTxt) && /5\.86 mg/.test(calcTxt), calcTxt);
  });

  await T.t('quick-check-feedback-and-progress', async () => {
    await p.locator('#tutList .tut-nav-btn[data-mod="0"]').click({timeout: 3000});
    // Pick wrong option first (index 1), then right option (index 0)
    await p.locator('#tutStage button.tut-opt[data-qi="0"][data-oi="1"]').click({timeout: 3000});
    T.check('wrong answer shows misconception feedback', await p.locator('#tutStage .tut-fb.bad').isVisible());
    await p.locator('#tutStage button.tut-opt[data-qi="0"][data-oi="0"]').click({timeout: 3000});
    T.check('right answer shows ok feedback', await p.locator('#tutStage .tut-fb.ok').isVisible());
    const prog = (await p.locator('#tutProgText').innerText({timeout: 3000})).trim();
    T.check('progress incremented to 1 / 8', prog === '1 / 8 completed', prog);
    const chk = (await p.locator('#tutList .tut-nav-btn[data-mod="0"] .tut-nav-chk').innerText({timeout: 3000})).trim();
    T.check('completed checkmark shown', chk === '✓', chk);
  });

  await T.t('glossary-search-and-close', async () => {
    await p.locator('#tutGlossaryBtn').click({timeout: 3000});
    await p.locator('#tutGlossaryModal').waitFor({state: 'visible', timeout: 3000});
    await p.locator('#tutGlossSearch').fill('imidazole', {timeout: 3000});
    const txt = await p.locator('#tutGlossList').innerText({timeout: 3000});
    T.check('glossary filters to imidazole', /Imidazole/i.test(txt), txt.slice(0, 120));
    await p.locator('#tutGlossClose').click({timeout: 3000});
    T.check('glossary dialog closed', await p.locator('#tutGlossaryModal').isHidden());
  });

  await T.t('return-home-and-hash-launch', async () => {
    await p.locator('#homeBtn').click({timeout: 3000});
    await p.locator('#home').waitFor({state: 'visible', timeout: 3000});
    T.check('tutorial hidden on Home', await p.locator('#tutorial').isHidden());
    const pcards = await p.locator('#projList .pcard').count();
    T.check('tutorial created zero user projects', pcards === 0, `pcards=${pcards}`);

    // Direct #tutorial hash launch + mobile/dark-mode check
    const m = await open({width: 390, height: 844, isMobile: true});
    try {
      await m.p.goto(m.p.url().split('#')[0] + '#tutorial');
      await m.p.reload({waitUntil: 'domcontentloaded'});
      await m.p.locator('#tutorial').waitFor({state: 'visible', timeout: 5000});
      await m.p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
      const overflow = await m.p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      T.check('mobile dark mode no horizontal overflow', overflow <= 2, `overflow=${overflow}`);
      if (m.errs.length) errs.push(...m.errs);
    } finally { await m.close(); }
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
