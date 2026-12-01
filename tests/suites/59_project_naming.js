// A new project shows the names the user typed (#1826): no "Prep 001" crumb they never chose, one word for the top folder
// ("Top level", as on Home), no emoji in the crumbs, and the browser tab names the project.
const {open, H, suite} = require('../lib/harness');
(async () => { const T = suite('59_project_naming'), {p, errs, close} = await open(), h = H(p);
  await T.t('new-project', async () => {
    await h.newProject('Demo KPP'); await p.waitForTimeout(600);
    const bar = await p.$eval('#projDirCrumbs', e => e.innerText.trim()).catch(() => '');
    T.check('naming/no-untyped-prep-name', !/Prep 001/.test(bar), bar);
    T.check('naming/top-folder-called-top-level', /Top level/.test(bar) && !/\bRoot\b/.test(bar), bar);
    T.check('naming/no-emoji-in-crumbs', !/[\u{1F300}-\u{1FAFF}]/u.test(bar), bar);
    T.check('naming/tab-title-names-project', /Demo KPP/.test(await p.title()), await p.title());
    await p.click('#homeBtn').catch(() => {}); await p.waitForTimeout(500);
    T.check('naming/home-tab-title', (await p.title()) === 'Protein Purification Bench', await p.title());
  });
  T.check('no-page-errors', !errs.length, errs.join(' | '));
  await close(); T.done(); process.exit(0);
})();
