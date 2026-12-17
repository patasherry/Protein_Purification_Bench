"""Which queued issues go to Antigravity. Pure functions, no network, no config: tested by test_routing.py.

is_light was mirrored from the Jules leader's LIGHT regex. Jules was removed on 2026-11-12, so nothing mirrors it now."""
import re

LIGHT_RE = re.compile(r'^(tests?|audit|docs?)\b|^add (a |one )?(failing |ui[- ]level )?(tests?|checks?)\b|^(prove|verify|confirm)\b|\b(\d+|test)_[a-z0-9_]+\b|\b(window\.__(?:HFB|PPB)|test (suite|report)|compare\.js|failures\.js)\b', re.I)
MAX_TRIES = 2  # Antigravity attempts per issue before it returns to the queue


def is_light(title):
    t = title or ''
    if re.match(r'^bug\b', t, re.I):
        return False
    return bool(LIGHT_RE.search(t))


def kind(title):
    return 'light' if is_light(title) else 'app-changing'


def tries(v):
    """Attempts recorded in ag_tried. Older state stored a timestamp (a float) for one failed attempt."""
    if v is None:
        return 0
    return 1 if isinstance(v, float) or v > 1000 else int(v)


def names(issue):
    return {l['name'] if isinstance(l, dict) else l for l in issue.get('labels', [])}


HOLD_LABELS = {'needs-plan', 'parked', 'needs-previous', 'owner-declined'}
RUNNING_SUFFIX = '-running'
HAND_LABEL = 'hand-running'
DONE_SUFFIX = '-done'
ALL_RUNNING = {
    'jules-running', 'antigravity-running', 'agy-running', 'codex-running',
    'openclaw-running', 'copilot-running', 'claude-code-running', 'claude-cloud-running',
}
ALL_DONE = {
    'jules-done', 'antigravity-done', 'agy-done', 'codex-done',
    'openclaw-done', 'copilot-done', 'claude-code-done', 'claude-cloud-done',
}
RETURN_LABELS = {
    'queued', 'ag-returned', 'for-antigravity',
    'for-codex', 'for-claude-code', 'for-claude-cloud', 'for-claude-first', 'for-copilot', 'for-openclaw',
}


def is_held(issue):
    """True when an issue carries needs-plan, parked, needs-previous, owner-declined, or unapproved needs-owner."""
    lab = names(issue)
    if lab & HOLD_LABELS:
        return True
    return 'needs-owner' in lab and 'owner-approved' not in lab


def is_free(issue, open_pr_issues=(), ignore_labels=()):
    """True when an issue is not held, has no open PR targeting it, and carries no active running or un-returned done label."""
    if 'pull_request' in issue or is_held(issue):
        return False
    open_prs = open_pr_issues if isinstance(open_pr_issues, (set, frozenset, dict)) else set(open_pr_issues or ())
    num = int(issue['number'])
    if open_prs and (num in open_prs or str(num) in open_prs):
        return False
    if isinstance(ignore_labels, str):
        ignored = {ignore_labels}
    else:
        ignored = ignore_labels if isinstance(ignore_labels, (set, frozenset)) else set(ignore_labels or ())
    lab = names(issue) - ignored
    if HAND_LABEL in lab or (lab & ALL_RUNNING) or any(l.endswith(RUNNING_SUFFIX) for l in lab):
        return False
    has_done = bool(lab & ALL_DONE) or any(l.endswith(DONE_SUFFIX) for l in lab)
    if has_done and not (lab & RETURN_LABELS):
        return False
    return True


def eligible(issue, tried, max_tries=MAX_TRIES, open_pr_issues=()):
    """Not tried max_tries times already, and free to claim (not held, no open PR, no active worker or un-returned done label). from-patrick is allowed."""
    if tries(tried.get(str(issue['number']))) >= max_tries:
        return False
    return is_free(issue, open_pr_issues=open_pr_issues)


def changes_existing_check(err_or_probs):
    """True when a gate failure or problem list is because the change deletes, changes or comments out an existing test check.
    Workers are forbidden from changing existing checks, so retrying burns quota on a job only the lead or owner can settle."""
    items = err_or_probs if isinstance(err_or_probs, (list, tuple, set)) else [str(err_or_probs or '')]
    return any('deletes or changes' in str(x) and 'existing check' in str(x) or 'comments out existing tests' in str(x) for x in items)


REQ_START_RE = re.compile(
    r'^\s*(?:[-*•]|\d+[.)])?\s*(?:please\s+)?'
    r'(?:update|remove|add|replace|change|make|implement|create|keep|save|restore|preserve|default|when\s+switched|'
    r'when\s+on|when\s+off|hide|show|reveal|enable|disable|require|do\s+not|don\'t|rename|move|fix|support|allow|ensure|'
    r'set|use|drop|clear|prevent|provide|avoid|reconnect)\b',
    re.I
)
DISCUSS_Q_RE = re.compile(
    r'\b(?:what\s+should|how\s+should|should\s+we|which\s+is\s+better|trade-?offs?|pros\s+and\s+cons|thoughts\s+on|what\s+do\s+you\s+think|options\s+for|review\s+this|brainstorm)\b',
    re.I
)


def is_request_spec(text):
    """True when a 'Discuss: ...' text is written as instructions/spec ('do this') rather than an open question for the board ('what should we do').
    A quoted UI confirmation prompt inside a multi-line specification (for example 'Remove cloning from this workflow?') does not turn a spec into a question."""
    lines = [l.strip() for l in (text or '').strip().splitlines() if l.strip()]
    if not lines:
        return False
    first = lines[0]
    if '?' in first or DISCUSS_Q_RE.search(first):
        return False
    imp = sum(1 for l in lines if REQ_START_RE.match(l))
    q_lines = sum(1 for l in lines if l.endswith('?'))
    if re.search(r'\bas\s+follows\s*:\s*$', first, re.I) and len(lines) >= 2:
        return True
    if DISCUSS_Q_RE.search(text or '') and imp < 6:
        return False
    if imp >= 3 and imp > q_lines * 2:
        return True
    if len(lines) >= 4 and imp / len(lines) >= 0.5 and q_lines == 0:
        return True
    return False


def pick(queue, tried, limit, max_tries=MAX_TRIES, open_pr_issues=()):
    """Up to `limit` issues to hand over: the newest app-changing ones first. Only if none are app-changing, the newest light ones, so the worker never idles."""
    ok = [i for i in queue if eligible(i, tried, max_tries, open_pr_issues=open_pr_issues)]
    hard = [i for i in ok if not is_light(i.get('title'))]
    pool = hard or ok
    return sorted(pool, key=lambda i: i['number'], reverse=True)[:max(0, limit)]


def prefer_unlocked(waiting, busy_secs, secs_of):
    """Keep waiting items in priority order, but put items whose app sections do not overlap `busy_secs` ahead of overlapping ones."""
    if not busy_secs or len(waiting) <= 1:
        return list(waiting)
    free, locked = [], []
    for item in waiting:
        iss = item[0] if isinstance(item, tuple) else item
        (locked if (secs_of(iss) & busy_secs) else free).append(item)
    return free + locked
