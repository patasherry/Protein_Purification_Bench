"""claim (#1835): add our running label, read the issue again, and back off if another worker's running label or hand-running is
there, giving the job back to its queue. A clean claim keeps the label."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import manager as mgr

bad = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({info})' if not ok and info else ''))
    if not ok: bad.append(name)

def run(after):
    calls = []
    mgr.label = lambda n, add=(), remove=(): calls.append((tuple(add), tuple(remove)))
    mgr.gh = lambda path, *a, **k: {'labels': [{'name': x} for x in after]}
    mgr.log = lambda *a, **k: None
    ok = mgr.claim(7, 'codex-running', ['queued'], wait=0)
    return ok, calls

ok, c = run(['codex-running'])
check('a clean claim is kept', ok and c == [(('codex-running',), ('queued',))], c)
ok, c = run(['codex-running', 'agy-running'])
check('another running label: back off and give the job back', not ok and c[-1] == (('queued',), ('codex-running',)), c)
ok, c = run(['codex-running', 'hand-running'])
check('a job started by hand: back off', not ok, c)
ok, c = run(['codex-running', 'claude-code-done'])
check('a done label is not a claim', ok, c)

print(f'{len(bad)} failed' if bad else 'all passed'); sys.exit(1 if bad else 0)
