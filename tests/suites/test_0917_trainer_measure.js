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
  await T.t('cleave flow-through', async () => {
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceConfirmYes')) await p.click('#practiceConfirmYes');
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
    const startFresh = async () => {
      await p.click('#practiceNew');
      if (await p.isVisible('#practiceConfirmYes')) await p.click('#practiceConfirmYes');
    };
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
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceConfirmYes')) await p.click('#practiceConfirmYes');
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
  await T.t('source identification and zero-cost chromatogram return', async () => {
    const fs = require('fs');
    const downloadSession = async () => {
      const dl = p.waitForEvent('download');
      await p.click('#practiceSave');
      return JSON.parse(fs.readFileSync(await (await dl).path(), 'utf8'));
    };
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceConfirmYes')) await p.click('#practiceConfirmYes');

    await p.click('#practiceColumn');
    const colPoints = await p.getAttribute('#practiceResult svg polyline', 'points');
    const poolOpt = (await p.locator('#practiceInput option').evaluateAll(opts =>
      opts.map(o => ({value:o.value, text:o.textContent.trim()}))
    )).find(o => o.text.startsWith('Pool · '));
    await p.getByRole('button', {name:'Pool', exact:true}).click();
    await p.click('[data-measure=A280]');

    const afterA280Text = await p.innerText('#practiceResult');
    const poolAu = afterA280Text.match(/\b\d+\.\d+ AU\b/)?.[0] || '';
    const beforeCard = await p.innerText('#practiceSample');
    const beforeSession = await downloadSession();
    const beforeLi = await p.locator('#practiceTree li').count();

    T.check('Pool A280 result explicitly identifies Pool sample and step context',
      Boolean(poolOpt && poolAu) &&
      afterA280Text.includes(poolOpt.text) &&
      /Step 2\b/.test(afterA280Text) &&
      afterA280Text.includes('A280') &&
      afterA280Text.trim().endsWith(poolAu),
      `pool=${poolOpt?.text} text=${afterA280Text}`);

    let traceRestored = false, traceZeroCost = false, evidenceRestored = false;
    if (await p.isVisible('#practiceTraceToggle')) {
      await p.click('#practiceTraceToggle');
      const svgCount = await p.locator('#practiceResult svg').count();
      const polyCount = await p.locator('#practiceResult svg polyline').count();
      const restoredPoints = polyCount === 1 ? await p.getAttribute('#practiceResult svg polyline', 'points') : '';
      const outBtns = await p.locator('#practiceResult [data-output]').count();
      const midSession = await downloadSession();
      const midCard = await p.innerText('#practiceSample');
      const midLi = await p.locator('#practiceTree li').count();
      traceRestored = svgCount === 1 && polyCount === 1 && restoredPoints === colPoints && outBtns === 4;
      traceZeroCost = midLi === beforeLi &&
        beforeSession.nodes.length === 2 &&
        JSON.stringify(midSession.nodes) === JSON.stringify(beforeSession.nodes) &&
        midCard === beforeCard &&
        midCard.includes('2998 µL') &&
        midCard.includes('433 min');

      if (await p.isVisible('#practiceTraceToggle')) {
        await p.click('#practiceTraceToggle');
        const backText = await p.innerText('#practiceResult');
        const endSession = await downloadSession();
        const endCard = await p.innerText('#practiceSample');
        evidenceRestored = backText.includes(poolOpt.text) &&
          backText.includes(poolAu) &&
          JSON.stringify(endSession.nodes) === JSON.stringify(beforeSession.nodes) &&
          endCard === beforeCard;
      }
    }
    T.check('zero-cost chromatogram return after Pool A280 preserves trace, history, and budget',
      traceRestored && traceZeroCost && evidenceRestored,
      `trace=${traceRestored} zeroCost=${traceZeroCost} back=${evidenceRestored}`);

    await p.click('[data-measure=gel]');
    const gelCount = await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count();
    const laneLabels = gelCount === 1 ? await p.locator('#practiceResult svg[aria-label="Teaching gel"] text').allTextContents() : [];
    const gelResultText = await p.innerText('#practiceResult');
    T.check('Pool gel lane header and caption identify Pool sample and step instead of generic Sample alone',
      gelCount === 1 &&
      gelResultText.includes(poolOpt.text) &&
      /Step 3\b/.test(gelResultText) &&
      laneLabels.some(t => t.includes(poolOpt.text)) &&
      !laneLabels.some(t => t.trim() === 'Sample'),
      `lanes=${JSON.stringify(laneLabels)} text=${gelResultText}`);
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
