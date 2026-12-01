"""Bounds on the work the queue leader makes for itself (#1838): at most MACHINE_PER_WEEK follow-up issues are filed from merged PRs
per 7 days, and parked issues stay parked while one of Patrick's own requests is waiting."""
import json, subprocess, sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
JS = r"""
const ql = require('./.github/scripts/queue-leader.js'), [weekCount, mine] = JSON.parse(process.argv[1]);
const old = new Date(Date.now() - 5 * 864e5).toISOString(), now = new Date().toISOString(), me = {login: 'patasherry'};
const issues = [{number: 50, title: 'Old parked job', state: 'open', updated_at: old, created_at: old, user: me, author_association: 'OWNER', labels: [{name: 'parked'}], body: '## Check\n\nx'}];
if (mine) issues.push({number: 51, title: 'My request', state: 'open', updated_at: now, created_at: now, user: me, author_association: 'OWNER', labels: [{name: 'from-patrick'}, {name: 'queued'}], body: 'please'});
const PR = {number: 9, title: 'Tests', body: '', draft: false, created_at: now, user: me, author_association: 'OWNER', labels: [], head: {ref: 'b', sha: 's', repo: {full_name: 'patasherry/repo'}}};
const report = '<!-- test-suite-report -->\n### ✅ No regressions\n#### New checks failing on main\n- 77_new/some-check (FAIL: wrong)\n';
const created = [], queued = [];
const github = {
  paginate: async (fn, opts) => { const r = await fn(opts); return Array.isArray(r) ? r : r.data; },
  rest: {
    issues: { listForRepo: async ({state}) => ({data: state === 'closed' ? [] : issues}), listLabelsForRepo: async () => ({data: []}), createLabel: async () => {},
      listComments: async ({issue_number}) => ({data: issue_number === 9 ? [{body: report, user: {login: 'github-actions[bot]'}}] : []}),
      update: async () => {}, createComment: async () => {}, get: async () => ({data: {state: 'closed'}}),
      addLabels: async ({issue_number, labels}) => { if (labels.includes('queued')) queued.push(issue_number); }, removeLabel: async () => {},
      create: async ({title}) => { created.push(title); return {data: {number: 99}}; } },
    pulls: { list: async ({state}) => ({data: state === 'closed' ? [] : [PR]}), listFiles: async () => ({data: [{filename: 'tests/suites/77_new.js'}]}),
      get: async () => ({data: {mergeable: true, mergeable_state: 'clean'}}), merge: async () => {} },
    actions: { listWorkflowRuns: async () => ({data: {workflow_runs: []}}), listWorkflowRunsForRepo: async () => ({data: {workflow_runs: [{name: 'Test suite', status: 'completed', conclusion: 'success'}]}}), createWorkflowDispatch: async () => {} },
    search: { issuesAndPullRequests: async ({q}) => ({data: {total_count: /author:app\/github-actions/.test(q) ? weekCount : 0, items: []}}) },
    repos: { getContent: async () => { throw new Error('none'); } },
  } };
const core = {info: () => {}, warning: () => {}, setOutput: () => {}, setFailed: () => {}, summary: {addHeading() { return this; }, addList() { return this; }, async write() {}}};
ql({github, context: {repo: {owner: 'patasherry', repo: 'repo'}, eventName: 'schedule', payload: {}}, core}).then(() => console.log(JSON.stringify({created: created.filter(t => !/^Status page/.test(t)), queued})), e => console.log(JSON.stringify({crash: String(e.stack)})));
"""
bad = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({info})' if not ok and info else ''))
    if not ok: bad.append(name)
def run(week, mine):
    r = subprocess.run(['node', '-e', JS, json.dumps([week, mine])], cwd=HERE.parents[1], capture_output=True, text=True, timeout=120)
    try: return json.loads(r.stdout.strip().splitlines()[-1])
    except Exception: return {'crash': r.stdout + r.stderr}
a = run(0, False); check('under the weekly cap, a follow-up issue is filed', a.get('created') == ['Bug found by 77_new/some-check'], a)
b = run(10, False); check('at the weekly cap, no follow-up issue is filed', b.get('created') == [], b)
check('with no request of Patrick waiting, a parked issue comes off the shelf', 50 in a.get('queued', []), a)
c = run(0, True); check('while a request of Patrick is waiting, parked issues stay parked', 50 not in c.get('queued', []), c)
print(f'{len(bad)} failed' if bad else 'all passed'); sys.exit(1 if bad else 0)
