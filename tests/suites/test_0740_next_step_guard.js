// quick: ^what to do next: one suggestion above the figure, with a button that takes you there$
// Guard nextStep() against prompting for pooled fractions on fractionless runs and ensure #nextGo uncollapses enclosing .grp sections (#2441).
const {open, H, suite, src} = require('../lib/harness');
(async () => { const T = suite('test_0740_next_step_guard'), {p, errs, close} = await open(), h = H(p);

  await T.t('fractionless-run-and-collapsed-gel-grp', async () => {
    await p.click('#homeQuick'); await h.wait(400);
    const ws = {
      app: 'Protein Purification Bench',
      version: 1,
      cur: 'r1',
      runs: [{
        id: 'r1',
        name: 'IMAC Fractionless Step',
        file: 'imac_no_fracs.csv',
        inWf: true,
        secMode: 'off',
        isStd: false,
        fracs: [],
        shade: '',
        uvs: [{name: 'UV 280', yu: 'mAU', xs: [0, 1, 2, 3, 4], ys: [1, 15, 120, 18, 2]}]
      }]
    };
    await p.setInputFiles('#projFile', {name: 'fractionless_ws.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(ws))});
    await h.wait(600);
    const barVis = await p.locator('#nextBar').isVisible();
    const nextTxt = barVis ? await p.locator('#nextText').innerText() : '';
    const goTxt = (barVis && await p.locator('#nextGo').isVisible()) ? (await p.locator('#nextGo').innerText()).trim() : '';
    T.check('fractionless-run-skips-pooling-prompt', !/pooled fractions/i.test(nextTxt) && goTxt !== 'Suggest fractions', JSON.stringify({barVis, nextTxt, goTxt}));

    await p.setInputFiles('#gelFile', src('gel'));
    await h.wait(800);
    const gelH2 = p.locator('#panel > .grp[data-for="gel"] > h2');
    await gelH2.click();
    await h.wait(150);
    T.check('gel-grp-collapsed-before-go', (await gelH2.getAttribute('aria-expanded')) === 'false' && !(await p.locator('#g-labels').isVisible()));

    const goBtn = p.locator('#nextGo');
    T.check('go-to-lanes-shown', (await goBtn.isVisible()) && (await goBtn.innerText()).trim() === 'Go to lanes');
    await goBtn.click();
    await h.wait(250);
    T.check('gel-lanes-visible-after-go', (await p.locator('#g-labels').isVisible()) === true);
    T.check('gel-grp-aria-expanded-after-go', (await gelH2.getAttribute('aria-expanded')) === 'true');
  });

  await T.t('prep-panel-uncollapses-with-aria-expanded', async () => {
    const o = await open(), p2 = o.p, h2 = H(p2);
    try {
      await p2.click('#homeQuick'); await h2.wait(400);
      await h2.dropFiles([src('his'), src('q')]);
      await h2.wait(400);
      T.check('fractionated-run-keeps-pooling-prompt', /pooled fractions/i.test(await p2.locator('#nextText').innerText()) && (await p2.locator('#nextGo').innerText()).trim() === 'Suggest fractions');
      const sugs = p2.locator('.trace.run [data-act="suggest"]');
      const nSug = await sugs.count();
      for (let i = 0; i < nSug; i++) { await sugs.nth(i).click(); await h2.wait(250); }
      await p2.click('#figtabs [data-fig="workflow"]');
      await h2.wait(300);
      if ((await p2.locator('#nextBar').isVisible()) && /add a gel/i.test(await p2.locator('#nextText').innerText())) {
        await p2.click('#nextHide');
        await h2.wait(200);
      }
      const prepH2 = p2.locator('#prepPanel > h2');
      await prepH2.click();
      await h2.wait(150);
      T.check('prep-grp-collapsed-before-go', (await prepH2.getAttribute('aria-expanded')) === 'false');
      T.check('construct-and-expression-go-shown', (await p2.locator('#nextGo').innerText()).trim() === 'Construct and expression');
      await p2.click('#nextGo');
      await h2.wait(250);
      T.check('prep-grp-aria-expanded-after-go', (await prepH2.getAttribute('aria-expanded')) === 'true' && (await p2.locator('#pr-on').isVisible()) === true);
      T.check('prep-scenario-no-page-errors', !o.errs.length, o.errs.join(' | '));
    } finally { await o.close(); }
  });

  T.check('no page errors', !errs.length, errs.join(' | ')); await close(); T.done(); })();
