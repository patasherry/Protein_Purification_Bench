"""#1919: the Antigravity API route starts jobs only from the cloud copy (the PC is off), never requeues finished work,
and drops a result once another worker has the issue. GitHub and the Gemini API are stubbed; nothing is sent."""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import manager as mgr

bad = []


def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({info})' if not ok and info else ''))
    if not ok:
        bad.append(name)


Q = {'number': 4242, 'title': 'Fix the thing in the NanoDrop table', 'body': '', 'labels': [{'name': 'queued'}], 'updated_at': '2026-11-30T00:00:00Z'}
calls = {'gem': [], 'label': [], 'pr': set(), 'labels_on': {}}


def stub(cloud, running=(), prs=(), on_issue=None):
    calls.update(gem=[], label=[], pr=set(prs), labels_on=on_issue or {})
    mgr.CLOUD, mgr.GEMINI_KEY, mgr.DRY, mgr.AG_API_ON_PC = cloud, 'stub-key', False, False
    mgr.issues = lambda name: [dict(Q, number=n, labels=[{'name': 'antigravity-running'}]) for n in running] if name == 'antigravity-running' else []
    mgr.issues_q = lambda: [Q]
    mgr.label = lambda n, add=(), remove=(): calls['label'].append((n, tuple(add or ()), tuple(remove or ())))
    mgr.post = lambda *a, **k: None
    mgr.log = lambda *a, **k: None
    mgr.has_pr = lambda n: n in calls['pr']
    mgr.use = lambda s, k: True
    mgr.busy_sections = lambda s: set()
    mgr.spec_brief = lambda t, b: b
    mgr.gh = lambda path, *a, **k: {'labels': [{'name': x} for x in calls['labels_on'].get(int(path.rsplit('/', 1)[1]), [])]} if '/issues/' in path else []

    def gem(path, method='GET', body=None):
        calls['gem'].append((path, method))
        return {'id': 'job-1'}
    mgr.gem_api = gem
    mgr.AG_WHEN_QUEUE = 1


def fresh_state():
    return {'antigravity': {}, 'ag_tried': {}, 'count': {'antigravity': 0}}


# 1. PC on: the API route starts nothing, even with a queued app job waiting
stub(cloud=False)
mgr.antigravity(fresh_state())
check('PC copy starts no API job', not any(m == 'POST' for _, m in calls['gem']), calls['gem'])

# 2. PC off (cloud copy): the same queued job is handed to the API route
stub(cloud=True)
s = fresh_state()
mgr.antigravity(s)
check('cloud copy starts the API job', any(p == 'interactions' and m == 'POST' for p, m in calls['gem']), calls['gem'])
check('cloud copy labels it antigravity-running', any(n == 4242 and 'antigravity-running' in add for n, add, _ in calls['label']), calls['label'])

# 3. the setting brings API jobs from the PC back
stub(cloud=False); mgr.AG_API_ON_PC = True
mgr.antigravity(fresh_state())
check('antigravity_api_on_pc: true lets the PC start API jobs', any(m == 'POST' for _, m in calls['gem']), calls['gem'])

# 4. a running label with no job here and an open PR: cleared, not requeued (#1888's 19:51 step)
stub(cloud=False, running=[1888], prs=[1888])
mgr.antigravity(fresh_state())
lab = [c for c in calls['label'] if c[0] == 1888]
check('untracked running label with a PR is cleared', lab and 'antigravity-running' in lab[0][2] and 'queued' not in lab[0][1], lab)

# 5. the same without a PR is still requeued, so a lost job is not stranded
stub(cloud=False, running=[1777])
mgr.antigravity(fresh_state())
lab = [c for c in calls['label'] if c[0] == 1777]
check('untracked running label without a PR goes back to the queue', lab and 'queued' in lab[0][1], lab)

# 6. ag_still_ours: a result is used only while the issue still has our label and no PR
stub(cloud=True, on_issue={1: ['antigravity-running'], 2: ['agy-running'], 3: ['antigravity-running']}, prs=[3])
check('result used while the issue is still ours', mgr.ag_still_ours(1))
check('result dropped when another worker holds it', not mgr.ag_still_ours(2))
check('result dropped when a PR already closes it', not mgr.ag_still_ours(3))
mgr.gh = lambda *a, **k: (_ for _ in ()).throw(RuntimeError('offline'))
check('result dropped when GitHub cannot be read', not mgr.ag_still_ours(1))

print(f'\n{len(bad)} failed' if bad else '\nall passed')
sys.exit(1 if bad else 0)
