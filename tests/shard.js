// Splits the suites into groups of about equal run time, so the Test suite workflow runs one job per group instead of one per
// suite. A job per suite spent more time installing the browser than testing (144 of 175 suites compare in under a minute), and
// GitHub refuses a matrix of more than 256 jobs, which the suite count was about to pass (audit of 2026-12-11).
// Usage: node shard.js [N]            the groups as one line of JSON: [{"shard":1,"suites":"30_robust 52_csp ..."}, ...]
//        node shard.js --check        every suite file lands in exactly one group, and suite-times.json is well formed
//        node shard.js --times DIR    prints a new suite-times.json from downloaded results-shard-* artifacts in DIR
// Times come from suite-times.json. A suite missing there counts as the median, so a new suite needs no edit anywhere.
const fs = require('fs'), path = require('path');
const SUITE = /^((?:\d+|test)_.*)\.js$/, TIMES = path.join(__dirname, 'suite-times.json');
const all = () => fs.readdirSync(path.join(__dirname, 'suites')).map(f => (SUITE.exec(f) || [])[1]).filter(Boolean).sort();
const times = () => { const j = JSON.parse(fs.readFileSync(TIMES, 'utf8')); return j.seconds || {}; };
function shards(n){ const t = times(), names = all(), known = names.filter(s => t[s] > 0).map(s => t[s]).sort((a, b) => a - b);
  const med = known.length ? known[Math.floor(known.length / 2)] : 30, w = s => t[s] > 0 ? t[s] : med;
  n = Math.max(1, Math.min(n, names.length)); const g = Array.from({length: n}, () => ({load: 0, suites: []}));
  /* longest first, each to the lightest group: within a few percent of the best split for this many small jobs */
  names.slice().sort((a, b) => w(b) - w(a) || a.localeCompare(b)).forEach(s => { const lo = g.reduce((m, x) => x.load < m.load ? x : m); lo.load += w(s); lo.suites.push(s); });
  return g.map((x, i) => ({shard: i + 1, seconds: x.load, suites: x.suites.sort().join(' ')})); }
const args = process.argv.slice(2);
if (args[0] === '--check') {
  const problems = [], names = all(), t = times(), seen = new Map();
  for (const n of [1, 12, 40]) { seen.clear(); shards(n).forEach(x => x.suites.split(' ').filter(Boolean).forEach(s => seen.set(s, (seen.get(s) || 0) + 1)));
    const off = names.filter(s => seen.get(s) !== 1); if (off.length) problems.push(`${n} groups: not in exactly one group: ${off.join(', ')}`);
    const extra = [...seen.keys()].filter(s => !names.includes(s)); if (extra.length) problems.push(`${n} groups: not a suite file: ${extra.join(', ')}`); }
  const bad = Object.entries(t).filter(([, v]) => !(v > 0)).map(([k]) => k); if (bad.length) problems.push('suite-times.json: not a positive number of seconds: ' + bad.join(', '));
  const gone = Object.keys(t).filter(s => !names.includes(s)); if (gone.length) console.log('Note: suite-times.json names suites that no longer exist (harmless): ' + gone.join(', '));
  problems.forEach(p => console.error(p)); if (!problems.length) console.log(`Every one of ${names.length} suites lands in exactly one group.`); process.exit(problems.length ? 1 : 0);
}
if (args[0] === '--times') {
  /* each artifact holds by-suite/<suite>/seconds, written by the workflow; several runs' artifacts may sit side by side, so take the median */
  const dir = path.resolve(args[1] || '.'), got = {}, walk = d => fs.readdirSync(d, {withFileTypes: true}).forEach(e => { const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (e.name === 'seconds' && path.basename(path.dirname(path.dirname(p))) === 'by-suite') { const s = path.basename(path.dirname(p)), v = +fs.readFileSync(p, 'utf8'); if (v > 0) (got[s] = got[s] || []).push(v); } });
  walk(dir); const old = JSON.parse(fs.readFileSync(TIMES, 'utf8')), sec = Object.assign({}, old.seconds);
  Object.entries(got).forEach(([s, v]) => { v.sort((a, b) => a - b); sec[s] = v[Math.floor(v.length / 2)]; });
  const keep = new Set(all()); Object.keys(sec).forEach(s => { if (!keep.has(s)) delete sec[s]; });
  console.log(JSON.stringify({about: old.about, seconds: Object.fromEntries(Object.entries(sec).sort(([a], [b]) => a.localeCompare(b)))}, null, 1)); process.exit(0);
}
console.log(JSON.stringify(shards(+args[0] || 12)));
