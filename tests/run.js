// Runs every suite in suites/ (or the ones named) against APP and prints one summary.
// Usage: node run.js [suiteName ...]   (APP=/path/app.html to test another build; default is the app in the repository root)
//   A name ending in .js picks that one file (compare.js and the workflow pass these). Any other name picks every file containing it.
const { execFileSync, spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, 'suites'), resDir = path.join(__dirname, 'results'), want = process.argv.slice(2), files = fs.readdirSync(dir).filter(f => f.endsWith('.js') && (!want.length || want.some(w => /\.js$/.test(w) ? f === w : f.includes(w)))).sort();
fs.mkdirSync(resDir, {recursive: true});
const rows = []; for (const f of files) { const t0 = Date.now(); const r = spawnSync('node', [path.join(dir, f)], {env: process.env, encoding: 'utf8', timeout: 1800000});
  const out = (r.stdout || '') + (r.stderr || ''), pass = (out.match(/^PASS /gm) || []).length, fail = (out.match(/^FAIL /gm) || []).length;
  rows.push({f, pass, fail, crashed: r.status !== 0 && !fail, s: Math.round((Date.now() - t0)/1000)}); fs.writeFileSync(path.join(__dirname, 'results', f.replace(/\.js$/, '.log')), out);
  /* a suite that dies before done() writes no results, so its checks would just vanish from a comparison (#1808): record it as one failed check */
  const jf = path.join(resDir, f.replace(/\.js$/, '.json')); let fresh = false; try { fresh = fs.statSync(jf).mtimeMs >= t0; } catch (e) {}
  if (!fresh) fs.writeFileSync(jf, JSON.stringify({suite: f.replace(/\.js$/, ''), crashed: true, checks: [{id: 'crashed', ok: false, detail: `no results written (exit ${r.status}${r.signal ? ', ' + r.signal : ''}): ` + out.trim().split('\n').slice(-3).join(' | ').slice(0, 500)}]}, null, 1));
  console.log(`${f.padEnd(34)} pass ${String(pass).padStart(3)}  fail ${String(fail).padStart(3)}${r.status !== 0 && !fail ? '  CRASHED' : ''}  ${rows[rows.length - 1].s}s`); }
const P = rows.reduce((a, r) => a + r.pass, 0), F = rows.reduce((a, r) => a + r.fail, 0), C = rows.filter(r => r.crashed).length;
console.log(`\nTOTAL pass ${P}  fail ${F}  crashed suites ${C}  (APP=${require('./lib/app')})`); process.exit(F || C ? 1 : 0);
