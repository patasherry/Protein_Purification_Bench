// quick: ^protein: sequence properties and PDB structures$
// When a custom A280 (1 mg/mL) override is active, #protEps discloses the custom value in use alongside the sequence-derived estimate while keeping >10 and >100 warnings intact (#2552).
const {open, H, suite} = require('../lib/harness');

(async () => {
  const T = suite('test_2552_eps_override_notice');

  // Invented neutral synthetic 177-aa sequence (~18.8 kDa, 5 Trp + 5 Tyr -> eps280 = 34,950 M^-1 cm^-1, A280 (1 mg/mL) = 1.863)
  const SYNTH_SEQ = 'M' + 'GSAEKLVTDQ'.repeat(16) + 'WY'.repeat(5) + 'AAAAGG';

  const setField = async (p, sel, val) => {
    await p.fill(sel, val);
    await p.dispatchEvent(sel, 'input');
    await p.dispatchEvent(sel, 'change');
  };

  await T.t('custom-a280-override-disclosed-with-sequence-estimate', async () => {
    const {p, errs, close} = await open(), h = H(p);
    p.setDefaultTimeout(15000);
    try {
      await h.newProject('Custom A280 Override Notice');
      await h.step('construct');

      if (await p.isVisible('#o-tagPreset2')) {
        await p.selectOption('#o-tagPreset2', '');
        await p.dispatchEvent('#o-tagPreset2', 'change');
      }
      await setField(p, '#o-eps', '');
      await setField(p, '#protSeq', SYNTH_SEQ);
      await h.wait(250);

      const baseEps = await p.$eval('#protEps', e => e.textContent.trim());
      T.check(
        'sequence-only-baseline-shown',
        baseEps.includes('34,950') && baseEps.includes('18.63') && baseEps.includes('1.863'),
        baseEps
      );

      await setField(p, '#o-eps', '1.525');
      await h.wait(200);

      const overVis = await p.locator('#protEps').isVisible();
      const overEps = await p.$eval('#protEps', e => e.textContent.trim());
      const warnNormalVis = await p.locator('#epsWarn').isVisible();
      T.check(
        'normal-range-override-discloses-custom-and-sequence-estimate',
        overVis &&
        /custom A₂₈₀ of 1 mg\/mL/i.test(overEps) &&
        overEps.includes('1.525') &&
        overEps.includes('15.25') &&
        /sequence estimate/i.test(overEps) &&
        overEps.includes('34,950') &&
        overEps.includes('1.863') &&
        !warnNormalVis,
        JSON.stringify({overVis, overEps, warnNormalVis})
      );

      await setField(p, '#o-eps', '15');
      await h.wait(200);

      const warn15Vis = await p.locator('#epsWarn').isVisible();
      const warn15Txt = await p.$eval('#epsWarn', e => e.textContent.trim());
      const over15Eps = await p.$eval('#protEps', e => e.textContent.trim());
      T.check(
        'above-10-override-preserves-unit-check-warning',
        warn15Vis &&
        /Unit check:/i.test(warn15Txt) &&
        warn15Txt.includes('15') &&
        over15Eps.includes('15.000') &&
        over15Eps.includes('1.863'),
        JSON.stringify({warn15Vis, warn15Txt, over15Eps})
      );

      await setField(p, '#o-eps', '34950');
      await h.wait(200);

      const warnMolarVis = await p.locator('#epsWarn').isVisible();
      const warnMolarTxt = await p.$eval('#epsWarn', e => e.textContent.trim());
      const molarEps = await p.$eval('#protEps', e => e.textContent.trim());
      T.check(
        'above-100-molar-warning-does-not-claim-override-in-use',
        warnMolarVis &&
        /molar ε₂₈₀/i.test(warnMolarTxt) &&
        /withheld/i.test(warnMolarTxt) &&
        molarEps === baseEps,
        JSON.stringify({warnMolarVis, warnMolarTxt, molarEps, baseEps})
      );

      await setField(p, '#o-eps', '');
      await h.wait(200);

      const clearedWarnVis = await p.locator('#epsWarn').isVisible();
      const restoredEps = await p.$eval('#protEps', e => e.textContent.trim());
      T.check(
        'clearing-override-restores-plain-sequence-display',
        !clearedWarnVis && restoredEps === baseEps,
        JSON.stringify({clearedWarnVis, restoredEps, baseEps})
      );

      T.check('no-page-errors', errs.length === 0, errs.join(' | '));
    } finally {
      await close();
    }
  });

  T.done();
})();
