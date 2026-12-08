// 2004 BL21(DE3) heat-shock quick-fill chips match NEB C2527 protocol (42 °C for 10 s, 5 min on ice, 950 µL SOC, 1 h at 37 °C). UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2004_heat_shock_neb');
  const {p, errs, close} = await open(), h = H(p);
  p.setDefaultTimeout(15000);
  const exp = 'heat shock (42 °C for 10 s, 5 min on ice, 950 µL SOC, 1 h at 37 °C)';
  try {
    await h.newProject('Heat shock NEB C2527');
    await h.step('transform');
    for (const [id, label, sel] of [
      ['kan', 'Heat shock, BL21(DE3), kanamycin', '50 µg/mL kanamycin'],
      ['carb', 'Heat shock, BL21(DE3), carbenicillin', '100 µg/mL carbenicillin']
    ]) {
      await p.locator('#ssQuick .qchip', {hasText: label}).click();
      await h.wait(200);
      const methodVal = await p.locator('#pr-trMethod').inputValue();
      const selVal = await p.locator('#pr-trSel').inputValue();
      const methTxt = await h.methods();
      T.check(
        `neb_c2527.${id}_chip_and_methods`,
        methodVal === exp && selVal === sel && methTxt.includes('42 °C for 10 s, 5 min on ice, 950 µL SOC'),
        JSON.stringify({methodVal, selVal, methTxt})
      );
    }
    const dlHas = await p.evaluate(v => [...document.querySelectorAll('#dl-trmethod option')].some(o => o.value === v), exp);
    T.check('neb_c2527.datalist_matches', dlHas, 'dl-trmethod option missing NEB C2527 protocol');
  } finally {
    T.check('no page errors', !errs.length, errs.join(' | '));
    await close();
  }
  T.done();
})();
