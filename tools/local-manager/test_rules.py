"""One rules file (#1839): .github/rules.json is the only list of what a worker may change, and the only wording of the science
rule. Every reader takes it from there, and every place that has to say it in words says it the same way."""
import json, re, subprocess, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
bad = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({info})' if not ok and info else ''))
    if not ok:
        bad.append(name)

J = json.loads((ROOT / '.github' / 'rules.json').read_text(encoding='utf-8'))
WORDS, SCIENCE = J['allowed_in_words'], J['science_rule']
gate, merge = re.compile(J['allowed']), J['merge_without_review']

# 1. what the gate accepts, and what it refuses. The list as it was before this file, so nothing that merged stops merging, except that
#    the three file names now end where they end: a backup such as README.md.bak used to pass as README.md
for f in ['protein-purification-bench.html', 'README.md', 'tests/README.md', 'tests/suites/14_peaks.js', 'tests/data/x.csv', 'tests/lib/harness.js',
          'tests/ux/a.md', 'docs/CODEMAP.md', '.gitignore', 'tests/.gitignore', 'src/0340_gels.js', 'src/0001_head.html', 'src/0002_style.css']:
    check(f'the gate accepts {f}', bool(gate.match(f)))
for f in ['tools/local-manager/manager.py', '.github/rules.json', '.github/workflows/tests.yml', 'AGENTS.md', 'CLAUDE.md', 'tests/quick.js', 'tests/compare.js',
          'tests/package.json', 'hplc-figure-bench(WF1.13).html', 'docs.md', 'src/workflows/x.js', 'src/0340_gels.jsx', 'src/340_gels.js', 'src/0340_Gels.js', 'README.md.bak', 'protein-purification-bench.html.orig', 'tests/README.md~']:
    check(f'the gate refuses {f}', not gate.match(f))

# 2. the Python readers use it
import relay
check('relay.py reads the gate list', relay.ALLOWED.pattern == J['allowed'])
def _relay_refuses(p):
    try: relay.check_paths([{'path': p, 'old': None}]); return False
    except relay.Bad: return True
check('relay answers stay HTML-only: src/ is refused (#2291)', _relay_refuses('src/0340_gels.js') and not _relay_refuses('protein-purification-bench.html'))
sys.argv = sys.argv[:1]
import manager
check('manager.py reads the gate list', manager.ALLOWED.pattern == J['allowed'])
for k in ('CC_JOB', 'AG_JOB', 'AG_APP_PROMPT', 'COPILOT_RULES'):
    v = getattr(manager, k)
    check(f'{k} names the allowed files in the shared words', WORDS in v and '@ALLOWED_WORDS@' not in v)
check('LEAD_REVIEW states the science rule', SCIENCE in manager.LEAD_REVIEW and '@SCIENCE_RULE@' not in manager.LEAD_REVIEW)

# 3. the queue leader merges on its own only what merge_without_review allows
js = """const ql = require('./.github/scripts/queue-leader.js');
console.log(JSON.stringify(%s.map(f => ql.SAFE_FILE({filename: f}))));"""
cases = ['tests/suites/14_peaks.js', 'docs/CODEMAP.md', 'README.md', 'tests/README.md', 'docs/GOALS.md', 'docs/LOCAL_AI_BRIEF.md', 'docs/REVIEW_LESSONS.md',
         'protein-purification-bench.html', '.gitignore', 'tests/quick.js', '.github/rules.json', 'AGENTS.md']
want = [True, True, True, True, False, False, False, False, False, False, False, False]
out = subprocess.run(['node', '-e', js % json.dumps(cases)], cwd=ROOT, capture_output=True, text=True)
got = json.loads(out.stdout or 'null')
check('the queue leader reads merge_without_review', got == want, f'{out.stderr.strip()[:200]} {got}')
check('the leader list is no wider than the gate list', all(gate.match(f) for f, ok in zip(cases, want) if ok))
leader_yml = (ROOT / '.github' / 'workflows' / 'queue-leader.yml').read_text(encoding='utf-8')
check('the leader workflow checks out the rules file', '.github/rules.json' in leader_yml)

# 4. the Claude API worker checks files against main's copy, and its prompt says the same words
api = (ROOT / '.github' / 'workflows' / 'claude-api-worker.yml').read_text(encoding='utf-8')
check('the API worker has no hard-coded list', "grep -vE '^(protein" not in api)
check('the API worker prompt names the allowed files in the shared words', WORDS in api)
check('the API worker prompt states the science rule', SCIENCE in api)

# 5. the prose quotes it
agents = (ROOT / 'AGENTS.md').read_text(encoding='utf-8')
copilot = (ROOT / '.github' / 'copilot-instructions.md').read_text(encoding='utf-8')
check('AGENTS.md names the allowed files in the shared words', WORDS in agents)
check('AGENTS.md states the science rule', SCIENCE in agents)
check('AGENTS.md names the for-claude-first exception', 'for-claude-first' in agents)
check('copilot-instructions.md names the allowed files in the shared words', WORDS in copilot)
check('copilot-instructions.md states the science rule', SCIENCE in copilot)
antigravity = (ROOT / 'docs' / 'ANTIGRAVITY.md').read_text(encoding='utf-8')
check('the scheduled Antigravity prompts name the allowed files in the shared words', antigravity.count(WORDS) == 2 and 'files under tests/. Never' not in antigravity)
check('the lead handoff states the science rule', SCIENCE in (ROOT / 'docs' / 'LEAD_HANDOFF.md').read_text(encoding='utf-8'))
check('the API worker fetches the list from GitHub, not from its own checkout', 'contents/.github/rules.json?ref=main' in api and 'git show origin/main:.github/rules.json' not in api)
check('the API worker refuses the push when the pattern is invalid', 'grep -vE -- "$allowed") || rc=$?' in api and '[ "$rc" -gt 1 ]' in api)
mgr = (HERE / 'manager.py').read_text(encoding='utf-8')
check('the manager restarts when rules.json changes', "'.github/rules.json')) for f in changed" in mgr)
check('the preflight suite reads the rules file', 'rules.json' in (ROOT / 'tests' / 'suites' / '00_preflight.js').read_text(encoding='utf-8'))

print(f'{len(bad)} failed' if bad else 'all passed')
sys.exit(1 if bad else 0)
