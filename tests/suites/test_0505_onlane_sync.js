// quick: ^UI: gel lanes, panel layout and gel controls$
const {open, H, src, suite} = require('../lib/harness');

(async () => {
  const T = suite('test_0505_onlane_sync');

  await T.t('project_onlane_marker_sync', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await h.newProject('onLane sync');
      await h.addRun(src('his'));

      await p.setInputFiles('#gelFile', src('gel'));
      await p.waitForFunction(() => document.querySelector('#ln1') && document.querySelector('#la1') && document.querySelectorAll('#bandTable tr').length >= 3, null, {timeout: 15000});

      if (!(await p.isVisible('#ln1'))) await p.click('details[data-sub="glanes"] > summary');

      await p.focus('#ln1');
      await p.keyboard.press('Control+A');
      await p.keyboard.type('M');
      await h.wait(150);

      const la1Val = await p.$eval('#la1', e => e.value);
      const la1Title = await p.$eval('#la1', e => e.title);
      const activeId = await p.evaluate(() => document.activeElement && document.activeElement.id);
      const bandRow2Col3 = await p.$eval('#bandTable', tbl => {
        const dataRows = [...tbl.querySelectorAll('tr')].filter(r => !r.querySelector('th') && r.cells.length >= 3);
        return dataRows[1] ? dataRows[1].cells[2].textContent.trim() : '';
      });

      T.check('la1_synced_to_marker', la1Val === 'marker' && la1Title === 'Ladder', JSON.stringify({la1Val, la1Title}));
      T.check('ln1_retains_active_focus', activeId === 'ln1', `activeElement=${activeId}`);
      T.check('band_table_row2_col3_is_ladder', bandRow2Col3 === 'Ladder', `bandRow2Col3=${bandRow2Col3}`);
      T.check('project_no_page_errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('ambiguous_and_sidebar_sync', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await p.click('#homeQuick');
      await h.wait(300);
      await h.dropFiles([src('his'), src('q')]);
      const r2Id = await p.$$eval('#list .trace.run', els => els[1] ? els[1].dataset.id : '');

      await p.setInputFiles('#gelFile', src('gel'));
      await p.waitForFunction(() => document.querySelector('#g-n') && document.querySelector('#ln1'), null, {timeout: 15000});

      if (!(await p.isVisible('#g-n'))) await p.click('details[data-sub="glanes"] > summary');
      await p.fill('#g-n', '3');
      await p.dispatchEvent('#g-n', 'change');
      await p.selectOption('#list .gelc [data-k="runId"]', '');
      await p.click('#g-match');
      await h.wait(200);

      /* Typing shared fraction 'T3' in #ln1 flags row 1 as ambiguous (.lrow.amb) in place without losing focus */
      await p.focus('#ln1');
      await p.keyboard.press('Control+A');
      await p.keyboard.type('T3');
      await h.wait(150);

      const ambState = await p.$eval('#ln1', el => {
        const row = el.closest('.lrow'), sel = document.getElementById('la1');
        return {
          active: document.activeElement && document.activeElement.id,
          amb: row.classList.contains('amb'),
          rowTitle: row.getAttribute('title') || '',
          selVal: sel.value,
          selTitle: sel.title
        };
      });
      T.check('ambiguous_fraction_flagged_in_place',
        ambState.active === 'ln1' &&
        ambState.amb &&
        /T3 is a fraction in 2 runs/.test(ambState.rowTitle) &&
        ambState.selVal === '' &&
        ambState.selTitle === 'Not shown with a run',
        JSON.stringify(ambState));

      /* Typing 'Q pool' in neighbour #ln2 resolves both #la2 and #la1 to r2, clears .lrow.amb, and updates sidebar cards via renderList() */
      await p.focus('#ln2');
      await p.keyboard.press('Control+A');
      await p.keyboard.type('Q pool');
      await h.wait(150);

      const resolved = await p.evaluate(([rid]) => {
        const row1 = document.getElementById('ln1').closest('.lrow');
        const sel1 = document.getElementById('la1'), sel2 = document.getElementById('la2');
        const run2Meta = (document.querySelector(`#list .trace.run[data-id="${rid}"] .meta`) || {}).textContent || '';
        const gelRunSel = (document.querySelector('#list .gelc [data-k="runId"]') || {}).value || '';
        return {
          active: document.activeElement && document.activeElement.id,
          row1Amb: row1.classList.contains('amb'),
          row1Title: row1.getAttribute('title'),
          sel1Val: sel1.value,
          sel2Val: sel2.value,
          run2Meta,
          gelRunSel
        };
      }, [r2Id]);
      T.check('neighbour_label_resolves_ambiguity_and_syncs_sidebar',
        resolved.active === 'ln2' &&
        !resolved.row1Amb &&
        resolved.row1Title === null &&
        resolved.sel1Val === r2Id &&
        resolved.sel2Val === r2Id &&
        /1 gel/.test(resolved.run2Meta) &&
        resolved.gelRunSel === r2Id,
        JSON.stringify(resolved));
      T.check('quick_no_page_errors', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
