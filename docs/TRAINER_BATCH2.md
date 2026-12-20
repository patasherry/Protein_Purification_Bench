# Virtual Bench Trainer: Batch 2 shared requirements

Shared contract for every Virtual Bench Trainer batch 2 card. Later cards cite
numbered sections of this file (for example, "`docs/TRAINER_BATCH2.md` §3")
instead of restating these rules.

Product design and roadmap remain in `docs/VIRTUAL_BENCH_TRAINER.md`; interface
layout, performance notes and prior art remain in `docs/TRAINER_UI.md`;
repository-wide rules remain in `AGENTS.md`. This document owns only the
cross-cutting requirements shared across batch 2 cards.

---

## 1. Session compatibility

- **Batch 1 sessions must keep opening.** Every valid session produced by batch 1
  (`kind: 'ppb-trainer-session'`, `schemaVersion: 1`, `modelVersion: '1'`,
  `scenarioVersion: '1'`, `appVersion`, `id`, `seed`, `scenario`, `nodes`) must
  continue to load cleanly through `parsePractice()` and session resume/import.
- **Defined defaults for absent educational metadata.** Notebook entries,
  predictions, reflections and provenance must each have a defined default when
  absent from a loaded session or node (for example, empty array or `null`,
  explicitly specified by the card that introduces the field).
- **Missing optional metadata never discards valid history.** An absent optional
  educational field must not reject a session, strip nodes, or reset otherwise
  valid simulation history.
- **The four version fields stay independent.** `schemaVersion`, `modelVersion`,
  `scenarioVersion` and `appVersion` remain separate fields with separate
  meanings. Do not collapse, overload, or couple them when bumping one.
- **Explicit, tested migrations.** Any schema migration must be explicit,
  deterministic, and covered by an automated check using a batch 1 session
  fixture. Never silently reinterpret an existing field.

---

## 2. Identity

Eight separate identities must stay distinct and must never be conflated or
reused as one another:

1. **Session** (`session.id`)
2. **Attempt** (logical branch/attempt identifier, distinct from tree rendering)
3. **Decision** (a node/action recorded in history)
4. **Sample** (`sampleId`)
5. **Measurement** (`measurementId`)
6. **Comparison** (a comparison record linking selected attempts)
7. **Export artifact** (a generated file exported to the Bench or saved out)
8. **Imported project entity** (a run, gel, NanoDrop reading, or other entity
   inside a Bench project)

**Display order and tree position are never identity.** Sorting, filtering,
re-rendering, collapsing, or renumbering visible rows or nested `<ul>`/`<li>`
positions must not change which entity a reference points to.

---

## 3. Educational metadata never reaches the simulation

The following are strictly educational or presentation metadata:

- Notebook text
- Predictions and their explanations
- Confidence values
- Reflections
- Comparison selection
- Display order
- Theme
- Viewport size or layout
- Opening or viewing a debrief

None of these may enter:

- Simulation `conditions`
- Random draw keys passed to `practiceDraw()` (streams `scenario`,
  `measurement`, `cosmetic`) or `practiceReading()`
- Measurement ordinals (`ordinal`)
- Resource accounting (time budget, sample volume, mass balance, or recovery)

Editing, adding, reordering, or omitting educational metadata, changing theme or
viewport, or opening a debrief must leave simulation outputs, draws, ordinals
and resource balances identical.

---

## 4. Imported text is untrusted

- **Never insert imported text as raw HTML.** Render user-supplied and imported
  text with safe text APIs (`textContent` / escaped output), never unescaped
  `innerHTML` or `insertAdjacentHTML`.
- **Preserve text faithfully.** Keep punctuation, line breaks and Unicode intact
  across save, export, import and re-render.
- **Validate structural references.** Check that referenced IDs, parent links,
  and indices exist and match their declared types before accepting an import.
- **Reject atomically.** A malformed session or broken reference must reject the
  import with a clear notice and leave the active session completely intact
  (no partial replacement or mutation).

---

## 5. Existing application protection

No batch 2 card may silently change any of the following to suit a trainer
writer or convenience:

- Research projects and their saved format (including `hplc-fig-opt`,
  `hfb-projects`, and `app: 'HPLC Figure Bench'`)
- Research calculations or reported numbers
- Scientific constants (`LADDERS`, `KNOWN_DEFAULT`, extinction coefficient /
  MW math, SEC calibration math, peak integration methods)
- Imported research files
- Saved user preferences (`opt`)
- Tutorial progress
- Instrument parsers (generic, ÄKTA/UNICORN, UNICORN 7 `.zip`, NanoDrop, etc.)

Any change to those requires an explicit card scoped to that area and, for
reported numbers or scientific constants, the approval required by `AGENTS.md`.

---

## 6. Build hygiene

- **`src/` is authoritative.** Make app edits in `src/`, then run
  `node tools/build.js` to regenerate `protein-purification-bench.html`. Commit
  both together; verify with `node tools/build.js --check`.
- **Maintain `docs/CODEMAP.md` with the repo's tool.** Check with
  `node tests/tools/codemap.js --check` (and note `--plain` for working-copy
  ranges; `--write` updates the map).
- **New test suites self-register with `// quick:`.** Put one `// quick:`
  directive line per app section pattern near the top of the new
  `tests/suites/NN_name.js` file (for example, `// quick: ^trainer:`).
- **Do not add a line to the `MAP` in `tests/quick.js`**, which is frozen under
  #2289. Do not edit the frozen table in `tests/README.md` or
  `.github/workflows/tests.yml` to register a suite.
- Tests drive the app only through the UI and DOM, never through `window.__HFB`
  or `window.__PPB` (`AGENTS.md`).

---

## 7. Behavioural acceptance

Every batch 2 card must declare its acceptance scope explicitly:

- **Trainer feature card:** declares an observable behavioural assertion in
  **Guided Standin** (`scenario: 'standin'`).
- **Shared project-lifecycle safety card:** uses the **ordinary research project
  workflow** as its primary regression scenario instead.
- **Documentation-only card:** declares its documentation scope explicitly.

In every case, the following **cannot** satisfy a check:

- An element merely existing
- A selector merely resolving
- A timeout caused by a missing control
- A chart or SVG container merely being present
- Two empty values comparing equal

Record the behavioural assertion against **both the predecessor build and the
branch**. Where the predecessor genuinely cannot exercise the assertion, state
that plainly rather than substituting an existence check.

**The demonstration scenario (`scenario: 'demo'`) cannot satisfy a primary
trainer feature acceptance check.**
