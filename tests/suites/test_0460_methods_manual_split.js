// quick: ^run conditions: column, buffers, flow, temperature, gradient, load, fractions$
const {open, H, src, suite} = require('../lib/harness');

const openFolds = loc =>
  loc.evaluate(el => {
    for (let cur = el; cur && cur !== document.body; cur = cur.parentElement) {
      if (cur.tagName === 'DETAILS') cur.open = true;
    }
  });

(async () => {
  const T = suite('test_0460_methods_manual_split');
  const {p, errs, close} = await open(), h = H(p);
  p.setDefaultTimeout(15000);
  try {
    await T.t('manual_parallel_branch_methods_prose', async () => {
      await h.newProject('Manual split');
      await h.gb(src('gb'));
      await h.addRun(src('his'));
      await h.pool('T1-T6');
      const imacKey = (await h.timeline()).find(x => /^run:/.test(x.k)).k;
      const imacId = imacKey.slice(4);

      await h.addRun(src('q'));

      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="man:batch"]');
      await p.waitForSelector('#man-resin', {state: 'visible', timeout: 10000});
      const manKey = (await h.timeline()).find(x => /^man:/.test(x.k)).k;

      await p.fill('#man-resin', 'Ni-NTA agarose');
      await p.dispatchEvent('#man-resin', 'change');
      await p.selectOption('#ssFrom', imacId);
      await h.wait(300);

      await h.step('figure');
      await p.evaluate(() => {
        const b = document.getElementById('methodsBox');
        if (b) b.open = true;
      });
      await h.wait(300);

      const m1 = await h.methods();
      T.check(
        'manual_split_names_resin_and_panel_without_step_0',
        !/step 0/i.test(m1) &&
          !/the column \(step 0/i.test(m1) &&
          /The IMAC pool was split:/.test(m1) &&
          /step 2, panel C/.test(m1) &&
          /to Ni-NTA agarose \(panel D\)\./.test(m1),
        m1
      );

      /* Toggle panel letters off: manual child omits parenthetical altogether, chromatogram child keeps (step 2) */
      if ((await p.getAttribute('#moreBtn', 'aria-expanded')) !== 'true') {
        await p.click('#moreBtn').catch(() => {});
      }
      const wfLet = p.locator('#o-wfLetters');
      await openFolds(wfLet);
      if (await wfLet.isChecked()) await wfLet.uncheck();
      await h.wait(250);

      const m2 = await h.methods();
      T.check(
        'manual_split_omits_parenthetical_when_letters_off',
        !/step 0/i.test(m2) &&
          !/\(\s*\)/.test(m2) &&
          /\(step 2\)/.test(m2) &&
          /to Ni-NTA agarose\./.test(m2),
        m2
      );

      await wfLet.check();
      await h.wait(200);

      /* Clear resin: falls back to lowercased manual step title ("batch binding") instead of "the column" */
      await h.step(manKey);
      await p.fill('#man-resin', '');
      await p.dispatchEvent('#man-resin', 'change');
      await h.wait(200);

      await h.step('figure');
      await h.wait(250);
      const m3 = await h.methods();
      T.check(
        'manual_split_falls_back_to_step_title_when_resin_blank',
        !/step 0/i.test(m3) &&
          !/to the column/i.test(m3) &&
          /to batch binding \(panel D\)\./.test(m3),
        m3
      );
    });

    /* #2572: the manual step kind "Dialysis or buffer exchange" covers two different operations. A buffer exchange
       run on a desalting column must not be written up as dialysis, while a membrane device still must be. */
    await T.t('dialysis_kind_follows_the_device_recorded', async () => {
      await p.click('#homeBtn');
      await p.waitForSelector('#npName', {state: 'visible'});
      await h.newProject('Buffer exchange device');
      await h.addRun(src('his'));
      await h.pool('T1-T6');

      await p.click('#tl [data-addmenu]');
      await p.click('#tl [data-addstep="man:dialysis"]');
      await p.waitForSelector('#man-resin', {state: 'visible', timeout: 10000});
      const manKey = (await h.timeline()).find(x => /^man:/.test(x.k)).k;

      const setDevice = async dev => {
        await h.step(manKey);
        await p.fill('#man-resin', dev);
        await p.dispatchEvent('#man-resin', 'change');
        await p.fill('#man-buffer', '50 mM Tris-HCl pH 8.0, 150 mM NaCl');
        await p.dispatchEvent('#man-buffer', 'change');
        await h.wait(300);
        await h.step('figure');
        await h.wait(300);
        return h.methods();
      };

      /* the clause after the panel head: the step's own default title is still "Dialysis" (MAN_NAME.dialysis),
         which is a separate job, so assert on what the sentence says was done, not on the step name */
      const clause = (s, dev) => { const sent = (s.match(new RegExp('[^.]*' + dev.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[^.]*\\.')) || [''])[0];
        const i = sent.indexOf(': '); return (i < 0 ? sent : sent.slice(i + 2)).trim() || '(no sentence naming the device)'; };

      const col = await setDevice('Sephadex G-25');
      const colSent = clause(col, 'Sephadex G-25');
      T.check(
        'desalting_column_is_not_called_dialysis',
        !/dialy/i.test(colSent) && /buffer exchanged on Sephadex G-25 column/.test(colSent),
        colSent
      );

      /* the device text may already name its format, in any of several shapes: no noun is appended after it */
      for (const dev of ['PD-10 desalting columns', 'HiTrap Desalting column (5 mL)', 'Zeba spin desalting plate']) {
        const s = clause(await setDevice(dev), dev);
        T.check(
          'no_duplicate_format_noun.' + dev.replace(/[^a-z0-9]+/gi, '_'),
          !/\b(columns?|plates?) column\b/i.test(s) && !/dialy/i.test(s),
          s
        );
      }

      const mem = await setDevice('10 kDa MWCO dialysis cassette');
      const memSent = clause(mem, '10 kDa MWCO dialysis cassette');
      T.check(
        'membrane_device_still_says_dialyzed',
        /dialyzed/i.test(memSent) && /10 kDa MWCO dialysis cassette/.test(memSent),
        memSent
      );
    });
    T.check('no_page_errors', !errs.length, errs.join(' | '));
  } finally {
    await close();
  }
  T.done();
})();
