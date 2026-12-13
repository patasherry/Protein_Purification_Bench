"""board_focus() hands each board meeting the next app section from docs/CODEMAP.md, with its code, in turn."""
import re, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
src = (HERE / 'manager.py').read_text(encoding='utf-8')
sys.path.insert(0, str(HERE))
import boardmap as bm  # noqa: E402
ns = {'re': re, 'ROOT': HERE.parents[1], 'bm': bm}
exec(re.search(r'def board_focus\(s\):.*?\n\n\n', src, re.S).group(0), ns)
bad = []
def check(name, ok):
    print(('ok   ' if ok else 'FAIL ') + name)
    if not ok:
        bad.append(name)
st = {}
a, ca = ns['board_focus'](st)
b, cb = ns['board_focus'](st)
check('a section and its code', bool(a) and f'---------- {a}' in ca)
check('the next meeting gets the next section', a != b and st['board']['focus_i'] == 1)
check('the code is capped at about 7000 characters', all(len(c) <= 7040 for c in (ca, cb)))
# A branch that adds lines above every section (#2368 added 39 to the page body) still gets each section's own code
import tempfile  # noqa: E402
with tempfile.TemporaryDirectory() as d:
    R = Path(d); (R / 'docs').mkdir()
    (R / 'docs' / 'CODEMAP.md').write_text((HERE.parents[1] / 'docs' / 'CODEMAP.md').read_text(encoding='utf-8'), encoding='utf-8')
    (R / 'protein-purification-bench.html').write_text('\n' * 400 + (HERE.parents[1] / 'protein-purification-bench.html').read_text(encoding='utf-8'), encoding='utf-8')
    ns2 = dict(ns, ROOT=R); exec(re.search(r'def board_focus\(s\):.*?\n\n\n', src, re.S).group(0), ns2)
    st2 = {}; got = [ns2['board_focus'](st2) for _ in range(5)]
    check('a branch 400 lines longer: each section still starts at its own marker', all(n and c.lstrip().startswith(f'/* ---------- {n}') for n, c in got))
sys.exit(1 if bad else 0)
