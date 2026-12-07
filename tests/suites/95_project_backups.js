// 95 project backups (#2198): a removed run comes back, with its curve, from a backup, the version before the restore can be restored too, and the limits hold:
// 3 from today, 1 for each earlier day, 10 in all. Synthetic data, browser clock faked. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness');
(async () => { const T = suite('95_project_backups');
  const menu = async p => { if (!(await p.$eval('#projSettings', d => d.open))) await p.click('#projSettingsSum'); await p.waitForTimeout(200); const b = await p.$('#projBackups'); if (!b || !(await b.isVisible())) return null;
    await b.click(); await p.waitForTimeout(500); return p.$$eval('#bkRows .bk-row', rs => rs.map(r => r.textContent.replace(/\s+/g, ' '))); };
  const saved = (p, ms = 3600) => p.waitForTimeout(ms), runCount = p => p.$$eval('#list .trace.run', e => e.length), curve = p => p.$$eval('#paper svg path', ps => Math.max(0, ...ps.map(x => (x.getAttribute('d') || '').length)));
  await T.t('restore', async () => { const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); try {
    await h.newProject('Backups'); await saved(p); await h.addRun(src('his')); await saved(p); const c0 = await curve(p), r0 = await runCount(p);
    await p.evaluate(() => document.querySelector('#list .trace.run [data-act=del]').click()); await saved(p); const gone = await runCount(p);
    const rows = await menu(p); T.check('backup_listed', r0 === 1 && gone === 0 && !!rows && rows.some(r => /1 run\b/.test(r)), JSON.stringify({r0, gone, rows}));
    if (!rows) return;
    await p.locator('#bkRows .bk-row', {hasText: '1 run'}).first().locator('button').click(); await saved(p, 2500);
    if (await p.$('#tl [data-step^="run:"]')) { await p.click('#tl [data-step^="run:"]'); await h.wait(600); }
    const r1 = await runCount(p), c1 = await curve(p); T.check('run_and_curve_back', r1 === 1 && c0 > 200 && Math.abs(c1 - c0) < 0.05*c0, JSON.stringify({r1, c0, c1}));
    const rows2 = await menu(p); await p.locator('#bkRows .bk-row').first().locator('button').click(); await saved(p, 2500); T.check('version_before_restore', /0 runs/.test((rows2 || [])[0] || '') && await runCount(p) === 0, JSON.stringify(rows2));
    /* and the project still saves and reopens after a restore */
    await p.fill('#projName', 'Renamed').catch(async () => { await p.click('#projSettingsSum'); await p.fill('#projName', 'Renamed'); }); await p.dispatchEvent('#projName', 'change'); await saved(p); const st = await p.$eval('#saveState', e => e.textContent); await p.click('#homeBtn'); await h.wait(900);
    T.check('saves_after_restore', /^Saved/.test(st) && /Renamed/.test(await p.$eval('#home', e => e.innerText)), st);
    T.check('no_page_errors', !errs.length, errs.join(' | ')); } finally { await close(); } });
  await T.t('limits', async () => { const {p, close} = await open(), h = H(p); p.setDefaultTimeout(10000); try {
    const D0 = new Date(2026, 5, 1, 9, 0, 0).getTime(), at = (d, m) => p.clock.setFixedTime(D0 + d*864e5 + m*6e4); let k = 0;
    await at(0, 0); await h.newProject('Limits'); await saved(p, 900); await p.click('#projSettingsSum');
    const edit = async () => { await p.fill('#projName', 'Limits ' + ++k); await p.dispatchEvent('#projName', 'change'); await saved(p, 3100); };
    for (let d = 0; d < 13; d++) { await at(d, 60); await edit(); } for (const m of [80, 100, 120, 140, 160]) { await at(12, m); await edit(); }
    const rows = (await menu(p)) || [], days = {}; rows.forEach(r => { const d = (r.match(/Jun \d+/) || ['?'])[0]; days[d] = (days[d] || 0) + 1; }); const today = days['Jun 13'], rest = Object.entries(days).filter(([d]) => d !== 'Jun 13');
    T.check('limits_3_1_10', rows.length === 10 && today === 3 && rest.length === 7 && rest.every(([, n]) => n === 1), JSON.stringify({n: rows.length, days}));
    } finally { await close(); } });
  T.done();
})();
