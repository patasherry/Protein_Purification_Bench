// The app under test: APP=/path/to/app.html, else the protein-purification-bench*.html in the repository root.
// Kept separate from harness.js, which starts a local server when loaded.
const fs = require('fs'); const path = require('path');
const repo = path.resolve(__dirname, '..', '..'), files = fs.readdirSync(repo);
const found = files.find(f => /^protein-purification-bench.*\.html$/.test(f)) || files.find(f => /^hplc-figure-bench.*\.html$/.test(f)) || 'protein-purification-bench.html';
// No stale tests (#2291): the tests read the HTML, so an edit made in src/ and not yet built would go untested. Checked by each
// process that loads this without APP (compare.js gives its suite runs APP, so they skip it). In CI the HTML as committed is the
// authority, except for the Claude API worker, whose job runs there and sets PPB_WORKER.
const env = process.env;
if (!env.APP && !(env.CI && !env.PPB_WORKER) && fs.existsSync(path.join(repo, 'src'))) {
  const r = require('child_process').spawnSync(process.execPath, [path.join(repo, 'tools', 'build.js'), '--stale'], {encoding: 'utf8', env: Object.assign({}, env, {PPB_ROOT: repo})});
  if (r.status !== 0) throw new Error('src/ has edits the app lacks, so the tests would not see them. Run node tools/build.js first.\n' + (r.stderr || r.stdout || '').trim());
}
module.exports = path.resolve(process.env.APP || path.join(repo, found));
