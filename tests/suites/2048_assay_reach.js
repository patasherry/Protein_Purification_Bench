// 2048 activity assays: in a new project with no run, the Final sample step shows "Add activity assay"; a kinetics table whose concentration
// column is named after the substrate ("ONPG (mM)") imports in Kinetics mode with every [S] filled (#2048). UI and DOM only.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2048_assay_reach');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await h.newProject('No run assay'); await h.step('final'); await h.wait(400);
    const btn = p.locator('#finAssayBtn, #assayOpenBtn').filter({visible: true}).first(), vis = (await btn.count()) > 0;
    T.check('no-run.add-assay-visible', vis, `visible: ${vis}`);
    if (vis) { await btn.click(); await h.wait(400); }
    const card = p.locator('#assayPanel .assay-card').first();
    if (await card.count()) {
      await p.click('#assayPasteToggle'); await p.fill('#assayPaste', 'ONPG (mM),Rate\n0.1,0.020\n0.25,0.041\n0.5,0.063\n1,0.085\n2,0.103\n5,0.118'); await p.click('#assayPasteGo'); await h.wait(500);
      const c2 = p.locator('#assayPanel .assay-card').last();
      const mode = await c2.getAttribute('data-assay-mode'), concs = await c2.locator('[data-ek="conc"]').evaluateAll(es => es.map(e => e.value));
      T.check('substrate-named.kinetics-with-s', mode === 'kinetics' && concs.length === 6 && concs.every(v => v !== '' && +v > 0), JSON.stringify({mode, concs}));
    } else T.check('substrate-named.kinetics-with-s', false, 'no assay card');
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  /* the same table through Quick mode with a run loaded, so the import is checked on its own */
  await T.t('substrate-named-quick', async () => {
    const Q = await open(), q = Q.p, hq = H(q); q.setDefaultTimeout(10000);
    try {
      await q.click('#homeQuick'); await hq.wait(350); await q.setInputFiles('#file', require('../lib/harness').src('his')); await hq.wait(1000);
      await q.locator('#assayOpenBtn').click(); await hq.wait(200); await q.click('#assayPasteToggle');
      await q.fill('#assayPaste', 'NAD+ (mM),Rate\n0.1,0.020\n0.25,0.041\n0.5,0.063\n1,0.085\n2,0.103\n5,0.118'); await q.click('#assayPasteGo'); await hq.wait(500);
      const c = q.locator('#assayPanel .assay-card').last(), mode = await c.getAttribute('data-assay-mode'), concs = await c.locator('[data-ek="conc"]').evaluateAll(es => es.map(e => e.value));
      T.check('substrate-named.quick-kinetics', mode === 'kinetics' && concs.length === 6 && concs.every(v => v !== '' && +v > 0), JSON.stringify({mode, concs}));
    } finally { await Q.close(); }
  });
  T.done();
})();
