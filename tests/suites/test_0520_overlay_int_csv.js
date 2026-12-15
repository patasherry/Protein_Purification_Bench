// quick: ^editing the workflow figure in place: click a panel for its title, arrow note, width and gel size$
// Export displayed HPLC overlay peak table from #intCsv even when ÄKTA runs exist in the project (#2432).
const {open, H, suite, src, RES, fs, path} = require('../lib/harness');
(async () => { const T = suite('test_0520_overlay_int_csv'), {p, errs, close} = await open(), h = H(p);

  const downloadIntCsv = async tag => {
    const [dl] = await Promise.all([
      p.waitForEvent('download', {timeout: 5000}).catch(() => null),
      p.click('#intCsv')
    ]);
    if (!dl) return {dl: null, name: '', lines: []};
    const out = path.join(RES, `int-${tag}-${Date.now()}.csv`);
    await dl.saveAs(out);
    const raw = fs.readFileSync(out, 'utf8');
    const lines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(l => l.trim().length > 0);
    return {dl, name: dl.suggestedFilename(), lines};
  };

  await T.t('overlay-int-csv-with-runs-present', async () => {
    await h.newProject('Overlay Peak CSV Project');
    await h.addRun(src('his'));
    await p.click('.trace.run [data-act="copyTrace"]');
    await h.wait(400);
    await h.step('hplc');
    await h.wait(300);

    const r1 = await downloadIntCsv('unpooled');
    T.check('overlay-csv-downloads-with-run-loaded', !!r1.dl && r1.name === 'peak_integration.csv', JSON.stringify({hasDl: !!r1.dl, name: r1.name, toasts: await h.toasts()}));
    T.check('overlay-csv-header-and-data-rows', r1.lines[0] === 'Trace,Peak,RT,Height,Area,% Area' && r1.lines.length >= 2, JSON.stringify(r1.lines.slice(0, 3)));

    const tl = await h.timeline();
    const runStep = (tl.find(s => s.k && s.k.startsWith('run:')) || {}).k;
    T.check('run-step-found', !!runStep, JSON.stringify(tl));
    if (runStep) {
      await h.step(runStep);
      await h.pool('T1-T6');
      const rRun = await downloadIntCsv('akta-run');
      T.check('akta-run-csv-unchanged-off-overlay', !!rRun.dl && /^Run,Region,Start,End,/.test(rRun.lines[0] || '') && rRun.lines.length >= 2, JSON.stringify(rRun.lines.slice(0, 2)));

      await h.step('hplc');
      await h.wait(300);
      const r2 = await downloadIntCsv('pooled');
      T.check('overlay-csv-still-exports-overlay-table-when-run-pooled', !!r2.dl && r2.lines[0] === 'Trace,Peak,RT,Height,Area,% Area' && r2.lines.length >= 2, JSON.stringify(r2.lines.slice(0, 2)));
    }
  });

  T.check('no page errors', !errs.length, errs.join(' | ')); await close(); T.done(); })();
