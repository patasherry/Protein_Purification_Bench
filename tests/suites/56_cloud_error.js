// When the page is hosted with cloud storage and the storage cannot be reached, the app says so (#1820) instead of quietly
// switching to this browser's storage, where saved projects look deleted and new work is kept out of sight.
const {open, H, suite} = require('../lib/harness');
(async () => { const T = suite('56_cloud_error'), {p, errs, close} = await open(), h = H(p);
  await T.t('cloud-unreachable', async () => {
    await h.newProject('Browser only project'); await p.waitForTimeout(2000); // saved in this browser, before cloud storage exists
    await p.addInitScript(() => { window.claude = {use: async () => { throw new Error('host API unavailable'); }}; });
    await p.reload(); await p.waitForTimeout(3500);
    const b = await p.evaluate(() => { const e = document.querySelector('#cloudError'); return e ? {shown: !!(e.offsetWidth || e.offsetHeight), text: e.textContent.trim(), retry: !!e.querySelector('button')} : null; });
    T.check('cloud-error/banner-shown', !!(b && b.shown && /Could not reach your saved projects/.test(b.text)), JSON.stringify(b));
    T.check('cloud-error/offers-retry', !!(b && b.retry), JSON.stringify(b));
    await p.click('#homeBtn').catch(() => {}); await p.waitForTimeout(500);
    const listed = await p.evaluate(() => document.body.innerText.includes('Browser only project'));
    T.check('cloud-error/no-switch-to-browser-storage', !listed, listed ? 'Home lists a project from this browser as if it were the cloud list' : 'not listed');
  });
  T.check('no-page-errors', !errs.filter(e => !/host API unavailable|Cloud storage unavailable/.test(e)).length, errs.join(' | '));
  await close(); T.done(); process.exit(0);
})();
