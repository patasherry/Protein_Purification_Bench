# The practice experience: evaluation and remake options

**Revision 3, 2026-12-30.** Revision 1 was reviewed from four angles and reversed in
revision 2. Revision 2 was then reviewed again, by an agent that ran the trainer's
model directly against `d7548ea` rather than reading it. **That review upholds the
reversal and finds three errors in revision 2 itself, one of which retracts a defect
and one of which retracts a teaching claim.** It also finds two traps that would have
cost PR cycles. Sections 9 and 10 record what each revision got wrong.

The direction is unchanged. The content of both recommended options has changed:
Option D gains an end-of-run check and a `modelVersion` bump, loses its import item,
and has its caption item rewritten. **Option B is no longer free**, for a biochemical
reason given in section 6.

A sixth pass then copy-edited revision 3 itself, finding five stale revision 2 lines
that had survived the rewrite and contradicted their own corrections, two missing
collision entries, and one anchor that removes the need to invent any constants at
all. Those are folded in here and listed at the end of section 10.

Verified against the built app at `d7548ea`. `node tools/build.js --check` rebuilds it
byte-identically, so the line references below are citable. Revision 3's numeric
claims were confirmed by executing `practiceSignal`, `practiceColumn`,
`practiceCleavage`, `practiceRecovery`, `practiceLane` and `parsePractice` outside the
browser, not by inspection.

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
would end a thoughtful student's trust in everything else on the screen. Ten defects,
plus one import check now narrowed to almost nothing, are listed in section 2.

**Nothing the student does has a consequence, and nothing they conclude gets a
reply.** There is no point at which the exercise ends and says whether the target was
found, so no choice is ever scored. The notebook stores three fields and prints them
back without evaluating anything. The app in the same repository, `0910_tutorial.js`,
gives targeted feedback on every wrong quiz answer. The trainer is a regression from
its own neighbour.

Revision 2 blamed this on the sample map retaining all four fractions. **That was
wrong, and revision 3 retracts it.** Keeping every tube is what specification section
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
volume: flow-through is roughly load plus void, and wash, elution and strip are counts
of CV. A knock-on artifact is the fabricated 1.65-fold concentration in the Pool, which
looks plausible and is pure arithmetic.

### N5. The gel contradicts itself and the other readouts

Three separate faults, verified by rendering:

- The IMAC flow-through returns lane `'blank'` from `practiceLane`
  (`src/0913:28-37`), because the function ignores `background`. The panel says "No
  visible bands" while A280 on the same tube reads 0.090. Two readouts disagree.
- On a reverse-column wash, all four bands render at opacity 0.10 to 0.12, invisible,
  while the caption claims bands at 64, 50.4, 27 and 13.5. The caption is computed
  from the band list, not from what was drawn.
- The ladder carries no masses, so the one skill being taught, reading a band against
  a ladder, is the thing removed. The tutorial already has a correct 13-band lane at
  `src/0910:409`, unused here.

Band intensity also uses total parts in the fraction rather than concentration times
the 20 µL charged, which removes the reason to concentrate before gelling.

### N6 to N11, in brief

| | Defect | Where |
|---|---|---|
| N6 | No loss term anywhere. Every profile array sums to exactly 1.0, so "where did the target go" has exactly one possible answer, another fraction | `src/0913:20` |
| N7 | No imidazole or buffer state. The start is an IMAC *eluate* and the first operation offered is another nickel column, rewarded with 92 percent binding. In reality it would bind nothing. The instrument models this properly | `src/0923:91,124-129` |
| N8 | Infinite column capacity. No saturation, no breakthrough. The instrument has both | `src/0925:507-536` |
| N9 | `Math.min(5, enzyme + 5)` caps protease, so a second cleavage adds none, and the protease is free and never consumed | `src/0912:63` |
| N10 | "Pool" is presented as a place the protein already is. In a real purification pooling is the judgement the student is supposed to make. This teaches a misconception, and the label gives the answer as effectively as the caption in N3 | `src/0913:18` |
| N11 | **Narrowed in revision 3, and mostly retracted.** Forged measurements do not import. `parsePractice` recomputes every summary and `practiceSummaryMatches` rejects a mismatch outside ±0.001 AU or ±0.1 U, so `999.999 AU` throws `Invalid measurement summary`, and `practiceMeasurements` redraws `● Measured` from `practiceInventory` rather than trusting the file. What remains unvalidated is the `preview` summary string, which renders in `#practiceResult` and not as a measurement | `src/0911:62,78-83`, `src/0917:12-20,25-29` |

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

**Revision 3 sharpens this into the one missing piece that matters most.** The
exercise has no completion state. A student can run every operation, measure
everything, fill the notebook, and never be told whether they ended up holding
purified target. Prediction feedback, Option D item 6, closes the loop on individual
steps. It does not close the loop on the exercise. A card that asks the student to
submit a final tube and then evaluates it is roughly forty lines and is what makes the
rest of Option D worth testing on students.

### T2. Nothing can go wrong, but not for the reason revision 2 gave

**Retracted and replaced.** Revision 2 said retaining all four column outputs violates
the specification. It does not. Specification section 8 explicitly asks for every
output to stay in the sample inventory so a student can inspect or work several tubes
from one run, which is what an ice rack is. Revision 2 cited section 6 against section
8 and did not notice the conflict was in its own reading.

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

## 4. Interface wording

| On screen | Problem |
|---|---|
| `Pool · 2f89b2` | A UUID fragment as a sample name, in the dropdown the student uses constantly |
| `Attempt 1 ∥ gel` | Fires whenever `conditions.input` differs from the parent's output, which includes the ordinary case of measuring a fraction. The symbol marks things that are not parallel work |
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

### Option D. Fix the numbers and the goal line. Do this first, under every other option

Revision 1's list of eight is corrected here. Three items changed, two were wrong.

| | Fix | Change from revision 1 |
|---|---|---|
| 1 | Weight A280 by per-species extinction so cleavage stops creating absorbance (N1) | **New, and the most important** |
| 2 | Activity in U/mL from the sample in hand, keeping fusion and target together (N2) | Qualified. The naive fix breaks the gel |
| 3 | Replace the ranked peak heights with a neutral statement of the collection windows, keeping a text alternative in `#practiceResult` (N3) | **Rewritten in revision 3.** Deleting the caption removes the accessible alternative that specification section 21 requires and that an existing check asserts |
| 4 | Give the column a nominal CV and derive tube volumes from it (N4) | **Rewritten.** "Make the factors sum to 1" was wrong |
| 5 | Masses on the ladder, a lane for background, caption derived from what rendered (N5) | **Rewritten.** Deleting the caption alone would leave no evidence at all |
| 6 | Make the prediction specific and binding, then show it against the result (T3) | **New, and the cheapest high-value item** |
| 7 | Rewrite the goal line to something the interface supports | Promoted from a footnote |
| 8 | Collapse session seed, assignment ID and UUID behind one control | Unchanged |
| 9 | Name samples in words, and only mark genuine forks | Unchanged |
| 10 | Validate the `preview` summary string, the one string `parsePractice` still trusts (N11) | **Narrowed in revision 3.** Measurement validation is already implemented and the item as written was a no-op |
| 11 | An end-of-run check: a submit-the-final-tube card evaluating whether the chosen tube holds cleaved target, whether identity was backed by a gel, and what the yield was (T1, T2) | **New in revision 3, and the highest-leverage item here.** Roughly forty lines, and the only one that turns the exercise into a loop |
| 12 | Bump `modelVersion` to `2`, or accept and flag version 1 sessions | **New in revision 3.** Mandatory, not optional. See below |
| — | ~~Rewrite both palette hints~~ | **Dropped.** Only the prefix repeats |

Roughly three days, plus item 11.

**Item 12 is a correctness requirement, not housekeeping.** `parsePractice` validates
a saved session's summary strings against live math. Items 1, 2 and 4 change that
math, so every session saved under `modelVersion: '1'` will throw
`Invalid measurement summary` on reopen the moment they merge. Either the version
bumps or version 1 sessions are accepted with a flag. Anything else silently breaks
saved student work, which is worse than any defect on this list.

Item 6 carries a smaller version of the same trap. `restorePracticeDecisions` must go
on accepting `improvement`, `loss`, `little` and `unsure`, or existing notebook
fixtures and batch 2 session files stop loading. Note also that "which fraction holds
the target" is a question about a `column` step. A `cleave` step needs its own prompt
or none.

**The exact checks these items collide with**, each needing an amendment with
justification and, for the numeric ones, Patrick's sign-off rather than auto-merge:

| Check | Asserts | Collides with |
|---|---|---|
| `test_0917_trainer_measure.js:110-113` | Post-cleavage A280 between 2.15 and 2.25 | Item 1. The bound is the N1 inflation written down as expected |
| `test_0917_trainer_measure.js:24`, `test_0911_trainer_session.js:222` | Summary ends ` U`, matching `/^\d+\.\d U$/` | Item 2, which moves to U/mL |
| `test_0912_trainer_imac.js:20,24,48-51` | `Peak height` present, a button labelled `Pool`, and volumes shrinking across repeated columns | Items 3 and 4. Fixed-CV volumes do not shrink |
| `test_0916_trainer_history.js:91`, `test_0916_trainer_notebook.js:165` | `2996 µL`, `3000 µL` | Item 4 |
| `test_0917_trainer_measure.js:14,21,26,38,42`, `test_0916_trainer_history.js:50,57,91`, `test_0916_trainer_notebook.js:165` | Remaining-minute strings: `478 min`, `435 min`, `431 min`, `390 min`, `358 min`, `298 min` | Decision 4, if the `Remaining` row leaves `#practiceSample` and only `Elapsed` stays |
| `test_0912_trainer_reverse_imac.js:20` | `No visible bands` on the uncleaved flow-through | Item 5, which gives background a lane |
| `test_0913_trainer_scenario.js:12` | `/Compare.*480/` on `#practiceGoal` | Item 7 |
| `test_0911_trainer_session.js` throughout, 22 reads plus `/^Pool · /` at `:187` and `:378`, and `test_0913_trainer_scenario.js:20`, `test_0914_trainer_demo_restore.js:27,53,78`, `test_0916_trainer_notebook.js:125` | Read `innerText('#practiceIdentity')` | Items 8 and 9. Collapsing the identity block into a closed `<details>` hides its `innerText` in Chromium, so item 8 breaks every one of these by construction. Four suites, not one |

Say plainly what D does not do: **it makes the trainer less misleading, not
scientifically sound.** N6 to N8 survive every item on this list.

### Option B. Keep the trainer, replace its engine with the instrument's

Replace `practiceColumn()` and `practiceCleavage()`, which are 108 lines, with calls
into the instrument engine. Keep the shell, the tree, the sample card, the notebook
and the prediction. Add comparison and the debrief. This is phase C7 of the
integration plan plus the two remaining Milestone 3 cards.

**It fixes the science, and revision 3 shows it is not free.** Imidazole and buffer
state (N7), column capacity and breakthrough (N8), a real loss term (N6) and
extinction weighting (N1) all come with the engine.

**But turning on N7 breaks the exercise, and this is the most important finding in
revision 3.** The scenario starts from a capture eluate at roughly 250 mM imidazole.
Model imidazole faithfully and keep the present two-button palette, and the second
nickel column binds nothing: His6-SUMO, His6-Ulp1 and uncut fusion all wash straight
through together with the cleaved target, and reverse IMAC fails to separate anything.
The teaching case Patrick named on 2026-12-17, running a nickel column without
cleaving first, stops working for the wrong reason.

So C7 cannot land alone. It needs one of two things alongside it:

- **A third operation, buffer exchange or dialysis**, parked as `#2673`. This is the
  honest version, since the buffer problem between steps is one of the things the
  trainer is supposed to teach.
- **Or the cleavage step states its own conditions**, cleaving with His6-Ulp1 during
  dialysis into 20 mM imidazole binding buffer, which is the standard wet-lab SUMO
  protocol. Cheaper, and it explains to the student exactly why the post-cleavage
  column binds when the capture eluate would not.

Either is small. Neither is optional, and neither is currently scheduled.

It also keeps a low-load novice interface in
front of a high-fidelity model, which is the standard pattern for this kind of
teaching tool, and it is the only option that can be *sequenced*, worked example to
completion problem to independent attempt, because the shell and the engine are
separable.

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
  single Practice entry opening a chooser. **Revision 3 drops the chooser**, because
  hiding either button breaks every suite that clicks it: twelve trainer suites on
  `#practice` and ten instrument suites on `#homeInstrument`. Keeping both buttons
  directly clickable on `#home` and naming them properly costs nothing in tests and
  fixes the same confusion. It belongs in Option D.
- **F. The trainer as a shell that launches the instrument for each step.** Never
  considered. It would defuse the two-interfaces objection raised against B, by making
  the instrument the executor rather than a parallel product.

---

## 7. Recommendation

**Do Option D now, then move toward Option B. Do not rewrite.**

The reasoning is the project's own, not mine. `docs/GOALS.md` puts wrong numbers at
priority 2 and rewrites under what not to spend time on. Option D is almost entirely
wrong numbers. Option B reaches the remaining science through an engine that is
already written, tested and in the build.

**And then stop and watch somebody use it.** The honest position, which revision 1
obscured by recommending a rewrite, is that **no student has ever used this app.**
Every argument in this document, mine and the reviewers', is inference from code and
screenshots. The cheapest decisive evidence available is five students going from the
tutorial's module 5 button into the trainer, thinking aloud, for one afternoon. That
settles the A-versus-B question empirically, and it would cost less than any option
here.

---

## 8. Decisions for Patrick

Revision 3's reviewer answered all five. The answers are recorded here as
recommendations. The decisions remain Patrick's.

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
   plus one CV, wash 5 CV, eluate 3 CV, strip 2 CV, and rename `Pool` to `Eluate`.

   **No new constants are needed, and this is the cleanest finding in six reviews.**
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
   6.0 mL, 153 nmol, 9.80 mg of fusion with roughly 15 percent host background,
   A280 about 2.68, about 167 U/mL.

   The His6-SUMO row is worth keeping for its own sake. One tyrosine and no tryptophan
   means free tag stains hard on Coomassie and is nearly invisible at 280 nm, which is
   exactly what module 6 at `src/0910:788` teaches and exactly the reason the gel is
   the only readout that resolves cleavage state.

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
   chooser.** Both ids are clicked directly by twenty-two suites, so a chooser turns an
   afternoon of work into a test migration. The replacement tooltip has to stay at or
   above 25 characters and still match `/simulated|trainer|exercise/i`, which
   `test_0914_trainer_entry.js:229-233` asserts.
4. **Does the budget stay?** It currently restricts without teaching.
   *Recommended: keep it as a tracked cost, not a lockout.* Blocking a student with
   `Insufficient time or material` after three gels punishes exploration and teaches
   nothing. Keep volume depletion physical, since you cannot load from an empty tube,
   show elapsed bench time, and report it when the final tube is submitted.
5. **Can the seam test run?** Five students, one afternoon, tutorial into trainer.
   *Recommended: after Option D and item 11, before C7.* Running it now just surfaces
   the 83 percent A280, the blank flow-through lane, the `Pool 95.0` spoiler and a
   goal line the interface cannot support. Two or three small PRs plus the end-of-run
   check make the seam honest enough that five think-aloud sessions will settle how
   much of Option B students actually need.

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

Found by executing the model rather than reading it.

| Claim in revision 2 | Status |
|---|---|
| N11, that a hand-edited session imports fabricated measurements as `● Measured`, and Option D item 10 to fix it | **Mostly retracted.** `parsePractice` recomputes and `practiceSummaryMatches` rejects to ±0.001 AU. `999.999 AU` throws. The item was a no-op. A residual hole remains in the `preview` string only |
| T2, that retaining all four fractions violates specification section 6 | **Retracted.** Section 8 asks for exactly that behaviour, and it is correct. The missing consequence is a commitment step and the broken `∥` accounting, `#2671` |
| "modules 4 and 7" in section 1 | Wrong. Those are 0-indexed source values. The UI modules are 5 and 8. Section 7's "module 5" was right |
| Option D item 3, delete the peak-height caption | Harmful as written. It is the accessible text alternative required by specification section 21, and after cleavage UV genuinely shows two peaks, so UV alone is ambiguous without a gel. Replace the ranking, keep the alternative |
| Option B "fixes the science for free" | Overstated. Honest imidazole modelling breaks reverse IMAC under the present two-button palette. C7 needs a buffer-exchange operation or a redefined cleavage step |
| Option D as a complete first pass | Incomplete. It leaves the exercise with no completion state. The end-of-run check is now item 11 |
| Option D landability, "six collide with passing checks" | Right in kind, vague in fact. The seven named checks are now tabulated in section 6, including one that item 8 breaks by construction |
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
| Decision 3 recommended Option E and then described something Option E was not | Option E redefined as two named doors, chooser dropped, with the 22-suite reason |
| T4 to T7 cited `goals.md` for the transfer requirement | Specification section 23. Citing the planning doc is the error section 9 charged against revision 1 |
| "Eleven defects" in the lead, after N11 was narrowed | Ten plus one narrowed check |
| N1 cited `src/0925:682` alone | Added `1209-1214`, where absorbance is actually multiplied by `ext` |

Revision 3's substantive claims survived this pass unchanged, including the imidazole
finding, the `modelVersion` requirement and the end-of-run check.
