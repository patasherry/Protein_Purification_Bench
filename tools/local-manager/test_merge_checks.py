"""#1947: every merge the local manager makes waits for the newest Test suite and Automation checks runs on the PR's commit to pass.
A workflow that did not run counts as fine. A merge that waits is held on GitHub (a label and a marker comment), so the PC copy and the
cloud copy both see it. GitHub is mocked. Plain Python.

    python test_merge_checks.py"""
import datetime as dt, re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.argv = sys.argv[:1]
import manager as m  # noqa: E402

bad = []


def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({info})' if not ok and info else ''))
    ok or bad.append(name)


NOW = lambda days=0: (dt.datetime.now(dt.timezone.utc) - dt.timedelta(days=days)).strftime('%Y-%m-%dT%H:%M:%SZ')
TS = lambda c='success', st='completed', at='2026-12-10T01:00:00Z': {'name': 'Test suite', 'status': st, 'conclusion': c, 'created_at': at}
AC = lambda c='success', st='completed', at='2026-12-10T01:00:00Z': {'name': 'Automation checks', 'status': st, 'conclusion': c, 'created_at': at}
RUNS, PRS, CS, LABELS, merged, FAIL = {}, {}, {}, {}, [], {}
cid = [0]


def gh(path, method=None, body=None, **k):
    if FAIL.get('runs') and 'actions/runs' in path:
        raise RuntimeError('GitHub 502 on GET actions/runs: bad gateway')
    mm = re.search(r'actions/runs\?head_sha=(\w+)', path)
    if mm:
        return {'workflow_runs': list(RUNS.get(mm.group(1), []))}
    mm = re.search(r'pulls/(\d+)/merge$', path)
    if mm and method == 'PUT':
        n = int(mm.group(1))
        if FAIL.get('put'):
            raise RuntimeError(FAIL['put'])
        if body.get('sha') != PRS[n]['head']['sha']:
            raise RuntimeError(f'GitHub 409 on PUT repos/x/pulls/{n}/merge: Head branch was modified')
        merged.append((n, body.get('sha')))
        return {}
    mm = re.search(r'pulls/(\d+)$', path)
    if mm:
        pr = PRS[int(mm.group(1))]
        pr.setdefault('user', {'login': m.OWNER})
        pr['head'].setdefault('repo', {'full_name': m.REPO})
        return pr
    if 'issues?state=open&labels=' in path:
        lab = path.split('labels=')[1].split('&')[0]
        return [{'number': n, 'pull_request': {}, 'labels': [{'name': x} for x in ls]} for n, ls in LABELS.items() if lab in ls]
    mm = re.search(r'issues/(\d+)/comments', path)
    if mm:
        return list(CS.get(int(mm.group(1)), []))
    return {}


def post(n, b, who=None):
    cid[0] += 1
    CS.setdefault(n, []).append({'id': cid[0], 'body': b, 'user': {'login': who or m.OWNER}, 'author_association': 'OWNER' if not who else 'NONE', 'created_at': NOW()})


def label(n, add=(), remove=()):
    ls = LABELS.setdefault(n, set())
    ls |= set(add)
    ls -= set(remove)


def reset():
    RUNS.clear(); PRS.clear(); CS.clear(); LABELS.clear(); merged.clear(); FAIL.clear()


m.gh, m.DRY, m.post, m.label, m.log = gh, False, post, label, (lambda *a: None)
said = lambda n, text: any(text in c['body'] for c in CS.get(n, []))
held = lambda n: m.HOLD_LABEL in LABELS.get(n, set())

# ---------- checks_state ----------
for name, runs, want in [('no runs at all (a docs PR) is ok', [], 'ok'),
                         ('both passed is ok', [TS(), AC()], 'ok'),
                         ('only Automation checks ran and passed is ok', [AC()], 'ok'),
                         ('Automation checks failed is fail', [TS(), AC('failure')], 'fail'),
                         ('the Test suite failed is fail', [TS('failure'), AC()], 'fail'),
                         ('a cancelled run is fail', [TS(), AC('cancelled')], 'fail'),
                         ('Automation checks still running is wait', [TS(), AC(None, 'in_progress')], 'wait'),
                         ('a run waiting for approval is wait', [TS('action_required'), AC()], 'wait'),
                         ('an older failure under a newer pass is ok', [TS(), AC('failure', at='2026-12-10T00:00:00Z'), AC(at='2026-12-10T02:00:00Z')], 'ok'),
                         ('an older pass under a newer failure is fail', [TS(), AC(at='2026-12-10T00:00:00Z'), AC('failure', at='2026-12-10T02:00:00Z')], 'fail'),
                         ('a failure wins over a run still going', [TS(None, 'queued'), AC('failure')], 'fail'),
                         ('other workflows do not count', [TS(), AC(), {'name': 'Code map', 'status': 'completed', 'conclusion': 'failure', 'created_at': 'x'}], 'ok')]:
    RUNS['x'] = runs
    check('checks_state: ' + name, m.checks_state('x') == want, m.checks_state('x'))

# ---------- merge_when_checked ----------
reset()
PRS[1] = {'state': 'open', 'head': {'sha': 'aa00100aa00100aa00100aa00100aa00100aa001'}}
RUNS['aa00100aa00100aa00100aa00100aa00100aa001'] = [TS(), AC()]
check('merge_when_checked: merges at that exact commit when both pass', m.merge_when_checked({}, 1, 'aa00100aa00100aa00100aa00100aa00100aa001', 'done', 'x') and merged == [(1, 'aa00100aa00100aa00100aa00100aa00100aa001')] and said(1, 'done'))
PRS[2] = {'state': 'open', 'head': {'sha': 'aa00200aa00200aa00200aa00200aa00200aa002'}}
RUNS['aa00200aa00200aa00200aa00200aa00200aa002'] = [TS(), AC('failure')]
r1, r2 = m.merge_when_checked({}, 2, 'aa00200aa00200aa00200aa00200aa00200aa002', 'done', 'the gate'), m.merge_when_checked({}, 2, 'aa00200aa00200aa00200aa00200aa00200aa002', 'done', 'the gate')
check('merge_when_checked: Automation checks red blocks the merge and holds it on GitHub (label and marker)', not r1 and not r2 and (2, 'aa00200aa00200aa00200aa00200aa00200aa002') not in merged and held(2) and said(2, f'<!-- merge-wait {PRS[2]["head"]["sha"]} the gate -->'))
check('merge_when_checked: one hold note and one red note per commit, not one per pass', sum(c['body'].startswith(m.HOLD_MARK + 'aa00200aa00200aa00200aa00200aa00200aa002') for c in CS[2]) == 1 and sum(c['body'].startswith(m.RED_MARK + 'aa00200aa00200aa00200aa00200aa00200aa002') for c in CS[2]) == 1)
check('merge_when_checked: the red note says a re-run does not help when main caused it', said(2, 'a re-run does not help'))
PRS[3] = {'state': 'open', 'head': {'sha': 'aa00300aa00300aa00300aa00300aa00300aa003'}}
RUNS['aa00300aa00300aa00300aa00300aa00300aa003'] = [TS(), AC(None, 'in_progress')]
m.merge_when_checked({}, 3, 'aa00300aa00300aa00300aa00300aa00300aa003', 'done', 'x')
check('merge_when_checked: a check still running holds it, with no red note', held(3) and not said(3, m.RED_MARK))
PRS[9] = {'state': 'open', 'head': {'sha': 'aa00900aa00900aa00900aa00900aa00900aa009'}}
RUNS[PRS[9]['head']['sha']] = [TS(None, 'in_progress')]
FAIL['runs'] = 1
check('merge_when_checked: when the checks cannot be read, it holds instead of losing the decision', not m.merge_when_checked({}, 9, 'aa00900aa00900aa00900aa00900aa00900aa009', 'done', 'x') and held(9))
FAIL.clear()
m.DRY = True
PRS[4] = {'state': 'open', 'head': {'sha': 'aa00400aa00400aa00400aa00400aa00400aa004'}}
RUNS['aa00400aa00400aa00400aa00400aa00400aa004'] = [TS(), AC()]
check('merge_when_checked: never merges or holds in a dry run', not m.merge_when_checked({}, 4, 'aa00400aa00400aa00400aa00400aa00400aa004', 'done', 'x') and not merged[1:] and not held(4))
m.DRY = False

# ---------- waiting_merges, read from GitHub only ----------
m.waiting_merges({})
check('waiting_merges: still red or running, so nothing merges', merged == [(1, 'aa00100aa00100aa00100aa00100aa00100aa001')] and held(2) and held(3))
FAIL['runs'] = 1
m.waiting_merges({})
check('waiting_merges: a GitHub outage keeps every hold', held(2) and held(3) and held(9))
FAIL.clear()
PRS[3]['head']['sha'] = 'aa003ffaa003ffaa003ffaa003ffaa003ffaa003'  # a new push
RUNS['aa00200aa00200aa00200aa00200aa00200aa002'] = [TS(), AC('failure', at='2026-12-10T00:00:00Z'), AC(at='2026-12-10T03:00:00Z')]  # a fresh run passed
RUNS['aa00900aa00900aa00900aa00900aa00900aa009'] = [TS(), AC()]
m.waiting_merges({})
check('waiting_merges: a new commit drops the hold (the gate looks again)', not held(3))
check('waiting_merges: merges once the checks pass on the held commit, saying why it waited', (2, 'aa00200aa00200aa00200aa00200aa00200aa002') in merged and not held(2) and said(2, '**Merged** (the gate)'))
check('waiting_merges: one merge per pass', (9, 'aa00900aa00900aa00900aa00900aa00900aa009') not in merged and held(9))
m.waiting_merges({})
check('waiting_merges: the next pass merges the next one', (9, 'aa00900aa00900aa00900aa00900aa00900aa009') in merged and not held(9))

# a different copy of the manager (fresh state) finishes a hold the other made
reset()
PRS[5] = {'state': 'open', 'head': {'sha': 'aa00500aa00500aa00500aa00500aa00500aa005'}}
RUNS['aa00500aa00500aa00500aa00500aa00500aa005'] = [TS(), AC(None, 'in_progress')]
m.merge_when_checked({'gated': {}}, 5, 'aa00500aa00500aa00500aa00500aa00500aa005', None, 'lead review by Gemini')
RUNS['aa00500aa00500aa00500aa00500aa00500aa005'] = [TS(), AC()]
m.waiting_merges({})
check('waiting_merges: a hold made by one copy is finished by another with empty state', merged == [(5, 'aa00500aa00500aa00500aa00500aa00500aa005')])

# refused merge vs passing failure
reset()
PRS[6] = {'state': 'open', 'head': {'sha': 'aa00600aa00600aa00600aa00600aa00600aa006'}}
RUNS['aa00600aa00600aa00600aa00600aa00600aa006'] = [TS(None, 'queued'), AC()]
m.merge_when_checked({}, 6, 'aa00600aa00600aa00600aa00600aa00600aa006', None, 'x')
RUNS['aa00600aa00600aa00600aa00600aa00600aa006'] = [TS(), AC()]
FAIL['put'] = 'GitHub 502 on PUT repos/x/pulls/6/merge: bad gateway'
m.waiting_merges({})
check('waiting_merges: a 502 on the merge keeps the hold', held(6) and not merged)
FAIL['put'] = 'GitHub 405 on PUT repos/x/pulls/6/merge: Base branch was modified'
st = {'gated': {'6': 'aa00600aa00600aa00600aa00600aa00600aa006'}}
m.waiting_merges(st)
check('waiting_merges: a passing 405 (base branch moved) keeps the hold for another pass', held(6) and '6' in st['gated'])
PRS[6]['mergeable_state'] = 'dirty'
FAIL['put'] = 'GitHub 405 on PUT repos/x/pulls/6/merge: Pull Request is not mergeable'
m.waiting_merges(st)
check('waiting_merges: a refused merge drops the hold, goes back to the gate, and says so', not held(6) and '6' not in st['gated'] and said(6, 'GitHub refused'))

# the other copy merged it a moment ago: quiet
reset()
PRS[13] = {'state': 'open', 'head': {'sha': 'cc' * 20}}
RUNS['cc' * 20] = [TS(None, 'queued')]
m.merge_when_checked({}, 13, 'cc' * 20, None, 'x')
RUNS['cc' * 20] = [TS(), AC()]
FAIL['put'] = 'GitHub 405 on PUT repos/x/pulls/13/merge: Pull Request is not mergeable'
PRS[13]['merged'] = True
n0 = len(CS[13])
m.waiting_merges({})
check('waiting_merges: when the other copy already merged it, the label goes quietly', not held(13) and len(CS[13]) == n0)

# a lead review GitHub keeps refusing: to the coordinator, never "the gate looks again"
reset()
PRS[14] = {'state': 'open', 'head': {'sha': 'dd' * 20}, 'mergeable_state': 'dirty'}
RUNS['dd' * 20] = [TS(None, 'queued')]
m.merge_when_checked({}, 14, 'dd' * 20, None, 'lead review by Gemini')
RUNS['dd' * 20] = [TS(), AC()]
FAIL['put'] = 'GitHub 405 on PUT repos/x/pulls/14/merge: Pull Request is not mergeable'
m.waiting_merges({})
check('waiting_merges: a lead-review hold GitHub refuses goes to the coordinator, the decision kept', 'for-coordinator' in LABELS[14] and said(14, 'The decision stands'))

# the label went missing while the marker stayed: the next hold puts it back
reset()
PRS[15] = {'state': 'open', 'head': {'sha': 'ee' * 20}}
RUNS['ee' * 20] = [TS(), AC('failure')]
m.merge_when_checked({}, 15, 'ee' * 20, None, 'x')
LABELS[15].discard(m.HOLD_LABEL)
m.merge_when_checked({}, 15, 'ee' * 20, None, 'x')
check('hold: a missing label is put back', held(15))

# guards: coordinator flag, draft, fork, untrusted author
reset()
for n, extra in [(16, {}), (17, {'draft': True}), (18, {'head': {'sha': 'f1' * 20, 'repo': {'full_name': 'stranger/fork'}}}), (19, {'user': {'login': 'stranger'}, 'author_association': 'NONE'})]:
    PRS[n] = dict({'state': 'open', 'head': {'sha': 'f1' * 20}}, **extra)
    RUNS['f1' * 20] = [TS(), AC()]
    LABELS[n] = {m.HOLD_LABEL}
    post(n, f'<!-- merge-wait {"f1" * 20} x -->\n' + m.SIGN.format('m'))
LABELS[16].add('for-coordinator')
m.waiting_merges({})
check('waiting_merges: a held PR the coordinator flagged, or a draft, is not merged', not merged and held(16) and held(17))
check('waiting_merges: a fork or an untrusted author loses the label and is not merged', not held(18) and not held(19))
reset()
PRS[20] = {'state': 'open', 'head': {'sha': 'f2' * 20}}
RUNS['f2' * 20] = [TS(), AC()]
LABELS[20] = {m.HOLD_LABEL}
post(20, f'<!-- merge-wait {"f2" * 20} x -->\n' + m.SIGN.format('m'), who='Copilot')
m.waiting_merges({})
check('waiting_merges: a marker written by a trusted bot (Copilot) is ignored: only the manager writes them', not merged)

# a week without passing
reset()
PRS[7] = {'state': 'open', 'head': {'sha': 'aa00700aa00700aa00700aa00700aa00700aa007'}}
RUNS['aa00700aa00700aa00700aa00700aa00700aa007'] = [TS(), AC('failure')]
m.merge_when_checked({}, 7, 'aa00700aa00700aa00700aa00700aa00700aa007', None, 'x')
for c in CS[7]:
    c['created_at'] = NOW(8)
m.waiting_merges({})
check('waiting_merges: a week without passing goes to the coordinator, not silence', not held(7) and 'for-coordinator' in LABELS[7] and said(7, 'a week ago'))

# a marker from an outsider never steers it
reset()
PRS[8] = {'state': 'open', 'head': {'sha': 'aa00800aa00800aa00800aa00800aa00800aa008'}}
RUNS['aa00800aa00800aa00800aa00800aa00800aa008'] = [TS(), AC()]
LABELS[8] = {m.HOLD_LABEL}
post(8, f'<!-- merge-wait {PRS[8]["head"]["sha"]} sneaky -->\n_From the local manager_', who='stranger')
m.waiting_merges({})
check('waiting_merges: a marker comment from an untrusted account is ignored', not merged and not held(8))

# ---------- the three merge paths ----------
reset()
PRS[11] = {'number': 11, 'state': 'open', 'head': {'sha': 'bb00100bb00100bb00100bb00100bb00100bb001'}, 'labels': [{'name': 'awaiting-owner'}]}
RUNS['bb00100bb00100bb00100bb00100bb00100bb001'] = [TS(), AC('failure')]
CS[11] = [{'id': 1, 'body': m.OWNER_ASK + ' ready', 'user': {'login': m.OWNER}, 'author_association': 'OWNER', 'created_at': NOW()},
          {'id': 2, 'body': 'OK', 'user': {'login': m.OWNER}, 'author_association': 'OWNER', 'created_at': NOW()}]
m.gh = lambda p, *a, **k: [PRS[11]] if 'pulls?state=open' in p else gh(p, *a, **k)
m.owner_merge_replies({})
m.gh = gh
check("Patrick's OK: no merge while Automation checks is red, held under his OK, with no duplicate note", not merged and held(11) and said(11, "(Patrick's OK)") and not said(11, 'Patrick OKed this'))
RUNS['bb00100bb00100bb00100bb00100bb00100bb001'] = [TS(), AC()]
m.waiting_merges({})
check("Patrick's OK: merges once green, saying it was his OK", merged == [(11, 'bb00100bb00100bb00100bb00100bb00100bb001')] and said(11, "**Merged** (Patrick's OK)"))

reset()
PRS[12] = {'number': 12, 'state': 'open', 'head': {'sha': 'bb00200bb00200bb00200bb00200bb00200bb002'}, 'labels': []}
RUNS['bb00200bb00200bb00200bb00200bb00200bb002'] = [TS(), AC('failure')]
m.act_on_review({}, PRS[12], None, 'Gemini', {'decision': 'merge', 'summary': 'fine'})
check('lead review: a "merge" verdict is held while checks are red, not lost', not merged and held(12) and said(12, 'lead review by Gemini'))

src = (HERE / 'manager.py').read_text()
calls = [d.split('(', 1)[0] for d in src.split('\ndef ')[1:] if re.search(r"/merge['\"]", d)]
check('manager.py merges only in merge_when_checked and waiting_merges, so no path skips the checks', sorted(calls) == ['merge_when_checked', 'waiting_merges'], calls)
mw = src.split('def merge_when_checked(', 1)[1].split('\ndef ', 1)[0]
wm = src.split('def waiting_merges(', 1)[1].split('\ndef ', 1)[0]
check('both merge calls pin the checked commit', "'sha': sha" in mw and "'sha': sha" in wm and src.count("/merge'") == 2)
gate_src = src.split('def gate(s):', 1)[1].split('\ndef ', 1)[0]
check('the gate auto-merge goes through merge_when_checked, inside a try', 'merged_now = merge_when_checked(s, n, sha,' in gate_src)
check("'waiting merges' runs every pass", "('waiting merges', waiting_merges)" in src)

# ---------- stale overlap: review of 2026-12-11, #2301 x #2302 x #2324 each passed alone and were wrong together ----------
CMP, UPDATED = {}, []


def gh_cmp(path, method=None, body=None, **k):
    mm = re.search(r'pulls/(\d+)/update-branch$', path)
    if mm and method == 'PUT':
        if FAIL.get('update'):
            raise RuntimeError(FAIL['update'])
        UPDATED.append((int(mm.group(1)), body.get('expected_head_sha')))
        return {}
    mm = re.search(r'pulls/(\d+)/files', path)
    if mm:
        return [{'filename': f} for f in CMP.get(('files', int(mm.group(1))), [])]
    mm = re.search(r'compare/main\.\.\.(\w+)$', path)
    if mm:
        return CMP.get(('head', mm.group(1)), {})
    mm = re.search(r'compare/(\w+)\.\.\.main$', path)
    if mm:
        return {'files': [{'filename': f} for f in CMP.get(('since', mm.group(1)), [])]}
    return gh(path, method, body, **k)


def stale_case(n, sha, mine, since, behind=2):
    reset(); CMP.clear(); UPDATED.clear()
    PRS[n] = {'number': n, 'state': 'open', 'head': {'sha': sha}, 'base': {'ref': 'main'}, 'labels': []}
    RUNS[sha] = [TS(), AC()]
    CMP[('head', sha)] = {'merge_base_commit': {'sha': 'mb0001'}, 'behind_by': behind}
    CMP[('files', n)], CMP[('since', 'mb0001')] = mine, since


m.gh = gh_cmp
SHA = 'cc00100cc00100cc00100cc00100cc00100cc001'
stale_case(21, SHA, ['protein-purification-bench.html', 'src/0640_activity_assays_calculation_engine.js', 'tests/suites/2228_assay_baseline.js'],
           ['protein-purification-bench.html', 'src/0640_activity_assays_calculation_engine.js'])
r = m.merge_when_checked({}, 21, SHA, 'merged', 'safe, passed the gate')
check('stale overlap: a PR whose section file changed on main since it branched is updated, not merged', not r and not merged and UPDATED == [(21, SHA)] and said(21, 'Brought up to date with main'), (merged, UPDATED))
check('stale overlap: the note names the shared section file, not the HTML every PR touches', said(21, '0640_activity_assays') and not said(21, '`protein-purification-bench.html`'))

stale_case(22, SHA, ['protein-purification-bench.html', 'src/0900_export.js'], ['protein-purification-bench.html', 'src/0460_run_conditions_column.js', 'docs/CODEMAP.md'])
r = m.merge_when_checked({}, 22, SHA, 'merged', 'safe, passed the gate')
check('stale overlap: different sections (only the HTML in common) still merge at once', r and merged == [(22, SHA)] and not UPDATED, (merged, UPDATED))

stale_case(23, SHA, ['src/0640_activity_assays_calculation_engine.js'], ['src/0640_activity_assays_calculation_engine.js'], behind=0)
r = m.merge_when_checked({}, 23, SHA, 'merged', 'safe, passed the gate')
check('stale overlap: a branch that is not behind main merges', r and merged == [(23, SHA)] and not UPDATED)

stale_case(24, SHA, ['src/0640_activity_assays_calculation_engine.js'], ['src/0640_activity_assays_calculation_engine.js'])
FAIL['update'] = 'GitHub 422 on PUT repos/x/pulls/24/update-branch: merge conflict'
r = m.merge_when_checked({}, 24, SHA, 'merged', 'safe, passed the gate')
check('stale overlap: when the update fails, nothing merges and the lead is asked', not r and not merged and 'for-coordinator' in LABELS.get(24, set()) and said(24, 'For the lead'))

stale_case(25, SHA, ['src/0640_activity_assays_calculation_engine.js'], ['src/0640_activity_assays_calculation_engine.js'])
LABELS[25] = {m.HOLD_LABEL}
CS[25] = [{'id': 1, 'body': f'{m.HOLD_MARK}{SHA} safe, passed the gate -->\nheld' + m.SIGN.format('x'), 'user': {'login': m.OWNER}, 'author_association': 'OWNER', 'created_at': NOW()}]
m.waiting_merges({})
check('stale overlap: a held PR is updated rather than merged once green, and its hold is dropped for the gate', not merged and UPDATED == [(25, SHA)] and not held(25), (merged, UPDATED, LABELS.get(25)))

stale_case(26, SHA, ['src/0640_activity_assays_calculation_engine.js'], ['src/0640_activity_assays_calculation_engine.js'])
m.gh = lambda p, *a, **k: (_ for _ in ()).throw(RuntimeError('GitHub 502')) if 'compare/' in p else gh_cmp(p, *a, **k)
r = m.merge_when_checked({}, 26, SHA, 'merged', 'safe, passed the gate')
check('stale overlap: when GitHub cannot compare, the merge goes ahead (the check never blocks on an outage)', r and merged == [(26, SHA)])
m.gh = gh

# ---------- the gate: a numerical diff is never auto-merged, whatever the issue's labels ----------
gate_src = src.split('def gate(s):', 1)[1].split('\ndef ', 1)[0]
am = re.search(r'if AUTO_MERGE and ([^:]+):', gate_src)
check('the gate auto-merges only when numeric_change(diff) is false (a new number counts as a changed one)', am and 'not numeric' in am.group(1), am and am.group(1))
check('a numerical PR without a science label waits for the lead review instead of a later pass', 'if not science and not numeric and AUTO_MERGE:' in gate_src)

print(f'{len(bad)} failed' if bad else 'all passed')
sys.exit(1 if bad else 0)
