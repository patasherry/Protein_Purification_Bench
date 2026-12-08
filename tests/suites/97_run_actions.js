// 97 run actions: moving and removing a run sit at the bottom, in words, and not as bare icons beside the run's name.
// In a project the step's own Move and Remove buttons are the only ones shown. In Quick-Figure mode the card ends with them.
const {open, H, src, suite} = require('../lib/harness');

/* the visible buttons on the run card's title row, and the visible move and remove buttons with their text and place */
const look = p => p.evaluate(() => { const vis = e => e.getClientRects().length > 0, card = [...document.querySelectorAll('#list .trace.run')].find(c => c.classList.contains('sel')) || document.querySelector('#list .trace.run');
  const name = card.querySelector('[data-k="name"]').getBoundingClientRect(), pool = card.querySelector('[data-k="shade"]').getBoundingClientRect();
  const btns = [...card.querySelectorAll('button')].filter(vis).map(b => { const r = b.getBoundingClientRect(); return {t: b.textContent.trim(), act: b.dataset.act || '', y: r.top + r.height / 2}; });
  return {poolBottom: pool.bottom, besideName: btns.filter(b => b.y > name.top && b.y < name.bottom).map(b => b.t), acts: btns.filter(b => b.act === 'up' || b.act === 'del')}; });

(async () => {
  const T = suite('97_run_actions');
  for (const w of [1440, 390]) {
    const {p, errs, close} = await open({width: w, height: 900}), h = H(p);
    await T.t(`project-${w}`, async () => {
      await h.newProject('Run actions'); await h.addRun(src('his')); await h.addRun(src('q'));
      const a = await look(p);
      T.check(`project-${w}/nothing-beside-the-name`, !a.besideName.length, JSON.stringify(a));
      T.check(`project-${w}/one-set-of-buttons`, !a.acts.length && await p.isVisible('#ssActs [data-move="-1"]') && await p.isVisible('#ssActs [data-remove]'), JSON.stringify(a));
    });
    if (w === 1440) await T.t('project-undo', async () => {
      /* a branch from the first run, then that run removed and brought back */
      const ks = (await h.timeline()).filter(x => x.k.startsWith('run:')).map(x => x.k);
      await h.addRun(src('s200')); const k3 = (await h.timeline()).filter(x => x.k.startsWith('run:')).map(x => x.k).find(k => !ks.includes(k));
      await h.step(k3); await p.selectOption('#ssFrom', ks[0].slice(4)); await h.wait(300);
      await h.step(ks[0]); await p.click('#ssActs [data-remove]'); await h.wait(700); await p.click('#ssActs [data-remove]'); await h.wait(500);
      T.check('project-undo/removed', !(await h.timeline()).some(x => x.k === ks[0]));
      await p.locator('#toast .pill button', {hasText: 'Undo'}).click(); await h.wait(500);
      T.check('project-undo/back', (await h.timeline()).some(x => x.k === ks[0]));
      await h.step(k3);
      T.check('project-undo/branch-back', await p.inputValue('#ssFrom') === ks[0].slice(4), await p.inputValue('#ssFrom'));
    });
    T.check(`project-${w}/no-page-errors`, !errs.length, errs.join(' | '));
    await close();
  }
  for (const w of [1440, 390]) {
    const {p, errs, close} = await open({width: w, height: 900}), h = H(p);
    await T.t(`quick-${w}`, async () => {
      await p.click('#homeQuick'); await h.wait(500); await h.dropFiles([src('his'), src('q')]); await h.wait(500);
      const ids = () => p.$$eval('#list .trace.run', c => c.map(x => x.dataset.id));
      const before = await ids(), card = p.locator(`#list .trace.run[data-id="${before[1]}"]`);
      await card.locator('[data-k="name"]').scrollIntoViewIfNeeded();
      if (!(await card.locator('.meta').isVisible())) { await card.click({position: {x: 4, y: 4}}); await h.wait(400); }
      const a = await look(p);
      T.check(`quick-${w}/nothing-beside-the-name`, !a.besideName.length, JSON.stringify(a));
      T.check(`quick-${w}/at-the-bottom-in-words`, a.acts.map(b => b.t).join() === 'Move earlier,Remove run' && a.acts.every(b => b.y > a.poolBottom), JSON.stringify(a));
      await card.locator('[data-act="up"]').click(); await h.wait(400);
      const moved = await ids();
      T.check(`quick-${w}/moves`, moved[0] === before[1] && moved[1] === before[0], moved.join());
      await p.locator(`#list .trace.run[data-id="${before[1]}"] [data-act="del"]`).click(); await h.wait(400);
      T.check(`quick-${w}/removes`, (await ids()).join() === before[0], (await ids()).join());
    });
    T.check(`quick-${w}/no-page-errors`, !errs.length, errs.join(' | '));
    await close();
  }
  T.done();
})();
