// 2056 Home project delete: deleting a project from its Home card offers Undo, and after Undo and a reload the project is still listed;
// the archive view's toggle button reads "Back to projects", not "Archive" (#2056). UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => {
  const T = suite('2056_home_delete_undo');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    await h.newProject('Keep me 2056'); await h.addRun(src('his')); await h.wait(800);
    await p.click('#homeBtn'); await h.wait(800);
    const delBtn = p.locator('#projList .pcard, #projList [data-pid], #projList li, #projList > *').filter({hasText: 'Keep me 2056'}).locator('[data-pdel]').first();
    const btn = (await delBtn.count()) ? delBtn : p.locator('#projList [data-pdel]').first();
    await btn.evaluate(b => b.click()); await h.wait(800); await btn.evaluate(b => b.click()); await h.wait(500);
    const listedAfterDelete = (await p.locator('#projList').textContent()).includes('Keep me 2056');
    const undo = p.locator('#toast button', {hasText: 'Undo'}).first(), hasUndo = (await undo.count()) > 0;
    T.check('delete.undo-offered', hasUndo && !listedAfterDelete, JSON.stringify({hasUndo, listedAfterDelete, toasts: await h.toasts()}));
    if (hasUndo) { await undo.click(); await h.wait(600); }
    await p.reload(); await h.wait(1200);
    const home = (await p.locator('#projList').textContent().catch(() => '')) || '';
    T.check('delete.undo-keeps-project', home.includes('Keep me 2056'), home.slice(0, 300));
    await p.click('#homeArchive').catch(() => {}); await h.wait(400);
    const lbl = (await p.locator('#homeArchive').textContent()).trim();
    T.check('archive.button-label', lbl !== 'Archive' && /projects/i.test(lbl), lbl);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
