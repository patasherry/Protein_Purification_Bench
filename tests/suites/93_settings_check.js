// 93 settings check (#2202): a project file with unusable settings opens with the defaults in their place and says which, a file from a newer format
// opens with a warning, and a good file opens without either message and keeps its settings. Synthetic files. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness'); const fs = require('fs');
(async () => { const T = suite('93_settings_check'); let good = null;
  await T.t('make', async () => { const {p, close} = await open(), h = H(p); try { await h.newProject('Good'); await h.addRun(src('his')); await h.wait(500);
    await p.$eval('#o-fs', e => { e.value = '11'; e.dispatchEvent(new Event('input', {bubbles: true})); }); await h.wait(300);
    const d = p.waitForEvent('download'); await p.click('#projSave'); good = JSON.parse(fs.readFileSync(await (await d).path(), 'utf8')); } finally { await close(); } });
  const load = async edit => { const {p, errs, close} = await open(), h = H(p); try { const d = JSON.parse(JSON.stringify(good)); edit(d); await p.setInputFiles('#file', {name: 'test_project.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(d))}); await h.wait(2000);
    return {msg: (await h.toasts()).join(' | '), w: await p.$eval('#paper svg', e => e.getBoundingClientRect().width).catch(() => 0), v: await p.evaluate(() => Object.fromEntries(['o-fs', 'o-w', 'o-intBase'].map(i => [i, document.getElementById(i).value]))), errs: errs.slice()}; } finally { await close(); } };
  await T.t('damaged', async () => { const r = await load(d => Object.assign(d.opt, {w: -3, fs: 'big', intBase: 'nonsense'})), S = JSON.stringify(r);
    T.check('defaults_back', r.v['o-w'] === '3.5' && r.v['o-fs'] === '8' && r.v['o-intBase'] === 'line', S); T.check('figure_drawn', r.w > 50 && !r.errs.length, S); T.check('says_which', /3 saved settings were not usable/.test(r.msg) && /Integration baseline/.test(r.msg), S); });
  await T.t('newer', async () => { const r = await load(d => { d.schemaVersion = 99; }); T.check('newer_warning', /newer version of this app/.test(r.msg), r.msg); });
  await T.t('good', async () => { const r = await load(() => {}); T.check('good_file_quiet', !/not usable|newer version/.test(r.msg) && r.v['o-fs'] === '11' && !r.errs.length, JSON.stringify(r)); });
  T.done();
})();
