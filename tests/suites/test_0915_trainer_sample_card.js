// quick: ^trainer: panels$
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0915_trainer_sample_card');
  const {p, ctx, errs, close} = await open();
  p.setDefaultTimeout(3000);
  await T.t('practice', async () => {
    if (!T.check('#practice available', await p.isVisible('#practice'))) return;
    await p.click('#practice');
    if (!T.check('#practiceSample available', await p.isVisible('#practiceSample'))) return;
    const card = p.locator('#practiceSample');
    T.check('neutral', !/fusion|background/i.test(await card.evaluate(el => el.outerHTML)));
    if (await p.isVisible('#practiceDemo')) await p.click('#practiceDemo');
    else await p.goto(p.url().split('#')[0] + '#trainer-demo');
    await p.click('#practiceObserve');
    const download = p.waitForEvent('download');
    await p.click('#practiceSave');
    const path = await (await download).path();
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceConfirmYes')) await p.click('#practiceConfirmYes');
    await p.setInputFiles('#practiceFile',path);
    await p.waitForSelector('#practiceObserve');
    for (const state of ['Known','Measured','Estimated','Unmeasured','Unavailable']) {
      T.check(state, (await card.innerText()).includes(state));
    }
  });
  await T.t('sample-bound evidence and ancestry isolation', async () => {
    const startFresh = async () => {
      await p.click('#practiceNew');
      if (await p.isVisible('#practiceConfirmYes')) await p.click('#practiceConfirmYes');
    };
    const readOptions = () => p.locator('#practiceInput option').evaluateAll(opts =>
      opts.map(o => ({value:o.value, text:o.textContent.trim()}))
    );

    // 1. Stale-evidence prevention: Flow-through 50.4 kDa gel does not stay rendered on unmeasured Wash
    await startFresh();
    await p.click('#practiceCleave');
    await p.click('#practiceColumn');
    const opts1 = await readOptions();
    const ftOpt = opts1.find(o => o.text.startsWith('Flow-through · '));
    const washOpt = opts1.find(o => o.text.startsWith('Wash · '));
    await p.selectOption('#practiceInput', ftOpt.value);
    await p.click('[data-measure=gel]');
    const ftGelText = await p.innerText('#practiceResult');
    const ftGelCount = await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count();
    T.check('Flow-through gel shows 50.4 kDa and identifies Flow-through',
      ftGelCount === 1 && ftGelText.includes('50.4') && ftGelText.includes(ftOpt.text),
      `count=${ftGelCount} text=${ftGelText}`);

    await p.selectOption('#practiceInput', washOpt.value);
    const washUnmeasuredText = await p.innerText('#practiceResult');
    const washGelCount = await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count();
    T.check('switching to unmeasured Wash clears Flow-through 50.4 kDa gel and states Wash has no measurements yet',
      washGelCount === 0 &&
      !washUnmeasuredText.includes('50.4') &&
      washUnmeasuredText.includes(washOpt.text) &&
      /no measurements recorded yet/i.test(washUnmeasuredText),
      `gelCount=${washGelCount} text=${washUnmeasuredText}`);

    // 2. Identical display-name disambiguation across two columns (Wash 1 vs Wash 2 by immutable sampleId)
    await startFresh();
    await p.click('#practiceColumn');
    const col1Opts = await readOptions();
    const wash1 = col1Opts.find(o => o.text.startsWith('Wash · '));
    const pool1 = col1Opts.find(o => o.text.startsWith('Pool · '));
    await p.selectOption('#practiceInput', wash1.value);
    await p.click('[data-measure=A280]');
    const wash1Au = (await p.innerText('#practiceResult')).match(/\b\d+\.\d+ AU\b/)?.[0] || '';
    await p.click('[data-measure=gel]');
    await p.selectOption('#practiceInput', pool1.value);
    await p.click('#practiceColumn');
    const col2Opts = await readOptions();
    const wash2 = col2Opts.find(o => o.text.startsWith('Wash · ') && o.value !== wash1.value);

    await p.selectOption('#practiceInput', wash2.value);
    const wash2Text = await p.innerText('#practiceResult');
    const wash2Gels = await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count();
    T.check('unmeasured second-column Wash shows no measurement or gel from first-column Wash',
      Boolean(wash1Au && wash2) &&
      wash2Gels === 0 &&
      !wash2Text.includes(wash1Au) &&
      !wash2Text.includes('64') &&
      !wash2Text.includes(wash1.text) &&
      wash2Text.includes(wash2.text) &&
      /no measurements recorded yet/i.test(wash2Text),
      `wash2Gels=${wash2Gels} wash1Au=${wash1Au} text=${wash2Text}`);

    await p.selectOption('#practiceInput', wash1.value);
    const wash1Text = await p.innerText('#practiceResult');
    const wash1Gels = await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count();
    const wash1LaneTexts = wash1Gels ? await p.locator('#practiceResult svg[aria-label="Teaching gel"] text').allTextContents() : [];
    T.check('selecting first-column Wash restores its recorded A280 and gel identifying first-column Wash',
      wash1Gels === 1 &&
      wash1Text.includes(wash1Au) &&
      wash1Text.includes('64') &&
      wash1Text.includes(wash1.text) &&
      !wash1Text.includes(wash2.text) &&
      wash1LaneTexts.some(t => t.includes(wash1.text)),
      `wash1Gels=${wash1Gels} lanes=${JSON.stringify(wash1LaneTexts)} text=${wash1Text}`);

    // 3. Cross-attempt isolation: Attempt 1 SDS-PAGE on root never leaks into Attempt 2 on root
    await startFresh();
    await p.click('[data-measure=gel]');
    const attempt1HasGel = await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count() === 1;
    await p.click('#practiceTree [data-index="-1"]');
    const startNoGel = await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count() === 0 &&
      !(await p.innerText('#practiceResult')).includes('64');
    await p.click('[data-measure=A280]');
    const attempt2NodeNoGel = await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count() === 0 &&
      !(await p.innerText('#practiceResult')).includes('Visible bands');
    await p.dispatchEvent('#practiceInput', 'change');
    const attempt2SampleText = await p.innerText('#practiceResult');
    const attempt2SampleNoGel = await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count() === 0 &&
      !attempt2SampleText.includes('Visible bands') &&
      !attempt2SampleText.includes('SDS-PAGE') &&
      attempt2SampleText.includes('Capture eluate · root') &&
      /\b\d+\.\d+ AU\b/.test(attempt2SampleText);
    T.check('Attempt 2 never displays Attempt 1 gel on Capture eluate root',
      attempt1HasGel && startNoGel && attempt2NodeNoGel && attempt2SampleNoGel,
      `a1=${attempt1HasGel} start=${startNoGel} a2Node=${attempt2NodeNoGel} a2Sample=${attempt2SampleNoGel} text=${attempt2SampleText}`);
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
