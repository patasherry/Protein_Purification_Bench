// quick: ^trainer: history$
// quick: ^trainer: session and state$
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0916_trainer_history');
  const {p, ctx, errs, close} = await open();
  p.setDefaultTimeout(3000);
  const newSession = async () => {
    await p.click('#practiceNew');
    if (await p.isVisible('#practiceNewConfirmBtn')) await p.click('#practiceNewConfirmBtn');
  };
  await T.t('practice', async () => {
    if (!T.check('#practice available', await p.isVisible('#practice'))) return;
    await p.click('#practice');
    await p.goto(p.url().split('#')[0] + '#trainer-demo');
    await ctx.setOffline(true);
    await p.reload();
    if (!T.check('#practiceStep available', await p.isVisible('#practiceStep'))) return;
    await p.click('#practiceStep');
    const value = await p.innerText('#practiceResult');
    await p.click('[data-index="-1"]');
    await p.click('#practiceStep');
    await p.click('#practiceTree [data-index="0"]');
    T.check('preserved', await p.innerText('#practiceResult') === value);
    const download = p.waitForEvent('download');
    await p.click('#practiceSave');
    const path = await (await download).path();
    await newSession();
    await p.setInputFiles('#practiceFile', path);
    await p.waitForSelector('#practiceTree [data-index="1"]');
    T.check('two siblings', await p.locator('#practiceTree > ul > li').count() === 2);
    if (!T.check('#practiceObserve available', await p.isVisible('#practiceObserve'))) return;
    await p.click('#practiceObserve');
    const reading = await p.innerText('#practiceResult');
    await p.click('#practiceObserve');
    T.check('repeat', (await p.innerText('#practiceResult')).includes('Observation 2'));
    await p.click('#practiceTree [data-index="2"]');
    T.check('revisit', await p.innerText('#practiceResult') === reading);
    await p.click('#practiceTree [data-index="-1"]');
    await p.click('#practiceObserve');
    await p.setViewportSize({width:600,height:700});
    T.check('paired', await p.innerText('#practiceResult') === reading);
    await newSession();
    if (!T.check('#practiceInput available', await p.isVisible('#practiceInput'))) return;
    await p.click('#practiceColumn');
    const plot = () => p.getAttribute('#practiceResult polyline','points');
    const firstPlot = await plot();
    await p.locator('[data-output]').nth(1).click();
    await p.locator('[data-output]').nth(2).click();
    T.check('inspect', await plot() === firstPlot && (await p.innerText('#practiceSample')).includes('435 min'));
    await p.click('#practiceColumn');
    T.check('parallel', (await p.innerText('#practiceTree')).includes('Attempt 1 ∥') &&
      await p.locator('#practiceInput option').count() === 7);
    await p.click('#practiceTree [data-index="0"]');
    await p.click('#practiceColumn');
    T.check('fork', (await p.innerText('#practiceTree')).includes('Attempt 2') &&
      (await p.innerText('#practiceSample')).includes('390 min'));
    const saved = p.waitForEvent('download');
    await p.click('#practiceSave');
    const forkFile = await (await saved).path();
    await newSession();
    await p.setInputFiles('#practiceFile',forkFile);
    await p.waitForSelector('#practiceTree [data-index="2"]');
    T.check('restored fork', (await p.innerText('#practiceTree')).includes('Attempt 1 ∥'));
  });
  await T.t('standin equivalent attempts share comparisonKey', async () => {
    await newSession();
    await p.click('#practiceColumn');
    await p.click('[data-output$="-2"]');
    const sample1 = await p.$eval('#practiceInput', el => el.value);
    await p.click('[data-measure=A280]');
    const first = (await p.innerText('#practiceResult')).trim();
    // Branch back to start and run the identical column.
    await p.click('#practiceTree [data-index="-1"]');
    await p.click('#practiceColumn');
    await p.click('[data-output$="-2"]');
    const sample2 = await p.$eval('#practiceInput', el => el.value);
    await p.click('[data-measure=A280]');
    const second = (await p.innerText('#practiceResult')).trim();
    T.check('equivalent attempts keep distinct sampleIds', sample1 !== sample2, `${sample1} vs ${sample2}`);
    T.check('equivalent attempts give exact same A280', first === second, `${first} vs ${second}`);
  });
  await T.t('standin repeat A280 is a distinct observation', async () => {
    // Repeat A280 on the same Pool sample selected at the end of the previous attempt.
    const nodesBefore = await p.locator('#practiceTree button[data-index]').count();
    const beforeCard = await p.innerText('#practiceSample');
    await p.click('[data-measure=A280]');
    const nodesAfter = await p.locator('#practiceTree button[data-index]').count();
    const afterCard = await p.innerText('#practiceSample');
    T.check('repeat adds a new history node', nodesAfter === nodesBefore + 1, `${nodesBefore} -> ${nodesAfter}`);
    T.check('repeat consumes volume and time', beforeCard !== afterCard && afterCard.includes('2996 µL') && afterCard.includes('431 min'), afterCard);
    const dl = p.waitForEvent('download');
    await p.click('#practiceSave');
    const savedPath = await (await dl).path();
    const saved = JSON.parse(require('fs').readFileSync(savedPath, 'utf8'));
    const lastA280 = saved.nodes.findLast(m => m.op === 'A280');
    const a280Nodes = saved.nodes.filter(n => n.op === 'A280' && n.conditions.input === lastA280.conditions.input);
    const ordinals = a280Nodes.map(n => n.conditions.ordinal);
    const measIds = new Set(a280Nodes.map(n => n.conditions.measurementId));
    T.check('repeat A280 ordinals are [1, 2]', ordinals.length === 2 && ordinals[0] === 1 && ordinals[1] === 2, JSON.stringify(ordinals));
    T.check('repeat A280 has distinct measurementIds', measIds.size === 2, `${measIds.size}`);
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
