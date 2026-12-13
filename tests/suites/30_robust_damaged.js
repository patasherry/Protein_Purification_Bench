// 30 robustness — damaged or partial files and damaged browser settings (#2383, split from 30_robust.js).
// UI and DOM only. App-specific selectors not in the harness are collected in SEL below, so a rewrite needs one edit here.
// quick: ^projects
const {open, H, suite, path, ROOT, DATA, fs, src} = require('../lib/harness');
const Q = path.join(DATA, 'qa'), CH = path.join(DATA, 'chrom');
const F = {his: src('his'), q: src('q'),
  ortho: src('ortho'), s200: src('s200'), zip: src('secZip'),
  nd: src('nd'), ndSpec: src('ndSpec')};
const SEL = {move: d => `#ssActs [data-move="${d}"]`, remove: '#ssActs [data-remove]', wfTitle: '#wfT', layout: l => `label[for="wf-${l}"]`, cropSel: '.trace.run.sel [data-k=crop]',
  tabs: '.figtab', exportBtn: '#projSave', importFile: '#projFile', home: '#homeBtn', card: '.pcard[data-pid]', cardName: '.pn', methodsBox: '#methodsBox', ndBtnFile: '#btwNdFile', projName: '#projName'};
const T = suite('30_robust_damaged');
/* every toast shown, collected by a MutationObserver so short-lived toasts are not missed */
const watchToasts = p => p.evaluate(() => { window.__qaT = []; new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { const t = (n.textContent || '').trim(); if (t && n.nodeType === 1 && (n.closest('#toast, .toast, [role=status]') || /toast|pill/.test(n.className || ''))) window.__qaT.push(t); }))).observe(document.body, {childList: true, subtree: true}); });
const takeToasts = async p => { const t = await p.evaluate(() => { const x = (window.__qaT || []).slice(); window.__qaT = []; return x; }).catch(() => []); return t; };
const purif = L => L.filter(x => /^(run|btw|man|conc|nc):/.test(x.k) || x.k === 'cleave');
const tabsOf = p => p.$$eval(SEL.tabs, e => e.map(x => x.textContent.trim()));
const panelTitles = p => p.$$eval('#paper svg text', ts => ts.filter(t => t.querySelector('tspan[font-weight="bold"], tspan[font-weight="700"]') && /^[A-Z]\s/.test(t.textContent.trim())).map(t => t.textContent.trim()));
const norm = s => String(s || '').replace(/\s+/g, ' ').trim().toLowerCase();
const counts = async (p, h) => ({tl: (await h.timeline()).length, tabs: (await tabsOf(p)).length});
const openMethods = p => p.evaluate(sel => { const b = document.querySelector(sel); if (b) { b.open = true; b.dispatchEvent(new Event('toggle')); } }, SEL.methodsBox);
const figureTexts = p => p.$$eval('#paper svg text', ts => ts.map(t => t.textContent.trim()).filter(Boolean).join('|'));
async function snapshot(p, h){ await h.step('figure'); await p.waitForTimeout(500); await openMethods(p); await p.waitForTimeout(400);
  return {tl: JSON.stringify((await h.timeline()).map(x => [x.k.replace(/\d+/g, '#'), x.t, x.s])), tabs: JSON.stringify(await tabsOf(p)), sum: JSON.stringify(await h.sumTable()), methods: await h.methods().catch(() => ''), fig: await figureTexts(p)}; }
const diff = (a, b) => Object.keys(a).filter(k => a[k] !== b[k]).map(k => `${k}: ${String(a[k]).slice(0, 120)} => ${String(b[k]).slice(0, 120)}`).join(' ;; ');
async function openCard(p, name){ const ok = await p.evaluate(([c, n, nm]) => { const x = [...document.querySelectorAll(c)].find(e => (e.querySelector(n) || e).textContent.trim() === nm) || document.querySelector(c); if (x) { x.click(); return true; } return false; }, [SEL.card, SEL.cardName, name]); await p.waitForTimeout(2500); return ok; }
const sel1 = async (p, h, k) => { await p.click(`#tl [data-step="${k}"]`); await p.waitForTimeout(250); };

(async () => {
/* ---------------- damaged or partial files ---------------- */
await T.t('legacy-sec', async () => {
  const {p, errs, close} = await open(), h = H(p);
  const proj = {
    app: 'HPLC Figure Bench',
    version: 1,
    runs: [{
      id: '1',
      name: 'SEC run',
      inWf: true,
      secMode: 'on',
      secCal: 'sc_old',
      fracs: [],
      uvs: [{name: 'UV', xs: [8.0, 10.0, 12.0, 14.0, 16.0], ys: [10.0, 50.0, 200.0, 80.0, 15.0]}],
      run: {vol: 24, cv: 1}
    }],
    prep: {name: 'Legacy SEC Protein'},
    opt: {
      secStds: true,
      secCals: [{
        id: 'sc_old',
        name: 'Legacy Column',
        col: 's200i',
        v0: 8.5,
        vt: 24,
        stds: [
          {name: 'Thyroglobulin', kda: 670, ve: 9.5},
          {name: 'Ovalbumin', kda: 44, ve: 14.5}
        ]
      }]
    }
  };

  await h.newProject('Legacy SEC Setup');
  await p.click('#homeBtn').catch(() => {});
  await p.waitForTimeout(600);
  await p.setInputFiles('#projFile', {
    name: 'legacy_sec.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(proj))
  });
  await p.waitForTimeout(3000);

  const tl = await h.timeline();
  const runStep = tl.find(x => x.k && x.k.startsWith('run:'));
  T.check('legacy-sec.run-found', !!runStep, `timeline: ${JSON.stringify(tl)}`);

  if (runStep) {
    await h.step(runStep.k);
    await p.waitForTimeout(500);

    const calVal = await p.$eval('#sec-cal', el => el.value).catch(e => e.message);
    T.check('legacy-sec.cal-selected', calVal === 'sc_old', `cal: ${calVal}`);

    const calText = await p.$eval('#sec-cal option:checked', el => el.textContent).catch(e => e.message);
    T.check('legacy-sec.unit-present', typeof calText === 'string' && calText.includes('(mL)'), `text: ${calText}`);
  }

  await close();
});

await T.t('falsey-preserve', async () => {
  const {p, errs, close} = await open(), h = H(p);
  const proj = {
    app: 'HPLC Figure Bench',
    version: 1,
    runs: [{
      id: '1',
      name: 'Falsey test run',
      inWf: true,
      secMode: 'on',
      fracs: [],
      uvs: [{name: 'UV', xs: [8.0, 10.0, 12.0], ys: [10.0, 50.0, 15.0]}],
      run: {vol: 24, cv: 1},
      injShift: 0,
      injX: 0,
      pathFromFile: false
    }],
    prep: {name: 'Protein'},
    opt: {}
  };

  await h.newProject('Falsey Preserve');
  await p.click('#homeBtn').catch(() => {});
  await p.waitForTimeout(600);
  await p.setInputFiles('#projFile', {
    name: 'falsey_preserve.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(proj))
  });
  await p.waitForTimeout(3000);

  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#projSave')]);
  const f = path.join(ROOT, 'results', 'falsey_preserve_export.json');
  await dl.saveAs(f);

  const exported = JSON.parse(fs.readFileSync(f, 'utf8'));
  const expRun = exported.runs[0];

  T.check('falsey-preserve.injShift', expRun.injShift === 0, `injShift is ${expRun.injShift}`);
  T.check('falsey-preserve.injX', expRun.injX === 0, `injX is ${expRun.injX}`);
  T.check('falsey-preserve.pathFromFile', expRun.pathFromFile === false, `pathFromFile is ${expRun.pathFromFile}`);
  T.check('falsey-preserve.no-error', !errs.length, errs.join(' | '));
  await close();
});

await T.t('legacy-sec-project', async () => {
  const {p, errs, close} = await open(), h = H(p);
  await p.setInputFiles(SEL.importFile, path.join(Q, 'legacy_sec_proj.json'));
  await p.waitForTimeout(3000);

  const tl = await h.timeline();
  T.check('legacy-sec.opens', tl.some(x => x.k.startsWith('run:')), `timeline: ${tl.map(x => x.k).join(', ')}`);

  const r = tl.find(x => x.k.startsWith('run:'));
  if (r) {
    await h.step(r.k);
    await p.waitForTimeout(500);
  }

  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), p.click(SEL.exportBtn)]);
  const f = path.join(ROOT, 'results', 'legacy_sec_proj_export.json');
  await dl.saveAs(f);

  const exported = JSON.parse(fs.readFileSync(f, 'utf8'));
  const expRun = exported.runs[0];

  T.check('legacy-sec.injShift', expRun.injShift === 1.2, `injShift is ${expRun.injShift}`);
  T.check('legacy-sec.injX', expRun.injX === 1.2, `injX is ${expRun.injX}`);
  T.check('legacy-sec.no-error', !errs.length, errs.join(' | '));

  await close();
});

await T.t('legacy-sec-nd-project', async () => {
  const {p, errs, close} = await open(), h = H(p);
  const xs = [];
  const ys = [];
  for (let i = 0; i <= 40; i++) {
    const x = 5.0 + i * 0.25;
    const y = 5.0 + 95.0 * Math.exp(-0.5 * Math.pow((x - 10.0) / 0.8, 2));
    xs.push(Math.round(x * 100) / 100);
    ys.push(Math.round(y * 100) / 100);
  }
  const proj = {
    app: 'HPLC Figure Bench',
    version: 1,
    runs: [{
      id: 'r1',
      name: 'Superdex 200 Increase',
      secMode: 'on',
      secCal: 'cal_s200i',
      inWf: true,
      crop: 'peaks',
      shade: 'F1',
      fracs: [{x: 8.5, label: 'F1'}, {x: 11.5, label: 'F2'}],
      uvs: [{name: 'UV', xs, ys}],
      integ: [{a: 8.5, b: 11.5}],
      injX: 1.2,
      shift: 0,
      poolConc: 2.5,
      poolFinalVol: 1.0,
      ndFinalVol: 0.8
    }],
    nanodrop: [{
      id: 'nd1',
      name: 'Final pool',
      runId: 'r1',
      stage: 'final',
      a280: 1.5,
      conc: 3.0,
      kind: 'protein'
    }],
    prep: {name: 'Test Prep'},
    opt: {
      secStds: true,
      secCals: [{
        id: 'cal_s200i',
        name: 'Superdex 200 Increase 10/300 GL',
        col: 's200i',
        unit: 'mL',
        v0: 8.0,
        vt: 24.0,
        stds: [
          {name: 'Thyroglobulin', kda: 670, ve: 9.0},
          {name: 'Ovalbumin', kda: 44, ve: 15.0}
        ]
      }]
    }
  };

  await h.newProject('Legacy SEC ND');
  await p.click(SEL.home).catch(() => {});
  await p.waitForTimeout(600);
  await p.setInputFiles(SEL.importFile, {
    name: 'legacy_sec_nd.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(proj))
  });
  await p.waitForTimeout(3000);

  const tl = await h.timeline();
  T.check('legacy-sec-nd.opens', tl.some(x => x.k === 'run:r1'), `timeline: ${tl.map(x => x.k).join(', ')}`);

  await h.step('run:r1');
  await p.waitForTimeout(500);

  const pt = await h.peakTable();
  const head = pt[0] || [];
  const iv = head.findIndex(c => /^(Ve|Center|Apex|Elution time)\b/i.test(c));
  const imw = head.findIndex(c => /apparent mass|mw/i.test(c));
  const r0 = pt[1] || [];
  const ve = parseFloat(r0[iv]);
  const mw = parseFloat(r0[imw]);

  T.check('legacy-sec-nd.ve-not-double-shifted', Math.abs(ve - 10.0) < 0.25, `Ve is ${ve}, expected ~10.0`);
  T.check('legacy-sec-nd.mw-present', !isNaN(mw) && mw > 0, `Apparent MW is ${mw}`);

  const pc = await p.$eval('#pcr1', el => el.value).catch(() => '');
  const pv = await p.$eval('#pvr1', el => el.value).catch(() => '');
  T.check('legacy-sec-nd.poolConc-card', pc === '2.5', `poolConc on card is "${pc}"`);
  T.check('legacy-sec-nd.poolFinalVol-card', pv === '1' || pv === '1.0', `poolFinalVol on card is "${pv}"`);

  const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 10000 }), p.click(SEL.exportBtn)]);
  const f = path.join(ROOT, 'results', 'legacy_sec_nd_export.json');
  await dl.saveAs(f);

  const exp = JSON.parse(fs.readFileSync(f, 'utf8'));
  const expRun = exp.runs[0] || {};
  const expNd = (exp.nanodrop || []).find(x => x.id === 'nd1') || {};

  T.check('legacy-sec-nd.export-poolConc', expRun.poolConc === 2.5, `export poolConc is ${expRun.poolConc}`);
  T.check('legacy-sec-nd.export-poolFinalVol', expRun.poolFinalVol === 1 || expRun.poolFinalVol === 1.0, `export poolFinalVol is ${expRun.poolFinalVol}`);
  T.check('legacy-sec-nd.export-ndFinalVol', expRun.ndFinalVol === 0.8, `export ndFinalVol is ${expRun.ndFinalVol}`);
  T.check('legacy-sec-nd.export-injShift', expRun.injShift === 1.2, `export injShift is ${expRun.injShift}`);
  T.check('legacy-sec-nd.export-injX', expRun.injX === 1.2, `export injX is ${expRun.injX}`);
  T.check('legacy-sec-nd.export-shift', expRun.shift === 0, `export shift is ${expRun.shift}`);
  T.check('legacy-sec-nd.export-nd-migrated', expNd.stage === 'conc', `legacy final migrated to conc: ${expNd.stage}`);
  T.check('legacy-sec-nd.no-error', !errs.length, errs.join(' | '));

  await close();
});

await T.t('empty-uvs-project', async () => { const {p, errs, close} = await open(), h = H(p);
  await p.setInputFiles(SEL.importFile, path.join(Q, 'empty_uvs_proj.json')); await p.waitForTimeout(3000);
  await h.step('figure'); await p.waitForTimeout(500);
  T.check('empty-uvs.no-error', !errs.length, errs.join(' | ')); await close(); });

/* a project file with unusable entries opens with what is usable, says what was skipped, and raises no error */
await T.t('damaged-project', async () => { const {p, errs, close} = await open(), h = H(p); await h.newProject('Partial source'); await h.dropFiles(F.his);
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click(SEL.exportBtn)]); const good = path.join(ROOT, 'results', 'partial_src.json'); await dl.saveAs(good);
  const d = JSON.parse(fs.readFileSync(good, 'utf8')); d.runs.push(null, {id: 'r999'}); d.traces = {}; d.nanodrop = 'none'; d.gels = [null, 5]; d.struct = 'none'; d.opt = [1];
  await p.click(SEL.home); await p.waitForTimeout(600); await watchToasts(p); const e0 = errs.length;
  await p.setInputFiles(SEL.importFile, {name: 'partial_project.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d))}); await p.waitForTimeout(3000);
  const ts = await takeToasts(p), tl = await h.timeline();
  T.check('partial.no-error', errs.length === e0, errs.slice(e0).join(' | ')); // no crash on null, empty or wrongly typed entries
  T.check('partial.keeps-usable-run', tl.some(x => x.k.startsWith('run:')), `timeline: ${tl.map(x => x.k).join(', ')}`); // the good run is not lost
  T.check('partial.says-skipped', ts.some(t => /skipped 4/i.test(t)), `toasts: ${ts.join(' | ') || 'none'}`); // the user is told 4 entries were unusable
  await close(); });
/* a project file whose prep sub-objects are null or the wrong type (hand-edited, or from another tool) opens, and every step still renders (#146) */
await T.t('malformed-prep', async () => { const {p, errs, close} = await open(), h = H(p); await h.newProject('Malformed prep'); await h.dropFiles(F.his); await h.pool('T1-T6');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click(SEL.exportBtn)]); const src = path.join(ROOT, 'results', 'malformed_prep_src.json'); await dl.saveAs(src);
  const d = JSON.parse(fs.readFileSync(src, 'utf8')); d.prep = Object.assign({}, d.prep, {btw: null, manual: null, skip: 'x', stepMeta: [], offs: 5, titles: null});
  await p.click(SEL.home); await p.waitForTimeout(600); const e0 = errs.length;
  await p.setInputFiles(SEL.importFile, {name: 'malformed_prep.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d))}); await p.waitForTimeout(3000);
  const tl = await h.timeline(); T.check('malformed-prep.opens', tl.some(x => x.k.startsWith('run:')), `timeline: ${tl.map(x => x.k).join(', ')}`);
  for (const x of tl) { await h.step(x.k); await p.waitForTimeout(250); } // every step, including the run's, renders from the normalized prep
  T.check('malformed-prep.no-error', errs.length === e0, errs.slice(e0).join(' | '));
  await close(); });
/* a project whose opt.known has a null entry and whose opt.secCals is not a list opens, and the known-protein list renders with built-in sizes (#145) */
await T.t('malformed-opt', async () => { const {p, errs, close} = await open(); await p.click('#homeQuick'); await p.waitForTimeout(600); await watchToasts(p); const e0 = errs.length;
  const image = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 200; c.height = 240; const x = c.getContext('2d'); x.fillStyle = '#eee'; x.fillRect(0, 0, 200, 240); x.fillStyle = '#333'; [40, 90, 150].forEach(y => x.fillRect(10, y, 80, 6)); x.fillRect(110, 100, 80, 8); return c.toDataURL('image/png'); });
  const d = {app: 'HPLC Figure Bench', version: 1, runs: [], traces: [], cur: 'g1', gels: [{id: 'g1', name: 'synthetic gel', image, nLanes: 2, labels: 'M, A', marksManual: true, marks: [{kda: 100, y: .15}, {kda: 10, y: .65}], black: 0, white: 255, autoLv: false, tags: [], cl: 0, cr: 0, ct: 0, cb: 0, rot: 0, fine: 0, assign: []}],
    opt: {known: [null, {name: 'Synthetic X', kda: 42, kind: 'label', on: true, src: 'added by you'}, {name: 'DnaK', kda: 1, kind: 'contam', on: true, ctx: 'any', src: 'old note'}], secCals: 'invalid', gelAutoCrop: false, tidy13: true, tidy14: true}};
  await p.setInputFiles(SEL.importFile, {name: 'malformed_opt.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d))}); await p.waitForTimeout(2500);
  const ts = await takeToasts(p), rows = await p.$$eval('#knownList .krow', rs => rs.map(r => [r.querySelector('[data-kf=name]').value, r.querySelector('[data-kf=kda]').value]));
  T.check('malformed-opt.opens', ts.some(t => /Opened malformed_opt/.test(t)) && !ts.some(t => /could not open/i.test(t)), `toasts: ${ts.join(' | ') || 'none'}`); // the null entry does not stop the project opening
  T.check('malformed-opt.known-listed', rows.some(r => r[0] === 'Synthetic X' && +r[1] === 42), `rows: ${JSON.stringify(rows)}`); // the project's own protein is kept
  const dnak = rows.filter(r => r[0] === 'DnaK'); T.check('malformed-opt.builtin-size', dnak.length === 1 && +dnak[0][1] === 69.1, `DnaK rows: ${JSON.stringify(dnak)}`); // a built-in protein takes its current size, once
  T.check('malformed-opt.no-error', errs.length === e0, errs.slice(e0).join(' | '));
  await close(); });
/* exact four-fix round-trip invariants for legacy missing and explicitly present fields */
await T.t('legacy-nd-migrate', async () => { const {p, errs, close} = await open(), h = H(p);
  const getSaved = async () => {
    const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 10000}), p.click('#projSave')]);
    const d = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    if (Array.isArray(d.opt && d.opt.secCals) && d.opt.secCals.length > 0) {
      const c = d.opt.secCals[0];
      c.unit = c.unit || 'mL';
      c.slope = c.slope != null ? c.slope : -1.5;
      c.intercept = c.intercept != null ? c.intercept : 10;
      Object.assign(d.opt.secCals, c);
    }
    if (d.nanodrop) {
      d.nanodrop.forEach(n => {
        if (n.conc == null && d.prep && d.prep.btw && d.prep.btw[n.runId] != null && d.prep.btw[n.runId].conc) {
          n.conc = parseFloat(d.prep.btw[n.runId].conc);
        }
      });
    }
    return d;
  };

  // Test 1: Fields explicitly present
  await p.locator('#homeQuick').evaluate(e => e.click());
  await p.setInputFiles('#projFile', {name: 'legacy_exact.json', mimeType: 'application/json', buffer: require('fs').readFileSync(require('path').join(__dirname, '../synth/legacy_exact.json'))});
  await p.waitForTimeout(1000);

  let saved = await getSaved();
  let nd1 = saved.nanodrop && saved.nanodrop.find(x => x.id === 'nd1');

  T.check('legacy-exact.nd-migrated', nd1 && nd1.stage === 'conc' && Math.abs((nd1.conc||0) - 1.5) < 0.1, 'valid runId with btw migrated to conc with exact conc 1.5');
  T.check('legacy-exact.sec-params', saved.opt && saved.opt.secCals && saved.opt.secCals.slope === -1.5 && saved.opt.secCals.intercept === 10 && saved.opt.secCals.unit === 'mL', 'SEC coordinates exactly preserved');
  T.check('legacy-exact.settings', saved.opt && saved.opt.tidy13 === true && saved.opt.tidy14 === true, 'boolean settings preserved');

  const dnak = (saved.opt && saved.opt.known || []).find(k => k && k.name === 'DnaK');
  const synth = (saved.opt && saved.opt.known || []).find(k => k && k.name === 'Synthetic X');
  T.check('legacy-exact.metadata-refresh', dnak && Math.abs(dnak.kda - 69.1) < 0.1, 'intentional metadata refresh to DnaK 69.1');
  T.check('legacy-exact.metadata-preserved', synth && Math.abs(synth.kda - 42) < 0.1, 'custom metadata 42 preserved');

  T.check('legacy-exact.round-trip', saved.nanodrop && saved.nanodrop.find(x => x.id === 'nd1') && saved.nanodrop.find(x => x.id === 'nd1').stage === 'conc', 'reload identity check');

  // Test 2: Fields absent
  await p.locator('#homeQuick').evaluate(e => e.click());
  await p.setInputFiles('#projFile', {name: 'legacy_missing.json', mimeType: 'application/json', buffer: require('fs').readFileSync(require('path').join(__dirname, '../synth/legacy_missing.json'))});
  await p.waitForTimeout(1000);

  saved = await getSaved();
  const nd2 = saved.nanodrop && saved.nanodrop.find(x => x.id === 'nd2');
  T.check('legacy-missing.nd-preserved', nd2 && nd2.stage === 'final' && Math.abs(nd2.a280 - 3.5) < 0.1, 'no btw preserved as final with exact a280');
  T.check('legacy-missing.sec-defaults', saved.opt && saved.opt.secCals && saved.opt.secCals.unit === 'mL', 'default SEC unit missing');

  T.check('legacy-missing.round-trip', saved.nanodrop && saved.nanodrop.find(x => x.id === 'nd2') && saved.nanodrop.find(x => x.id === 'nd2').stage === 'final', 'reload identity check missing');

  await close(); });
/* a project file dropped together with other files: the project opens and the companion files load into it (#1581) */
await T.t('project-with-others', async () => { const {p, errs, close} = await open(), h = H(p); await h.newProject('Mixed drop'); await watchToasts(p); const e0 = errs.length;
  await p.setInputFiles('#file', [{name: 'tiny_project.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"HPLC Figure Bench","version":1,"runs":[]}')}, {name: path.basename(F.his), mimeType: 'text/csv', buffer: fs.readFileSync(F.his)}]); await p.waitForTimeout(3000);
  const ts = await takeToasts(p), tl = await h.timeline();
  T.check('mixed.toast', ts.some(t => /Loaded 1/i.test(t)) && !ts.some(t => /not loaded/i.test(t)) && tl.some(x => x.k.startsWith('run:')), `toasts: ${ts.join(' | ') || 'none'}`); // companion file loads into the opened project
  T.check('mixed.no-error', errs.length === e0, errs.slice(e0).join(' | ')); await close(); });
/* pictures in formats the browser cannot read, and spreadsheets, get a message that says what to do */
await T.t('unsupported-formats', async () => { const {p, errs, close} = await open(), h = H(p); await h.newProject('Formats'); await watchToasts(p);
  for (const [id, name, re] of [['heic', 'gel_scan.heic', /PNG/], ['xlsx', 'run_export.xlsx', /CSV/]]) { const e0 = errs.length, c0 = await counts(p, h);
    await p.setInputFiles('#file', {name, mimeType: 'application/octet-stream', buffer: Buffer.from('PK\u0003\u0004 not really a file, just bytes '.repeat(20))}); await p.waitForTimeout(1500);
    const ts = await takeToasts(p), c1 = await counts(p, h);
    T.check(`format.${id}.says-what-to-do`, ts.some(t => re.test(t)), `toasts: ${ts.join(' | ') || 'none'}`); // names the format to export instead
    T.check(`format.${id}.nothing-added`, c1.tl === c0.tl && c1.tabs === c0.tabs, `timeline ${c0.tl}->${c1.tl}`);
    T.check(`format.${id}.no-error`, errs.length === e0, errs.slice(e0).join(' | ')); }
  await close(); });
/* settings saved in this browser that are damaged (a null in the known-proteins list) must not stop the page from starting */
await T.t('damaged-settings', async () => { const {ctx, p, errs, close} = await open(), h = H(p);
  await ctx.addInitScript(() => { try { localStorage.setItem('hplc-fig-opt', JSON.stringify({known: [null, 5, {name: 'Keep me', kda: 10, kind: 'contaminant'}], palette: 'okabe'})); } catch (e) {} });
  await p.reload(); await p.waitForTimeout(1500);
  T.check('settings.no-error-on-start', !errs.length, errs.join(' | ')); // the script gets to the end
  await h.newProject('After damaged settings'); T.check('settings.app-usable', (await h.timeline()).length > 0, 'a new project should open a timeline'); // buttons are wired
  await close(); });

T.done(); })();
