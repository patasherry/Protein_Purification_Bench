// 00 preflight: AGENTS.md-derived repository preflight to prevent scope rejections
// Runs before PR creation (as part of the local test suite) and fails on stray files.
// baseline: fresh
const { execSync } = require('child_process');
const { suite } = require('../lib/harness');

(async () => {
  const T = suite('00_preflight');
  await T.t('AGENTS.md allowlist', async () => {
    let untracked = [], changed = [];
    try {
      const cwd = require('path').resolve(__dirname, '../../');
      untracked = execSync('git ls-files --others --exclude-standard', { encoding: 'utf-8', cwd }).trim().split('\n').filter(Boolean);
      changed = execSync('git diff --name-only HEAD', { encoding: 'utf-8', cwd }).trim().split('\n').filter(Boolean);
    } catch (e) {
      // If we're not in a git repository or git fails, we just skip the check
      return;
    }

    const files = [...new Set([...untracked, ...changed])];
    // the gate's own list (#1839): a file it would refuse is caught here, before the pull request
    const ALLOWED = new RegExp(JSON.parse(require('fs').readFileSync(require('path').resolve(__dirname, '../../.github/rules.json'), 'utf8')).allowed);

    const badFiles = [];
    for (const f of files) {
      if (ALLOWED.test(f)) continue;

      badFiles.push(f);
    }

    if (badFiles.length > 0) {
      const msg = `Stray files detected outside allowed scope: ${badFiles.join(', ')}\nRemediation: Remove scratch scripts, test logs, or patch files. Commit only the files the gate accepts: see allowed_in_words in .github/rules.json.`;
      T.check('files in allowlist', false, msg);
    } else {
      T.check('files in allowlist', true, '');
    }
  });
  T.done();
})();
