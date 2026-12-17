"""Tests for tools/changelog.js, CHANGELOG.md, and .github/workflows/changelog.yml (#1805)."""
import json
import re
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
SCRIPT = ROOT / 'tools' / 'changelog.js'
CHANGELOG = ROOT / 'CHANGELOG.md'
WORKFLOW = ROOT / '.github' / 'workflows' / 'changelog.yml'

bad = []


def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({info})' if not ok and info else ''))
    if not ok:
        bad.append(name)


# 1. tools/changelog.js parses cleanly with node --check
syntax = subprocess.run(['node', '--check', str(SCRIPT)], cwd=ROOT, capture_output=True, text=True)
check('node --check tools/changelog.js passes', syntax.returncode == 0, syntax.stderr.strip())

# 2. Deterministic offline --fixture rendering, section routing, week grouping, idempotency, and early history
fixture_a = {
    'prs': [
        {
            'number': 50,
            'title': 'Early PR covered by curated #1-#69 summary',
            'mergedAt': '2026-10-23T05:00:00Z',
            'labels': ['bug'],
        },
        {
            'number': 120,
            'title': 'Documentation polish on README export table',
            'mergedAt': '2026-11-04T12:00:00Z',
            'labels': ['audit:ux-docs'],
        },
        {
            'number': 135,
            'title': 'Add regression suite for UNICORN 7 zip import',
            'mergedAt': '2026-11-11T15:30:00Z',
            'labels': {'nodes': [{'name': 'audit:tests-ci'}]},
        },
        {
            'number': 140,
            'title': 'Correct extinction coefficient cystine weighting',
            'mergedAt': '2026-11-12T18:00:00Z',
            'labels': ['needs-owner'],
        },
        {
            'number': 195,
            'title': 'Set APP_VERSION to 2026.12.01 after #1912',
            'mergedAt': '2026-12-01T16:21:33Z',
            'labels': [],
        },
        {
            'number': 210,
            'title': 'Divide out pre-dilution factor in kcat',
            'mergedAt': '2026-12-10T09:00:00Z',
            'labels': ['needs-coordinator'],
            'closingIssuesReferences': {'nodes': [{'number': 209, 'labels': {'nodes': [{'name': 'reported-numbers'}]}}]},
        },
        {
            'number': 225,
            'title': 'Module 7: derive polish row units from one basis',
            'mergedAt': '2026-12-16T17:46:19Z',
            'labels': [],
        },
    ],
    'appVersions': [
        {
            'pr': 225,
            'version': '2026.12.16',
            'date': '2026-12-16',
            'title': 'Module 7: derive polish row units from one basis (#225)',
        },
    ],
}

fixture_b = {
    'prs': list(reversed(fixture_a['prs'])),
    'appVersions': list(fixture_a['appVersions']),
}

with tempfile.TemporaryDirectory() as tmp:
    tmp_dir = Path(tmp)
    fa = tmp_dir / 'fixture_a.json'
    fb = tmp_dir / 'fixture_b.json'
    out_md = tmp_dir / 'OUT_CHANGELOG.md'
    fa.write_text(json.dumps(fixture_a), encoding='utf-8')
    fb.write_text(json.dumps(fixture_b), encoding='utf-8')

    r1 = subprocess.run(['node', str(SCRIPT), '--fixture', str(fa)], cwd=ROOT, capture_output=True, text=True)
    r2 = subprocess.run(['node', str(SCRIPT), '--fixture', str(fb)], cwd=ROOT, capture_output=True, text=True)
    check('--fixture runs and exits 0', r1.returncode == 0 and r2.returncode == 0, r1.stderr + r2.stderr)
    md = r1.stdout
    check('--fixture output is deterministic across input orders', md == r2.stdout and len(md) > 200)

    # Split sections
    i_rep = md.find('## Reported numbers changed')
    i_week = md.find('## Merged pull requests by week')
    i_early = md.find('## Early history (PRs #1–#69, 2026-10-22 to 2026-10-23)')
    check('fixture output has all three major sections in order', 0 < i_rep < i_week < i_early)

    rep_sec = md[i_rep:i_week]
    week_sec = md[i_week:i_early]
    early_sec = md[i_early:]

    check('needs-owner PR appears in Reported numbers changed', 'PR #140 — Correct extinction coefficient cystine weighting' in rep_sec)
    check('reported-numbers PR (via closing issue) appears in Reported numbers changed',
          'PR #210 — Divide out pre-dilution factor in kcat' in rep_sec)
    check('APP_VERSION bump PR appears with version stamp in Reported numbers changed',
          'PR #225 (`APP_VERSION 2026.12.16`) — Module 7: derive polish row units from one basis' in rep_sec)
    check('title-derived APP_VERSION PR appears in Reported numbers changed',
          'PR #195 (`APP_VERSION 2026.12.01`) — Set APP_VERSION to 2026.12.01 after #1912' in rep_sec)
    check('non-science PRs do not appear in Reported numbers changed',
          'PR #120' not in rep_sec and 'PR #135' not in rep_sec)
    check('Reported numbers changed is sorted newest-first',
          rep_sec.find('PR #225') < rep_sec.find('PR #210') < rep_sec.find('PR #195') < rep_sec.find('PR #140') < rep_sec.find('PR #29'))

    # Weeks: 2026-12-16 -> Monday 2026-12-14; 2026-12-10 -> Monday 2026-12-07; 2026-12-01 -> Monday 2026-11-30;
    # 2026-11-11/12 -> Monday 2026-11-09; 2026-11-04 -> Monday 2026-11-02
    w_dec14 = week_sec.find('### Week of 2026-12-14')
    w_dec07 = week_sec.find('### Week of 2026-12-07')
    w_nov30 = week_sec.find('### Week of 2026-11-30')
    w_nov09 = week_sec.find('### Week of 2026-11-09')
    w_nov02 = week_sec.find('### Week of 2026-11-02')
    check('weekly section groups PRs > #69 newest-week-first',
          0 <= w_dec14 < w_dec07 < w_nov30 < w_nov09 < w_nov02,
          f'{w_dec14}, {w_dec07}, {w_nov30}, {w_nov09}, {w_nov02}')
    check('PR <= #69 is excluded from weekly section and covered by early history', '#50 ' not in week_sec)
    check('weekly section includes expected label tags and tags every reported-number PR as [science]',
          '#120 — Documentation polish on README export table [ux/docs]' in week_sec
          and '#135 — Add regression suite for UNICORN 7 zip import [tests/ci]' in week_sec
          and '#195 — Set APP_VERSION to 2026.12.01 after #1912 [science]' in week_sec
          and '#210 — Divide out pre-dilution factor in kcat [science]' in week_sec
          and '#225 — Module 7: derive polish row units from one basis [science]' in week_sec)
    check('early history #1–#69 entries are preserved',
          all(s in early_sec for s in ('- #1 ', '- #21 ', '- #22 ', '- #26 ', '- #28 ', '- #29 ', '- #69 ')))

    # --write + --check idempotency on --out file
    w_run = subprocess.run(
        ['node', str(SCRIPT), '--fixture', str(fa), '--write', '--out', str(out_md)],
        cwd=ROOT, capture_output=True, text=True,
    )
    c_run = subprocess.run(
        ['node', str(SCRIPT), '--fixture', str(fa), '--check', '--out', str(out_md)],
        cwd=ROOT, capture_output=True, text=True,
    )
    check('--write and --check succeed and agree on fixture output',
          w_run.returncode == 0 and c_run.returncode == 0 and out_md.read_text(encoding='utf-8') == md,
          w_run.stderr + c_run.stderr)

    # Tampering causes --check with --fixture to fail
    out_md.write_text(md + '\nextra line\n', encoding='utf-8')
    c_bad = subprocess.run(
        ['node', str(SCRIPT), '--fixture', str(fa), '--check', '--out', str(out_md)],
        cwd=ROOT, capture_output=True, text=True,
    )
    check('--check detects drift against --fixture', c_bad.returncode != 0)

# 2b. Fail-closed GraphQL error handling, gh -f/-F args, and shallow-graft commit guard
script_src = SCRIPT.read_text(encoding='utf-8')
check('no silent PR_QUERY_BASIC fallback in tools/changelog.js', 'PR_QUERY_BASIC' not in script_src)

unit_js = r"""
const cl = require('./tools/changelog.js');
(async () => {
  let partialThrew = false;
  try {
    await cl.fetchMergedPRs('patasherry/Protein_Purification_Bench', async () => ({
      data: {
        repository: {
          pullRequests: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [{ number: 2565, title: 'T', mergedAt: '2026-12-17T00:00:00Z', closingIssuesReferences: null }],
          },
        },
      },
      errors: [{ type: 'FORBIDDEN', message: 'Resource not accessible by integration' }],
    }));
  } catch (e) {
    partialThrew = /GraphQL error/.test(e.message);
  }

  const ghArgs = cl.buildGhGraphqlArgs('Q', { owner: 'o', name: 'n', cursor: 'c1', count: 50, empty: null });

  const rawLog = [
    'COMMIT|751502da||2026-12-15|Detect wide flat-top peaks (#2531)',
    "+const APP_VERSION = '2026.12.14';",
    'COMMIT|61df55c1|751502da|2026-12-16|Module 7 (#2557)',
    "-const APP_VERSION = '2026.12.14';",
    "+const APP_VERSION = '2026.12.16';",
  ].join('\n');
  const parsed = cl.parseAppVersionGitLog(rawLog, new Map());

  console.log(JSON.stringify({ partialThrew, ghArgs, parsed }));
})();
"""
u_run = subprocess.run(['node', '-e', unit_js], cwd=ROOT, capture_output=True, text=True)
check('helper unit script runs cleanly', u_run.returncode == 0, u_run.stderr.strip())
u_out = json.loads(u_run.stdout) if u_run.returncode == 0 and u_run.stdout.strip() else {}
check('fetchMergedPRs fails closed when GraphQL returns partial data + errors', u_out.get('partialThrew') is True)
check('buildGhGraphqlArgs uses -f for string variables and -F for non-strings',
      u_out.get('ghArgs') == ['api', 'graphql', '-f', 'query=Q', '-f', 'owner=o', '-f', 'name=n', '-f', 'cursor=c1', '-F', 'count=50'],
      str(u_out.get('ghArgs')))
check('parseAppVersionGitLog ignores parentless shallow-graft boundary commits after 2026-11-28',
      len(u_out.get('parsed', [])) == 1 and u_out['parsed'][0]['pr'] == 2557 and u_out['parsed'][0]['version'] == '2026.12.16',
      str(u_out.get('parsed')))

# 3. Committed CHANGELOG.md and .github/workflows/changelog.yml
chk_live = subprocess.run(['node', str(SCRIPT), '--check'], cwd=ROOT, capture_output=True, text=True)
check('node tools/changelog.js --check passes on committed CHANGELOG.md', chk_live.returncode == 0, chk_live.stderr.strip())

cl_text = CHANGELOG.read_text(encoding='utf-8')
check('committed CHANGELOG.md has Reported numbers changed section with APP_VERSION entries',
      '## Reported numbers changed' in cl_text and '`APP_VERSION 2026.' in cl_text)
weekly_entries = re.findall(r'^- \d{4}-\d{2}-\d{2} · #(\d+) — ', cl_text, flags=re.M)
check('committed CHANGELOG.md lists real merged PRs well beyond #69 (including #1025 rename and #25xx)',
      len(weekly_entries) >= 900
      and '#1025 — Rename the app to Protein Purification Bench' in cl_text
      and '#1629 —' in cl_text
      and bool(re.search(r'#25\d{2} —', cl_text)),
      f'count={len(weekly_entries)}')

check('.github/workflows/changelog.yml exists', WORKFLOW.is_file())
if WORKFLOW.is_file():
    wf_text = WORKFLOW.read_text(encoding='utf-8')
    auto_text = (ROOT / '.github' / 'workflows' / 'automation-checks.yml').read_text(encoding='utf-8')
    m_checkout = re.search(r'actions/checkout@([0-9a-f]{40})', auto_text)
    m_node = re.search(r'actions/setup-node@([0-9a-f]{40})', auto_text)
    check('changelog.yml uses SHA-pinned actions/checkout matching automation-checks.yml',
          bool(m_checkout) and f'actions/checkout@{m_checkout.group(1)}' in wf_text)
    check('changelog.yml uses SHA-pinned actions/setup-node matching automation-checks.yml',
          bool(m_node) and f'actions/setup-node@{m_node.group(1)}' in wf_text)
    check('changelog.yml runs daily on schedule and supports workflow_dispatch',
          'schedule:' in wf_text and 'cron:' in wf_text and 'workflow_dispatch:' in wf_text)
    check('changelog.yml sets contents: write, pull-requests: read, and issues: read permissions',
          'contents: write' in wf_text and 'pull-requests: read' in wf_text and 'issues: read' in wf_text)
    check('changelog.yml runs node tools/changelog.js --write',
          'node tools/changelog.js --write' in wf_text)

print(f'{len(bad)} failed' if bad else 'all passed')
sys.exit(1 if bad else 0)
