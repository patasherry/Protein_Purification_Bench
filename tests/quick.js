// The fast path for a worker: compare only the suites that the change can plausibly break, in minutes rather than the hour
// the full comparison takes. The Test suite workflow still runs every suite on every pull request, so this is for finding
// problems before the PR is opened, not for proving there are none.
// Usage: node quick.js [--list] [extra suite names...]    node quick.js --check    node quick.js --suites
//   Picks: preflight and smoke, every suite file you added or changed, and the suites mapped to the app sections you touched
//   (the diff of the app against origin/main, or BASE=<git ref>). --list prints the choice and runs nothing.
//   --check: every app section and every two-digit suite is mapped, every mapped suite exists, every pattern is valid (Automation checks runs it).
//   --suites: every suite and the patterns that pick it.
// A new suite maps itself: near its top (in its first 30 lines), one line per pattern, `// quick: <pattern>`, where the pattern is the body
// of a regular expression without slashes, matched against section names like the MAP below. Example: `// quick: ^(size exclusion|SEC panel)`.
// The MAP is frozen (#2289): every new suite used to add a line to it, so open pull requests kept conflicting here.
const { spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const repo = path.resolve(__dirname, '..'), APPF = require('./lib/app'), rel = path.relative(repo, APPF).split(path.sep).join('/'), base = process.env.BASE || 'origin/main';
const git = (...a) => { const r = spawnSync('git', ['-C', repo, ...a], {encoding: 'utf8', maxBuffer: 1 << 28}); return r.status === 0 ? r.stdout : ''; };
/* section name (as in the app's `---------- name ----------` markers) -> suites. First match wins per rule, all matching rules add up.
   Coarse on purpose: a wrong guess costs a few minutes here, and the full run on the PR catches what this misses.
   Frozen: do not add lines. A new suite carries its own `// quick:` lines (see the top of this file). */
const MAP = [
  [/^markup and styles$/, ['01_name', '40_visual', '44_panel_more', '31_wf_full', '1664_gel_and_moreopts_subcategories', '51_readme_labels', '52_csp', '55_version', '69_heading_status_caps', '86_shortcuts']],
  [/^markup and styles$/, ['57_mobile_preview', '79_file_labels_case']],
  [/^markup and styles$/, ['62_menu_fits', '65_menu_resize', '63_menu_one_scroll', '64_preview_fits', '85_copy_png']],
  [/^(UNICORN|size exclusion)/, ['96_unicorn_areas']],
  [/^(parsing|UNICORN|traces and runs|loading)/, ['10_data_truth', '11_unicorn_zip', '17_cross_format', '18_hplc_load', '61_formats']],
  [/^(runs: windows|peak integration)/, ['14_peaks', '20_science', '45_yield_semantic', '71_table_save_labels', '83_peak_link']],
  [/^(size exclusion|peak integration|activity assays|helpers)/, ['91_math_truth']],
  [/^(size exclusion|SEC panel)/, ['15_import_sec', '26_sec_calibration', '27_sec_mass_calculation', '28_sec_figure']],
  [/^figure: zoom inset/, ['43_zoom_inset', '87_readout']],
  [/^(figure:|figures$)/, ['42_figures', '19_assays', '50_export']],
  [/^figure: shared bits$/, ['2244_assay_fig_layout']],
  [/^(peak integration|traces and runs)/, ['88_baseline_tail']],
  [/^(gels$|auto crop|gel densitometry|band tags)/, ['25_gels', '1664_gel_and_moreopts_subcategories', '73_render_speed', '89_lane_profiles']],
  [/^UI$/, ['97_run_actions']],
  [/^projects: a project/, ['95_project_backups']],
  [/^(composite|editing the workflow figure)/, ['24_workflow_branches', '31_wf_full', '41_workflow_drag_hint', '84_copy_table', '45_yield_semantic', '49_step_glyphs', '1666_workflow_summary_subcategories', '68_panel_title_fit']],
  [/^(size exclusion|markup and styles)/, ['94_tailing_fit']],
  [/^(upstream steps|construct and expression|protein:)/, ['12_genbank', '22_protein', '32_project_ux', '49_step_glyphs', '1402_cloning_engine', '1661_construct_protein_subcategories', '1662_upstream_steps_subcategories', '38_charge_guard', '61_formats', '68_struct_figure']],
  [/^(run conditions|quick fill)/, ['21_methods', '32_project_ux', '23_provenance', '1663_run_card_subcategories', '38_charge_guard', '70_field_values_fit']],
  [/^(projects: everything|UI$)/, ['93_settings_check']],
  [/^NanoDrop/, ['16_nanodrop']],
  [/^activity assays/, ['89_series_fits']],
  [/^activity assays/, ['2247_assay_rate_digits']],
  [/^activity assays/, ['2248_assay_unit_escape']],
  [/^figure: shared bits$/, ['2243_assay_vmax_unit']],
  [/^activity assays/, ['2237_assay_fit_design']],
  [/^activity assays/, ['19_assays', '21_methods']],
  [/^activity assays/, ['2234_assay_import_errors']],
  [/^activity assays/, ['2236_assay_preamble']],
  [/^activity assays/, ['2251_assay_import_summary']],
  [/^activity assays/, ['2235_assay_import_mode']],
  [/^(UI$|collapsible panel|More options|what to do next|home$)/, ['05_quick', '44_panel_more', '48_empty_start', '31_wf_full', '1664_gel_and_moreopts_subcategories', '1673_home_folders', '65_menu_resize', '64_preview_fits', '2080_step_picker', '74_home_list']],
  [/^projects/, ['01_name', '78_header_project_name', '81_undo_scope', '32_project_ux', '47_export_project', '30_robust', '45_yield_semantic', '25_gels', '19_assays', '1647_project_directory', '1673_home_folders', '53_storage_errors', '56_cloud_error', '59_project_naming', '72_header_slash', '75_explorer_fit', '77_project_settings_menu']],
  [/^(helpers|UI$)/, ['92_undo_settings']],
  [/^(cloning workflow|agarose)/, ['1402_cloning_engine', '29_agarose', '1665_agarose_gel_subcategories']],
  [/^the step timeline/, ['31_wf_full', '44_panel_more', '21_methods', '18_hplc_load', '1402_cloning_engine', '2080_step_picker', '82_redo', '2081_cloning_in_options']],
  [/^editing the workflow figure/, ['90_overlap_baseline']],
  [/^export$/, ['01_name', '50_export', '47_export_project', '54_toasts', '66_toast_place']],
  [/^(helpers|example data)/, ['20_science', '05_quick', '67_example_project', '76_home_wording']],
  [/^markup and styles$/, ['58_touch_targets', '80_home_grid_no_dash']]
];
const all = fs.readdirSync(path.join(__dirname, 'suites')).filter(f => f.endsWith('.js')).map(f => f.replace(/\.js$/, ''));
/* the suites' own `// quick:` lines, added to MAP */
const QUICK = /^\s*\/\/\s*quick:\s*(.*?)\s*$/, bad = [], RULES = MAP.concat(all.flatMap(n => fs.readFileSync(path.join(__dirname, 'suites', n + '.js'), 'utf8').split('\n').slice(0, 30)
  .map((l, i) => [QUICK.exec(l), i + 1]).filter(([m]) => m).flatMap(([m, at]) => { try { if (!m[1]) throw new Error('empty pattern'); return [[new RegExp(m[1]), [n]]]; } catch (e) { bad.push(`tests/suites/${n}.js line ${at}: ${e.message}`); return []; } })));
const pick = new Set(['00_preflight', '00_smoke']), why = [];
/* 1. suites added or changed in the working tree or on this branch */
(git('diff', '--name-only', base, '--', 'tests/suites') + git('ls-files', '--others', '--exclude-standard', '--', 'tests/suites')).split('\n').map(f => path.basename(f).replace(/\.js$/, '')).filter(n => all.includes(n)).forEach(n => { pick.add(n); why.push(`${n}: the suite itself changed`); });
/* 2. the app sections the diff touches */
const lines = fs.readFileSync(APPF, 'utf8').split('\n'), marks = []; lines.forEach((l, i) => { const m = /\/\*\s*----------\s*(.*?)\s*----------\s*\*\//.exec(l); if (m) marks.push({at: i + 1, name: m[1].trim()}); });
const args = process.argv.slice(2), has = a => args.includes(a);
if (has('--suites')) { all.forEach(n => { const pats = RULES.filter(([, ns]) => ns.includes(n)).map(([re]) => re.source); console.log(`${n}: ${pats.length ? pats.join('   ') : (/^00_|^60_perf$/.test(n) ? 'always runs' : 'not mapped, runs only in the full comparison')}`); }); process.exit(0); }
if (has('--check')) {
  const problems = [], mapped = new Set(RULES.flatMap(([, ns]) => ns)), sections = ['markup and styles', ...marks.map(m => m.name)];
  bad.forEach(b => problems.push('Invalid `// quick:` pattern in ' + b));
  const missing = [...mapped].filter(n => !all.includes(n)); if (missing.length) problems.push('MAP names suites that do not exist: ' + missing.join(', '));
  const unSec = sections.filter(sec => !RULES.some(([re]) => re.test(sec))); if (unSec.length) problems.push('App sections no suite is mapped to: ' + unSec.join(' | ') + '. Add a `// quick:` line to the suite that covers each.');
  const unCore = all.filter(n => /^\d\d_/.test(n) && !/^00_|^60_perf$/.test(n) && !mapped.has(n)); if (unCore.length) problems.push('Two-digit suites with no mapping: ' + unCore.join(', ') + '. Add a `// quick:` line to each.');
  const unOther = all.filter(n => !/^00_|^60_perf$/.test(n) && !mapped.has(n)); if (unOther.length && !unCore.length) console.log('Note: suites not mapped, which run only in the full comparison: ' + unOther.join(', '));
  problems.forEach(x => console.error(x)); if (!problems.length) console.log(`The quick map covers ${sections.length} app sections and ${mapped.size} suites.`); process.exit(problems.length ? 1 : 0);
}
const sectionAt = n => { let s = 'markup and styles'; for (const m of marks) { if (m.at <= n) s = m.name; else break; } return s; };
const touched = new Set(); for (const m of git('diff', '-M', '-U0', base, '--', rel, 'hplc-figure-bench(WF1.13).html').matchAll(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/gm)) { const a = +m[1], c = m[2] === undefined ? 1 : +m[2]; for (let n = a; n < a + Math.max(c, 1); n++) touched.add(sectionAt(n)); }
let unmapped = false; for (const s of touched) { const hits = RULES.filter(([re]) => re.test(s)); if (!hits.length) unmapped = true; hits.forEach(([, names]) => names.forEach(n => { if (all.includes(n)) { if (!pick.has(n)) why.push(`${n}: section "${s}"`); pick.add(n); } })); }
/* 3. anything named on the command line */
const listOnly = has('--list'); args.filter(a => !a.startsWith('--')).forEach(a => all.filter(n => n.includes(a.replace(/\.js$/, ''))).forEach(n => { if (!pick.has(n)) why.push(`${n}: asked for`); pick.add(n); }));
const chosen = [...pick].filter(n => all.includes(n)).sort();
console.log(`Sections touched against ${base}: ${[...touched].join(' | ') || 'none (the app is unchanged)'}`);
console.log(`Quick set: ${chosen.length} of ${all.length} suites\n` + why.map(w => '  ' + w).join('\n'));
if (unmapped) console.log('  A touched section has no mapping in tests/quick.js: add a `// quick:` line to the suite that covers it, and consider running the full `node compare.js`.');
if (listOnly) process.exit(0);
const r = spawnSync('node', [path.join(__dirname, 'compare.js'), ...chosen.map(n => n + '.js')], {stdio: 'inherit', env: process.env});
console.log('\nThis was the quick set. The Test suite workflow runs every suite on the pull request.'); process.exit(r.status || 0);
