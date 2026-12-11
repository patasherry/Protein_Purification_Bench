"""#1947: every merge the local manager makes waits for the newest Test suite and Automation checks runs on the PR's commit to pass.
A workflow that did not run counts as fine. GitHub is mocked. Plain Python.

    python test_merge_checks.py"""
import re, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.argv = sys.argv[:1]
import manager as m  # noqa: E402

bad = []


def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({info})' if not ok and info else ''))
    ok or bad.append(name)


TS = lambda c='success', st='completed', at='2026-12-10T01:00:00Z': {'name': 'Test suite', 'status': st, 'conclusion': c, 'created_at': at}
AC = lambda c='success', st='completed', at='2026-12-10T01:00:00Z': {'name': 'Automation checks', 'status': st, 'conclusion': c, 'created_at': at}
RUNS, PRS, merged, posted, labels = {}, {}, [], [], []


def gh(path, method=None, body=None, **k):
    mm = re.search(r'actions/runs\?head_sha=(\w+)', path)
    if mm:
        return {'workflow_runs': list(RUNS.get(mm.group(1), []))}
    mm = re.search(r'pulls/(\d+)/merge$', path)
    if mm and method == 'PUT':
        n = int(mm.group(1))
        if PRS.get(n, {}).get('conflict'):
            raise RuntimeError('409 merge conflict')
        merged.append((n, body.get('sha')))
        return {}
    mm = re.search(r'pulls/(\d+)$', path)
    if mm:
        return PRS[int(mm.group(1))]
    return {}


m.gh, m.DRY = gh, False
m.post = lambda n, b: posted.append((n, b))
m.log = lambda *a: None
m.label = lambda n, add=(), remove=(): labels.append((n, tuple(add), tuple(remove)))

# ---------- checks_state ----------
for name, runs, want in [('no runs at all (a docs PR) is ok', [], 'ok'),
                         ('both passed is ok', [TS(), AC()], 'ok'),
                         ('only Automation checks ran and passed is ok', [AC()], 'ok'),
                         ('Automation checks failed is fail', [TS(), AC('failure')], 'fail'),
                         ('the Test suite failed is fail', [TS('failure'), AC()], 'fail'),
                         ('Automation checks still running is wait', [TS(), AC(None, 'in_progress')], 'wait'),
                         ('a run waiting for approval is wait', [TS('action_required'), AC()], 'wait'),
                         ('an older failure under a newer pass is ok', [TS(), AC('failure', at='2026-12-10T00:00:00Z'), AC(at='2026-12-10T02:00:00Z')], 'ok'),
                         ('an older pass under a newer failure is fail', [TS(), AC(at='2026-12-10T00:00:00Z'), AC('failure', at='2026-12-10T02:00:00Z')], 'fail'),
                         ('a failure wins over a run still going', [TS(None, 'queued'), AC('failure')], 'fail'),
                         ('other workflows do not count', [TS(), AC(), {'name': 'Code map', 'status': 'completed', 'conclusion': 'failure', 'created_at': 'x'}], 'ok')]:
    RUNS['x'] = runs
    check('checks_state: ' + name, m.checks_state('x') == want, m.checks_state('x'))

# ---------- merge_when_checked ----------
s = {}
RUNS['a1'] = [TS(), AC()]
check('merge_when_checked: merges at that exact commit when both pass', m.merge_when_checked(s, 1, 'a1', 'done', 'x') and merged[-1] == (1, 'a1') and posted[-1] == (1, 'done'))
RUNS['a2'] = [TS(), AC('failure')]
merged.clear(); posted.clear()
r1, r2 = m.merge_when_checked(s, 2, 'a2', 'done', 'x'), m.merge_when_checked(s, 2, 'a2', 'done', 'x')
check('merge_when_checked: Automation checks red blocks the merge and holds it', not r1 and not r2 and not merged and s['merge_wait']['2']['sha'] == 'a2')
check('merge_when_checked: says so once per commit, not on every pass', len(posted) == 1 and 'failed' in posted[0][1], posted)
RUNS['a3'] = [TS(), AC(None, 'in_progress')]
posted.clear()
check('merge_when_checked: a check still running holds it quietly', not m.merge_when_checked(s, 3, 'a3', 'done', 'x') and not posted and '3' in s['merge_wait'])
m.DRY = True
RUNS['a4'] = [TS(), AC()]
check('merge_when_checked: never merges in a dry run', not m.merge_when_checked(s, 4, 'a4', 'done', 'x') and (4, 'a4') not in merged)
m.DRY = False

# ---------- waiting_merges ----------
merged.clear(); posted.clear()
PRS[2] = {'state': 'open', 'head': {'sha': 'a2'}}
PRS[3] = {'state': 'open', 'head': {'sha': 'a3-new'}}  # a new push
m.waiting_merges(s)
check('waiting_merges: still red, so still waiting', not merged and '2' in s['merge_wait'])
check('waiting_merges: a new commit drops the wait (the gate looks again)', '3' not in s['merge_wait'])
RUNS['a2'] = [TS(), AC('failure', at='2026-12-10T00:00:00Z'), AC(at='2026-12-10T03:00:00Z')]  # re-run passed
m.waiting_merges(s)
check('waiting_merges: merges once the checks pass on the same commit, with the message it was given', merged == [(2, 'a2')] and posted[-1] == (2, 'done') and '2' not in s['merge_wait'])
s['merge_wait']['5'] = {'sha': 'a5', 'msg': None, 'what': 'x', 'at': 9e12}
PRS[5] = {'state': 'open', 'head': {'sha': 'a5'}, 'conflict': True}
RUNS['a5'] = [TS(), AC()]
s.setdefault('gated', {})['5'] = 'a5'
posted.clear()
m.waiting_merges(s)
check('waiting_merges: a merge that fails goes back to the gate, and says so', '5' not in s['merge_wait'] and '5' not in s['gated'] and posted and 'could not' in posted[-1][1])
s['merge_wait']['6'] = {'sha': 'a6', 'msg': None, 'what': 'x', 'at': 9e12}
PRS[6] = {'state': 'closed', 'head': {'sha': 'a6'}}
m.waiting_merges(s)
check('waiting_merges: a closed PR drops the wait', '6' not in s['merge_wait'])

# ---------- the three merge paths ----------
merged.clear(); posted.clear()
s = {}
PRS[7] = {'number': 7, 'state': 'open', 'head': {'sha': 'a7'}, 'labels': [{'name': 'awaiting-owner'}]}
RUNS['a7'] = [TS(), AC('failure')]
m.gh = lambda p, *a, **k: [PRS[7]] if 'pulls?state=open' in p else gh(p, *a, **k)
m.comments = lambda n, everyone=False: [{'id': 1, 'body': m.OWNER_ASK + ' ready', 'user': {'login': 'bot'}}, {'id': 2, 'body': 'OK', 'user': {'login': m.OWNER}}]
m.owner_merge_replies(s)
check("Patrick's OK: no merge while Automation checks is red, and he is told it waits", not merged and '7' in s['merge_wait'] and any('merges once' in b for _, b in posted), posted)
RUNS['a7'] = [TS(), AC()]
m.gh = gh
m.waiting_merges(s)
check("Patrick's OK: merges once green, saying it was his OK", merged == [(7, 'a7')] and "Patrick's OK" in posted[-1][1])

merged.clear(); posted.clear()
s = {}
RUNS['a8'] = [TS(), AC('failure')]
m.act_on_review(s, {'number': 8, 'head': {'sha': 'a8'}, 'labels': []}, None, 'Gemini', {'decision': 'merge', 'summary': 'fine'})
check('lead review: a "merge" verdict waits for red checks instead of merging', not merged and '8' in s['merge_wait'])

src = (HERE / 'manager.py').read_text()
check('manager.py merges in one place only (merge_when_checked), so no path skips the checks', len(re.findall(r"pulls/\{n\}/merge'", src)) == 1)
gate_src = src.split('def gate(s):', 1)[1].split('\ndef ', 1)[0]
check('the gate auto-merge goes through merge_when_checked', 'merge_when_checked(s, n, sha,' in gate_src)
check("'waiting merges' runs every pass", "('waiting merges', waiting_merges)" in src)

print(f'{len(bad)} failed' if bad else 'all passed')
sys.exit(1 if bad else 0)
