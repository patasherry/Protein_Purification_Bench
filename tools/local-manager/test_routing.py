"""Plain asserts, no network, invented content. Imports only routing.py: python3 tools/local-manager/test_routing.py"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import routing as rt


def iss(n, title, *labels):
    return {'number': n, 'title': title, 'labels': [{'name': x} for x in labels]}


# the light test matches the leader's wording
assert rt.is_light('Test the zoom box') and rt.is_light('audit of tags') and rt.is_light('Docs: fix typo')
assert rt.is_light('Add a failing test for ticks') and rt.is_light('verify the ladder')
assert rt.is_light('26_sec_calibration reaches into window.__HFB') and rt.is_light('796_tag_mass crashes')
assert rt.is_light('test_nanodrop_units fails on main') and rt.is_light('The test report merges suites that share a number')
assert not rt.is_light('Fix overlapping tick labels') and not rt.is_light('Testing harness drifts')
assert not rt.is_light('Bug found by 22_protein/10_cleavage_consistency:threw')
assert not rt.is_light('Bug: SEC calibration calculation error')

# mixed queue: the app-changing issue wins even though a light one is newer
q = [iss(10, 'Fix baseline slope'), iss(12, 'Test the legend'), iss(11, 'Docs: wording')]
assert [i['number'] for i in rt.pick(q, {}, 1)] == [10]
# only light issues: still returns something, newest first
ql = [iss(3, 'Test a'), iss(5, 'Audit b')]
assert [i['number'] for i in rt.pick(ql, {}, 1)] == [5]
# empty queue
assert rt.pick([], {}, 2) == []

# tried once: still eligible; twice: not. Old timestamp state counts as one attempt
qa = [iss(20, 'Fix axis'), iss(21, 'Fix legend')]
assert [i['number'] for i in rt.pick(qa, {'21': 1}, 2)] == [21, 20]
assert [i['number'] for i in rt.pick(qa, {'21': 2}, 2)] == [20]
assert [i['number'] for i in rt.pick(qa, {'21': 1.7e9}, 2)] == [21, 20]
assert rt.tries(1.7e9) == 1 and rt.tries(None) == 0 and rt.tries(2) == 2

# needs-owner is excluded (unless owner-approved), needs-plan and parked are always excluded, from-patrick is not
qo = [iss(30, 'Fix a', 'needs-owner'), iss(31, 'Fix b', 'from-patrick'), iss(32, 'Fix c', 'needs-owner', 'owner-approved'),
      iss(33, 'Fix d', 'queued', 'needs-plan'), iss(34, 'Fix e', 'queued', 'parked'), iss(35, 'Fix f', 'from-patrick', 'needs-plan')]
assert [i['number'] for i in rt.pick(qo, {}, 5)] == [32, 31]
assert rt.is_held(iss(33, 'Fix d', 'queued', 'needs-plan'))
assert rt.is_held(iss(34, 'Fix e', 'queued', 'parked'))
assert rt.is_held(iss(36, 'Fix g', 'queued', 'needs-previous'))
assert rt.is_held(iss(37, 'Fix h', 'queued', 'owner-declined'))
assert rt.is_held(iss(30, 'Fix a', 'needs-owner'))
assert not rt.is_held(iss(32, 'Fix c', 'needs-owner', 'owner-approved'))

# existing-check gate rejection detection
assert rt.changes_existing_check('pre-flight gate failed: It deletes or changes 1 existing check(s), for example `T.check(...)`.')
assert rt.changes_existing_check(['It deletes or changes 2 existing check(s), for example `T.check(...)`. Keep existing checks (AGENTS.md).'])
assert rt.changes_existing_check(['It comments out existing tests. Leave them running (AGENTS.md).'])
assert not rt.changes_existing_check('pre-flight gate failed: Numerical/parsing change to the app without any test added in tests/suites/.')
assert not rt.changes_existing_check(['The Test suite reports regressions.'])

# Discuss: request spec vs open discussion question
cloning_spec = """Update the project-start interface as follows:

Remove the current Yes and No buttons.
Add one accessible toggle labeled Include Cloning.
Default it to OFF for new projects.
When switched ON:
Reveal the cloning-template selector.
Enable cloning stages and validation."""
assert rt.is_request_spec(cloning_spec)
archive_spec_with_dialog_q = """Allow users to remove the cloning stage from an existing project without deleting its data.
Remove the cloning stage from the active workflow.
Hide all cloning sections from the main project page.
Save and archive all cloning procedures and notes.
If cloning data exist, display a confirmation dialog:
Remove cloning from this workflow?
Provide these actions:
Remove and Save Data
Add automated tests for:
Removing an empty cloning stage."""
assert rt.is_request_spec(archive_spec_with_dialog_q)
assert rt.is_request_spec("Remove the old export button.\nAdd a SVG download button.\nKeep existing keyboard shortcuts.\nAdd tests for the button.")
assert not rt.is_request_spec("What should we do next about SEC calibration curves?")
assert not rt.is_request_spec("How should we handle multi-wavelength UV traces in UNICORN 7 archives? What are the trade-offs?")
assert not rt.is_request_spec("Should we split the workflow panel or keep it in one toolbar?")
assert not rt.is_request_spec("SEC traces sometimes drift across long runs.\nWhat should we do about baseline subtraction?")

# the per-pass limit holds, and a zero limit hands out nothing
qm = [iss(n, 'Fix item %d' % n) for n in range(40, 46)]
assert len(rt.pick(qm, {}, 2)) == 2 and [i['number'] for i in rt.pick(qm, {}, 2)] == [45, 44]
assert rt.pick(qm, {}, 0) == []
assert rt.kind('Fix x') == 'app-changing' and rt.kind('Test x') == 'light'

# board routing: contested + app-changing goes to the relay; contested + light and unanimous go to the queue; the cap holds
import relay as rl
go, cap = 4, 2
contested, unanimous = [5, 4, 3], [5, 4, 4]
route = lambda sc, title, done=0: rl.board_route(sc, 3, go, done, cap, rt.is_light(title))
assert route(contested, 'Widen the legend box') == 'relay'
assert route(contested, 'Test the legend box') == 'queue'
assert route(unanimous, 'Widen the legend box') == 'queue' and route(unanimous, 'Test the legend box') == 'queue'
assert route(contested, 'Widen the legend box', cap) == 'queue'
# section-aware conflict avoidance: non-overlapping jobs go ahead of jobs touching a busy section
smap = {1: {'gels'}, 2: {'nanodrop'}, 3: {'gels', 'ui'}}
wPairs = [(iss(1, 'Fix gel crop'), 'for-antigravity'), (iss(2, 'Fix nanodrop units'), 'for-antigravity'), (iss(3, 'Fix gel UI'), 'for-antigravity')]
assert [x[0]['number'] for x in rt.prefer_unlocked(wPairs, {'gels'}, lambda i: smap[i['number']])] == [2, 1, 3]
assert [x[0]['number'] for x in rt.prefer_unlocked(wPairs, set(), lambda i: smap[i['number']])] == [1, 2, 3]

# #1919 Step 1: canonical is_free, eligible, and pick across running/hand/done labels and open PRs
assert rt.RUNNING_SUFFIX == '-running' and rt.HAND_LABEL == 'hand-running' and rt.DONE_SUFFIX == '-done'
assert rt.is_free(iss(100, 'Clean queued job', 'queued'))
assert rt.is_free(iss(101, 'Approved job', 'queued', 'needs-owner', 'owner-approved'))
assert not rt.is_free(iss(102, 'Unapproved job', 'queued', 'needs-owner'))
assert not rt.is_free(iss(103, 'Parked job', 'queued', 'parked'))

# hand-running (#2470 / #2502 collision case): never free even if queued or for-antigravity lingers
assert not rt.is_free(iss(2470, 'Hand job with queued', 'hand-running', 'queued'))
assert not rt.is_free(iss(2502, 'Hand job with for-antigravity', 'hand-running', 'for-antigravity'))
assert not rt.eligible(iss(2470, 'Hand job with queued', 'hand-running', 'queued'), {})
assert rt.pick([iss(2470, 'Hand job with queued', 'hand-running', 'queued')], {}, 2) == []

# every *-running worker label blocks other workers unless explicitly ignored as own label
for rlab in ('antigravity-running', 'agy-running', 'codex-running', 'openclaw-running',
             'claude-code-running', 'claude-cloud-running', 'copilot-running', 'jules-running', 'future-running'):
    assert not rt.is_free(iss(200, 'Running job', 'queued', rlab)), rlab
    assert rt.is_free(iss(200, 'Running job', 'queued', rlab), ignore_labels=(rlab,)), rlab

# #1888 exact collision sequence:
# 1) 19:39:59 — cloud API holds antigravity-running while queued is still visible: blocks PC agy CLI
i1888_api = iss(1888, 'Fix lysozyme preset', 'antigravity-running', 'queued')
assert not rt.is_free(i1888_api)
assert not rt.eligible(i1888_api, {})
assert rt.pick([i1888_api], {}, 3) == []
# 2) 19:51 — agy CLI opened #1912 (agy-done, plus open PR #1912) while cloud API job fails:
#    even ignoring antigravity-running (and even before open_pr_issues refreshes), un-returned agy-done blocks re-queue!
i1888_done_concurrent = iss(1888, 'Fix lysozyme preset', 'antigravity-running', 'agy-done')
assert not rt.is_free(i1888_done_concurrent, ignore_labels=('antigravity-running',))
assert not rt.is_free(iss(1888, 'Fix lysozyme preset', 'agy-done'))
assert not rt.is_free(iss(1888, 'Fix lysozyme preset', 'agy-done', 'for-antigravity'), open_pr_issues={1888})
assert not rt.is_free(iss(1888, 'Fix lysozyme preset', 'agy-done'), open_pr_issues={1888})
# 3) 19:55 — even if queued + ag-returned were present, open_pr_issues={1888} blocks Codex and every other worker
i1888_with_open_pr = iss(1888, 'Fix lysozyme preset', 'agy-done', 'queued', 'ag-returned')
assert not rt.is_free(i1888_with_open_pr, open_pr_issues={1888})
assert not rt.eligible(i1888_with_open_pr, {}, open_pr_issues={1888})
assert rt.pick([i1888_with_open_pr], {}, 3, open_pr_issues={1888}) == []

# Legitimate retry after a closed PR (no open PR, no *-running, explicitly returned via queued / ag-returned / for-*):
assert rt.is_free(iss(300, 'Retry on PC', 'agy-done', 'ag-returned', 'queued'), open_pr_issues=set())
assert rt.is_free(iss(301, 'Retry with Claude', 'agy-done', 'ag-returned', 'for-claude-code'), open_pr_issues=set())
assert rt.is_free(iss(302, 'Requeued after closed PR', 'codex-done', 'queued'), open_pr_issues=set())
assert rt.is_free(iss(303, 'Retry with Codex', 'agy-done', 'for-codex'), open_pr_issues=set())
assert rt.is_free(iss(305, 'Leader routed retry', 'codex-done', 'for-antigravity'), open_pr_issues=set())
assert rt.eligible(iss(300, 'Retry on PC', 'agy-done', 'ag-returned', 'queued'), {}, open_pr_issues=set())
assert [i['number'] for i in rt.pick([iss(300, 'Retry on PC', 'agy-done', 'ag-returned', 'queued')], {}, 1, open_pr_issues=set())] == [300]
# for-coordinator is NOT a worker retry queue label, so *-done + for-coordinator stays non-free
assert not rt.is_free(iss(304, 'Flagged for lead', 'agy-done', 'for-coordinator'), open_pr_issues=set())

# #1919 Steps 1 & 2 integration checks on manager.py (open_pr_issue_nums caching + failure/timeout/stall guards)
import time
import manager as mgr

_saved = (mgr.gh, mgr.gem_api, mgr.label, mgr.post, mgr.log, mgr.issues, mgr.issues_q,
          mgr.has_pr, mgr.CLOUD, mgr.GEMINI_KEY, mgr.DRY, mgr.AG_API_ON_PC, mgr.use, mgr.have_agy)
try:
    pr_scans = []
    label_calls = []
    live_issues = {}
    open_prs_list = []

    def _fake_gh(path, method='GET', body=None, accept='application/vnd.github+json'):
        if 'pulls?state=open' in path:
            pr_scans.append(path)
            return list(open_prs_list)
        if '/issues/' in path and '/comments' not in path and '/events' not in path:
            inum = int(path.split('/issues/')[1].split('/')[0].split('?')[0])
            return live_issues.get(inum, {'number': inum, 'state': 'open', 'labels': []})
        return []

    mgr.gh = _fake_gh
    mgr.label = lambda n, add=(), remove=(): label_calls.append((int(n), tuple(add or ()), tuple(remove or ())))
    mgr.post = lambda *a, **k: None
    mgr.log = lambda *a, **k: None
    mgr.DRY = False
    mgr.GEMINI_KEY = 'stub-key'
    mgr.CLOUD = True
    mgr.AG_API_ON_PC = False
    mgr.use = lambda s, k: True
    mgr.invalidate_open_pr_cache()

    # Pass-cached open_pr_issue_nums matches Closes/Fixes/Resolves in title/body AND issue-(\d+) in head.ref
    open_prs_list[:] = [
        {'number': 1912, 'title': 'Fix preset', 'body': 'Closes #1888.', 'head': {'ref': 'agy/issue-1888'}},
        {'number': 2500, 'title': 'Fixes #2499 in title', 'body': '', 'head': {'ref': 'feat/clean'}},
        {'number': 2501, 'title': 'Branch only', 'body': 'Resolves #2490', 'head': {'ref': 'codex/issue-2480-part1'}},
    ]
    nums1 = mgr.open_pr_issue_nums()
    nums2 = mgr.open_pr_issue_nums()
    assert nums1 == {1888, 2499, 2490, 2480} and nums2 == nums1
    assert len(pr_scans) == 1, f'expected 1 cached scan, got {len(pr_scans)}'
    assert mgr.has_pr(1888) and mgr.has_pr(2480) and not mgr.has_pr(9999)
    assert len(pr_scans) == 1

    # Mid-pagination failure on page 2+ never caches a truncated PR set
    page2_fail = {'on': True}
    page1_prs = [{'number': 5000 + k, 'title': f'PR {k}', 'body': f'Closes #{6000 + k}', 'head': {'ref': f'agy/issue-{6000 + k}'}} for k in range(100)]
    page2_prs = [{'number': 5100, 'title': 'Page 2 PR', 'body': 'Closes #7777', 'head': {'ref': 'agy/issue-7777'}}]
    def _paged_gh(path, method='GET', body=None, accept='application/vnd.github+json'):
        if 'pulls?state=open' in path:
            if 'page=2' in path:
                if page2_fail['on']:
                    raise RuntimeError('transient 502 on page 2')
                return list(page2_prs)
            return list(page1_prs)
        return []
    mgr.gh = _paged_gh
    mgr.invalidate_open_pr_cache()
    partial_nums = mgr.open_pr_issue_nums()
    assert 6000 in partial_nums and 7777 not in partial_nums
    assert mgr._open_pr_cache['nums'] is None, 'truncated pagination result must not be cached'
    page2_fail['on'] = False
    full_nums = mgr.open_pr_issue_nums()
    assert 6000 in full_nums and 7777 in full_nums and mgr._open_pr_cache['nums'] is not None

    # Outage hardening in _requeue_block_reason: falls back to cached PR set and fails closed on total GitHub outage
    def _outage_gh(path, *a, **k):
        raise RuntimeError('GitHub offline')
    mgr.gh = _outage_gh
    mgr._open_pr_cache['nums'] = {1888}
    mgr._open_pr_cache['gh'] = _outage_gh
    assert mgr._requeue_block_reason(1888, 'antigravity-running') == 'open PR'
    assert mgr._requeue_block_reason(4321, 'antigravity-running') == 'GitHub unreachable'

    # Restore _fake_gh and prime open_prs_list cache for subsequent checks
    mgr.gh = _fake_gh
    mgr.invalidate_open_pr_cache()
    pr_scans.clear()
    mgr.open_pr_issue_nums()

    # Step 2: antigravity() failure AND 3h timeout do NOT re-queue when open PR, hand-running, or agy-done owns the issue
    live_issues[1888] = {'number': 1888, 'state': 'open', 'labels': [{'name': 'antigravity-running'}, {'name': 'agy-done'}]}
    live_issues[2470] = {'number': 2470, 'state': 'open', 'labels': [{'name': 'antigravity-running'}, {'name': 'hand-running'}]}
    def _fail_gem(path, method='GET', body=None):
        if path == 'interactions/j-1888':
            return {'status': 'incomplete', 'steps': []}
        if path == 'interactions/j-2470':
            raise RuntimeError('503 timeout')
        raise AssertionError(f'unexpected gem_api: {path}')
    mgr.gem_api = _fail_gem
    mgr.issues = lambda lab: []
    mgr.issues_q = lambda: [iss(1888, 'Fix lysozyme preset', 'queued')]  # open PR #1912 must also block hand-out!
    st = {
        'antigravity': {
            '1888': {'id': 'j-1888', 'title': 'Fix lysozyme preset', 'at': time.time() - 400},
            '2470': {'id': 'j-2470', 'title': 'Hand claimed', 'at': time.time() - 4 * 3600},
        },
        'ag_tried': {},
        'count': {'antigravity': 0},
    }
    label_calls.clear()
    mgr.antigravity(st)
    c1888 = [c for c in label_calls if c[0] == 1888]
    c2470 = [c for c in label_calls if c[0] == 2470]
    assert c1888 == [(1888, (), ('antigravity-running',))], c1888
    assert c2470 == [(2470, (), ('antigravity-running',))], c2470

    # Step 2: antigravity_stall() clears stale for-antigravity on hand-running / open-PR issues,
    #         while re-queuing leader-routed ['codex-done', 'for-antigravity'] when no PR is open!
    mgr.have_agy = lambda s: (False, 'off')
    stalled_hand = {'number': 2502, 'title': 'Hand job', 'updated_at': '2026-11-01T00:00:00Z',
                    'labels': [{'name': 'for-antigravity'}, {'name': 'hand-running'}]}
    stalled_pr = {'number': 1888, 'title': 'PR open', 'updated_at': '2026-11-01T00:00:00Z',
                  'labels': [{'name': 'for-antigravity'}]}
    stalled_retry = {'number': 305, 'title': 'Leader routed retry', 'updated_at': '2026-11-01T00:00:00Z',
                     'labels': [{'name': 'codex-done'}, {'name': 'for-antigravity'}]}
    live_issues[2502] = stalled_hand
    live_issues[305] = stalled_retry
    mgr.issues = lambda lab: [stalled_hand, stalled_pr, stalled_retry] if lab == 'for-antigravity' else []
    label_calls.clear()
    mgr.antigravity_stall({'antigravity': {}, 'ag_off_until': 0})
    assert (2502, (), ('for-antigravity',)) in label_calls, label_calls
    assert (1888, (), ('for-antigravity',)) in label_calls, label_calls
    assert (305, ('queued', 'ag-returned'), ('for-antigravity',)) in label_calls, label_calls
    assert not any(n in (2502, 1888) and 'queued' in add for n, add, _ in label_calls), label_calls

    # Step 1 & 2 on bg_worker (agy + codex), claude_jobs, copilot, and reclaim_cloud_claude:
    _saved_bg = (mgr.agy_exe, mgr.codex_exe, mgr.claim, mgr.ship_worktree)
    try:
        mgr.CLOUD = False
        mgr.agy_exe = lambda: '/usr/bin/true'
        mgr.codex_exe = lambda: '/usr/bin/true'
        claimed = []
        mgr.claim = lambda n, r, s, wait=0: claimed.append((n, r)) and False
        # agy CLI hand-out blocked by antigravity-running + queued (#1888 19:39:59) and by hand-running + for-antigravity (#2502)
        mgr.issues = lambda lab: [iss(2502, 'Hand job', 'for-antigravity', 'hand-running')] if lab == 'for-antigravity' else []
        mgr.issues_q = lambda: [iss(1888, 'Fix lysozyme preset', 'antigravity-running', 'queued')]
        mgr.bg_worker({'ag_tried': {}, 'q_seen': {'1888': 0}, 'count': {'agy': 0}}, 'agy')
        assert claimed == [], claimed
        # codex hand-out blocked by open PR #1912 even with queued + ag-returned + agy-done (#1888 19:55)
        mgr.issues = lambda lab: []
        mgr.issues_q = lambda: [iss(1888, 'Fix lysozyme preset', 'agy-done', 'queued', 'ag-returned')]
        mgr.bg_worker({'codex_tried': {}, 'q_seen': {'1888': 0}, 'count': {'codex_jobs': 0}}, 'codex')
        assert claimed == [], claimed
        # bg_worker failure handler strips running label without adding queued when open PR or hand-running owns the issue
        class _DeadProc:
            pid = 999999
            def poll(self): return 1
        class _DummyLog:
            def close(self): pass
        import tempfile
        from pathlib import Path
        mgr.ship_worktree = lambda *a, **k: (_ for _ in ()).throw(RuntimeError('worker crashed'))
        tmp_wt = Path(tempfile.mkdtemp())
        mgr._bg['codex'][2470] = {'proc': _DeadProc(), 'wt': tmp_wt, 't': time.time() - 60, 'src': 'queued', 'title': 'Hand claimed', 'log': _DummyLog()}
        label_calls.clear()
        mgr.bg_worker({'codex_tried': {}, 'count': {'codex_jobs': 0}}, 'codex')
        assert label_calls == [(2470, (), ('codex-running',))], label_calls
        # claude_jobs hand-out blocked by open PR or hand-running
        mgr.issues = lambda lab: [iss(1888, 'Open PR', 'for-claude-code'), iss(2470, 'Hand', 'for-claude-code', 'hand-running')] if lab == 'for-claude-code' else []
        mgr.claude_jobs({'count': {'claude_jobs': 0}})
        assert claimed == [], claimed
    finally:
        (mgr.agy_exe, mgr.codex_exe, mgr.claim, mgr.ship_worktree) = _saved_bg
        mgr._bg['codex'].clear()
finally:
    (mgr.gh, mgr.gem_api, mgr.label, mgr.post, mgr.log, mgr.issues, mgr.issues_q,
     mgr.has_pr, mgr.CLOUD, mgr.GEMINI_KEY, mgr.DRY, mgr.AG_API_ON_PC, mgr.use, mgr.have_agy) = _saved
    mgr.invalidate_open_pr_cache()

print('test_routing: all asserts passed')
