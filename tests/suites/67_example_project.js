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
    T.check('example/no-page-errors', !errs.length, errs.join(' | '));
  });
  await close(); T.done(); process.exit(0);
})();
