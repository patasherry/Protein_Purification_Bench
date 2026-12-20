// quick: ^trainer: operations$
const {open, suite, H, src} = require('../lib/harness');
(async () => {
  const T = suite('test_0912_trainer_imac');
  const {p, ctx, errs, close} = await open();
  p.setDefaultTimeout(3000);
  await T.t('practice', async () => {
    if (!T.check('#practice available', await p.isVisible('#practice'))) return;
    await p.click('#practice');
    if (!T.check('#practiceColumn available', await p.isVisible('#practiceColumn'))) return;
    T.check('fit', (await p.innerText('#practiceHint')).includes('tag'));
    const vol = async () => Number((await p.innerText('#practiceSample')).match(/(\d+(?:\.\d+)?)\s*µL/)[1]);
    const startVol = await vol();
    await p.click('#practiceColumn');
    const outputs = await p.locator('[data-output]').evaluateAll(items => items.map(el => el.dataset.output));
    T.check('four outputs', outputs.length === 4 && new Set(outputs).size === 4);
    const plot = p.locator('#practiceResult svg');
    T.check('data', (await plot.locator('polyline').getAttribute('points')).split(' ').length === 240);
    T.check('axes', /mAU.*mL/.test(await plot.textContent()));
    T.check('alternative', (await p.innerText('#practiceResult')).includes('Peak height'));
    const sampleOpacities = () => p.locator('#practiceResult svg rect').evaluateAll(rects =>
      rects.filter(r => parseFloat(r.getAttribute('x') || '0') > 100).map(r => parseFloat(getComputedStyle(r).opacity))
    );
    await p.getByRole('button',{name:'Pool',exact:true}).click();
    await p.click('[data-measure=gel]');
    const poolOp = await sampleOpacities();
    await p.click('#practiceTree [data-index="0"]');
    await p.getByRole('button',{name:'Strip',exact:true}).click();
    await p.click('[data-measure=gel]');
    const stripOp = await sampleOpacities();
    T.check('pool stronger than strip', poolOp.length === 1 && stripOp.length === 1 && poolOp[0] > stripOp[0],
      `pool=${poolOp.join(',')} strip=${stripOp.join(',')}`);
    await p.click('#practiceTree [data-index="0"]');
    const readOutputVols = async () => {
      const ids = await p.locator('[data-output]').evaluateAll(items => items.map(el => el.dataset.output));
      const vols = [];
      for (const id of ids) {
        await p.click('[data-output="' + id + '"]');
        vols.push(await vol());
      }
      return vols;
    };
    const firstVols = await readOutputVols();
    const carriedVol = firstVols[firstVols.length - 1];
    await p.click('#practiceColumn');
    const secondVols = await readOutputVols();
    const sum = xs => xs.reduce((a, b) => a + b, 0);
    T.check('second column fractions smaller', secondVols.length === 4 && secondVols.every((v, i) => v > 0 && v < firstVols[i]),
      firstVols.join(',') + ' -> ' + secondVols.join(','));
    T.check('fraction volumes bounded by 2x load', sum(firstVols) <= 2 * startVol && sum(secondVols) <= 2 * carriedVol,
      `${sum(firstVols)}/${startVol}, ${sum(secondVols)}/${carriedVol}`);
  });
  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
