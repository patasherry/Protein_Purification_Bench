// 2250 assay import reachability: import buttons are offered next to the Add assay entry points (#finAssayBtn, #assayOpenBtn, timeline header) before any assay exists, and importing creates and opens the assay step (#2250). Synthetic data, UI and DOM only.
// quick: ^activity assays
// quick: ^the step timeline
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2250_assay_import_reach');
  const csvBuf = Buffer.from('Substrate (uM),Rate (uM/min)\n10,12\n50,35\n200,52\n');

  await T.t('project-reach-before-assay', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await h.newProject('Assay Reach 2250');
      const tlImp = p.locator('#tl [data-impassay="1"]');
      const tlImpVis = (await tlImp.count()) > 0 && await tlImp.isVisible();
      T.check('tl.import-visible-before-assay', tlImpVis);

      await h.step('final');
      const finImp = p.locator('#finAssayImpBtn');
      const finVis = (await finImp.count()) > 0 && await finImp.isVisible();
      T.check('final.finAssayImpBtn-visible-before-assay', finVis);

      const openImp = p.locator('#assayOpenImpBtn');
      const openImpVis = (await openImp.count()) > 0 && await openImp.isVisible();
      T.check('final.assayOpenImpBtn-visible-before-assay', openImpVis);

      if (finVis) {
        const [fc] = await Promise.all([p.waitForEvent('filechooser', {timeout: 5000}), finImp.click()]);
        await fc.setFiles({name: 'kinetics_reach.csv', mimeType: 'text/csv', buffer: csvBuf});
        await h.wait(400);
        const panelVis = await p.locator('#assayPanel').isVisible();
        const rows = await p.locator('#assayPanel .assay-card tr[data-entry-idx]').count();
        const hasStep = (await h.timeline()).some(s => String(s.k || '').startsWith('assay:'));
        T.check('final.import-opens-assay-with-rows', panelVis && hasStep && rows === 3, JSON.stringify({panelVis, hasStep, rows}));
      } else {
        T.check('final.import-opens-assay-with-rows', false, 'finAssayImpBtn missing');
      }
      T.check('project.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('timeline-import-from-construct', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await h.newProject('Timeline Import 2250');
      const tlImp = p.locator('#tl [data-impassay="1"]');
      const tlImpVis = (await tlImp.count()) > 0 && await tlImp.isVisible();
      if (tlImpVis) {
        const [fc] = await Promise.all([p.waitForEvent('filechooser', {timeout: 5000}), tlImp.click()]);
        await fc.setFiles({name: 'tl_kinetics.csv', mimeType: 'text/csv', buffer: csvBuf});
        await h.wait(400);
        const panelVis = await p.locator('#assayPanel').isVisible();
        const rows = await p.locator('#assayPanel .assay-card tr[data-entry-idx]').count();
        T.check('tl.import-opens-assay-card', panelVis && rows === 3, JSON.stringify({panelVis, rows}));
      } else {
        T.check('tl.import-opens-assay-card', false, 'tl import button missing');
      }
      T.check('tl.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  await T.t('quick-reach-before-assay', async () => {
    const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
    try {
      await p.click('#homeQuick'); await h.wait(350);
      await p.setInputFiles('#file', src('his')); await h.wait(800);
      const openBtnVis = await p.locator('#assayOpenBtn').isVisible();
      const openImp = p.locator('#assayOpenImpBtn');
      const openImpVis = (await openImp.count()) > 0 && await openImp.isVisible();
      T.check('quick.assayOpenImpBtn-visible-before-assay', openBtnVis && openImpVis, JSON.stringify({openBtnVis, openImpVis}));
      if (openImpVis) {
        const [fc] = await Promise.all([p.waitForEvent('filechooser', {timeout: 5000}), openImp.click()]);
        await fc.setFiles({name: 'quick_kinetics.csv', mimeType: 'text/csv', buffer: csvBuf});
        await h.wait(400);
        const panelVis = await p.locator('#assayPanel').isVisible();
        const rows = await p.locator('#assayPanel .assay-card tr[data-entry-idx]').count();
        T.check('quick.import-opens-assay-with-rows', panelVis && rows === 3, JSON.stringify({panelVis, rows}));
      } else {
        T.check('quick.import-opens-assay-with-rows', false, 'assayOpenImpBtn missing');
      }
      T.check('quick.no-errors', !errs.length, errs.join(' | '));
    } finally { await close(); }
  });

  T.done();
})();
