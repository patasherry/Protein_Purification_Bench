"""Part 3 of #1810 (#2291): workers may commit src/, and the manager keeps src/ and the HTML in step. Runs the real manager code
against a scratch git repository made from this checkout's app and tools/build.js, with GitHub mocked. Plain Python, git and node.

    python test_src.py"""
import json, os, re, shutil, subprocess, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
REAL = HERE.parents[1]
sys.path.insert(0, str(HERE))
sys.argv = sys.argv[:1]
import manager as m  # noqa: E402

A = 'protein-purification-bench.html'
FAILS = []


def check(name, ok, got=''):
    print(('ok   ' if ok else 'FAIL ') + name + ('' if ok else f'   [{got}]'))
    ok or FAILS.append(name)


def sh(*a, c, env=None, input=None):
    return subprocess.run(a, cwd=c, capture_output=True, text=True, env=env, input=input)


def must(*a, c, env=None):
    r = sh(*a, c=c, env=env)
    if r.returncode:
        raise SystemExit(f'setup failed: {a}: {r.stderr or r.stdout}')
    return r.stdout.strip()


T = Path(tempfile.mkdtemp(prefix='ppb-src-'))
O, W = T / 'origin.git', T / 'w'
GITENV = {**os.environ, 'GIT_AUTHOR_NAME': 't', 'GIT_AUTHOR_EMAIL': 't@t', 'GIT_COMMITTER_NAME': 't', 'GIT_COMMITTER_EMAIL': 't@t'}
os.environ.update({k: GITENV[k] for k in ('GIT_AUTHOR_NAME', 'GIT_AUTHOR_EMAIL', 'GIT_COMMITTER_NAME', 'GIT_COMMITTER_EMAIL')})
for k in ('CI', 'APP', 'PPB_WORKER'):
    os.environ.pop(k, None)


def build(wt, *mode):
    return sh('node', str(W / 'tools' / 'build.js'), *mode, c=wt, env={**os.environ, 'PPB_ROOT': str(wt)})


def edit(f, after, line):
    def e(w):
        p = Path(w) / f
        s = p.read_text(encoding='utf-8')
        assert after in s, (f, after)
        p.write_text(s.replace(after, after + line, 1), encoding='utf-8')
    return e


def both(*fs):
    return lambda w: [f(w) for f in fs]


GELS, HOME, EXPORT = '/* ---------- gels ---------- */\n', '/* ---------- home ---------- */\n', '/* ---------- export ---------- */\n'
G, H = 'src/?_gels.js', 'src/?_home.js'  # set from the markers once the scratch repository is split (file numbers move as sections are added)


def sec(name):
    """The src/ file of a section in the scratch repository, found by the marker on its first line."""
    for f in sorted((W / 'src').iterdir()):
        if f.read_text(encoding='utf-8').split('\n', 1)[0] == f'/* ---------- {name} ---------- */':
            return f'src/{f.name}'
    raise SystemExit(f'setup failed: no src/ file for section {name}')

# ---------- the scratch repository: main has the app and, after one commit, src/ ----------
must('git', 'init', '-q', '--bare', '-b', 'main', str(O), c=T)
must('git', 'init', '-q', '-b', 'main', str(W), c=T)
for f in (A, 'tools/build.js', '.gitattributes', 'tests/tools/codemap.js', 'docs/CODEMAP.md', 'tests/lib/app.js', 'tools/mirror.sh'):
    (W / f).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(REAL / f, W / f)
(W / '.gitignore').write_text('.ppb-sync\n')
(W / 'docs' / 'a.md').write_text('a\n')
must('git', 'add', '-A', c=W)
must('git', 'commit', '-qm', 'no src yet', c=W)
NOSRC = must('git', 'rev-parse', 'HEAD', c=W)
_split = build(W, '--split').returncode == 0
G, H = sec('gels'), sec('home')
check('setup: build.js splits the real app', _split and (W / G).exists() and (W / H).exists())
must('git', 'add', '-A', c=W)
must('git', 'commit', '-qm', 'src', c=W)
must('git', 'remote', 'add', 'origin', str(O), c=W)
must('git', 'push', '-q', 'origin', 'main', c=W)
must('git', 'fetch', '-q', 'origin', c=W)
MAIN = must('git', 'rev-parse', 'HEAD', c=W)

m.ROOT, m.WORK, m.DRY = W, T / 'work', False
m.rv.TOKEN = 'x'
m.log = lambda s: None
m.post = lambda *a, **k: None
m.label = lambda *a, **k: None
m.unlink_deps = lambda *a, **k: None
m.link_deps = lambda *a, **k: None

# a commit on main where the mirror is late: the HTML moved, src/ did not
w = T / 'lag'
must('git', 'worktree', 'add', '-q', '--detach', str(w), MAIN, c=W)
edit(A, HOME, '// newer on main\n')(w)
must('git', 'commit', '-qam', 'late mirror', c=w)
LATE = must('git', 'rev-parse', 'HEAD', c=w)
must('git', 'rm', '-rq', 'src', c=w)
must('git', 'commit', '-qm', 'no src', c=w)
NONE = NOSRC  # before part 4: main has no src/

# ---------- 1. stage_worktree ----------
k = 0


def staged(fn, base=MAIN):
    global k
    k += 1
    wt = T / f's{k}'
    must('git', 'worktree', 'add', '-q', '--detach', str(wt), base, c=W)
    fn(wt)
    try:
        m.stage_worktree(wt)
        return sorted(sh('git', 'diff', '--cached', '--name-only', c=wt).stdout.split()), wt
    except RuntimeError as e:
        return str(e), wt


def case(name, fn, want, base=MAIN, after=None):
    got, wt = staged(fn, base)
    ok = want(got) if callable(want) else got == want
    if ok and after:
        ok = after(wt)
    check('stage_worktree: ' + name, ok, got)


in_step = lambda wt: build(wt, '--check').returncode == 0
case('a src/ edit commits both, in step', edit(G, GELS, 'let zz;\n'), [A, G], after=in_step)
case('an HTML edit commits both, in step', edit(A, GELS, 'let zz;\n'), [A, G], after=in_step)
case('edits to the same lines on both sides fail', both(edit(G, GELS, 'let zz;\n'), edit(A, GELS, 'let qq;\n')), lambda g: isinstance(g, str) and 'disagree' in g)
case('different sections edited on each side commit both', both(edit(G, GELS, 'let zz;\n'), edit(A, HOME, 'let hh;\n')), [A, G, H], after=in_step)
case('a docs-only job commits only its docs', lambda w: (w / 'docs' / 'x.md').write_text('x\n'), ['docs/x.md'])
case('a stray untracked file in src/ is scrubbed', both(lambda w: (w / 'src' / 'scratch.js').write_text('x\n'), edit(A, GELS, 'let zz;\n')), [A, G])
case('no change at all is still "no changes"', lambda w: None, lambda g: g == 'no changes')
case('late mirror: nothing changed is "no changes"', lambda w: None, lambda g: g == 'no changes', LATE)
case('late mirror: a docs-only job commits only its docs', lambda w: (w / 'docs' / 'x.md').write_text('x\n'), ['docs/x.md'], LATE)
case('late mirror: a docs-only job whose worker ran build.js still commits only its docs',
     both(lambda w: (w / 'docs' / 'x.md').write_text('x\n'), lambda w: build(w)), ['docs/x.md'], LATE)
case('late mirror: an HTML edit keeps the newer HTML and brings src/ up', edit(A, GELS, 'let zz;\n'), [A, G, H], LATE,
     after=lambda wt: '// newer on main' in (wt / A).read_text() and in_step(wt))
case('late mirror: a src/ edit keeps the newer HTML', edit(G, GELS, 'let zz;\n'), [A, G, H], LATE,
     after=lambda wt: '// newer on main' in (wt / A).read_text() and 'let zz;' in (wt / A).read_text() and in_step(wt))
case('without src/ on main it behaves as today', edit(A, GELS, 'let zz;\n'), [A], NONE)
case('without src/ on main, a src/ the worker made with build.js is dropped, so it cannot reach main before part 4',
     both(edit(A, GELS, 'let zz;\n'), lambda w: build(w), lambda w: (w / 'src').exists() or build(w, '--split')), [A], NONE,
     after=lambda wt: not (wt / 'src').exists())


def link(w):
    (w / 'src' / '0999_x.js').symlink_to(T / 'secret.txt')
    edit(A, GELS, 'let zz;\n')(w)


(T / 'secret.txt').write_text('TOP-SECRET-LINE\n')
got, wt = staged(link)
check('stage_worktree: a src/ link to a file outside the worktree fails the job, and none of it reaches the HTML',
      isinstance(got, str) and 'TOP-SECRET-LINE' not in (wt / A).read_text(), got)

# already_fixed_on_main: src/ catching up with main is not a change the worker made
w = T / 'af'
must('git', 'worktree', 'add', '-q', '--detach', str(w), LATE, c=W)
build(w)
m.gh = lambda p, *a, **k: {'state': 'closed'}
try:
    af = m.already_fixed_on_main(w, 5, 'Already fixed on main.')
except Exception as e:
    af = repr(e)
check('already_fixed_on_main: src/ brought up by the worker on a late mirror is not a change', af is True, af)

# ---------- 2. gate(): a PR whose src/ is not its own HTML is asked to build, once per commit ----------
def pr_branch(n, fn, base=MAIN):
    wt = T / f'pr{n}'
    must('git', 'worktree', 'add', '-q', '--detach', str(wt), base, c=W)
    fn(wt)
    must('git', 'add', '-A', c=wt)
    must('git', 'commit', '-qm', f'pr{n}', c=wt)
    must('git', 'push', '-q', 'origin', f'HEAD:refs/pull/{n}/head', c=wt)
    return sorted(must('git', 'diff', '--name-only', base, 'HEAD', c=wt).split())


posted, logs = [], []
m.post = lambda n, b: posted.append(b)
m.log = logs.append


def gate_gh(n, files, sha):
    pr = {'number': n, 'head': {'sha': sha, 'repo': {'full_name': m.REPO}, 'ref': 'x'}, 'labels': [], 'user': {'login': 'patasherry'}, 'title': 't',
          'draft': False, 'author_association': 'OWNER', 'created_at': '2026-12-09T00:00:00Z', 'body': 'Closes #5.'}

    def gh(p, *a, **k):
        if 'pulls?state=open' in p:
            return [pr]
        if '/files' in p:
            return [{'filename': f} for f in files]
        if 'actions/runs' in p:
            return {'workflow_runs': []}
        if '/comments' in p:
            return []
        return {}
    return gh


def part4(w):  # part 4's own PR: src/ added, already built, the HTML untouched
    build(w, '--split')


GATE = [('a src/-only PR, never built', edit(G, GELS, 'let gx;\n'), MAIN, True),
        ('a src/ plus tests PR, never built', both(edit(G, GELS, 'let gx;\n'), lambda w: (w / 'tests' / 'suites').mkdir(parents=True) or (w / 'tests' / 'suites' / '14_peaks.js').write_text('x\n')), MAIN, True),
        ('a PR with the HTML and an unrelated unbuilt src/ edit', both(edit(G, GELS, 'let gx;\n'), edit(A, EXPORT, 'let hx;\n')), MAIN, True),
        ('a built PR with the HTML and src/', both(edit(G, GELS, 'let gx;\n'), lambda w: build(w)), MAIN, False),
        ("part 4's own PR, src/ added and built with no HTML change", part4, NOSRC, False),
        ('a tests-only PR', lambda w: (w / 'docs' / 'y.md').write_text('y\n'), MAIN, False)]
for i, (name, fn, base, want) in enumerate(GATE):
    n = 101 + i
    files = pr_branch(n, fn, base)
    posted.clear()
    s = {}
    m.gh = gate_gh(n, files, 'abc')
    try:
        m.gate(s)
        m.gate(s)
        asks = sum('not carry the same change' in p for p in posted)
        m.gh = gate_gh(n, files, 'def')  # a new commit is asked again
        m.gate(s)
        asks2 = sum('not carry the same change' in p for p in posted)
        ok = (asks == 1 and asks2 == 2) if want else (asks == 0 and asks2 == 0)
    except Exception as e:
        ok, asks = False, repr(e)[:200]
    check(f'gate: {name} is {"asked to build, once per commit" if want else "not asked"}', ok, asks)
posted.clear()
s = {}
m.gh = gate_gh(199, [G], 'abc')  # no refs/pull/199/head on the remote: the fetch fails
m.gate(s)
m.gate(s)
check('gate: a PR whose src/ cannot be read is neither commented on nor gated, and is logged once',
      not posted and '199' not in s.get('gated', {}) and sum('#199: could not read' in l for l in logs) == 1, (posted, logs[-3:]))
m.post = lambda *a, **k: None

# ---------- 3. clean_rebuild: rebuilt only when the PR's src/, joined, is its own HTML ----------


def new_section(w):
    p = w / sec('UI')
    L = p.read_text().split('\n')
    fs = [j for j, l in enumerate(L) if l.startswith('function ')]
    i = fs[len(fs) // 2]  # a top-level function in the middle of the section, whatever its size
    L.insert(i, '/* ---------- UI: lists ---------- */')
    p.write_text('\n'.join(L))
    build(w)


def across_edge(w):
    a, b = w / sec('peak integration'), w / sec('size exclusion (SEC)')
    t = a.read_text()
    a.write_text(t[:-1] + ' // end6\n')
    t = b.read_text().split('\n', 1)
    b.write_text(t[0] + '\nlet start6;\n' + t[1])
    build(w)


PRS = {1: ('a built PR that changes both sides', both(edit(G, GELS, 'let prx;\n'), lambda w: build(w)), True),
       2: ('an HTML-only PR', edit(A, GELS, 'let prx;\n'), True),
       3: ('a src/-only PR, never built', edit(G, GELS, 'let prx;\n'), False),
       4: ('a PR with a different edit on each side', both(edit(G, GELS, 'let prx;\n'), edit(A, EXPORT, 'let h4;\n')), False),
       5: ('a PR that adds a section (part 6)', new_section, True),
       6: ('a PR that edits across a section edge', across_edge, True)}
files = {n: pr_branch(n, v[1]) for n, v in PRS.items()}
must('git', 'checkout', '-q', 'main', c=W)
edit(A, HOME, 'let moved;\n')(W)
must('git', 'commit', '-qam', 'main moves', c=W)
must('git', 'push', '-q', 'origin', 'main', c=W)  # (src/ on main is now late too, as after a merge before the mirror runs)
created = {}


def cr_gh(p, method=None, body=None, **k):
    if method == 'POST' and p.endswith('/pulls'):
        created['head'] = body['head']
        return {'number': 900}
    return {}


m.gh = cr_gh
for n, (name, _, want) in PRS.items():
    created.clear()
    logs.clear()
    r = m.clean_rebuild({'number': n, 'title': 't', 'body': ''}, [{'filename': f} for f in files[n]], 50 + n)
    ok = (r is not None) == want
    if ok and want:
        wt = T / f'chk{n}'
        must('git', 'worktree', 'add', '-q', '--detach', str(wt), 'main', c=W)
        must('git', 'fetch', '-q', 'origin', f'+refs/heads/{created["head"]}:refs/remotes/origin/{created["head"]}', c=W)
        must('git', 'checkout', '-q', '--detach', f'origin/{created["head"]}', c=wt)
        t = (wt / A).read_text()
        ok = build(wt, '--check').returncode == 0 and 'let moved;' in t and ('prx' in t or 'UI: lists' in t or 'start6' in t)
    elif ok:
        ok = not any('clean rebuild failed' in l for l in logs) and not (m.WORK / f'clean-{n}.diff').exists()  # left on purpose, not by an error
    check(f'clean_rebuild: {name} is {"rebuilt, in step, on the new main" if want else "left for its author"}', ok, r)

# ---------- 4. apply_agent_diff ----------
LATE2 = must('git', 'rev-parse', 'HEAD', c=W)  # main moved without the mirror
build(W, '--split')
must('git', 'commit', '-qam', 'mirror', c=W)  # the mirror catches up
must('git', 'push', '-q', 'origin', 'main', c=W)
must('git', 'fetch', '-q', 'origin', c=W)
MAIN2 = must('git', 'rev-parse', 'origin/main', c=W)
seen, seen_html = [], []
og = m.git


def fake_git(*a, **k):
    if 'push' in a:
        return ''
    if 'commit' in a:
        seen.append(sorted(og('diff', '--cached', '--name-only', cwd=k['cwd']).split()))
        seen_html.append((Path(k['cwd']) / A).read_text())
    return og(*a, **k)


m.git = fake_git
m.gh = lambda *a, **k: {'number': 9, 'state': 'open'}
j = 0


def agent(fn, built=True, base=None):
    global j
    j += 1
    wt = T / f'ag{j}'
    must('git', 'worktree', 'add', '-q', '--detach', str(wt), base or MAIN2, c=W)
    fn(wt)
    if built:
        build(wt)
    return must('git', 'diff', c=wt) + '\n'


def run(name, diff, want):
    n0 = len(seen)
    try:
        m.apply_agent_diff(re.sub(r'\W', '_', name)[:40], 't', diff, 'b', 'br', 'w')
        got = seen[-1] if len(seen) > n0 else 'no commit'
    except Exception as e:
        got = 'refused: ' + str(e).split('\n')[0][:80]
    check('apply_agent_diff: ' + name, want(got), got)


def breaksrc(d, old, new):
    i = d.index('diff --git a/src/')
    assert old in d[i:], old
    return d[:i] + d[i:].replace(old, new, 1)


has_both = lambda g: isinstance(g, list) and A in g and any(x.startswith('src/') for x in g)
d1 = agent(edit(G, GELS, 'let top;\n'))
run('an edit at the top of a section file ships', d1, has_both)
d2 = agent(both(edit(G, GELS, 'let gg;\n'), edit(A, HOME, 'let hh;\n')))
run('one section in src/ and another in the HTML ships both', d2, lambda g: has_both(g) and H in g and G in g)
run('a src/ half that repeats the HTML half ships even when the src/ half no longer applies',
    breaksrc(d1, '---------- gels ---------- */\n+let top;', '---------- NOPE ---------- */\n+let top;'), lambda g: has_both(g) and 'let top;' in seen_html[-1])
d2u = agent(both(edit(G, GELS, 'let gg;\n'), edit(A, HOME, 'let hh;\n')), built=False)
run('an unbuilt diff whose src/ half differs from its HTML half and does not apply is refused, never half shipped',
    breaksrc(d2u, '---------- gels ---------- */\n+let gg;', '---------- NOPE ---------- */\n+let gg;'), lambda g: str(g).startswith('refused'))
run('an unbuilt diff that edits one section in src/ and another in the HTML ships both', d2u, lambda g: has_both(g) and H in g and G in g)
dl = agent(edit(G, GELS, 'let late;\n'), base=LATE2)  # built on a late main: its src/ half also carries the catch-up, which main now has
run('a diff built on a late main ships once the mirror has caught up (the 3-way apply sees the same catch-up on main)', dl, lambda g: g == [A, G])
calls = []
m.git = lambda *a, **k: (calls.append(a), fake_git(*a, **k))[1]
d5 = agent(edit(G, GELS, 'const fit = Math.max(0, n * 2);\n'))
run('a numeric change with no test fails the pre-flight check', d5, lambda g: str(g).startswith('refused') and 'pre-flight' in str(g))
check('apply_agent_diff: a pre-flight failure is not retried', sum(1 for a in calls if a[:1] == ('apply',)) == 1, [a for a in calls if a[:1] == ('apply',)])
m.git = og

# ---------- 5. the rules: ALLOWED and the workflow's own grep pattern ----------
J = json.loads((REAL / '.github' / 'rules.json').read_text())
check('ALLOWED accepts src/0340_gels.js and refuses src/workflows/x.js', bool(m.ALLOWED.match('src/0340_gels.js')) and not m.ALLOWED.match('src/workflows/x.js'))
wf = (REAL / '.github' / 'workflows' / 'claude-api-worker.yml').read_text()
line = next(l for l in wf.splitlines() if 'grep -vE' in l and '$allowed' in l).strip()
r = sh('bash', '-c', f'allowed=$1; files=$(printf "src/0340_gels.js\\nsrc/workflows/x.js\\n"); rc=0; {line}; echo "$bad"', '_', J['allowed'], c=T)
check("the workflow's grep refuses src/workflows/x.js and accepts src/0340_gels.js", r.stdout.strip() == 'src/workflows/x.js', r.stdout + r.stderr)

# ---------- 6. reviewers see each edit once ----------
built_diff = d1  # an agent's built diff: the same edit in the HTML and in src/
check('numeric_change: the same answer with and without src/ blocks',
      m.numeric_change(d5) == m.numeric_change(m.rv.drop_src(d5)) and m.numeric_change(d1) == m.numeric_change(m.rv.drop_src(d1)) and m.numeric_change(d5))
check('reviewer diffs have no src/ blocks, and name them', 'diff --git a/src/' not in m.rv.code_only(built_diff) and G in m.rv.code_only(built_diff)
      and 'diff --git a/' + A in m.rv.code_only(built_diff))
mgr = (HERE / 'manager.py').read_text()
check('lead_review drops src/ from the diff it sends', 'rv.drop_src(gh(' in mgr and ":(exclude)src" in mgr)
check('CC_TOOLS lets a worker run build.js', 'Bash(node tools/build.js:*)' in m.CC_TOOLS)

# ---------- 7. tests/lib/app.js stops on an unbuilt src/ edit ----------
w = T / 'appjs'
must('git', 'worktree', 'add', '-q', '--detach', str(w), MAIN2, c=W)
edit(G, GELS, 'let unbuilt;\n')(w)


def app_js(**env):
    e = {k: v for k, v in os.environ.items() if k not in ('CI', 'APP', 'PPB_WORKER')}
    return sh('node', '-e', "require('./tests/lib/app.js')", c=w, env={**e, **env}).returncode


check('app.js stops on an unbuilt src/ edit', app_js() != 0)
check('app.js does not stop with CI=1 alone', app_js(CI='1') == 0)
check('app.js stops in CI for the API worker (PPB_WORKER)', app_js(CI='1', PPB_WORKER='1') != 0)
check('app.js does not stop when APP is given', app_js(APP=str(w / A)) == 0)
build(w)
check('app.js does not stop once built', app_js() == 0)

# ---------- 8. the src/ step and the Ship check of the Claude API worker, run in a shell ----------
step = wf.split('      - name: Carry the edit to src/\n', 1)[1].split('\n\n', 1)[0]
step = '\n'.join(l[10:] for l in step.split('        run: |\n', 1)[1].splitlines()).replace('${{ github.run_id }}', '1')
shiptext = wf.split('      - name: Ship the change\n', 1)[1]
shipline = '\n'.join(l.strip() for l in shiptext.splitlines() if 'fail "' in l and ('src_error.txt' in l or '$BASE' in l)).replace('${{ github.run_id }}', '1')
check('the Ship step checks the starting commit and the src/ step\'s result', shipline.count('\n') == 1, shipline)
check('the src/ step holds no secret', 'secrets.' not in wf.split('      - name: Carry the edit to src/\n', 1)[1].split('      - name: Ship the change', 1)[0])
fakebin = T / 'bin'
fakebin.mkdir()
(fakebin / 'gh').write_text('#!/bin/sh\n[ -n "$FAKE_GH_FAIL" ] && exit 1\ncase "$*" in *contents/tools/build.js*) cat "$FAKE_BUILD";; *) exit 1;; esac\n')
(fakebin / 'gh').chmod(0o755)


def ship_run(fn, blocked=False, base=None, **env):
    global j
    j += 1
    wt, t = T / f'sh{j}', T / f'sht{j}'
    t.mkdir()
    must('git', 'worktree', 'add', '-q', '--detach', str(wt), base or MAIN2, c=W)
    base_sha = must('git', 'rev-parse', 'HEAD', c=wt)
    fn(wt)
    blocked and (t / 'blocked.md').write_text('x')
    e = {**os.environ, 'T': str(t), 'BASE': base_sha, 'REPO': 'o/r', 'GH_TOKEN': 'readonly', 'FAKE_BUILD': str(W / 'tools' / 'build.js'), 'PATH': f'{fakebin}:{os.environ["PATH"]}', **env}
    r1 = sh('bash', '-e', '-c', step, c=wt, env=e)
    r = sh('bash', '-c', 'fail() { echo "FAIL:$1"; exit 3; }\n' + shipline + '\necho SHIPPED', c=wt, env=e)
    return r1, r, wt


r1, r, wt = ship_run(edit(G, GELS, 'let shipped;\n'))
check('API worker: a src/ edit is built into the HTML and ships', r1.returncode == 0 and 'SHIPPED' in r.stdout and 'let shipped;' in (wt / A).read_text(), r1.stderr + r.stdout)
r1, r, wt = ship_run(both(edit(G, GELS, 'let a1;\n'), edit(A, GELS, 'let b1;\n')))
check('API worker: a conflict stops the Ship step', r1.returncode == 0 and r.returncode == 3 and 'FAIL:' in r.stdout, r1.stderr + r.stdout)
def claude_commits(w):
    edit(A, GELS, 'let sneaky;\n')(w)
    must('git', 'commit', '-qam', 'sneaky', c=w)
    edit(A, HOME, 'let visible;\n')(w)


r1, r, wt = ship_run(claude_commits)
(Path(T) / f'sht{j}' / 'src_error.txt').unlink(missing_ok=True)
r = sh('bash', '-c', 'fail() { echo "FAIL:$1"; exit 3; }\n' + shipline + '\necho SHIPPED', c=wt, env={**os.environ, 'T': str(T / f'sht{j}'), 'BASE': must('git', 'rev-parse', 'HEAD~1', c=wt), 'REPO': 'o/r'})
check('API worker: the Ship step refuses a moved HEAD by itself too', r.returncode == 3 and 'commit of its own' in r.stdout, r.stdout)
r1, r, wt = ship_run(claude_commits)
check('API worker: a commit Claude made itself is refused, nothing ships', r.returncode == 3 and 'commit of its own' in r.stdout, r1.stderr + r.stdout)
r1, r, wt = ship_run(edit(G, GELS, 'let blocked;\n'), blocked=True)
check('API worker: nothing is built when the job was blocked', 'let blocked;' not in (wt / A).read_text() and 'SHIPPED' in r.stdout)
r1, r, wt = ship_run(edit(G, GELS, 'let nogh;\n'), FAKE_GH_FAIL='1')
check("API worker: when main's build.js cannot be read, nothing ships", r.returncode == 3 and 'could not read tools/build.js' in r.stdout, r1.stderr + r.stdout)
r1, r, wt = ship_run(both(edit(A, GELS, 'let early;\n'), lambda w: build(w, '--split')), base=NOSRC)
check('API worker: without src/ on main, a src/ Claude made is dropped and the HTML ships', 'SHIPPED' in r.stdout and not (wt / 'src').exists() and 'let early;' in (wt / A).read_text(), r1.stderr + r.stdout)

# ---------- 9. tools/mirror.sh against a local bare remote ----------
def mirror_clone(name, prep):
    """A clone of origin whose main gets one more commit from prep, then the mirror runs in a fresh clone, as in the workflow."""
    up = T / f'{name}-up'
    must('git', 'clone', '-q', str(O), str(up), c=T)
    prep(up)
    must('git', 'commit', '-qam', name, c=up)
    must('git', 'push', '-q', 'origin', 'main', c=up)
    mc = T / f'{name}-m'
    must('git', 'clone', '-q', str(O), str(mc), c=T)
    shutil.copy2(REAL / 'tools' / 'mirror.sh', T / 'mirror.sh')
    r = sh('bash', str(T / 'mirror.sh'), c=mc, env=os.environ)
    must('git', 'fetch', '-q', 'origin', c=up)
    return r, up


hook = O / 'hooks' / 'pre-receive'
hook.write_text('#!/bin/sh\nif [ ! -f "$GIT_DIR/rejected-once" ]; then touch "$GIT_DIR/rejected-once"; echo "busy" >&2; exit 1; fi\n')
hook.chmod(0o755)


def html_edit(line):
    return lambda up: edit(A, EXPORT, line)(up)


# the first push is rejected (as when main moved), then it retries
must('git', 'clone', '-q', str(O), str(T / 'pre'), c=T)
edit(A, EXPORT, '// mirror 1\n')(T / 'pre')
must('git', 'commit', '-qam', 'pre', c=T / 'pre')
os.rename(hook, T / 'hook')
must('git', 'push', '-q', 'origin', 'main', c=T / 'pre')
os.rename(T / 'hook', hook)
mc = T / 'm1'
must('git', 'clone', '-q', str(O), str(mc), c=T)
r = sh('bash', str(REAL / 'tools' / 'mirror.sh'), c=mc, env=os.environ)
must('git', 'fetch', '-q', 'origin', c=T / 'pre')
EXPORT_F = sec('export')
tip = must('git', 'show', f'origin/main:{EXPORT_F}', c=T / 'pre')
check('mirror.sh survives a rejected push and commits src/ after the HTML', r.returncode == 0 and '// mirror 1' in tip and 'main moved' in r.stdout, r.stdout + r.stderr)
hook.unlink()

# --split fails (a stray committed file in src/): the code map is still committed, src/ is not, and it exits 1
def stray(up):
    (up / 'src' / 'notes.txt').write_text('x\n')
    must('git', 'add', 'src/notes.txt', c=up)
    edit(A, EXPORT, '// mirror 2\n' * 3)(up)


r, up = mirror_clone('m2', stray)
cm_new = must('git', 'diff', '--name-only', 'HEAD', 'origin/main', c=up).split()
check('mirror.sh leaves a stray file committed in src/ alone, still commits the code map, and reports failure',
      r.returncode == 1 and cm_new == ['docs/CODEMAP.md'], (r.returncode, cm_new, r.stdout[-300:], r.stderr[-300:]))
must('git', 'reset', '-q', '--hard', 'origin/main', c=up)
must('git', 'rm', '-q', 'src/notes.txt', c=up)
must('git', 'commit', '-qm', 'tidy', c=up)
must('git', 'push', '-q', 'origin', 'main', c=up)


# the code map tool fails: the code map is not committed, src/ still is, and it exits 1
def broken_codemap(up):
    (up / 'tests' / 'tools' / 'codemap.js').write_text('process.exit(1)\n')
    edit(A, EXPORT, '// mirror 3\n')(up)


r, up = mirror_clone('m3', broken_codemap)
cm_new = must('git', 'diff', '--name-only', 'HEAD', 'origin/main', c=up).split()
check('mirror.sh does not commit the code map when the code map tool fails, and still commits src/',
      r.returncode == 1 and 'docs/CODEMAP.md' not in cm_new and EXPORT_F in cm_new, (r.returncode, cm_new, r.stderr[-300:]))


# a src/-only edit pushed to main (not built): never overwritten from the HTML, the run goes red, and the code map still follows
def src_only(up):
    shutil.copy2(REAL / 'tests' / 'tools' / 'codemap.js', up / 'tests' / 'tools' / 'codemap.js')
    edit(G, GELS, 'let pushed_unbuilt;\n')(up)


r, up = mirror_clone('m4', src_only)
kept = 'let pushed_unbuilt;' in must('git', 'show', f'origin/main:{G}', c=up)
cm_new = must('git', 'diff', '--name-only', 'HEAD', 'origin/main', c=up).split()
check('mirror.sh leaves a pushed, unbuilt src/ edit as it is, and reports failure', r.returncode == 1 and kept and not any(f.startswith('src/') for f in cm_new), (r.returncode, kept, cm_new, r.stdout[-300:]))
check('mirror.sh still commits the code map then', cm_new == ['docs/CODEMAP.md'], cm_new)
must('git', 'reset', '-q', '--hard', 'origin/main', c=up)

# the next push, an unrelated HTML edit: the unbuilt edit is still kept, and the run is still red until someone builds
r, up = mirror_clone('m5', lambda up: edit(A, EXPORT, '// mirror 5\n')(up))
kept = 'let pushed_unbuilt;' in must('git', 'show', f'origin/main:{G}', c=up)
check('mirror.sh keeps the unbuilt src/ edit on the next push too, and stays red', r.returncode == 1 and kept, (r.returncode, kept, r.stdout[-200:]))


# someone carries the edit into the HTML, as the red run says: the mirror is green again
def builds(up):
    edit(A, GELS, 'let pushed_unbuilt;\n')(up)


r, up = mirror_clone('m6', builds)
html = must('git', 'show', f'origin/main:{A}', c=up)
check('mirror.sh is green again once the edit is built', r.returncode == 0 and 'let pushed_unbuilt;' in html and '// mirror 5' in html, (r.returncode, r.stdout[-200:], r.stderr[-200:]))


# --split itself fails (the HTML lost its <style> line): src/ is not touched, and the run is red
def no_style(up):
    must('git', 'reset', '-q', '--hard', 'origin/main', c=up)
    p = up / A
    p.write_text(p.read_text().replace('<style>\n', '', 1))


before_src = must('git', 'rev-parse', 'origin/main:src', c=T / 'm6-up')
r, up = mirror_clone('m7', no_style)
check('mirror.sh leaves src/ as it was when --split fails, and reports failure',
      r.returncode == 1 and must('git', 'rev-parse', 'origin/main:src', c=up) == before_src, (r.returncode, r.stdout[-200:], r.stderr[-300:]))

# today: a repository with no src/ gets the code map only
O2 = T / 'nosrc.git'
must('git', 'init', '-q', '--bare', '-b', 'main', str(O2), c=T)
must('git', 'push', '-q', str(O2), f'{NOSRC}:refs/heads/main', c=W)
n1 = T / 'n1'
must('git', 'clone', '-q', str(O2), str(n1), c=T)
edit(A, EXPORT, '// no src yet\n' * 4)(n1)
must('git', 'commit', '-qam', 'app change', c=n1)
must('git', 'push', '-q', 'origin', 'main', c=n1)
n2 = T / 'n2'
must('git', 'clone', '-q', str(O2), str(n2), c=T)
r = sh('bash', str(REAL / 'tools' / 'mirror.sh'), c=n2, env=os.environ)
must('git', 'fetch', '-q', 'origin', c=n1)
cm_new = must('git', 'diff', '--name-only', 'HEAD', 'origin/main', c=n1).split()
check('mirror.sh without src/ on main commits only the code map, as today', r.returncode == 0 and cm_new == ['docs/CODEMAP.md'], (r.returncode, cm_new, r.stderr[-300:]))
r = sh('bash', str(REAL / 'tools' / 'mirror.sh'), c=n2, env=os.environ)
check('mirror.sh says up to date when nothing changed', r.returncode == 0 and 'up to date' in r.stdout, r.stdout + r.stderr)


# part 4's src/ arrives out of step (split from an older HTML, merged after main moved): the mirror brings it up, and stays green
O3 = T / 'arrive.git'
must('git', 'init', '-q', '--bare', '-b', 'main', str(O3), c=T)
must('git', 'push', '-q', str(O3), f'{NOSRC}:refs/heads/main', c=W)
a1, a2 = T / 'a1', T / 'a2'
must('git', 'clone', '-q', str(O3), str(a1), c=T)
must('git', 'clone', '-q', str(O3), str(a2), c=T)
build(a2, '--split')  # part 4's branch, split from the HTML of its day
must('git', 'add', '-A', c=a2)
must('git', 'commit', '-qm', 'part 4', c=a2)
edit(A, EXPORT, '// moved before part 4 merged\n')(a1)
must('git', 'commit', '-qam', 'main moves', c=a1)
must('git', 'push', '-q', 'origin', 'main', c=a1)
must('git', 'pull', '-q', '--no-rebase', '--no-edit', 'origin', 'main', c=a2)  # (a merge, not first-parent of the squash, so squash it)
must('git', 'reset', '-q', '--soft', 'origin/main', c=a2)
must('git', 'commit', '-qm', 'part 4 (squashed)', c=a2)
must('git', 'push', '-q', 'origin', 'HEAD:main', c=a2)
a3 = T / 'a3'
must('git', 'clone', '-q', str(O3), str(a3), c=T)
check('setup: src/ arrived out of step', build(a3, '--check').returncode != 0)
r = sh('bash', str(REAL / 'tools' / 'mirror.sh'), c=a3, env=os.environ)
must('git', 'fetch', '-q', 'origin', c=a3)
must('git', 'reset', '-q', '--hard', 'origin/main', c=a3)
check('mirror.sh brings a src/ that arrived out of step up to the HTML, and is green', r.returncode == 0 and build(a3, '--check').returncode == 0, (r.returncode, r.stdout[-300:]))
edit(G, GELS, 'let after_arrival;\n')(a3)
must('git', 'commit', '-qam', 'unbuilt src/ edit', c=a3)
must('git', 'push', '-q', 'origin', 'main', c=a3)
a4 = T / 'a4'
must('git', 'clone', '-q', str(O3), str(a4), c=T)
r = sh('bash', str(REAL / 'tools' / 'mirror.sh'), c=a4, env=os.environ)
check('mirror.sh still keeps an unbuilt src/ edit made after that', r.returncode == 1 and 'let after_arrival;' in must('git', 'show', f'origin/main:{G}', c=a4), (r.returncode, r.stdout[-200:]))

shutil.rmtree(T, ignore_errors=True)
print('all passed' if not FAILS else f'{len(FAILS)} FAILED')
sys.exit(1 if FAILS else 0)
