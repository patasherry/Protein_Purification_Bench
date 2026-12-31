# The practice experience: evaluation and remake options

**Revision 4, 2026-12-30.** Revision 1 was reviewed from four angles and reversed in
revision 2. Revision 2 was reviewed by running the trainer's model directly against
`d7548ea`, producing revision 3 (`04150cc`, PR `#2743`). Revision 3 was then reviewed a
second time by executing the *instrument's* `simulate()` engine on `His6-SUMO-Standin`
as well, and by auditing all 239 test suites, the open trainer issue queue and
`README.md`.

**The strategic direction — Option D now, then Option B, no rewrite — holds.** What
changes in revision 4 is execution fidelity:

- **A live workspace defect (`#2663`) was missing entirely:** switching `Current
  sample` leaves the previous tube's gel or A280 on screen, measuring a tube erases
  the chromatogram, and clicking back to the chromatogram rewinds the measurement and
  silently forks a new attempt on the next click (section 4). Two PRs (`#2733`,
  `#2736`) already failed CI on `#2663` because of anchored regex checks on
  `#practiceResult` that also constrain Option D item 11.
- **Running `simulate()` exposed two Option B (Phase C7) physics surprises:** on a
  5 mL nickel column (`ni5`), untagged cleaved `Standin` elutes **100 percent in
  `Wash` (`lost` at 37.3 mL) and 0 percent in `Flow-through` (`plateaus`)** with a
  false `washloss` warning unless `metalSites: 0` and a post-load chase window are
  configured; and a 6 mL load in 250 mM imidazole loses 88 percent on a 1 mL column
  (`ni1`) **but still binds 64 percent on a 5 mL column (`ni5`)**, because 20 mM
  Buffer A overtakes the 1.2 CV sample plug inside the bed (section 6).
- **Chromatogram and gel physics had two more traps:** `practiceTrace` plots total
  amount on a hardcoded `0–12 mL` axis (N12), tutorial lane `'FT2'` (`src/0910:409`)
  is crude lysate rather than capture-eluate background, and Coomassie `bandOpacity`
  stains moles rather than mass in 20 µL (N5).
- **Option D's compatibility, test-collision and documentation requirements are
  tightened:** `modelVersion: '2'` and Historical `modelVersion: '1'` support are
  *both* required (not either/or), four missing test-collision rows are added to
  section 6, and five invalidated bullets in `README.md:31-60` plus nine overlapping
  issues are mapped. Sections 9, 10 and 11 record what each revision got wrong.

Verified against the built app at `1d2ca81` (identical to `d7548ea` across `src/` and
`protein-purification-bench.html`). `node tools/build.js --check` passes
byte-identically, so the line references below are citable. Numeric claims were
confirmed by executing `practiceSignal`, `practiceColumn`, `practiceCleavage`,
`practiceRecovery`, `practiceLane`, `parsePractice`, `expandMethod`, `zImac` and
`simulate` outside the browser, not by inspection.

Read alongside Patrick's `docs/GOALS.md`, which owns the project's priorities, and
`docs/INSTRUMENT_INTEGRATION_PLAN.md`, which owns the instrument integration and is
the repository's copy of the plan this project calls
`practice-bench-integration-plan.md`.

---

## The short version

The instinct is right. The reason is not the one revision 1 gave.

**The trainer's numbers are wrong in ways a careful student can catch**, and under
`docs/GOALS.md` that is priority 2, where "a wrong number is worse than a missing
feature." The worst is that **cleaving the
tag raises the reported A280 by 83 percent** while the protein mass in the tube rises
by 2 percent. Cutting a protein in half cannot create absorbance. That one number
would end a thoughtful student's trust in everything else on the screen. Eleven
numerical and trace defects, plus one narrowed import check, are listed in section 2,
and a live evidence-attribution bug in the workspace itself is added in section 4.

**Nothing the student does has a consequence, and nothing they conclude gets a
reply.** There is no point at which the exercise ends and says whether the target was
found, so no choice is ever scored. The notebook stores three fields and prints them
back without evaluating anything. The app in the same repository, `0910_tutorial.js`,
gives targeted feedback on every wrong quiz answer. The trainer is a regression from
its own neighbour.

Revision 2 blamed this on the sample map retaining all four fractions. **That was
wrong, and revision 3 retracted it.** Keeping every tube is what specification section
8 asks for, and it is right: tubes sit in an ice rack and a student may work more than
one. The missing consequence is a commitment step, not a disappearing tube. See T2.

**And the goal line sets a task the interface cannot support.** It reads "Compare two
attempts and explain where the target went using gel evidence." There is no
comparison view and no debrief. That single string probably accounts for most of the
feeling that the thing is off-putting, and it is one line to change.

`docs/GOALS.md` lists **"Rewrites"** under *what not to spend time on*. Revision 1
recommended one. That was wrong on the project's own terms before any of the
engineering arguments are considered.

---

## 1. What revision 1 got wrong about the shape of the problem

Revision 1 opened with "two practice systems, and the weaker one owns the front
door." That is a tidy story and it does not survive its own evidence.

**The front door is neither practice mode.** `01-home.png` shows the home screen is a
project manager: "Purification projects", a name field, a protein field, a Start
project button, a folder tree, and the line "No projects yet." The six entries,
including both practice modes and the tutorial, are identically styled secondary
buttons in a row underneath. `Practice` is the fourth of six. Nothing owns the front
door, and a new student arriving at a project manager is a real problem that revision
1 missed while telling a different story.

**The trainer's actual entry point is the tutorial.** `TUT_PRACTICE` at
`src/0910_tutorial.js:872` puts a "Practice this in Virtual Bench Trainer" button at
the end of **modules 5 and 8**, which are the 0-indexed `4` and `7` in the source, and
`:988` calls `showPractice()`. Revision 2 printed the indices as module numbers. So there is already a
designed sequence, tutorial then trainer, and revision 1 treated the trainer as an
orphan competing for clicks. This also means deleting the trainer breaks the
tutorial, which revision 1 did not notice.

**"Weaker" was line count, and the count was wrong.** The instrument is 6,878 lines
across `src/0921` to `src/0933`, not 7,287. The larger figure folded in
`0920_example_data.js`, which is Bench example data. Line count is a poor proxy in
any case, and the point is sharpened by what the counting hides: **of the trainer's
1,123 lines, the physics is 108**, in `0912` and `0913`. The other 90.4 percent is the
exercise layer, and every item on revision 1's own "this is good, keep it" list lives
in that 90.4 percent.

**The real structural finding** is narrower and more useful. There are three learning
surfaces, the tutorial, the trainer and the instrument, and only the trainer has no
learning objective of its own. `standinCase.goal` is a single sentence of prose. The
structured goal object in specification section 14 was never implemented.

---

## 2. Numbers that are wrong

Ordered by `docs/GOALS.md` priority 2. These are the findings that justify work
starting this week, under any option.

### N1. Cleavage inflates absorbance by 83 percent

`practiceSignal` sums molar parts with no extinction weighting (`src/0912:15`). Run
the model: before cleavage A280 reads **1.150**, after cleavage **2.100**, an 83
percent rise, while total protein mass rises about 2 percent. Cutting one fusion into
a target plus a tag creates two countable parts from one, and absorbance appears from
nothing.

On reverse IMAC after cleavage, N1 actively points the student at the wrong tube:
`Flow-through` prints peak height **91.8** (`1.822 AU`) while `Pool` prints **99.6**
(`2.011 AU`), ranking `Pool` higher than `Flow-through` even when the student cleaved
properly, purely because the 13.5 kDa `His6-SUMO` tag (`90` molar parts) is credited
with the same 280 nm absorbance per mole as the 50.4 kDa `Standin` target.

This is the worst number in the trainer, and it is directly adjacent to the lesson,
since cleavage is what the exercise is about. The correct model already exists in the
same build: per-species extinction at `src/0923:20`, the missing-coefficient warning
at `src/0925:682`, and the place UV absorbance is actually multiplied by `ext` at
`src/0925:1209-1214`.

### N2. The activity assay reports recovery, labelled as units

`practiceMeasurementSummary` returns `practiceRecovery(sample)` with the suffix `U`
(`src/0917:5-8`). On the Pool it prints `91.4 U` for 92.0 percent recovery. It is not
an activity assay. It hands over the ground truth.

**The obvious fix is dangerous.** Reporting `parts.target` alone would let activity
distinguish cleaved from uncleaved and destroy the gel's only unique job (see N5).
Activity must keep `fusion + target` together, report U/mL from the sample actually in
hand, drop `standinCase.start` from the denominator, and carry realistic noise of
roughly plus or minus 10 percent rather than 1 percent.

### N3. The chromatogram prints a ranked answer key

> Peak height (mAU) · Flow-through 4.5, Wash 9.0, Pool 95.0, Strip 6.5

Where the protein is, free, in the first forty-five simulated minutes. Replace the
ranked heights with neutral collection-window text, so the chart keeps the accessible
text alternative it is required to have without printing the answer. Note that the
button labelled **Pool** then still announces the answer, which is N10.

### N4. Fraction volumes derive from the load, so liquid doubles

`volumeFactors` is `[0.5, 0.5, 0.5, 0.5]` applied to the load (`src/0912:11`), so
6000 µL in gives four tubes of 3000 µL, 12000 µL out.

Revision 1 called the fix "make the factors sum to the load." That is wrong. Liquid
volume is never conserved across a column, because buffer is added. The defect is that
tube volume is a function of load volume at all. The fix needs a nominal column
volume: flow-through is load plus hold-up/chase, and wash, elution and strip are counts
of CV. A knock-on artifact is the fabricated 1.65-fold concentration in the Pool, which
looks plausible and is pure arithmetic.

### N5. The gel contradicts itself and the other readouts

Four separate faults, verified by rendering:

- The IMAC flow-through returns lane `'blank'` from `practiceLane`
  (`src/0913:28-37`), because the function ignores `background`. The panel says "No
  visible bands" while A280 on the same tube reads 0.090. Two readouts disagree.
  **Trap caught in revision 4:** revisions 2 and 3 pointed at the tutorial's 13-band
  `'FT2'` lane (`src/0910:409`) for this. Do not use `'FT2'`. `'FT2'` is the *crude
  lysate* flow-through from IMAC #1, whereas the trainer starts from `Capture eluate`
  (`'A10'`, ~85 percent pure, currently drawn with zero contaminant bands despite
  holding `background: 15`). Using `'FT2'` on the flow-through makes twelve thick
  lysate bands appear out of nowhere that were absent from the sample loaded onto the
  column. Render `background` consistently across every tube that holds it — including
  `Capture eluate` and `Wash` — using the co-purifying ~70 kDa chaperone band from
  tutorial lane `'A9'` (`src/0910:411`).
- On a reverse-column wash, all four bands render at opacity 0.10 to 0.12, invisible,
  while the caption claims bands at 64, 50.4, 27 and 13.5. The caption is computed
  from the band list, not from what was drawn.
- The ladder carries no masses, so the one skill being taught, reading a band against
  a ladder, is the thing removed.
- **Coomassie stains mass in the 20 µL aliquot, not total moles in the tube.**
  `bandOpacity` (`src/0917:80-85`) scales by total molar `sample.parts[part] / 100`,
  ignoring both molecular weight and dilution (`#2672`). In `Cleavage mixture`, the
  13.5 kDa `His6-SUMO` tag (`0.865` opacity) stains identically to the 50.4 kDa
  `Standin` target (`0.865` opacity) despite carrying 3.7-fold less protein mass, and
  diluting a fraction does not dim its gel lane, removing the reason to concentrate
  before gelling.

### N6 to N12, in brief

| | Defect | Where |
|---|---|---|
| N6 | No loss term anywhere. Every profile array sums to exactly 1.0, so "where did the target go" has exactly one possible answer, another fraction | `src/0913:20` |
| N7 | No imidazole or buffer state. The start is an IMAC *eluate* and the first operation offered is another nickel column, rewarded with 92 percent binding. In reality high imidazole disrupts rebinding. The instrument models this properly | `src/0923:91,124-129`, `src/0925:282-330` |
| N8 | Infinite column capacity. No saturation, no breakthrough. The instrument has both | `src/0925:507-536` |
| N9 | `Math.min(5, enzyme + 5)` caps protease, so a second cleavage adds none, and the protease is free and never consumed | `src/0912:63` |
| N10 | "Pool" is presented as a place the protein already is. In a real purification pooling is the judgement the student is supposed to make. This teaches a misconception, and the label gives the answer as effectively as the caption in N3 | `src/0913:18` |
| N11 | **Narrowed in revisions 3 and 4.** Forged measurements do not import: `parsePractice` recomputes every measurement summary and `practiceSummaryMatches` rejects mismatches outside ±0.001 AU or ±0.1 U (`999.999 AU` throws `Invalid measurement summary`, already covered by `tests/data/trainer_tampered_a280.json`), and `practiceMeasurements` redraws `● Measured` from `practiceInventory`. What `parsePractice` still trusts unvalidated is `node.summary` on `preview`, `column`, `cleave`, and `demo` `step` nodes, which render in `#practiceResult` and `#practiceNotebook` step headings | `src/0911:56,62,83-108`, `src/0917:12-20,25-29` |
| N12 | **Added in revision 4.** `practiceTrace` draws four equal 3 mL Gaussians on a hardcoded `0–12 mL` axis with peak height equal to total `practiceSignal(sample)` rather than concentration (`practiceSignal / volume`). That matched `A280` only while every fraction shared `3000 µL`. As soon as N4 introduces unequal CV-based volumes (~64 mL across four fractions on a 5 mL column), a `0–12 mL` X-axis contradicts the sample cards fivefold and plotting total amount as mAU height violates Beer-Lambert across unequal fractions | `src/0912:17-24`, `src/0915:95-104` |

**N7 and N8 cannot be fixed by tuning the weight arrays.** They need a model. That is
the honest scientific case for replacing the engine, and it is section 6's Option B.

---

## 3. Teaching design, which is the larger problem

### T1. There is no feedback loop

Nothing the student writes or decides is ever evaluated or answered. The notebook's
three headings, observation, interpretation and confidence, are stored and reprinted.
This is the single biggest contributor to the experience feeling flat, and it is a
regression from `0910_tutorial.js`, where every quiz distractor carries its own
targeted correction.

**Revision 3 sharpened this into the one missing piece that matters most.** The
exercise has no completion state. A student can run every operation, measure
everything, fill the notebook, and never be told whether they ended up holding
purified target. Prediction feedback, Option D item 6, closes the loop on individual
steps. It does not close the loop on the exercise. A card that asks the student to
submit a final tube and then evaluates it is roughly forty lines and is what makes the
rest of Option D worth testing on students.

### T2. Nothing can go wrong, but not for the reason revision 2 gave

**Retracted and replaced in revision 3.** Revision 2 said retaining all four column
outputs violates the specification. It does not. Specification section 8 explicitly
asks for every output to stay in the sample inventory so a student can inspect or work
several tubes from one run, which is what an ice rack is. Revision 2 cited section 6
against section 8 and did not notice the conflict was in its own reading.

Two real mechanisms remove the consequence.

**There is no commitment step.** Nothing ever asks the student to submit a final
purified tube and be judged on it. Picking the wrong fraction is free because nothing
ever asks which fraction they picked. This is the same finding as T1 from the other
end, and it is one card of work.

**Parallel-work accounting is broken**, parked as `#2671`. `practiceInventory` walks
`practicePath(s, index)`, which is the chain of direct ancestors only, so sibling
branches never deduct each other's time or volume. The history legend at
`src/0916:64` says `∥ Shared inventory and clock`. It is not shared. A student can
run the same gel on four forks for the price of one, and the interface tells them
otherwise.

### T3. The visible answer is not the main problem, and revision 1's fix was backwards

Revision 1 ranked "the exercise gives away its answer" first and proposed removing the
information. For a novice with no schema, a visible answer is often correct, which is
the worked-example effect. Removing it without adding anything converts a worked
example into unsupported recall with no feedback, which is worse.

Two of the three giveaways should be replaced or removed, because they are *wrong
numbers* rather than scaffolding: the peak-height ranking (N3) and the
activity-as-recovery readout (N2). The gel caption should not simply be deleted, because the gel is currently the
only honest evidence in the app and the picture is unreadable. Make the picture
readable first, then the caption can go.

**What is actually missing is commitment before the reveal.** The prediction control
exists and is wasted: it is labelled optional twice, its choices are improvement,
loss, little change and unsure, which are outcome valences when the question is
*location*, and nothing ever puts the prediction next to the result. Making it ask
"which tube will the target be in" with the four fraction names, and showing the
answer against it afterwards, is cheaper than any single item on revision 1's fix list
and changes more than all of them.

### T4 to T7, in brief

- **No learning objective exists anywhere**, in code or in the scenario data.
  Everything else is downstream of that.
- **"Pool" and "Strip" are never taught.** No glossary entry, and zero uses of the
  tutorial's `tutTerm` machinery in `0911` to `0917`, although that machinery is
  already built and has 37 entries.
- **The measurement budget contradicts the specification.** Section 2 says failure
  must be cheap and repeatable, section 12 says assay everything and you run out.
  Both are in the same document. With no debrief the budget also has no consequence,
  so it restricts without teaching.
- **One case, so no transfer.** Specification section 23 makes transfer to an
  unfamiliar protein the test, and a single scenario cannot show it. Revision 2 cited
  `goals.md` for this, which is the planning doc section 9 rejected as a basis.

### T8. Cognitive load on the first screen

About nine novel representational systems before the first click, against an intrinsic
load of roughly two ideas. Collapsing the session controls removes one of the nine.
Two of the five praised sample-card statuses, `Estimated` and `Unavailable`, never
appear in this scenario at all (`src/0915:16-17` uses them only for the demo), so they
are vocabulary with no payoff.

---

## 4. Interface wording and evidence synchronisation

### Live evidence-attribution and tree-rewind defect (`#2663`, added in revision 4)

Revisions 1 to 3 missed the worst live interaction bug in the workspace:

- **Switching `Current sample` leaves the wrong tube's evidence on screen.**
  `#practiceInput.onchange` (`src/0915:126-129`) updates `#practiceSample` and
  `#practicePalette`, **and never updates `#practiceResult` or `#practicePrediction`**.
  Run SDS-PAGE on `Flow-through`, then switch `Current sample` to unmeasured `Wash`:
  the middle pane reads `Wash (Unmeasured)` while the right pane still shows
  `Flow-through`'s 50.4 kDa gel band under the generic lane header `"Sample"`
  (`src/0917:98`).
- **Measuring a tube erases the chromatogram, and re-viewing the chromatogram rewinds
  the measurement and forks a new attempt.** Measurements (`A280`, `gel`, `activity`)
  are stored as child nodes in `practiceSession.nodes`. Measuring `Flow-through`
  advances `practiceIndex` off the `column` node, so `renderPracticeOutputs`
  (`src/0915:93`) exits early and wipes out the UV trace and the four fraction
  buttons. If the student clicks the `column` node in `#practiceTree` to look at the
  chromatogram again, `practiceIndex` rewinds *before* their measurement (`Flow-through`
  reverts to `Unmeasured` on the card), and measuring a second fraction from there
  sees an existing child on `column` (`src/0916:21`) and silently forks **`Attempt 2`**,
  stranding the first measurement on an abandoned branch.

### Interface wording

| On screen | Problem |
|---|---|
| `Pool · 2f89b2` | A UUID fragment as a sample name, in the dropdown the student uses constantly |
| `Attempt 1 ∥ gel` | Fires whenever `conditions.input` differs from the parent's output, which includes the ordinary case of measuring a fraction (`#2633`). The symbol marks things that are not parallel work |
| Attempt numbering | Increments on forks the student did not knowingly make, so the reflection artifact misreports their own work |
| `Guided default ·` | The prefix repeats under every button. The bodies do differ, and one is good: "Affinity depends on the tag. Which output will you inspect?" |
| `Session 4fa4bc32-…` | Printed in full, permanently |
| `Unavailable (cannot re-derive)` | Internal replay vocabulary in the sample card |
| Home tooltip | Advertises NanoDrop decisions. There is no NanoDrop in the trainer |

---

## 5. What is good and must survive

- **The five-status sample card.** Making ignorance visible is the strongest idea in
  the design.
- **The notebook's three headings.** Correct and transferable, and one evaluation step
  away from being valuable.
- **The decision tree as a persistent object.**
- **Seeded randomness keyed on sample identity** rather than tree depth. Already
  correct.
- **The instrument's per-tube per-species composition**, `f.comps` at
  `src/0925:1296-1336`. Better than revision 1 knew, and the foundation Option B
  stands on.
- **The instrument's onboarding box**, which is the voice the trainer needs.

Every item but the last two lives in the code revision 1 proposed to delete.

---

## 6. The options, re-costed

The cost ranking in revision 1 was inverted. Measured ranking is **D, then B, then A,
then C**.

### Option D. Fix the numbers, the workspace sync and the goal line. Do this first, under every other option

Revision 1's list of eight is corrected and completed here.

| | Fix | Change across revisions |
|---|---|---|
| 1 | Weight A280 by per-species extinction so cleavage stops creating absorbance (N1, `#2629`) | **New in rev 2, and the most important** |
| 2 | Activity in U/mL from the sample in hand, keeping fusion and target together (N2, `#2630`) | Qualified. The naive fix breaks the gel |
| 3 | Replace the ranked peak heights with a neutral statement of the collection windows, keeping a text alternative in `#practiceResult` (N3) | **Rewritten in rev 3.** Deleting the caption removes the accessible alternative that specification section 21 requires and that an existing check asserts |
| 4 | Give the column a nominal CV, derive tube volumes from it, and scale `practiceTrace` volume windows and concentration heights to match (N4, N12, `#2669`) | **Expanded in rev 4.** Fixes `practiceTrace`'s hardcoded `0–12 mL` total-amount Gaussians alongside the tube volumes |
| 5 | Masses on the ladder, consistent `'A9'`-style co-purifying background band(s) across all tubes holding background, mass-in-20-µL Coomassie opacity, and caption derived from what rendered (N5, `#2669`, `#2672`) | **Refined in rev 4.** Drops crude-lysate `'FT2'`, which broke mass balance against `Capture eluate`, and weights stain by mass concentration |
| 6 | Make the prediction specific (fraction choice on `column`) and evaluate it on reveal, while keeping blank predictions non-blocking (T3) | **Clarified in rev 4.** Blocking `#practiceColumn` when blank breaks all 12 trainer suites |
| 7 | Rewrite the goal line to something the interface supports | Promoted from a footnote |
| 8 | Collapse session seed, assignment ID and UUID behind one control (after updating the three suites that probe them on entry) | Qualified in rev 4 with its full collision footprint |
| 9 | Name samples in words (`#2665`), and only mark genuine forks (`#2633`) | Unchanged |
| 10 | Validate `node.summary` on `preview`, `column`, `cleave` and `demo` `step` nodes (N11) | **Widened in rev 4.** `preview` was not the only unvalidated `node.summary` in `parsePractice` |
| 11 | An end-of-run check: a submit-the-final-tube card outside `#practiceResult` evaluating whether the chosen tube holds cleaved target, whether identity was backed by a gel, and what the yield and elapsed time were (T1, T2) | **New in rev 3; DOM placement guarded in rev 4** so `#practiceResult` measurement regexes do not break |
| 12 | Write `modelVersion: '2'` on new sessions **and** accept `modelVersion: '1'` sessions in Historical mode, displaying recorded `last.summary` on `#practiceSample` as well as `#practiceResult` | **Corrected in rev 4.** Both halves are mandatory, not either/or. See below |
| 13 | Bind `#practiceResult` evidence strictly to the selected `sample.sampleId` along `practicePath`, and allow re-viewing the active column chromatogram without rewinding `practiceIndex` or forking an attempt (`#2663`) | **New in rev 4.** Keeps measurement text inside `#practiceResult` clean of extra chrome |
| 14 | Update `README.md:31-60` (five invalidated bullets) and `docs/SIM_MODEL.md` in lockstep, and reconcile the nine overlapping open/parked trainer issues | **New in rev 4.** Required by `AGENTS.md` Rule 4 and prevents colliding worker dispatches |
| — | ~~Rewrite both palette hints~~ | **Dropped in rev 2.** Only the prefix repeats |

Roughly four days in sequenced PRs.

**Item 12 is both halves, not either/or.** Revision 3 wrote "either the version bumps
or version 1 sessions are accepted with a flag." Neither half works alone:

- Bump `freshPractice` to `modelVersion: '2'` and tighten `parsePractice` to
  `s.modelVersion !== '2'`, and every saved `modelVersion: '1'` session throws
  `Unsupported session`, violating `AGENTS.md` backward compatibility and
  `docs/TRAINER_BATCH2.md §1` ("Batch 1 sessions must keep opening").
- Accept `modelVersion: '1'` in `parsePractice` without updating
  `practiceMeasurements` (`src/0917:27`), and reopening a v1 session displays live
  recalculated **v2** `U/mL` on `#practiceSample` right beside recorded **v1**
  `91.4 U` / `2.100 AU` in `#practiceResult` (`src/0916:66`).

New sessions must write `modelVersion: '2'`, `parsePractice` must accept
`modelVersion: '1'` in Historical mode, and `practiceMeasurements` must render the
recorded `last.summary` when `practiceSession.modelVersion === '1'`.

Item 6 carries a smaller version of the same trap. `restorePracticeDecisions` must go
on accepting `improvement`, `loss`, `little` and `unsure`, or existing notebook
fixtures and batch 2 session files stop loading, and blank predictions must remain
non-blocking (`prediction: null`). Note also that "which fraction holds the target" is
a question about a `column` step; a `cleave` step needs its own prompt or none.

**The exact checks these items collide with**, each needing an amendment with
justification and, for the numeric ones, Patrick's sign-off rather than auto-merge:

| Check | Asserts | Collides with |
|---|---|---|
| `test_0917_trainer_measure.js:110-113` | Post-cleavage A280 between 2.15 and 2.25 | Item 1. The bound is the N1 inflation written down as expected |
| `test_0917_trainer_measure.js:24`, `test_0911_trainer_session.js:222` | Summary ends ` U`, matching `/^\d+\.\d U$/` | Item 2, which moves to U/mL |
| `test_0911_trainer_session.js:220-222,444`, `test_0916_trainer_notebook.js:181` | `innerText('#practiceResult').trim()` matches anchored `/^\d+\.\d{3} AU$/` and `/^\d+\.\d U$/` | Items 11 and 13 (`#2663`). Putting sample labels, a `"View chromatogram"` button or the submit card inside `#practiceResult` breaks 4 checks (killed PRs `#2733` and `#2736`) |
| `test_0912_trainer_imac.js:18`, `test_0916_trainer_notebook.js:160` | Chromatogram `polyline` has exactly `240` coordinate pairs | Item 4 (N12), if `practiceTrace` changes total point count across unequal CV windows |
| `test_0912_trainer_imac.js:20,24,48-51` | `Peak height` present, a button labelled `Pool`, and volumes shrinking across repeated columns | Items 3 and 4, and Decision 1 (`Pool` → `Eluate`). Fixed-CV volumes do not shrink |
| `test_0916_trainer_history.js:91`, `test_0916_trainer_notebook.js:165` | `2996 µL`, `3000 µL` | Item 4 |
| `test_0917_trainer_measure.js:14,21,26,38,42`, `test_0916_trainer_history.js:50,57,91`, `test_0916_trainer_notebook.js:165` | Remaining-minute strings: `478 min`, `435 min`, `431 min`, `390 min`, `358 min`, `298 min` | Decision 4, if the `Remaining` row leaves `#practiceSample` and only `Elapsed` stays |
| `test_0912_trainer_reverse_imac.js:20` | `No visible bands` on the uncleaved flow-through | Item 5, which gives background a visible band |
| `test_0916_trainer_notebook.js:147-232` | Selects `'loss'`, `'unsure'`, `'improvement'` in `#practiceExpectation` and asserts blank predictions record `null` | Item 6, if UI `<option>` values change or predictions become mandatory |
| `test_0913_trainer_scenario.js:12` | `/Compare.*480/` on `#practiceGoal` | Item 7 |
| `test_0040_instrument_selection_and_wrap.js:157-192`, `test_0911_trainer_session.js:391-425`, `test_0914_trainer_demo_restore.js:18` | Immediately on `#practice` entry, `#practiceSeed` and `#practiceAssignmentId` are `.isVisible()`, accept `.fill()`, and have `clientWidth >= placeholder` | Item 8. Collapsing the bar inputs behind a closed disclosure gives `clientWidth === 0` and `.isVisible() === false`, breaking 3 suites before `#practiceIdentity` is even read |
| `test_0911_trainer_session.js` (22 reads, plus `/^Pool · /` at `:187,378`), `test_0913_trainer_scenario.js:20`, `test_0914_trainer_demo_restore.js:27,53,78`, `test_0916_trainer_notebook.js:125` | Read `innerText('#practiceIdentity')` | Items 8 and 9. Collapsing `#practiceIdentity` into a closed `<details>` hides its `innerText` in Chromium across four suites |
| `test_0916_trainer_history.js:52,64` | Asserts `'Attempt 1 ∥'` after running a second column on a single selected output (`Pool`) | Item 9 (`#2633`). The test hardcodes today's false-parallel bug |

**Documentation and queue sync (Item 14).** `README.md:31-60` currently carries five
claims that Option D and Decision 3 invalidate: the `Practice` button name (`:31`),
the `improvement / loss / little change / unsure` prediction options (`:39`),
`"Reopen a recorded observation for free"` (`:53`), `"compare a direct run with a
branch..."` (`:57`), and `"activity readout reports simulated units... shared time
budget"` (`:59`). Under `AGENTS.md` Rule 4, the PRs changing those behaviours must
update `README.md` and `docs/SIM_MODEL.md` together. Nine open or parked GitHub issues
also overlap Option D and Option B (`#2629`, `#2630`, `#2633`, `#2663`, `#2665`,
`#2669`, `#2671`, `#2672`, `#2673`); link or supersede them so the queue manager does
not dispatch conflicting branches.

Say plainly what D does not do: **it makes the trainer less misleading, not
scientifically sound.** N6 to N8 survive every item on this list.

### Option B. Keep the trainer, replace its engine with the instrument's

Replace `practiceColumn()` and `practiceCleavage()`, which are 108 lines, with calls
into the instrument engine. Keep the shell, the tree, the sample card, the notebook
and the prediction. Add comparison and the debrief. This is phase C7 of the
integration plan plus the two remaining Milestone 3 cards.

**It fixes the science, and revisions 3 and 4 show it is not a drop-in swap.**
Imidazole and buffer state (N7), column capacity and breakthrough (N8), a real loss
term (N6) and extinction weighting (N1) all come with `simulate()`. Executing
`simulate()` directly on 6.0 mL of `His6-SUMO-Standin` across `ni1` (1 mL) and `ni5`
(5 mL) revealed **two biochemical and engine couplings** that C7 must address:

1. **High-imidazole carryover (`250 mM`) breaks reverse IMAC, and its severity depends
   on column volume.** The scenario starts from a capture eluate at ~250 mM imidazole.
   Keep the present two-button palette without lowering imidazole before reverse IMAC,
   and `His6-SUMO`, `His6-Ulp1` and uncut fusion fail to bind cleanly (`simulate()`
   emits `nobind` and `samplebuf` warnings and dumps tagged material into the
   flow-through alongside cleaved `Standin`). Interestingly, revision 3's blanket
   claim that an uncleaved 250 mM capture eluate "binds nothing" is true on **`ni1`
   (1 mL, 6 CV plug → 88 percent lost to flow-through, 12 percent bound)**, **but not
   on Decision 1's `ni5` (5 mL, 1.2 CV plug)**, where 20 mM Buffer A overtakes the
   short sample plug inside the 3.5 mL mobile-phase volume and **re-adsorbs 64 percent
   (`6.30 / 9.80 mg`) onto the lower bed**. Either way, C7 needs one of two remedies:
   - **A third operation, buffer exchange or dialysis**, parked as `#2673`, teaching
     the buffer-carryover problem explicitly.
   - **Or cleavage states its own dialysis conditions**, cleaving with `His6-Ulp1`
     while dialysing into 20 mM imidazole binding buffer — which **tutorial module 5
     already teaches verbatim** right above the trainer handoff button
     (`src/0910:316-317,336`: *"Dialyze overnight at 4 °C with His6-Ulp1 to cut tag
     AND remove high imidazole"*; note `standinCase.costs.cleave.minutes` is currently
     `60`, not overnight).
2. **Untagged `Standin` lands 100 percent in `Wash` (`lost`), 0 percent in
   `Flow-through` (`plateaus`), on `ni5` unless `metalSites: 0` and a post-load chase
   window are set.** In `zImac` (`src/0923:112-120`), an untagged non-host protein
   (`tag: null`) with no explicit `metalSites` defaults to `stated = 0.8` ($z = 0.704$)
   weak background retardation. Combined with `ni5`'s 3.5 mL hold-up volume
   (`vm = 0.70 * 5.0`), running `simulate()` on 6.0 mL of cleaved `Standin` in 20 mM
   imidazole (`sample` phase `25–31 mL`, `wash` `31–81 mL`) puts **`0.00 mg` in
   `plateaus` and all `7.06 mg` in `lost` at `centerV = 37.29 mL`** (12.3 mL after
   injection starts, tailing to ~40 mL), and emits a `washloss` warning
   (`src/0925:650`: *"what comes off during the wash is lost, not collected as
   product"*) that assumes bind-and-elute mode and is backwards for reverse IMAC. When
   C7 wires `practiceColumn()` to `simulate()`, cleaved `Standin` needs
   `metalSites: 0`, `washloss` must not fire on an intentionally untagged
   reverse-IMAC product, and the `Flow-through` collection window must span `load`
   plus `1.5–2 CV` of post-load chase (tutorial module 5 collects `20.0 mL` at
   `src/0910:515`).

With those two couplings handled, Option B keeps a low-load novice interface in front
of a high-fidelity model, which is the standard pattern for this kind of teaching
tool, and it is the only option that can be *sequenced*, worked example to completion
problem to independent attempt, because the shell and the engine are separable.

Revision 1's objection, "two interfaces over one engine, maintained forever", is a
maintenance cost, not a teaching cost, and it is the cost worth paying. Option A
avoids it by deleting the novice interface.

### Option A. Retire the trainer, rebuild the exercise on the instrument

Re-costed, and it is third rather than first.

- It deletes the 90.4 percent of the trainer that is the exercise layer and rebuilds
  it, while Option B replaces the 9.6 percent that is physics.
- The instrument supplies **one of the eight pieces** an exercise layer needs, the
  per-tube composition, and that one has no interface reading it. There is no gel, no
  activity assay, no time budget, no per-sample mutable state, no decision tree, no
  prediction, no notebook and no sample card anywhere in `0921` to `0933`.
- Deleting the seven files builds and saves 49 KB, 1.8 percent, and then `#trainer`
  throws `ReferenceError: showPractice is not defined` at `src/0939:6`, `#practice`
  goes silently inert, and the tutorial's module 5 and 8 buttons throw.
- **It is not landable by the automation at all.** Twelve trainer suites carry 242
  passing checks, and the gate forbids deleting a check. Patrick would have to retire
  them by hand.
- It also points the lowest-expertise user at the highest-load interface in the app.

The scientific case for A is real and is the same case as for B, since both put the
instrument engine underneath. B gets it without the demolition.

### Option C. Build the open simulation the specification describes

Still last, and the judgment that it should be last is the part of revision 1 that
holds up best. The specification has doubled across three reviews while the shipped
palette stayed at two buttons. More specification will not close that gap. It is also
the highest element interactivity for a learner with no schema, so it is the right
eventual destination and the wrong front door.

### Two framings revision 1 stated and then failed to list as options

- **E. Two clearly named practice doors.** Revision 1 made a version of this its
  section 7 conclusion and then left it out of the options. Revision 2 framed it as a
  single Practice entry opening a chooser. **Revision 3 dropped the chooser**, because
  hiding either button breaks every suite that clicks it: twelve trainer suites (plus
  `test_0040_instrument_selection_and_wrap`) on `#practice` and ten instrument suites
  on `#homeInstrument`. Keeping both buttons directly clickable on `#home` and naming
  them properly costs nothing in tests and fixes the same confusion. It belongs in
  Option D.
- **F. The trainer as a shell that launches the instrument for each step.** Never
  considered. It would defuse the two-interfaces objection raised against B, by making
  the instrument the executor rather than a parallel product.

---

## 7. Recommendation

**Do Option D now, then move toward Option B. Do not rewrite.**

The reasoning is the project's own, not mine. `docs/GOALS.md` puts wrong numbers at
priority 2 and rewrites under what not to spend time on. Option D is almost entirely
wrong numbers and broken evidence display. Option B reaches the remaining science
through an engine that is already written, tested and in the build.

**And then stop and watch somebody use it.** The honest position, which revision 1
obscured by recommending a rewrite, is that **no student has ever used this app.**
Every argument in this document, mine and the reviewers', is inference from code and
screenshots. The cheapest decisive evidence available is five students going from the
tutorial's module 5 button into the trainer, thinking aloud, for one afternoon. That
settles the A-versus-B question empirically, and it would cost less than any option
here.

---

## 8. Decisions for Patrick

The reviews answered all five. The answers are recorded here as recommendations. The
decisions remain Patrick's.

1. **Approve the number changes.** Items 1, 2 and 4 of Option D alter reported values,
   which is your call under the repo's own rule.
   *Recommended: approve all three, with these definitions.* **A280:** weight by
   aromatic extinction, `seqExt` at `src/0923:21-23`, Gill and von Hippel, so that the
   fusion's coefficient equals the target's plus the tag's identically. Cleavage then
   moves A280 by the trace catalytic Ulp1 only, one or two percent, never 83.
   **Activity:** U/mL from `(fusion + target) / volume`, noise of eight to ten percent,
   and `standinCase.start` out of the denominator entirely, so the student has to
   multiply by volume themselves to judge recovery, which is what tutorial module 7
   teaches. **Volumes:** anchor to a nominal 5 mL Ni-NTA column, flow-through at load
   plus **1.5 to 2 CV** (`14–16 mL`, or `20 mL` matching `src/0910:515`, so the window
   already covers hold-up and chase when C7 switches to `simulate()`), wash 5 CV
   (`25 mL`), eluate 3 CV (`15 mL`), strip 2 CV (`10 mL`), and rename `Pool` to
   `Eluate`.

   **No new constants are needed, and this is the cleanest finding in the reviews.**
   `src/0910_tutorial.js:514-519,788,804` already carries a self-consistent set for
   His6-SUMO-Standin, for the same 6.0 mL capture pool the trainer starts from:

   | | Mass | Aromatics | ε280 | A280 0.1% | Specific activity |
   |---|---|---|---|---|---|
   | Standin | 50.4 kDa | 10 Trp, 22 Tyr | 87,780 | 1.741 | 130 U/mg |
   | His6-SUMO | 13.5 kDa | 0 Trp, 1 Tyr | 1,490 | 0.110 | none |
   | His6-SUMO-Standin | 64.0 kDa | sum of both | 89,270 | 1.395 | 102.4 U/mg |

   The set does the work of items 1 and 2 by itself. The coefficients are additive by
   construction, 87,780 plus 1,490, so cleavage cannot change A280 except by the trace
   Ulp1. Activity is 6.55 U/nmol for both the fusion and the free target, so it is
   conserved per mole and not per mass, which is the distinction tutorial module 7
   already teaches and the trainer currently contradicts. The start state follows:
   6.0 mL, 153 nmol, 9.80 mg of fusion with roughly 15 percent host background
   (`1.73 mg`), A280 about 2.68, about 167 U/mL.

   The His6-SUMO row is worth keeping for its own sake. One tyrosine and no tryptophan
   means free tag stains on Coomassie and is nearly invisible at 280 nm, which is
   exactly what module 6 at `src/0910:788` teaches and why on reverse IMAC `Flow-through`
   carries 76.4 percent of total UV absorbance·mL against 13.1 percent in `Eluate`
   (while a narrow `Eluate` peak can still rival a broad `Flow-through` plateau in raw
   mAU height, as `src/0910:291` illustrates).

   Using these rather than inventing a second set means a student crossing from module
   5 or 8 into the trainer meets the same protein, not a near-miss of it.
2. **What is the trainer actually for?** Conceptual understanding of where a protein
   goes, or procedural competence at the instrument? If it is the second, the concept
   belongs back in the tutorial and Option A becomes correct. Revision 1 assumed an
   answer to this rather than asking, and that assumption produced the wrong
   recommendation.
   *Recommended: two sequenced surfaces.* Trainer for workflow and diagnostic
   reasoning, which step next and where did the protein go and what evidence proves
   it. Instrument for method execution, how pH and gradient slope and capacity and
   pooling shape a separation. Going from tutorial quizzes straight into a 6,878-line
   UNICORN simulator skips exactly the bench logic beginners get wrong.
3. **One practice door, or two clearly sequenced ones?**
   *Recommended: two clearly named entries, left where they are.* `Practice` sitting
   next to `Practice on a simulated instrument` at `src/0060_body.html:148` makes the
   first sound vague, and its tooltip still promises NanoDrop decisions that do not
   exist. Rename them to a guided purification challenge that follows the tutorial and
   a simulated FPLC instrument, and fix the tooltip. **Do not put them behind a
   chooser.** Both ids are clicked directly by twenty-three suites, so a chooser turns
   an afternoon of work into a test migration. The replacement tooltip has to stay at
   or above 25 characters and still match `/simulated|trainer|exercise/i`, which
   `test_0914_trainer_entry.js:229-233` asserts.
4. **Does the budget stay?** It currently restricts without teaching.
   *Recommended: keep it as a tracked cost, not a lockout.* Blocking a student with
   `Insufficient time or material` after three gels punishes exploration and teaches
   nothing. Keep volume depletion physical, since you cannot load from an empty tube,
   show elapsed bench time, and report it when the final tube is submitted.
5. **Can the seam test run?** Five students, one afternoon, tutorial into trainer.
   *Recommended: after Option D (including items 11 and 13), before C7.* Running it
   now just surfaces the 83 percent A280, the stale gel left on screen when changing
   tubes, the blank flow-through lane, the `Pool 95.0` spoiler and a goal line the
   interface cannot support. Fixing Option D plus the end-of-run check makes the seam
   honest enough that five think-aloud sessions will settle how much of Option B
   students actually need.

---

## 9. What revision 1 got wrong

Recorded so the reversal can be checked rather than trusted.

| Claim in revision 1 | Status |
|---|---|
| "Two practice systems and the weaker one owns the front door" | **Retracted.** The front door is the project manager. The trainer's real entry is the tutorial's own button |
| Recommendation of Option A | **Reversed.** It rebuilds 90.4 percent of the trainer, breaks the tutorial, and is unlandable under the test gate |
| "7,287 lines across src/0921 to 0933" | Wrong. 6,878. The figure included `0920_example_data.js` |
| "Milestones 3 and 4 remain entirely unbuilt" | Wrong. Prediction and the notebook shipped in batch 2. Revision 1 praised both elsewhere in its own text while citing an 11-day-old status doc saying they did not exist |
| "`src/0918_trainer_export.js` and `0919_trainer_debrief.js` do not exist" | Invented filenames. Only the number range is reserved |
| "Both hints say the same thing" | Wrong. Only the `Guided default ·` prefix repeats. The fix is dropped |
| "Every A280 is wrong by a factor of two" | Wrong. `signal` is unitless normalised parts, so there is no correct A280 to be 2x from. The real defect is N1 |
| "A rational student never runs a gel" | Wrong. The gel is the only readout that resolves cleavage state, because A280 and the activity assay both sum fusion and target |
| "Remove the gel caption" | Harmful as written. It would leave a decorative picture and no reachable evidence |
| "Make volumeFactors sum to the load" | Wrong target. Fixes the arithmetic and keeps the physics wrong |
| "A working Bench export" in the instrument | Overstated. A CSV, and the `"Simulated"` marker it writes is read nowhere |
| "Four of seven pilot tasks" | Three |
| Scored options against G1 to G4 | Those come from a Claude-authored planning doc. Patrick's own `docs/GOALS.md` was never consulted, and it rules out rewrites |
| Tiebreak: "makes the strongest code the default experience" | The wrong criterion for a question about student confusion |

Claims that survived review unchanged: the peak-height giveaway, the activity-assay
unit bug, the non-conserved volumes, the `∥` marker, the prediction box being wasted,
the unsupported goal line, the keep-list in section 5, and the judgment that Option C
should be last.

---

## 10. What revision 2 got wrong

Found by executing the trainer's model rather than reading it.

| Claim in revision 2 | Status |
|---|---|
| N11, that a hand-edited session imports fabricated measurements as `● Measured`, and Option D item 10 to fix it | **Mostly retracted.** `parsePractice` recomputes and `practiceSummaryMatches` rejects to ±0.001 AU. `999.999 AU` throws. The item was a no-op for measurements; only non-measurement `node.summary` strings remain unvalidated |
| T2, that retaining all four fractions violates specification section 6 | **Retracted.** Section 8 asks for exactly that behaviour, and it is correct. The missing consequence is a commitment step and the broken `∥` accounting, `#2671` |
| "modules 4 and 7" in section 1 | Wrong. Those are 0-indexed source values. The UI modules are 5 and 8. Section 7's "module 5" was right |
| Option D item 3, delete the peak-height caption | Harmful as written. It is the accessible text alternative required by specification section 21, and in real reverse IMAC (`src/0910:291`) a narrow bound peak can still rival a broad flow-through plateau in mAU height even though flow-through carries 76.4 percent of UV area. Replace the ranking, keep the alternative |
| Option B "fixes the science for free" | Overstated. Honest imidazole modelling breaks reverse IMAC under the present two-button palette. C7 needs a buffer-exchange operation or a redefined cleavage step |
| Option D as a complete first pass | Incomplete. It leaves the exercise with no completion state. The end-of-run check is now item 11 |
| Option D landability, "six collide with passing checks" | Right in kind, vague in fact. The exact colliding checks are now tabulated in section 6 |
| Session replay compatibility | Not considered. Changing the numbers invalidates every saved `modelVersion: '1'` session |

Claims that survived this review unchanged: the line counts, 1,123 trainer lines with
108 of physics against 6,878 instrument lines; the tutorial dependency; defects N1 to
N10 and all of section 4; the warning that the naive activity fix destroys the gel's
unique role; and the strategic reversal itself.

### Stale lines revision 3 carried over, caught on the sixth pass

Each of these contradicted a correction made elsewhere in the same revision, which is
the characteristic failure of a document revised in place.

| Line | Fix |
|---|---|
| N3 still said "delete the caption" while section 6 and section 10 called deleting it harmful | Now says replace the ranking, keep the alternative |
| T3 still said two giveaways "should go" | Replaced or removed |
| Option A still said "module 4 and 7 buttons" | Modules 5 and 8 |
| Decision 3 recommended Option E and then described something Option E was not | Option E redefined as two named doors, chooser dropped, with the suite-collision reason |
| T4 to T7 cited `goals.md` for the transfer requirement | Specification section 23. Citing the planning doc is the error section 9 charged against revision 1 |
| "Eleven defects" in the lead, after N11 was narrowed | Reconciled with section 2's actual defect count |
| N1 cited `src/0925:682` alone | Added `1209-1214`, where absorbance is actually multiplied by `ext` |

---

## 11. What revision 3 missed

Found on a seventh pass by executing the instrument's `simulate()` engine on
`His6-SUMO-Standin` (revision 3 had executed only the trainer's toy functions) and by
auditing all 239 test suites, `README.md` and the open trainer issue queue.

| Blind spot in revision 3 | What executing the code and auditing the suites showed |
|---|---|
| Missed `#2663`: stale evidence on `#practiceInput` change, chromatogram erasure on measurement, and silent branch-forking when re-viewing the trace | Switching `Current sample` (`src/0915:126-129`) leaves the previous tube's gel or A280 in `#practiceResult`; measuring advances `practiceIndex` off `column` and wipes the trace (`src/0915:93`); clicking `column` in `#practiceTree` rewinds the measurement and forks `Attempt 2` on the next measurement (`src/0916:21`). Now in section 4 and Option D item 13. Two PRs (`#2733`, `#2736`) failed CI here because four checks assert anchored `/^\d+\.\d{3} AU$/` and `/^\d+\.\d U$/` on `innerText('#practiceResult')` — which also forbids putting item 11's submit card inside `#practiceResult` |
| Did not execute `simulate()` for Option B (Phase C7): missed untagged `Standin` landing 100% in `Wash` (`lost`) on `ni5` and column-size dependence of 250 mM imidazole | In `zImac` (`src/0923:112-120`), untagged `Standin` (`tag: null`, no `metalSites: 0`) gets default `stated = 0.8` ($z = 0.704$), so on `ni5` (3.5 mL hold-up) all `7.06 mg` elutes at `37.29 mL` inside `Wash` (`lost`, `0.00 mg` in `plateaus`) with a backwards bind-and-elute `washloss` warning (`src/0925:650`). And 6 mL at 250 mM imidazole loses 88% on `ni1` (1 mL) **but still binds 64% on `ni5` (5 mL)** as Buffer A overtakes the 1.2 CV sample plug. Decision 1's `Flow-through` window is widened to `load + 1.5–2 CV` (`14–16 mL` or `20 mL`), and C7's `metalSites: 0` + `washloss` requirements are recorded in section 6 |
| Missed `practiceTrace` (`N12`): hardcoded `0–12 mL` X-axis and total-amount peak heights | `practiceTrace` (`src/0912:17-24`) plots four 3 mL Gaussians (`0–12 mL`) with height = total `practiceSignal(sample)`. That only agreed with `A280` when all four fractions were `3000 µL`; unequal CV volumes break both the axis and Beer-Lambert height scaling (and two checks assert `240` polyline points). Also noted in N1: on current `main`, N1 ranks post-cleavage reverse-IMAC `Pool` (`99.6`, `2.011 AU`) *above* `Flow-through` (`91.8`, `1.822 AU`) |
| Recommended tutorial lane `'FT2'` (`src/0910:409`) for background in N5, and missed molar vs mass Coomassie staining | `'FT2'` is 13-band crude lysate; `Capture eluate` (`'A10'`) draws zero background bands despite `background: 15`, so `'FT2'` creates 12 lysate bands out of nowhere on the flow-through. Background must use `'A9'`'s co-purifying ~70 kDa band (`src/0910:411`) consistently across all background-bearing tubes, and `bandOpacity` (`src/0917:80-85`) must weight by `parts * mass_kDa / volume` rather than total moles (`#2672`) |
| Framed Option D item 12 (`modelVersion`) as either/or, and narrowed item 10 to `preview` alone | Bumping to `'2'` without accepting `'1'` breaks Batch 1 files (`TRAINER_BATCH2.md §1`); accepting `'1'` without updating `practiceMeasurements` (`src/0917:27`) shows live v2 `U/mL` on `#practiceSample` beside saved v1 `91.4 U` in `#practiceResult`. Both halves are required. And `parsePractice` (`src/0911:83-108`) also leaves `column`, `cleave` and `demo` `step` summaries unvalidated |
| Missed four test-suite collision groups in section 6 | Collapsing `#practiceSeed` and `#practiceAssignmentId` (item 8) breaks `test_0040_instrument_selection_and_wrap:157-192` (`clientWidth === 0`), `test_0911_trainer_session:391-425` (`.isVisible()`) and `test_0914_trainer_demo_restore:18` (`.fill()`); fixing false `∥` (item 9) collides with `test_0916_trainer_history:52,64`; changing `#practiceExpectation` or making predictions mandatory (item 6) collides with `test_0916_trainer_notebook:147-232` (and all 12 trainer suites if blocking) |
| Missed `README.md` (`AGENTS.md` Rule 4), `docs/SIM_MODEL.md`, and nine overlapping open/parked issues | Five bullets in `README.md:31-60` contradict Option D and Decision 3, and `#2629`, `#2630`, `#2633`, `#2663`, `#2665`, `#2669`, `#2671`, `#2672`, `#2673` overlap Option D/B and must be linked or superseded (item 14) |
