"""Merge decisions of .github/scripts/queue-leader.js (#1841): which pull requests the leader squash-merges on its own. Pure rules
(SAFE_FILE, trustedBy) are tested directly, then one full leader pass runs over fixture PRs with the GitHub API stubbed."""
import subprocess, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
JS = r"""
const ql = require('./.github/scripts/queue-leader.js'), out = {};
const {SAFE_FILE, trustedBy} = ql;
out.safe = ['docs/X.md', 'README.md', 'tests/suites/a.js', 'tests/README.md'].every(f => SAFE_FILE({filename: f}));
out.unsafe = ['protein-purification-bench.html', 'AGENTS.md', '.github/workflows/tests.yml', '.github/ISSUE_TEMPLATE/request.yml', 'tools/local-manager/manager.py', '.gitignore'].every(f => !SAFE_FILE({filename: f}));
out.rules = ['docs/LOCAL_AI_BRIEF.md', 'docs/REVIEW_LESSONS.md', 'docs/GOALS.md', 'tests/compare.js', 'tests/quick.js', 'tests/run.js', 'tests/package.json', 'tests/package-lock.json', 'tests/tools/codemap.js'].every(f => !SAFE_FILE({filename: f}));
out.trust = trustedBy({user: {login: 'patasherry'}, author_association: 'NONE'}, 'patasherry') && trustedBy({user: {login: 'x'}, author_association: 'COLLABORATOR'}, 'o')
  && trustedBy({user: {login: 'github-actions[bot]'}}, 'o') && !trustedBy({user: {login: 'evil-copilot'}, author_association: 'NONE'}, 'o') && !trustedBy({user: {login: 'x'}, author_association: 'CONTRIBUTOR'}, 'o');
const now = new Date().toISOString(), me = {login: 'patasherry'}, R = 'patasherry/repo', fork = 'stranger/repo';
const pr = (n, files, extra = {}) => Object.assign({number: n, title: 'PR ' + n, body: '', draft: false, created_at: now, user: me, author_association: 'OWNER', labels: [], head: {ref: 'b' + n, sha: 's' + n, repo: {full_name: R}}, _files: files}, extra);
const PRS = [
  pr(1, ['docs/x.md']),                                                  // owner docs-only: merge
  pr(2, ['protein-purification-bench.html']),                             // app: never by the leader
  pr(3, ['AGENTS.md']),                                                   // rulebook: never
  pr(4, ['docs/x.md'], {head: {ref: 'p', sha: 's4', repo: {full_name: fork}}}), // fork: never
  pr(5, ['docs/x.md'], {draft: true}),                                    // draft: never
  pr(6, ['docs/x.md'], {user: {login: 'stranger'}, author_association: 'NONE'}), // outsider: never
  pr(7, ['tests/suites/x.js']),                                           // tests with a trusted "No regressions" report: merge
  pr(8, ['tests/suites/y.js']),                                           // tests with the report from a stranger: never
  pr(9, ['docs/y.md'], {user: {login: 'Copilot'}, author_association: 'NONE'}), // Copilot docs: merge
  pr(10, []),                                                             // empty: never
  pr(11, ['docs/GOALS.md']),                                             // a doc agents are given as instructions: never (2026-12-02)
  pr(12, ['tests/compare.js']),                                          // the comparer that grades PRs: never (2026-12-02)
  pr(13, ['docs/a13.md']),                                               // Automation checks failed: never (#1947)
  pr(14, ['docs/a14.md']),                                               // Automation checks still running: not yet (#1947)
  pr(15, ['docs/a15.md']),                                               // an older failed run, the newest passed: merge (#1947)
  pr(16, ['docs/a16.md']),                                               // a docs PR whose Test suite ran and failed: never (#1947)
  pr(17, ['tests/suites/z.js']),                                         // tests, report fine, Automation checks failed: never (#1947)
];
const ts = {name: 'Test suite', status: 'completed', conclusion: 'success', created_at: '2026-12-10T01:00:00Z'};
const ac = (status, conclusion, at = '2026-12-10T01:00:00Z') => ({name: 'Automation checks', status, conclusion, created_at: at});
const RUNS = {s13: [ts, ac('completed', 'failure')], s14: [ts, ac('in_progress', null)], s15: [ts, ac('completed', 'failure', '2026-12-10T00:00:00Z'), ac('completed', 'success', '2026-12-10T02:00:00Z')],
  s16: [Object.assign({}, ts, {conclusion: 'failure'})], s17: [ts, ac('completed', 'failure')]};
const report = '<!-- test-suite-report -->\n### ✅ No regressions';
const comments = {17: [{body: report, user: {login: 'github-actions[bot]'}}], 7: [{body: report, user: {login: 'github-actions[bot]'}}], 12: [{body: report, user: {login: 'github-actions[bot]'}}], 8: [{body: report, user: {login: 'stranger'}, author_association: 'NONE'}]};
const merged = [];
const github = {
  paginate: async (fn, opts) => { const r = await fn(opts); return Array.isArray(r) ? r : r.data; },
  rest: {
    issues: { listForRepo: async () => ({data: []}), listLabelsForRepo: async () => ({data: []}), createLabel: async () => {}, listComments: async ({issue_number}) => ({data: (comments[issue_number] || []).slice()}),
      update: async () => {}, createComment: async () => {}, get: async () => ({data: {state: 'closed'}}), addLabels: async () => {}, removeLabel: async () => {}, create: async () => ({data: {}}) },
    pulls: { list: async ({state}) => ({data: state === 'closed' ? [] : PRS}), listFiles: async ({pull_number}) => ({data: PRS.find(p => p.number === pull_number)._files.map(filename => ({filename}))}),
      get: async () => ({data: {mergeable: true, mergeable_state: 'clean'}}), merge: async ({pull_number, sha}) => { if (sha !== 's' + pull_number) throw new Error('409 head moved'); merged.push(pull_number); }  /* the leader must pin the checked commit (#1947) */ },
    actions: { listWorkflowRuns: async () => ({data: {workflow_runs: []}}), listWorkflowRunsForRepo: async ({head_sha}) => ({data: {workflow_runs: (RUNS[head_sha] || [ts]).slice()}}), createWorkflowDispatch: async () => {} },
    search: { issuesAndPullRequests: async () => ({data: {total_count: 0, items: []}}) },
    repos: { getContent: async () => { throw new Error('none'); } },
  } };
const core = {info: () => {}, warning: () => {}, setOutput: () => {}, setFailed: () => {}, summary: {addHeading() { return this; }, addList() { return this; }, async write() {}}};
ql({github, context: {repo: {owner: 'patasherry', repo: 'repo'}, eventName: 'schedule', payload: {}}, core}).then(() => { out.merged = merged.sort((a, b) => a - b); console.log(JSON.stringify(out)); }, e => { console.log(JSON.stringify({crash: String(e.stack)})); });
"""
bad = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({info})' if not ok and info else ''))
    if not ok: bad.append(name)
r = subprocess.run(['node', '-e', JS], cwd=HERE.parents[1], capture_output=True, text=True, timeout=120)
import json
try: out = json.loads(r.stdout.strip().splitlines()[-1])
except Exception: out = {'crash': r.stdout + r.stderr}
check('leader ran', 'crash' not in out, out.get('crash', '')[:600])
check('SAFE_FILE: docs, README, tests are safe', out.get('safe'))
check('SAFE_FILE: app, AGENTS.md, workflows, issue templates, tools, .gitignore are not', out.get('unsafe'))
check('SAFE_FILE: agent instruction docs and test runner/package files are not', out.get('rules'))
check('trustedBy: owner, collaborator, Actions bot yes; look-alike bot and contributor no', out.get('trust'))
check('merges exactly: owner docs (1), tests with a trusted report (7), Copilot docs (9), and 15 whose newest Automation checks passed', out.get('merged') == [1, 7, 9, 15], out.get('merged'))
check('never merges with Automation checks failed (13, 17), running (14), or a failed Test suite (16) (#1947)', not set(out.get('merged') or []) & {13, 14, 16, 17}, out.get('merged'))
print(f'{len(bad)} failed' if bad else 'all passed'); sys.exit(1 if bad else 0)
