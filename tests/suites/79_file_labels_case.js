// 79 file labels case: the project browser on Home and the Project Explorer inside a project name the same actions
// the same way, in sentence case like the rest of the app ("Start project", "Export project", "New folder").
// Home said "New Project", "New Folder", "Application Settings" and "Updated (Newest)" while the Project Explorer
// said "New folder". UI and DOM only: the text on screen.
const {open, H, suite, src} = require('../lib/harness');

/* a label is in sentence case when no word after the first starts with a capital, apart from acronyms (ÄKTA, CSV),
   names in the allow list, with any opening bracket or quote ignored */
const ALLOW = new Set(['Explorer', 'Bench', 'Protein', 'Purification', 'QC', 'Passport']);
const bad = t => t.trim().split(/\s+/).slice(1).map(w => w.replace(/^[("'“]+/, '')).filter(w => /^[A-ZÄÖÜ][a-zäöü]/.test(w) && !ALLOW.has(w.replace(/[^\wÄÖÜäöü]/g, '')));
const visText = (p, sel) => p.$$eval(sel, es => es.filter(e => e.getClientRects().length).map(e => (e.tagName === 'SELECT' ? [...e.options].map(o => o.text) : [e.textContent.trim()])).flat().filter(Boolean));

(async () => {
  const T = suite('79_file_labels_case');
  const {p, errs, close} = await open({width: 1440, height: 900}), h = H(p);
  await T.t('home', async () => {
    const labels = [...await visText(p, '#homeToolbar button, #homeToolbar select'), ...await visText(p, '#homeTitle')];
    const off = labels.filter(t => bad(t).length);
    T.check('home_sentence_case', labels.length > 5 && !off.length, off.join(' | ') || `${labels.length} labels`);
    await p.click('#homeNewFolder'); await h.wait(250);
    const dt = (await visText(p, '#homePromptTitle'))[0] || '', dv = await p.locator('#homePromptInput').inputValue();
    T.check('new_folder_dialog_case', !!dt && !bad(dt).length && !bad(dv).length, `${dt} / ${dv}`);
    await p.click('#homePromptCancel'); await h.wait(200);
    await p.click('#homeSettings'); await h.wait(250);
    const st = (await visText(p, '#homeSettingsTitle'))[0] || '';
    T.check('settings_dialog_case', !!st && !bad(st).length, st);
    await p.click('#homeSettingsClose'); await h.wait(200);
  });
  const homeFolder = ((await visText(p, '#homeNewFolder'))[0] || '').trim();
  await T.t('explorer', async () => {
    await h.newProject('Labels case'); await h.addRun(src('his'));
    await p.click('#openDirBtn'); await h.wait(400);
    const ex = await p.$$eval('#projExplorerModal button', bs => bs.filter(b => b.getClientRects().length).map(b => b.textContent.replace(/\s+/g, ' ').trim()));
    const exFolder = (ex.find(t => /new folder/i.test(t)) || '').replace(/^\+\s*/, '').trim();
    T.check('same_words_home_and_explorer', !!homeFolder && homeFolder === exFolder, `Home "${homeFolder}", Project Explorer "${exFolder}"`);
  });
  T.check('no_page_errors', !errs.length, errs.join(' | '));
  await close();
  T.done();
})();
