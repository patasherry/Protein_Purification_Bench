"""reclaim_cloud_claude (#1836): a `claude-cloud-running` label older than 2 hours, with no Claude API worker run active, goes back
to `for-claude-code`, or is cleared when the issue already has a PR; a fresh label, or one while a run is active, is left alone."""
import sys, calendar, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import manager as mgr

bad = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({info})' if not ok and info else ''))
    if not ok: bad.append(name)

NOW = calendar.timegm(time.strptime('2026-11-29T12:00:00Z', '%Y-%m-%dT%H:%M:%SZ'))
def iso(h_ago): return time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime(NOW - h_ago * 3600))

def run(issues, ages, active=False, prs=()):
    calls = []
    mgr.issues = lambda lab: issues if lab == 'claude-cloud-running' else []
    def gh(path, *a, **k):
        if 'claude-api-worker.yml/runs' in path: return {'workflow_runs': [{'status': 'in_progress' if active else 'completed'}]}
        n = int(path.split('/issues/')[1].split('/')[0])
        return [{'event': 'labeled', 'label': {'name': 'claude-cloud-running'}, 'created_at': iso(ages[n])}]
    mgr.gh = gh
    mgr.has_pr = lambda n: n in prs
    mgr.label = lambda n, add=(), remove=(): calls.append(('label', n, tuple(add), tuple(remove)))
    mgr.post = lambda n, body: calls.append(('post', n))
    mgr.log = lambda *a, **k: None
    mgr.reclaim_cloud_claude(now=NOW)
    return calls

mk = lambda n, *labs: {'number': n, 'labels': [{'name': l} for l in ('claude-cloud-running',) + labs]}
c = run([mk(1)], {1: 3})
check('stale label (3 h) goes back to for-claude-code', ('label', 1, ('for-claude-code',), ('claude-cloud-running',)) in c and ('post', 1) in c, c)
c = run([mk(2)], {2: 1})
check('fresh label (1 h) is left alone', c == [], c)
c = run([mk(3)], {3: 5}, active=True)
check('nothing is touched while a worker run is active', c == [], c)
c = run([mk(4)], {4: 5}, prs=(4,))
check('stale label on an issue with a PR is only cleared', c == [('label', 4, (), ('claude-cloud-running',))], c)

print(f'{len(bad)} failed' if bad else 'all passed'); sys.exit(1 if bad else 0)
