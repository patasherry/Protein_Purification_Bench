# Trainer interface, performance notes and prior art

Companion to `docs/VIRTUAL_BENCH_TRAINER.md`. Rewritten 2026-12-18 after a third
review found it still carried three generations of superseded design.

**Scope rule.** The main specification owns the product decisions: roadmap, difficulty
policy, storage and replay contract, evidence classification, session model. This
document owns interface layout, performance implementation notes and prior art, and
points at the main specification rather than restating it. Nothing is defined in both
files. Most contradictions found across three reviews came from duplication, so this
boundary is the fix.

## 1. The storage approach, and what it does and does not store

**Determinism carries most of the weight: store decisions, regenerate pictures.**

A node holds the operation, its resolved conditions, the chosen output, and a compact
summary of the numbers the student saw. It does not hold traces, gels or images, which
are pure functions of the session and are regenerated on demand.

That summary is deliberate and was added after review. A node that held nothing but a
decision would leave a Historical session (main spec, Section 10) with nothing to show
once the model it was recorded under is gone. A few hundred bytes of displayed numbers
fixes that without reintroducing stored images.

Two consequences worth keeping:

- **A session is portable as a file.** A student who is stuck sends you theirs and you
  open the exact history, failed branches included.
- **Downloadable files rather than links** wherever a session involved an uploaded
  sequence, so the sequence never leaves their machine. Links are acceptable for stock
  scenarios, and are deferred past the first pilot in any case.

The size target is in the main specification's performance table. Do not restate a
figure here.

## 2. Compute approach

**The trainer is turn-based, so there is no frame loop.** No `requestAnimationFrame`,
no tick, nothing running while the student reads. CPU goes to zero between clicks. This
matters more than any micro-optimisation and is only lost if a scene introduces
animation, which is one reason a scene stays deferred.

Where the cost actually sits, per click:

| Work | Scale | Expectation |
|---|---|---|
| Partition a sample across species | ~10 species | Negligible |
| Generate a trace | 4 curves by 2000 points | Well under a millisecond |
| Draw a trace | 4 paths by 2000 points | A few milliseconds |
| Regenerate a path of 8 nodes | 8 of the above | Imperceptible |
| Synthesise a gel | Per-pixel canvas work | The only real cost, and deferred |

**Trace resolution: one point per 0.05 mL.** A 100 mL run is 2000 points, which is
enough for the screen and for the Bench to integrate against. Twenty thousand points
buys nothing.

These are expectations, not measurements. The main specification's acceptance targets
are what they get checked against.

## 3. Rendering decisions

- **Benchmark canvas against SVG before choosing.** An earlier version of this document
  asserted canvas because a 2000-point trace supposedly means thousands of SVG nodes.
  **That was wrong**: a polyline is one `<path>` element with 2000 coordinate pairs in
  its `d` attribute. Canvas may still win on repeated redraws and overlaid traces and
  it sidesteps layout, but the app already has substantial SVG infrastructure worth
  reusing, and nobody has measured either. Measure both with equivalent paths. If
  canvas wins, mind `devicePixelRatio`.
- **The decision tree is nested HTML lists with CSS connectors.** No SVG, no graph
  engine. Thirty items is a `<ul>`.
- **No framework.** One `<style>`, one `<script>`, one strict-mode IIFE, matching the
  app. Its own trick of diffing rendered HTML by string comparison before touching the
  DOM (`if (h !== tlHtml)`) is worth copying.
- **No sprites, no animation, no asset files.**
- **No new dependencies.**
- **Do not assume `localStorage` exists.** Private windows and some `file://` contexts
  have none. A downloadable session is the fallback and the trainer must run without
  storage rather than failing when it is missing.

## 4. Screen layout

Three panes under a persistent header, echoing the app's own Steps timeline, step sheet
and figure area so a student learns the Bench's geography while using the trainer.

```
+------------------------------------------------------------------+
| Virtual Bench Trainer                        SIMULATED EXERCISE    |
| Standin exercise  .  Guided  .  Attempt B                          |
| Goal      Current sample      Time remaining      Saved locally    |
+----------------+------------------------+------------------------+
| DECISION TREE  | THIS SAMPLE            | RESULT                  |
|                |   volume, buffer, time |   trace                 |
| Capture eluate |   status per field     |   or gel                |
|  +- Cleave     |                        |   or a readout          |
|  |   +- IMAC 2 | WHAT NEXT              |                         |
|  +- IMAC 2  x  |   palette, fit hints   | NOTEBOOK                |
|                | CONDITIONS             |   observation           |
|                |   current level only   |   interpretation        |
|                |                        |   confidence            |
+----------------+------------------------+------------------------+
```

The header earns its space after branching or after a trip to the Bench, when a student
has lost track of which attempt they are in. It also keeps the simulated designation
on screen at all times.

On a narrow screen this stacks to one column with the tree collapsed to a breadcrumb.
Phones are not a target for the trainer itself.

### The sample card shows status, not blanks

Five states, each carried by text and an icon as well as colour, so they survive
colour-blindness and greyscale printing:

| Status | Meaning |
|---|---|
| Known | Established by the exercise |
| Measured | Observed during this attempt |
| Estimated | Calculated from what is available |
| Unmeasured | Evidence not yet collected |
| Unavailable | Outside model coverage |

Making ignorance visible is what prompts a student to spend a measurement. A blank
field teaches nothing.

### The palette hints, never blocks

Each operation shows its fit as a quiet line rather than a disabled control:

> Anion exchange. Works best below 10 mS/cm. This sample: 48 mS/cm.

Still clickable. Which levels show these hints, and which coach before a poor choice,
is the main specification's difficulty policy.

### Comparison is a workspace

Explaining the difference between two attempts is the pilot's central task, so it gets
its own view rather than two lines on one chart:

```
+-----------------------------------------------------------+
| Compare attempts                              A  vs  B     |
+-----------------------------+-----------------------------+
| ATTEMPT A                   | ATTEMPT B                   |
|   result summary            |   result summary            |
|   what they predicted       |   what they predicted       |
|   recorded observations     |   recorded observations     |
+-----------------------------+-----------------------------+
| Decisions that changed                                     |
| Evidence available in both attempts                        |
| What do you think explains the difference?                 |
+-----------------------------------------------------------+
| Back to exercise                          Reveal debrief   |
+-----------------------------------------------------------+
```

**Comparison preserves each attempt's information restrictions.** If the student never
ran a gel on attempt A, it still reads `Unmeasured` here until the debrief. Revealing
it would quietly undo the measurement economy the design rests on.

Both traces regenerate on demand, so this needs no stored images.

### The debrief is a reasoning timeline

The prediction and notebook entries already hold almost everything needed, so the
debrief lays them out in order rather than as a verdict:

```
what I expected -> what I decided -> what I observed
   -> how I interpreted it -> what I changed -> what I learned
```

This is also the shape of the one-page summary a student could bring to a lab meeting.

## 5. Accessibility

Treated as pilot acceptance criteria, not a later pass, because this is a university
teaching tool:

- Keyboard navigation throughout, including the tree and the comparison view.
- A readable text alternative for every chart, since a student using a screen reader
  still has to explain what changed between two attempts.
- A usable layout at 200 percent browser zoom.
- Status conveyed by text and shape, never by colour alone.

## 6. Prior art

### Closest to the physics

- **openiex** (`github.com/jonkeeley/openiex`). A small Python library simulating
  ion-exchange with steric mass-action kinetics, including fraction analysis over an
  elution window, which is the pooling mechanic. **MIT, Copyright (c) 2025 Jon
  Keeley**, verified. Compatible with this repo, and if substantial portions are reused
  that notice travels with them. A personal side project of around sixty commits, so a
  reference to read rather than a dependency to rely on.
- **CADET** (`github.com/modsim/cadet`). The serious open-source framework for column
  chromatography, GPL. Too heavy to use and incompatible with an MIT repo, but worth
  reading so our simplifications are deliberate.

**The cleaner route avoids the licence question entirely.** Steric mass action is
published science, described in CADET's documentation and the original literature.
Implementing it in JavaScript from those sources is nobody's derivative work, and
openiex then serves as a readable worked example.

Worth weighing before adopting SMA at all: a full isotherm with cooperativity, steric
hindrance and kinetic rates is more model than this trainer needs. A simplified
retention model keyed on net charge against running pH may teach everything the
interface actually exposes. Read SMA to know what is being simplified away, then
simplify deliberately.

### Closest to what we are building

- **A J Chem Educ applet simulating ion-exchange purification from E. coli lysate**
  (doi 10.1021/ed200379f). Nearly our predictor, published around 2011. It concedes
  that accurate mobility prediction needs three-dimensional structure and claims only a
  plausible approximation from sequence, which is a citable precedent for the honesty
  line rather than our own invention. It also let students reset instantly and retry,
  which is branching in simpler form. **Read before building the first scenario.**
- **ProPurify Studio** (`github.com/Prafful-sh/Prot_app`). Open-source Streamlit app
  simulating chromatography runs and designing purification roadmaps for the same
  audience. Closest overlapping project. Being server-side Python it cannot be a single
  file a student opens offline, which alongside the Bench handoff is our difference.
- **ChemCollective Virtual Lab** (Carnegie Mellon, HTML5). The long-running
  stockroom-and-bench metaphor, worth studying for how it keeps an open workspace from
  overwhelming a beginner.

### Design philosophy, not code

- **PhET Interactive Simulations** (`github.com/phetsims`). Decades of research on what
  makes a simulation teach rather than animate, and the best example of controlled
  simplification. Their simulation source is GPLv3 and only their common code is MIT,
  and a build needs around twenty repositories plus npm. Borrow the thinking, write our
  own code.

### Grounding the heuristics

- **PurificationDB**. Several thousand curated protein purification condition entries,
  a candidate source for rules of thumb so they can be cited rather than asserted.

## 7. The contaminant table

Host: BL21(DE3), per the main specification. The literature converges on a short list.

- **Bolanos-Garcia and Davies, 2006.** Reviews and structurally classifies the native
  E. coli proteins most often co-purified by IMAC: Fur, Crp, ArgE, SlyD, GlmS, GlgA,
  ODO1, ODO2, YadF and YfbG. This is the table.
- **Robichon et al., 2011, Appl Environ Microbiol.** Engineered BL21(DE3) derivatives
  to minimise contamination, in effect a ranking of which matter most.
- **Andersen, Leksa and Schwartz, 2013 (LOBSTR).** Modifies *arnA* and *slyD* as the
  two worst offenders on Ni and Co resins.
- **NEB's NiCo21(DE3)** targets *slyD*, *arnA* (*yfbG*) and *can* (*yadF*), with *glmS*
  mutated. SlyD, a peptidyl-prolyl isomerase, is the most frequently cited single
  contaminant.

**One finding is a modelling mechanism, not a parts list.** Contaminants co-elute far
more when the target expresses poorly, and SlyD persists most when expression is weak.
That gives a citable coupling: contaminant fraction in the IMAC eluate scales inversely
with how well the target expressed. It makes induction choices matter two steps later
in a way a student can discover.

Teaching detail from the same sources: GlmS has a histidine content of only about 3.9
percent and still contaminates Ni-NTA eluates routinely, so surface presentation beats
raw histidine count. Good material for a "why this matters" note, and a clean example
of a claim the predictor should attribute to published observation rather than to its
own model.

Each species needs MW, pI and a nickel affinity value, sourced rather than invented,
with each value's origin recorded in `docs/SIM_MODEL.md`. That remains open.
