// quick: ^tutorial
// #2553: module 7 hands the student a real published prep (Shaw 1999, untagged E. coli DHFR) and lets them fill in the
// fold column themselves. Checks the two numeric inputs and the fixed 1.00 reference row, the +-0.02 marking, the
// per-row misconception feedback, the correct-answer note, the conditional bridge into the app, that the entries
// survive a reload, that module completion still comes from the quizzes alone, and the 390 px layout.
const {open, suite} = require('../lib/harness');

const toMod = async (p, i) => {
  await p.locator(`#tutList .tut-nav-btn[data-mod="${i}"]`).click({timeout: 3000});
  await p.locator(`#tutList .tut-nav-btn[data-mod="${i}"][aria-current="step"]`).waitFor({state: 'attached', timeout: 3000});
};
const openTut = async (p, mod) => {
  await p.locator('#homeTutorial').click({timeout: 5000});
  await p.locator('#tutorial').waitFor({state: 'visible', timeout: 5000});
  if (mod != null) await toMod(p, mod);
};
/* type a value into one fold cell and press Check, then read that row's feedback */
const tryCell = async (p, i, val) => {
  const inp = p.locator(`#tutFoldTable input[data-fold="${i}"]`);
  await inp.fill(String(val), {timeout: 3000});
  await p.locator('#tutFoldCheck').click({timeout: 3000});
  return (await p.locator(`#tutFoldFb${i}`).innerText({timeout: 3000})).trim();
};

(async () => {
  const T = suite('2553_tutorial_fold_exercise'), {p, errs, close} = await open();

  await T.t('table-and-inputs', async () => {
    await openTut(p, 7);
    const t = p.locator('#tutFoldTable');
    T.check('a second fold table is shown in module 7', await t.isVisible(), 'visible');
    const head = await p.evaluate(() => [...document.querySelectorAll('#tutFoldTable thead th')].map(x => x.textContent.trim()));
    T.check('its columns are step, units, protein, specific activity and fold', /Fold/.test(head.join('|')) && /Total units/.test(head.join('|')) && /Specific activity/.test(head.join('|')), JSON.stringify(head));
    const given = await p.evaluate(() => [...document.querySelectorAll('#tutFoldTable tbody tr')].map(r => [...r.cells].slice(0, 4).map(c => c.textContent.trim())));
    T.check('Shaw\'s three steps carry the published units, protein and specific activity',
      JSON.stringify(given) === JSON.stringify([['Crude extract', '4740', '350.00', '13.54'], ['Q-Sepharose', '4410', '96.00', '45.94'], ['Size-exclusion polish†', '3940', '85.78', '45.94']]), JSON.stringify(given));
    /* #2556: the polish row applies Shaw's 1510/1690 recovery to units and protein alike, as its footnote says, so the factor
       cancels and its specific activity is the Q row's exactly. Main shows 45.93 because it hard-codes the rounded 3940 as the
       numerator over the unrounded 85.78 denominator: the one thing the row exists to warn against. The expected value on the
       line above moved from 45.93 to 45.94 for that reason, and this check states the equality directly. The units cell still
       reads 3940, so only the display is rounded. */
    T.check('the polish row\'s specific activity equals the Q row\'s, because the recovery cancels',
      given[1] && given[2] && given[2][3] === given[1][3] && given[2][3] === '45.94' && given[2][1] === '3940',
      JSON.stringify({q: given[1] && given[1][3], polish: given[2] && given[2][3], units: given[2] && given[2][1]}));
    const cells = await p.evaluate(() => [...document.querySelectorAll('#tutFoldTable input')].map(x => ({v: x.value, ro: x.readOnly, type: x.type, mode: x.getAttribute('inputmode'), aria: x.getAttribute('aria-label') || ''})));
    T.check('three fold cells: one fixed reference and two to fill in', cells.length === 3, JSON.stringify(cells));
    T.check('the lysate cell reads 1.00 and is read-only', cells[0] && cells[0].v === '1.00' && cells[0].ro === true, JSON.stringify(cells[0]));
    T.check('the two step cells start empty and are editable number inputs', cells[1] && cells[2] && cells[1].v === '' && cells[2].v === '' && !cells[1].ro && !cells[2].ro && cells[1].type === 'number' && cells[2].type === 'number', JSON.stringify(cells.slice(1)));
    T.check('each step cell has a decimal input mode', cells[1] && cells[1].mode === 'decimal' && cells[2] && cells[2].mode === 'decimal', JSON.stringify(cells.slice(1)));
    T.check('each input\'s aria-label names its step', !!(cells[1] && /Q-Sepharose/.test(cells[1].aria) && /[Ff]old/.test(cells[1].aria)) && !!(cells[2] && /size-exclusion polish/i.test(cells[2].aria)), JSON.stringify(cells.map(c => c.aria)));
    T.check('no bridge button before the cells are right', await p.locator('#tutFoldBridge').count() === 1 && await p.locator('#tutFoldBridge').isHidden(), `count=${await p.locator('#tutFoldBridge').count()}`);
    const prov = await p.locator('#tutLabHost').innerText({timeout: 3000});
    T.check('the provenance line cites Shaw 1999 with the table and pages', /Shaw/.test(prov) && /1429:401/.test(prov) && /Tables 1 and 2/.test(prov) && /405 to 406/.test(prov), (prov.match(/Shaw[^\n]*/) || [''])[0]);
    T.check('it says the polish row\'s recovery is borrowed from the selenomethionyl prep, not measured here',
      /89\.3% recovery is borrowed/.test(prov) && /selenomethionyl/.test(prov) && /rather than being measured on this enzyme/.test(prov), (prov.match(/borrowed[^\n]*/) || [''])[0]);
    const marked = await p.evaluate(() => { const c = [...document.querySelectorAll('#tutFoldTable tbody tr')].map(r => r.cells[0].textContent.trim());
      return {polish: /\u2020$/.test(c[2] || ''), measured: c.slice(0, 2).every(x => !/\u2020/.test(x))}; });
    T.check('the constructed polish row is marked in the table, and Shaw\'s own two rows are not', marked.polish && marked.measured, JSON.stringify(marked));
    T.check('the footnote says the polish row\'s units are constructed too, not only its protein', /\u2020Every figure on the polish row is constructed/.test(prov) && /units as well as its protein/.test(prov), (prov.match(/\u2020[^\n]*/) || [''])[0]);
  });

  await T.t('completion-still-comes-from-the-quizzes-alone', async () => {
    await toMod(p, 7);
    const n = await p.locator('#tutStage .tut-q').count();
    for (let qi = 0; qi < n; qi++) {
      const opts = await p.locator(`#tutStage button.tut-opt[data-qi="${qi}"]`).count();
      for (let oi = 0; oi < opts; oi++) {
        await p.locator(`#tutStage button.tut-opt[data-qi="${qi}"][data-oi="${oi}"]`).click({timeout: 3000});
        if (await p.locator('#tutStage .tut-q').nth(qi).locator('.tut-fb.ok').isVisible().catch(() => false)) break;
      }
    }
    const chk = (await p.locator('#tutList .tut-nav-btn[data-mod="7"] .tut-nav-chk').innerText({timeout: 3000})).trim();
    const empty = await p.evaluate(() => [...document.querySelectorAll('#tutFoldTable input[data-fold]')].map(x => x.value));
    T.check('the fold cells are still empty', empty.length === 2 && empty.every(v => v === ''), JSON.stringify(empty));
    T.check('module 7 completes from its quiz answers alone, with the two fold cells empty', chk === '✓' && empty.length === 2, `check="${chk}" questions=${n} cells=${empty.length}`);
    T.check('the exercise did not unlock the bridge', await p.locator('#tutFoldBridge').count() === 1 && await p.locator('#tutFoldBridge').isHidden());
  });

  await T.t('misconception-feedback', async () => {
    await toMod(p, 7);
    const yld = await tryCell(p, 0, 0.93);
    T.check('0.93 in the Q cell is named as the activity yield', /yield/i.test(yld) && /total units/i.test(yld), yld);
    const mass = await tryCell(p, 0, 0.27);
    T.check('0.27 in the Q cell is named as the mass ratio', /mass ratio/i.test(mass), mass);
    const sa = await tryCell(p, 0, 45.94);
    T.check('45.94 in the Q cell is named as the specific activity itself, to be divided by the lysate\'s 13.54', /specific activity itself/i.test(sa) && /13\.54/.test(sa), sa);
    const ref = await tryCell(p, 1, 1.00);
    T.check('1.00 in the polish cell gets the against-the-lysate answer', /against the lysate/i.test(ref) && /previous step/i.test(ref), ref);
    const big = await tryCell(p, 0, 1000);
    T.check('1000 is not called the specific activity itself', !/specific activity itself/i.test(big), big);
    T.check('1000 is called too large, with the division to do', /too large/i.test(big) && /13\.54/.test(big), big);
    await p.locator('#tutFoldTable input[data-fold="0"]').fill('', {timeout: 3000});
    await p.locator('#tutFoldCheck').click({timeout: 3000});
    const none = await p.locator('#tutFoldFb0').innerText({timeout: 3000});
    const noneCls = await p.evaluate(() => document.getElementById('tutFoldFb0').className);
    T.check('an empty cell asks for a number instead of marking it wrong', /type a number first/i.test(none) && /warn/.test(noneCls), `${none} :: ${noneCls}`);
    const yld2 = await tryCell(p, 1, 0.83);
    T.check('0.83 in the polish cell is named as the activity yield', /yield/i.test(yld2), yld2);
    T.check('a wrong cell keeps the bridge hidden', await p.locator('#tutFoldBridge').count() === 1 && await p.locator('#tutFoldBridge').isHidden());
  });

  await T.t('correct-answers-and-bridge', async () => {
    await p.locator('#tutFoldTable input[data-fold="0"]').fill('3.39', {timeout: 3000});
    await p.locator('#tutFoldTable input[data-fold="1"]').fill('3.39', {timeout: 3000});
    await p.locator('#tutFoldCheck').click({timeout: 3000});
    const f0 = await p.locator('#tutFoldFb0').innerText({timeout: 3000}), f1 = await p.locator('#tutFoldFb1').innerText({timeout: 3000});
    const cls = await p.evaluate(() => [...document.querySelectorAll('#tutFoldFb0, #tutFoldFb1')].map(x => x.className));
    T.check('3.39 marks the Q row correct', /correct/i.test(f0) && /ok/.test(cls[0] || ''), `${f0} :: ${cls[0]}`);
    T.check('3.39 marks the polish row correct', /correct/i.test(f1) && /ok/.test(cls[1] || ''), `${f1} :: ${cls[1]}`);
    const done = await p.locator('#tutFoldDone').innerText({timeout: 3000});
    T.check('the correct-answer note says the fold is flat across the polish step', /flat across the polish step/i.test(done) && /45\.9/.test(done), done);
    T.check('the correct-answer note explains why Shaw prints 3.3 and not 3.39', /prints 3\.3\b/.test(done) && /3\.39/.test(done) && /14/.test(done) && /13\.54/.test(done), done);
    const br = p.locator('#tutFoldBridge');
    T.check('the bridge into the app appears', await br.isVisible());
    const btn = br.locator('button');
    T.check('the bridge offers to build this figure in the app', /build this figure in the app/i.test((await btn.innerText({timeout: 3000})).trim()), await btn.innerText({timeout: 3000}).catch(() => ''));
    T.check('the bridge sentence names the step timeline and Figure and methods', /step timeline/i.test(await br.innerText({timeout: 3000})) && /Figure and methods/i.test(await br.innerText({timeout: 3000})));
    T.check('module 7 keeps its own bridge to the final step', await p.locator('#tutStage .tut-bridge button[data-tut-app="7"]').count() === 1);
    /* editing a marked cell must not leave the old verdict standing over the new number */
    await p.locator('#tutFoldTable input[data-fold="0"]').fill('0.93', {timeout: 3000});
    const after = await p.evaluate(() => ({fb0: !document.getElementById('tutFoldFb0').hidden, fb1: !document.getElementById('tutFoldFb1').hidden,
      done: !document.getElementById('tutFoldDone').hidden, bridge: !document.getElementById('tutFoldBridge').hidden,
      marks: [...document.querySelectorAll('#tutFoldTable input[data-fold]')].filter(x => /is-right|is-wrong/.test(x.className)).length}));
    T.check('editing a cell clears the stale feedback and the both-right note', !after.fb0 && !after.fb1 && !after.done, JSON.stringify(after));
    T.check('editing a cell takes the bridge away again', !after.bridge, JSON.stringify(after));
    T.check('editing a cell clears the right/wrong marks on the inputs', after.marks === 0, JSON.stringify(after));
    await p.locator('#tutFoldTable input[data-fold="0"]').fill('3.39', {timeout: 3000});
    await p.locator('#tutFoldCheck').click({timeout: 3000});
    T.check('checking again brings the bridge back', await br.isVisible());
    /* the bridge opens the example project at the figure step, the way TUT_APP[0] does */
    await btn.click({timeout: 3000});
    const opened = await p.waitForFunction(() => document.body.classList.contains('proj') && !!document.querySelector('#tl .tl-i'), null, {timeout: 15000, polling: 100}).then(() => true, () => false);
    T.check('it opens the example project', opened);
    await p.waitForFunction(() => !!document.querySelector('#tl li.cur [data-step="figure"]'), null, {timeout: 5000, polling: 100}).catch(() => {});
    const sel = await p.evaluate(() => { const a = document.querySelector('#tl li.cur .tl-i'); return a ? a.dataset.step || '' : ''; });
    T.check('it lands on the figure step', sel === 'figure', sel);
  });

  await T.t('entries-survive-a-reload', async () => {
    await p.goto(p.url().split('#')[0] + '#tutorial');
    await p.reload({waitUntil: 'domcontentloaded'});
    await p.locator('#tutorial').waitFor({state: 'visible', timeout: 8000});
    await toMod(p, 7);
    const vals = await p.evaluate(() => [...document.querySelectorAll('#tutFoldTable input[data-fold]')].map(x => x.value));
    T.check('both entries are still there after a reload', JSON.stringify(vals) === JSON.stringify(['3.39', '3.39']), JSON.stringify(vals));
  });

  await T.t('phone-390-and-desktop', async () => {
    for (const w of [390, 1500]) {
      const m = await open(w === 390 ? {width: 390, height: 844, isMobile: true} : {width: 1500, height: 1000});
      try {
        await openTut(m.p, 7);
        const inp = m.p.locator('#tutFoldTable input[data-fold="1"]');
        await inp.scrollIntoViewIfNeeded({timeout: 3000});
        const r = await m.p.evaluate(() => { const t = document.getElementById('tutFoldTable'), wrap = t.closest('.tut-table-wrap'), i = t.querySelector('input[data-fold="1"]');
          return {tw: t.getBoundingClientRect().width, scrollW: wrap.scrollWidth, clientW: wrap.clientWidth, ib: i.getBoundingClientRect().width,
            ih: i.getBoundingClientRect().height, page: document.documentElement.scrollWidth - window.innerWidth}; });
        T.check(`fold input clears the 24 x 24 px touch floor at ${w} px`, r.ib >= 24 && r.ih >= 24, JSON.stringify(r));
        T.check(`fold input is reachable and inside the viewport at ${w} px`, await inp.isVisible() && await m.p.evaluate(() => { const b = document.querySelector('#tutFoldTable input[data-fold="1"]').getBoundingClientRect(); return b.left >= -1 && b.right <= window.innerWidth + 1; }), JSON.stringify(r));
        await inp.fill('3.39', {timeout: 3000});
        T.check(`typing works at ${w} px`, (await inp.inputValue({timeout: 3000})) === '3.39');
        T.check(`page itself does not scroll sideways at ${w} px`, r.page <= 2, `overflow=${r.page}`);
        if (w === 390) {
          T.check('at 390 px the table scrolls sideways instead of shrinking', r.scrollW > r.clientW && r.tw >= 430, JSON.stringify(r));
        } else {
          T.check('at desktop width the table fits with no sideways scroll', r.scrollW <= r.clientW + 1, JSON.stringify(r));
        }
        if (m.errs.length) T.check(`no page errors at ${w} px`, false, m.errs.join(' | '));
      } finally { await m.close(); }
    }
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
