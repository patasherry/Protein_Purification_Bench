// quick: ^gels$
// quick: ^UI$
// quick: ^UI: gel lanes
// quick: ^what to do next
// 2678 lane match state (#2678): each sample lane in the gel's lane table says how its run was chosen (Confirmed, Not shown
// with a run, Matched, Suggested, Unmatched). Warning only: the run picked for every lane, and every number worked out from it,
// stays exactly as it was. Driven through the UI and DOM only. All data synthetic: two ÄKTA runs built inline with different
// fraction volumes (run A 1 mL tubes, run B 2 mL tubes), so the wrong run would change each fraction lane's volume and loaded %.
const {open, H, suite, fs} = require('../lib/harness');
const os = require('os'), path = require('path');

const num = s => { const m = String(s == null ? '' : s).replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };

/* T1-T8 collected every `step` mL from `step` mL, then waste; a UV peak in the middle */
function makeAkta(step){
  const lines = ['Chrom.1\t\tChrom.1\t', 'UV 1_280\t\tFraction\t', 'ml\tmAU\tml\tFraction'];
  const fr = []; for (let k = 1; k <= 8; k++) fr.push([k*step, 'T' + k]); fr.push([9*step, 'Waste']);
  const end = 10*step, n = Math.round(end/0.1) + 1, mid = 4.5*step;
  for (let i = 0; i < n; i++) { const x = +(i*0.1).toFixed(2), y = +(150*Math.exp(-0.5*Math.pow((x - mid)/step, 2))).toFixed(3);
    lines.push(`${x}\t${y}\t${i < fr.length ? `${fr[i][0]}\t"${fr[i][1]}"` : '\t'}`); }
  return lines.join('\r\n');
}
const FRAC_ML = {alpha: 1, beta: 2};

async function makeGelPng(p, nLanes){
  const b64 = await p.evaluate(n => { const W = 60*n, Hh = 300, c = document.createElement('canvas'); c.width = W; c.height = Hh;
    const ctx = c.getContext('2d'), im = ctx.createImageData(W, Hh);
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const lane = Math.floor(x/60), dx = Math.abs((x % 60) - 30), w = Math.exp(-0.5*Math.pow(dx/14, 6));
      const bands = lane === 0 ? [[60, 70, 3], [120, 70, 3], [180, 70, 3], [240, 70, 3]] : [[110, 60 + 10*lane, 6], [200, 40, 6]];
      const dark = bands.reduce((s, [mu, h, sd]) => s + h*Math.exp(-0.5*Math.pow((y - mu)/sd, 2)), 0)*w;
      const v = Math.round(Math.max(15, 240 - dark)), j = 4*(W*y + x); im.data[j] = im.data[j + 1] = im.data[j + 2] = v; im.data[j + 3] = 255; }
    ctx.putImageData(im, 0, 0); return c.toDataURL('image/png').split(',')[1]; }, nLanes);
  return Buffer.from(b64, 'base64');
}

(async () => {
  const T = suite('2678_lane_match_state');
  const {p, errs, close} = await open(), h = H(p);
  p.on('dialog', d => d.accept());
  p.setDefaultTimeout(15000);
  const ensureVisible = sel => p.locator(sel).first().evaluate(e => { for (let c = e; c && c !== document.body; c = c.parentElement) { if (c.tagName === 'DETAILS') c.open = true; if (c.classList && c.classList.contains('collapsed')) c.classList.remove('collapsed'); } });
  const setVal = async (sel, v) => { await ensureVisible(sel); const el = p.locator(sel).first(); await el.fill(v); await el.dispatchEvent('input'); await el.dispatchEvent('change'); };
  /* what the lane table shows for each lane: its label, the run in its dropdown, the state word, its tooltip, Confirm, and the row tint */
  const rows = () => p.$$eval('#laneTable .lrow', rs => rs.map(r => { const sel = r.querySelector('select[data-lk="assign"]'), lm = r.querySelector('.lmatch'), opt = sel && sel.selectedOptions[0];
    return {label: (r.querySelector('input[data-lk="label"]') || {}).value, run: sel ? sel.value : null, runName: opt ? (opt.title || opt.textContent) : '',
      state: lm ? ((lm.querySelector('b') || {}).textContent || '').trim() : '', tip: lm ? lm.title || '' : '', confirm: !!(lm && lm.querySelector('button')), bg: getComputedStyle(r).backgroundColor}; }));
  const byLabel = (rs, l) => rs.find(r => r.label === l) || {};
  const runFrac = r => { const k = Object.keys(FRAC_ML).find(n => new RegExp(n, 'i').test(r.runName || '')); return k ? FRAC_ML[k] : null; };
  /* each sample lane's prep row against the values worked out from the synthetic runs for the run in the lane's dropdown:
     a fraction the run collected gives its tube volume (auto) and 10 µL of it as a share; a lane with no fraction gives only 10 µL */
  const numbersOk = async () => { const rs = await rows(), bad = [];
    for (let i = 0; i < rs.length; i++) { const r = rs[i]; if (r.run === 'marker') continue;
      const ph = await p.$eval('#glp-vfrac-' + i, e => e.placeholder).catch(() => null), inf = await p.$eval('#glp-info-' + i, e => e.textContent).catch(() => null);
      const fracLane = /^T[2-3]$/.test(r.label), v = runFrac(r);
      if (fracLane) { const pct = inf && inf.split('·')[1];
        if (!(v && Math.abs(num(ph) - v) < 1e-6 && /auto/.test(ph) && Math.abs(num(inf) - 10) < 1e-6 && pct && Math.abs(num(pct) - 100*10/(v*1000)) < 1e-6)) bad.push({i, label: r.label, run: r.runName, ph, inf, v}); }
      else if (!(ph === 'mL' && inf && Math.abs(num(inf) - 10) < 1e-6 && !/%/.test(inf))) bad.push({i, label: r.label, ph, inf}); }
    return {ok: !bad.length, bad}; };

  try {
    await T.t('lane_match_states', async () => {
      await h.newProject('Lane match state');
      await h.addRun({name: 'alpha_run.csv', mimeType: 'text/csv', buffer: Buffer.from(makeAkta(1))});
      await h.addRun({name: 'beta_run.csv', mimeType: 'text/csv', buffer: Buffer.from(makeAkta(2))});
      const runSteps = (await h.timeline()).filter(x => /^run:/.test(x.k));
      T.check('two_runs_loaded', runSteps.length === 2, JSON.stringify(runSteps));
      /* run A pools T3-T5, run B pools T6-T7 */
      for (const st of runSteps) { await h.step(st.k); const nm = await p.$eval('.trace.run.sel [data-k="name"]', e => e.value).catch(() => '');
        await h.pool(/alpha/i.test(nm) ? 'T3-T5' : 'T6-T7'); }

      await p.setInputFiles('#gelFile', {name: 'synth_lanes_gel.png', mimeType: 'image/png', buffer: await makeGelPng(p, 6)});
      await h.wait(1200);
      const gelStep = (await h.timeline()).find(x => /^gel:/.test(x.k)); if (gelStep) await h.step(gelStep.k);
      await setVal('#g-n', '6'); await setVal('#g-labels', 'M, Lys, FT, T2, T3, T99'); await h.wait(500);
      await ensureVisible('#laneTable');

      const rs = await rows(), t3 = byLabel(rs, 'T3'), t2 = byLabel(rs, 'T2'), lys = byLabel(rs, 'Lys'), ft = byLabel(rs, 'FT'), t99 = byLabel(rs, 'T99');
      T.check('t3_matched', t3.state === 'Matched' && /alpha/i.test(t3.runName) && !t3.confirm, JSON.stringify(t3));
      T.check('t2_lys_ft_suggested', [t2, lys, ft].every(r => r.state === 'Suggested' && r.confirm), JSON.stringify({t2, lys, ft}));
      T.check('t2_tooltip_names_both_runs', /alpha/i.test(t2.tip) && /beta/i.test(t2.tip), t2.tip);
      T.check('t99_unmatched', t99.state === 'Unmatched' && !t99.confirm, JSON.stringify(t99));
      T.check('suggested_rows_tinted', [t2, lys, ft].every(r => r.bg !== t3.bg) && t3.bg === t99.bg, JSON.stringify([t2.bg, lys.bg, ft.bg, t3.bg, t99.bg]));
      T.check('ladder_has_no_state', byLabel(rs, 'M').state === '', JSON.stringify(byLabel(rs, 'M')));
      /* "What to do next" counts the suggested fraction lane (T2), not the suggested context lanes (Lys, FT) */
      const nextT = await p.$eval('#nextText', e => e.textContent).catch(() => '');
      T.check('next_counts_suggested_fraction_lane', /^1 lane on .* names a fraction found in more than one run/.test(nextT), nextT);

      /* numbers do not move: a load for every sample lane, then each lane's auto volume and loaded % from the run it shows */
      await ensureVisible('#lanePrepTable');
      for (let i = 1; i < 6; i++) await setVal('#glp-vload-' + i, '10');
      await h.wait(400);
      const before = await numbersOk();
      T.check('numbers_match_chosen_run_before_confirm', before.ok, JSON.stringify(before.bad));

      /* Confirm on T2 keeps its run and makes it Confirmed */
      const i2 = rs.indexOf(t2);
      await p.click(`#lm${i2} button`); await h.wait(400);
      const rs2 = await rows(), t2b = byLabel(rs2, 'T2');
      T.check('confirm_keeps_run', t2b.state === 'Confirmed' && t2b.run === t2.run && !t2b.confirm && t2b.bg === byLabel(rs2, 'T3').bg, JSON.stringify({t2, t2b}));
      T.check('other_lanes_keep_runs_after_confirm', rs2.every((r, k) => r.run === rs[k].run), JSON.stringify(rs2.map(r => r.run)));
      const after = await numbersOk();
      T.check('numbers_match_chosen_run_after_confirm', after.ok && rs2.every((r, k) => r.run === rs[k].run), JSON.stringify(after.bad));

      /* choosing "Not shown with a run" for Lys shows that state, not Suggested */
      const iL = rs.indexOf(lys);
      await p.selectOption('#la' + iL, ''); await h.wait(400);
      const lysB = byLabel(await rows(), 'Lys');
      T.check('not_shown_is_user_state', lysB.state === 'Not shown with a run' && !lysB.confirm && lysB.run === '', JSON.stringify(lysB));

      /* both survive Export project, then opening the file in a fresh page (so nothing on screen is left from the first project) */
      const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 20000}), p.click('#projSave')]);
      const file = path.join(os.tmpdir(), `ppb2678_${process.pid}_project.json`); await dl.saveAs(file);
      T.check('no_page_errors', !errs.length, errs.join(' | '));
      const o2 = await open(), p2 = o2.p; p2.setDefaultTimeout(15000); p2.on('dialog', d => d.accept());
      try {
        await p2.setInputFiles('#projFile', file);
        /* in a project the gel opens from its card under the run step it belongs to */
        await p2.waitForSelector('.trace.gelc[data-kind=gel] .thead', {state: 'attached', timeout: 15000});
        await p2.evaluate(() => document.querySelector('.trace.gelc[data-kind=gel] .thead').click());
        await p2.waitForFunction(() => document.querySelectorAll('#laneTable .lrow').length === 6, null, {timeout: 15000}).catch(() => {});
        const rs3 = await p2.$$eval('#laneTable .lrow', rs => rs.map(r => ({label: (r.querySelector('input[data-lk="label"]') || {}).value, state: ((r.querySelector('.lmatch b') || {}).textContent || '').trim(), run: (r.querySelector('select[data-lk="assign"]') || {}).value})));
        const L = l => rs3.find(r => r.label === l) || {};
        T.check('states_survive_export_import', rs3.length === 6 && L('T2').state === 'Confirmed' && L('Lys').state === 'Not shown with a run' && L('T3').state === 'Matched' && L('FT').state === 'Suggested' && L('T99').state === 'Unmatched',
          JSON.stringify(rs3));
        T.check('import_no_page_errors', !o2.errs.length, o2.errs.join(' | '));
      } finally { await o2.close(); try { fs.unlinkSync(file); } catch (_) {} }
    });
  } finally {
    await close();
    T.done();
  }
})();
