# Protein Purification Bench Code Map (`protein-purification-bench.html`)

> **Note:** The line ranges in **Sections** and symbol line numbers in **Key Functions** and **Where to Change X** are rewritten automatically after every merge that changes the app (`node tests/tools/codemap.js --write`, run by the Code map workflow), so they match `main`. On a branch of your own they drift as you edit: run `node tests/tools/codemap.js --plain` for section ranges in your working copy, or `node tests/tools/codemap.js --check` to verify `docs/CODEMAP.md` is current.

---

## Sections

| Lines | Section | Purpose |
|---|---|---|
| 2229–2314 | `helpers` | Generic string escaping, array math, tick fitting, formatting, and SVG helpers |
| 2315–2582 | `parsing: generic` | General text/CSV/TSV chromatogram parsing, header detection, and delimiter splitting |
| 2583–2693 | `parsing: ÄKTA / UNICORN` | ÄKTA exported CSV parsing for UV, gradient (%B), conductivity, pressure, and fraction logs |
| 2694–2798 | `UNICORN 7 result archive (.zip)` | Decompressing UNICORN 7 `.zip` archives and extracting binary result curves |
| 2799–2917 | `traces and runs` | Managing trace data objects, baseline correction, smoothing, and run data creation |
| 2918–3042 | `runs: windows and fractions` | Fraction boundary detection, fraction segment calculation, and time/volume windowing |
| 3043–3133 | `peak integration` | Numerical integration algorithms (Simpson/trapezoidal, Gaussian fit) between retention limits |
| 3134–3586 | `size exclusion (SEC)` | SEC molecular weight calibration, standards curve fitting ($V_e/V_0$ and $K_{av}$ vs $\log M_w$), and peak mass calculations |
| 3587–4004 | `figure: shared bits` | Common SVG chart dimensions, axis tick rendering, styles, and color definitions |
| 4005–4343 | `figure: zoom inset` | Magnified inset plot on HPLC and ÄKTA figures showing an expanded sub-window within or beside the main chart |
| 4344–4509 | `figure: HPLC overlay` | Rendering analytical HPLC overlay chromatograms with aligned peak labels and legend |
| 4510–5014 | `figure: ÄKTA run chart` | Rendering ÄKTA preparative run figures with dual Y-axes, fractions, and phase shading |
| 5015–5229 | `gels` | SDS-PAGE gel image object construction, lane assignments, and crop metadata |
| 5230–5343 | `auto crop: find the stained lanes, their spacing, and the top and bottom of the bands` | Image processing to detect stained SDS-PAGE lanes, lane spacing, and top/bottom gel bounds |
| 5344–5589 | `gel densitometry: lane profiles, bands, ladder calibration` | Lane pixel intensity profile extraction, band peak detection, and ladder $R_f$ log-MW calibration |
| 5590–6211 | `band tags and purity` | Gel band tagging, contaminant identification, known protein matching, and lane purity math |
| 6212–6708 | `composite: run with gels, and the workflow` | Rendering multi-panel purification workflow figures combining chromatograms, SDS-PAGE gel aligned lanes, parallel branches, and final yield line |
| 6709–7583 | `upstream steps: construct, expression and lysis, drawn before the first column` | Upstream purification steps (construct cassette, expression, lysis, cleavage) diagram rendering and GenBank parsing |
| 7584–7918 | `run conditions: column, buffers, flow, temperature, gradient, load, fractions` | Formatting run conditions (column model, buffer compositions, flow rate, gradient) and generating methods and results text |
| 7919–8115 | `figures` | Active figure selection and figure state getters |
| 8116–8950 | `UI` | DOM element event bindings, tab management, control synchronization, and interactive table rendering |
| 8951–9751 | `editing the workflow figure in place: click a panel for its title, arrow note, width and gel size` | On-figure interactive click handlers and floating toolbar (`#wfTool`, `#wfSelBox`) to adjust panel titles, arrow notes, widths, gel heights, and drag offsets (`wfDx`, `wfDy`) |
| 9752–10263 | `loading` | File drag-and-drop / file input handlers for chromatograms, gel images, GenBank, and PDB files |
| 10264–10673 | `protein: sequence properties and PDB structures` | Protein MW, $\varepsilon_{280}$, pI calculations from sequence, and PDB/mmCIF 3D structure domain parsing |
| 10674–11228 | `construct and expression panel` | UI controls, GenBank file loading/text pasting (`#gbPaste`), and SVG builder for construct cassette, expression host, and lysis parameters |
| 11229–11230 | `NanoDrop: protein A280 readings` | The `ndSamples` list only; the NanoDrop code is in the section below |
| 11231–11290 | `activity assays: data model` | Assay entries (Bradford, BCA, activity) and their stored fields |
| 11291–12723 | `activity assays: calculation engine` | Standard curves, sample concentrations and specific activity from assay readings |
| 12724–12992 | `NanoDrop: file recognition, parsing, readings and figure` | Recognises NanoDrop exports, parses spectra and summary tables, decimal conventions, concentrations from $A_{280}$, the NanoDrop table and figure |
| 12993–13123 | `SEC panel` | UI controls and calibration curve plots for size-exclusion chromatography standards |
| 13124–13133 | `collapsible panel sections (remembered), each with a one-line summary when closed` | Expand/collapse accordion panel UI state persistence in `localStorage` |
| 13134–13194 | `More options inside each section (open or closed remembered), and the settings search` | Condensed progressive disclosure sections (`details.more`), settings search filter (`#panelSearch`), and automatic expansion of non-default settings (`moreSync`) |
| 13195–13253 | `what to do next: one suggestion above the figure, with a button that takes you there` | Guided workflow suggestion bar above figures with actionable next-step buttons |
| 13254–13626 | `projects: everything in one JSON file` | Exporting workspace state to `.json` files and importing project files |
| 13627–14038 | `projects: a project per purification, saved with the page (db + assets) or in this browser` | IndexedDB (`hfb-projects`) and cloud persistence for multi-project management and asset blob storage |
| 14039–14811 | `home` | Home screen workspace project list and project creation/opening UI |
| 14812–15904 | `projects: directory, folders, preparations, explorer and file attachments` | The project Explorer: folders, preparations, archive and permanent delete, attached files |
| 15905–17462 | `cloning workflow: stages, attempts and lineage` | The cloning engine: stage kinds and templates as data (`CL_KIND`, `CL_TPL`), attempts, flags, lineage and the `#clonePanel` |
| 17463–17624 | `the step timeline` | Step-by-step purification timeline editor and step metadata sheet |
| 17625–17941 | `quick fill: standard biochemistry procedures, one click per step; every field stays editable` | Preset procedures that fill a step's fields in one click |
| 17942–18096 | `export` | Exporting figures to High-DPI PNG, SVG, and bundled ZIP archives |
| 18097–18311 | `example data` | Built-in demo chromatogram curves and gel images for instant testing |

---

## Data Structures

### `run` (Chromatogram / Purification Step)
- `id`: Unique run ID string (e.g. `'r1'`)
- `name`: String run title (e.g. `"HisTrap FF 5 mL"`)
- `stepName`: Optional custom title string for the workflow figure panel
- `type`: String run type (`"overlay"`, `"akta"`, etc.)
- `file`: Original filename string
- `method`: Method name string
- `time`: Timestamp used for sorting runs
- `color`: Primary curve hex color (default `RUN_COLORS.uv`)
- `uvi`: Selected UV channel index
- `uvs`: Array of UV trace objects `[{ xs: Float64Array, ys: Float64Array, name: "UV1_280", unit: "mAU" }]`
- `fracs`: Fraction boundary object `{ name: "Fractions", xs: [...], xe: [...] }`
- `grad`: Gradient %B curve `{ xs: [...], ys: [...] }`
- `cond`: Conductivity curve `{ xs: [...], ys: [...] }`
- `flow`: Flow rate curve `{ xs: [...], ys: [...] }`
- `pres`: Pressure curve `{ xs: [...], ys: [...] }`
- `inj`: Injection volume / position marker
- `shade`: Fraction shading string or array of shaded retention regions `[{ a: float, b: float, col: "#hex" }]`
- `integ`: Array of peak integration region objects `[{ a: float, b: float, name: "Peak 1", area: float }]`
- `secMode`: `'auto'` or boolean indicating whether x-axis is volume/SEC-calibrated
- `secAuto`: Boolean auto-detected SEC classification
- `crop`: Retention window cropping mode (`'auto'`, `'peaks'`, etc.)
- `isStd`: Boolean indicating a calibration standard run (excluded from workflow)
- `inWf`: Boolean toggle including or excluding run from workflow figure
- `note`: Arrow note text string connecting to the next step
- `wfW`: Relative width weight in workflow row/grid layout (default `1`)
- `gelZ`: Relative gel image zoom scale in workflow (default `1`)
- `wfDx`, `wfDy`: Drag offset coordinates (SVG units) for manual panel repositioning
- `wfFrom`: Parent step ID for parallel workflow branches (points to an earlier step)
- `wfFromNote`: Note annotation on branch connector edge
- `xmin`, `xmax`, `ymin`, `ymax`: Plot axis limits
- `injX`: Retention time/volume offset for sample injection
- `injShift`: Manual x-axis shift offset
- `path`: UV cell path length in mm (default `2` or `10`)
- `mFlow`: Flow rate in mL/min
- `col`, `bufA`, `bufB`, `mGrad`, `mLoad`, `mCond`, `mTemp`: Manual run condition strings (column model, buffers, load volume, etc.)
- `mGradPh`, `mFlowPh`, `mIntegPh`, `mVol`: Step timeline phase properties
- `blobId`: Internal Cloud/IndexedDB asset reference ID for heavy curve data

### `gel` (SDS-PAGE Image & Densitometry)
- `id`: Unique integer or string ID
- `name`: Gel title string
- `src`: HTML Canvas or Image element containing raw gel image
- `crop`: Crop bounding box `{ l: float, r: float, t: float, b: float, ang: float }`
- `lanes`: Array of lane x-coordinate ratios across crop width
- `marks`: Array of detected/manual band mark objects per lane `[[{ y: float, mw: float, int: float }]]`
- `tags`: Array of band identity tags `[{ lane: int, mark: int, tag: "target"|"contam", label: string }]`
- `assign`: Map of lane index to assigned run ID or step ID
- `ladder`: Ladder preset key string (e.g. `"biorad"`, `"prplus"`)
- `ladderMsg`: Status/error string from ladder auto-calibration
- `marksManual`: Boolean indicating whether band marks were manually edited
- `_img`: Cached base64 data URL string for export/saving
- `imageId`: Asset reference ID for storage

### `prep`, `prep.btw`, `prep.manual`, and `opt`
- `prep`: Global purification pipeline object:
  - `on`: Boolean workflow mode switch
  - `construct`, `expr`, `lysis`: Booleans enabling upstream panel steps
  - `name`, `backbone`, `promoter`, `resist`: Plasmid and genetic construct parameters
  - `parentConstructId`: ID of parent construct for lineage tracking (nullable string)
  - `derivedConstructIds`: Array of derived construct IDs for branching cloning conditions
  - `constructs`: Array of construct records scaffolded for cloning lineage (`CONSTRUCT_SCHEMA`)
  - `primers`: Array of primer records scaffolded for cloning design (`PRIMER_SCHEMA`)
  - `strain`, `medium`, `cultureL`, `od`, `inducer`, `temp`, `time`, `pellet`, `indKind`: Expression host and induction conditions
  - `exStarter`, `exHarvest`, `exStore`: Extended culture and harvest notes
  - `lysMethod`, `lysBuffer`, `clarify`, `lysVol`, `lysAdd`, `lysSet`, `lysLanes`: Lysis and clarification conditions
  - `cleave`, `cleaveAfter`, `protease`, `ratio`, `clvTemp`, `clvTime`, `dialBuffer`, `mwco`, `dialVol`, `dialChanges`: Tag cleavage and dialysis parameters
  - `finConc`, `finVol`, `finRatio`, `finBuffer`, `store`: Final purified protein sample properties
  - `qcPurity`, `qcMass`, `qcActivity`: Final QC characterization notes (purity, intact mass, assay activity)
  - `gb`: Parsed GenBank cassette sequence metadata `{ feats: [...], seq: "..." }`
  - `btw`: Object mapping run IDs to inter-step transfer parameters (`prep.btw[runId]`)
  - `manual`: Array of manual/non-chromatographic purification step objects (`prep.manual`)
  - `titles`: Map of custom titles for upstream panels (`prep.titles[stepId]`)
  - `skip`: Map of skipped upstream sub-steps (`prep.skip[key]`)
  - `stepMeta`: Custom notes and metadata per step
  - `wfOff`: Map of manual drag offsets for upstream panels `{ [stepKey]: { dx, dy } }`
- `prep.btw[runId]`: Inter-step pool transfer object:
  - `how`: Transfer method (`"conc"`, `"pool"`, `"direct"`, `"dil"`, `"exch"`, `"filt"`, `"hold"`)
  - `vol`: Initial pool volume in mL
  - `vOut`: Concentrated or adjusted volume in mL
  - `conc`: Protein concentration in mg/mL
  - `mg`: Calculated total protein mass in mg
  - `yield`: Step recovery yield %
  - `note`: Free-text note string
  - `arrow`: Arrow note string for workflow figure
  - `title`: Panel title override
  - `device`: Ultrafiltration concentrator device model/filter
  - `mwco`: Molecular weight cut-off in kDa
  - `wfW`: Relative panel width weight in workflow
  - `wfDx`, `wfDy`: Drag offset coordinates (SVG units)
  - `wfFrom`, `wfFromNote`: Branch source step ID and branch edge annotation
- `prep.manual` (`man` step): Manual purification step without chromatogram (gravity column, batch binding, precipitation, dialysis, concentration):
  - `id`: Unique manual step ID string (e.g. `'m1'`)
  - `name`: Step title string
  - `kind`: Step category (`'column'`, `'batch'`, `'precip'`, `'dialysis'`, `'conc'`, `'other'`)
  - `arrow`: Arrow annotation text
  - `wfW`: Relative width weight (default `1`)
  - `gelZ`: Relative gel zoom scale (default `1`)
  - `wfDx`, `wfDy`: Drag offset coordinates
  - `wfFrom`, `wfFromNote`: Branch source step ID and branch edge annotation
  - `conc`, `vol`: Measured concentration (mg/mL) and volume (mL)
  - `resin`, `buffer`, `wash`, `elution`: Protocol buffer and resin conditions
- `opt`: Global user configuration object (initialized from `DEF`, saved in `localStorage['hplc-fig-opt']`):
  - Figure dimensions (`w`, `h`, `dpi`, `preset`), font (`font`, `fs`), palette (`palette`)
  - Integration preferences (`intMethod`, `intBase`, `intProm`, `path`, `eps`)
  - Gel display settings (`gelPos`, `gelAlign`, `gelScale`, `gelHAdj`, `laneMark`, `gelView`)
  - Publication defaults and custom standard calibrations (`secCals`, `known`)
  - Workflow figure layout: `wfLayout` (`'row'`, `'grid'`, `'stack'`), `wfW`, `wfH`, `wfGelH`, `wfLetters`, `wfGels`, `wfArrows`, `gelFrame`
  - Workflow chromatogram display: `wfFull` (draw full chromatogram over whole run instead of cropped window)
  - Final yield line: `wfYield` (display final purified yield line below workflow figure)
  - Zoom inset: `zoomInset` (enable magnified sub-window plot), `zoomInsetPos` (`'tr'`, `'tl'`, `'br'`, `'beside'`), `zoomInsetSize` (fraction of plot size)
- `ndSamples`: Array of NanoDrop spectrum/concentration readings:
  - `[{ id, name, conc, a280, a260, r280_260, runId, pool, spec: { wl: [...], abs: [...] }, specId }]`

### `prep.cloning` (Cloning workflow engine, section `cloning workflow: stages, attempts and lineage`)
- `type`: `''` (not specified, every project saved before #1402), `'cloning'` or `'expression'`
- `tpl`: key of `CL_TPL` (`ath`, `hifi`, `pcr`, `custom`) or `''`
- `stages`: ordered array of `{id: 's3', kind, name, skip, at: [...]}`, where `kind` is a key of `CL_KIND`
- `stages[].at`: attempts, `{id: 'a4', st, from, f: {...}, ck: {...}}`. `st` is a key of `CL_ST`, `from` is the id of the attempt it comes from, `f` holds the typed field values (plus `_d` date, `_op` operator, `_dev` deviations, `_n` notes) and `ck` the ticked checklist items
- `ext`: `{src, ver, note}`, where the plasmid came from when cloning was not recorded here
- **To add a stage or a field, edit data only.** `CL_KIND[kind]` holds `t` (title), `from` (stage kinds an attempt may come from), `fromMsg` and `need` (what a completed attempt must have), `ck` (checklist), `ref` (reference lines), `f` (fields as `key:Label:type:extra`) and `rule` (returns a flag text or `''`). `CL_TPL[key].s` lists a template's stage kinds, optionally as `[kind, 'Name']`. The engine (`clPanelHtml`, `clSteps`, `clFlags`, `clLineage`, `canonCloning`) needs no change for that.
- Step keys are `clone:setup` and `clone:<stage id>`. The panel is `#clonePanel`, shown on cloning steps and, for the plasmid-source record, on the Transformation step.

### `construct` and `primer` (Cloning Lineage & Design Schemas)
- `CONSTRUCT_SCHEMA` / `makeConstruct(props)`:
  - `id`: Unique construct string ID (e.g. `'c1'`)
  - `name`: Construct name string (e.g. `"pET28-SUMO-NADK"`)
  - `target`: Target protein or project name
  - `insertName`: Gene or insert identifier
  - `sourceOrganism`: Source organism string
  - `templateType`: Template type (`'genomic'`, `'cDNA'`, `'plasmid'`, `'synthetic'`)
  - `templateId`: Template identifier / accession
  - `insertSeq`: Insert sequence string
  - `vectorName`, `backbone`: Vector model and backbone string
  - `vectorSeq`: Vector nucleotide sequence
  - `promoter`: Promoter string (`'T7'`, `'tac'`, etc.)
  - `tag`, `cleavageSite`, `fusionPartner`: Affinity tag, protease site, fusion partner
  - `resist`, `ori`: Selection marker and replication origin
  - `method`: Cloning methodology (`'restriction'`, `'gibson'`, `'golden_gate'`, `'custom'`, etc.)
  - `expectedLength`, `orientation`, `readingFrame`: Structural design metrics
  - `notes`: Design notes string
  - `parentConstructId`: ID of parent construct for lineage tracking (nullable string)
  - `derivedConstructIds`: Array of derived construct IDs for branching conditions
  - `primers`: Array of primer IDs used in construct assembly
  - `clones`, `selectedCloneId`: Colony clone records and selected clone ID for expression handoff
- `PRIMER_SCHEMA` / `makePrimer(props)`:
  - `id`: Unique primer string ID (e.g. `'pr1'`)
  - `name`: Primer designation string
  - `orientation`: Forward or reverse orientation (`'fwd'`, `'rev'`)
  - `seq`: Full nucleotide sequence string (5' to 3')
  - `bindingSeq`: Template-hybridizing nucleotide sequence
  - `addedSeq5`: Added 5' sequence (restriction site, homology overlap, etc.)
  - `feature`: Annotation for restriction site, overlap, or mutation
  - `tm`: Calculated melting temperature (°C)
  - `gc`: GC content percentage
  - `expectedAmplicon`: Expected amplicon length (bp)
  - `constructId`: Intended target construct ID
  - `vendor`, `grade`, `stockConc`, `workingConc`, `notes`: Synthesis metadata and stock parameters

### Project JSON Format
Saved `.json` files or IndexedDB records:
```json
{
  "app": "HPLC Figure Bench",
  "version": 1,
  "saved": "2026-11-01T00:00:00.000Z",
  "cur": "workflow",
  "opt": { ... },
  "prep": { ... },
  "runs": [ { "id": "r1", "name": "...", "uvs": [...], "blobId": "..." } ],
  "traces": [ ... ],
  "gels": [ { "id": 1, "name": "...", "image": "data:image/png;base64,...", "crop": { ... }, "marks": [ ... ] } ],
  "struct": null,
  "nanodrop": [ { "id": 1, "name": "...", "conc": 1.25, "spec": { ... } } ]
}
```

---

## Key Functions

| Function | Line | Purpose | Reads |
|---|---|---|---|
| `parseText` | Line 2489 | Parses raw ASCII/CSV/TSV chromatogram data lines into numeric series | Raw text string |
| `parseGenBank` | Line 6987 | Parses GenBank text to extract CDS features, tags, and amino acid sequences | GenBank file text |
| `loadGenBankText` | Line 10685 | Validates and processes GenBank text from file import or paste box (`#gbPaste`) | GenBank text string |
| `parseStructure` | Line 10504 | Parses PDB or mmCIF structure file into protein entities and chain metadata | PDB/CIF file text |
| `parseNanoDrop` | Line 12759 | Parses NanoDrop exported spectra CSV/TSV or concentration summary tables | File text string |
| `looksNanoDrop` | Line 12725 | Checks if text file content matches NanoDrop export header signatures | File text string |
| `fracSegments` | Line 2919 | Splits fraction boundaries into continuous baseline time/volume segments | `run` object |
| `procFull` | Line 3456 | Processes raw run UV data, subtracts baseline, and computes peak integration | `run` object |
| `runAuto` | Line 2941 | Auto-detects run type, units, fraction tables, and chromatography conditions | `run` object |
| `runCondLines` | Line 7705 | Formats run conditions (column, buffer, flow, gradient) into formatted text lines | `run` object |
| `guessColumn` | Line 7625 | Heuristically identifies column model and dimensions from run title or labels | `run` object / string |
| `guessGradient` | Line 7641 | Parses gradient step changes (%B, CV, or flow rate) from run data | `run` object |
| `poolRows` | Line 3528 | Computes pooled fraction volumes, $A_{280}$, and total protein amounts | `run` object |
| `poolMeas` | Line 3505 | Calculates peak area, height, and concentration for a pooled fraction region | `run` object, pool region |
| `massOf` | Line 3345 | Calculates protein mass (mg) from integrated peak area or $A_{280}$ absorbance | Area, $A_{280}$, $\varepsilon$, MW |
| `integRows` | Line 3464 | Builds peak integration table rows for UI display | `run` object |
| `autoIntegrate` | Line 3544 | Automatically detects and integrates UV baseline peaks above prominence threshold | `run` object |
| `integrateRegion` | Line 3083 | Numerically integrates peak area between retention bounds $a$ and $b$ | $x$-array, $y$-array, $a$, $b$, baseline mode |
| `secCalFor` | Line 3203 | Retrieves active SEC standard calibration curve for a run | `run` object |
| `activeCal` | Line 12995 | Gets currently active SEC calibration curve for the SEC panel | `opt`, `runs` |
| `zoomWindow` | Line 4154 | Computes the zoomed-in sub-window retention boundaries ($a$, $b$) | `lo`, `hi`, user bounds |
| `zoomCompose` | Line 4239 | Assembles composite SVG with the main plot and magnified inset plot | Main SVG, inset builder, window |
| `buildRunFig` | Line 6615 | Generates full SVG for single chromatogram run, supporting zoom inset | `run` object |
| `buildRunPlainSVG` | Line 4536 | Core SVG generator for chromatogram curves, axes, fractions, and full run mode (`wfFull`) | `run` object, options |
| `autoCrop` | Line 5231 | Auto-detects SDS-PAGE gel lane boundaries, vertical bounds, and crop box | `gel` object |
| `detectBands` | Line 5428 | Finds band peaks in a gel lane intensity profile curve | `gel`, lane index, sensitivity |
| `ladderResid` | Line 5515 | Calculates ladder fit residual error for gel $R_f$ calibration | `gel` object |
| `autoLadder` | Line 5913 | Matches gel ladder lane bands against reference ladder size standard values | `gel` object |
| `calib` | Line 5531 | Calibrates molecular weight $\log(M_w)$ vs $R_f$ migration curve for gel | `gel` object |
| `gelBands` | Line 5547 | Returns list of detected gel bands with assigned MW and integrated intensity | `gel` object |
| `lanePurity` | Line 5729 | Calculates relative densitometric purity percentage of target gel lane bands | `gel`, lane index |
| `bandSnap` | Line 5570 | Saves state snapshot of gel tags/marks for undo history | `gel` object |
| `bandUndo` | Line 5578 | Restores previous gel marks/tags state from undo stack | `gel` object |
| `autoContrast` | Line 5949 | Auto-adjusts display contrast/brightness levels for gel image view | `gel` object |
| `wfFromOf` | Line 6870 | Resolves parent step ID for parallel workflow branches | `run` or step object |
| `wfFromNoteOf` | Line 6871 | Resolves branch edge note annotation text | `run` or step object |
| `wfParents` | Line 6873 | Maps each step index to its parent step index in branching workflow | Step list |
| `wfBranches` | Line 6875 | Computes all linear paths from start to terminal leaves for parallel branches | Step list |
| `wfFigList` | Line 6887 | Reorders workflow panels so parallel branches stay grouped contiguously | Step list |
| `wfItem` | Line 8952 | Resolves panel metadata (run, nc, man, prep) for workflow click-to-edit | Step ID |
| `wfSet` | Line 8960 | Updates panel properties (title, arrow note, width, gel zoom, drag offsets `wfDx`/`wfDy`) | Panel item, field, value |
| `renderWfTool` | Line 8970 | Positions and renders floating panel editor toolbar (`#wfTool`) and selection box (`#wfSelBox`) | Active selection `wfSel` |
| `constructModel` | Line 7131 | Generates translated protein sequence model from genetic construct cassette | `prep.gb`, `opt.protSeq` |
| `stepList` | Line 17483 | Builds ordered list of purification steps across workflow pipeline | `runs`, `gels`, `prep` |
| `applyQuick` | Line 17709 | Applies lab protocol template (`LABQ`) to populate workflow steps and conditions | Quick template ID |
| `manSentence` | Line 7612 | Formats written methods sentence for a manual workflow step | Step object |
| `btwSentence` | Line 7605 | Formats written methods sentence for inter-step transfers | Transfer object |
| `ndForm` | Line 12849 | Determines active protein form and extinction coefficient for NanoDrop sample | Run / sample object |
| `ndEpsFor` | Line 12850 | Calculates molar extinction coefficient $\varepsilon_{280}$ for a protein form | Run ID / protein form |
| `cleanSeq` | Line 10279 | Cleans amino acid sequence string (removes whitespace and digits) | Sequence string |
| `seqMass` | Line 10280 | Calculates molecular weight (Da) from amino acid sequence | Sequence string |
| `seqA280` | Line 10285 | Calculates extinction coefficient $\varepsilon_{280}$ ($\text{M}^{-1}\text{cm}^{-1}$) from sequence | Sequence string |
| `seqPI` | Line 10296 | Estimates theoretical isoelectric point (pI) from protein sequence | Sequence string |
| `ndStats` | Line 12887 | Calculates mean, SD, and CV% for NanoDrop sample replicate measurements | Samples array |
| `sumRows` | Line 9218 | Generates purification summary table rows across all workflow steps | `runs`, `gels`, `prep`, `opt` |
| `finalYield` | Line 6622 | Calculates final recovery amount (mg, mg/L, mg/g cells) for a workflow branch | Workflow branch path |
| `finalYields` | Line 6640 | Computes per-branch final yields across all parallel workflow branches | `wfBranches()` |
| `yieldLine` | Line 6646 | Renders final yield text annotation line beneath the workflow figure SVG | Rendered SVG result |
| `methodsText` | Line 7720 | Generates full written Materials and Methods and Results text paragraphs | `runs`, `gels`, `prep`, `opt` |
| `renderSumTable` | Line 9387 | Renders purification yield and recovery summary HTML table | `sumRows()` |
| `renderBandTable` | Line 8767 | Renders gel densitometry and band purity HTML table | `gel`, `gelBands()` |
| `renderIntTable` | Line 9592 | Renders peak integration details HTML table | `run`, `integRows()` |
| `moreSync` | Line 13155 | Expands More options disclosures when any enclosed setting differs from default | `opt`, `DEF` |
| `grpStatus` | Line 13184 | Updates one-line status summary labels on closed panel section headers | `opt` object |
| `projectData` | Line 13527 | Packs current workspace state into exportable project JSON structure | `runs`, `gels`, `prep`, `opt` |
| `openProject` | Line 13566 | Loads project JSON object into current workspace state | Project data JSON |
| `importAsProject` | Line 13614 | Opens saved project file as a new isolated project in workspace | Project data JSON |
| `storeInit` | Line 13650 | Initializes IndexedDB (`hfb-projects`) or Cloud storage backends | Window environment |
| `packCloud` | Line 13715 | Packs project state and uploads heavy asset blobs to cloud storage | Workspace snapshot |
| `unpackCloud` | Line 13841 | Downloads cloud asset blobs and restores full project state | Cloud project state |
| `saveOne` | Line 13920 | Saves project state to IndexedDB or Cloud database store | Project ID, snapshot |
| `storeLoad` | Line 13948 | Loads project state from IndexedDB or Cloud database store | Project ID |
| `storeDelete` | Line 13958 | Deletes project record from IndexedDB or Cloud database store | Project ID |
| `render` | Line 8158 | Master UI render routine updating figures and active panels | Global app state |
| `buildWorkflow` | Line 6674 | Generates multi-panel composite figure SVG (runs + gel lanes + yield line) | `runs`, `gels`, `prep` |
| `buildStepFig` | Line 17902 | Generates step timeline diagram SVG | `stepList()` |
| `buildConcFig` | Line 12958 | Generates NanoDrop $A_{280}$ concentration bar chart SVG | `ndSamples` |
| `buildNDSVG` | Line 12961 | Generates full NanoDrop panel SVG (spectra or bar chart) | `ndSamples` |
| `buildPrepSVG` | Line 7195 | Generates construct / expression / lysis panel SVG diagram | `prep` state |
| `buildStructSVG` | Line 11201 | Generates PDB protein structure domain diagram SVG | `struct` state |
| `renderList` | Line 8357 | Renders sidebar list of loaded runs, gels, and traces | `runs`, `gels`, `traces` |
| `syncControls` | Line 8644 | Synchronizes HTML input controls with `opt` settings state | `opt` object |
| `renderHome` | Line 14319 | Renders home screen project workspace cards list | `storeList()` |
| `renderSteps` | Line 17561 | Renders step timeline HTML controls and SVG diagram | `stepList()` |
| `renderStepSheet` | Line 17572 | Renders step detail editor sheet in UI | Selected step |
| `renderND` | Line 12902 | Renders NanoDrop data table, stats, and spectrum SVG | `ndSamples` |
| `renderSec` | Line 13016 | Renders SEC calibration standards panel and curve SVG | `secCals`, `runs` |
| `renderPrep` | Line 10703 | Renders construct / expression panel HTML controls and SVG | `prep` state |
| `renderNext` | Line 13248 | Renders next suggested action banner above figure | `nextStep()` |
| `downloads` | Line 17944 | Triggers browser file download of SVG, PNG, or JSON | Content blob, filename |
| `toPng` | Line 17992 | Renders SVG string onto HTML canvas and exports High-DPI PNG | SVG string, DPI/scale |
| `zip` | Line 18012 | Creates ZIP archive containing exported figure files | Files map |
| `saveFile` | Line 17947 | Triggers browser file download for text or binary content | Filename, content |

---

## Where to Change X

| Task | Functions / Objects to Edit | Location / Notes |
|---|---|---|
| **Add a new import format** | `loadFiles` (Line 10113), `addParsed` (Line 10233), Section `parsing` | Add parsing logic in `parsing: generic` or `parsing: ÄKTA` section |
| **Add a new figure option** | `DEF` (Line 2123), `syncControls` (Line 8644), `onOpt` (Line 8700), `buildRunPlainSVG` / `buildWorkflow` | Register default in `DEF`, bind UI control in `syncControls`, apply in SVG build functions |
| **Modify zoom inset behavior** | `zoomWindow` (Line 4154), `zoomCompose` (Line 4239), `buildRunFig` (Line 6615) | Adjust magnification, inset placement (`tr`, `tl`, `br`, `beside`), or connector line drawing in `figure: zoom inset` |
| **Adjust workflow full chromatograms** | `buildRunPlainSVG` (Line 4536), `opt.wfFull` | Edit x-axis windowing condition (`opt.wfFull && ov.nest`) under `figure: ÄKTA run chart` |
| **Modify workflow panel dragging** | `wfItem` (Line 8952), `wfSet` (Line 8960), `renderWfTool` (Line 8970), `#wfTool`, `#wfSelBox` | Adjust floating toolbar, drag delta calculations, or offset reset logic under `editing the workflow figure in place` |
| **Modify parallel workflow branching** | `wfFromOf` (Line 6870), `wfParents` (Line 6873), `wfBranches` (Line 6875), `composeRuns` (Line 6359) | Adjust branch topology, connector arrows, or branch grouping under `composite: run with gels, and the workflow` |
| **Update GenBank parsing or text pasting** | `parseGenBank` (Line 6987), `loadGenBankText` (Line 10685), `#gbPaste` | Edit feature/CDS extraction or paste box handling in `upstream steps` and `construct and expression panel` |
| **Modify side panel or More options** | `ADV` (Line 13136), `moreSync` (Line 13155), `grpStatus` (Line 13184), `#panelSearch` (Line 8178) | Edit progressive disclosure IDs in `ADV` or search behavior in `More options inside each section` |
| **Modify yield reporting & calculation** | `finalYield` (Line 6622), `finalYields` (Line 6640), `yieldLine` (Line 6646), `methodsText` (Line 7720) | Adjust recovery calculation, per-culture/per-gram cell basis, or yield line rendering under `composite` and `run conditions` |
| **Add a new column in summary table** | `sumRows` (Line 9218), `renderSumTable` (Line 9387) | Add field calculation in `sumRows` and HTML table header/cell in `renderSumTable` |
| **Add a new methods sentence** | `methodsText` (Line 7720), `runCondLines` (Line 7705), `manSentence` (Line 7612), `btwSentence` (Line 7605) | Edit sentence builders under `run conditions` section |
| **Add a new gel ladder preset** | `LADDERS` (Line 2176), `#g-preset` dropdown (Line 2183) | Add ladder entry with reference band sizes to `LADDERS` constant |
| **Add a new host contaminant protein** | `KNOWN_DEFAULT` (Line 2141) | Add protein entry `{ name, kda, kind: 'contam', ctx, src }` to `KNOWN_DEFAULT` array |
| **Modify peak integration math** | `integrateRegion` (Line 3083), `procFull` (Line 3456), `autoIntegrate` (Line 3544) | Edit baseline fitting or numerical integration algorithms under `peak integration` |
| **Modify SEC calibration fit** | `secCalFor` (Line 3203), `renderSec` (Line 13016), `onSec` (Line 13079) | Edit linear/polynomial calibration regression fitting in `size exclusion (SEC)` section |
| **Modify gel band auto-detection** | `detectBands` (Line 5428), `autoCrop` (Line 5231), `autoLadder` (Line 5913) | Adjust sensitivity thresholds or peak picking in `gel densitometry` section |
| **Modify lane purity calculation** | `lanePurity` (Line 5729), `renderBandTable` (Line 8767) | Adjust band background subtraction or total intensity normalization in `band tags and purity` |
| **Add a new NanoDrop file format** | `parseNanoDrop` (Line 12759), `looksNanoDrop` (Line 12725), `addNanoDrop` (Line 12820) | Add header recognition and row parsing under `NanoDrop: protein A280 readings` |
| **Modify step timeline / templates** | `LABQ` (Line 17629), `applyQuick` (Line 17709), `stepList` (Line 17483) | Edit protocol step templates in `quick fill` section |
| **Add field to project export JSON** | `projectData` (Line 13527), `openProject` (Line 13566), `packCloud` (Line 13715), `unpackCloud` (Line 13841) | Update export serializer and import deserializer under `projects` |
| **Modify figure SVG export (PNG/ZIP)** | `toPng` (Line 17992), `zip` (Line 18012), `downloads` (Line 17944), `saveFile` (Line 17947) | Update canvas rendering, resolution scaling, or archive creation in `export` section |
| **Modify construct / expression SVG** | `buildPrepSVG` (Line 7195), `constructSVG` (Line 7479), `ncSVG` (Line 7305) | Edit vector layout in `construct and expression panel` section |
| **Modify IndexedDB / Cloud storage** | `storeInit` (Line 13650), `saveOne` (Line 13920), `storeLoad` (Line 13948), `storeDelete` (Line 13958) | Edit storage drivers under `projects: browser & cloud storage` section |
| **Modify home screen project list** | `renderHome` (Line 14319), `openStoredProject` (Line 14746) | Edit workspace card rendering under `home` section |
| **Modify "What to do next" guidance** | `renderNext` (Line 13248), `nextStep` (Line 13203) | Edit step recommendation rules under `what to do next` section |
| **Modify figure preset dimensions** | `PRESETS` (Line 2166) | Update width, height, font size, line weight in `PRESETS` constant |
| **Add a new UI panel or tab** | `render` (Line 8158), `syncControls` (Line 8644), Section `collapsible panel sections` | Add HTML panel markup and bind rendering update in `UI` section |
