# Virtual Bench Trainer: specification draft

A simulated purification a student works through inside Protein Purification Bench,
producing instrument files they then analyse with the Bench's own tools, plus a
step behaviour predictor sharing the same engine.

Rewritten 2026-12-18 after a second external review. Earlier versions were patched
repeatedly and had drifted out of agreement with themselves. Section 24 records what
changed and why. This document describes the current design only.

## Decisions settled

| Decision | Choice | Section |
|---|---|---|
| Audience | New lab student, written for an undergraduate | 2 |
| Structure | Open simulation, not a fixed pipeline | 5 |
| First scenario | The tutorial's His6-SUMO-Standin, starting at the capture eluate | 3, 22 |
| Act 1 input | Example proteins ship with it, upload optional, from scenario two on | 3 |
| Fidelity | Only decisions with modelled consequences reach the interface | 6 |
| The tag lesson | Reverse IMAC, product expected in the flow-through | 7 |
| Expression host | BL21(DE3) | 4 |
| Code location | Engine as `src/` sections, trainer as a mode inside the app | 16 |
| Predictive side | Predicts step behaviour, never prescribes a route | 20 |
| Build order | Student pilot before the public predictor | 22 |
| Coaching | Guided warns, Open does not, model limits are never suppressed | 15 |
| Document split | This file owns product decisions, the companion owns UI, performance and prior art | below |

**Documentation rule, adopted 2026-12-18 after three revisions of drift.** This
specification owns the product decisions: the roadmap, the difficulty policy, the
storage and replay contract, the evidence classification. The companion document owns
interface layouts, performance implementation notes and prior art, and refers to the
sections here rather than restating them. Nothing in the list above is defined twice.
Most of the contradictions found across three reviews came from duplicating decisions
in both files.

## 1. What this is

The valuable coupling is narrow: the simulator's output is a **real instrument file
the Bench already parses**. The simulator is the AKTA, the Bench is the laptop you
carry the file to. So the trainer must be a data generator, not a click tour with
arrows pointing at buttons. A tour teaches where the buttons are. A simulator teaches
why the yield was 12 percent.

## 2. Who it is for

A new student joining the lab, written so an undergraduate with one biochemistry
course can work through it unaided.

- **Teach, do not assume.** Every decision carries a short "why this matters",
  available on demand, never blocking.
- **Failure must be cheap and repeatable.** Going back and taking the other branch is
  the core mechanic, not a convenience.
- **No grade book.** A debrief naming what went wrong and what it cost, shareable as
  a one-page summary rather than a score.
- **Make reasoning visible.** What the student expected, what they observed, and how
  confident they are, are recorded alongside the result (Sections 12 and 13).

## 3. What the repository already provides

Verified at commit `0b7080e`. These are facts the design has to fit, not preferences.

**An interactive tutorial, already teaching this lesson.** `src/0910_tutorial.js` is
995 lines built on a His6-SUMO-Standin example: a 64.0 kDa fusion, a 50.4 kDa target,
a 13.5 kDa tag, BL21(DE3), a cleavage schematic with a before-and-after Ulp1 toggle,
a reverse-IMAC chromatogram with the flow-through at B2 to B6, gel panels, and a
purification table. The trainer **starts where this ends**, handing the student the
capture eluate.

**Molar recovery, already worked out there.** The tutorial computes step yield on the
target in moles and states why: cutting a 13.5 kDa tag off a 64.0 kDa fusion removes
21.1 percent of each molecule's mass, so a mass-based figure counts that as lost
target. It also warns against computing yield from A280 total protein across any step
that changes purity. The engine adopts both rules.

**A tutorial mode with its own routing and storage.** `src/0800_home.js` keeps
`#tutorial` in the address so a reload reopens at the saved module, with `tutHash()`
and `leaveWorkspace()` handling entry and exit, and tutorial progress in its own
`localStorage` key. A trainer mode follows this pattern exactly and needs no new
scaffolding.

**A build.** `tools/build.js` joins `src/` into
`protein-purification-bench.html`. Shared code is therefore a solved problem: engine
sections live in `src/` and the build inlines them.

**A gate that limits what the automation may touch.** Checked against the regex in
`.github/rules.json`:

| Path | Automation may change it |
|---|---|
| `src/0930_sim_engine.js` | Yes |
| `trainer/bench-trainer.html` | No |
| `tools/build.js` | No |
| `.github/rules.json` | No, and never |

**A test rule that rules out headless increments.** `AGENTS.md` line 120: tests drive
the app only through its UI and DOM, never internal functions. The one exception,
`91_math_truth` calling through `tests/lib/math.js`, explicitly *adds to* the UI check
a numerical fix needs and does not replace it. Every PR must also have at least one
check that fails on main and passes on the branch.

**Consequence, and it reshapes the roadmap.** A phase that delivers pure functions
with no visible behaviour cannot land through the automation at all. The engine has to
grow behind a visible surface from the first pull request. Section 22 is built that
way.

## 4. The protein and the background

From scenario two on, the student brings a protein. Computed from their file, not
authored:

| Property | Source |
|---|---|
| Molecular weight, pI, GRAVY, Cys count | Sequence |
| Extinction coefficient at 280 nm | Trp, Tyr and Cys content, ProtParam method |
| Asymmetric-unit observation | PDB, which the app already reports. Not an oligomeric state: see the guard below |

Examples ship with it so a student with nothing to hand is not stopped at the first
screen: GFP as the forgiving run, the T1 lipase that ties to Section 19, and one
deliberately awkward protein still to be chosen.

**The contaminant background comes from a host table, not from the sequence.** Host:
BL21(DE3). Sources and the species list are in the companion document.

### Two honesty guards

**Expression level and soluble fraction are not predicted.** Nobody can do this
reliably from sequence. The simulator assigns a plausible value and the interface
labels it, at the point the number appears, as this simulation's assumption rather
than a prediction about the student's protein.

**A PDB upload earns no solubility bonus.** An earlier draft gave one, reasoning that
a deposited structure shows the protein behaved. That does not follow. The Bench
computes asymmetric-unit mass (`auMass` in
`src/0560_protein_sequence_properties_and_pdb_stru.js`), which establishes neither the
solution assembly nor soluble expression in the chosen host, and crystallisation often
follows refolding or a different construct.

## 5. Open simulation, not a fixed pipeline

The student chooses what to do next from a palette. They design the prep and find out
whether it worked.

**What it buys.** Strategy rather than procedure: orthogonality, order, and the volume
and buffer problem between steps.

**What it costs.** No single correct path, so there is no computed optimum to grade
against (Section 14). Students attempt nonsense, so every nonsensical action must
return something plausible rather than an error (Section 15). And an open simulation
gets probed, so the model needs a declared reach (Section 15).

**Build the open structure from the first commit even though the first palette is
tiny.** A state machine over sample state is cheap. Retrofitting openness onto a
hardcoded pipeline is a rewrite.

## 6. Where is my protein, and which controls exist

Every operation **splits** the sample into named outputs, and the student chooses
which to carry forward:

| Operation | Outputs |
|---|---|
| Lysis | Supernatant, pellet |
| Any column | Pool, flow-through, wash, strip |
| Concentration | Retentate, filtrate |
| Cleavage | One sample, composition changed |

Picking the wrong output loses everything, and the student finds out only when they
next measure. "No product came through" is not a special case to code. It is what
happens whenever the protein was in the fraction they discarded.

### Controls reach the interface only if the model reads them

Conditions fall into two groups.

**Decisions the student makes.** These change the outcome, and the model reads them:
which operation and in what order, which output goes forward, whether and when to
cleave, whether to exchange buffer before an ionic step, which fractions go into the
pool, buffer pH against pI, load volume against column volume, wash and elution
imidazole, gradient length, temperature and elapsed time.

**Everything else is constant or jittered and never appears.** Flow rate, resin and
column volume, buffering salt, sonication pulse pattern, spin speed. The model does
not read them, so a control for them would be a field the student can set that changes
nothing.

### Difficulty

| Level | Numeric conditions | Autofill shown | Palette fit hints | Coaching |
|---|---|---|---|---|
| Guided | Simple choices | Yes, with reasons | Yes | Yes |
| Standard | Yes | Yes | Yes | No |
| Open | Yes | No | No | No |

On Guided, the two decisions most likely to overwhelm a beginner are offered as
choices rather than numbers (run above pI or below pI, load it all or load a small
portion) and the autofilled values are deliberately good, so failures come from
strategy rather than arithmetic. Open withholds the palette's fit hints, which is the
information a beginner leans on most, so it is a real step up rather than a relabelling.

## 7. The tag and cleavage chain

The first scenario, and the sharpest teaching case in protein purification.

**Reverse, or subtractive, IMAC.** Capture on nickel, cleave the tag, then run a
second nickel column where the untagged target is expected in the **flow-through**
while anything still carrying a histidine tag is retained. Skip the cleavage and the
target keeps its tag, binds, and the flow-through is empty.

After cleavage the sample holds four things:

1. Target, tag removed, no longer binds nickel
2. Target, uncleaved, still binds
3. The free cleaved tag, still binds
4. The protease, histidine-tagged for TEV, 3C and Ulp1, so it also binds

The second column removes three of the four in one step. A student who sees this gets
an elegant prep. One who does not gets an empty tube. Both outcomes fall out of the
same retention model with no special-casing, which is the test that the engine is
built right.

**One controlled comparison, not two.** Incomplete cleavage and buffer carryover
produce the same low-recovery symptom and the tutorial covers both. Offering both at
once teaches a student that something went wrong without teaching them to tell which.
Ship one.

**Vary the conditions, not the construct.** A student who has just been walked through
this exact purification with its answers can reproduce remembered numbers instead of
reasoning. Keep the construct familiar, since that is the point of continuity, but
change the load, the wash and the fraction layout. If the scenario can be finished
without inspecting anything, it is a quiz about the tutorial.

## 8. The session model

A run is not a line, and it is not only a tree. Four things need separating, or state
bugs are guaranteed:

```
Training session
├── Scenario id and model version
├── Decision history          (attempts, including abandoned ones)
├── Sample inventory          (every output of every operation, with stable ids)
├── Measurement history       (what was measured, when, what it showed)
└── Export history            (which files went to the Bench)
```

**A branch is an alternative decision, not an alternative output.** One run of a
column produces a pool, a flow-through, a wash and a strip at once, and all four are
inspectable from that single node without rerunning anything. A branch appears only
when the student carries a different output forward or reruns a step with different
conditions. A student may also keep working with more than one output from the same
operation, which the inventory supports and the tree renders as parallel lines.

**Two situations that must not look alike.** Working several outputs of one operation
is *parallel work inside one attempt*: one inventory, one clock, one budget, and time
or material spent on either line is spent for both. Going back to an earlier decision
and choosing differently is an *alternative attempt*: its own history and its own
accounting. The distinction decides elapsed time and consumed material, so the tree
gives them different visual conventions and carries a small legend. A student should
be able to tell at a glance whether they are continuing this experiment or exploring
another one.

### Invariants, asserted in the first milestone

- Viewing an existing result never changes the simulation.
- Revisiting an earlier decision preserves the attempts that followed it.
- An action on one branch cannot alter another branch.
- Reopening a measurement reproduces the result it originally displayed.
- A sample consumed by an action cannot be consumed again in the same history.

These are cheap to state now and prevent a large class of bugs that are expensive to
find later.

## 9. Randomness: three independent streams

An earlier draft said two incompatible things, seeding everything on a hash of the
whole decision path while also requiring comparable branches to share measurement
noise. Changing one decision changes that hash, so the noise moved and the comparison
was polluted. The fix is three separate streams:

| Stream | Seeded on | Why |
|---|---|---|
| Scenario variation | Scenario id and student seed | Two students get different labs, one student gets the same lab twice |
| Measurement variation | Student seed, scenario, **sample identity**, measurement kind, repeat ordinal | See below |
| Cosmetic variation | Anything convenient | Never touches a reported value, so changing how a chart looks can never change a result |

**Measurement identity is keyed on the sample, not on tree depth.** An earlier draft
keyed it on step depth, which breaks the moment two attempts have different lengths:
insert one extra decision in attempt B and its measurement lands a level deeper, so
observations the student would reasonably compare get different noise. Depth also
collides in the other direction, giving two unrelated measurements at the same level
the same variation.

**Sample identity** is derived from the operation and the conditions that produced the
sample, not from the route taken to reach it. So the eluate of a second nickel column
run at the same conditions is the same thing in both attempts and carries the same
noise, however many steps preceded it. Change the conditions and it is genuinely a
different sample, so different noise is correct. The **repeat ordinal** makes a second
A280 on the same sample an independent observation rather than a copy of the first.

Acceptance tests for the first milestone:

- Reopening a measurement reproduces what it showed.
- Taking a new measurement of the same kind on the same sample gives an independent
  observation.
- Adding a notebook entry never changes a later result.
- A cosmetic change never alters a reported value.
- Comparable observations follow the sample-identity policy above, which is written
  down rather than emergent.

Keeping cosmetic variation separate is what stops a future rendering change from
silently altering simulated data.

## 10. Replay, and what a saved session holds

Recording a model version does not let a newer application run the old model. A
student opening a six-month-old exercise after the calculation changed needs a defined
answer, so there are three states:

| State | Behaviour |
|---|---|
| Compatible | Replay normally with the matching model |
| Historical | Show the recorded summary, and say the original model is unavailable |
| Recalculated | Produce a new copy under the current model, keeping the original |

This softens, deliberately, the earlier absolute rule that a node holds no results. A
node holds its decision **and a compact summary of what was displayed**: the handful
of numbers the student saw. Traces, gels and images are still regenerated on demand
and never stored. That keeps a session small while giving Historical something real to
show.

A session records four versions, because they change independently and a spelling fix
in the interface must not cost replay compatibility:

| Field | Governs |
|---|---|
| `schemaVersion` | How the session file is structured |
| `modelVersion` | How results were calculated |
| `scenarioVersion` | Which teaching exercise was used |
| `appVersion` | Which Bench release wrote it |

A schema change means migration. A model change may mean Historical. An app change
usually means nothing. The Bench's project files already record `appVersion` and
`schemaVersion` alongside their legacy `version` field (`version: 1` in exported
JSON, `version: 2` in packed storage), so this extends an existing distinction to
the simulation model and scenario rather than inventing one.

Alongside those: scenario id, seed, and the conditions as resolved after autofill and
jitter.

**What each state permits**, so the behaviour is defined before the model ever
changes:

| Capability | Compatible | Historical | Recalculated |
|---|:---:|:---:|:---:|
| View the original decisions | yes | yes | yes |
| Read the original notebook | yes | yes | yes |
| View recorded summaries | yes | yes | yes |
| Regenerate the original traces | yes | no | no |
| Continue the original exercise | yes | no | no |
| Start a recalculated copy | yes | yes | yes |
| Original session preserved | yes | yes | yes |

A Historical session says why its charts are unavailable rather than showing empty
panels.

**Downloadable session files, not share links**, whenever a run started from an
uploaded sequence, so the sequence never leaves the student's machine. Links are fine
for the stock scenarios.

## 11. Sample state and operations

Order matters only if the sample carries physical state between steps. Without the
buffer block, every ordering works equally well and the central lesson evaporates.

```
{
  volume_mL: 25, temperature_C: 4, hours_since_lysis: 1.5, particulates: 0.8,
  buffer: { pH: 7.4, conductivity_mS: 48, imidazole_mM: 250, reducing_agent_mM: 1 },
  species: [
    { id: "target", mass_mg: 8.2, mw_kDa: 50.4, pI: 5.4,
      tag: { type: "his6_sumo", terminus: "N", site: "ulp1", mw_kDa: 13.5 },
      tag_cleaved: false, hydrophobicity: 0.3, activity_U_per_mg: 130 },
    { id: "slyD", mass_mg: 1.1, mw_kDa: 21, pI: 4.9, tag: null },
    { id: "ulp1", mass_mg: 0.5, mw_kDa: 27, tag: { type: "his6" } }
  ]
}
```

An IMAC eluate leaves the column in 250 mM imidazole at high conductivity. Load that
straight onto anion exchange and the target does not bind, the student sees it in the
flow-through, and the mistake was made two steps earlier.

Operations are data, in the style of the existing `CL_KIND` and `LABQ` tables:

```
{
  id: "anion_exchange",
  needs: { max_conductivity_mS: 10, max_particulates: 0.1 },
  consumes: { hours: 2.5 },
  separates_on: "charge",
  produces: ["pool", "flowthrough", "wash", "strip"],   /* each gets a stable id */
  emits: ["chromatogram"],
  choices: { fraction_forward: {} },
  conditions: {
    buffer_pH:      { default: 8.0, range: [6.5, 9.0],
                      guided: ["above pI", "below pI"] },
    load_volume_mL: { default: "all",
                      guided: ["load it all", "load a small portion"] },
    gradient_CV:    { default: 20, range: [5, 40], guided: "auto" }
  },
  fixed: { flow_mL_min: 1.0, column_CV_mL: 5 }          /* jittered, never shown */
}
```

`separates_on` lets the debrief say that both columns separated on size, so the second
cost a day and bought four percent. `needs` drives consequences, never permissions.

## 12. Information costs material

The student never sees the species list. They see volume, and whatever they choose to
measure. Measurement costs sample and time:

| Measurement | Costs | Returns |
|---|---|---|
| A280 | 2 uL, 2 min | NanoDrop export |
| SDS-PAGE | 20 uL per lane, 2 h | Gel image |
| Activity assay | 50 uL, 1 h | Activity in units |

Assay everything and you run out of protein. Assay nothing and you cannot fill in a
purification table, which is where the two halves lock together: the Bench's summary
table populates only if the student spent measurements at each step.

**A UV peak is absorbance from the mixture, not a target-specific signal.** The
trainer never lets a student conclude "my protein is here" from UV alone, and the
engine does not report it that way. A target-specific claim needs independent
evidence, a gel or an assay, or it is revealed as simulation ground truth in the
debrief and labelled so.

**Recovery is defined in target moles**, following the tutorial. Purity and activity
retention are defined separately, each against an explicit baseline.

### The pilot needs evidence the student can actually obtain

There is a gap worth naming plainly, because it would otherwise surface during the
pilot. The design asks a student to explain the difference between two attempts using
evidence, and it refuses to let a UV peak stand as a target-specific claim. But
procedural gel synthesis is deferred past the pilot, which would leave the student
asked to justify something they have no way to establish.

**So the first scenario ships pre-authored independent evidence**, reusing the
tutorial's existing synthetic gel panels, presented as an SDS-PAGE result the student
chooses to run and pays for from the measurement budget. It is not generated from the
simulated composition, and it does not need to be for the pilot. Full procedural gel
generation stays a later feature. What the pilot requires is only that a supported
interpretation is reachable before the debrief reveals ground truth.

### The notebook separates observation from interpretation

Three headings, which cost nothing to build and teach a transferable skill:

| Heading | Example |
|---|---|
| Observation | The second attempt gave a different trace. |
| Interpretation | I think not cleaving caused it. |
| Confidence | Uncertain, I need a gel to be sure. |

## 13. Predict before revealing

Before a significant decision, an optional prompt: do you expect an improvement, a
loss, little change, or are you unsure, with room for a sentence of reasoning. The
prediction never affects the simulation. The debrief then puts the expectation beside
the observation.

This is the cheapest addition in this document and probably the most valuable. The
rest of the design gives a student freedom to experiment and recover. This is what
turns that freedom into reasoning they can see.

## 14. What "did it work" means

Each scenario declares its success condition before the student chooses anything:

```
goal: { target_mass_mg: 2.0, min_purity_pct: 95,
        min_activity_retained_pct: 60, budget: { hours: 24 } }
```

Any path meeting the spec within budget is correct, and several will. The debrief
reports met or not met per criterion, what it cost, and how it compares with the
student's own earlier attempts. Scoring against a computed optimum is not attempted:
searching an open action space for a global best is both intractable and
pedagogically wrong, since real purification has many good answers.

Each scenario also ships one reference path, written by hand and described honestly as
one good solution rather than the best. The predictor does not generate it, because
route generation is outside what the predictor does (Section 20).

## 15. Failure is physics, and coaching is not honesty

No greyed-out buttons and no "you cannot do that yet". Load unclarified lysate and get
a pressure spike and a fouled column. Three tiers, all needed:

- **Immediate and obvious.** 50 mL onto a 24 mL SEC column gives a dreadful trace.
- **Immediate but puzzling.** Target in the flow-through. Work out why.
- **Deferred.** Activity lost to a warm bench surfaces only at the final assay, which
  is where the debrief earns its keep by tracing the cause backwards.

**Coaching and model limits must not share a switch.** Difficulty governs coaching
only: whether the app comments on a choice that is valid, modelled and poor. It never
governs honesty about the model's reach. At every level, including Open, a condition
outside the model is flagged and **the trace is withheld rather than drawn with a
caveat**. A student reads the trace and forgets the caveat.

> Anion exchange at pH 3.8 is outside what this simulation models. Real behaviour here
> depends on protein stability the model does not track.

**Three outcomes, so "always plausible" and "withhold the result" stop contradicting
each other:**

| Action | Behaviour |
|---|---|
| Supported | Execute and record |
| Supported, poor consequences | Execute and record, with coaching where the level allows |
| Outside model coverage | Explain the limitation, preserve the current state |

The third **consumes neither simulated time nor material**. Nothing happened, so
nothing is spent, and the student is not punished for probing the model's edge.

## 16. Where the code lives

**Engine as numbered `src/` sections, trainer as a mode inside the existing app.**

The build already joins `src/` into the single HTML, so shared code needs no new file
and no dependency. The app already has a tutorial mode with hash routing and its own
progress storage, so a trainer mode follows an established pattern. And the gate
already permits `src/NNNN_name.js`, so the automation can do this work unaided.

A separate `trainer/` page is deferred indefinitely. It would need the gate widened
and the build taught to emit a second output, neither of which a worker may do, and
the in-app mode delivers the same thing to the student. Revisit only if the trainer
outgrows the app, and treat it then as scaffolding Patrick lands by hand.

One parity note: the extinction helper in
`src/0560_protein_sequence_properties_and_pdb_stru.js` reads `opt.cysOx`, adding 125
per cystine only when cysteines are treated as oxidised. Moving that calculation into
the engine means making oxidation state an explicit input rather than an ambient
setting, and the first milestone asserts parity with the app on both settings.

## 17. What the simulator emits, and how provenance survives

| Output | Format |
|---|---|
| Column run | UNICORN-style CSV, curves plus run log |
| Gel | PNG rendered on canvas, lanes from real composition |
| NanoDrop | Vendor text export shape |
| Lab notebook | Plain text of every operation and condition |
| Session receipt | JSON, ground truth plus the decision history, for the debrief |

A simulated flag alone is not enough for the debrief to work. Each exported artifact
carries:

| Identifier | Purpose |
|---|---|
| Session id | Which exercise |
| Scenario version | Which exact teaching exercise |
| Attempt id | Which branch |
| Operation id | Which decision produced it |
| Output id | Which fraction |
| Artifact id | Which exported file, so a result exported twice is still distinguishable |
| Model version | Reproducibility |
| Simulated flag | Visible provenance |

This matters as soon as a student renames a file, exports the same result twice,
imports two attempts into one project, or reopens a project later.
`src/0760_projects_everything_in_one_json_file.js` rebuilds runs, gels and NanoDrop
entries through its own codecs, so carrying these across a save and reload needs
explicit support there rather than being assumed.

**A filename prefix is easily lost, so the simulated designation is visible on the
artifacts themselves**: on exported figures, on summaries, in generated Methods text
and on analysis tables. Provenance that survives only in a filename does not survive.

### The practice-project boundary

**A trainer handoff always lands in a fresh practice project**, never in whatever the
student had open. This was in an earlier draft and went missing in the rewrite, and it
matters more than it looks: the Bench holds real thesis data, and `leaveWorkspace()` in
`src/0800_home.js` flushes the pending save and then clears `PROJ` outright
(`const p = PROJ ? flushSave() : saveChain; PROJ = null; MODE = 'home';`). Entering and
leaving a trainer mode runs straight through that path, so the integration test covers
the whole journey rather than the import alone:

```
open a research project -> enter the trainer -> complete an exercise
   -> export the simulated files -> import into a practice project
   -> export and reopen that practice project -> return to the research project
   -> confirm the research project is intact
```

The gel is the hardest output and comes late. A convincing synthetic gel needs band
diffusion, smiling, uneven loading and saturation. A poor one looks like a bar chart.

## 18. Evidence classification

Every displayed scientific claim carries one of five labels, in the trainer and in the
predictor:

These are **two attributes, not one list**. A calculated result can also have been
independently validated. A published observation can have narrow applicability. A
simulation assumption can rest on published work and still be an assumption here.
Collapsing those into one of five categories throws information away, so they are
stored separately:

| Evidence basis | Validation status |
|---|---|
| Calculated | Independently validated |
| Published observation | Checked against a reference |
| Simulation assumption | Unvalidated |
| Unknown | Outside supported scope |

The interface still shows one short label, with the rest on demand:

> **Calculated**
> Independently checked within the supported scope.
> View method · View evidence

**Unknown** matters most. Without it the application has no legitimate way to say it
does not know, and silence gets read as confidence. Keeping validation separate also
means evidence can be added later without reclassifying the calculation underneath.

## 19. Calibration is not validation

The published T1 lipase purification already reconstructed in the Bench
(PeerJ 10.7717/peerj.5833) is the obvious **calibration** target, with tolerances set
before any parameter is fitted. But a case used to develop a model cannot also show
how well it generalises. Independent validation needs a held-out case the model was
never tuned against, and only then may a claim carry the Independently validated
label.

Two further limits. That paper is a GST and ion-exchange purification with thrombin
cleavage, so it calibrates cleavage, anion exchange and the activity arithmetic, and
says nothing about nickel affinity. The reverse-IMAC scenario needs its own evidence,
published or the lab's own.

## 20. The step behaviour predictor

**General suggestions from the protein's properties, predicting how a step behaves at
given conditions, rather than telling anyone what to do.** It is the forward engine
exposed as an analysis panel, not a route optimiser.

The user loads a sequence and, for a supported operation, the panel answers where the
target and the background end up at the conditions set, with the conditions
adjustable. No route is proposed. The judgment stays with the user, which is what
makes the feature safe.

**Speak in behaviour, not outcomes.** Binds or flows through, elutes early or late,
co-elutes or resolves, needs a buffer exchange first. Never a recovery percentage, a
purity figure, a yield in mg, or an expression level.

**And be careful even about behaviour.** An earlier draft said binding is a property
question and pI answers it. That overclaims. pI gives the sign of net charge at a
running pH, which is necessary for ion-exchange binding and not sufficient: surface
charge distribution and local patches decide the rest. **Calculated** is reserved for the mathematical result itself, so the panel labels
"net charge at pH 8.0 is negative" as Calculated and treats "therefore it binds" as a
separate interpretive claim carrying its own basis and validation status. Anything
stronger waits for a cited observation or an independently validated result.

**First release: one operation**, with its supported sample and resin assumptions
declared on the panel. A first release spanning the whole palette would make claims it
cannot support. Named-contaminant co-elution and gradient position need stronger
evidence than a pI, so they start as Unknown and earn a stronger label when there is
something behind them.

Two cheap additions once that works: condition sweeps across one variable, and the
general workflow rules shown as annotated advice rather than a generated plan.

## 21. Performance, storage and access

The strategy is sound: turn-based, no animation loop, rendering on demand, a light
session. The numbers below are **targets to measure against, not measured results**.

| Metric | Initial target |
|---|---|
| Idle animation loops | 0 |
| Response to a decision | Under 100 ms |
| Branch comparison | Under 250 ms |
| Opening a saved session | Under 500 ms |
| A 30-decision session | Under 50 KB, excluding uploads |
| New runtime dependencies | 0 |
| Network requests during a stock scenario | 0 |

**A correction to the earlier draft.** It claimed SVG was unsuitable because a
2000-point trace means thousands of DOM nodes. That is wrong: a polyline is one
`<path>` element. Canvas may still win for repeated redraws and overlaid traces, but
the reason given was false, and the app already has substantial SVG infrastructure
worth reusing. Benchmark both before choosing.

`localStorage` is not always available, in private windows and some `file://`
contexts. A downloadable session is the fallback, and the trainer must work without
storage rather than failing at it.

**Accessibility belongs in the pilot criteria**, not in a later pass: keyboard
navigation throughout, a readable text alternative for every chart, and a usable
layout at 200 percent browser zoom. This is a university teaching tool.

## 22. Roadmap

Every milestone delivers visible behaviour, because `AGENTS.md` requires a UI-level
check that fails on main, and a headless engine has nothing to check (Section 3).

| # | Deliverable | Done when |
|---|---|---|
| 0A | Trainer entry and exit | Enter the trainer, return home, an open project survives |
| 0B | Session creation and persistence | Create a practice session, download it, reopen it |
| 0C | Decision history and replay | Record a synthetic decision, revisit it, the recorded result matches |
| 1 | App integration and parity | Existing calculations unchanged, `cysOx` parity asserted |
| 2 | The reverse-IMAC scenario, Guided only | A student can decide, run and inspect outputs, **and can gather enough independent evidence to support an interpretation before opening the debrief** |
| 3 | Branching, comparison, predict-before-reveal, minimal debrief | Attempts stay independent and comparable |
| 4 | File handoff to the Bench | Provenance survives a full round trip |
| 5 | **Student pilot** | Section 23 |
| 6 | Internal predictor, one operation | Claims and limits documented |
| 7 | Refinement from what the pilot showed | Observed problems addressed |
| 8 | More scenarios, Standard and Open, uploads | Second scenario runs unassisted |
| 9 | Public predictor | Independent validation supports each displayed claim |
| later | Gel synthesis, instructor challenge files, a static scene | Driven by demonstrated need |

Two changes from the earlier roadmap. The public predictor is no longer a prerequisite
for learning whether the trainer teaches anything, and branch comparison with a minimal
debrief has moved into the pilot, because without them the pilot cannot test the thing
that makes this worth building.

Milestone 0 is split into three because each increment has to show visible behaviour
and carry a check that fails on the existing app. A minimal synthetic exercise is
enough for all three while the scientific model is still being written, which lets the
architecture land before the physics does.

**Instructor challenge files** are worth noting as a later payoff of the deterministic
design: a small file holding a scenario, learning objectives, a starting point, a
question and the evidence expected back. Students work offline and return their session
file. Classroom value with no accounts, servers or dashboards.

### The first pilot's scope is frozen

| In the first pilot | Deferred |
|---|---|
| The existing synthetic teaching example | Uploaded proteins |
| Guided only | Standard and Open |
| Decision history, branching, comparison | Instructor challenge authoring |
| Session export and replay | Shareable links |
| Pre-authored independent evidence | Procedural gel synthesis |
| Prediction and reflection | Advanced reporting |
| Bench file handoff | The public predictor |
| Minimal debrief | Further scenarios |

The architecture accommodates the deferred column. Implementing any of it waits for
evidence from the pilot about what students actually need.

## 23. What the pilot measures

Five to eight students with roughly the background in Section 2. The thresholds below
are proposed, not validated.

| Task | Target |
|---|---|
| Start an exercise unaided | 80% |
| Say what the current sample is and what is known about it | 80% |
| Create a new branch after a failed attempt | 80% |
| Import the generated files into the Bench | 80% |
| Explain the difference between two attempts using evidence | 75% |
| Identify which information is simulated | 100% |
| Export a clearly labelled practice figure | 80% |

**Report counts beside percentages.** With five participants one student's difficulty
turns 80 percent into 60 percent, and "four of five" is far easier to read than either.
With a group this small the observations matter more than the rates anyway: where each
student hesitates, which terms they misread, and which conclusions they draw without
enough evidence.

**Those tasks measure whether a student can operate the trainer, which is not the same
as whether they learned anything.** Three learning questions, recorded as observations
rather than scores:

| Learning objective | Evidence |
|---|---|
| Can they separate an observation from an interpretation? | Read their notebook |
| Can they recognise when evidence is insufficient? | Ask them to justify an uncertain conclusion |
| Can they transfer the reasoning to an unfamiliar exercise? | A short fresh challenge, no coaching |

The third matters most, because a student who has just finished the Bench's tutorial
may be recalling its answers rather than reasoning. It is the same risk that drives
"vary the conditions, not the construct" in Section 7.

**Comparison must preserve each branch's information restrictions.** If a student never
ran a gel on attempt A, the comparison still shows it as unmeasured until the debrief.
Revealing it would quietly undo the measurement economy that the rest of the design
rests on.

## 24. Open items

1. **Nickel affinity, MW and pI for the contaminant table.** Sourced, not invented,
   with each value's origin in `docs/SIM_MODEL.md`.
2. **The third example protein**, ideally with a published purification.
3. **Evidence for the reverse-IMAC numbers**, since T1 lipase calibrates a different
   axis (Section 19).
4. **Whether a headless engine suite can be added at all** under the `91_math_truth`
   exception, or whether every engine change must ride behind UI behaviour. This
   affects how the engine is tested, not whether the plan works.

Resolved since the last revision: openiex is MIT, Copyright (c) 2025 Jon Keeley. If
substantial portions are reused, keep that notice. The companion document argues for
implementing steric mass action from the published literature instead, which avoids
the question.

## 25. Risks

- **Wrong physics teaches wrong intuition.** Reduced by modelling only what reaches
  the interface, by the Section 19 split between calibration and validation, by the
  Unknown label, and by writing every assumption into `docs/SIM_MODEL.md`.
- **Specification growth before any code.** This document has doubled through two
  review rounds, which is itself the scope risk it keeps warning about. The invariants
  in Section 8 and the randomness split in Section 9 are worth settling now because
  they prevent bugs. The pilot protocol in Section 23 is not a prerequisite for
  milestone 0.
- **A pilot that cannot fail.** If Guided autofills well and the student only picks
  operations, a sensible order may always succeed. Check at milestone 5 that Guided
  still contains enough failure to teach.
- **Synthetic data reaching real projects.** Every exported file carries the
  identifiers in Section 17, and the Bench labels imported trainer data as simulated so
  a figure built from it cannot be mistaken for thesis data.

## 26. Review history

**2026-12-18, first external review** against commit `0b7080e`. Accepted: starting from
the existing tutorial, molar recovery, the branch and output distinction, run-file
versioning, downloads rather than links for uploaded sequences, the provenance test,
withdrawal of the PDB solubility bonus, one controlled comparison, UV as mixture
absorbance, the narrowed predictor release, separating coaching from model limits,
withholding an out-of-domain trace, and exposing only modelled controls. Two
corrections ran deeper than stated: "no build step" was wrong rather than incomplete,
and the gate's exclusion of `trainer/` moved the first increment inside the app.

**2026-12-18, third external review.** Accepted: measurement identity keyed on sample
rather than tree depth (a real bug, since unequal branch lengths moved the noise),
four independent version fields, the Historical capability table, parallel work
distinguished from alternative attempts, three defined action outcomes with
out-of-coverage consuming nothing, evidence basis separated from validation status,
`Calculated` reserved for the mathematical result, the asymmetric-unit relabelling,
`artifactId` and `scenarioVersion`, restoring the fresh practice project with a
full-journey test, visible simulated designation on artifacts rather than filenames,
Milestone 0 split into three testable increments, counts beside percentages, three
learning questions, and the frozen pilot scope.

Its most important finding was the evidence gap: the spec asked students to justify an
interpretation while deferring the only independent evidence past the pilot. Pre-authored
gel panels close it without bringing procedural synthesis forward.

Versioning note updated against `src/0760_projects_everything_in_one_json_file.js`:
the review was right that the Bench already distinguishes application and project
schema versions (`appVersion` and `schemaVersion`, kept alongside the legacy
`version` field). The four-version scheme follows that distinction and extends it
with `modelVersion` and `scenarioVersion`.

**2026-12-18, second external review.** It found nine internal contradictions, all
introduced by patching rather than rewriting, which is why this document was rebuilt
instead of amended. Accepted: the three replay states and compact result summaries, the
session model and its invariants, the three randomness streams, provenance identifiers,
evidence classification with Unknown, calibration separated from validation, softening
the claim about pI, predict-before-reveal, observation separated from interpretation,
comparison preserving per-branch restrictions, measurable performance targets,
accessibility in the pilot criteria, instructor challenge files, and the roadmap
reordering. Its SVG correction was right and the earlier draft's reason for choosing
canvas was false.

Two findings went further than the review stated. The test rule in `AGENTS.md` does not
merely make headless phases awkward: the `91_math_truth` exception explicitly adds to a
UI check rather than replacing it, so a headless milestone cannot land at all, and the
roadmap was rebuilt around visible increments. And the review's suggestion of a trainer
mode inside the app is now the plan rather than an option, since the app already has
`#tutorial` routing and separate progress storage to copy.

Not adopted: nothing of substance. The pilot protocol is recorded as a target rather
than a precondition, per the scope risk above.
