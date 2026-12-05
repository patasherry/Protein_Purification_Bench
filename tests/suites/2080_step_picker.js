// 2080 Choose steps: optionally add cleavage and non-chromatogram purification steps at the start (#2128).
// UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2080_step_picker');
  const {p, errs, close} = await open(), h = H(p);
  p.setDefaultTimeout(10000);
  try {
    await T.t('choose_steps_purification_plan', async () => {
      await p.waitForSelector('#npSteps summary', {state: 'visible'});
      const defChecked = await p.locator('#npSteps input[data-np-step]:checked').count();
      T.check('none-ticked-by-default', defChecked === 0, `checked=${defChecked}`);

      await p.click('#npSteps summary');
      await p.check('#npSteps input[data-np-step="cleave"]');
      await p.check('#npSteps input[data-np-step="man:column"]');
      await p.fill('#npName', 'Step picker test');
      await p.click('#newProj button[type=submit]');
      await p.waitForFunction(() => document.body.classList.contains('proj') && !!document.querySelector('#tl .tl-i'), {timeout: 10000});
      await h.wait(200);

      const purif = await p.evaluate(() => {
        const items = [...document.querySelectorAll('#tl > li')];
        const idx = items.findIndex(li => li.classList.contains('tl-head') && /Purification/i.test(li.textContent || ''));
        if (idx < 0) return {found: false, steps: [], addBeforeEnd: false};
        const steps = [];
        let addIdx = -1;
        for (let i = idx + 1; i < items.length; i++) {
          const li = items[i];
          if (li.classList.contains('tl-head')) break;
          if (li.classList.contains('tl-addrow')) { addIdx = i; break; }
          const btn = li.querySelector('.tl-i[data-step]');
          if (btn) steps.push({k: btn.dataset.step, t: (btn.querySelector('.tt') || {}).textContent || ''});
        }
        return {found: true, steps, hasAdd: addIdx > idx};
      });
      T.check(
        'purification-group-order-before-add',
        purif.found && purif.hasAdd && purif.steps.length === 2 && purif.steps[0].k === 'cleave' && /^man:/.test(purif.steps[1].k),
        JSON.stringify(purif)
      );

      // Empty placeholder steps add nothing to summary table or Methods until filled in
      await h.step('figure');
      await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; });
      await h.wait(300);
      const sumRows = await p.locator('#sumTable tr').count();
      const meth = await h.methods();
      T.check('empty-placeholders-not-in-summary-or-methods', sumRows <= 1 && !/Tag removal|Gravity column|column or resin/i.test(meth), `sumRows=${sumRows} meth=${meth}`);

      // Removing one leaves the other
      await h.step(purif.steps[1].k);
      await h.wait(200);
      await p.click('#ssActs [data-remove="1"]');
      await h.wait(700);
      await p.click('#ssActs [data-remove="1"]');
      await h.wait(300);
      const tlAfter = await h.timeline();
      T.check(
        'removing-one-leaves-the-other',
        tlAfter.some(x => x.k === 'cleave') && !tlAfter.some(x => x.k === purif.steps[1].k),
        JSON.stringify(tlAfter.map(x => x.k))
      );

      // Returning home resets checkboxes
      await p.click('#homeBtn');
      await p.waitForSelector('#npSteps', {state: 'visible'});
      const afterReset = await p.locator('#npSteps input[data-np-step]:checked').count();
      T.check('home-resets-checkboxes', afterReset === 0, `checked=${afterReset}`);
    });
  } finally {
    T.check('no page errors', !errs.length, errs.join(' | '));
    await close();
  }
  T.done();
})();
