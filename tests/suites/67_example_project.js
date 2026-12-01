// #1933: Home offers a whole example project built from invented data (a construct, expression and lysis, IMAC, SUMO cleavage,
// reverse IMAC, SEC, one gel whose lanes are those runs' fractions, NanoDrop readings), so the app can be tried without lab files.
const {open, H, suite} = require('../lib/harness');
(async () => { const T = suite('67_example_project'), {p, errs, close} = await open({width: 1440, height: 1000}), h = H(p);
  await T.t('open-example', async () => {
    const btn = p.locator('#homeExample');
    T.check('example/button-on-home', (await btn.count()) === 1 && await btn.isVisible() && /example project/i.test(await btn.innerText()), (await btn.count()) ? await btn.innerText() : 'no button');
    if (!(await btn.count())) return;
    await btn.click();
    await p.waitForFunction(() => document.querySelectorAll('#tl [data-step^="run:"]').length >= 3, null, {timeout: 20000}).catch(() => {}); await h.wait(1500);
    const tl = await h.timeline(), titles = tl.map(x => x.t);
    T.check('example/three-runs-named', ['IMAC', 'Reverse IMAC', 'Size exclusion'].every(t => titles.includes(t)), JSON.stringify(titles));
    T.check('example/cleavage-step', tl.some(x => x.k === 'cleave'), JSON.stringify(tl.map(x => x.k)));
    T.check('example/upstream-steps', ['construct', 'expr', 'lysis', 'final'].every(k => tl.some(x => x.k === k)), JSON.stringify(tl.map(x => x.k)));
    await h.step('figure'); await h.wait(800);
    const svg = await h.exportSvg(), {texts} = await h.svgBoxes(svg), words = new Set(texts.map(t => t.t.trim()));
    T.check('example/figure-has-each-step', ['IMAC', 'Reverse IMAC', 'Size exclusion'].every(t => texts.some(q => q.t.includes(t))), [...words].filter(w => /IMAC|Size/.test(w)).join(' | '));
    const lanes = ['A8', 'A9', 'A10', 'B3', 'B9', 'C11', 'C12', 'D2'];
    T.check('example/gel-lanes-under-their-runs', lanes.every(l => words.has(l)), `missing lanes: ${lanes.filter(l => !words.has(l)).join(', ')}`);
    const methods = await p.evaluate(() => { const e = document.querySelector('#methodsText'); return e ? (e.value || e.textContent || '') : ''; });
    T.check('example/methods-complete', methods.length > 200 && !/not entered/.test(methods), (methods.match(/\[[^\]]*not entered[^\]]*\]/g) || []).join(' ') || `${methods.length} chars`);
    T.check('example/no-page-errors', !errs.length, errs.join(' | '));
  });
  await close(); T.done(); process.exit(0);
})();
