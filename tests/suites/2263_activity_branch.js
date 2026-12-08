// 2263 enzyme activity is a branch of its own after the purification steps: a column step (reverse IMAC included) does not offer an assay,
// the step list has an Enzyme activity group after Purification, and the assay editor is shown on its own steps only. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2263_activity_branch');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  const vis = s => p.locator(s).first().isVisible().catch(() => false);
  const rows = () => p.$$eval('#tl > li', els => els.map(e => { const hd = e.querySelector('.tl-h > span'), b = e.querySelector('[data-step]'); return hd ? '#' + hd.textContent.trim() : b ? b.dataset.step : 'add'; }));
  try {
    await h.newProject('Branch'); await h.addRun(src('his')); await h.addRun(src('ortho')); await h.wait(300);
    const runs = (await rows()).filter(k => k.startsWith('run:'));
    for (const [i, k] of runs.entries()) { await h.step(k); await h.wait(200);
      const n = await p.locator('#stepSheet button, #panel button').filter({hasText: 'Add activity assay', visible: true}).evaluateAll(es => es.filter(e => !e.closest('#tl')).length);
      T.check(`run-step-${i + 1}.no-assay-button`, n === 0, `${n} on ${k}`); }
    T.check('two-columns', runs.length === 2, JSON.stringify(runs));
    const L = await rows(), g = L.indexOf('#Enzyme activity');
    T.check('group-after-purification', g > L.indexOf('#Purification') && g > L.lastIndexOf(runs[runs.length - 1]) && g < L.indexOf('#Results'), JSON.stringify(L));
    const btn = p.locator('#tl').getByText('Add activity assay'), has = await btn.count() > 0;
    T.check('group-add-button', has);
    if (has) {
      const prog0 = await p.textContent('#stepsProg');
      await btn.click(); await h.wait(300);
      const card = p.locator('#assayPanel .assay-card').first();
      const st = await p.getAttribute('#tl li.cur [data-step]', 'data-step').catch(() => '');
      T.check('opens-own-step', /^assay:/.test(st) && await card.isVisible(), st);
      T.check('not-tied-to-column', (await card.getAttribute('data-assay-mode')) === 'steps' && (await card.locator('[data-ak="runId"]').inputValue()) === '', prog0);
      const L2 = await rows(); T.check('step-inside-group', L2.indexOf(st) === L2.indexOf('#Enzyme activity') + 1, JSON.stringify(L2));
      await h.step(runs[1]); await h.wait(250);
      T.check('editor-hidden-on-column', !(await vis('#assayPanel')));
      await h.step(st); await h.wait(250);
      T.check('editor-back-on-step', await vis('#assayPanel'));
      /* linking a column, then hiding it from the figure, must not lose the step */
      await card.locator('[data-ak="mode"]').selectOption('fractions'); await h.wait(150);
      await card.locator('[data-ak="runId"]').selectOption(runs[0].slice(4)); await h.wait(250);
      T.check('linked-fractions-stays', await vis('#assayPanel') && (await p.getAttribute('#tl li.cur [data-step]', 'data-step')) === st);
      await p.click('#assayPasteToggle'); await p.fill('#assayPaste', 'Fraction,Rep1,Rep2\nT3,0.12,0.14\nT4,0.32,0.30\nT5,0.10,0.11'); await p.click('#assayPasteGo'); await h.wait(400);
      const tr = await h.svgBoxes(await h.exportSvg(), '.assay-track'), tx = tr.texts.map(t => t.t.trim());
      T.check('linked-fractions-shows-chromatogram', !!tr.box && tx.some(t => /Absorbance|A280|mAU/.test(t)), JSON.stringify(tx));
      { const b = await p.locator('#paper svg').boundingBox(); await p.mouse.move(b.x + b.width*0.4, b.y + b.height*0.5); await p.mouse.down(); await p.mouse.move(b.x + b.width*0.6, b.y + b.height*0.5, {steps: 4}); await p.mouse.up(); await h.wait(200); }
      await p.locator('#assayPanel [data-ad="visible"]').first().uncheck(); await h.wait(250);
      await h.step(runs[0]); await h.wait(200); await h.step(st); await h.wait(250);
      T.check('hidden-from-figure-stays-reachable', await vis('#assayPanel'));
      await p.locator('#assayPanel [data-assay-del]').first().click(); await h.wait(250);
      T.check('delete-leaves-branch', !(await vis('#assayPanel')) && !(await rows()).includes(st));
    }
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
