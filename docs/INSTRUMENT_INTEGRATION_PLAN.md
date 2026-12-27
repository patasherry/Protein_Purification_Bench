# Chromatography Practice Bench: integration plan (revision 2)

Licence: Patrick (patasherry), MIT, as Patrick confirmed on #2703.

Revision 2, 2026-12-27. Replaces the draft of 2026-12-26. Checked against
`Chromatography_Practice_Bench_v1.7.0.html` (8,583 lines, 585,255 bytes, 571 KiB, sha256
`9c4170f153e58dcad15d1ed9793752f01fcb70716d9fc75fb900799f69d05ff8`) and the repository at `5854683`.

Read with `docs/VIRTUAL_BENCH_TRAINER.md` (the trainer's product decisions) and
`docs/CODEMAP.md`. The draft also cited `virtual-bench-trainer-draft.md`,
`unicorn-emulator-plan.md` and `trainer-remaining-work.md`. None of the three is in the
repository, so this plan does not depend on them.

**How this revision was checked.** Every line number, count and behaviour below was
re-read or re-run on 2026-12-27. Items marked *unverified* were not. The scans (a
declarator-aware top-level name scanner, and a re-run of the parser handoff test) are not
kept in the repository.

"PB" means the Practice Bench file. "The Bench" means this app.

## 0. What changed from the draft

| # | Draft said | Checked | Effect |
|---|---|---|---|
| 1 | 9 name collisions, "seven renames and two deletions" | **12 collisions** (adds `PK_POS`, `PK_NEG`, `uid`). 8 of them cause a parse failure and 4 override silently. Resolution: 8 renames, 4 deletions | Section 4a, phase C1 |
| 2 | `$` is identical on both sides, so drop PB's copy | **Not identical.** PB's is `(s,r=document)=>r.querySelector(s)` and 16 PB lines pass a root | Rename it to `pb$`; do not drop it |
| 3 | 0 element id collisions | **1:** `protSeq`, created at run time by PB:7117. The draft scanned static markup only | Section 4b |
| 4 | About 716 lines dropped | Evaluation is **not contiguous** (6216–6838 plus 8213–8579), and replay is 3959–4288, not 93 lines. About 1,300 lines, less the functions that must survive | Section 5, phase C2a |
| 5 | Drop Evaluation wholesale | Three functions outside Evaluation call into it: `exportCSV` calls `curResult` and `resWaveOf`, and `Chart()` calls `readingAt` (3764) | Carve it with a list of survivors |
| 6 | Mode named `practice`, routed on `#practice` | **Taken.** The trainer owns `#practice` (the home button), `#practiceHome` and 36 `id="practice*"`. `instrument` and `#instrument` are unused | Rename to **instrument** throughout |
| 7 | "A fourth mode beside home, proj, quick, tutorial and trainer" | Practice would be the **sixth** mode | Wording |
| 8 | Free section numbers include 0918–0919 | `docs/CODEMAP.md` reserves 0911–0919 for the trainer | Use 0921–0938 only |
| 9 | Suites go in `tests/suites/30_practice_*.js` | The `30_` prefix is already used (`30_robust*`), and trainer suites follow `test_09NN_trainer_*.js` | Use `test_09NN_instrument_*.js` |
| 10 | Make PB's `boot()` lazy | Also true, but deeper: the Bench's start-up code is the tail of `0920_example_data.js` and runs **before** any 0921+ section is evaluated. Opening `#instrument` from that tail would reach PB `const`s in their temporal dead zone | Section 4f, phase C0 |
| 11 | Two global listeners to scope (`keydown`, `beforeunload`) | **Nine** top-level statements: 3682 (`storage`), 5345 and 6064 (`keydown`), 6063 (`beforeunload`), 8208–8210 (`keepFocus` rewraps), 8211 (`DOMContentLoaded`), 8212 (`boot`) | Section 4e |
| 12 | Not covered | Bench document-level drag handlers fire inside the mode, so a drop on PB's structure reader also loads the file into the Bench | Section 4d |
| 13 | Not covered | 21 shared CSS class names and 4 shared CSS custom properties (`--ink`, `--line`, `--line2`, `--warn`). PB's `:root` would recolour the Bench | Section 4c |
| 14 | Not covered | Timers and observers outlive the mode: `RUN.timer` (4252, 4660), dialog timers (5183, 7976, 8022) and an anonymous `ResizeObserver` (3748) | Section 4g |
| 15 | `startRun()` at 4548 | `startRun` is at **4536**. Line 4548 builds the sample | Risk 4 |
| 16 | "The 461 lines of trainer already merged" | The trainer sections 0911–0917 are **763 lines** today | Section 6 |
| 17 | `docs/SIM_MODEL.md` is still to be written | It **exists** (9 lines, describing the toy column) | Extend it at C7 |
| 18 | Licence answered on #2703 | PB carries **no licence, copyright or author header** | Open question 1 blocks everything |

## 1. What the file is

A complete, self-contained FPLC simulator in plain JavaScript with no dependencies, and
with long comments justifying its constants. All line numbers below were checked.

| Module | PB lines |
|---|---|
| Helpers | 490–522 |
| Hardware libraries | 523–660 |
| Protein chemistry | 661–1108 |
| Methods, samples, predicted sample | 1109–1283 |
| Run engine, head (`expandMethod` 1295) | 1284–1365 |
| Structure reader | 1366–~2150 |
| Run engine, body (`simulate` 2170) | ~2151–3541 |
| State (`DB_KEY='cpb.v150'` 3543) | 3542–3734 |
| Chart (`Chart()` 3737) and flow scheme | 3735–3956 |
| System Control, with replay at 3959–4288 | 3957–5420 |
| Method Editor | 5421–6215 |
| Evaluation, part 1 | 6216–6838 |
| Export (`download` 6840, `exportCSV` 6848) | 6839–6880 |
| Administration (buffers and samples from 7380) | 6881–7897 |
| Shell (`boot` 8174, start-up statements 8208–8212) | 7898–8212 |
| Evaluation, part 2 (`setZoom` … `fractionPanel`) | 8213–8579 |

The engine anchors from the draft were checked: `netCharge` 700, `zImac` 778, `kPrime` 858,
`plateHeight` 1045 (an arrow `const`, with the Renkin comment at 1043), `yamamotoZ` 1076,
`AFF_CLASSES` 2443 (a local inside `simulate`), `PROTEIN_LIBRARY` 617 and `PHASE_TYPES`
1113. The draft's scientific descriptions (Debye patch, Kohlrausch and Onsager, McCleskey
temperature fit, SEC Kav) were not re-read line by line. They are *unverified* here, but
they were not used for any decision.

## 2. The decision

`practiceColumn()` (`src/0912_trainer_engine_ops.js:2`) splits a sample over four
fractions using the fixed weights in `src/0913_trainer_scenarios.js:20`:

```
profiles:{bound:[0,0.03,0.92,0.05], free:[0.97,0.03,0,0], background:[0.3,0.4,0.2,0.1]}
```

Nothing in it reads a run condition. PB's `simulate()` does. **PB's engine should become
the trainer's engine, and the Bench stays the evaluation module.** The student exports a
run from the instrument and imports it into a project, and that file handoff is the
lesson.

## 3. Constraints

| Constraint | Source | Effect |
|---|---|---|
| Workers may change only `src/NNNN_*.{html,css,js}`, the built HTML, `tests/suites|data|lib|ux/`, `tests/README.md`, `docs/`, `README.md` and `.gitignore` | `.github/rules.json` `allowed` | A second page cannot be landed by a worker |
| Tests drive the UI and DOM only | `AGENTS.md` | Every increment needs a visible surface |
| Each PR needs one check that fails on main | `AGENTS.md`, the gate | No big-bang import. Slice the work |
| One `<style>` and one `<script>` | `tools/build.js` | PB's CSS goes into `src/0040_styles.css`, its script into new sections |
| Section markers must match `/^\/\* ---------- (.+?) ---------- \*\/$/` | `tools/build.js:9` | PB's `/* ==== NAME ==== */` banners do not match and must be rewritten as `/* ---------- instrument: hardware ---------- */` and so on |
| File names come from the marker | `tools/build.js:72–83` | `slug()` keeps the text before the second `:` `,` or `(`, so `instrument: hardware` becomes `NNNN_instrument_hardware.js`. Numbers are interpolated between neighbours. If a section is moved out of ascending order, `fresh()` renumbers **every** file (line 79), which produces an unreviewable diff. Only ever add sections in place |
| Numbering | `docs/CODEMAP.md` | 0911–0919 are the trainer's. The instrument gets 0921–0938, between `0920_example_data.js` and `0940_script_close.html` |
| One strict-mode IIFE | `src/0940_script_close.html` | PB declarations share one function scope with the whole Bench. That is why section 4a is about parse failures, not only shadowing |
| Size | 2,183,492 bytes today | About 450 KB net after the carve: a little over 20 percent. `tests/suites/60_perf.js:59` has a 4,000 ms page-load budget |

## 4. What was verified

### 4a. Top-level name collisions: 12

Method: column-zero `function`, `class`, `const`, `let` and `var`, splitting declarator
lists at bracket depth zero. PB script (lines 486–8580) has 443 names. The Bench `src/*.js`
has 1,332. Destructuring declarations are skipped, so both totals are slightly low; the
collision set does not depend on them.

Inside one function scope, `const` or `let` against any other declaration of the same
name is a **SyntaxError**, and the whole app fails to parse. Two `function` declarations
are legal, and **the later one wins everywhere**. PB sections come after the Bench's, so
PB's version would silently replace the Bench's in every Bench caller.

| Name | PB | Bench | Failure if not fixed | Action |
|---|---|---|---|---|
| `$` | const 492, takes a root | const `0080:10` | parse | Rename to `pb$` (16 PB lines pass a root) |
| `AA_MASS` | const 669 | const `0560:3` | parse | Delete PB's. The masses match, including U 150.0388 and O 237.3018 |
| `PK_POS`, `PK_NEG` | const 673 | const `0560:28` | parse | Delete PB's. The values are identical (`K 10, R 12, H 5.98`; `D 4.05, E 4.45, C 9, Y 10`) |
| `cleanSeq` | const 674, letters only | const `0560:20`, also strips FASTA headers and stop codons | parse | Delete PB's. The Bench's is a superset for PB's inputs |
| `fmt` | const 500, `'--'` for non-finite | function `0100:91` | parse | Rename to `pbFmt` |
| `uid` | const 502, random-id **function** | let `0080:115`, an integer **counter** | parse | Rename to `pbUid` |
| `snapshot` | const 5462 | function `0780:81` | parse | Rename to `pbSnapshot` |
| `seqCharge` | function 677, `(counts, pH, nChains)` | function `0560:29`, `(seq, pH)` | **silent** | Rename to `pbSeqCharge`. Otherwise the Bench's own net-charge and charge-vs-pH outputs are computed from a string treated as a counts object. Dedup at C6 |
| `seqPI` | function 684 | function `0560:37` | **silent** | Rename to `pbSeqPI` |
| `toast` | function 507 | function `0900:201` | **silent** | Rename to `pbToast`. Otherwise every Bench message goes through PB's toast |
| `splitFields` | function 3973 | function `0120:19` | **silent** | Disappears with the replay carve (all of its callers are in 4007–4069). If replay is kept, rename it |

Every rename lands **in the same PR** as the code it touches. A parse gate belongs in C1's
preflight: extract the built script and run `node --check` on it.

### 4b. Element ids: one collision

Every `id="…"` or `id:'…'` literal. PB has 327 and the Bench (`0060_body.html` plus `src/*.js`)
has 905. The only shared id is **`protSeq`**: PB creates it at 7117 in `sequenceReader`, and
the Bench has it at `0060_body.html:276`.

The Bench looks it up across the whole document at `0540:383` and `0560:320`, and at
`0560:397–398` (those two bind once at start-up, before PB's element can exist). With
PB's protein editor open, `$('#protSeq')` returns whichever comes first in the document.
**Fix:** rename PB's id to `instProtSeq`. C0's check asserts that no id appears twice
while the instrument's protein editor is showing.

### 4c. CSS: both directions

PB's stylesheet (lines 8–439) collides in three ways:

- **Element-level rules** that would restyle the Bench: `*{box-sizing:border-box;margin:0;padding:0}` (PB:20), `html,body{height:100%}`, `body{…;overflow:hidden}`, `button,input,select,textarea`, `main`, `fieldset`, `legend`, `dialog`, `dialog::backdrop`, and the input focus rule.
- **21 shared class names**: `.bad .btn .chip .empty .err .f .g .hint .k .ok .on .over .pill .primary .run .sel .sw .t .tip .toast .warn`. PB has 112 classes and the Bench 515.
- **4 shared custom properties**: `--ink`, `--line`, `--line2` and `--warn`, which PB sets on `:root`.

Decisions:

1. Every PB selector is prefixed with `#instrument `. Split multi-rule lines before prefixing.
2. PB's `:root{…}` becomes `#instrument{…}`, so its variables cannot recolour the Bench. Neither file has an `@keyframes` name the other uses.
3. `html,body{height:100%}` and `body{overflow:hidden}` become rules on `#instrument` itself (`position:fixed; inset:0`). The page stays scrollable when the mode is closed.
4. The 21 shared classes are renamed `i-…` in PB's markup and script, so Bench rules cannot leak inward either.
5. PB dialogs are appended to `document.body` (`openDialog`, PB:511–515). Re-parent them into `#instrument`, or the prefixed rules will not reach them.

C0's check is three-sided: a Bench control's computed style is unchanged with the mode
open, an instrument control is styled, and a Bench `.btn` does not pick up instrument
styling.

### 4d. Bench listeners reaching into the mode

The Bench registers drag-and-drop on `document`:

- `0540_loading.js:559–563`: `dragenter` adds `.over` to the Bench's `#drop`, the two `drop` handlers reset and call `loadFiles` on any dropped files, and `dragover` and `dragleave` complete the set.
- `0520_editing_the_workflow_figure_in_place_cli.js:581`: a capture-phase `drop` that reads project JSON.

PB has two drop targets (the phase list at 5609 and the structure reader at 7244), plus
`ondragover` and `ondragleave` on the rows at 6025. It has **no `dragenter` handler and no
`stopPropagation`**. Adding `stopPropagation` inside PB cannot stop the Bench's `dragenter`,
and the capture listener runs first anyway.

**Fix, Bench side:** an early `if (e.target.closest?.('#instrument')) return;` in all five
0540 handlers and in 0520:581. Guard `dragenter` and `dragleave` alike, so `dragN` stays
balanced. This adds `src/0540_loading.js` and `src/0520_…` to C0's file list.

The Bench's capture `change` listener at `0510_settings_validation.js:27–28` needs no
change. It returns unless the input carries `data-opt`, `data-gel`, `data-k`, `data-gprep`
or `data-glk`, and PB uses none of these.

### 4e. PB's top-level statements

Exactly nine column-zero statements that are not declarations: 3682, 5345, 6063, 6064,
8208, 8209, 8210, 8211 and 8212.

| Line | What | Action |
|---|---|---|
| 3682 | `window` `storage` listener, for cross-tab database sync | Register on first entry. Ignore events while the mode is closed |
| 5345 | `window` `keydown`, F1 help | Return unless `MODE === 'instrument'` |
| 6063 | `window` `beforeunload` | Return unless the mode is open. Otherwise an active run would block closing the Bench |
| 6064 | `window` `keydown`, Ctrl+S, Z and Y | Return unless `MODE === 'instrument'`. Otherwise it captures the Bench's own shortcuts (`86_shortcuts` covers these) |
| 8208–8210 | `keepFocus` rewraps of `renderMethod`, `renderEval`, `refreshEval`, `renderAdmin`, `related` | Keep the rewraps of `renderMethod`, `renderAdmin` and `related`, inside the lazy boot. Delete `renderEval` and `refreshEval` with Evaluation |
| 8211–8212 | `DOMContentLoaded` → `boot(false)` and an immediate `boot` | Delete both. `boot()` runs on first entry to the mode, so no Bench user gets a `cpb` database they did not ask for |

### 4f. Start-up order

The Bench's start-up code is the last lines of `src/0920_example_data.js`:
`exampleTraces()`, `syncControls()`, `renderList()`, `render()`, the hash routing
(`#trainer`, `#tutorial`, quick) and `storeInit()`. That is nine statements, plus the
`#selftest` line above them. It runs **before** 0921+ is evaluated. Adding
`#instrument` routing there would reach PB `const`s in their temporal dead zone and throw.

**Fix, at C0:** move those lines into a new section,
`/* ---------- app boot ---------- */`, placed after the last instrument section. It
becomes `0939_app_boot.js`. Then map it for `quick.js` with `// quick: ^app boot$` in
`01_name.js`, because `node tests/quick.js --check` fails on an unmapped section.

### 4g. Teardown on leaving the mode

| Resource | Where | Cleared today by | Action on exit |
|---|---|---|---|
| `RUN.timer` | 4252, 4660 | run end, pause | Pause the run (or keep it running hidden, by decision) |
| Dialog interval | 5183 | dialog close | Close any open instrument dialog on exit. That fires their `close` handlers |
| Queue countdown | 7976 | dialog close | Same |
| Live-run dialog | 8022 | `close` → `clearInterval` | Same |
| `ResizeObserver` | 3748, anonymous | never | Keep a handle and disconnect it |
| `MED.observer` | 5620 | re-creation | Disconnect it |

### 4h. The file handoff (re-run)

A file shaped exactly as `exportCSV()` (6848–6878) writes it was parsed by the Bench's
`parseAkta` (`src/0140`, with `0100` and `0120`). It **parsed**:

| Field | Result |
|---|---|
| UV | `UV 280 nm`, unit `mAU`, 400 points, values 2 to 902 exactly |
| Conductivity and Conc B as the gradient | carried |
| Volume axis | `ml` |
| `flowAuto`, `method`, `phases`, `fracs`, `injX`, `fracEnd`, `colLog`, `cvLog` | **not carried** (null, empty or 0) |

The reason is that `parseAkta` reads metadata from UNICORN event curves classified by
`curveKind()` (`0140:84`), and PB writes it as a text trailer. The fix is in the
**writer only**: add event column pairs named so that `curveKind` matches them.

| Pair | Name and unit | Gives |
|---|---|---|
| Run log | `Run Log` | `phases` from `Phase <label>` rows (`0140:103`), `method` and time from `Method Run … Method: <name>` (`:104`), `colLog` and `cvLog` from `Base CV, Vc = 1.0 {ml}, <column>, 1 ml` (`:110`) |
| Fractions | `Fraction` | `fracs`, `fracEnd` |
| Injection | `Injection` | `injX` |
| Flow | `… Flow`, `ml/min` | `flowAuto` |
| UV cell path | `UV cell path`, `mm` | path length |

Keep the existing trailer, including its `"Simulated"` row (6873): it is readable by people,
and the parser ignores it. `curveKind` has no pressure branch, so PB's
`Pre-column pressure` curve is not used. The Bench must also **read** the simulated
marker and show it on the figure (C4).

## 5. Overlap map

| PB part | Bench equivalent | Resolution |
|---|---|---|
| Evaluation, 6216–6838 and 8213–8579 | `0220_peak_integration.js` and the figure stack | **Carve it out** (phase C2a). Survivors include at least `curResult` and `resWaveOf` (called by `exportCSV`) and `readingAt` (called by `Chart()` at 3764). 7 lines outside both ranges touch `EV.`. Produce the full survivor list by call-graph scan in that PR |
| Replay and `decodeCurves` (4007), 3959–4288 | `parseAkta` and `0160` (UNICORN 7 zip) | Drop it. `displayPeaks` (4284) and `splitFields` are only called from here |
| `Chart()`, 3737–3874 | `0320_figure_akta_run_chart.js` | Keep it for now. It is a live acquisition view, not a figure. Revisit at C8 |
| Structure reader, 1366–~2150 | `0560` | Merge at C6. `0560` has no Shrake–Rupley, Kirkwood or REMARK 350 code |
| `cpb.v150` localStorage database | project JSON | Keep both, separate (section 9) |

## 6. Recommended shape

**A sixth mode, `instrument`**, beside home, proj, quick, tutorial and trainer:

1. Reached from a home button and from inside the trainer, and routed on `#instrument` from the `app boot` section, the same way `showPractice()` routes `#trainer`.
2. Its own storage keys. It never touches `PROJ`.
3. Results leave by file, through the writer in 4h, and arrive in a new project.
4. At C7 the trainer's palette calls PB's engine instead of `practiceColumn()`, so the repository has one physics. The trainer, 763 lines in 0911–0917, is kept.

Alternatives rejected. A separate page is blocked by the gate and by the one-file build.
Taking only the engine discards the method editor and run view, which is the competence
being taught. Importing the file whole would keep a second evaluation module and a second
parser.

## 7. Phases

Each phase lands visible behaviour and at least one UI check that fails on main. Suites
are `tests/suites/test_09NN_instrument_*.js`. Each carries a `// quick:` line for the
sections it **actually** covers. A blanket `^instrument:` would miss the C0 suites,
because they cover `markup and styles` and `home`, and `quick.js --check` requires
every suite added after 2026-12-11 to be mapped.

| # | Deliverable | Files outside new sections | Done when |
|---|---|---|---|
| **C0** | Scaffold: `#instrument` root in `0060_body.html` (hidden), scoped CSS in `0040`, home button and route, the `app boot` move (4f), the Bench-side drag guards (4d), exit teardown hooks (4g) | `0040`, `0060`, `0800_home.js`, `0920_example_data.js`, `0540_loading.js`, `0520_…`, `tests/suites/01_name.js` (quick line) | Open the mode from home and from `#instrument` on reload, return home, and an open project is unchanged. A file dragged over the mode does not add `.over` to the Bench's `#drop` and does not load. Bench computed styles are unchanged while the mode is open. Suites: `test_0800_instrument_entry` (`// quick: ^home$`), `test_0040_instrument_style` (`// quick: ^markup and styles$`) |
| **C1** | Engine and libraries (sections `instrument: helpers`, `hardware`, `chemistry`, `methods`, `engine`), the 12 collision fixes, and a read-only panel listing columns with a computed net charge | none | The panel shows a number produced by `netCharge()`. The built script passes `node --check`. The Bench's protein panel net charge is unchanged (this guards the silent `seqCharge` override). Map `91_math_truth` if C1 adds engine math to it |
| **C2a** | Carve Evaluation and replay out of the imported source, keeping the survivors | none | `exportCSV` and `Chart()` still work (checked at C2 and C4) |
| **C2** | System Control: run view, live curves, run log, process picture, alarms | none | Run the shipped IMAC method at Instant, and a chromatogram with the expected peak count appears. Record the page-load time against the 4,000 ms budget |
| **C3** | Method Editor | none | Shorten the gradient from 20 CV to 5, and the resolution the run view reports gets measurably worse |
| **C4** | Writer event columns (4h) and the Bench reading the simulated marker | `0140` (read marker), figure section | Export from the mode, import into a new project, and `phases`, `fracs`, `injX`, `flowAuto` and the method name all arrive. The simulated marker is visible on the exported SVG |
| **C5** | Administration, reduced: buffers, protein library, sample designer. Rename `protSeq` (4b) here if not already done | none | Change a buffer's pH, run the same method, and the target binds differently. No duplicate ids with the protein editor open |
| **C6** | Structure reader merged into `0560`, with `pbSeqCharge` and `pbSeqPI` deduplicated behind a parity check | `0560` | One PDB file gives the same mass, pI and A280 through both paths, oxidised and reduced. Scientific values: Patrick's OK |
| **C7** | Trainer rewiring: `practiceColumn()` and `practiceCleavage()` call the engine, and the `profiles` arrays in `0913:20` are deleted. Extend `docs/SIM_MODEL.md` | `0912`, `0913` | Reverse IMAC works without special-casing: skip the cleavage and the flow-through is empty because of the retention model |
| **C8** | Reconciliation: remove or wire up the controls the engine ignores (risk 4), and decide about the chart | none | Every control the mode shows changes a result |

C0–C4 is the publishable unit. C0–C5 touch no trainer file, so they can run in parallel
with the trainer's Milestone 3. C7 waits for Milestone 3.

**Rollback.** C0 is the only phase that edits existing behaviour widely (6 existing
`src/` files plus `01_name.js`). To revert it, restore `src/` and the HTML together. Never
restore only one of them.

## 8. File layout

Names come from markers through `tools/build.js`. The numbers are the expected result.

| Marker | Expected file | PB lines |
|---|---|---|
| `instrument: helpers` | `0921_instrument_helpers.js` | 490–522, renamed per 4a |
| `instrument: hardware` | `0922_instrument_hardware.js` | 523–660 |
| `instrument: chemistry` | `0923_instrument_chemistry.js` | 661–1108 |
| `instrument: methods` | `0924_instrument_methods.js` | 1109–1283 |
| `instrument: engine` | `0925_instrument_engine.js` | 1284–1365, ~2151–3541 |
| `instrument: state` | `0926_instrument_state.js` | 3542–3734 |
| `instrument: chart` | `0927_instrument_chart.js` | 3735–3956 |
| `instrument: control` | `0928_instrument_control.js` | 3957–5420, less 3959–4288 |
| `instrument: method editor` | `0929_instrument_method_editor.js` | 5421–6215 |
| `instrument: export` | `0930_instrument_export.js` | 6839–6880, plus the survivors from Evaluation |
| `instrument: admin` | `0931_instrument_admin.js` | 6881–7897, reduced |
| `instrument: shell` | `0932_instrument_shell.js` | 7898–8207, plus a lazy `boot` |
| `app boot` | `0939_app_boot.js` | moved from the end of `0920` |
| merged into `0560` at C6 | | 1366–~2150 |
| dropped | | 3959–4288, 6216–6838, 8211–8579 (less survivors) |

Declaration order is preserved: top-level `const` libraries are read by functions
declared later.

## 9. Data and provenance

- Rename `cpb.v150` to `ppb-instrument.v1`, and on first entry read an existing `cpb.v150` once, so data from the standalone page carries over. Keep the restore list at 7712 intact.
- The instrument never touches `PROJ`. `leaveWorkspace()` (`0800_home.js`) already flushes and clears it.
- The only crossing is a file, so synthetic data reaches a thesis project only by deliberate import, and the figure says it is simulated (C4).

## 10. Effect on existing documents

- `docs/VIRTUAL_BENCH_TRAINER.md`: add the decision (PB's engine becomes the trainer's engine) and point to this plan.
- `docs/CODEMAP.md`: add "Reserve sections 0921–0939 for the instrument mode" next to the trainer reservation.
- `docs/SIM_MODEL.md`: extend it at C7 from PB's comments.
- `README.md`: a user-visible mode, and PB's independence notice (no affiliation with Cytiva or UNICORN) carried word for word.

## 11. Risks

1. **Size and parse time.** About 450 KB net. Measure against `60_perf` at C2 and C4.
2. **Two of everything.** Section 5 resolves each duplicate, and C8 makes the last call.
3. **Silent overrides.** `seqCharge`, `seqPI` and `toast` would replace the Bench's own functions without any error. C1's check on the Bench's net charge is the guard.
4. **Controls that change nothing.** PB's help at 4373 says sample volume does not change the mass reaching the column, that loop and pump injection give the same run, and that temperature does not move elution. The first looks stale: `startRun` (4536) sets `sample.volume` from `application.sampleVol` (4548), mass is `conc*(sample.volume||0)` (2335), and the `samplevol` fault (2772–2779) handles a mismatch. Settle it by running two volumes in C2, not by reading. The other two stand, and C8 resolves them.
5. **Trade dress.** Keep PB's independence notice visible inside the mode at all times.
6. **Calibration is not validation.** Nothing imported carries an "independently validated" label until a held-out case supports it.

## 12. Open questions for Patrick

1. **Where does PB come from, and under what licence?** The file has no licence or author header. Nothing lands until this is answered. *Answered on #2703: Patrick (patasherry), MIT.*
2. **Does Evaluation go?** *Default: yes.* The Bench is the evaluation module, and the handoff is the lesson.
3. **How much of Administration at C5?** *Default:* buffers, protein library and sample designer only. Users, the system log, the column logbook and backup come later, if at all.
4. **Order?** *Default:* C0–C5 in parallel with trainer Milestone 3, and C7 after it.
