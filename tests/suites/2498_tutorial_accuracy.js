// quick: ^tutorial
// Tutorial wording and consistency (#2498), from the reviews of #2472, #2475 and #2482: the lab 7 DNA callout points
// toward 260 nm (the drawn maximum is at ~265 nm), the lab 7 total-protein header names Bradford for the lysate row,
// module 0's SEC stage agrees with lab 7's molar yields (~60%), the lab 1 0 h text no longer calls a curve with no
// lag a lag phase, and the "~20x per mg at 260 nm" claim says it holds for Standin, not a typical protein.
const {open, suite} = require('../lib/harness');

(async () => {
  const T = suite('2498_tutorial_accuracy'), {p, errs, close} = await open({width: 1366, height: 900});
  const goMod = async i => { await p.locator(`#tutList .tut-nav-btn[data-mod="${i}"]`).click({timeout: 3000}); await p.locator('#tutLabHost svg').first().waitFor({timeout: 3000}); };
  const svgText = sel => p.evaluate(s => [...document.querySelectorAll(s + ' text')].map(t => t.textContent).join(' | '), sel);

  await T.t('open-tutorial', async () => {
    await p.locator('#homeTutorial').click({timeout: 3000});
    await p.locator('#tutorial').waitFor({state: 'visible', timeout: 3000});
    T.check('tutorial open', await p.locator('#tutStage').isVisible());
  });

  await T.t('lab7-dna-callout-points-toward-260', async () => {
    await goMod(7);
    await p.locator('#tut7Bar button[data-s="dna"]').click({timeout: 3000});
    const txt = await svgText('#tut7Svg svg');
    // Where the drawn DNA curve actually peaks: the highest point of its path between 240 and 300 nm on the axis.
    const peak = await p.evaluate(() => {
      const path = [...document.querySelectorAll('#tut7Svg svg path')].find(q => (q.getAttribute('d') || '').length > 200);
      if (!path) return null;
      const pts = path.getAttribute('d').match(/[ML]-?[\d.]+,-?[\d.]+/g).map(s => s.slice(1).split(',').map(Number));
      const best = pts.reduce((a, b) => (b[1] < a[1] ? b : a));
      return 220 + (best[0] - 56) / 540 * 130;
    });
    T.check('drawn DNA curve peaks above 260 nm (so "at 260 nm" would be wrong)', peak != null && peak > 262, String(peak));
    T.check('callout says the peak shifts toward 260 nm', /toward 260 nm/.test(txt), txt);
    T.check('callout no longer says "shifted left to 260 nm"', !/shifted left to 260 nm/.test(txt), txt);
  });

  await T.t('lab7-total-protein-header-names-bradford', async () => {
    await goMod(7);
    const head = await p.evaluate(() => [...document.querySelectorAll('#tut7Table thead th')].map(t => t.textContent));
    const h = head.find(t => /Total protein/.test(t)) || '';
    T.check('total-protein header names Bradford (the lysate row value is a Bradford number)', /Bradford/.test(h) && /A₂₈₀/.test(h), JSON.stringify(head));
  });

  await T.t('module0-sec-yield-matches-lab7', async () => {
    await goMod(0);
    await p.locator('#tut0Bar button[data-i="5"]').click({timeout: 3000});
    const txt = (await svgText('#tut0Svg svg')) + ' ' + await p.locator('#tut0Out').innerText({timeout: 3000});
    // Lab 7: 176 nmol in the lysate (cumulative ~92%) -> 115 nmol after SEC, so 0.92 x 115/176 = 60%.
    T.check('module 0 SEC stage shows ~60% (molar), matching lab 7', /~60% \(molar\)/.test(txt) && !/58%/.test(txt), txt.slice(0, 400));
  });

  await T.t('lab1-zero-hour-not-called-lag', async () => {
    await goMod(1);
    await p.locator('#tut1TimeBar button[data-t="0"]').click({timeout: 3000});
    const txt = await p.locator('#tut1TimeOut').innerText({timeout: 3000});
    T.check('0 h text does not describe the culture as in lag phase', !/\(lag phase\)/.test(txt) && /almost no lag/.test(txt), txt);
  });

  await T.t('nucleic-acid-ratio-qualified', async () => {
    await goMod(7);
    const body = await p.locator('#tutStage .tut-body').innerText({timeout: 3000});
    const li = body.match(/A₂₆₀\/A₂₈₀ ratio:[^\n]*/)?.[0] || '';
    T.check('module 7 says ~20-25x holds for Standin and ~35 to 45x for a typical protein', /Standin/.test(li.split('260 nm')[1] || '') && /35 to 45×/.test(li), li);
    await p.locator('#tut7Bar button[data-s="dna"]').click({timeout: 3000});
    const out = await p.locator('#tut7Out').innerText({timeout: 3000});
    T.check('lab 7 DNA state qualifies ~20x for a typical protein', /35 to 45×/.test(out), out);
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close(); T.done();
})();
