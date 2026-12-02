const {open, H, suite, path, DATA, fs} = require('../lib/harness');

const num = s => {
  const m = String(s == null ? '' : s).replace(/[≈~,]/g, '').match(/-?\d+(\.\d+)?/);
  return m ? +m[0] : null;
};

(async () => {
  const T = suite('1785_sec_cleavage_byproducts');
  const {p, errs, close} = await open(), h = H(p);
  p.on('dialog', d => d.accept());

  const openFolds = loc => loc.evaluate(e => {
    let d = e.closest('details');
    while (d) { d.open = true; d = d.parentElement && d.parentElement.closest('details'); }
  });

  await T.t('sec_cleavage_aware_monomer_mass', async () => {
    await h.newProject('Cleavage-Aware SEC');

    // Load a tagged construct GenBank file (His6-SUMO fusion: ~28.2 kDa tagged, ~15.2 kDa cleaved)
    await h.gb(path.join(DATA, 'standins/sumo_fusion_test.gb'));
    await h.wait(800);

    // Prepare two synthetic SEC runs from sec_inject2.csv (peaks at Ve = 12 mL and 15 mL)
    const secCsv = fs.readFileSync(path.join(DATA, 'science/sec_inject2.csv'));
    await p.click('#tl [data-addmenu]');
    await p.click('#tl [data-addstep=run]');
    await p.setInputFiles('#file', [
      {name: 'pre_cleave_sec.csv', mimeType: 'text/csv', buffer: secCsv},
      {name: 'post_cleave_sec.csv', mimeType: 'text/csv', buffer: secCsv}
    ]);
    await h.wait(1500);

    const runSteps = (await h.timeline()).filter(x => /^run:/.test(x.k));
    T.check('two_sec_runs_loaded', runSteps.length === 2, `got ${runSteps.length} runs`);
    if (runSteps.length !== 2) return;

    // Add a protease cleavage step after the first SEC run
    await h.step(runSteps[0].k);
    await h.wait(300);
    await p.click('#tl [data-addmenu]');
    await p.click('#tl [data-addstep=cleave]');
    await h.wait(500);

    // Ensure cleaveAfter points to the first run
    const preRunId = runSteps[0].k.replace(/^run:/, '');
    await p.locator('#pr-cleaveAfter').selectOption(preRunId);
    await p.locator('#pr-cleaveAfter').dispatchEvent('change');
    await h.wait(400);

    // Configure SEC calibration on the first SEC run (V0=8, Vt=24, 100 kDa @ 12 mL, 10 kDa @ 16 mL)
    await h.step(runSteps[0].k);
    await h.wait(400);
    await p.click('#moreBtn').catch(() => {});
    const stdsChk = p.locator('#o-secStds');
    await openFolds(stdsChk);
    if (!(await stdsChk.isChecked())) {
      await stdsChk.check({force: true});
      await h.wait(300);
    }
    await p.locator('#sec-v0').fill('8'); await p.locator('#sec-v0').dispatchEvent('change');
    await p.locator('#sec-vt').fill('24'); await p.locator('#sec-vt').dispatchEvent('change');
    while (await p.locator('#secStdList .krow').count() < 2) {
      await p.click('#sec-addStd');
      await h.wait(150);
    }
    await p.locator('#ss-n0').fill('Std1'); await p.locator('#ss-k0').fill('100'); await p.locator('#ss-v0').fill('12');
    await p.locator('#ss-n0').dispatchEvent('change'); await p.locator('#ss-k0').dispatchEvent('change'); await p.locator('#ss-v0').dispatchEvent('change');
    await p.locator('#ss-n1').fill('Std2'); await p.locator('#ss-k1').fill('10'); await p.locator('#ss-v1').fill('16');
    await p.locator('#ss-n1').dispatchEvent('change'); await p.locator('#ss-k1').dispatchEvent('change'); await p.locator('#ss-v1').dispatchEvent('change');
    await h.wait(400);

    const getRatioAtVe = async targetVe => {
      const pt = await h.peakTable();
      const head = pt[0] || [];
      const veCol = head.findIndex(c => /^Ve|Center|Elution/i.test(c));
      const olCol = head.findIndex(c => /× monomer/i.test(c));
      if (veCol < 0 || olCol < 0) return {veCol, olCol, ratio: null, head};
      const row = pt.slice(1).find(r => T.near(num(r[veCol]), targetVe, 0.2));
      return {veCol, olCol, ratio: row ? num(row[olCol]) : null, cell: row ? row[olCol] : null};
    };

    // Integrate pre-cleavage SEC run and check oligomer ratio (100 kDa / 28.2 kDa ≈ 3.5x)
    await p.click('#intAuto').catch(() => {});
    await h.wait(500);
    const preRes = await getRatioAtVe(12);
    T.check('pre_cleavage_uses_fusion_mass', preRes.ratio != null && T.near(preRes.ratio, 100 / 28.2, 0.25),
      `pre-cleavage 12 mL peak: expected ~3.5x (100 / 28.2 kDa), got ${JSON.stringify(preRes)}`);

    // Integrate post-cleavage SEC run and check oligomer ratio (100 kDa / 15.2 kDa ≈ 6.6x)
    await h.step(runSteps[1].k);
    await h.wait(400);
    await p.click('#intAuto').catch(() => {});
    await h.wait(500);
    const postRes = await getRatioAtVe(12);
    T.check('post_cleavage_uses_cut_mass', postRes.ratio != null && T.near(postRes.ratio, 100 / 15.2, 0.35),
      `post-cleavage 12 mL peak: expected ~6.6x (100 / 15.2 kDa), got ${JSON.stringify(postRes)}`);

    // Explicit user override in #o-secMono overrides both pre- and post-cleavage runs (100 kDa / 50 kDa = 2.0x)
    const monoInp = p.locator('#o-secMono');
    await openFolds(monoInp);
    await monoInp.fill('50');
    await monoInp.dispatchEvent('input');
    await monoInp.dispatchEvent('change');
    await h.wait(400);
    const postOverride = await getRatioAtVe(12);
    T.check('override_post_cleavage_uses_secMono', postOverride.ratio != null && T.near(postOverride.ratio, 2.0, 0.15),
      `post-cleavage with secMono=50: expected 2.0x, got ${JSON.stringify(postOverride)}`);

    await h.step(runSteps[0].k);
    await h.wait(400);
    const preOverride = await getRatioAtVe(12);
    T.check('override_pre_cleavage_uses_secMono', preOverride.ratio != null && T.near(preOverride.ratio, 2.0, 0.15),
      `pre-cleavage with secMono=50: expected 2.0x, got ${JSON.stringify(preOverride)}`);

    // Clearing #o-secMono restores cleavage-aware construct mass
    await openFolds(monoInp);
    await monoInp.fill('');
    await monoInp.dispatchEvent('input');
    await monoInp.dispatchEvent('change');
    await h.wait(400);
    const preRestored = await getRatioAtVe(12);
    T.check('cleared_override_restores_fusion_mass', preRestored.ratio != null && T.near(preRestored.ratio, 100 / 28.2, 0.25),
      `pre-cleavage after clearing secMono: expected ~3.5x, got ${JSON.stringify(preRestored)}`);
  });

  T.check('no page errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
