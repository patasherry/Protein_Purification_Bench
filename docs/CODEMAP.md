# Protein Purification Bench Code Map (`protein-purification-bench.html`)

> **Note:** The line ranges in **Sections** and symbol line numbers in **Key Functions** and **Where to Change X** are rewritten automatically after every merge that changes the app (`node tests/tools/codemap.js --write`, run by the Code map workflow), so they match `main`. On a branch of your own they drift as you edit: run `node tests/tools/codemap.js --plain` for section ranges in your working copy, or `node tests/tools/codemap.js --check` to verify `docs/CODEMAP.md` is current.

---

## Sections

| Lines | Section | Purpose |
|---|---|---|
| 2157–2242 | `helpers` | Generic string escaping, array math, tick fitting, formatting, and SVG helpers |
| 2243–2510 | `parsing: generic` | General text/CSV/TSV chromatogram parsing, header detection, and delimiter splitting |
| 2511–2621 | `parsing: ÄKTA / UNICORN` | ÄKTA exported CSV parsing for UV, gradient (%B), conductivity, pressure, and fraction logs |
| 2622–2726 | `UNICORN 7 result archive (.zip)` | Decompressing UNICORN 7 `.zip` archives and extracting binary result curves |
| 2727–2845 | `traces and runs` | Managing trace data objects, baseline correction, smoothing, and run data creation |
| 2846–2970 | `runs: windows and fractions` | Fraction boundary detection, fraction segment calculation, and time/volume windowing |
| 2971–3061 | `peak integration` | Numerical integration algorithms (Simpson/trapezoidal, Gaussian fit) between retention limits |
| 3062–3514 | `size exclusion (SEC)` | SEC molecular weight calibration, standards curve fitting ($V_e/V_0$ and $K_{av}$ vs $\log M_w$), and peak mass calculations |
| 3515–3930 | `figure: shared bits` | Common SVG chart dimensions, axis tick rendering, styles, and color definitions |
| 3931–4269 | `figure: zoom inset` | Magnified inset plot on HPLC and ÄKTA figures showing an expanded sub-window within or beside the main chart |
| 4270–4435 | `figure: HPLC overlay` | Rendering analytical HPLC overlay chromatograms with aligned peak labels and legend |
| 4436–4940 | `figure: ÄKTA run chart` | Rendering ÄKTA preparative run figures with dual Y-axes, fractions, and phase shading |
| 4941–5147 | `gels` | SDS-PAGE gel image object construction, lane assignments, and crop metadata |
| 5148–5261 | `auto crop: find the stained lanes, their spacing, and the top and bottom of the bands` | Image processing to detect stained SDS-PAGE lanes, lane spacing, and top/bottom gel bounds |
| 5262–5507 | `gel densitometry: lane profiles, bands, ladder calibration` | Lane pixel intensity profile extraction, band peak detection, and ladder $R_f$ log-MW calibration |
| 5508–6129 | `band tags and purity` | Gel band tagging, contaminant identification, known protein matching, and lane purity math |
| 6130–6626 | `composite: run with gels, and the workflow` | Rendering multi-panel purification workflow figures combining chromatograms, SDS-PAGE gel aligned lanes, parallel branches, and final yield line |
| 6627–7499 | `upstream steps: construct, expression and lysis, drawn before the first column` | Upstream purification steps (construct cassette, expression, lysis, cleavage) diagram rendering and GenBank parsing |
| 7500–7834 | `run conditions: column, buffers, flow, temperature, gradient, load, fractions` | Formatting run conditions (column model, buffer compositions, flow rate, gradient) and generating methods and results text |
| 7835–8031 | `figures` | Active figure selection and figure state getters |
| 8032–8826 | `UI` | DOM element event bindings, tab management, control synchronization, and interactive table rendering |
| 8827–9588 | `editing the workflow figure in place: click a panel for its title, arrow note, width and gel size` | On-figure interactive click handlers and floating toolbar (`#wfTool`, `#wfSelBox`) to adjust panel titles, arrow notes, widths, gel heights, and drag offsets (`wfDx`, `wfDy`) |
| 9589–10100 | `loading` | File drag-and-drop / file input handlers for chromatograms, gel images, GenBank, and PDB files |
| 10101–10509 | `protein: sequence properties and PDB structures` | Protein MW, $\varepsilon_{280}$, pI calculations from sequence, and PDB/mmCIF 3D structure domain parsing |
| 10510–11064 | `construct and expression panel` | UI controls, GenBank file loading/text pasting (`#gbPaste`), and SVG builder for construct cassette, expression host, and lysis parameters |
| 11065–11066 | `NanoDrop: protein A280 readings` | The `ndSamples` list only; the NanoDrop code is in the section below |
| 11067–11126 | `activity assays: data model` | Assay entries (Bradford, BCA, activity) and their stored fields |
| 11127–12557 | `activity assays: calculation engine` | Standard curves, sample concentrations and specific activity from assay readings |
| 12558–12826 | `NanoDrop: file recognition, parsing, readings and figure` | Recognises NanoDrop exports, parses spectra and summary tables, decimal conventions, concentrations from $A_{280}$, the NanoDrop table and figure |
| 12827–12957 | `SEC panel` | UI controls and calibration curve plots for size-exclusion chromatography standards |
| 12958–12967 | `collapsible panel sections (remembered), each with a one-line summary when closed` | Expand/collapse accordion panel UI state persistence in `localStorage` |
| 12968–13028 | `More options inside each section (open or closed remembered), and the settings search` | Condensed progressive disclosure sections (`details.more`), settings search filter (`#panelSearch`), and automatic expansion of non-default settings (`moreSync`) |
| 13029–13087 | `what to do next: one suggestion above the figure, with a button that takes you there` | Guided workflow suggestion bar above figures with actionable next-step buttons |
| 13088–13458 | `projects: everything in one JSON file` | Exporting workspace state to `.json` files and importing project files |
| 13459–13870 | `projects: a project per purification, saved with the page (db + assets) or in this browser` | IndexedDB (`hfb-projects`) and cloud persistence for multi-project management and asset blob storage |
| 13871–14617 | `home` | Home screen workspace project list and project creation/opening UI |
| 14618–15710 | `projects: directory, folders, preparations, explorer and file attachments` | The project Explorer: folders, preparations, archive and permanent delete, attached files |
| 15711–17268 | `cloning workflow: stages, attempts and lineage` | The cloning engine: stage kinds and templates as data (`CL_KIND`, `CL_TPL`), attempts, flags, lineage and the `#clonePanel` |
| 17269–17428 | `the step timeline` | Step-by-step purification timeline editor and step metadata sheet |
| 17429–17733 | `quick fill: standard biochemistry procedures, one click per step; every field stays editable` | Preset procedures that fill a step's fields in one click |
| 17734–17879 | `export` | Exporting figures to High-DPI PNG, SVG, and bundled ZIP archives |
| 17880–18094 | `example data` | Built-in demo chromatogram curves and gel images for instant testing |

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
| `parseText` | Line 2417 | Parses raw ASCII/CSV/TSV chromatogram data lines into numeric series | Raw text string |
| `parseGenBank` | Line 6903 | Parses GenBank text to extract CDS features, tags, and amino acid sequences | GenBank file text |
| `loadGenBankText` | Line 10521 | Validates and processes GenBank text from file import or paste box (`#gbPaste`) | GenBank text string |
| `parseStructure` | Line 10341 | Parses PDB or mmCIF structure file into protein entities and chain metadata | PDB/CIF file text |
| `parseNanoDrop` | Line 12593 | Parses NanoDrop exported spectra CSV/TSV or concentration summary tables | File text string |
| `looksNanoDrop` | Line 12559 | Checks if text file content matches NanoDrop export header signatures | File text string |
| `fracSegments` | Line 2847 | Splits fraction boundaries into continuous baseline time/volume segments | `run` object |
| `procFull` | Line 3384 | Processes raw run UV data, subtracts baseline, and computes peak integration | `run` object |
| `runAuto` | Line 2869 | Auto-detects run type, units, fraction tables, and chromatography conditions | `run` object |
| `runCondLines` | Line 7621 | Formats run conditions (column, buffer, flow, gradient) into formatted text lines | `run` object |
| `guessColumn` | Line 7541 | Heuristically identifies column model and dimensions from run title or labels | `run` object / string |
| `guessGradient` | Line 7557 | Parses gradient step changes (%B, CV, or flow rate) from run data | `run` object |
| `poolRows` | Line 3456 | Computes pooled fraction volumes, $A_{280}$, and total protein amounts | `run` object |
| `poolMeas` | Line 3433 | Calculates peak area, height, and concentration for a pooled fraction region | `run` object, pool region |
| `massOf` | Line 3273 | Calculates protein mass (mg) from integrated peak area or $A_{280}$ absorbance | Area, $A_{280}$, $\varepsilon$, MW |
| `integRows` | Line 3392 | Builds peak integration table rows for UI display | `run` object |
| `autoIntegrate` | Line 3472 | Automatically detects and integrates UV baseline peaks above prominence threshold | `run` object |
| `integrateRegion` | Line 3011 | Numerically integrates peak area between retention bounds $a$ and $b$ | $x$-array, $y$-array, $a$, $b$, baseline mode |
| `secCalFor` | Line 3131 | Retrieves active SEC standard calibration curve for a run | `run` object |
| `activeCal` | Line 12829 | Gets currently active SEC calibration curve for the SEC panel | `opt`, `runs` |
| `zoomWindow` | Line 4080 | Computes the zoomed-in sub-window retention boundaries ($a$, $b$) | `lo`, `hi`, user bounds |
| `zoomCompose` | Line 4165 | Assembles composite SVG with the main plot and magnified inset plot | Main SVG, inset builder, window |
| `buildRunFig` | Line 6533 | Generates full SVG for single chromatogram run, supporting zoom inset | `run` object |
| `buildRunPlainSVG` | Line 4462 | Core SVG generator for chromatogram curves, axes, fractions, and full run mode (`wfFull`) | `run` object, options |
| `autoCrop` | Line 5149 | Auto-detects SDS-PAGE gel lane boundaries, vertical bounds, and crop box | `gel` object |
| `detectBands` | Line 5346 | Finds band peaks in a gel lane intensity profile curve | `gel`, lane index, sensitivity |
| `ladderResid` | Line 5433 | Calculates ladder fit residual error for gel $R_f$ calibration | `gel` object |
| `autoLadder` | Line 5831 | Matches gel ladder lane bands against reference ladder size standard values | `gel` object |
| `calib` | Line 5449 | Calibrates molecular weight $\log(M_w)$ vs $R_f$ migration curve for gel | `gel` object |
| `gelBands` | Line 5465 | Returns list of detected gel bands with assigned MW and integrated intensity | `gel` object |
| `lanePurity` | Line 5647 | Calculates relative densitometric purity percentage of target gel lane bands | `gel`, lane index |
| `bandSnap` | Line 5488 | Saves state snapshot of gel tags/marks for undo history | `gel` object |
| `bandUndo` | Line 5496 | Restores previous gel marks/tags state from undo stack | `gel` object |
| `autoContrast` | Line 5867 | Auto-adjusts display contrast/brightness levels for gel image view | `gel` object |
| `wfFromOf` | Line 6786 | Resolves parent step ID for parallel workflow branches | `run` or step object |
| `wfFromNoteOf` | Line 6787 | Resolves branch edge note annotation text | `run` or step object |
| `wfParents` | Line 6789 | Maps each step index to its parent step index in branching workflow | Step list |
| `wfBranches` | Line 6791 | Computes all linear paths from start to terminal leaves for parallel branches | Step list |
| `wfFigList` | Line 6803 | Reorders workflow panels so parallel branches stay grouped contiguously | Step list |
| `wfItem` | Line 8828 | Resolves panel metadata (run, nc, man, prep) for workflow click-to-edit | Step ID |
| `wfSet` | Line 8836 | Updates panel properties (title, arrow note, width, gel zoom, drag offsets `wfDx`/`wfDy`) | Panel item, field, value |
| `renderWfTool` | Line 8844 | Positions and renders floating panel editor toolbar (`#wfTool`) and selection box (`#wfSelBox`) | Active selection `wfSel` |
| `constructModel` | Line 7047 | Generates translated protein sequence model from genetic construct cassette | `prep.gb`, `opt.protSeq` |
| `stepList` | Line 17289 | Builds ordered list of purification steps across workflow pipeline | `runs`, `gels`, `prep` |
| `applyQuick` | Line 17513 | Applies lab protocol template (`LABQ`) to populate workflow steps and conditions | Quick template ID |
| `manSentence` | Line 7528 | Formats written methods sentence for a manual workflow step | Step object |
| `btwSentence` | Line 7521 | Formats written methods sentence for inter-step transfers | Transfer object |
| `ndForm` | Line 12683 | Determines active protein form and extinction coefficient for NanoDrop sample | Run / sample object |
| `ndEpsFor` | Line 12684 | Calculates molar extinction coefficient $\varepsilon_{280}$ for a protein form | Run ID / protein form |
| `cleanSeq` | Line 10116 | Cleans amino acid sequence string (removes whitespace and digits) | Sequence string |
| `seqMass` | Line 10117 | Calculates molecular weight (Da) from amino acid sequence | Sequence string |
| `seqA280` | Line 10122 | Calculates extinction coefficient $\varepsilon_{280}$ ($\text{M}^{-1}\text{cm}^{-1}$) from sequence | Sequence string |
| `seqPI` | Line 10133 | Estimates theoretical isoelectric point (pI) from protein sequence | Sequence string |
| `ndStats` | Line 12721 | Calculates mean, SD, and CV% for NanoDrop sample replicate measurements | Samples array |
| `sumRows` | Line 9091 | Generates purification summary table rows across all workflow steps | `runs`, `gels`, `prep`, `opt` |
| `finalYield` | Line 6540 | Calculates final recovery amount (mg, mg/L, mg/g cells) for a workflow branch | Workflow branch path |
| `finalYields` | Line 6558 | Computes per-branch final yields across all parallel workflow branches | `wfBranches()` |
| `yieldLine` | Line 6564 | Renders final yield text annotation line beneath the workflow figure SVG | Rendered SVG result |
| `methodsText` | Line 7636 | Generates full written Materials and Methods and Results text paragraphs | `runs`, `gels`, `prep`, `opt` |
| `renderSumTable` | Line 9260 | Renders purification yield and recovery summary HTML table | `sumRows()` |
| `renderBandTable` | Line 8677 | Renders gel densitometry and band purity HTML table | `gel`, `gelBands()` |
| `renderIntTable` | Line 9452 | Renders peak integration details HTML table | `run`, `integRows()` |
| `moreSync` | Line 12989 | Expands More options disclosures when any enclosed setting differs from default | `opt`, `DEF` |
| `grpStatus` | Line 13018 | Updates one-line status summary labels on closed panel section headers | `opt` object |
| `projectData` | Line 13361 | Packs current workspace state into exportable project JSON structure | `runs`, `gels`, `prep`, `opt` |
| `openProject` | Line 13398 | Loads project JSON object into current workspace state | Project data JSON |
| `importAsProject` | Line 13446 | Opens saved project file as a new isolated project in workspace | Project data JSON |
| `storeInit` | Line 13482 | Initializes IndexedDB (`hfb-projects`) or Cloud storage backends | Window environment |
| `packCloud` | Line 13547 | Packs project state and uploads heavy asset blobs to cloud storage | Workspace snapshot |
| `unpackCloud` | Line 13673 | Downloads cloud asset blobs and restores full project state | Cloud project state |
| `saveOne` | Line 13752 | Saves project state to IndexedDB or Cloud database store | Project ID, snapshot |
| `storeLoad` | Line 13780 | Loads project state from IndexedDB or Cloud database store | Project ID |
| `storeDelete` | Line 13790 | Deletes project record from IndexedDB or Cloud database store | Project ID |
| `render` | Line 8074 | Master UI render routine updating figures and active panels | Global app state |
| `buildWorkflow` | Line 6592 | Generates multi-panel composite figure SVG (runs + gel lanes + yield line) | `runs`, `gels`, `prep` |
| `buildStepFig` | Line 17694 | Generates step timeline diagram SVG | `stepList()` |
| `buildConcFig` | Line 12792 | Generates NanoDrop $A_{280}$ concentration bar chart SVG | `ndSamples` |
| `buildNDSVG` | Line 12795 | Generates full NanoDrop panel SVG (spectra or bar chart) | `ndSamples` |
| `buildPrepSVG` | Line 7111 | Generates construct / expression / lysis panel SVG diagram | `prep` state |
| `buildStructSVG` | Line 11037 | Generates PDB protein structure domain diagram SVG | `struct` state |
| `renderList` | Line 8271 | Renders sidebar list of loaded runs, gels, and traces | `runs`, `gels`, `traces` |
| `syncControls` | Line 8558 | Synchronizes HTML input controls with `opt` settings state | `opt` object |
| `renderHome` | Line 14153 | Renders home screen project workspace cards list | `storeList()` |
| `renderSteps` | Line 17366 | Renders step timeline HTML controls and SVG diagram | `stepList()` |
| `renderStepSheet` | Line 17376 | Renders step detail editor sheet in UI | Selected step |
| `renderND` | Line 12736 | Renders NanoDrop data table, stats, and spectrum SVG | `ndSamples` |
| `renderSec` | Line 12850 | Renders SEC calibration standards panel and curve SVG | `secCals`, `runs` |
| `renderPrep` | Line 10539 | Renders construct / expression panel HTML controls and SVG | `prep` state |
| `renderNext` | Line 13082 | Renders next suggested action banner above figure | `nextStep()` |
| `downloads` | Line 17736 | Triggers browser file download of SVG, PNG, or JSON | Content blob, filename |
| `toPng` | Line 17784 | Renders SVG string onto HTML canvas and exports High-DPI PNG | SVG string, DPI/scale |
| `zip` | Line 17804 | Creates ZIP archive containing exported figure files | Files map |
| `saveFile` | Line 17739 | Triggers browser file download for text or binary content | Filename, content |

---

## Where to Change X

| Task | Functions / Objects to Edit | Location / Notes |
|---|---|---|
| **Add a new import format** | `loadFiles` (Line 9950), `addParsed` (Line 10070), Section `parsing` | Add parsing logic in `parsing: generic` or `parsing: ÄKTA` section |
| **Add a new figure option** | `DEF` (Line 2058), `syncControls` (Line 8558), `onOpt` (Line 8614), `buildRunPlainSVG` / `buildWorkflow` | Register default in `DEF`, bind UI control in `syncControls`, apply in SVG build functions |
| **Modify zoom inset behavior** | `zoomWindow` (Line 4080), `zoomCompose` (Line 4165), `buildRunFig` (Line 6533) | Adjust magnification, inset placement (`tr`, `tl`, `br`, `beside`), or connector line drawing in `figure: zoom inset` |
| **Adjust workflow full chromatograms** | `buildRunPlainSVG` (Line 4462), `opt.wfFull` | Edit x-axis windowing condition (`opt.wfFull && ov.nest`) under `figure: ÄKTA run chart` |
| **Modify workflow panel dragging** | `wfItem` (Line 8828), `wfSet` (Line 8836), `renderWfTool` (Line 8844), `#wfTool`, `#wfSelBox` | Adjust floating toolbar, drag delta calculations, or offset reset logic under `editing the workflow figure in place` |
| **Modify parallel workflow branching** | `wfFromOf` (Line 6786), `wfParents` (Line 6789), `wfBranches` (Line 6791), `composeRuns` (Line 6277) | Adjust branch topology, connector arrows, or branch grouping under `composite: run with gels, and the workflow` |
| **Update GenBank parsing or text pasting** | `parseGenBank` (Line 6903), `loadGenBankText` (Line 10521), `#gbPaste` | Edit feature/CDS extraction or paste box handling in `upstream steps` and `construct and expression panel` |
| **Modify side panel or More options** | `ADV` (Line 12970), `moreSync` (Line 12989), `grpStatus` (Line 13018), `#panelSearch` (Line 8092) | Edit progressive disclosure IDs in `ADV` or search behavior in `More options inside each section` |
| **Modify yield reporting & calculation** | `finalYield` (Line 6540), `finalYields` (Line 6558), `yieldLine` (Line 6564), `methodsText` (Line 7636) | Adjust recovery calculation, per-culture/per-gram cell basis, or yield line rendering under `composite` and `run conditions` |
| **Add a new column in summary table** | `sumRows` (Line 9091), `renderSumTable` (Line 9260) | Add field calculation in `sumRows` and HTML table header/cell in `renderSumTable` |
| **Add a new methods sentence** | `methodsText` (Line 7636), `runCondLines` (Line 7621), `manSentence` (Line 7528), `btwSentence` (Line 7521) | Edit sentence builders under `run conditions` section |
| **Add a new gel ladder preset** | `LADDERS` (Line 2111), `#g-preset` dropdown (Line 2118) | Add ladder entry with reference band sizes to `LADDERS` constant |
| **Add a new host contaminant protein** | `KNOWN_DEFAULT` (Line 2076) | Add protein entry `{ name, kda, kind: 'contam', ctx, src }` to `KNOWN_DEFAULT` array |
| **Modify peak integration math** | `integrateRegion` (Line 3011), `procFull` (Line 3384), `autoIntegrate` (Line 3472) | Edit baseline fitting or numerical integration algorithms under `peak integration` |
| **Modify SEC calibration fit** | `secCalFor` (Line 3131), `renderSec` (Line 12850), `onSec` (Line 12913) | Edit linear/polynomial calibration regression fitting in `size exclusion (SEC)` section |
| **Modify gel band auto-detection** | `detectBands` (Line 5346), `autoCrop` (Line 5149), `autoLadder` (Line 5831) | Adjust sensitivity thresholds or peak picking in `gel densitometry` section |
| **Modify lane purity calculation** | `lanePurity` (Line 5647), `renderBandTable` (Line 8677) | Adjust band background subtraction or total intensity normalization in `band tags and purity` |
| **Add a new NanoDrop file format** | `parseNanoDrop` (Line 12593), `looksNanoDrop` (Line 12559), `addNanoDrop` (Line 12654) | Add header recognition and row parsing under `NanoDrop: protein A280 readings` |
| **Modify step timeline / templates** | `LABQ` (Line 17433), `applyQuick` (Line 17513), `stepList` (Line 17289) | Edit protocol step templates in `quick fill` section |
| **Add field to project export JSON** | `projectData` (Line 13361), `openProject` (Line 13398), `packCloud` (Line 13547), `unpackCloud` (Line 13673) | Update export serializer and import deserializer under `projects` |
| **Modify figure SVG export (PNG/ZIP)** | `toPng` (Line 17784), `zip` (Line 17804), `downloads` (Line 17736), `saveFile` (Line 17739) | Update canvas rendering, resolution scaling, or archive creation in `export` section |
| **Modify construct / expression SVG** | `buildPrepSVG` (Line 7111), `constructSVG` (Line 7395), `ncSVG` (Line 7221) | Edit vector layout in `construct and expression panel` section |
| **Modify IndexedDB / Cloud storage** | `storeInit` (Line 13482), `saveOne` (Line 13752), `storeLoad` (Line 13780), `storeDelete` (Line 13790) | Edit storage drivers under `projects: browser & cloud storage` section |
| **Modify home screen project list** | `renderHome` (Line 14153), `openStoredProject` (Line 14576) | Edit workspace card rendering under `home` section |
| **Modify "What to do next" guidance** | `renderNext` (Line 13082), `nextStep` (Line 13037) | Edit step recommendation rules under `what to do next` section |
| **Modify figure preset dimensions** | `PRESETS` (Line 2101) | Update width, height, font size, line weight in `PRESETS` constant |
| **Add a new UI panel or tab** | `render` (Line 8074), `syncControls` (Line 8558), Section `collapsible panel sections` | Add HTML panel markup and bind rendering update in `UI` section |
