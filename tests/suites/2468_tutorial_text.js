// quick: ^tutorial
// Tutorial module text and Quick Checks (#2468): callout bodies stay one block (not fragments),
// the A260/A280 DNA-ratio wording, and a fold-purification Quick Check in module 7 that counts
// toward completing the module.
const {open, suite} = require('../lib/harness');

(async () => {
  const T = suite('2468_tutorial_text'), {p, errs, close} = await open({width: 1366, height: 900});
  const goMod = async i => { await p.locator(`#tutList .tut-nav-btn[data-mod="${i}"]`).click({timeout: 3000}); };
  // For the callout whose title matches `title`: how many children hold the whole body sentence, and how many rows it renders on.
  const callout = (title, first, last) => p.evaluate(([title, first, last]) => {
    const c = [...document.querySelectorAll('#tutStage .tut-callout')].find(el => el.textContent.includes(title));
    if (!c) return {found: false};
    // Rendered rows of the body sentence itself, from its first words to its last, whatever the markup.
    const w = document.createTreeWalker(c, NodeFilter.SHOW_TEXT); let a = null, b = null, n;
    while ((n = w.nextNode())) { if (!a && n.data.includes(first)) a = n; if (n.data.includes(last)) b = n; }
    let lines = 0;
    if (a && b) {
      const r = document.createRange(); r.setStart(a, a.data.indexOf(first)); r.setEnd(b, b.data.indexOf(last) + last.length);
      const tops = [];
      for (const q of r.getClientRects()) if (q.width > 0 && !tops.some(t => Math.abs(t - q.top) < 4)) tops.push(q.top);
      lines = tops.length;
    }
    const holders = [...c.children].filter(k => k.textContent.includes(first) && k.textContent.includes(last));
    return {found: true, holders: holders.length, kids: c.children.length, display: holders[0] ? getComputedStyle(holders[0]).display : null, lines};
  }, [title, first, last]);

  await T.t('open-tutorial', async () => {
    await p.locator('#homeTutorial').click({timeout: 3000});
    await p.locator('#tutorial').waitFor({state: 'visible', timeout: 3000});
    T.check('tutorial open', await p.locator('#tutStage').isVisible());
  });

  await T.t('callouts-are-one-block', async () => {
    const cases = [
      [0, 'Core Trade-off', 'Every extra column', 'downstream experiment.'],
      [2, 'Golden Rule', 'Save a tiny 20', 'SDS-PAGE gel!'],
      [7, 'Without Trp/Tyr', 'If a protein has zero Trp', 'instead.']
    ];
    for (const [i, title, first, last] of cases) {
      await goMod(i);
      const r = await callout(title, first, last);
      T.check(`mod ${i} "${title}" body is one block child`, r.found && r.holders === 1 && r.display !== 'inline', JSON.stringify(r));
      T.check(`mod ${i} "${title}" body renders in fewer than 3 lines`, r.lines > 0 && r.lines < 3, JSON.stringify(r));
    }
  });

  await T.t('dna-ratio-wording', async () => {
    await goMod(7);
    const txt = await p.locator('#tutStage .tut-body').innerText({timeout: 3000});
    T.check('module 7 no longer claims ~5% DNA pushes the ratio above 1.0', !/~?5% DNA/.test(txt), txt.match(/A₂₆₀\/A₂₈₀ ratio:[^\n]*/)?.[0]);
    /* #2499: moved from "~8 to 10%", which overstated the dsDNA crossing (7.3 to 7.9% for Standin) and lumped RNA
       (5.3 to 5.8%) in with it. The module summary and the lab 7 DNA state now give the two separately. */
    T.check('module 7 says ~8% dsDNA and ~6% RNA, not a single ~8 to 10% range',
      /~8% dsDNA/.test(txt) && /~6% RNA/.test(txt) && !/8 to 10%/.test(txt), txt.match(/A₂₆₀\/A₂₈₀ ratio:[^\n]*/)?.[0]);
    T.check('module 7 says the ratio shows presence, not amount', /present, not how much/.test(txt));
    T.check('module 7 defines specific activity and fold purification', /Specific activity/.test(txt) && /fold purification/i.test(txt) && /U\/mg/.test(txt));
  });

  await T.t('fold-purification-quick-check-completes-module', async () => {
    await goMod(7);
    const qs = p.locator('#tutStage .tut-q');
    const n = await qs.count();
    let foldQi = -1;
    for (let qi = 0; qi < n; qi++) if (/fold purification/i.test(await qs.nth(qi).locator('.tut-q-text').innerText({timeout: 3000}))) foldQi = qi;
    T.check('module 7 has a fold-purification Quick Check', foldQi >= 0, `questions=${n}`);
    /* #2556: the Quick Check used to describe a different prep from the purification table one screen above (200 mg at
       12 U/mg and 6.0 mg at 128 U/mg against the table's 94.00 mg at 12.3 and 5.86 mg at 128.7), so module 7 told a student
       the same lysate held both 200 mg and 94 mg. The question and every option now read off the table. */
    if (foldQi >= 0) {
      const qTxt = await qs.nth(foldQi).locator('.tut-q-text').innerText({timeout: 3000});
      const optTxt = (await p.locator(`#tutStage button.tut-opt[data-qi="${foldQi}"]`).allInnerTexts()).join(' | ');
      T.check('the fold Quick Check uses the purification table\'s own figures',
        /94\.00 mg/.test(qTxt) && /12\.3 U\/mg/.test(qTxt) && /5\.86 mg/.test(qTxt) && /128\.7 U\/mg/.test(qTxt), qTxt);
      T.check('it no longer carries the contradicting 200 mg / 6.0 mg prep',
        !/200 mg/.test(qTxt + optTxt) && !/6\.0 mg/.test(qTxt + optTxt) && !/2,400 U/.test(qTxt + optTxt), `${qTxt} || ${optTxt}`);
      T.check('the two distractors stay the activity-yield and mass-ratio misconceptions, on the table\'s figures',
        /754 U ÷ 1,156 U/.test(optTxt) && /94\.00 mg ÷ 5\.86 mg/.test(optTxt), optTxt);
    }
    // Answer a question by trying options in order until the feedback is marked correct (drives the UI only).
    const answer = async qi => {
      const k = await p.locator(`#tutStage button.tut-opt[data-qi="${qi}"]`).count();
      for (let oi = 0; oi < k; oi++) {
        await p.locator(`#tutStage button.tut-opt[data-qi="${qi}"][data-oi="${oi}"]`).click({timeout: 3000});
        const fb = p.locator('#tutStage .tut-q').nth(qi).locator('.tut-fb');
        if (await fb.count() && /\bok\b/.test(await fb.getAttribute('class'))) return {oi, fb: await fb.innerText()};
      }
      return null;
    };
    for (let qi = 0; qi < n; qi++) if (qi !== foldQi) T.check(`question ${qi + 1} answered correctly`, !!(await answer(qi)));
    const chk = async () => (await p.locator('#tutList .tut-nav-btn[data-mod="7"] .tut-nav-chk').innerText({timeout: 3000})).trim();
    if (foldQi >= 0) {
      T.check('module 7 not complete before the fold-purification check is answered', (await chk()) === '');
      // A wrong answer gives misconception feedback first.
      await p.locator(`#tutStage button.tut-opt[data-qi="${foldQi}"][data-oi="0"]`).click({timeout: 3000});
      const bad = p.locator('#tutStage .tut-q').nth(foldQi).locator('.tut-fb');
      const badCls = await bad.getAttribute('class'), badTxt = await bad.innerText();
      T.check('fold distractor feedback explains the misconception', /\bbad\b/.test(badCls) && /yield|ratio|enrich/i.test(badTxt), badTxt);
      const r = await answer(foldQi);
      T.check('fold check correct feedback mentions fold', !!r && /fold/i.test(r.fb), r && r.fb);
      /* #2556: 128.7 / 12.3 = 10.46, so the answer is ~10.5-fold. Main reads 10.7, from the 128 / 12 prep the table contradicts. */
      T.check('fold check correct answer is ~10.5-fold, from the table\'s 128.7 and 12.3',
        !!r && /10\.5/.test(r.fb) && /128\.7/.test(r.fb) && /12\.3/.test(r.fb) && !/10\.7/.test(r.fb), r && r.fb);
    }
    T.check('module 7 marked complete after all its checks are right', (await chk()) === '✓');
    const prog = (await p.locator('#tutProgText').innerText({timeout: 3000})).trim();
    T.check('progress shows 1 / 8', prog === '1 / 8 completed', prog);
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
