// 2054 export file names: in project "Prep Z", Export project and Save all (ZIP) are named after the project, not the first run's file (#2054).
// Two IMAC stand-in runs. UI and downloads only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2054_export_names');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(15000); p.on('dialog', d => d.accept());
  const dlName = async sel => { const [dl] = await Promise.all([p.waitForEvent('download', {timeout: 15000}).catch(() => null), p.click(sel).catch(() => null)]); return dl ? dl.suggestedFilename() : ''; };
  try {
    await h.newProject('Prep Z'); await h.addRun(src('his')); await h.suggest(); await h.addRun(src('ortho')); await h.suggest(); await h.step('figure'); await h.wait(500);
    const pj = await dlName('#projSave');
    T.check('names.export-project', /^Prep_Z/.test(pj), pj);
    const vis = await p.isVisible('#saveAll'), zp = vis ? await dlName('#saveAll') : '(Save all hidden)';
    T.check('names.save-all-zip', /^Prep_Z.*\.zip$/.test(zp), zp);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
