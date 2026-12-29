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
    await p.goto(p.url().split('#')[0] + '#trainer-demo');
    await p.waitForSelector('#practiceObserve');
    await p.click('#practiceObserve');
    const download = p.waitForEvent('download');
    await p.click('#practiceSave');
    const path = await (await download).path();
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceNewConfirmBtn')) await p.click('#practiceNewConfirmBtn');
    await p.setInputFiles('#practiceFile',path);
    await p.waitForSelector('#practiceObserve');
    for (const state of ['Known','Measured','Estimated','Unmeasured','Unavailable']) {
      T.check(state, (await card.innerText()).includes(state));
    }
  });
  await T.t('stale-evidence prevention on sample switch', async () => {
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceNewConfirmBtn')) await p.click('#practiceNewConfirmBtn');
    await p.click('#practiceCleave');
    await p.click('#practiceColumn');
    await p.getByRole('button', {name: 'Flow-through', exact: true}).click();
    await p.click('[data-measure=gel]');
    const ftText = await p.innerText('#practiceResult');
    T.check('Flow-through gel rendered with 50.4 kDa and explicit sample name',
      await p.isVisible('#practiceResult svg[aria-label="Teaching gel"]') &&
      ftText.includes('50.4') && ftText.includes('Flow-through'), ftText);
    const washValue = await p.locator('#practiceInput option').evaluateAll(opts =>
      opts.find(o => o.textContent.startsWith('Wash'))?.value || '');
    T.check('Wash option available in #practiceInput', Boolean(washValue));
    await p.selectOption('#practiceInput', washValue);
    const washText = await p.innerText('#practiceResult');
    T.check('switching to unmeasured Wash clears Flow-through gel',
      !(await p.isVisible('#practiceResult svg[aria-label="Teaching gel"]')) &&
      !washText.includes('50.4') &&
      /Wash/i.test(washText) &&
      /no measurements? (?:have been )?recorded/i.test(washText), washText);
  });
  await T.t('identical display-name disambiguation across two columns', async () => {
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceNewConfirmBtn')) await p.click('#practiceNewConfirmBtn');
    // Column 1 -> measure A280 and SDS-PAGE on Wash #1
    await p.click('#practiceColumn');
    const col1WashId = await p.locator('[data-output$="-1"]').getAttribute('data-output');
    const col1PoolId = await p.locator('[data-output$="-2"]').getAttribute('data-output');
    await p.click('[data-output="' + col1WashId + '"]');
    await p.click('[data-measure=A280]');
    const wash1A280Text = await p.innerText('#practiceResult');
    const wash1AuMatch = wash1A280Text.match(/([\d.]+)\s*AU/);
    const wash1Au = wash1AuMatch ? wash1AuMatch[0] : '';
    T.check('Wash #1 A280 recorded', Boolean(wash1Au), wash1A280Text);
    await p.click('[data-measure=gel]');
    T.check('Wash #1 gel recorded', await p.isVisible('#practiceResult svg[aria-label="Teaching gel"]'));
    // Select Pool #1 and run Column 2 (produces Wash #2 sharing display name "Wash")
    await p.selectOption('#practiceInput', col1PoolId);
    await p.click('#practiceColumn');
    const col2WashId = await p.locator('[data-output$="-1"]').getAttribute('data-output');
    T.check('Wash #1 and Wash #2 have distinct sampleIds', Boolean(col2WashId) && col2WashId !== col1WashId);
    // Select unmeasured Wash #2
    await p.selectOption('#practiceInput', col2WashId);
    const wash2Text = await p.innerText('#practiceResult');
    T.check('unmeasured Wash #2 shows no measurement from Wash #1',
      !wash2Text.includes(wash1Au) &&
      !(await p.isVisible('#practiceResult svg[aria-label="Teaching gel"]')) &&
      /no measurements? (?:have been )?recorded/i.test(wash2Text), wash2Text);
    // Select measured Wash #1 by sampleId
    await p.selectOption('#practiceInput', col1WashId);
    const backWash1Text = await p.innerText('#practiceResult');
    T.check('Wash #1 shows its own A280 and gel with explicit Wash #1 identification',
      backWash1Text.includes(wash1Au) &&
      await p.isVisible('#practiceResult svg[aria-label="Teaching gel"]') &&
      backWash1Text.includes('Wash') &&
      backWash1Text.includes('Step 1'), backWash1Text);
  });
  await T.t('cross-attempt isolation on Start root sample', async () => {
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceNewConfirmBtn')) await p.click('#practiceNewConfirmBtn');
    // Attempt 1: run SDS-PAGE on Capture eluate (root)
    await p.click('[data-measure=gel]');
    T.check('Attempt 1 root gel rendered', await p.isVisible('#practiceResult svg[aria-label="Teaching gel"]'));
    // Branch from Start into Attempt 2 without running gel on root
    await p.click('#practiceTree button[data-index="-1"]');
    const startText = await p.innerText('#practiceResult');
    T.check('Start shows no gel from Attempt 1',
      !(await p.isVisible('#practiceResult svg[aria-label="Teaching gel"]')), startText);
    await p.click('[data-measure=A280]');
    const attempt2Text = await p.innerText('#practiceResult');
    T.check('Attempt 2 never displays Attempt 1 gel on root',
      !(await p.isVisible('#practiceResult svg[aria-label="Teaching gel"]')), attempt2Text);
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
