// Computes the content-addressed baseline cache keys (#2381): one shared key for main's app HTML and test inputs,
// and one hash per suite so PRs that edit a suite still reuse cached baselines for every untouched suite.
// Never keys on a git commit SHA: codemap.yml commits to main after every app merge without changing the HTML.
const crypto = require('crypto'), { spawnSync } = require('child_process'), fs = require('fs'), path = require('path');
const ROOT = __dirname, REPO = path.resolve(ROOT, '..'), APPF = require('./lib/app');
const SUITE_RE = /^((?:\d+|test)_.*)\.js$/;
const FRESH_RE = /^\s*\/\/\s*baseline:\s*fresh\s*$/m;
const SHARED_DIRS = ['lib', 'data', 'synth', 'ux'];
const SHARED_FILES = ['run.js', 'compare.js', 'baseline-key.js', 'package-lock.json'];

const sha256 = buf => crypto.createHash('sha256').update(buf).digest('hex');

function walkFiles(dir, base, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    if (e.name === '.DS_Store' || e.name === '__pycache__' || e.name.endsWith('.pyc')) continue;
    const full = path.join(dir, e.name), rel = base ? `${base}/${e.name}` : e.name;
    if (e.isDirectory()) walkFiles(full, rel, out);
    else if (e.isFile()) out.push([rel, full]);
  }
  return out;
}

function readAppBytes(opts = {}) {
  if (opts.appPath && fs.existsSync(opts.appPath)) return fs.readFileSync(opts.appPath);
  if (opts.baseRef) {
    if (fs.existsSync(opts.baseRef)) return fs.readFileSync(opts.baseRef);
    let rel = path.relative(REPO, APPF).split(path.sep).join('/');
    let r = spawnSync('git', ['-C', REPO, 'show', `${opts.baseRef}:${rel}`], {maxBuffer: 1 << 28});
    if (r.status !== 0) {
      const ls = spawnSync('git', ['-C', REPO, 'ls-tree', '--name-only', opts.baseRef], {encoding: 'utf8'});
      const alt = (ls.stdout || '').split('\n').find(f => /^(?:protein-purification-bench|hplc-figure-bench).*\.html$/.test(f));
      if (alt) { rel = alt; r = spawnSync('git', ['-C', REPO, 'show', `${opts.baseRef}:${rel}`], {maxBuffer: 1 << 28}); }
    }
    if (r.status !== 0) throw new Error(`Could not read ${rel} at ${opts.baseRef}: ${String(r.stderr || '').trim()}`);
    return r.stdout;
  }
  return fs.readFileSync(APPF);
}

function playwrightVersion() {
  const lock = JSON.parse(fs.readFileSync(path.join(ROOT, 'package-lock.json'), 'utf8'));
  return ((lock.packages && lock.packages['node_modules/playwright']) || {}).version || '';
}

function validResult(file) {
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (!j || j.crashed || !j.finished || !Array.isArray(j.checks) || !j.checks.length) return null;
    return j.checks.every(c => c && c.ok) ? 'pass' : 'fail';
  } catch (_) { return null; }
}

function compute(opts = {}) {
  const appHash = sha256(readAppBytes(opts));
  const pwVer = playwrightVersion(), pwMajor = pwVer.split('.').slice(0, 2).join('.');
  const nodeMajor = String(opts.nodeMajor || process.env.BASELINE_NODE_MAJOR || process.versions.node.split('.')[0]);
  const priv = Boolean(process.env.PPB_PRIVATE_DATA || process.env.HFB_PRIVATE_DATA);

  const sharedH = crypto.createHash('sha256');
  sharedH.update(`v1\0pw=${pwVer}\0pwMajor=${pwMajor}\0nodeMajor=${nodeMajor}\0priv=${priv ? 1 : 0}\n`);
  const entries = [];
  for (const d of SHARED_DIRS) walkFiles(path.join(ROOT, d), d, entries);
  for (const f of SHARED_FILES) { const p = path.join(ROOT, f); if (fs.existsSync(p)) entries.push([f, p]); }
  entries.sort((a, b) => a[0].localeCompare(b[0]));
  for (const [rel, full] of entries) {
    sharedH.update(rel + '\0');
    sharedH.update(sha256(fs.readFileSync(full)) + '\n');
  }
  const sharedHash = sharedH.digest('hex');

  const suitesDir = path.join(ROOT, 'suites'), suites = {}, testsH = crypto.createHash('sha256');
  testsH.update(sharedHash + '\n');
  const names = fs.readdirSync(suitesDir).map(f => (SUITE_RE.exec(f) || [])[1]).filter(Boolean).sort();
  for (const name of names) {
    const raw = fs.readFileSync(path.join(suitesDir, name + '.js'));
    const head = raw.toString('utf8').split('\n').slice(0, 30).join('\n');
    const fresh = FRESH_RE.test(head);
    const fileHash = sha256(raw);
    const hash = sha256(`${appHash}:${sharedHash}:${name}:${fileHash}`);
    suites[name] = {hash, fileHash, fresh};
    if (!fresh) testsH.update(`${name}:${hash}\n`);
  }
  const testsHash = testsH.digest('hex');
  const appShort = appHash.slice(0, 16), testsShort = testsHash.slice(0, 16);
  const cacheKey = `baseline-v1-${appShort}-${testsShort}`;
  const restorePrefix = `baseline-v1-${appShort}-`;
  return {version: 1, appHash, sharedHash, testsHash, cacheKey, restorePrefix, playwrightVersion: pwVer, nodeMajor, priv, suites};
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const flag = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  if (args[0] === '--valid-result') {
    const st = validResult(args[1]);
    if (!st) { console.log('invalid'); process.exit(1); }
    console.log(st); process.exit(0);
  }
  if (args[0] === '--is-fresh') {
    const s = String(args[1] || '').replace(/\.js$/, ''), k = compute();
    process.exit(k.suites[s] && k.suites[s].fresh ? 0 : 1);
  }
  const opts = {baseRef: flag('--base'), appPath: flag('--app')};
  const k = compute(opts);
  if (args.includes('--write-manifest')) {
    const dir = path.resolve(flag('--write-manifest')), sdir = path.join(dir, 'suites');
    fs.mkdirSync(sdir, {recursive: true});
    const bundled = {};
    for (const f of fs.readdirSync(sdir).sort()) {
      if (!f.endsWith('.json')) continue;
      const name = f.slice(0, -5), full = path.join(sdir, f), info = k.suites[name];
      if (!info || info.fresh || !validResult(full)) { fs.rmSync(full, {force: true}); continue; }
      bundled[name] = info.hash;
    }
    const totalCacheable = Object.values(k.suites).filter(x => !x.fresh).length;
    const kept = Object.keys(bundled).length;
    if (!kept) { console.error('No valid suite results to bundle into baseline cache'); process.exit(1); }
    const manifest = {version: 1, created: new Date().toISOString(), appHash: k.appHash, sharedHash: k.sharedHash,
      testsHash: k.testsHash, cacheKey: k.cacheKey, playwrightVersion: k.playwrightVersion, nodeMajor: k.nodeMajor, priv: k.priv, suites: bundled};
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 1));
    console.log(`Bundled ${kept} of ${totalCacheable} cacheable suites into ${path.join(dir, 'manifest.json')} (${k.cacheKey})`);
    process.exit(0);
  }
  if (args.includes('--github-output')) {
    console.log(`cache_key=${k.cacheKey}`);
    console.log(`restore_prefix=${k.restorePrefix}`);
    console.log(`app_hash=${k.appHash}`);
    console.log(`tests_hash=${k.testsHash}`);
    console.log(`playwright_version=${k.playwrightVersion}`);
    process.exit(0);
  }
  console.log(JSON.stringify(k, null, 1));
}

module.exports = {compute, validResult};
