// quick: ^tutorial
// Tutorial navigation, assessment and the bridge into the app (#2469): an "Open this in the app" button per module that
// opens the synthetic example project at the matching step, 1-based module numbers, completion that follows the answers
// with a Try again button, a confirmation before Reset progress, and a small live region that announces only the feedback.
const {open, suite} = require('../lib/harness');

const T = suite('2469_tutorial_nav');
const prog = p => p.locator('#tutProgText').innerText({timeout: 3000}).then(s => s.trim());
const opt0 = (p, oi) => p.locator(`#tutStage button.tut-opt[data-qi="0"][data-oi="${oi}"]`);
async function tut(p){ await p.locator('#homeTutorial').click({timeout: 3000}); await p.locator('#tutorial').waitFor({state: 'visible', timeout: 3000}); }
async function mod(p, i){ await p.locator(`#tutList .tut-nav-btn[data-mod="${i}"]`).click({timeout: 3000}); }

(async () => {
  const errs = [];
  await T.t('open-this-in-the-app', async () => {
    const s = await open(); errs.push(...s.errs);
    try {
      await tut(s.p); await mod(s.p, 3);
      const btn = s.p.getByRole('button', {name: /Open this in the app/});
      T.check('module 3 has an Open this in the app button', await btn.count() === 1 && await btn.isVisible(), `count=${await btn.count()}`);
      const txt = await s.p.locator('#tutStage .tut-bridge').innerText({timeout: 3000}).catch(() => '');
      T.check('module 3 bridge names the run chart and the file types', /run chart/i.test(txt) && /UNICORN 7/.test(txt) && /CSV/.test(txt), txt.slice(0, 160));
      if (await btn.count()) {
        await btn.click({timeout: 3000});
        await s.p.locator('.app').waitFor({state: 'visible', timeout: 30000});
        T.check('workspace shown', await s.p.locator('.app').isVisible());
        T.check('tutorial hidden', await s.p.locator('#tutorial').isHidden());
        await s.p.locator('#tl .tl-i[data-step="figure"]').waitFor({state: 'attached', timeout: 30000});
        const steps = await s.p.locator('#tl .tl-i[data-step]').count();
        T.check('example project open (full step timeline)', steps >= 10, `steps=${steps}`);
        await s.p.waitForFunction(() => { const li = document.querySelector('#tl li.cur'); return li && /IMAC/.test(li.innerText) && !/Reverse/.test(li.innerText); }, null, {timeout: 15000}).catch(() => {});
        const curTxt = await s.p.locator('#tl li.cur').innerText({timeout: 3000}).catch(() => '');
        T.check('IMAC step selected', /IMAC/.test(curTxt) && !/Reverse/.test(curTxt), curTxt.replace(/\s+/g, ' ').slice(0, 80));
      }
    } finally { await s.close(); }
  });

  await T.t('one-based-module-numbers-and-saved-idx', async () => {
    const s = await open(); errs.push(...s.errs);
    try {
      await tut(s.p); await mod(s.p, 0);
      const k = (await s.p.locator('#tutStage .tut-mod-kicker').textContent({timeout: 3000})).trim();
      T.check('first module reads Module 1 of 8', k === 'Module 1 of 8', k);
      const foot = (await s.p.locator('#tutStepCount').innerText({timeout: 3000})).trim();
      T.check('footer reads Module 1 / 8', foot === 'Module 1 / 8', foot);
      const nums = await s.p.$$eval('#tutList .tut-nav-num', a => a.map(x => x.textContent.trim()).join(','));
      T.check('nav badges 1 to 8', nums === '1,2,3,4,5,6,7,8', nums);
      await s.p.evaluate(() => localStorage.setItem('ppb-tutorial-progress', JSON.stringify({idx: 4, done: [], ans: {}})));
      await s.p.goto(s.p.url().split('#')[0] + '#tutorial'); await s.p.reload({waitUntil: 'domcontentloaded'});
      await s.p.locator('#tutorial').waitFor({state: 'visible', timeout: 10000});
      const k4 = (await s.p.locator('#tutStage .tut-mod-kicker').textContent({timeout: 3000})).trim();
      T.check('saved idx 4 opens the fifth module', k4 === 'Module 5 of 8', k4);
      const cur = await s.p.locator('#tutList .tut-nav-btn[aria-current="step"]').getAttribute('data-mod');
      T.check('fifth module is current in the nav', cur === '4', cur);
    } finally { await s.close(); }
  });

  await T.t('completion-follows-answers-and-reset-confirm', async () => {
    const s = await open(); errs.push(...s.errs);
    try {
      await tut(s.p); await mod(s.p, 0);
      await opt0(s.p, 0).click({timeout: 3000});
      T.check('correct answer gives 1 / 8 completed', await prog(s.p) === '1 / 8 completed', await prog(s.p));
      const retry = s.p.locator('#tutStage .tut-q').first().getByRole('button', {name: 'Try again'});
      T.check('Try again shown after an answer', await retry.count() === 1, `count=${await retry.count()}`);
      if (await retry.count()) {
        await retry.click({timeout: 3000});
        T.check('Try again clears the feedback', await s.p.locator('#tutStage .tut-fb').count() === 0);
      }
      await opt0(s.p, 1).click({timeout: 3000});
      T.check('wrong answer after a correct one gives 0 / 8 completed', await prog(s.p) === '0 / 8 completed', await prog(s.p));
      const chk = (await s.p.locator('#tutList .tut-nav-btn[data-mod="0"] .tut-nav-chk').innerText({timeout: 3000})).trim();
      T.check('checkmark removed', chk === '', chk);
      T.check('Try again shown after a wrong answer', await s.p.locator('#tutStage .tut-q').first().getByRole('button', {name: 'Try again'}).count() === 1);
      await opt0(s.p, 0).click({timeout: 3000});
      const before = await prog(s.p);
      let msg = '';
      s.p.once('dialog', d => { msg = d.message(); d.dismiss().catch(() => {}); });
      await s.p.locator('#tutResetBtn').click({timeout: 3000});
      await s.p.waitForTimeout(200);
      T.check('reset asks for confirmation', /Clear all tutorial progress and answers\?/.test(msg), msg);
      T.check('dismissing keeps the progress', before === '1 / 8 completed' && await prog(s.p) === before, `${before} -> ${await prog(s.p)}`);
      s.p.once('dialog', d => d.accept().catch(() => {}));
      await s.p.locator('#tutResetBtn').click({timeout: 3000});
      await s.p.waitForTimeout(200);
      T.check('accepting clears the progress', await prog(s.p) === '0 / 8 completed', await prog(s.p));
    } finally { await s.close(); }
  });

  await T.t('live-region-announces-feedback-only', async () => {
    const s = await open(); errs.push(...s.errs);
    try {
      await tut(s.p); await mod(s.p, 0);
      const live = await s.p.locator('#tutStage').getAttribute('aria-live');
      T.check('#tutStage has no aria-live', live === null, String(live));
      await opt0(s.p, 1).click({timeout: 3000});
      const fb = (await s.p.locator('#tutStage .tut-fb').first().innerText({timeout: 3000})).trim();
      const got = await s.p.evaluate(() => [...document.querySelectorAll('#tutorial [aria-live]:not([aria-live="off"])')].filter(el => !el.closest('#tutStage')).map(el => el.textContent.trim()));
      T.check('a live element outside the stage holds the feedback sentence', fb.length > 10 && got.some(t => t.includes(fb)), JSON.stringify(got).slice(0, 200));
      T.check('the live text is short (not the whole module)', got.every(t => t.length < fb.length + 40), String(got.map(t => t.length)));
    } finally { await s.close(); }
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  T.done();
})();
