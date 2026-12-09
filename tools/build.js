#!/usr/bin/env node
// Keeps src/ (the app in sections, for editing) and protein-purification-bench.html (what users open, and what the tests and the gate read) the same.
//   node tools/build.js   merges the edits made on either side, as git would. Stops, changing nothing, on a conflict.
//   --split  the HTML wins   --build  src/ wins   --check  exit 1 if they differ   --stale  exit 1 if src/ has edits the HTML lacks
//   --ship   before a commit made by the automation: as above, but src/ is left as it was if the app did not change
// Plain Node, no packages.
const fs = require('fs'), os = require('os'), path = require('path'), { spawnSync } = require('child_process');
const root = process.env.PPB_ROOT || path.resolve(__dirname, '..'), REL = 'protein-purification-bench.html', APP = path.join(root, REL), SRC = path.join(root, 'src');
const MARK = /^\/\* ---------- (.+?) ---------- \*\/$/, NAME = /^\d{4}_[a-z0-9_]+\.(html|css|js)$/, FIXED = ['head', 'styles', 'body', 'script_open', 'script_close'];
const lf = s => s.replace(/\r\n/g, '\n'), read = f => lf(fs.readFileSync(f, 'utf8')), has = a => process.argv.includes(a), die = m => { throw new Error(m); };
const git = (...a) => { const r = spawnSync('git', ['-C', root, ...a], {encoding: 'utf8', maxBuffer: 1 << 28}); return r.status === 0 ? lf(r.stdout) : null; };
const list = () => fs.existsSync(SRC) ? fs.readdirSync(SRC).sort() : [], file = f => read(path.join(SRC, f));

/* the app's text, cut into sections: [{key, ext, t}]. null if it does not have the expected parts */
function cut(text){
  const L = text.split(/(?<=\n)/), out = []; let cur, inScript = false;
  const open = (key, ext) => { cur = {key, ext, t: ''}; out.push(cur); };
  open('head', 'html');
  L.forEach((l, i) => { const s = l.replace(/\n$/, '');
    if (!inScript && s === '<style>') { cur.t += l; return open('styles', 'css'); }
    if (!inScript && s === '</style>') open('body', 'html');
    if (!inScript && s === '<script>') { cur.t += l; inScript = true; return open('script_open', 'js'); }
    if (inScript) { const m = MARK.exec(s);
      if (m && !out.some(p => p.key === 'm:' + m[1])) open('m:' + m[1], 'js');   /* a repeated name stays in the section it sits in */
      else if (s === '})();' && L[i + 1] === '</script>\n') { open('script_close', 'html'); inScript = false; } }
    cur.t += l; });
  return FIXED.every(k => out.filter(p => p.key === k).length === 1) ? out : null;
}
/* src/, joined */
function join(){
  const L = list(), odd = L.filter(f => !NAME.test(f)); if (!L.length) die('there is no src/ yet: run node tools/build.js --split'); if (odd.length) die('unexpected file(s) in src/: ' + odd.join(', '));
  L.slice(0, -1).forEach(f => { if (!file(f).endsWith('\n')) die(`src/${f} must end with a newline`); });
  return L.map(file).join('');
}
/* src/ as it was in commit c, joined, or null if c has no src/. Two git processes, not one per file */
const srcAt = c => {
  const l = git('ls-tree', c, 'src/'); if (!l || !l.trim()) return null;
  const rows = l.trim().split('\n').map(r => { const [meta, f] = r.split('\t'), [mode, type, obj] = meta.split(' '); return {mode, type, obj, f: f.replace(/^src\//, '')}; }).sort((x, y) => x.f < y.f ? -1 : x.f > y.f ? 1 : 0);
  if (rows.some(r => r.mode !== '100644' && r.mode !== '100755' || r.type !== 'blob' || !NAME.test(r.f))) die(`src/ in commit ${c.slice(0, 12)} holds something other than section files`);
  const r = spawnSync('git', ['-C', root, 'cat-file', '--batch'], {input: rows.map(x => x.obj).join('\n') + '\n', maxBuffer: 1 << 28}); if (r.status !== 0) die('git could not read src/ in commit ' + c.slice(0, 12));
  const out = r.stdout, parts = []; let p = 0;
  for (const _ of rows) { const nl = out.indexOf(10, p), [, type, sz] = out.slice(p, nl).toString().split(' '), size = +sz; if (type !== 'blob' || !Number.isInteger(size)) die('git could not read src/ in commit ' + c.slice(0, 12)); parts.push(out.slice(nl + 1, nl + 1 + size)); p = nl + 2 + size; }
  return lf(Buffer.concat(parts).toString('utf8'));
};
/* what both sides were after the last run on this commit, if there was one */
const headId = () => (git('rev-parse', 'HEAD') || '').trim(), stateFile = () => path.join(root, '.ppb-sync')   /* in .gitignore */;
const last = () => { if (!fs.existsSync(stateFile())) return null; const s = read(stateFile()), i = s.indexOf('\n'); return s.slice(0, i) === headId() ? s.slice(i + 1) : null; };
/* git's three-way merge of a and b, which both started as base. null on a conflict */
function merge3(a, base, b){
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppb-'));
  try { [a, base, b].forEach((t, i) => fs.writeFileSync(path.join(dir, String(i)), t));
    const r = spawnSync('git', ['merge-file', '-p', '0', '1', '2'], {cwd: dir, encoding: 'utf8', maxBuffer: 1 << 28}); return r.status === 0 ? r.stdout : null;
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
}
/* the text src/ (s) and the HTML (h) both started from. s0 and h0 are the same two in the last commit */
function start(s, h, s0, h0){
  const l = last();
  if (s0 === h0) return s !== s0 && h !== h0 && l !== null ? l : s0;
  /* The commit's own src/ and HTML differ: main's src/ is catching up, or src/ was committed without a build. Start from where this
     branch left main, or from the last run, if src/ still holds all that run brought in (it was not put back to an old copy). */
  const main = git('merge-base', 'HEAD', 'origin/main'), from = main && srcAt(main.trim()) || s0;
  return l !== null && merge3(h0, from, s) === s ? l : from;
}
/* the text both sides should have */
function merged(){
  const h = read(APP), s = join(); if (s === h) return h;
  const s0 = srcAt('HEAD'), h0 = git('show', 'HEAD:' + REL); if (s0 === null) die('src/ and the HTML differ and src/ is not committed yet: run node tools/build.js --split');
  if (s0 === h0 && (s === s0 && h === last() || h === h0 && s === last())) die('One side was put back to the last commit, and the other still has the edits.' + HELP);
  const r = merge3(h, start(s, h, s0, h0), s); if (r === null) die('The same lines were edited in both src/ and the HTML.' + HELP); return r;
}
const HELP = ' Nothing was changed. Save the edits you need, then run one of these:\n  node tools/build.js --split   keeps the HTML (safest: it never undoes work already on main)\n  node tools/build.js --build   keeps src/';
const slug = k => k.replace(/^m:/, '').normalize('NFD').replace(/[^\x20-\x7e]/g, '').toLowerCase().split(/[:,(]/).slice(0, 2).join(' ').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40).replace(/_$/, '') || 'section', full = k => k.replace(/[^a-z0-9]+/gi, '_').toLowerCase().replace(/^m_|_$/g, '').slice(-30).replace(/^_/, '') || 'section';
/* write src/ from the text, keeping the names of the files whose sections are still there */
function split(text){
  const ps = cut(text); if (!ps) die('the app no longer has the expected parts (head, style, body, script)');
  const old = {}; list().filter(f => NAME.test(f)).forEach(f => { const m = MARK.exec(file(f).split('\n')[0]), k = m ? 'm:' + m[1] : f.replace(/^\d+_|\.\w+$/g, ''); old[k] = old[k] || f; });
  let names = ps.map(p => old[p.key] || null), n = names.map(x => x ? +x.slice(0, 4) : null);
  const fresh = () => { names = ps.map(() => null); n = ps.map((_, i) => 20 * (i + 1)); }, kept = n.filter(x => x !== null);
  if (kept.some((x, i) => i && x <= kept[i - 1])) fresh();      /* sections were moved: number them all again */
  for (let i = 0; i < ps.length; i++) if (n[i] === null) { const prev = i ? n[i - 1] : 0; let k = i; while (k < ps.length && n[k] === null) k++;
    const next = k < ps.length ? n[k] : prev + 20 * (k - i + 1), step = Math.floor((next - prev) / (k - i + 1)); if (step < 1) { fresh(); break; } n[i] = prev + step; }
  const twin = i => ps.some((p, k) => k !== i && slug(p.key) === slug(ps[i].key));   /* two sections that would get the same name take theirs from its end instead */
  names = names.map((x, i) => x || `${String(n[i]).padStart(4, '0')}_${(twin(i) ? full : slug)(ps[i].key)}.${ps[i].ext}`);
  fs.mkdirSync(SRC, {recursive: true});
  list().filter(f => NAME.test(f) && !names.includes(f)).forEach(f => fs.unlinkSync(path.join(SRC, f)));
  ps.forEach((p, i) => { const f = path.join(SRC, names[i]); if (!fs.existsSync(f) || read(f) !== p.t) fs.writeFileSync(f, p.t); });
}
function write(t){
  if (/^(<{7}|>{7}) /m.test(t)) die('There are merge conflict markers (<<<<<<<). Nothing was changed. Resolve them in the HTML, then run node tools/build.js --split');
  split(t); if (read(APP) !== t) fs.writeFileSync(APP, t);
  if (join() !== t) die('the sections do not rejoin: is there an extra file in src/?');
  if (headId()) fs.writeFileSync(stateFile(), headId() + '\n' + t);
}
function ship(){
  if (!headId()) die('git could not read this folder');
  if (srcAt('HEAD') === null) return;
  const dirty = p => git('status', '--porcelain', '--', p) !== '', srcEdited = dirty('src'); let failed = false;
  try { write(merged()); } catch (e) { if (srcEdited) throw e; failed = true; }
  if (failed || !dirty(REL)) { git('reset', '-q', 'HEAD', '--', 'src'); git('checkout', 'HEAD', '--', 'src'); git('clean', '-fdq', '--', 'src'); }   /* only src/ catching up: not this change's business */
}
/* never read or write through a link: src/ can hold an agent's unreviewed work, and the result is published */
function noLinks(){ [SRC, APP, stateFile(), ...list().map(f => path.join(SRC, f))].forEach(p => { const s = fs.lstatSync(p, {throwIfNoEntry: false}); if (s && !(p === SRC ? s.isDirectory() : s.isFile())) die(path.relative(root, p) + ' is not an ordinary ' + (p === SRC ? 'folder' : 'file')); }); }
try {
  noLinks();
  if (has('--check')) { if (join() !== read(APP)) die('src/ and the HTML differ. Run: node tools/build.js'); console.log('src/ and the HTML match'); }
  else if (has('--stale')) { let t = null; if (list().length) { try { t = merged(); } catch (e) {} if (t !== read(APP)) die('src/ has edits that are not in the HTML yet. Run: node tools/build.js'); } }
  else if (has('--ship')) ship();
  else { write(has('--split') || (!list().length && !has('--build')) ? read(APP) : has('--build') ? join() : merged()); console.log(`src/ (${list().length} files) and the HTML match`); }
} catch (e) { console.error(e.message); process.exit(1); }
