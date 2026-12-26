// quick: ^gels$
// quick: ^UI$
// quick: ^UI: gel lanes
// quick: ^what to do next
const {open, H, suite, fs} = require('../lib/harness');

function makeSynthAktaCsv(fracVolMl, peakCenterMl) {
  const lines = [
    'Chrom.1\t\tChrom.1\t',
    'UV 1_280\t\tFraction\t',
    'ml\tmAU\tml\tFraction'
  ];
  const fracs = [];
  for (let k = 1; k <= 8; k++) fracs.push([+(k * fracVolMl).toFixed(2), `T${k}`]);
  fracs.push([+(9 * fracVolMl).toFixed(2), 'Waste']);
  const maxMl = 10 * fracVolMl;
  const n = Math.round(maxMl / 0.1) + 1;
  for (let i = 0; i < n; i++) {
    const x = +(i * 0.1).toFixed(2);
    const y = +(220 * Math.exp(-0.5 * Math.pow((x - peakCenterMl) / 1.1, 2))).toFixed(3);
    const f = i < fracs.length ? `${fracs[i][0]}\t"${fracs[i][1]}"` : '\t';
    lines.push(`${x}\t${y}\t${f}`);
  }
  return lines.join('\r\n');
}

async function makeSynthGelPng(p, nLanes) {
  const b64 = await p.evaluate(n => {
    const lw = 80, W = n * lw, Hh = 300;
    const c = document.createElement('canvas');
    c.width = W;
    c.height = Hh;
    const ctx = c.getContext('2d');
    const im = ctx.createImageData(W, Hh);
    for (let y = 0; y < Hh; y++) {
      for (let x = 0; x < W; x++) {
        const lane = Math.floor(x / lw);
        const dx = Math.abs((x % lw) - lw / 2);
        const w = Math.exp(-0.5 * Math.pow(dx / 18, 6));
        const bands = lane === 0
          ? [[55, 70, 4], [115, 70, 4], [175, 70, 4], [235, 75, 4]]
          : [[115, 130, 7], [195, 45, 7]];
        const dark = bands.reduce((s, [mu, h, sd]) => s + h * Math.exp(-0.5 * Math.pow((y - mu) / sd, 2)), 0) * w;
        const v = Math.round(Math.max(18, 242 - dark));
        const j = 4 * (W * y + x);
        im.data[j] = im.data[j + 1] = im.data[j + 2] = v;
        im.data[j + 3] = 255;
      }
    }
    ctx.putImageData(im, 0, 0);
    return c.toDataURL('image/png').split(',')[1];
  }, nLanes);
  return Buffer.from(b64, 'base64');
}

async function ensureSectionOpen(p, sub) {
  const sel = `details[data-sub="${sub}"]`;
  await p.evaluate(s => {
    const d = document.querySelector(s);
    if (!d) return;
    let cur = d;
    while (cur && cur !== document.body) {
      if (cur.tagName === 'DETAILS') cur.open = true;
      if (cur.classList && cur.classList.contains('collapsed')) cur.classList.remove('collapsed');
      cur = cur.parentElement;
    }
  }, sel);
}

async function readLaneRows(p) {
  return p.evaluate(() => {
    const out = [];
    for (let i = 0; ; i++) {
      const inp = document.getElementById('ln' + i);
      const sel = document.getElementById('la' + i);
      if (!inp || !sel) break;
      const row = inp.closest('.lrow');
      const badges = [...row.querySelectorAll('small, .delta-badge')].filter(el => !el.hidden && el.offsetParent !== null);
      const stateText = badges.map(el => el.textContent.trim()).filter(Boolean).join(' ');
      const btn = [...row.querySelectorAll('button')].find(b => /confirm/i.test(b.textContent || '') && !b.hidden && b.offsetParent !== null);
      const cs = getComputedStyle(row);
      const selCs = getComputedStyle(sel);
      out.push({
        i,
        label: inp.value,
        selVal: sel.value,
        stateText,
        amb: row.classList.contains('amb'),
        tintedBg: cs.backgroundColor !== 'rgba(0, 0, 0, 0)' && cs.backgroundColor !== 'transparent',
        selBoxShadow: selCs.boxShadow,
        rowTitle: row.getAttribute('title') || '',
        hasConfirm: !!btn
      });
    }
    return out;
  });
}

async function readPrepRows(p, indices) {
  return p.evaluate(idxs => idxs.map(i => {
    const sel = document.getElementById('la' + i);
    const vf = document.getElementById('glp-vfrac-' + i);
    const vl = document.getElementById('glp-vload-' + i);
    const inf = document.getElementById('glp-info-' + i);
    return {
      i,
      selVal: sel ? sel.value : '',
      vfracPlaceholder: vf ? vf.placeholder : '',
      vloadVal: vl ? vl.value : '',
      infoText: inf ? inf.textContent.trim() : ''
    };
  }), indices);
}

(async () => {
  const T = suite('2678_lane_match_state');

  await T.t('two_runs_states_confirm_numbers_and_roundtrip', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await h.newProject('Lane Match State');

      /* Run Alpha: 1 mL fractions T1-T8, pools T3-T5. Run Beta: 2 mL fractions T1-T8, pools T6-T7. */
      await h.addRun({name: 'Run_Alpha.csv', mimeType: 'text/csv', buffer: Buffer.from(makeSynthAktaCsv(1.0, 4.5))});
      await h.addRun({name: 'Run_Beta.csv', mimeType: 'text/csv', buffer: Buffer.from(makeSynthAktaCsv(2.0, 14.0))});

      const runMeta = await p.$$eval('#list .trace.run', cards => cards.map(c => ({
        id: c.dataset.id,
        name: (c.querySelector('[data-k="name"]') || {}).value || ''
      })));
      const runA = runMeta.find(r => /Alpha/i.test(r.name));
      const runB = runMeta.find(r => /Beta/i.test(r.name));
      T.check('two_synthetic_runs_loaded', !!(runA && runB && runA.id !== runB.id), JSON.stringify(runMeta));

      await h.step('run:' + runA.id);
      await p.fill(`#sh${runA.id}`, 'T3-T5');
      await p.dispatchEvent(`#sh${runA.id}`, 'change');
      await h.step('run:' + runB.id);
      await p.fill(`#sh${runB.id}`, 'T6-T7');
      await p.dispatchEvent(`#sh${runB.id}`, 'change');
      await h.wait(200);

      const gelPng = await makeSynthGelPng(p, 6);
      await p.setInputFiles('#gelFile', {name: 'synth_gel.png', mimeType: 'image/png', buffer: gelPng});
      await p.waitForFunction(() => document.querySelector('#g-n') && document.querySelector('#g-labels'), null, {timeout: 15000});

      await ensureSectionOpen(p, 'glanes');
      await p.fill('#g-n', '6');
      await p.dispatchEvent('#g-n', 'change');
      await p.fill('#g-labels', 'M, Lys, FT, T2, T3, T99');
      await p.dispatchEvent('#g-labels', 'input');
      await p.dispatchEvent('#g-labels', 'change');
      await p.click('#g-match');
      await h.wait(250);

      /* 1. Verify initial states: M -> Ladder; T3 -> Matched; T2, Lys, FT -> Suggested (T2 tooltip names both runs); T99 -> Unmatched */
      const rows0 = await readLaneRows(p);
      const byLab0 = Object.fromEntries(rows0.map(r => [r.label, r]));

      T.check('ladder_shows_ladder_state',
        byLab0.M && byLab0.M.stateText === 'Ladder' && !byLab0.M.amb && !byLab0.M.hasConfirm,
        JSON.stringify(byLab0.M));

      T.check('t3_shows_matched_to_run_alpha',
        byLab0.T3 && byLab0.T3.stateText === 'Matched' && byLab0.T3.selVal === runA.id && !byLab0.T3.amb && !byLab0.T3.hasConfirm && byLab0.T3.rowTitle === '',
        JSON.stringify(byLab0.T3));

      T.check('t2_shows_suggested_tinted_tooltip_names_both_runs_and_confirm',
        byLab0.T2 &&
        byLab0.T2.stateText === 'Suggested' &&
        byLab0.T2.amb &&
        byLab0.T2.tintedBg &&
        byLab0.T2.hasConfirm &&
        byLab0.T2.rowTitle.includes(runA.name) &&
        byLab0.T2.rowTitle.includes(runB.name),
        JSON.stringify(byLab0.T2));

      T.check('lys_and_ft_show_suggested_tinted_with_confirm',
        byLab0.Lys && byLab0.FT &&
        byLab0.Lys.stateText === 'Suggested' && byLab0.Lys.amb && byLab0.Lys.tintedBg && byLab0.Lys.hasConfirm &&
        byLab0.FT.stateText === 'Suggested' && byLab0.FT.amb && byLab0.FT.tintedBg && byLab0.FT.hasConfirm,
        JSON.stringify({Lys: byLab0.Lys, FT: byLab0.FT}));

      T.check('t99_shows_unmatched_warning_without_confirm',
        byLab0.T99 &&
        byLab0.T99.stateText === 'Unmatched' &&
        byLab0.T99.amb &&
        !byLab0.T99.hasConfirm &&
        /T99/.test(byLab0.T99.rowTitle) &&
        /no .*run|collected/i.test(byLab0.T99.rowTitle),
        JSON.stringify(byLab0.T99));

      /* Amendment check: "What to do next" counts only Suggested FRAC_NAME_RE lanes (T2 => 1 lane), NOT Lys or FT */
      const nextBefore = await p.evaluate(() => {
        const bar = document.getElementById('nextBar'), txt = document.getElementById('nextText');
        return {visible: !!(bar && !bar.hidden), text: txt ? txt.textContent.trim() : ''};
      });
      T.check('what_to_do_next_counts_only_fraction_suggested_lane',
        nextBefore.visible && /^1 lane on .+ names a fraction found in more than one run\./.test(nextBefore.text),
        JSON.stringify(nextBefore));

      /* 3. Numbers do not move: enter load (µL) for every sample lane and verify fraction volume & % before and after Confirm */
      await ensureSectionOpen(p, 'gload');
      const loadUl = 10;
      for (const idx of [1, 2, 3, 4, 5]) {
        await p.fill(`#glp-vload-${idx}`, String(loadUl));
        await p.dispatchEvent(`#glp-vload-${idx}`, 'input');
        await p.dispatchEvent(`#glp-vload-${idx}`, 'change');
      }
      await h.wait(200);

      const fmt2 = v => (v >= 10 ? String(+v.toFixed(2)) : v >= 1 ? v.toFixed(1) : v.toFixed(2));
      const prepBefore = await readPrepRows(p, [1, 2, 3, 4, 5]);
      const fracVolByRun = {[runA.id]: 1, [runB.id]: 2};
      const expectedFor = (laneIdx, runId) => {
        const hasRealFrac = laneIdx === 3 || laneIdx === 4; /* T2 and T3 exist in T1..T8; Lys, FT, T99 do not */
        const fv = hasRealFrac ? fracVolByRun[runId] : null;
        if (!fv) return {placeholder: 'mL', info: `${fmt2(loadUl)} µL`};
        const pct = +(100 * loadUl / (fv * 1000)).toFixed(3);
        return {placeholder: `${fmt2(fv)} (auto)`, info: `${fmt2(loadUl)} µL · ${fmt2(pct)}%`};
      };

      const allMatchExpectedBefore = prepBefore.every(r => {
        const exp = expectedFor(r.i, r.selVal);
        return r.vfracPlaceholder === exp.placeholder && r.infoText === exp.info;
      });
      const otherRunForT2 = byLab0.T2.selVal === runA.id ? runB.id : runA.id;
      const expChosenT2 = expectedFor(3, byLab0.T2.selVal);
      const expOtherT2 = expectedFor(3, otherRunForT2);

      T.check('prep_numbers_match_chosen_run_and_differ_from_other_run',
        allMatchExpectedBefore &&
        expChosenT2.placeholder !== expOtherT2.placeholder &&
        expChosenT2.info !== expOtherT2.info,
        JSON.stringify({prepBefore, expChosenT2, expOtherT2}));

      /* 2. Click Confirm on T2 (lane index 3): flips to Confirmed without changing run or moving any numbers */
      await ensureSectionOpen(p, 'glanes');
      const t2ConfirmBtn = p.locator('.lrow:has(#ln3) button').filter({hasText: /Confirm/i});
      if ((await t2ConfirmBtn.count()) && (await t2ConfirmBtn.isVisible())) {
        await t2ConfirmBtn.click();
        await h.wait(200);
      }

      const rowsAfterConfirm = await readLaneRows(p);
      const t2After = rowsAfterConfirm[3];
      const prepAfter = await readPrepRows(p, [1, 2, 3, 4, 5]);
      const nextAfterConfirm = await p.evaluate(() => {
        const bar = document.getElementById('nextBar'), txt = document.getElementById('nextText');
        return {visible: !!(bar && !bar.hidden), text: txt ? txt.textContent.trim() : ''};
      });

      T.check('confirm_flips_t2_to_confirmed_without_changing_run',
        t2After.stateText === 'Confirmed' &&
        t2After.selVal === byLab0.T2.selVal &&
        !t2After.amb &&
        !t2After.hasConfirm &&
        t2After.rowTitle === '',
        JSON.stringify({before: byLab0.T2, after: t2After}));

      T.check('numbers_do_not_move_after_confirm',
        JSON.stringify(prepAfter) === JSON.stringify(prepBefore),
        JSON.stringify({prepBefore, prepAfter}));

      T.check('what_to_do_next_clears_fraction_ambiguity_after_confirm',
        !/found in more than one run/.test(nextAfterConfirm.text),
        JSON.stringify(nextAfterConfirm));

      /* Choose "Not shown with a run" for Lys (lane index 1) -> shows "Not shown with a run", not Suggested */
      await p.selectOption('#la1', '');
      await h.wait(200);
      const rowsAfterLys = await readLaneRows(p);
      T.check('explicit_not_shown_with_a_run_state_on_lys',
        rowsAfterLys[1].stateText === 'Not shown with a run' &&
        rowsAfterLys[1].selVal === '' &&
        !rowsAfterLys[1].amb &&
        !rowsAfterLys[1].hasConfirm,
        JSON.stringify(rowsAfterLys[1]));

      /* Typing in #ln2 updates row in place without losing focus */
      await p.focus('#ln2');
      await p.keyboard.press('Control+A');
      await p.keyboard.type('Load');
      await h.wait(150);
      const focusCheck = await p.evaluate(() => document.activeElement && document.activeElement.id);
      const rowsAfterType = await readLaneRows(p);
      T.check('typing_in_lane_preserves_focus_and_updates_state',
        focusCheck === 'ln2' && rowsAfterType[2].label === 'Load' && rowsAfterType[2].stateText === 'Suggested' && rowsAfterType[2].hasConfirm,
        JSON.stringify({focusCheck, row2: rowsAfterType[2]}));

      /* Export project -> Import project round-trip */
      const [dl] = await Promise.all([
        p.waitForEvent('download', {timeout: 10000}),
        p.click('#projSave')
      ]);
      const dlPath = await dl.path();
      const projBytes = fs.readFileSync(dlPath);

      await p.setInputFiles('#projFile', {
        name: 'roundtrip_2678.json',
        mimeType: 'application/json',
        buffer: projBytes
      });
      await h.wait(600);

      /* Open the imported gel via the visible gel chip on Run Alpha's step */
      await h.step('run:' + runA.id);
      await p.locator('#ssGels [data-gelopen]').first().waitFor({state: 'visible', timeout: 10000});
      await p.locator('#ssGels [data-gelopen]').first().click();
      await p.waitForFunction(() => document.querySelector('#ln3') && document.querySelector('#la3'), null, {timeout: 10000});
      await ensureSectionOpen(p, 'glanes');
      await h.wait(200);

      const rowsImported = await readLaneRows(p);
      T.check('confirmed_and_not_shown_survive_export_import_roundtrip',
        rowsImported[0].stateText === 'Ladder' &&
        rowsImported[1].stateText === 'Not shown with a run' && rowsImported[1].selVal === '' && !rowsImported[1].amb &&
        rowsImported[2].stateText === 'Suggested' && rowsImported[2].amb && rowsImported[2].hasConfirm &&
        rowsImported[3].stateText === 'Confirmed' && rowsImported[3].selVal === byLab0.T2.selVal && !rowsImported[3].amb && !rowsImported[3].hasConfirm &&
        rowsImported[4].stateText === 'Matched' && rowsImported[4].selVal === runA.id && !rowsImported[4].amb &&
        rowsImported[5].stateText === 'Unmatched' && rowsImported[5].amb && !rowsImported[5].hasConfirm,
        JSON.stringify(rowsImported));

      T.check('no_page_errors_two_runs', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('single_run_context_lanes_show_matched', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await h.newProject('Single Run Context Match');
      await h.addRun({name: 'Run_Only.csv', mimeType: 'text/csv', buffer: Buffer.from(makeSynthAktaCsv(1.0, 4.5))});

      const gelPng = await makeSynthGelPng(p, 4);
      await p.setInputFiles('#gelFile', {name: 'single_run_gel.png', mimeType: 'image/png', buffer: gelPng});
      await p.waitForFunction(() => document.querySelector('#g-n') && document.querySelector('#g-labels'), null, {timeout: 15000});

      await ensureSectionOpen(p, 'glanes');
      await p.fill('#g-n', '4');
      await p.dispatchEvent('#g-n', 'change');
      await p.fill('#g-labels', 'M, Lys, FT, T3');
      await p.dispatchEvent('#g-labels', 'input');
      await p.dispatchEvent('#g-labels', 'change');
      await p.click('#g-match');
      await h.wait(200);

      const rows = await readLaneRows(p);
      T.check('single_run_context_and_fraction_lanes_all_matched',
        rows[0].stateText === 'Ladder' &&
        rows[1].stateText === 'Matched' && !rows[1].amb && !rows[1].hasConfirm &&
        rows[2].stateText === 'Matched' && !rows[2].amb && !rows[2].hasConfirm &&
        rows[3].stateText === 'Matched' && !rows[3].amb && !rows[3].hasConfirm,
        JSON.stringify(rows));
      T.check('no_page_errors_single_run', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  await T.t('neighbour_tiebreak_when_no_default_gel_run', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await p.click('#homeQuick');
      await h.wait(250);
      await p.setInputFiles('#file', [
        {name: 'Run_Alpha.csv', mimeType: 'text/csv', buffer: Buffer.from(makeSynthAktaCsv(1.0, 4.5))},
        {name: 'Run_Beta.csv', mimeType: 'text/csv', buffer: Buffer.from(makeSynthAktaCsv(2.0, 14.0))}
      ]);
      await h.wait(400);
      const runMeta = await p.$$eval('#list .trace.run', cards => cards.map(c => ({
        id: c.dataset.id,
        name: (c.querySelector('[data-k="name"]') || {}).value || ''
      })));
      const runA = runMeta.find(r => /Alpha/i.test(r.name));
      const runB = runMeta.find(r => /Beta/i.test(r.name));
      await p.fill(`#sh${runA.id}`, 'T3-T5');
      await p.dispatchEvent(`#sh${runA.id}`, 'change');
      await p.fill(`#sh${runB.id}`, 'T6-T7');
      await p.dispatchEvent(`#sh${runB.id}`, 'change');

      const gelPng = await makeSynthGelPng(p, 6);
      await p.setInputFiles('#gelFile', {name: 'quick_gel.png', mimeType: 'image/png', buffer: gelPng});
      await p.waitForFunction(() => document.querySelector('#g-n') && document.querySelector('#g-labels'), null, {timeout: 15000});

      /* Clear g.runId ("No run (gel on its own)") so T2 is tie-broken purely by its neighbour T3 (Run Alpha) */
      await p.selectOption('#list .gelc [data-k="runId"]', '');
      await ensureSectionOpen(p, 'glanes');
      await p.fill('#g-n', '6');
      await p.dispatchEvent('#g-n', 'change');
      await p.fill('#g-labels', 'M, Lys, FT, T2, T3, T99');
      await p.dispatchEvent('#g-labels', 'input');
      await p.dispatchEvent('#g-labels', 'change');
      await p.click('#g-match');
      await h.wait(250);

      const rows = await readLaneRows(p);
      const byLab = Object.fromEntries(rows.map(r => [r.label, r]));
      T.check('neighbour_tiebreak_t2_suggested_for_run_alpha_and_names_both_runs',
        byLab.T2 &&
        byLab.T2.selVal === runA.id &&
        byLab.T2.stateText === 'Suggested' &&
        byLab.T2.amb &&
        byLab.T2.hasConfirm &&
        byLab.T2.rowTitle.includes(runA.name) &&
        byLab.T2.rowTitle.includes(runB.name) &&
        byLab.T3.selVal === runA.id &&
        byLab.T3.stateText === 'Matched' &&
        byLab.Lys.selVal === runA.id &&
        byLab.Lys.stateText === 'Suggested' &&
        byLab.T99.selVal === '' &&
        byLab.T99.stateText === 'Unmatched',
        JSON.stringify(byLab));
      T.check('no_page_errors_neighbour_tiebreak', !errs.length, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
