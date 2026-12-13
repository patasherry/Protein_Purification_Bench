// Runs the whole suite on a baseline and on a new build, then lists what changed.
// Usage: node compare.js [new.html] [suite filters...]
//   new.html defaults to the app in the repository root (your working copy).
//   The baseline is BASE=/path/old.html or BASE=<git ref>; default origin/main.
// Output: results/compare.md with regressions (pass on baseline, fail on new, or passed on baseline and missing on new, or a new
//   :threw/crashed/time-budget failure), fixes, and checks that exist in only one run.
const { spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const APPF = require('./lib/app'), arg = process.argv[2] && /\.html?$/i.test(process.argv[2]) ? process.argv[2] : null;
const NEW = path.resolve(arg || APPF), filt = process.argv.slice(arg ? 3 : 2);
if (!fs.existsSync(NEW)) { console.error('No app file at ' + NEW); process.exit(2); }
/* the baseline: BASE=/path/old.html, or BASE=<git ref> (default origin/main), read from git without touching the working tree */
let BASE = process.env.BASE || 'origin/main';
if (!fs.existsSync(BASE)) { const ref = BASE, repo = path.resolve(__dirname, '..'); let rel = path.relative(repo, APPF).split(path.sep).join('/');
  let r = spawnSync('git', ['-C', repo, 'show', `${ref}:${rel}`], {maxBuffer: 1 << 28});
  if (r.status !== 0) { const ls = spawnSync('git', ['-C', repo, 'ls-tree', '--name-only', ref], {encoding: 'utf8'}); const alt = (ls.stdout || '').split('\n').find(f => /^(?:protein-purification-bench|hplc-figure-bench).*\.html$/.test(f)); if (alt) { rel = alt; r = spawnSync('git', ['-C', repo, 'show', `${ref}:${rel}`], {maxBuffer: 1 << 28}); } }
  if (r.status !== 0) { console.error(`Could not read ${rel} at ${ref}: ${String(r.stderr).trim()}`); process.exit(2); }
  fs.mkdirSync(path.join(__dirname, 'results'), {recursive: true}); BASE = path.join(__dirname, 'results', 'base.html'); fs.writeFileSync(BASE, r.stdout); console.log(`Baseline: ${rel} at ${ref}`); }
else BASE = path.resolve(BASE);
/* 1. the elements the harness and suites drive: a rewrite that renames them breaks tests, not necessarily the app */
const ids = new Set(); for (const f of [path.join(__dirname, 'lib/harness.js'), ...fs.readdirSync(path.join(__dirname, 'suites')).filter(x => x.endsWith('.js')).map(x => path.join(__dirname, 'suites', x))])
  (fs.readFileSync(f, 'utf8').match(/#[a-zA-Z][\w-]*/g) || []).forEach(m => ids.add(m.slice(1)));
const html = fs.readFileSync(NEW, 'utf8'), missing = [...ids].filter(id => !new RegExp(`id=["'\`]${id}["'\`]|id="\\$\\{|['"\`]${id}['"\`]`).test(html) && !/^(tl|paper|file)$/.test(id) ? !html.includes(`id="${id}"`) && !html.includes(`'${id}'`) : false);
const cleanJson = () => fs.readdirSync(path.join(__dirname, 'results')).filter(f => /^(?:\d+|test)_.*\.json$/.test(f)).forEach(f => fs.rmSync(path.join(__dirname, 'results', f)));
const runInto = (app, tag, args, R) => { const out = path.join(__dirname, 'results', tag); fs.mkdirSync(out, {recursive: true}); cleanJson();
  spawnSync('node', [path.join(__dirname, 'run.js'), ...args], {env: Object.assign({}, process.env, {APP: app}), encoding: 'utf8', stdio: 'inherit', timeout: 3600000});
  fs.readdirSync(path.join(__dirname, 'results')).filter(f => /^(?:\d+|test)_.*\.json$/.test(f)).forEach(f => {
    const j = JSON.parse(fs.readFileSync(path.join(__dirname, 'results', f), 'utf8')); if (!Array.isArray(j.checks)) return;
    fs.copyFileSync(path.join(__dirname, 'results', f), path.join(out, f)); j.checks.forEach(c => { R[j.suite + '/' + c.id] = c; }); }); return R; };
const run = (app, tag, args = filt) => { const out = path.join(__dirname, 'results', tag); fs.rmSync(out, {recursive: true, force: true}); return runInto(app, tag, args, {}); };
/* #1808: a check that passed on the baseline and is gone on the new build is a regression (its block threw, its suite
   crashed or stopped early), and so is a new failure that only exists because something threw, crashed or ran out of time.
   Suites run from the same files on both sides, so a renamed check does not vanish this way. */
const broke = (k, b) => !b.ok && /(?::threw|\/crashed|\/time-budget)$/.test(k);
function diffMaps(A, B) {
  const keys = [...new Set([...Object.keys(A), ...Object.keys(B)])].sort(), reg = [], fix = [], onlyA = [], onlyB = [], stillFail = [], regSuites = new Set(), fixSuites = new Set();
  const suiteOf = k => k.split('/')[0];
  keys.forEach(k => { const a = A[k], b = B[k];
    if (a && !b) { if (a.ok) { reg.push(`${k} :: vanished on new (its block threw, its suite crashed or stopped early)`); regSuites.add(suiteOf(k)); } else onlyA.push(k); }
    else if (!a && b) { if (broke(k, b)) { reg.push(`${k} :: ${b.detail}`); regSuites.add(suiteOf(k)); } else onlyB.push(k + (b.ok ? '' : ' (FAIL: ' + b.detail + ')')); }
    else if (a.ok && !b.ok) { reg.push(`${k} :: ${b.detail}`); regSuites.add(suiteOf(k)); }
    else if (!a.ok && b.ok) { fix.push(k); fixSuites.add(suiteOf(k)); }
    else if (!a.ok && !b.ok) stillFail.push(k + ' (FAIL: ' + String(b.detail || '').slice(0, 200) + ')'); });
  return {reg, fix, onlyA, onlyB, stillFail, regSuites, fixSuites};
}

const bFrom = process.env.BASELINE_FROM || '', bMode = (process.env.BASELINE_MODE || 'active').toLowerCase();
const editedSuites = new Set((process.env.EDITED_SUITES || '').split(/\s+/).map(s => s.replace(/\.js$/, '')).filter(Boolean));
const statusFile = path.join(__dirname, 'results', 'baseline-status.json'); fs.rmSync(statusFile, {force: true});
let A, B, cmp;
if (!bFrom) {
  console.log('== baseline'); A = run(BASE, 'baseline'); console.log('== new'); B = run(NEW, 'new'); cmp = diffMaps(A, B);
} else {
  const {compute, validResult} = require('./baseline-key'), bk = compute({appPath: BASE});
  let manifest = null; try { manifest = JSON.parse(fs.readFileSync(path.join(bFrom, 'manifest.json'), 'utf8')); } catch (_) {}
  const targetSuites = fs.readdirSync(path.join(__dirname, 'suites'))
    .filter(f => f.endsWith('.js') && (!filt.length || filt.some(w => /\.js$/.test(w) ? f === w : f.includes(w)))).sort().map(f => f.replace(/\.js$/, ''));
  const plan = {};
  for (const s of targetSuites) {
    const info = bk.suites[s], cf = path.join(bFrom, 'suites', s + '.json');
    if (!info || info.fresh) plan[s] = {suite: s, status: 'always-fresh', diffs: []};
    else if (bk.priv) plan[s] = {suite: s, status: 'private-data', diffs: []};
    else if (!manifest || manifest.appHash !== bk.appHash) plan[s] = {suite: s, status: 'miss-app', diffs: []};
    else if (!manifest.suites || manifest.suites[s] !== info.hash) plan[s] = {suite: s, status: 'miss-suite', diffs: []};
    else if (validResult(cf)) plan[s] = {suite: s, status: 'hit', cached: JSON.parse(fs.readFileSync(cf, 'utf8')), diffs: []};
    else plan[s] = {suite: s, status: 'miss-file', diffs: []};
  }
  if (bMode === 'shadow') {
    console.log('== baseline (shadow mode: running fresh and comparing with cache)'); A = run(BASE, 'baseline'); console.log('== new'); B = run(NEW, 'new'); cmp = diffMaps(A, B);
    for (const s of targetSuites) {
      if (plan[s].status !== 'hit') continue;
      let freshChecks = []; try { freshChecks = JSON.parse(fs.readFileSync(path.join(__dirname, 'results', 'baseline', s + '.json'), 'utf8')).checks || []; } catch (_) {}
      const cMap = new Map((plan[s].cached.checks || []).map(c => [c.id, !!c.ok])), fMap = new Map(freshChecks.map(c => [c.id, !!c.ok]));
      const ids = [...new Set([...cMap.keys(), ...fMap.keys()])].sort();
      const diffs = ids.filter(id => cMap.get(id) !== fMap.get(id)).map(id => ({suite: s, id, cached: cMap.has(id) ? cMap.get(id) : null, fresh: fMap.has(id) ? fMap.get(id) : null}));
      plan[s] = {suite: s, status: diffs.length ? 'mismatch' : 'match', checks: fMap.size, diffs};
    }
  } else {
    const hitSuites = targetSuites.filter(s => plan[s].status === 'hit'), freshSuites = targetSuites.filter(s => plan[s].status !== 'hit');
    const outBase = path.join(__dirname, 'results', 'baseline'); fs.rmSync(outBase, {recursive: true, force: true}); fs.mkdirSync(outBase, {recursive: true});
    A = {};
    if (freshSuites.length) { console.log(`== baseline (fresh: ${freshSuites.join(', ')})`); runInto(BASE, 'baseline', freshSuites.map(s => s + '.js'), A); }
    for (const s of hitSuites) {
      const j = plan[s].cached; fs.writeFileSync(path.join(outBase, s + '.json'), JSON.stringify(j, null, 1));
      (j.checks || []).forEach(c => { A[(j.suite || s) + '/' + c.id] = c; });
      console.log(`== baseline (cached: ${s})`);
    }
    console.log('== new'); B = run(NEW, 'new'); cmp = diffMaps(A, B);
    const recheck = hitSuites.filter(s => cmp.regSuites.has(s) || (cmp.fixSuites.has(s) && !editedSuites.has(s)));
    if (recheck.length) {
      console.log(`== baseline re-check (confirming surprise regression/fix fresh: ${recheck.join(', ')})`);
      for (const s of recheck) {
        Object.keys(A).filter(k => k.startsWith(s + '/')).forEach(k => delete A[k]);
        fs.rmSync(path.join(outBase, s + '.json'), {force: true});
        plan[s] = {suite: s, status: 'rechecked-fresh', diffs: []};
      }
      runInto(BASE, 'baseline', recheck.map(s => s + '.js'), A);
      cmp = diffMaps(A, B);
    }
    for (const s of hitSuites) if (plan[s].cached) delete plan[s].cached;
  }
  fs.writeFileSync(statusFile, JSON.stringify({mode: bMode, appHash: bk.appHash, cacheAppHash: manifest ? manifest.appHash : null, suites: targetSuites.map(s => plan[s])}, null, 1));
}
const {reg, fix, onlyA, onlyB, stillFail} = cmp;
const md = [`# Suite comparison\n\nBaseline: ${BASE}\nNew: ${NEW}\n`, `## Selectors the suite uses that the new build lacks (${missing.length})\n` + (missing.map(x => '- #' + x).join('\n') || 'none'),
  `## Regressions: pass on baseline, fail or vanish on new (${reg.length})\n` + (reg.map(x => '- ' + x).join('\n') || 'none'), `## Fixed by the new build (${fix.length})\n` + (fix.map(x => '- ' + x).join('\n') || 'none'),
  `## Failing on both (${stillFail.length})\n` + (stillFail.map(x => '- ' + x).join('\n') || 'none'), `## Checks only on baseline, failing there (${onlyA.length})\n` + (onlyA.map(x => '- ' + x).join('\n') || 'none'), `## Checks only on new (${onlyB.length})\n` + (onlyB.map(x => '- ' + x).join('\n') || 'none')].join('\n\n');
fs.writeFileSync(path.join(__dirname, 'results', 'compare.md'), md); console.log('\n' + md.split('\n').filter(l => l.startsWith('## ')).join('\n')); console.log('\nFull report: results/compare.md');
