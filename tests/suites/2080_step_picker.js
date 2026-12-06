// 2080: Construct step can be skipped like Transformation, Expression and Lysis (#2125).
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2080_step_picker');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await h.newProject('Step picker');
    await h.addRun(src('his')); await h.suggest();
    await h.gb(src('gb'));
    const taggedMass = () => p.$$eval('#protTable tr', rs => {
      const r = rs.find(tr => tr.cells[0] && /^Tagged\b/i.test(tr.cells[0].textContent.trim()));
      return r && r.cells[2] ? r.cells[2].textContent.trim() : '';
    });
    const massBefore = await taggedMass();
    T.check('tagged-mass-before', !!massBefore && +massBefore > 0, massBefore);

    await h.step('figure'); await h.wait(300);
    const svgBefore = await h.exportSvg();
    const textsBefore = (await h.svgBoxes(svgBefore)).texts.map(t => t.t.trim());
    const hasConstructPanel = ts => ts.some(t => /^(?:[A-Z]\s+)?Construct$/.test(t));
    T.check('workflow-has-construct-before', hasConstructPanel(textsBefore), JSON.stringify(textsBefore.slice(0, 20)));

    await h.step('construct');
    const skipBtn = p.locator('#ssActs [data-skip="1"]');
    const hasSkip = await skipBtn.isVisible();
    T.check('construct-has-skip-button', hasSkip, 'missing #ssActs [data-skip="1"] on construct');
    if (hasSkip) {
      await skipBtn.click(); await h.wait(300);
      const row = (await h.timeline()).find(x => x.k === 'construct');
      T.check('construct-row-skipped', !!(row && row.s === 'Skipped, left out of the figure and methods'), JSON.stringify(row));
      const massAfter = await taggedMass();
      T.check('tagged-mass-unchanged', massAfter === massBefore, `${massBefore} -> ${massAfter}`);

      await h.step('figure'); await h.wait(300);
      const svgAfter = await h.exportSvg();
      const textsAfter = (await h.svgBoxes(svgAfter)).texts.map(t => t.t.trim());
      T.check('workflow-omits-construct-after', !hasConstructPanel(textsAfter), JSON.stringify(textsAfter.slice(0, 20)));
      const methAfter = await h.methods();
      T.check('methods-omits-construct-after', !/was encoded in/i.test(methAfter), methAfter);
    }
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
