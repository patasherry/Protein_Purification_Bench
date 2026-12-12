# Protein Purification Bench Code Map (`protein-purification-bench.html`)

> **Note:** The line ranges in **Sections** and symbol line numbers in **Key Functions** and **Where to Change X** are rewritten automatically after every merge that changes the app (`node tests/tools/codemap.js --write`, run by the Code map workflow), so they match `main`. On a branch of your own they drift as you edit: run `node tests/tools/codemap.js --plain` for section ranges in your working copy, or `node tests/tools/codemap.js --check` to verify `docs/CODEMAP.md` is current.

---

## Sections

| Lines | Section | Purpose |
|---|---|---|
| 2258–2343 | `helpers` | `src/0100_helpers.js` · Generic string escaping, array math, tick fitting, formatting, and SVG helpers |
| 2344–2611 | `parsing: generic` | `src/0120_parsing_generic.js` · General text/CSV/TSV chromatogram parsing, header detection, and delimiter splitting |
| 2612–2722 | `parsing: ÄKTA / UNICORN` | `src/0140_parsing_akta_unicorn.js` · ÄKTA exported CSV parsing for UV, gradient (%B), conductivity, pressure, and fraction logs |
| 2723–2839 | `UNICORN 7 result archive (.zip)` | `src/0160_unicorn_7_result_archive_zip.js` · Decompressing UNICORN 7 `.zip` archives and extracting binary result curves |
| 2840–2958 | `traces and runs` | `src/0180_traces_and_runs.js` · Managing trace data objects, baseline correction, smoothing, and run data creation |
| 2959–3117 | `runs: windows and fractions` | `src/0200_runs_windows_and_fractions.js` · Fraction boundary detection, fraction segment calculation, and time/volume windowing |
| 3118–3212 | `peak integration` | `src/0220_peak_integration.js` · Numerical integration algorithms (Simpson/trapezoidal, Gaussian fit) between retention limits |
| 3213–3756 | `size exclusion (SEC)` | `src/0240_size_exclusion_sec.js` · SEC molecular weight calibration, standards curve fitting ($V_e/V_0$ and $K_{av}$ vs $\log M_w$), and peak mass calculations |
| 3757–4233 | `figure: shared bits` | `src/0260_figure_shared_bits.js` · Common SVG chart dimensions, axis tick rendering, styles, and color definitions |
| 4234–4572 | `figure: zoom inset` | `src/0280_figure_zoom_inset.js` · Magnified inset plot on HPLC and ÄKTA figures showing an expanded sub-window within or beside the main chart |
| 4573–4738 | `figure: HPLC overlay` | `src/0300_figure_hplc_overlay.js` · Rendering analytical HPLC overlay chromatograms with aligned peak labels and legend |
| 4739–5243 | `figure: ÄKTA run chart` | `src/0320_figure_akta_run_chart.js` · Rendering ÄKTA preparative run figures with dual Y-axes, fractions, and phase shading |
| 5244–5458 | `gels` | `src/0340_gels.js` · SDS-PAGE gel image object construction, lane assignments, and crop metadata |
| 5459–5572 | `auto crop: find the stained lanes, their spacing, and the top and bottom of the bands` | `src/0360_auto_crop_find_the_stained_lanes.js` · Image processing to detect stained SDS-PAGE lanes, lane spacing, and top/bottom gel bounds |
| 5573–5818 | `gel densitometry: lane profiles, bands, ladder calibration` | `src/0380_gel_densitometry_lane_profiles.js` · Lane pixel intensity profile extraction, band peak detection, and ladder $R_f$ log-MW calibration |
| 5819–6440 | `band tags and purity` | `src/0400_band_tags_and_purity.js` · Gel band tagging, contaminant identification, known protein matching, and lane purity math |
| 6441–6937 | `composite: run with gels, and the workflow` | `src/0420_composite_run_with_gels.js` · Rendering multi-panel purification workflow figures combining chromatograms, SDS-PAGE gel aligned lanes, parallel branches, and final yield line |
| 6938–7196 | `upstream steps: construct, expression and lysis, drawn before the first column` | `src/0440_upstream_steps_construct.js` · The upstream step model (construct, primers, clones, OD600 growth, expression, lysis, cleavage), manual steps and the workflow figure's panel list and branches |
| 7197–7379 | `upstream steps: GenBank and the construct model` | `src/0445_upstream_steps_genbank_and_the_construct.js` · GenBank parsing (locations, CDS, translation), the expression cassette, tag and protease-site splitting, and the construct model for the figure |
| 7380–7548 | `upstream steps: figure text and step glyphs` | `src/0450_upstream_steps_figure_text_and_step_glyp.js` · Rich text and wrapping in figure lines, protease amounts, the upstream panels' text lines, and the step schematics (glyphs) |
| 7549–7830 | `upstream steps: panels for Concentrated, growth curves and the construct schematic` | `src/0455_upstream_steps_panels_for_concentrated.js` · The Concentrated (NanoDrop) panel, OD600 growth curves and spectra, run-condition panels, the construct schematic and the structure panel |
| 7831–8192 | `run conditions: column, buffers, flow, temperature, gradient, load, fractions` | `src/0460_run_conditions_column.js` · Formatting run conditions (column model, buffer compositions, flow rate, gradient) and generating methods and results text |
| 8193–8393 | `figures` | `src/0480_figures.js` · Active figure selection and figure state getters |
| 8394–8629 | `UI` | `src/0500_ui.js` · Rendering (render, renderPass), the workflow-full view, gel ladder detection, gel cards, known proteins and the lane tables |
| 8630–8975 | `UI: gel lanes, panel layout and gel controls` | `src/0505_ui_gel_lanes.js` · Lane edits (onLane), the side panel width and layout, syncControls and gel controls (onGel) |
| 8976–9090 | `UI: settings, undo and sliders` | `src/0510_ui_settings.js` · Number limits for typed fields, checking settings read from files (checkOpt), undo of setting changes, setOpt, the shortcut list and slider values |
| 9091–9283 | `UI: gel buttons, band table, lane profiles and figure clicks` | `src/0515_ui_gel_buttons.js` · The band table, lane profile plots, chip actions, band CSV export, the next-step prompt and figure clicks (hover readout, peak labels, ladder marking) |
| 9284–10148 | `editing the workflow figure in place: click a panel for its title, arrow note, width and gel size` | `src/0520_editing_the_workflow_figure_in_place_cli.js` · On-figure interactive click handlers and floating toolbar (`#wfTool`, `#wfSelBox`) to adjust panel titles, arrow notes, widths, gel heights, and drag offsets (`wfDx`, `wfDy`) |
| 10149–10660 | `loading` | `src/0540_loading.js` · File drag-and-drop / file input handlers for chromatograms, gel images, GenBank, and PDB files |
| 10661–11082 | `protein: sequence properties and PDB structures` | `src/0560_protein_sequence_properties_and_pdb_stru.js` · Protein MW, $\varepsilon_{280}$, pI calculations from sequence, and PDB/mmCIF 3D structure domain parsing |
| 11083–11642 | `construct and expression panel` | `src/0580_construct_and_expression_panel.js` · UI controls, GenBank file loading/text pasting (`#gbPaste`), and SVG builder for construct cassette, expression host, and lysis parameters |
| 11643–11644 | `NanoDrop: protein A280 readings` | `src/0600_nanodrop_protein_a280_readings.js` · The `ndSamples` list only; the NanoDrop code is in the section below |
| 11645–11704 | `activity assays: data model` | `src/0620_activity_assays_data_model.js` · Assay entries (Bradford, BCA, activity) and their stored fields |
| 11705–13509 | `activity assays: calculation engine` | `src/0640_activity_assays_calculation_engine.js` · Standard curves, sample concentrations and specific activity from assay readings |
| 13510–13849 | `NanoDrop: file recognition, parsing, readings and figure` | `src/0660_nanodrop_file_recognition.js` · Recognises NanoDrop exports, parses spectra and summary tables, decimal conventions, concentrations from $A_{280}$, the NanoDrop table and figure |
| 13850–13980 | `SEC panel` | `src/0680_sec_panel.js` · UI controls and calibration curve plots for size-exclusion chromatography standards |
| 13981–13990 | `collapsible panel sections (remembered), each with a one-line summary when closed` | `src/0700_collapsible_panel_sections_remembered.js` · Expand/collapse accordion panel UI state persistence in `localStorage` |
| 13991–14051 | `More options inside each section (open or closed remembered), and the settings search` | `src/0720_more_options_inside_each_section_open_or.js` · Condensed progressive disclosure sections (`details.more`), settings search filter (`#panelSearch`), and automatic expansion of non-default settings (`moreSync`) |
| 14052–14110 | `what to do next: one suggestion above the figure, with a button that takes you there` | `src/0740_what_to_do_next_one_suggestion_above_the.js` · Guided workflow suggestion bar above figures with actionable next-step buttons |
| 14111–14486 | `projects: everything in one JSON file` | `src/0760_projects_everything_in_one_json_file.js` · Exporting workspace state to `.json` files and importing project files |
| 14487–14945 | `projects: a project per purification, saved with the page (db + assets) or in this browser` | `src/0780_projects_a_project_per_purification.js` · IndexedDB (`hfb-projects`) and cloud persistence for multi-project management and asset blob storage |
| 14946–15718 | `home` | `src/0800_home.js` · Home screen workspace project list and project creation/opening UI |
| 15719–16811 | `projects: directory, folders, preparations, explorer and file attachments` | `src/0820_projects_directory.js` · The project Explorer: folders, preparations, archive and permanent delete, attached files |
| 16812–18368 | `cloning workflow: stages, attempts and lineage` | `src/0840_cloning_workflow_stages.js` · The cloning engine: stage kinds and templates as data (`CL_KIND`, `CL_TPL`), attempts, flags, lineage and the `#clonePanel` |
| 18369–18535 | `the step timeline` | `src/0860_the_step_timeline.js` · Step-by-step purification timeline editor and step metadata sheet |
| 18536–18862 | `quick fill: standard biochemistry procedures, one click per step; every field stays editable` | `src/0880_quick_fill_standard_biochemistry_procedu.js` · Preset procedures that fill a step's fields in one click |
| 18863–19069 | `export` | `src/0900_export.js` · Exporting figures to High-DPI PNG, SVG, and bundled ZIP archives |
| 19070–19284 | `example data` | `src/0920_example_data.js` · Built-in demo chromatogram curves and gel images for instant testing |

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
  - `cleave`, `cleaveAfter`, `protease`, `protBy` (`vol`, `amt` or `ratio`), `protVol`, `protVolU`, `protConc`, `protConcU`, `protAmt`, `protAmtU`, `ratio`, `clvTemp`, `clvTime`, `dialBuffer`, `mwco`, `dialVol`, `dialChanges`: Tag cleavage and dialysis parameters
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
| `parseText` | Line 2518 | Parses raw ASCII/CSV/TSV chromatogram data lines into numeric series | Raw text string |
| `parseGenBank` | Line 7217 | Parses GenBank text to extract CDS features, tags, and amino acid sequences | GenBank file text |
| `loadGenBankText` | Line 11094 | Validates and processes GenBank text from file import or paste box (`#gbPaste`) | GenBank text string |
| `parseStructure` | Line 10908 | Parses PDB or mmCIF structure file into protein entities and chain metadata | PDB/CIF file text |
| `parseNanoDrop` | Line 13583 | Parses NanoDrop exported spectra CSV/TSV or concentration summary tables | File text string |
| `looksNanoDrop` | Line 13511 | Checks if text file content matches NanoDrop export header signatures | File text string |
| `fracSegments` | Line 2960 | Splits fraction boundaries into continuous baseline time/volume segments | `run` object |
| `procFull` | Line 3577 | Processes raw run UV data, subtracts baseline, and computes peak integration | `run` object |
| `runAuto` | Line 3016 | Auto-detects run type, units, fraction tables, and chromatography conditions | `run` object |
| `runCondLines` | Line 7952 | Formats run conditions (column, buffer, flow, gradient) into formatted text lines | `run` object |
| `guessColumn` | Line 7872 | Heuristically identifies column model and dimensions from run title or labels | `run` object / string |
| `guessGradient` | Line 7888 | Parses gradient step changes (%B, CV, or flow rate) from run data | `run` object |
| `poolRows` | Line 3651 | Computes pooled fraction volumes, $A_{280}$, and total protein amounts | `run` object |
| `poolMeas` | Line 3627 | Calculates peak area, height, and concentration for a pooled fraction region | `run` object, pool region |
| `massOf` | Line 3425 | Calculates protein mass (mg) from integrated peak area or $A_{280}$ absorbance | Area, $A_{280}$, $\varepsilon$, MW |
| `integRows` | Line 3585 | Builds peak integration table rows for UI display | `run` object |
| `autoIntegrate` | Line 3677 | Automatically detects and integrates UV baseline peaks above prominence threshold | `run` object |
| `integrateRegion` | Line 3161 | Numerically integrates peak area between retention bounds $a$ and $b$ | $x$-array, $y$-array, $a$, $b$, baseline mode |
| `secCalFor` | Line 3283 | Retrieves active SEC standard calibration curve for a run | `run` object |
| `activeCal` | Line 13852 | Gets currently active SEC calibration curve for the SEC panel | `opt`, `runs` |
| `zoomWindow` | Line 4383 | Computes the zoomed-in sub-window retention boundaries ($a$, $b$) | `lo`, `hi`, user bounds |
| `zoomCompose` | Line 4468 | Assembles composite SVG with the main plot and magnified inset plot | Main SVG, inset builder, window |
| `buildRunFig` | Line 6844 | Generates full SVG for single chromatogram run, supporting zoom inset | `run` object |
| `buildRunPlainSVG` | Line 4765 | Core SVG generator for chromatogram curves, axes, fractions, and full run mode (`wfFull`) | `run` object, options |
| `autoCrop` | Line 5460 | Auto-detects SDS-PAGE gel lane boundaries, vertical bounds, and crop box | `gel` object |
| `detectBands` | Line 5657 | Finds band peaks in a gel lane intensity profile curve | `gel`, lane index, sensitivity |
| `ladderResid` | Line 5744 | Calculates ladder fit residual error for gel $R_f$ calibration | `gel` object |
| `autoLadder` | Line 6142 | Matches gel ladder lane bands against reference ladder size standard values | `gel` object |
| `calib` | Line 5760 | Calibrates molecular weight $\log(M_w)$ vs $R_f$ migration curve for gel | `gel` object |
| `gelBands` | Line 5776 | Returns list of detected gel bands with assigned MW and integrated intensity | `gel` object |
| `lanePurity` | Line 5958 | Calculates relative densitometric purity percentage of target gel lane bands | `gel`, lane index |
| `bandSnap` | Line 5799 | Saves state snapshot of gel tags/marks for undo history | `gel` object |
| `bandUndo` | Line 5807 | Restores previous gel marks/tags state from undo stack | `gel` object |
| `autoContrast` | Line 6178 | Auto-adjusts display contrast/brightness levels for gel image view | `gel` object |
| `wfFromOf` | Line 7099 | Resolves parent step ID for parallel workflow branches | `run` or step object |
| `wfFromNoteOf` | Line 7100 | Resolves branch edge note annotation text | `run` or step object |
| `wfParents` | Line 7102 | Maps each step index to its parent step index in branching workflow | Step list |
| `wfBranches` | Line 7104 | Computes all linear paths from start to terminal leaves for parallel branches | Step list |
| `wfFigList` | Line 7116 | Reorders workflow panels so parallel branches stay grouped contiguously | Step list |
| `wfItem` | Line 9285 | Resolves panel metadata (run, nc, man, prep) for workflow click-to-edit | Step ID |
| `wfSet` | Line 9293 | Updates panel properties (title, arrow note, width, gel zoom, drag offsets `wfDx`/`wfDy`) | Panel item, field, value |
| `renderWfTool` | Line 9303 | Positions and renders floating panel editor toolbar (`#wfTool`) and selection box (`#wfSelBox`) | Active selection `wfSel` |
| `constructModel` | Line 7361 | Generates translated protein sequence model from genetic construct cassette | `prep.gb`, `opt.protSeq` |
| `stepList` | Line 18389 | Builds ordered list of purification steps across workflow pipeline | `runs`, `gels`, `prep` |
| `applyQuick` | Line 18625 | Applies lab protocol template (`LABQ`) to populate workflow steps and conditions | Quick template ID |
| `manSentence` | Line 7859 | Formats written methods sentence for a manual workflow step | Step object |
| `btwSentence` | Line 7852 | Formats written methods sentence for inter-step transfers | Transfer object |
| `ndForm` | Line 13703 | Determines active protein form and extinction coefficient for NanoDrop sample | Run / sample object |
| `ndEpsFor` | Line 13704 | Calculates molar extinction coefficient $\varepsilon_{280}$ for a protein form | Run ID / protein form |
| `cleanSeq` | Line 10680 | Cleans amino acid sequence string (removes whitespace and digits) | Sequence string |
| `seqMass` | Line 10681 | Calculates molecular weight (Da) from amino acid sequence | Sequence string |
| `seqA280` | Line 10686 | Calculates extinction coefficient $\varepsilon_{280}$ ($\text{M}^{-1}\text{cm}^{-1}$) from sequence | Sequence string |
| `seqPI` | Line 10697 | Estimates theoretical isoelectric point (pI) from protein sequence | Sequence string |
| `ndStats` | Line 13743 | Calculates mean, SD, and CV% for NanoDrop sample replicate measurements | Samples array |
| `sumRows` | Line 9551 | Generates purification summary table rows across all workflow steps | `runs`, `gels`, `prep`, `opt` |
| `finalYield` | Line 6851 | Calculates final recovery amount (mg, mg/L, mg/g cells) for a workflow branch | Workflow branch path |
| `finalYields` | Line 6869 | Computes per-branch final yields across all parallel workflow branches | `wfBranches()` |
| `yieldLine` | Line 6875 | Renders final yield text annotation line beneath the workflow figure SVG | Rendered SVG result |
| `methodsText` | Line 7968 | Generates full written Materials and Methods and Results text paragraphs | `runs`, `gels`, `prep`, `opt` |
| `renderSumTable` | Line 9745 | Renders purification yield and recovery summary HTML table | `sumRows()` |
| `renderBandTable` | Line 9093 | Renders gel densitometry and band purity HTML table | `gel`, `gelBands()` |
| `renderIntTable` | Line 9986 | Renders peak integration details HTML table | `run`, `integRows()` |
| `moreSync` | Line 14012 | Expands More options disclosures when any enclosed setting differs from default | `opt`, `DEF` |
| `grpStatus` | Line 14041 | Updates one-line status summary labels on closed panel section headers | `opt` object |
| `projectData` | Line 14385 | Packs current workspace state into exportable project JSON structure | `runs`, `gels`, `prep`, `opt` |
| `openProject` | Line 14425 | Loads project JSON object into current workspace state | Project data JSON |
| `importAsProject` | Line 14474 | Opens saved project file as a new isolated project in workspace | Project data JSON |
| `storeInit` | Line 14510 | Initializes IndexedDB (`hfb-projects`) or Cloud storage backends | Window environment |
| `packCloud` | Line 14575 | Packs project state and uploads heavy asset blobs to cloud storage | Workspace snapshot |
| `unpackCloud` | Line 14701 | Downloads cloud asset blobs and restores full project state | Cloud project state |
| `saveOne` | Line 14780 | Saves project state to IndexedDB or Cloud database store | Project ID, snapshot |
| `storeLoad` | Line 14854 | Loads project state from IndexedDB or Cloud database store | Project ID |
| `storeDelete` | Line 14864 | Deletes project record from IndexedDB or Cloud database store | Project ID |
| `render` | Line 8436 | Master UI render routine updating figures and active panels | Global app state |
| `buildWorkflow` | Line 6903 | Generates multi-panel composite figure SVG (runs + gel lanes + yield line) | `runs`, `gels`, `prep` |
| `buildStepFig` | Line 18823 | Generates step timeline diagram SVG | `stepList()` |
| `buildConcFig` | Line 13815 | Generates NanoDrop $A_{280}$ concentration bar chart SVG | `ndSamples` |
| `buildNDSVG` | Line 13818 | Generates full NanoDrop panel SVG (spectra or bar chart) | `ndSamples` |
| `buildPrepSVG` | Line 7441 | Generates construct / expression / lysis panel SVG diagram | `prep` state |
| `buildStructSVG` | Line 11615 | Generates PDB protein structure domain diagram SVG | `struct` state |
| `renderList` | Line 8636 | Renders sidebar list of loaded runs, gels, and traces | `runs`, `gels`, `traces` |
| `syncControls` | Line 8929 | Synchronizes HTML input controls with `opt` settings state | `opt` object |
| `renderHome` | Line 15226 | Renders home screen project workspace cards list | `storeList()` |
| `renderSteps` | Line 18470 | Renders step timeline HTML controls and SVG diagram | `stepList()` |
| `renderStepSheet` | Line 18484 | Renders step detail editor sheet in UI | Selected step |
| `renderND` | Line 13758 | Renders NanoDrop data table, stats, and spectrum SVG | `ndSamples` |
| `renderSec` | Line 13873 | Renders SEC calibration standards panel and curve SVG | `secCals`, `runs` |
| `renderPrep` | Line 11112 | Renders construct / expression panel HTML controls and SVG | `prep` state |
| `renderNext` | Line 14105 | Renders next suggested action banner above figure | `nextStep()` |
| `downloads` | Line 18865 | Triggers browser file download of SVG, PNG, or JSON | Content blob, filename |
| `toPng` | Line 18913 | Renders SVG string onto HTML canvas and exports High-DPI PNG | SVG string, DPI/scale |
| `zip` | Line 18985 | Creates ZIP archive containing exported figure files | Files map |
| `saveFile` | Line 18868 | Triggers browser file download for text or binary content | Filename, content |

---

## Where to Change X

| Task | Functions / Objects to Edit | Location / Notes |
|---|---|---|
| **Add a new import format** | `loadFiles` (Line 10510), `addParsed` (Line 10630), Section `parsing` | Add parsing logic in `parsing: generic` or `parsing: ÄKTA` section |
| **Add a new figure option** | `DEF` (Line 2152), `syncControls` (Line 8929), `onOpt` (Line 9019), `buildRunPlainSVG` / `buildWorkflow` | Register default in `DEF`, bind UI control in `syncControls`, apply in SVG build functions |
| **Modify zoom inset behavior** | `zoomWindow` (Line 4383), `zoomCompose` (Line 4468), `buildRunFig` (Line 6844) | Adjust magnification, inset placement (`tr`, `tl`, `br`, `beside`), or connector line drawing in `figure: zoom inset` |
| **Adjust workflow full chromatograms** | `buildRunPlainSVG` (Line 4765), `opt.wfFull` | Edit x-axis windowing condition (`opt.wfFull && ov.nest`) under `figure: ÄKTA run chart` |
| **Modify workflow panel dragging** | `wfItem` (Line 9285), `wfSet` (Line 9293), `renderWfTool` (Line 9303), `#wfTool`, `#wfSelBox` | Adjust floating toolbar, drag delta calculations, or offset reset logic under `editing the workflow figure in place` |
| **Modify parallel workflow branching** | `wfFromOf` (Line 7099), `wfParents` (Line 7102), `wfBranches` (Line 7104), `composeRuns` (Line 6588) | Adjust branch topology, connector arrows, or branch grouping under `composite: run with gels, and the workflow` |
| **Update GenBank parsing or text pasting** | `parseGenBank` (Line 7217), `loadGenBankText` (Line 11094), `#gbPaste` | Edit feature/CDS extraction or paste box handling in `upstream steps` and `construct and expression panel` |
| **Modify side panel or More options** | `ADV` (Line 13993), `moreSync` (Line 14012), `grpStatus` (Line 14041), `#panelSearch` (Line 8456) | Edit progressive disclosure IDs in `ADV` or search behavior in `More options inside each section` |
| **Modify yield reporting & calculation** | `finalYield` (Line 6851), `finalYields` (Line 6869), `yieldLine` (Line 6875), `methodsText` (Line 7968) | Adjust recovery calculation, per-culture/per-gram cell basis, or yield line rendering under `composite` and `run conditions` |
| **Add a new column in summary table** | `sumRows` (Line 9551), `renderSumTable` (Line 9745) | Add field calculation in `sumRows` and HTML table header/cell in `renderSumTable` |
| **Add a new methods sentence** | `methodsText` (Line 7968), `runCondLines` (Line 7952), `manSentence` (Line 7859), `btwSentence` (Line 7852) | Edit sentence builders under `run conditions` section |
| **Add a new gel ladder preset** | `LADDERS` (Line 2205), `#g-preset` dropdown (Line 2212) | Add ladder entry with reference band sizes to `LADDERS` constant |
| **Add a new host contaminant protein** | `KNOWN_DEFAULT` (Line 2170) | Add protein entry `{ name, kda, kind: 'contam', ctx, src }` to `KNOWN_DEFAULT` array |
| **Modify peak integration math** | `integrateRegion` (Line 3161), `procFull` (Line 3577), `autoIntegrate` (Line 3677) | Edit baseline fitting or numerical integration algorithms under `peak integration` |
| **Modify SEC calibration fit** | `secCalFor` (Line 3283), `renderSec` (Line 13873), `onSec` (Line 13936) | Edit linear/polynomial calibration regression fitting in `size exclusion (SEC)` section |
| **Modify gel band auto-detection** | `detectBands` (Line 5657), `autoCrop` (Line 5460), `autoLadder` (Line 6142) | Adjust sensitivity thresholds or peak picking in `gel densitometry` section |
| **Modify lane purity calculation** | `lanePurity` (Line 5958), `renderBandTable` (Line 9093) | Adjust band background subtraction or total intensity normalization in `band tags and purity` |
| **Add a new NanoDrop file format** | `parseNanoDrop` (Line 13583), `looksNanoDrop` (Line 13511), `addNanoDrop` (Line 13663) | Add header recognition and row parsing under `NanoDrop: protein A280 readings` |
| **Modify step timeline / templates** | `LABQ` (Line 18540), `applyQuick` (Line 18625), `stepList` (Line 18389) | Edit protocol step templates in `quick fill` section |
| **Add field to project export JSON** | `projectData` (Line 14385), `openProject` (Line 14425), `packCloud` (Line 14575), `unpackCloud` (Line 14701) | Update export serializer and import deserializer under `projects` |
| **Modify figure SVG export (PNG/ZIP)** | `toPng` (Line 18913), `zip` (Line 18985), `downloads` (Line 18865), `saveFile` (Line 18868) | Update canvas rendering, resolution scaling, or archive creation in `export` section |
| **Modify construct / expression SVG** | `buildPrepSVG` (Line 7441), `constructSVG` (Line 7726), `ncSVG` (Line 7552) | Edit vector layout in `construct and expression panel` section |
| **Modify IndexedDB / Cloud storage** | `storeInit` (Line 14510), `saveOne` (Line 14780), `storeLoad` (Line 14854), `storeDelete` (Line 14864) | Edit storage drivers under `projects: browser & cloud storage` section |
| **Modify home screen project list** | `renderHome` (Line 15226), `openStoredProject` (Line 15653) | Edit workspace card rendering under `home` section |
| **Modify "What to do next" guidance** | `renderNext` (Line 14105), `nextStep` (Line 14060) | Edit step recommendation rules under `what to do next` section |
| **Modify figure preset dimensions** | `PRESETS` (Line 2195) | Update width, height, font size, line weight in `PRESETS` constant |
| **Add a new UI panel or tab** | `render` (Line 8436), `syncControls` (Line 8929), Section `collapsible panel sections` | Add HTML panel markup and bind rendering update in `UI` section |
