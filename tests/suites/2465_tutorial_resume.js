// quick: ^(home|tutorial)
// The tutorial is easy to come back to (#2465): opening it puts #tutorial in the address so a reload reopens it at the
// saved module, Home shows a Resume line once a module is done, and an open project has a Tutorial button in its bar.
const {open, suite} = require('../lib/harness');
const until = (p, fn, arg, ms) => p.waitForFunction(fn, arg, {timeout: ms, polling: 50}).then(() => true, () => false);

(async () => {
  const T = suite('2465_tutorial_resume'), {p, errs, close} = await open();
  const vis = sel => p.locator(sel).isVisible().catch(() => false);

  await T.t('reload-reopens-tutorial', async () => {
    await p.locator('#homeTutorial').click({timeout: 3000});
    await p.locator('#tutorial').waitFor({state: 'visible', timeout: 3000});
    await p.locator('#tutList .tut-nav-btn[data-mod="0"]').click({timeout: 3000});
    await p.locator('#tutStage button.tut-opt[data-qi="0"][data-oi="0"]').click({timeout: 3000});
    const before = (await p.locator('#tutProgText').innerText({timeout: 3000})).trim();
    T.check('module 0 Quick Check completed', before === '1 / 8 completed', before);
    await p.reload({waitUntil: 'domcontentloaded'});
    await until(p, () => { const t = document.getElementById('tutorial'), h = document.getElementById('home'); return !!(t && h && (!t.hidden || !h.hidden)); }, null, 5000);
    await p.waitForTimeout(300);
    T.check('tutorial visible after a reload', await vis('#tutorial'), p.url());
    T.check('Home not shown after a reload in the tutorial', !(await vis('#home')));
    const prog = await vis('#tutProgText') ? (await p.locator('#tutProgText').innerText({timeout: 3000})).trim() : '';
    T.check('reloaded tutorial shows 1 / 8 completed', prog === '1 / 8 completed', prog);
  });

  await T.t('home-resume-line', async () => {
    if (!(await vis('#homeBtn'))) { await p.goto(p.url().split('#')[0]); await p.waitForTimeout(500); }
    else await p.locator('#homeBtn').click({timeout: 3000});
    await p.locator('#home').waitFor({state: 'visible', timeout: 3000});
    T.check('address no longer ends in #tutorial on Home', !/#tutorial$/.test(p.url()), p.url());
    const r = p.locator('#homeTutResume');
    const shown = await r.isVisible().catch(() => false);
    T.check('Resume line shown under the Tutorial button', shown);
    const txt = shown ? (await r.innerText({timeout: 3000})).trim() : '';
    T.check('Resume line reads 1 / 8', /^1 \/ 8 modules done · Resume$/.test(txt), txt);
    if (shown) {
      const tb = await p.locator('#homeTutorial').boundingBox(), rb = await r.boundingBox();
      T.check('Resume line sits under the Tutorial button', !!(tb && rb && rb.y >= tb.y + tb.height - 1 && rb.x < tb.x + tb.width && rb.x + rb.width > tb.x), JSON.stringify({tb, rb}));
      await r.click({timeout: 3000});
      await p.locator('#tutorial').waitFor({state: 'visible', timeout: 3000}).catch(() => {});
    }
    T.check('Resume opens the tutorial', await vis('#tutorial'));
    const cur = await p.locator('#tutList .tut-nav-btn[aria-current="step"]').getAttribute('data-mod', {timeout: 1000}).catch(() => null);
    T.check('Resume opens the saved module', cur === '0', String(cur));
  });

  await T.t('project-bar-tutorial-button', async () => {
    if (!(await vis('#home'))) { await p.goto(p.url().split('#')[0]); await p.reload({waitUntil: 'domcontentloaded'}); }
    await p.locator('#home').waitFor({state: 'visible', timeout: 5000});
    await p.locator('#homeExample').click({timeout: 3000});
    await until(p, () => document.body.classList.contains('proj') && !!document.querySelector('#tl .tl-i'), null, 8000);
    T.check('example project open', await p.evaluate(() => document.body.classList.contains('proj')));
    const b = p.locator('#projTutorial'), shown = await b.isVisible().catch(() => false);
    T.check('Tutorial button in the project bar', shown && await p.evaluate(() => { const x = document.getElementById('projTutorial'); return !!(x && x.closest('#projBar')); }));
    if (shown) { await b.click({timeout: 3000}); await p.locator('#tutorial').waitFor({state: 'visible', timeout: 3000}).catch(() => {}); }
    T.check('project-bar Tutorial opens the tutorial', await vis('#tutorial'));
    T.check('the project is left as Home leaves it', !(await vis('#projBar')) && !(await p.evaluate(() => document.body.classList.contains('proj'))) && !(await vis('.app')));
    T.check('address ends in #tutorial', /#tutorial$/.test(p.url()), p.url());
    await p.locator('#homeBtn').click({timeout: 3000});
    await p.locator('#home').waitFor({state: 'visible', timeout: 3000});
    await until(p, () => document.querySelectorAll('#projList .pcard').length > 0, null, 5000);
    const n = await p.locator('#projList .pcard').count();
    T.check('the example project was saved when the tutorial opened', n === 1, `pcards=${n}`);
  });

  /* #2560: paintHomeTut built the Resume tooltip from the raw 0-based index, so a saved index of 3 offered "Module 3"
     and the module it then opened read "Module 4 of 8". #2469 made every other module number 1-based. */
  await T.t('resume-tooltip-is-one-based', async () => {
    await p.goto(p.url().split('#')[0]);
    await p.evaluate(() => localStorage.setItem('ppb-tutorial-progress', JSON.stringify({idx: 3, done: [0], ans: {'0:0': 0}})));
    await p.reload({waitUntil: 'domcontentloaded'});
    await p.locator('#home').waitFor({state: 'visible', timeout: 10000});
    const r = p.locator('#homeTutResume');
    await r.waitFor({state: 'visible', timeout: 5000});
    const title = (await r.getAttribute('title')) || '';
    T.check('Resume tooltip names Module 4 for a saved index of 3', /Module 4\b/.test(title) && !/Module 3\b/.test(title), title);
    await r.click({timeout: 3000});
    await p.locator('#tutorial').waitFor({state: 'visible', timeout: 5000});
    const k = (await p.locator('#tutStage .tut-mod-kicker').textContent({timeout: 3000})).trim();
    T.check('the module it opens is the one the tooltip named', k === 'Module 4 of 8' && /Module 4\b/.test(title), `${title} :: ${k}`);
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
