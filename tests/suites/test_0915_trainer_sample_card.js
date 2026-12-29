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
  const newSession = async () => {
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceNewConfirmBtn')) await p.click('#practiceNewConfirmBtn');
  };
  await T.t('stale-evidence prevention on sample switch', async () => {
    await newSession();
    await p.click('#practiceCleave');
    await p.click('#practiceColumn');
    await p.getByRole('button', {name: 'Flow-through', exact: true}).click();
    await p.click('[data-measure=gel]');
    const ftText = await p.innerText('#practiceResult');
    T.check('flow-through gel rendered with 50.4 kDa',
      await p.isVisible('#practiceResult svg[aria-label="Teaching gel"]') && ftText.includes('50.4'),
      ftText);
    const washVal = await p.locator('#practiceInput option', {hasText: /^Wash · /}).getAttribute('value');
    await p.selectOption('#practiceInput', washVal);
    const washResult = await p.innerText('#practiceResult');
    const gelCount = await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count();
    T.check('switching to unmeasured Wash hides gel SVG', gelCount === 0, 'gelCount=' + gelCount);
    T.check('switching to unmeasured Wash removes 50.4', !washResult.includes('50.4'), washResult);
    T.check('switching to unmeasured Wash states no measurement recorded',
      washResult.includes('Wash') && /no measurement/i.test(washResult),
      washResult);
  });
  await T.t('identical display-name disambiguation across two columns', async () => {
    await newSession();
    await p.click('#practiceColumn');
    const wash1Id = await p.locator('#practiceResult button[data-output]', {hasText: 'Wash'}).getAttribute('data-output');
    const pool1Id = await p.locator('#practiceResult button[data-output]', {hasText: 'Pool'}).getAttribute('data-output');
    await p.selectOption('#practiceInput', wash1Id);
    await p.click('[data-measure=A280]');
    const wash1A280 = ((await p.innerText('#practiceResult')).match(/\d+\.\d{3}\s*AU/) || [])[0] || '';
    await p.click('[data-measure=gel]');
    T.check('Wash #1 recorded A280', wash1A280.length > 0, wash1A280);
    await p.selectOption('#practiceInput', pool1Id);
    await p.click('#practiceColumn');
    const wash2Id = await p.locator('#practiceResult button[data-output]', {hasText: 'Wash'}).getAttribute('data-output');
    T.check('Wash #1 and Wash #2 have distinct sampleIds', wash1Id !== wash2Id, wash1Id + ' vs ' + wash2Id);
    await p.selectOption('#practiceInput', wash2Id);
    const wash2Result = await p.innerText('#practiceResult');
    const wash2GelCount = await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count();
    T.check('unmeasured Wash #2 shows no gel from Wash #1', wash2GelCount === 0, 'gelCount=' + wash2GelCount);
    T.check('unmeasured Wash #2 shows no A280 from Wash #1', !wash2Result.includes(wash1A280) && /no measurement/i.test(wash2Result), wash2Result);
    await p.selectOption('#practiceInput', wash1Id);
    const wash1Result = await p.innerText('#practiceResult');
    const wash1GelCount = await p.locator('#practiceResult svg[aria-label="Teaching gel"]').count();
    T.check('selecting Wash #1 shows its recorded A280 and gel',
      wash1Result.includes(wash1A280) && wash1GelCount === 1 && wash1Result.includes('Wash (column 1)'),
      wash1Result);
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
