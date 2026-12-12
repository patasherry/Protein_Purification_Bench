// #1933: Home offers a whole example project built from invented data (a construct, expression and lysis, IMAC, SUMO cleavage,
// reverse IMAC, SEC, one gel whose lanes are those runs' fractions, NanoDrop readings), so the app can be tried without lab files.
const {open, H, suite} = require('../lib/harness');
(async () => { const T = suite('67_example_project'), {p, errs, close} = await open({width: 1440, height: 1000}), h = H(p);
  await T.t('open-example', async () => {
    const btn = p.locator('#homeExample');
    T.check('example/button-on-home', (await btn.count()) === 1 && await btn.isVisible() && /example project/i.test(await btn.innerText()), (await btn.count()) ? await btn.innerText() : 'no button');
    if (!(await btn.count())) return;
    await btn.click();
    await p.waitForFunction(() => document.querySelectorAll('#tl [data-step^="run:"]').length >= 3, null, {timeout: 20000}).catch(() => {}); await h.wait(1500);
    const tl = await h.timeline(), titles = tl.map(x => x.t);
    T.check('example/three-runs-named', ['IMAC', 'Reverse IMAC', 'Size exclusion'].every(t => titles.includes(t)), JSON.stringify(titles));
    T.check('example/cleavage-step', tl.some(x => x.k === 'cleave'), JSON.stringify(tl.map(x => x.k)));
    T.check('example/upstream-steps', ['construct', 'expr', 'lysis', 'final'].every(k => tl.some(x => x.k === k)), JSON.stringify(tl.map(x => x.k)));
    await h.step('figure'); await h.wait(800);
    const svg = await h.exportSvg(), {texts} = await h.svgBoxes(svg), words = new Set(texts.map(t => t.t.trim()));
    T.check('example/figure-has-each-step', ['IMAC', 'Reverse IMAC', 'Size exclusion'].every(t => texts.some(q => q.t.includes(t))), [...words].filter(w => /IMAC|Size/.test(w)).join(' | '));
    const lanes = ['A8', 'A9', 'A10', 'B3', 'B9', 'C11', 'C12', 'D2'];
    T.check('example/gel-lanes-under-their-runs', lanes.every(l => words.has(l)), `missing lanes: ${lanes.filter(l => !words.has(l)).join(', ')}`);
    const methods = await p.evaluate(() => { const e = document.querySelector('#methodsText'); return e ? (e.value || e.textContent || '') : ''; });
    T.check('example/methods-complete', methods.length > 200 && !/not entered/.test(methods), (methods.match(/\[[^\]]*not entered[^\]]*\]/g) || []).join(' ') || `${methods.length} chars`);
    /* the example's numbers must look like a real purification (#1937): the re-audit found a 390% step yield (a 0.2 mm UV path
       typed into a field that is in mm), purity near 65% (the drawn wells were measured as a band), a 9.62 in tall figure and three
       messages on opening, one of them wrong */
    const page = await p.evaluate(() => document.body.innerText);
    const row = page.match(/Step\tPool\tVolume[^\n]*\n([\s\S]*?)\n\n/), rows = row ? row[1].split('\n').map(r => r.split('\t')) : [];
    const steps = rows.filter(r => /^\d\./.test(r[0])), yields = steps.map(r => +r[5]).filter(v => !isNaN(v) && v > 0), pur = steps.map(r => +String(r[6] || '').replace(/[^\d.]/g, '')).filter(v => v > 0);
    T.check('example/step-yields-plausible', steps.length === 3 && yields.length >= 2 && yields.every(v => v <= 100), JSON.stringify(steps));
    T.check('example/purity-plausible', pur.length === 3 && pur.every(v => v >= 85), JSON.stringify(pur));
    /* #2024: the example's SUMO is yeast Smt3 (UniProt Q12306, residues 1-98: one Tyr, no Trp), so His6-SUMO absorbs about 0.11 per mg/mL, not 4.71 */
    const prot = await p.$$eval('#protTable tr', rs => rs.map(r => [...r.cells].map(c => c.textContent.trim()))), tagOnly = prot.find(r => r[0] === 'Tag only') || [];
    T.check('example/sumo-tag-a280-real', tagOnly.length >= 5 && +tagOnly[4] > 0 && +tagOnly[4] < 0.5, JSON.stringify(prot));
    const ht = +((svg.match(/height="([\d.]+)in"/) || [])[1] || 99);
    T.check('example/figure-fits-a-page', ht <= 9.5, `figure ${ht} in tall`);
    const msgs = await h.toasts();
    T.check('example/one-opening-message', msgs.length === 1 && /example project opened/i.test(msgs[0]), JSON.stringify(msgs));

    /* Showcase checks: cloning workflow & multi-attempt provenance, calibrated agarose gel SVG, OD600 growth curve,
       NanoDrop UV spectra, SEC Kav calibration, Michaelis-Menten kinetics, synthetic 3D fold, and Project Explorer */
    await h.allSteps();
    const allTl = await h.timeline(), clRows = allTl.filter(x => /^clone:/.test(x.k));
    const pcrRow = clRows.find(x => x.t === 'PCR amplification');
    T.check('example/cloning-stages-complete', clRows.length >= 12 && clRows.every(x => x.done && !x.warn) && !!pcrRow && /2 attempts: 1 completed, 1 failed/.test(pcrRow.s), JSON.stringify(clRows.map(x => [x.t, x.s, x.done, x.warn])));
    T.check('example/methods-showcase-sections', /Plasmid pET28-SUMO-example was generated/.test(methods) && /Plasmidsaurus/.test(methods) && /monitored by OD600 \(7 readings\)/.test(methods) && /Cytiva LMW calibration kit/.test(methods) && /Michaelis-Menten/.test(methods), methods.slice(0, 500));

    const agRow = clRows.find(x => /PCR product analysis|Agarose/i.test(x.t));
    let agOk = false, agDet = 'no agarose stage';
    if (agRow) {
      await h.step(agRow.k); await h.wait(300);
      const agSvg = await h.exportSvg(), agBx = await h.svgBoxes(agSvg), agTxt = agBx.texts.map(t => t.t.trim());
      agOk = agBx.clipped.length === 0 && agTxt.some(t => /Estimated size:\s*1334 bp/.test(t)) && agTxt.some(t => /Estimated size:\s*3037 bp/.test(t)) && agTxt.includes('Figure Legend');
      agDet = agBx.clipped.length ? 'clipped: ' + agBx.clipped.join(' | ') : agTxt.join(' | ');
    }
    T.check('example/agarose-gel-figure-calibrated', agOk, agDet);

    await h.step('expr'); await h.wait(250);
    const grInfo = await p.evaluate(() => ({
      pts: document.querySelectorAll('#odGrowthPlot svg[data-chart="od-growth"] circle[data-pt-od]').length,
      markers: [...document.querySelectorAll('#odGrowthPlot svg .od-marker')].map(e => e.getAttribute('data-marker')),
      tcVis: !!(document.querySelector('#projTitleCard') && !document.querySelector('#projTitleCard').hidden),
      tcTxt: (document.querySelector('#projTitleCard') || {}).innerText || ''
    }));
    T.check('example/growth-curve-and-3d-card', grInfo.pts === 7 && ['inoculation', 'induction', 'harvest'].every(m => grInfo.markers.includes(m)) && grInfo.tcVis && /50\.4 kDa/.test(grInfo.tcTxt), JSON.stringify(grInfo));

    const calRow = allTl.find(x => /^cal:/.test(x.k)), kinRow = allTl.find(x => /^assay:/.test(x.k));
    let calOk = false, calDet = 'no cal row', kinOk = false, kinDet = 'no assay row';
    if (calRow) {
      await h.step(calRow.k); await h.wait(250);
      const calSvg = await h.exportSvg(), calBx = await h.svgBoxes(calSvg);
      calOk = calBx.clipped.length === 0 && calBx.texts.some(t => /Kav/.test(t.t)) && calBx.texts.some(t => /Conalbumin|Ovalbumin/.test(t.t));
      calDet = calBx.clipped.length ? 'clipped: ' + calBx.clipped.join(' | ') : calBx.texts.map(t => t.t).join(' | ');
    }
    T.check('example/sec-calibration-figure', calOk, calDet);
    if (kinRow) {
      await h.step(kinRow.k); await h.wait(250);
      const kinSvg = await h.exportSvg(), kinBx = await h.svgBoxes(kinSvg);
      kinOk = kinBx.clipped.length === 0 && kinBx.texts.some(t => /U\/mL/.test(t.t)) && kinBx.texts.some(t => /Km|Vmax|mM/.test(t.t));
      kinDet = kinBx.clipped.length ? 'clipped: ' + kinBx.clipped.join(' | ') : kinBx.texts.map(t => t.t).join(' | ');
    }
    T.check('example/kinetics-assay-figure', kinOk, kinDet);

    await p.click('#openDirBtn'); await h.wait(300);
    const dirNames = await p.$$eval('#dirContent .dir-row', rs => rs.map(r => r.getAttribute('data-dir-name') || ''));
    T.check('example/explorer-folder-and-mutant-prep', ['Cloning & maps', 'WT His-SUMO (2 L)', 'K142A mutant (ATH)'].every(n => dirNames.includes(n)), JSON.stringify(dirNames));
    await p.evaluate(() => { const m = document.querySelector('#projExplorerModal'); if (m && m.open) m.close(); });

    await p.click('#homeBtn'); await p.waitForSelector('#npName', {state: 'visible', timeout: 8000}); await h.wait(300);
    const homeCard = await p.evaluate(() => {
      const c = [...document.querySelectorAll('#projList .pcard')].find(e => /Example project/i.test(e.innerText));
      return c ? {status: (c.querySelector('.status-badge') || {}).textContent || '', thumb: !!c.querySelector('.pstruct-thumb svg')} : null;
    });
    T.check('example/home-completed-with-3d-thumb', !!homeCard && homeCard.status === 'Completed' && homeCard.thumb, JSON.stringify(homeCard));

    await h.newProject('Blank after example');
    const cleanTl = await h.timeline();
    T.check('example/no-sec-cal-leak-to-new-project', !cleanTl.some(x => /^cal:/.test(x.k)), JSON.stringify(cleanTl.map(x => x.k)));

    T.check('example/no-page-errors', !errs.length, errs.join(' | '));
  });
  await close(); T.done(); process.exit(0);
})();
