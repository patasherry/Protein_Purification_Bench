#!/usr/bin/env node
'use strict';

/*
 * tools/changelog.js — zero-dependency CHANGELOG.md generator (#1805).
 *
 * Modes:
 *   node tools/changelog.js --write              Fetch merged PRs + APP_VERSION commits and write CHANGELOG.md
 *   node tools/changelog.js --check              Verify CHANGELOG.md structure (or exact match with --fixture)
 *   node tools/changelog.js --fixture <path>     Render deterministic markdown from offline JSON fixture
 *                                                (stdout by default, or --out <file> / --write / --check)
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const DEFAULT_OUT = path.join(ROOT, 'CHANGELOG.md');
const DEFAULT_REPO = process.env.GITHUB_REPOSITORY || 'patasherry/Protein_Purification_Bench';

const HISTORICAL_REPORTED = [
  { number: 29, date: '2026-10-23', mergedAt: '2026-10-23T00:00:29Z', title: 'Stopped pool volume at the last fraction instead of the run end (changed scientific values)' },
  { number: 28, date: '2026-10-23', mergedAt: '2026-10-23T00:00:28Z', title: 'Refined SEC peak finding, summary export, gel and panel layout (changed scientific values)' },
  { number: 26, date: '2026-10-23', mergedAt: '2026-10-23T00:00:26Z', title: 'Fixed UV area flow calculation and flagged missing 2 mm UV path in methods (changed scientific values)' },
  { number: 22, date: '2026-10-23', mergedAt: '2026-10-23T00:00:22Z', title: 'Counted SEC elution volumes from the point of injection (changed scientific values)' },
];

const EARLY_HISTORY = [
  '## Early history (PRs #1–#69, 2026-10-22 to 2026-10-23)',
  '',
  '### Science',
  '- #21 Ignored ladder marks with zero or missing size when labelling bands',
  '- #22 Counted SEC elution volumes from the point of injection (changed scientific values)',
  '- #25 Added NanoDrop A280 coefficient to the methods text',
  '- #26 Fixed UV area flow calculation and flagged missing 2 mm UV path in methods (changed scientific values)',
  '- #28 Refined SEC peak finding, summary export, gel and panel layout (changed scientific values)',
  '- #29 Stopped pool volume at the last fraction instead of the run end (changed scientific values)',
  '',
  '### Fixes',
  '- #41 Audited on-screen messages for clarity and missing notifications',
  '- #45 Fixed a test harness timeout when adding a second Concentrated step',
  '',
  '### Tests',
  '- #4 Added Playwright test suites using synthetic data',
  '- #18 Configured test suites to run on pull requests',
  '- #43 Added a test suite for all file exports',
  '- #47 Added a test suite for GenBank parsing edge cases',
  '- #65 Added a test for saving and reloading projects in browser storage',
  '- #67 Added tests for importing older and partial project files',
  '- #69 Allowed test PRs to update the workflow matrix automatically',
  '',
  '### Project setup',
  '- #1 Documented app features and constraints in README',
  '- #2 Added GitHub workflow for Claude Code',
  '- #3 Added AGENTS.md rules and updated README dependencies',
  '- #44 Brought README and AGENTS.md up to date',
  '- #66 Created CODEMAP.md to help agents navigate the HTML file',
  '- #68 Added a rule-based GitHub Actions supervisor for agents',
].join('\n');

function parseArgs(argv) {
  const opts = { write: false, check: false, fixture: null, out: null, repo: DEFAULT_REPO };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--write') opts.write = true;
    else if (a === '--check') opts.check = true;
    else if (a === '--fixture') {
      if (i + 1 >= argv.length) throw new Error('--fixture requires a path');
      opts.fixture = argv[++i];
    } else if (a.startsWith('--fixture=')) {
      opts.fixture = a.slice('--fixture='.length);
    } else if (a === '--out') {
      if (i + 1 >= argv.length) throw new Error('--out requires a path');
      opts.out = argv[++i];
    } else if (a.startsWith('--out=')) {
      opts.out = a.slice('--out='.length);
    } else if (a === '--repo') {
      if (i + 1 >= argv.length) throw new Error('--repo requires owner/name');
      opts.repo = argv[++i];
    } else if (a.startsWith('--repo=')) {
      opts.repo = a.slice('--repo='.length);
    } else if (a === '-h' || a === '--help') {
      opts.help = true;
    } else {
      throw new Error(`Unknown argument: ${a}`);
    }
  }
  return opts;
}

async function graphqlFetch(query, variables, token) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/vnd.github+json',
      'User-Agent': 'protein-purification-bench-changelog',
    },
    body: JSON.stringify({ query, variables }),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${txt.slice(0, 200)}`);
  }
  return res.json();
}

function buildGhGraphqlArgs(query, variables) {
  const args = ['api', 'graphql', '-f', `query=${query}`];
  for (const [k, v] of Object.entries(variables || {})) {
    if (v !== null && v !== undefined) {
      args.push(typeof v === 'string' ? '-f' : '-F', `${k}=${v}`);
    }
  }
  return args;
}

function graphqlGhCli(query, variables) {
  const args = buildGhGraphqlArgs(query, variables);
  const raw = execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return JSON.parse(raw);
}

async function graphql(query, variables) {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
  const preferFetch = process.env.GITHUB_ACTIONS === 'true' && Boolean(token);
  if (preferFetch) {
    try {
      return await graphqlFetch(query, variables, token);
    } catch (err) {
      try {
        return graphqlGhCli(query, variables);
      } catch (_) {
        throw err;
      }
    }
  }
  try {
    return graphqlGhCli(query, variables);
  } catch (ghErr) {
    if (!token) throw ghErr;
    return await graphqlFetch(query, variables, token);
  }
}

const PR_QUERY = `
query($owner: String!, $name: String!, $cursor: String) {
  repository(owner: $owner, name: $name) {
    pullRequests(states: MERGED, first: 100, after: $cursor, orderBy: {field: CREATED_AT, direction: ASC}) {
      pageInfo { hasNextPage endCursor }
      nodes {
        number
        title
        mergedAt
        mergeCommit { oid }
        labels(first: 20) { nodes { name } }
        closingIssuesReferences(first: 10) {
          nodes { number labels(first: 20) { nodes { name } } }
        }
      }
    }
  }
}`;

async function fetchMergedPRs(repoSlug, gqlFn = graphql) {
  const [owner, name] = repoSlug.split('/');
  if (!owner || !name) throw new Error(`Invalid repo slug: ${repoSlug}`);
  let cursor = null;
  const prs = [];
  while (true) {
    const payload = await gqlFn(PR_QUERY, { owner, name, cursor });
    if (!payload || (Array.isArray(payload.errors) && payload.errors.length > 0)) {
      const firstErr = payload && Array.isArray(payload.errors) ? JSON.stringify(payload.errors[0]) : 'empty response';
      throw new Error(`GraphQL error: ${firstErr}`);
    }
    const conn = payload.data && payload.data.repository && payload.data.repository.pullRequests;
    if (!conn) throw new Error('Missing repository.pullRequests in GraphQL response');
    for (const n of conn.nodes || []) {
      if (n && n.number && n.mergedAt) prs.push(n);
    }
    if (!conn.pageInfo || !conn.pageInfo.hasNextPage) break;
    cursor = conn.pageInfo.endCursor;
  }
  return prs;
}

function parseAppVersionGitLog(rawLog, oidToPr) {
  const entries = [];
  let cur = null;
  let prevVer = null;
  const flush = () => {
    if (!cur || !cur.version) return;
    // Ignore parentless shallow-graft boundary commits dated after 2026-11-28 (when APP_VERSION was introduced in #1875).
    if (!cur.parents && cur.date > '2026-11-28') return;
    if (cur.version === prevVer) return;
    prevVer = cur.version;
    let pr = (oidToPr && oidToPr.get(cur.sha)) || null;
    if (!pr) {
      const tail = cur.subject.match(/\(#(\d+)\)\s*$/);
      if (tail) pr = Number(tail[1]);
      else {
        const any = cur.subject.match(/#(\d+)/);
        if (any) pr = Number(any[1]);
      }
    }
    entries.push({
      pr,
      sha: cur.sha,
      date: cur.date,
      version: cur.version,
      title: cur.subject,
    });
  };
  for (const line of rawLog.split('\n')) {
    if (line.startsWith('COMMIT|')) {
      flush();
      const p1 = line.indexOf('|', 7);
      const p2 = p1 > 7 ? line.indexOf('|', p1 + 1) : -1;
      const p3 = p2 >= 0 ? line.indexOf('|', p2 + 1) : -1;
      if (p1 > 7 && p2 > p1 && p3 > p2) {
        cur = {
          sha: line.slice(7, p1),
          parents: line.slice(p1 + 1, p2).trim(),
          date: line.slice(p2 + 1, p3),
          subject: line.slice(p3 + 1),
          version: null,
        };
      } else {
        cur = null;
      }
    } else if (cur && line.startsWith('+') && !line.startsWith('+++')) {
      const m = line.match(/^\+\s*const\s+APP_VERSION\s*=\s*['"]([0-9]{4}\.[0-9]{2}\.[0-9]{2})['"]/);
      if (m) cur.version = m[1];
    }
  }
  flush();
  return entries;
}

function scanAppVersions(repoSlug, prs) {
  const oidToPr = new Map();
  for (const p of prs || []) {
    const oid = p && p.mergeCommit && (typeof p.mergeCommit === 'string' ? p.mergeCommit : p.mergeCommit.oid);
    if (oid && p.number) oidToPr.set(oid, Number(p.number));
  }
  const logArgs = [
    'log',
    '--first-parent',
    '--reverse',
    '--since=2026-11-27',
    '--format=COMMIT|%H|%P|%cs|%s',
    '-G',
    'const APP_VERSION\\s*=',
    '-p',
    '--',
    'protein-purification-bench.html',
  ];
  let isShallow = false;
  try {
    isShallow = execFileSync('git', ['rev-parse', '--is-shallow-repository'], { cwd: ROOT, encoding: 'utf8' }).trim() === 'true';
  } catch (_) {
    return [];
  }
  if (isShallow) {
    let oldest = '';
    try {
      oldest = execFileSync('git', ['log', '--reverse', '--format=%cs', '-n', '1'], { cwd: ROOT, encoding: 'utf8' }).trim();
    } catch (_) {}
    if (!oldest || oldest > '2026-11-27') {
      const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ppb-changelog-'));
      try {
        execFileSync(
          'git',
          ['clone', '-q', '--bare', '--shallow-since=2026-11-27', `https://github.com/${repoSlug}.git`, tmpDir],
          { stdio: 'pipe', timeout: 60000 }
        );
        const out = execFileSync('git', [`--git-dir=${tmpDir}`, ...logArgs], {
          encoding: 'utf8',
          maxBuffer: 64 * 1024 * 1024,
        });
        return parseAppVersionGitLog(out, oidToPr);
      } catch (_) {
        // Fall back to whatever history is available in ROOT.
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    }
  }
  try {
    const out = execFileSync('git', logArgs, { cwd: ROOT, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    return parseAppVersionGitLog(out, oidToPr);
  } catch (_) {
    return [];
  }
}

function addLabelList(set, raw) {
  if (!raw) return;
  const arr = Array.isArray(raw) ? raw : Array.isArray(raw.nodes) ? raw.nodes : [];
  for (const item of arr) {
    if (typeof item === 'string' && item.trim()) set.add(item.trim().toLowerCase());
    else if (item && typeof item.name === 'string' && item.name.trim()) set.add(item.name.trim().toLowerCase());
  }
}

function collectLabels(pr) {
  const set = new Set();
  addLabelList(set, pr.labels);
  addLabelList(set, pr.issueLabels);
  const refs = pr.closingIssuesReferences;
  const nodes = Array.isArray(refs) ? refs : refs && Array.isArray(refs.nodes) ? refs.nodes : [];
  for (const issue of nodes) {
    if (issue) addLabelList(set, issue.labels);
  }
  return set;
}

function cleanTitle(rawTitle, prNumber) {
  let t = String(rawTitle || '').replace(/\s+/g, ' ').trim();
  if (prNumber) {
    const suffix = `(#${prNumber})`;
    if (t.endsWith(suffix)) t = t.slice(0, -suffix.length).trim();
  }
  return t;
}

function classifyTag(labels, title, hasAppVer) {
  if (
    hasAppVer ||
    labels.has('reported-numbers') ||
    labels.has('needs-owner') ||
    labels.has('audit:science') ||
    labels.has('from-science') ||
    labels.has('for-claude-first')
  ) {
    return '[science]';
  }
  if (
    labels.has('audit:ux-docs') ||
    labels.has('from-ux-test') ||
    labels.has('ux-report') ||
    labels.has('accessibility') ||
    labels.has('documentation') ||
    /^(docs|readme|tutorial)\b/i.test(title)
  ) {
    return '[ux/docs]';
  }
  if (
    labels.has('audit:tests-ci') ||
    labels.has('audit:automation') ||
    labels.has('github_actions') ||
    labels.has('dependencies') ||
    /^(tests?|ci|workflow|automation)\b/i.test(title)
  ) {
    return '[tests/ci]';
  }
  return '[code]';
}

function isoWeekMonday(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = (dt.getUTCDay() + 6) % 7; // Monday = 0 .. Sunday = 6
  dt.setUTCDate(dt.getUTCDate() - dow);
  return dt.toISOString().slice(0, 10);
}

function normalizeAppVersions(rawAppVersions, oidToPr) {
  const prVer = new Map();
  const standalone = [];
  if (!rawAppVersions) return { prVer, standalone };
  if ( !Array.isArray(rawAppVersions) && typeof rawAppVersions === 'object') {
    for (const [k, v] of Object.entries(rawAppVersions)) {
      const n = Number(k);
      if (Number.isFinite(n) && v) prVer.set(n, String(v));
    }
    return { prVer, standalone };
  }
  for (const item of rawAppVersions) {
    if (!item || !item.version) continue;
    const ver = String(item.version).trim();
    let pr = item.pr ? Number(item.pr) : item.number ? Number(item.number) : null;
    if (!pr && item.sha && oidToPr.has(item.sha)) pr = oidToPr.get(item.sha);
    if (pr) {
      const prev = prVer.get(pr);
      if (!prev || ver > prev) prVer.set(pr, ver);
      standalone.push({ pr, version: ver, date: item.date || null, title: item.title || '' });
    } else {
      standalone.push({ pr: null, version: ver, date: item.date || null, title: item.title || '', sha: item.sha || '' });
    }
  }
  return { prVer, standalone };
}

function buildChangelog(input) {
  const rawPrs = Array.isArray(input && input.prs) ? input.prs : [];
  const byNumber = new Map();
  const oidToPr = new Map();
  for (const p of rawPrs) {
    if (!p || !p.number || !p.mergedAt) continue;
    const num = Number(p.number);
    if (!Number.isFinite(num) || num <= 0) continue;
    byNumber.set(num, p);
    const oid = p.mergeCommit && (typeof p.mergeCommit === 'string' ? p.mergeCommit : p.mergeCommit.oid);
    if (oid) oidToPr.set(oid, num);
  }

  const { prVer, standalone } = normalizeAppVersions(input && input.appVersions, oidToPr);
  const historicalNums = new Set(HISTORICAL_REPORTED.map((h) => h.number));

  const reported = [];
  const seenReportedPrs = new Set();

  for (const [num, p] of byNumber.entries()) {
    const mergedAt = String(p.mergedAt);
    const date = mergedAt.slice(0, 10);
    const title = cleanTitle(p.title, num);
    const labels = collectLabels(p);
    let ver = prVer.get(num) || (p.appVersion ? String(p.appVersion).trim() : null);
    if (!ver) {
      const tm = title.match(/\bAPP_VERSION\s*(?:to|=)\s*([0-9]{4}\.[0-9]{2}\.[0-9]{2})\b/i);
      if (tm) ver = tm[1];
    }
    if (historicalNums.has(num)) continue; // handled below with historical note
    if (labels.has('reported-numbers') || labels.has('needs-owner') || Boolean(ver)) {
      seenReportedPrs.add(num);
      reported.push({
        number: num,
        date,
        mergedAt,
        version: ver || null,
        title,
      });
    }
  }

  for (const item of standalone) {
    if (item.pr && (byNumber.has(item.pr) || seenReportedPrs.has(item.pr))) continue;
    if (item.pr) seenReportedPrs.add(item.pr);
    const date = (item.date || item.version.replace(/\./g, '-')).slice(0, 10);
    reported.push({
      number: item.pr || 0,
      date,
      mergedAt: `${date}T00:00:00Z`,
      version: item.version,
      title: cleanTitle(item.title || `Set APP_VERSION to ${item.version}`, item.pr),
    });
  }

  for (const h of HISTORICAL_REPORTED) {
    const live = byNumber.get(h.number);
    const date = live ? String(live.mergedAt).slice(0, 10) : h.date;
    const mergedAt = live ? String(live.mergedAt) : h.mergedAt;
    reported.push({
      number: h.number,
      date,
      mergedAt,
      version: prVer.get(h.number) || null,
      title: h.title,
    });
  }

  reported.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    if (a.mergedAt !== b.mergedAt) return a.mergedAt < b.mergedAt ? 1 : -1;
    if (a.number !== b.number) return b.number - a.number;
    return String(b.version || '').localeCompare(String(a.version || ''));
  });

  const weeks = new Map();
  for (const [num, p] of byNumber.entries()) {
    if (num <= 69) continue;
    const mergedAt = String(p.mergedAt);
    const date = mergedAt.slice(0, 10);
    const title = cleanTitle(p.title, num);
    const labels = collectLabels(p);
    const hasVer = seenReportedPrs.has(num) || prVer.has(num) || Boolean(p.appVersion);
    const tag = classifyTag(labels, title, hasVer);
    const week = isoWeekMonday(date);
    if (!weeks.has(week)) weeks.set(week, []);
    weeks.get(week).push({ number: num, date, mergedAt, title, tag });
  }

  const sortedWeeks = [...weeks.keys()].sort((a, b) => (a < b ? 1 : a > b ? -1 : 0));
  for (const w of sortedWeeks) {
    weeks.get(w).sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      if (a.mergedAt !== b.mergedAt) return a.mergedAt < b.mergedAt ? 1 : -1;
      return b.number - a.number;
    });
  }

  const lines = [
    '# Changelog',
    '',
    'This file is generated daily by `tools/changelog.js` from merged pull requests. Changes that affect reported scientific numbers are listed first so you can compare a project\'s saved `appVersion` (`APP_VERSION` on Home) against when a calculation or figure number changed.',
    '',
    '## Reported numbers changed',
    '',
  ];

  for (const r of reported) {
    const verPart = r.version ? ` (\`APP_VERSION ${r.version}\`)` : '';
    const refPart = r.number ? `PR #${r.number}${verPart}` : `\`APP_VERSION ${r.version}\``;
    lines.push(`- **${r.date}** · ${refPart} — ${r.title}`);
  }

  lines.push('', '## Merged pull requests by week', '');
  if (sortedWeeks.length === 0) {
    lines.push('_No merged pull requests after #69 in dataset._', '');
  } else {
    for (const w of sortedWeeks) {
      lines.push(`### Week of ${w}`, '');
      for (const item of weeks.get(w)) {
        lines.push(`- ${item.date} · #${item.number} — ${item.title} ${item.tag}`);
      }
      lines.push('');
    }
  }

  lines.push(EARLY_HISTORY, '');
  return lines.join('\n');
}

function validateChangelog(md) {
  if (typeof md !== 'string' || !md.trim()) return { ok: false, reason: 'CHANGELOG is empty' };
  if (!md.endsWith('\n')) return { ok: false, reason: 'CHANGELOG must end with a newline' };
  const headings = [
    '# Changelog',
    '## Reported numbers changed',
    '## Merged pull requests by week',
    '## Early history (PRs #1–#69, 2026-10-22 to 2026-10-23)',
  ];
  let lastIdx = -1;
  for (const h of headings) {
    const idx = md.indexOf(h);
    if (idx === -1) return { ok: false, reason: `Missing heading: ${h}` };
    if (idx <= lastIdx) return { ok: false, reason: `Heading out of order: ${h}` };
    lastIdx = idx;
  }
  const repStart = md.indexOf('## Reported numbers changed');
  const weekStart = md.indexOf('## Merged pull requests by week');
  const earlyStart = md.indexOf('## Early history (PRs #1–#69, 2026-10-22 to 2026-10-23)');
  const repBody = md.slice(repStart, weekStart);
  if (!/- \*\*\d{4}-\d{2}-\d{2}\*\* · /.test(repBody)) {
    return { ok: false, reason: 'Reported numbers changed section has no dated entries' };
  }
  const earlyBody = md.slice(earlyStart);
  for (const needle of ['- #1 ', '- #21 ', '- #22 ', '- #29 ', '- #69 ']) {
    if (!earlyBody.includes(needle)) {
      return { ok: false, reason: `Early history missing entry ${needle.trim()}` };
    }
  }
  return { ok: true };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(
      'Usage: node tools/changelog.js [--write] [--check] [--fixture <path.json>] [--out <file>]\n'
    );
    return;
  }

  const targetFile = opts.out ? path.resolve(opts.out) : DEFAULT_OUT;

  if (opts.check && !opts.fixture && !opts.write) {
    if (!fs.existsSync(targetFile)) {
      process.stderr.write(`CHANGELOG check failed: ${targetFile} does not exist\n`);
      process.exit(1);
    }
    const existing = fs.readFileSync(targetFile, 'utf8');
    const res = validateChangelog(existing);
    if (!res.ok) {
      process.stderr.write(`CHANGELOG check failed: ${res.reason}\n`);
      process.exit(1);
    }
    return;
  }

  let data;
  if (opts.fixture) {
    data = JSON.parse(fs.readFileSync(path.resolve(opts.fixture), 'utf8'));
  } else {
    const prs = await fetchMergedPRs(opts.repo);
    const appVersions = scanAppVersions(opts.repo, prs);
    data = { prs, appVersions };
  }

  const md = buildChangelog(data);
  const valid = validateChangelog(md);
  if (!valid.ok) {
    process.stderr.write(`Generated CHANGELOG invalid: ${valid.reason}\n`);
    process.exit(1);
  }

  if (opts.write) {
    fs.writeFileSync(targetFile, md, 'utf8');
  }

  if (opts.check) {
    if (!fs.existsSync(targetFile)) {
      process.stderr.write(`CHANGELOG check failed: ${targetFile} does not exist\n`);
      process.exit(1);
    }
    const onDisk = fs.readFileSync(targetFile, 'utf8');
    if (onDisk !== md) {
      process.stderr.write(`CHANGELOG check failed: ${targetFile} differs from expected output\n`);
      process.exit(1);
    }
    return;
  }

  if (!opts.write) {
    if (opts.out) fs.writeFileSync(targetFile, md, 'utf8');
    else process.stdout.write(md);
  }
}

if (require.main === module) {
  main().catch((err) => {
    process.stderr.write(`${err && err.message ? err.message : String(err)}\n`);
    process.exit(1);
  });
}

module.exports = {
  buildChangelog,
  validateChangelog,
  isoWeekMonday,
  classifyTag,
  parseAppVersionGitLog,
  fetchMergedPRs,
  buildGhGraphqlArgs,
};
