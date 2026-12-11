"""Part 5 of #1810 (#2293): agents are pointed at the small files in src/. The brief names them, the code map names them, no worker
instruction still says to change only the HTML (except the relay's, which stays HTML-only), and the board no longer says there is no src/.

    python test_src_layout.py"""
import json, re, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
sys.argv = sys.argv[:1]
import manager as m  # noqa: E402
import boardpaths as bp  # noqa: E402

bad = []


def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({info})' if not ok and info else ''))
    ok or bad.append(name)


has_src = (ROOT / 'src').is_dir()
check('src/ is on main (part 4)', has_src)

# the brief names the section's src/ file for a sample issue
b = m.spec_brief('Peak integration: Simpson area wrong between retention limits', 'The integrated peak area in peak integration uses trapezoid where Simpson is chosen.')
check('the engineering brief names the src/ file for the section it found', '`src/0220_peak_integration.js` (peak integration)' in b, b[-600:])
check('src_file maps a section to its file, and an unknown one to nothing', m.src_file('peak integration') == 'src/0220_peak_integration.js' and m.src_file('no such section') == '')

# the code map names every section's file, and stays in the table form the board, the planner and the reviewer parse
cm = (ROOT / 'docs' / 'CODEMAP.md').read_text(encoding='utf-8')
rows = re.findall(r'^\|\s*(\d+)\D+(\d+)\s*\|\s*`([^`]+)`\s*\|(.*)\|\s*$', cm, re.M)
check('docs/CODEMAP.md keeps its line-range table, which boardmap still reads', len(rows) >= 40 and len(m.bm.codemap_rows(cm)) == len(rows), len(rows))
missing = [n for a, z, n, p in rows if not re.match(r'\s*`src/\d{4}_[a-z0-9_]+\.js` · ', p)]
check('every section row names its src/ file first', not missing, missing[:3])
named = [re.match(r'\s*`(src/[^`]+)`', p).group(1) for a, z, n, p in rows if re.match(r'\s*`(src/[^`]+)`', p)]
check('every src/ file the code map names exists', all((ROOT / f).exists() for f in named))
# --names: line numbers shift with every app PR and the Code map workflow rewrites them on main after the merge. Checking them here
# failed Automation checks on every app PR that added lines, and since #1947 every merge waits for it (7 PRs stuck on 2026-12-11).
r = subprocess.run(['node', 'tests/tools/codemap.js', '--check', '--names'], cwd=ROOT, capture_output=True, text=True)
check('codemap.js --check --names passes, so --write keeps the names', r.returncode == 0, r.stdout + r.stderr)

# no worker instruction says to change only the HTML, or that src/ does not exist (the relay's stay HTML-only on purpose)
J = json.loads((ROOT / '.github' / 'rules.json').read_text())
check('the allowed files in words name src/ and the build', '`src/`' in J['allowed_in_words'] and 'node tools/build.js' in J['allowed_in_words'])
files = ['AGENTS.md', 'docs/AGENT_TIPS.md', 'docs/LOCAL_AI_BRIEF.md', 'docs/ANTIGRAVITY.md', '.github/copilot-instructions.md',
         '.github/workflows/claude-api-worker.yml', 'tools/local-manager/manager.py (its prompts)']
html_only = re.compile(r"[Cc]hange only `protein-purification-bench\.html`(?! and its section files)")
no_src = re.compile(r'no src/|does not exist here|no build step', re.I)
prompts_text = '\n'.join(v for k, v in vars(m).items() if k.isupper() and isinstance(v, str))  # the manager's prompts, not its code comments
for f in files:
    t = prompts_text if 'manager.py' in f else (ROOT / f).read_text(encoding='utf-8')
    check(f'{f}: no "change only the HTML" instruction', not html_only.search(t), (html_only.search(t) or [''])[0])
    check(f'{f}: does not say there is no src/ or no build step', not no_src.search(t), (no_src.search(t) or [''])[0])
prompts = {k: v for k, v in vars(m).items() if k.isupper() and isinstance(v, str) and len(v) > 200}
check('every manager prompt that lists the allowed files names src/', all('`src/`' in v for v in prompts.values() if 'files under `tests/suites/`' in v),
      [k for k, v in prompts.items() if 'files under `tests/suites/`' in v and '`src/`' not in v])
relay_src = (HERE / 'relay.py').read_text(encoding='utf-8')
check('the relay still refuses src/ (relay answers stay HTML-only)', "p.startswith('src/')" in relay_src)

# the Antigravity job leaves src/ out of the diff it prints, and says how to build
check("AG_JOB asks for git diff -- . ':!src' after the build", "git diff -- . ':!src'" in m.AG_JOB and 'node tools/build.js' in m.AG_JOB)

# the board: no "no src/" constraint, and its path check accepts real src/ files but not invented ones
check('the board prompt no longer says there is no src/ tree', 'no src/' not in m.PROPOSE and 'src/' in m.PROPOSE)
tracked = bp.repo_files()
check("the board's path check accepts a real src/ file", bp.invented_paths('Change `src/0220_peak_integration.js` in peak integration.', tracked) == [])
check("the board's path check still rejects an invented src/ path", 'src/workflows/templates/miniprep.js' in bp.invented_paths('Add src/workflows/templates/miniprep.js', tracked))

print(f'{len(bad)} failed' if bad else 'all passed')
sys.exit(1 if bad else 0)
