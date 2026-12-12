"""The board's map (docs/BOARD_MAP.md) and homework helpers in boardmap.py."""
import sys
from pathlib import Path
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import boardmap as bm
ROOT = HERE.parents[1]
bad = []
def check(name, ok, info=''):
    print(('ok   ' if ok else 'FAIL ') + name + (f'  ({info})' if not ok and info else ''))
    if not ok:
        bad.append(name)

doms = bm.parse_map((ROOT / 'docs' / 'BOARD_MAP.md').read_text(encoding='utf-8'))
rows = bm.codemap_rows((ROOT / 'docs' / 'CODEMAP.md').read_text(encoding='utf-8'))
app = (ROOT / 'protein-purification-bench.html').read_text(encoding='utf-8', errors='replace')
check('the map has at least 8 domains', len(doms) >= 8, len(doms))
missing = [(d['name'], c) for d in doms for c in d['code'] if c not in rows]
check('every Code section in the map is a section of docs/CODEMAP.md', not missing, missing)
check('every domain names some code', all(d['code'] for d in doms), [d['name'] for d in doms if not d['code']])
suites = {p.stem for p in (ROOT / 'tests' / 'suites').glob('*.js')}
named = {t.strip() for d in doms for l in d['body'].splitlines() if l.strip('- ').lower().startswith('tests:') for t in l.split(':', 1)[1].split(',')}
check('every suite the map names exists', named <= suites, sorted(named - suites))
# Every app section belongs to a domain of the map, or the board never reads its code. Sections that had no domain on 2026-12-11 are
# listed here, frozen: remove a name once the map's Code line names it, never add one. The four `upstream steps` sections split out
# of one were left off the map (review of 2026-12-11).
UNMAPPED_SECTIONS_OK = {'helpers', 'parsing: ÄKTA / UNICORN', 'runs: windows and fractions', 'figure: zoom inset',
    'auto crop: find the stained lanes, their spacing, and the top and bottom of the bands',
    'upstream steps: construct, expression and lysis, drawn before the first column', 'upstream steps: GenBank and the construct model',
    'upstream steps: figure text and step glyphs', 'upstream steps: panels for Concentrated, growth curves and the construct schematic', 'figures',
    'editing the workflow figure in place: click a panel for its title, arrow note, width and gel size', 'NanoDrop: file recognition, parsing, readings and figure',
    'More options inside each section (open or closed remembered), and the settings search',
    'quick fill: standard biochemistry procedures, one click per step; every field stays editable', 'example data'}
import re as _re
sections = [x.strip() for x in _re.findall(r'/\*\s*----------\s*(.*?)\s*----------\s*\*/', app)]
on_map = {c for d in doms for c in d['code']}
loose = [x for x in sections if x not in on_map and x not in UNMAPPED_SECTIONS_OK]
check('every app section added since 2026-12-11 is named on a Code line of docs/BOARD_MAP.md', not loose, loose)
check('no em dashes or semicolons in the map', '—' not in (ROOT / 'docs' / 'BOARD_MAP.md').read_text(encoding='utf-8') and ';' not in (ROOT / 'docs' / 'BOARD_MAP.md').read_text(encoding='utf-8'))

seen = {}
first = bm.pick_domain(doms, seen)['name']
seen[first] = 100
second = bm.pick_domain(doms, seen)['name']
check('a fresh board starts at the first domain and moves on', first == doms[0]['name'] and second == doms[1]['name'], (first, second))
seen = {d['name']: 100 + i for i, d in enumerate(doms)}
seen[doms[3]['name']] = 1
check('the domain looked at least recently comes next', bm.pick_domain(doms, seen)['name'] == doms[3]['name'])

code = bm.domain_code(doms[0], app, rows)
check('domain code carries each section, capped', all(f'section `{c}`' in code for c in doms[0]['code'] if c in rows) and len(code) <= 7400, len(code))

hw = bm.clean_homework([
    {'to': 'Gemini', 'by': 'the local AI', 'domain': 'gels and densitometry', 'question': 'How does Image Lab subtract background?', 'search': 'densitometry background; subtraction'},
    {'to': 'Gemini', 'by': 'the local AI', 'domain': '', 'question': 'A second one for Gemini'},
    {'to': 'Nobody', 'by': 'Gemini', 'question': 'An adviser that does not exist'},
    {'to': 'the local AI', 'by': 'the local AI', 'domain': 'nonsense', 'question': 'Old question'},
    {'to': 'the local AI', 'by': 'the local AI', 'domain': 'Figures: HPLC overlay, run chart and the workflow figure', 'question': 'What minimum font size do journals require?'}],
    ['the local AI', 'Gemini'], [d['name'] for d in doms] + ['Gels and densitometry'], earlier=['old question'])
check('homework: one per adviser, real advisers only, no repeats', [h['to'] for h in hw] == ['Gemini', 'the local AI'], hw)
check('homework: nobody sets their own', all(h['by'] != h['to'] for h in hw), hw)
check('homework: domains matched without regard to case, search words cleaned', hw[0]['domain'] == 'Gels and densitometry' and ';' not in hw[0]['search'], hw[0])
check('sources text says when there is nothing', bm.sources_text([], '') == '(no sources found)')
check('pubmed with no words asks nothing', bm.pubmed('') == [])
kw = bm.keywords('How do published size exclusion chromatography reporting standards specify the acceptable R-squared threshold for a calibration curve?')
check('keywords from a question drop common words and keep the subject', 'chromatography' in kw and 'calibration' in kw and ' the ' not in f' {kw} ' and len(kw.split()) <= 6, kw)
hw2 = bm.clean_homework([{'to': 'Local AI', 'by': 'gemini', 'question': 'Q one'}, {'to': 'Gemini', 'by': 'the Local AI', 'question': 'Q two'}], ['the local AI', 'Gemini'], [])
check('homework reaches an adviser whose name was written differently', [h['to'] for h in hw2] == ['the local AI', 'Gemini'] and hw2[0]['by'] == 'Gemini' and hw2[1]['by'] == 'the local AI', hw2)
check('wikipedia with no words asks nothing', bm.wikipedia('') == [])
check('sources text lists Wikipedia', 'Wikipedia:' in bm.sources_text([], '', [{'title': 'T', 'snippet': 's', 'url': 'u'}]))
check('the aim names the next domain', 'Size exclusion' in bm.aim_text('Size exclusion: calibration and mass') and bm.aim_text('') == '')
hw3 = bm.clean_homework([{'to': 'Gemini', 'by': 'the local AI', 'question': 'Q three'}], ['the local AI', 'Gemini'], ['Gels'], default_domain='Gels')
check('homework without a domain takes the next meeting\'s', hw3 and hw3[0]['domain'] == 'Gels', hw3)
iss = [{'number': 1476, 'title': 'Flag saturated bands in the band table'}, {'number': 1490, 'title': 'Report CDS feature count when a GenBank file has multiple ORFs'}]
check('an answer about saturated bands finds the saturated-band issue only', bm.related('How do gel programs detect pixel saturation in bands?', 'Saturated bands are flagged in the band table when pixels clip.', iss) == [1476])
code = 'function bandEnergy(g, lane){ const satRatio = DET.satRatio; return laneTrack(g, lane); }'
check('a proposal naming a function in the code cites it', bm.cites_code('Use DET.satRatio in bandEnergy to flag clipping', code))
check('a proposal that only restates the map does not', not bm.cites_code('Background subtraction methods and stain linearity for densitometry', code))
check('parse_map extracts domain test suites', all(isinstance(d.get('tests'), list) and d['tests'] for d in doms), [d['name'] for d in doms if not d.get('tests')])
offs = {}
w1 = bm.domain_code(doms[0], app, rows, offsets=offs)
moved = [k for k, v in offs.items() if v > 0]
w2 = bm.domain_code(doms[0], app, rows, offsets=offs)
check('sliding domain_code advances offset on long sections and stays within cap', bool(moved) and w1 != w2 and len(w2) <= 7400, (offs, len(w2)))
synth_rows = {'sec_a': (1, 60)}
synth_app = '\n'.join(f'function fn_{i}(){{ return {i}; }}' for i in range(60))
soffs = {}
_ = bm.domain_code({'code': ['sec_a']}, synth_app, synth_rows, cap=800, offsets=soffs)
check('sliding window records positive offset before end of section', soffs.get('sec_a', 0) > 0, soffs)
for _ in range(5):
    bm.domain_code({'code': ['sec_a']}, synth_app, synth_rows, cap=800, offsets=soffs)
    if soffs.get('sec_a') == 0:
        break
check('sliding window wraps back to 0 at section end', soffs.get('sec_a') == 0, soffs)
dcks = bm.domain_checks(doms[0], ROOT / 'tests' / 'suites')
check('domain_checks lists existing checks from domain suites', 'tests/suites/' in dcks and len(dcks) <= 2200, dcks[:120])
wrapped = '{"adviser": "Gemini", "domain": "Upstream", "homework_response": "Benchling stores promoters as sequence parts with typed links."}'
check('clean_report_text unwraps accidental JSON homework objects into prose',
      bm.clean_report_text(wrapped) == 'Benchling stores promoters as sequence parts with typed links.', bm.clean_report_text(wrapped))
hw4 = bm.clean_homework([
    {'to': 'Local AI', 'by': 'Gemini', 'domain': doms[0]['name'], 'question': 'Q1?'},
    {'to': 'Gemini', 'by': 'Codex', 'domain': doms[0]['name'], 'question': 'Q2?'},
    {'to': 'Codex', 'by': 'agy', 'domain': doms[0]['name'], 'question': 'Q3?'},
    {'to': 'agy', 'by': 'Local AI', 'domain': doms[0]['name'], 'question': 'Q4?'},
], ['the local AI', 'Gemini', 'ChatGPT', 'Antigravity'], [doms[0]['name']], limit=4)
check('clean_homework maps Codex/agy aliases and keeps all 4 board seats when limit=4',
      [h['to'] for h in hw4] == ['the local AI', 'Gemini', 'ChatGPT', 'Antigravity'], hw4)

# live_rows: section line ranges come from the app's own markers, so a branch that grows the app above a section still gets
# that section's code. CODEMAP's numbers are rewritten only after a merge (#2342 failed test_boardledger.py this way, 2026-12-11)
cm_txt = (ROOT / 'docs' / 'CODEMAP.md').read_text(encoding='utf-8')
live = bm.live_rows(app, cm_txt)
check('live_rows names exactly the sections docs/CODEMAP.md names', set(live) == set(rows), set(live) ^ set(rows))
app_lines = app.split('\n')
at_marker = lambda a, n: 0 < a <= len(app_lines) and bool(bm.MARKER.match(app_lines[a - 1])) and bm.MARKER.match(app_lines[a - 1]).group(1).strip() == n
check('live_rows starts every section on its own marker line', all(at_marker(live[n][0], n) for n in live),
      [(n, live[n]) for n in live if not at_marker(live[n][0], n)][:3])
# CODEMAP's numbers are rewritten only after a merge, so they match this app text only on main. A pull request that adds
# lines above a section (every one of #2359 to #2363, 2026-12-12) is checked by the marker test above instead.
if all(at_marker(rows[n][0], n) for n in rows):
    check('live_rows starts every section where docs/CODEMAP.md does on main', all(live[n][0] == rows[n][0] for n in rows),
          [(n, rows[n], live[n]) for n in rows if live[n][0] != rows[n][0]][:3])
grown = app.replace('/* ---------- helpers ---------- */', '/* ---------- helpers ---------- */' + '\n// padding' * 400, 1)
g_lines, a, z = grown.split('\n'), *bm.live_rows(grown, cm_txt)['the step timeline']
stale_a, stale_z = rows['the step timeline']
check('a branch 400 lines longer above a section: CODEMAP\'s stale range misses its code',
      not any('LYS_KEYS.some(v)' in l for l in g_lines[stale_a - 1:stale_z]))
check('a branch 400 lines longer above a section: live_rows still covers it',
      g_lines[a - 1].strip() == '/* ---------- the step timeline ---------- */' and any('LYS_KEYS.some(v)' in l for l in g_lines[a - 1:z]), (a, z))
check('live_rows with no app text falls back to CODEMAP\'s numbers', bm.live_rows('', cm_txt) == rows)
sys.exit(1 if bad else 0)
