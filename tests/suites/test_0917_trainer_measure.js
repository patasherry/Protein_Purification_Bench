// quick: ^trainer: measurements$
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0917_trainer_measure');
  const {p, ctx, errs, close} = await open();
  p.setDefaultTimeout(3000);
  await T.t('practice', async () => {
    if (!T.check('#practice available', await p.isVisible('#practice'))) return;
    await p.click('#practice');
    const card = () => p.innerText('#practiceSample');
    if (!T.check('[data-measure=A280] available', await p.isVisible('[data-measure=A280]'))) return;
    await p.click('[data-measure=A280]');
    const result = await card();
    T.check('paid', result.includes('5998 µL') && result.includes('478 min') && result.includes('Measured'));
    await p.reload();
    T.check('no extra charge', await card() === result);
    if (!T.check('[data-measure=gel] available', await p.isVisible('[data-measure=gel]'))) return;
    await p.click('[data-measure=gel]');
    const gel = await p.innerText('#practiceResult');
    T.check('gel', await p.isVisible('#practiceResult svg') && gel.includes('Authored teaching material'));
    T.check('neutral', !gel.includes('Late IMAC') && (await card()).includes('358 min'));
    if (!T.check('[data-measure=activity] available', await p.isVisible('[data-measure=activity]'))) return;
    await p.click('[data-measure=activity]');
    T.check('units', (await p.innerText('#practiceResult')).endsWith(' U'));
    const final = await card();
    T.check('budget', final.includes('298 min') && final.includes('5928 µL'));
    T.check('all observations', final.match(/Measured/g)?.length === 3);
  });
  const newSession = async () => {
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceNewConfirmBtn')) await p.click('#practiceNewConfirmBtn');
  };
  await T.t('cleave flow-through', async () => {
    await newSession();
    await p.click('#practiceColumn');
    await p.click('[data-output$="-0"]');
    const beforeBudget = await p.innerText('#practiceSample');
    T.check('column cost applied', beforeBudget.includes('435 min'));
    await p.click('#practiceCleave');
    const noticeAfterCleave = (await p.innerText('#practiceNotice')).trim();
    const afterCleaveBudget = await p.innerText('#practiceSample');
    const cleaveRefused = noticeAfterCleave.length > 0 && /fusion|substrate|nothing|no .*cut/i.test(noticeAfterCleave) && afterCleaveBudget.includes('435 min');
    await p.click('[data-measure=gel]');
    const noticeAfterGel = (await p.innerText('#practiceNotice')).trim();
    const gelText = await p.innerText('#practiceResult');
    const hasPanel = (await p.isVisible('#practiceResult svg[aria-label="Teaching gel"]')) && gelText.includes('Authored teaching material');
    T.check('no missing panel dead end', !noticeAfterGel.includes('No teaching panel available for this sample.'), noticeAfterGel);
    T.check('refused cleavage or rendered panel', cleaveRefused || hasPanel, 'notice=' + noticeAfterCleave + ' gelNotice=' + noticeAfterGel);
  });
  await T.t('two-operation reachable compositions', async () => {
    const startFresh = newSession;
    const checkSampleGel = async (label) => {
      await p.click('[data-measure=gel]');
      const notice = (await p.innerText('#practiceNotice')).trim();
      const gelText = await p.innerText('#practiceResult');
      const hasPanel = (await p.isVisible('#practiceResult svg[aria-label="Teaching gel"]')) && gelText.includes('Authored teaching material');
      T.check(label + ' has panel', hasPanel && !notice.includes('No teaching panel available for this sample.'), 'notice=' + notice);
    };
    // Path family A: column -> each of the 4 fractions -> cleave (panel or refusal explanation) -> gel
    for (let f = 0; f < 4; f++) {
      await startFresh();
      await p.click('#practiceColumn');
      await p.click(`[data-output$="-${f}"]`);
      await p.click('#practiceCleave');
      const cleaveNotice = (await p.innerText('#practiceNotice')).trim();
      const refused = cleaveNotice.length > 0 && /fusion|substrate|nothing|no .*cut/i.test(cleaveNotice);
      if (refused) {
        T.check(`col->frac${f}->cleave explained`, true);
        await checkSampleGel(`col->frac${f} (after refused cleave)`);
      } else {
        await checkSampleGel(`col->frac${f}->cleave`);
      }
    }
    // Path family B: column -> each of the 4 fractions -> column -> each output fraction -> gel
    for (let f = 0; f < 4; f++) {
      await startFresh();
      await p.click('#practiceColumn');
      await p.click(`[data-output$="-${f}"]`);
      await p.click('#practiceColumn');
      const colNodeIdx = await p.$eval('#practiceTree button[aria-current="true"]', el => el.dataset.index);
      for (let g = 0; g < 4; g++) {
        if (g > 0) await p.click(`#practiceTree button[data-index="${colNodeIdx}"]`);
        await p.click(`[data-output$="-${g}"]`);
        await checkSampleGel(`col->frac${f}->col->frac${g}`);
      }
    }
    // Path family C: cleave -> column -> each of the 4 fractions -> gel
    for (let f = 0; f < 4; f++) {
      await startFresh();
      await p.click('#practiceCleave');
      await p.click('#practiceColumn');
      await p.click(`[data-output$="-${f}"]`);
      await checkSampleGel(`cleave->col->frac${f}`);
    }
    // Path family D: cleave -> cleave -> gel
    await startFresh();
    await p.click('#practiceCleave');
    await p.click('#practiceCleave');
    await checkSampleGel('cleave->cleave');
  });
  await T.t('repeated cleavage caps protease', async () => {
    await newSession();
    await p.click('#practiceCleave');
    await p.click('#practiceCleave');
    await p.click('#practiceCleave');
    await p.click('[data-measure=A280]');
    const text = await p.innerText('#practiceResult');
    const m = text.match(/([\d.]+)\s*AU/);
    const au = m ? Number(m[1]) : NaN;
    // fusion=0.1, target=99.9, tag=99.9, bg=15, enzyme capped at 5 => signal=219.9 => 2.199 AU (±1%)
    // uncapped enzyme=15 => signal=229.9 => 2.299 AU (±1%)
    T.check('capped A280 after 3 cleaves', au >= 2.15 && au <= 2.25, text);
  });
  await T.t('cross-attempt isolation for root sample evidence', async () => {
    await newSession();
    await p.click('[data-measure=gel]');
    T.check('attempt 1 displays root gel',
      await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count() === 1);
    await p.click('#practiceTree [data-index="-1"]');
    const startResult = await p.innerText('#practiceResult');
    T.check('returning to Start hides attempt 1 root gel',
      await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count() === 0 &&
      /no measurement/i.test(startResult),
      startResult);
    await p.click('#practiceCleave');
    const attempt2Result = await p.innerText('#practiceResult');
    T.check('attempt 2 never displays attempt 1 root gel',
      await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count() === 0 &&
      !attempt2Result.includes('Authored teaching material'),
      attempt2Result);
  });
  await T.t('zero-cost return to parent column chromatogram after A280', async () => {
    await newSession();
    await p.click('#practiceColumn');
    await p.locator('#practiceResult button[data-output]', {hasText: 'Pool'}).click();
    await p.click('[data-measure=A280]');
    const nodesBefore = await p.locator('#practiceTree button[data-index]').count();
    const cardBefore = await p.innerText('#practiceSample');
    const a280Result = await p.innerText('#practiceResult');
    T.check('A280 result names Pool', a280Result.includes('Pool') && /\d+\.\d{3}\s*AU/.test(a280Result), a280Result);
    const chromBtn = p.locator('#practiceResult [data-result-view="chromatogram"]');
    if (!T.check('chromatogram view switch available', await chromBtn.isVisible())) return;
    await chromBtn.click();
    const nodesAfter = await p.locator('#practiceTree button[data-index]').count();
    const cardAfter = await p.innerText('#practiceSample');
    const uvVisible = await p.isVisible('#practiceResult svg[aria-label="Simulated UV chromatogram"]');
    T.check('UV chromatogram SVG visible after switch', uvVisible);
    T.check('zero history nodes and zero time/volume spent',
      nodesAfter === nodesBefore && cardAfter === cardBefore,
      `nodes=${nodesBefore}->${nodesAfter}`);
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
