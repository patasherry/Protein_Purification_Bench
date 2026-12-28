# Protein Purification Bench Code Map (`protein-purification-bench.html`)

> **Note:** The line ranges in **Sections** and symbol line numbers in **Key Functions** and **Where to Change X** are rewritten automatically after every merge that changes the app (`node tests/tools/codemap.js --write`, run by the Code map workflow), so they match `main`. On a branch of your own they drift as you edit: run `node tests/tools/codemap.js --plain` for section ranges in your working copy, or `node tests/tools/codemap.js --check` to verify `docs/CODEMAP.md` is current.

---

Reserve sections `0911`–`0919` for Virtual Bench Trainer between tutorial and example data.
Reserve sections 0921–0938 for the instrument mode; 0939 is app boot.

## Sections

| Lines | Section | Purpose |
|---|---|---|
| 3021–3119 | `helpers` | `src/0100_helpers.js` · Generic string escaping, array math, tick fitting, formatting, and SVG helpers |
| 3120–3387 | `parsing: generic` | `src/0120_parsing_generic.js` · General text/CSV/TSV chromatogram parsing, header detection, and delimiter splitting |
| 3388–3502 | `parsing: ÄKTA / UNICORN` | `src/0140_parsing_akta_unicorn.js` · ÄKTA exported CSV parsing for UV, gradient (%B), conductivity, pressure, and fraction logs |
| 3503–3619 | `UNICORN 7 result archive (.zip)` | `src/0160_unicorn_7_result_archive_zip.js` · Decompressing UNICORN 7 `.zip` archives and extracting binary result curves |
| 3620–3741 | `traces and runs` | `src/0180_traces_and_runs.js` · Managing trace data objects, baseline correction, smoothing, and run data creation |
| 3742–3902 | `runs: windows and fractions` | `src/0200_runs_windows_and_fractions.js` · Fraction boundary detection, fraction segment calculation, and time/volume windowing |
| 3903–4001 | `peak integration` | `src/0220_peak_integration.js` · Numerical integration algorithms (Simpson/trapezoidal, Gaussian fit) between retention limits |
| 4002–4550 | `size exclusion (SEC)` | `src/0240_size_exclusion_sec.js` · SEC molecular weight calibration, standards curve fitting ($V_e/V_0$ and $K_{av}$ vs $\log M_w$), and peak mass calculations |
| 4551–5226 | `figure: shared bits` | `src/0260_figure_shared_bits.js` · Common SVG chart dimensions, axis tick rendering, styles, and color definitions |
| 5227–5566 | `figure: zoom inset` | `src/0280_figure_zoom_inset.js` · Magnified inset plot on HPLC and ÄKTA figures showing an expanded sub-window within or beside the main chart |
| 5567–5745 | `figure: HPLC overlay` | `src/0300_figure_hplc_overlay.js` · Rendering analytical HPLC overlay chromatograms with aligned peak labels and legend |
| 5746–6261 | `figure: ÄKTA run chart` | `src/0320_figure_akta_run_chart.js` · Rendering ÄKTA preparative run figures with dual Y-axes, fractions, and phase shading |
| 6262–6575 | `gels` | `src/0340_gels.js` · SDS-PAGE gel image object construction, lane assignments, and crop metadata |
| 6576–6690 | `auto crop: find the stained lanes, their spacing, and the top and bottom of the bands` | `src/0360_auto_crop_find_the_stained_lanes.js` · Image processing to detect stained SDS-PAGE lanes, lane spacing, and top/bottom gel bounds |
| 6691–6947 | `gel densitometry: lane profiles, bands, ladder calibration` | `src/0380_gel_densitometry_lane_profiles.js` · Lane pixel intensity profile extraction, band peak detection, and ladder $R_f$ log-MW calibration |
| 6948–7589 | `band tags and purity` | `src/0400_band_tags_and_purity.js` · Gel band tagging, contaminant identification, known protein matching, and lane purity math |
| 7590–8086 | `composite: run with gels, and the workflow` | `src/0420_composite_run_with_gels.js` · Rendering multi-panel purification workflow figures combining chromatograms, SDS-PAGE gel aligned lanes, parallel branches, and final yield line |
| 8087–8350 | `upstream steps: construct, expression and lysis, drawn before the first column` | `src/0440_upstream_steps_construct.js` · The upstream step model (construct, primers, clones, OD600 growth, expression, lysis, cleavage), manual steps and the workflow figure's panel list and branches |
| 8351–8540 | `upstream steps: GenBank and the construct model` | `src/0445_upstream_steps_genbank_and_the_construct.js` · GenBank parsing (locations, CDS, translation), the expression cassette, tag and protease-site splitting, and the construct model for the figure |
| 8541–8742 | `upstream steps: figure text and step glyphs` | `src/0450_upstream_steps_figure_text_and_step_glyp.js` · Rich text and wrapping in figure lines, protease amounts, the upstream panels' text lines, and the step schematics (glyphs) |
| 8743–9030 | `upstream steps: panels for Concentrated, growth curves and the construct schematic` | `src/0455_upstream_steps_panels_for_concentrated.js` · The Concentrated (NanoDrop) panel, OD600 growth curves and spectra, run-condition panels, the construct schematic and the structure panel |
| 9031–9431 | `run conditions: column, buffers, flow, temperature, gradient, load, fractions` | `src/0460_run_conditions_column.js` · Formatting run conditions (column model, buffer compositions, flow rate, gradient) and generating methods and results text |
| 9432–9649 | `figures` | `src/0480_figures.js` · Active figure selection and figure state getters |
| 9650–9887 | `UI` | `src/0500_ui.js` · Rendering (render, renderPass), the workflow-full view, gel ladder detection, gel cards, known proteins and the lane tables |
| 9888–10258 | `UI: gel lanes, panel layout and gel controls` | `src/0505_ui_gel_lanes.js` · Lane edits (onLane), the side panel width and layout, syncControls and gel controls (onGel) |
| 10259–10373 | `UI: settings, undo and sliders` | `src/0510_ui_settings.js` · Number limits for typed fields, checking settings read from files (checkOpt), undo of setting changes, setOpt, the shortcut list and slider values |
| 10374–10566 | `UI: gel buttons, band table, lane profiles and figure clicks` | `src/0515_ui_gel_buttons.js` · The band table, lane profile plots, chip actions, band CSV export, the next-step prompt and figure clicks (hover readout, peak labels, ladder marking) |
| 10567–11431 | `editing the workflow figure in place: click a panel for its title, arrow note, width and gel size` | `src/0520_editing_the_workflow_figure_in_place_cli.js` · On-figure interactive click handlers and floating toolbar (`#wfTool`, `#wfSelBox`) to adjust panel titles, arrow notes, widths, gel heights, and drag offsets (`wfDx`, `wfDy`) |
| 11432–12008 | `loading` | `src/0540_loading.js` · File drag-and-drop / file input handlers for chromatograms, gel images, GenBank, and PDB files |
| 12009–12434 | `protein: sequence properties and PDB structures` | `src/0560_protein_sequence_properties_and_pdb_stru.js` · Protein MW, $\varepsilon_{280}$, pI calculations from sequence, and PDB/mmCIF 3D structure domain parsing |
| 12435–13057 | `construct and expression panel` | `src/0580_construct_and_expression_panel.js` · UI controls, GenBank file loading/text pasting (`#gbPaste`), and SVG builder for construct cassette, expression host, and lysis parameters |
| 13058–13059 | `NanoDrop: protein A280 readings` | `src/0600_nanodrop_protein_a280_readings.js` · The `ndSamples` list only; the NanoDrop code is in the section below |
| 13060–13122 | `activity assays: data model` | `src/0620_activity_assays_data_model.js` · Assay entries (Bradford, BCA, activity) and their stored fields |
| 13123–15779 | `activity assays: calculation engine` | `src/0640_activity_assays_calculation_engine.js` · Standard curves, sample concentrations and specific activity from assay readings |
| 15780–16120 | `NanoDrop: file recognition, parsing, readings and figure` | `src/0660_nanodrop_file_recognition.js` · Recognises NanoDrop exports, parses spectra and summary tables, decimal conventions, concentrations from $A_{280}$, the NanoDrop table and figure |
| 16121–16280 | `SEC panel` | `src/0680_sec_panel.js` · UI controls and calibration curve plots for size-exclusion chromatography standards |
| 16281–16290 | `collapsible panel sections (remembered), each with a one-line summary when closed` | `src/0700_collapsible_panel_sections_remembered.js` · Expand/collapse accordion panel UI state persistence in `localStorage` |
| 16291–16354 | `More options inside each section (open or closed remembered), and the settings search` | `src/0720_more_options_inside_each_section_open_or.js` · Condensed progressive disclosure sections (`details.more`), settings search filter (`#panelSearch`), and automatic expansion of non-default settings (`moreSync`) |
| 16355–16414 | `what to do next: one suggestion above the figure, with a button that takes you there` | `src/0740_what_to_do_next_one_suggestion_above_the.js` · Guided workflow suggestion bar above figures with actionable next-step buttons |
| 16415–16810 | `projects: everything in one JSON file` | `src/0760_projects_everything_in_one_json_file.js` · Exporting workspace state to `.json` files and importing project files |
| 16811–17322 | `projects: a project per purification, saved with the page (db + assets) or in this browser` | `src/0780_projects_a_project_per_purification.js` · IndexedDB (`hfb-projects`) and cloud persistence for multi-project management and asset blob storage |
| 17323–18120 | `home` | `src/0800_home.js` · Home screen workspace project list and project creation/opening UI |
| 18121–19268 | `projects: directory, folders, preparations, explorer and file attachments` | `src/0820_projects_directory.js` · The project Explorer: folders, preparations, archive and permanent delete, attached files |
| 19269–19559 | `cloning workflow: stages, attempts and lineage` | `src/0840_cloning_workflow_stages.js` · The cloning engine: stage kinds and templates as data (`CL_KIND`, `CL_TPL`), reading saved cloning records (`canonCloning`), attempts, flags and lineage |
| 19560–19940 | `cloning workflow: agarose ladders, band sizes and the gel figure` | `src/0845_cloning_workflow_agarose_ladders.js` · Agarose ladders (`AG_LADDERS`, sizes in bp), the band-size calibration (`agCalibration`, `agEstimate`), band tables and the agarose gel figure (`buildAgaroseGelSVG`) |
| 19941–20421 | `cloning workflow: tracker figure, attempt forms, methods text and the agarose gel editor` | `src/0850_cloning_workflow_tracker_figure.js` · The clone tracker figure (`buildCloneTrackerSVG`), each attempt's form (`clAttemptHtml`), the cloning methods text (`clMethodsText`), and the agarose gel editor: lanes, crop, image adjustments and uploads (`clAgaroseHtml`, `handleAgaroseGelUpload`) |
| 20422–20846 | `cloning workflow: the panel, its field and click handlers, and the Include Cloning switch` | `src/0855_cloning_workflow_the_panel.js` · The `#clonePanel` (`clPanelHtml`, `renderClone`), its field and click handlers (`onCloneField`, `onCloneClick`), the Include Cloning switch (`setCloning`) and the panel's drag and drop |
| 20847–21019 | `the step timeline` | `src/0860_the_step_timeline.js` · Step-by-step purification timeline editor and step metadata sheet |
| 21020–21347 | `quick fill: standard biochemistry procedures, one click per step; every field stays editable` | `src/0880_quick_fill_standard_biochemistry_procedu.js` · Preset procedures that fill a step's fields in one click |
| 21348–21570 | `export` | `src/0900_export.js` · Exporting figures to High-DPI PNG, SVG, and bundled ZIP archives |
| 21571–22566 | `tutorial: interactive protein purification guide` | `src/0910_tutorial.js` ·  |
| 22567–22734 | `trainer: session and state` | `src/0911_trainer_engine_core.js` · Session model, state, the three PRNG streams |
| 22735–22804 | `trainer: operations` | `src/0912_trainer_engine_ops.js` · Operation descriptors and the partition model |
| 22805–22842 | `trainer: scenarios` | `src/0913_trainer_scenarios.js` · Scenario data and teaching fixtures |
| 22843–23215 | `trainer: mode and shell` | `src/0914_trainer_mode.js` · Mode, routing, shell and header |
| 23216–23388 | `trainer: panels` | `src/0915_trainer_panels.js` · Sample card, palette, conditions |
| 23389–23492 | `trainer: history` | `src/0916_trainer_history.js` · History, branching, comparison |
| 23493–23592 | `trainer: measurements` | `src/0917_trainer_measurements.js` · Measurements and evidence |
| 23593–23990 | `example data` | `src/0920_example_data.js` · Built-in demo chromatogram curves and gel images for instant testing |
| 23991–24027 | `instrument: helpers` | `src/0921_instrument_helpers.js` · PB helpers |
| 24028–24166 | `instrument: hardware` | `src/0922_instrument_hardware.js` · PB column and system libraries |
| 24167–24611 | `instrument: chemistry` | `src/0923_instrument_chemistry.js` · PB buffers, proteins and charge/retention chemistry |
| 24612–24823 | `instrument: methods` | `src/0924_instrument_methods.js` · PB method expansion and collection plan |
| 24824–26297 | `instrument: engine` | `src/0925_instrument_engine.js` · PB simulate() engine |
| 26298–26637 | `instrument: state` | `src/0926_instrument_state.js` · PB practice database, backup validation and cpb.v150 carry-over |
| 26638–26715 | `instrument: shell` | `src/0927_instrument_shell.js` · PB window boot, module tab switching and focus restoration |
| 26716–27502 | `instrument: structure` | `src/0928_instrument_structure.js` · PB PDB/mmCIF structure parser, surface-patch and His-tag geometry analysis (`analyseStructure`) |
| 27503–27732 | `instrument: chart` | `src/0929_instrument_chart.js` · PB live chromatogram SVG chart (`Chart`), flow schematic (`flowScheme`), and cursor readout (`readingAt`) |
| 27733–29092 | `instrument: control` | `src/0930_instrument_control.js` · PB System Control screen, live run playback, manual instructions, queue runner, and onboarding card |
| 29093–29854 | `instrument: method editor` | `src/0931_instrument_method_editor.js` · PB Method Editor screen, phase library, gradient graph, text instructions, and method validation |
| 29855–30746 | `instrument: admin` | `src/0932_instrument_admin.js` · PB Administration screen for systems, columns, buffers, proteins, samples, users, log, and backups |
| 30747–30808 | `instrument: export` | `src/0933_instrument_export.js` · PB UNICORN-style CSV export (`exportForBench`, `quotedField`) for loading simulated runs into a Bench project |
| 30809–30820 | `app boot` | `src/0939_app_boot.js` · Start-up: example traces, first render, hash routing (#trainer, #tutorial, #instrument, #quick) and storeInit |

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
  - `name`: Construct name string (e.g. `"pET28-SUMO-GFP"`)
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
| `parseText` | Line 3294 | Parses raw ASCII/CSV/TSV chromatogram data lines into numeric series | Raw text string |
| `parseGenBank` | Line 8371 | Parses GenBank text to extract CDS features, tags, and amino acid sequences | GenBank file text |
| `loadGenBankText` | Line 12446 | Validates and processes GenBank text from file import or paste box (`#gbPaste`) | GenBank text string |
| `parseStructure` | Line 12258 | Parses PDB or mmCIF structure file into protein entities and chain metadata | PDB/CIF file text |
| `parseNanoDrop` | Line 15853 | Parses NanoDrop exported spectra CSV/TSV or concentration summary tables | File text string |
| `looksNanoDrop` | Line 15781 | Checks if text file content matches NanoDrop export header signatures | File text string |
| `fracSegments` | Line 3743 | Splits fraction boundaries into continuous baseline time/volume segments | `run` object |
| `procFull` | Line 4369 | Processes raw run UV data, subtracts baseline, and computes peak integration | `run` object |
| `runAuto` | Line 3799 | Auto-detects run type, units, fraction tables, and chromatography conditions | `run` object |
| `runCondLines` | Line 9156 | Formats run conditions (column, buffer, flow, gradient) into formatted text lines | `run` object |
| `guessColumn` | Line 9076 | Heuristically identifies column model and dimensions from run title or labels | `run` object / string |
| `guessGradient` | Line 9092 | Parses gradient step changes (%B, CV, or flow rate) from run data | `run` object |
| `poolRows` | Line 4443 | Computes pooled fraction volumes, $A_{280}$, and total protein amounts | `run` object |
| `poolMeas` | Line 4419 | Calculates peak area, height, and concentration for a pooled fraction region | `run` object, pool region |
| `massOf` | Line 4217 | Calculates protein mass (mg) from integrated peak area or $A_{280}$ absorbance | Area, $A_{280}$, $\varepsilon$, MW |
| `integRows` | Line 4377 | Builds peak integration table rows for UI display | `run` object |
| `autoIntegrate` | Line 4469 | Automatically detects and integrates UV baseline peaks above prominence threshold | `run` object |
| `integrateRegion` | Line 3948 | Numerically integrates peak area between retention bounds $a$ and $b$ | $x$-array, $y$-array, $a$, $b$, baseline mode |
| `secCalFor` | Line 4073 | Retrieves active SEC standard calibration curve for a run | `run` object |
| `activeCal` | Line 16123 | Gets currently active SEC calibration curve for the SEC panel | `opt`, `runs` |
| `zoomWindow` | Line 5376 | Computes the zoomed-in sub-window retention boundaries ($a$, $b$) | `lo`, `hi`, user bounds |
| `zoomCompose` | Line 5461 | Assembles composite SVG with the main plot and magnified inset plot | Main SVG, inset builder, window |
| `buildRunFig` | Line 7993 | Generates full SVG for single chromatogram run, supporting zoom inset | `run` object |
| `buildRunPlainSVG` | Line 5772 | Core SVG generator for chromatogram curves, axes, fractions, and full run mode (`wfFull`) | `run` object, options |
| `autoCrop` | Line 6577 | Auto-detects SDS-PAGE gel lane boundaries, vertical bounds, and crop box | `gel` object |
| `detectBands` | Line 6775 | Finds band peaks in a gel lane intensity profile curve | `gel`, lane index, sensitivity |
| `ladderResid` | Line 6870 | Calculates ladder fit residual error for gel $R_f$ calibration | `gel` object |
| `autoLadder` | Line 7265 | Matches gel ladder lane bands against reference ladder size standard values | `gel` object |
| `calib` | Line 6886 | Calibrates molecular weight $\log(M_w)$ vs $R_f$ migration curve for gel | `gel` object |
| `gelBands` | Line 6905 | Returns list of detected gel bands with assigned MW and integrated intensity | `gel` object |
| `lanePurity` | Line 7087 | Calculates relative densitometric purity percentage of target gel lane bands | `gel`, lane index |
| `bandSnap` | Line 6928 | Saves state snapshot of gel tags/marks for undo history | `gel` object |
| `bandUndo` | Line 6936 | Restores previous gel marks/tags state from undo stack | `gel` object |
| `autoContrast` | Line 7301 | Auto-adjusts display contrast/brightness levels for gel image view | `gel` object |
| `wfFromOf` | Line 8251 | Resolves parent step ID for parallel workflow branches | `run` or step object |
| `wfFromNoteOf` | Line 8252 | Resolves branch edge note annotation text | `run` or step object |
| `wfParents` | Line 8254 | Maps each step index to its parent step index in branching workflow | Step list |
| `wfBranches` | Line 8256 | Computes all linear paths from start to terminal leaves for parallel branches | Step list |
| `wfFigList` | Line 8268 | Reorders workflow panels so parallel branches stay grouped contiguously | Step list |
| `wfItem` | Line 10568 | Resolves panel metadata (run, nc, man, prep) for workflow click-to-edit | Step ID |
| `wfSet` | Line 10576 | Updates panel properties (title, arrow note, width, gel zoom, drag offsets `wfDx`/`wfDy`) | Panel item, field, value |
| `renderWfTool` | Line 10586 | Positions and renders floating panel editor toolbar (`#wfTool`) and selection box (`#wfSelBox`) | Active selection `wfSel` |
| `constructModel` | Line 8522 | Generates translated protein sequence model from genetic construct cassette | `prep.gb`, `opt.protSeq` |
| `stepList` | Line 20867 | Builds ordered list of purification steps across workflow pipeline | `runs`, `gels`, `prep` |
| `applyQuick` | Line 21109 | Applies lab protocol template (`LABQ`) to populate workflow steps and conditions | Quick template ID |
| `manSentence` | Line 9059 | Formats written methods sentence for a manual workflow step | Step object |
| `btwSentence` | Line 9052 | Formats written methods sentence for inter-step transfers | Transfer object |
| `ndForm` | Line 15973 | Determines active protein form and extinction coefficient for NanoDrop sample | Run / sample object |
| `ndEpsFor` | Line 15974 | Calculates molar extinction coefficient $\varepsilon_{280}$ for a protein form | Run ID / protein form |
| `cleanSeq` | Line 12028 | Cleans amino acid sequence string (removes whitespace and digits) | Sequence string |
| `seqMass` | Line 12029 | Calculates molecular weight (Da) from amino acid sequence | Sequence string |
| `seqA280` | Line 12034 | Calculates extinction coefficient $\varepsilon_{280}$ ($\text{M}^{-1}\text{cm}^{-1}$) from sequence | Sequence string |
| `seqPI` | Line 12045 | Estimates theoretical isoelectric point (pI) from protein sequence | Sequence string |
| `ndStats` | Line 16014 | Calculates mean, SD, and CV% for NanoDrop sample replicate measurements | Samples array |
| `sumRows` | Line 10834 | Generates purification summary table rows across all workflow steps | `runs`, `gels`, `prep`, `opt` |
| `finalYield` | Line 8000 | Calculates final recovery amount (mg, mg/L, mg/g cells) for a workflow branch | Workflow branch path |
| `finalYields` | Line 8018 | Computes per-branch final yields across all parallel workflow branches | `wfBranches()` |
| `yieldLine` | Line 8024 | Renders final yield text annotation line beneath the workflow figure SVG | Rendered SVG result |
| `methodsText` | Line 9172 | Generates full written Materials and Methods and Results text paragraphs | `runs`, `gels`, `prep`, `opt` |
| `renderSumTable` | Line 11028 | Renders purification yield and recovery summary HTML table | `sumRows()` |
| `renderBandTable` | Line 10376 | Renders gel densitometry and band purity HTML table | `gel`, `gelBands()` |
| `renderIntTable` | Line 11269 | Renders peak integration details HTML table | `run`, `integRows()` |
| `moreSync` | Line 16313 | Expands More options disclosures when any enclosed setting differs from default | `opt`, `DEF` |
| `grpStatus` | Line 16344 | Updates one-line status summary labels on closed panel section headers | `opt` object |
| `projectData` | Line 16704 | Packs current workspace state into exportable project JSON structure | `runs`, `gels`, `prep`, `opt` |
| `openProject` | Line 16744 | Loads project JSON object into current workspace state | Project data JSON |
| `importAsProject` | Line 16798 | Opens saved project file as a new isolated project in workspace | Project data JSON |
| `storeInit` | Line 16834 | Initializes IndexedDB (`hfb-projects`) or Cloud storage backends | Window environment |
| `packCloud` | Line 16905 | Packs project state and uploads heavy asset blobs to cloud storage | Workspace snapshot |
| `unpackCloud` | Line 17068 | Downloads cloud asset blobs and restores full project state | Cloud project state |
| `saveOne` | Line 17156 | Saves project state to IndexedDB or Cloud database store | Project ID, snapshot |
| `storeLoad` | Line 17230 | Loads project state from IndexedDB or Cloud database store | Project ID |
| `storeDelete` | Line 17240 | Deletes project record from IndexedDB or Cloud database store | Project ID |
| `render` | Line 9692 | Master UI render routine updating figures and active panels | Global app state |
| `buildWorkflow` | Line 8052 | Generates multi-panel composite figure SVG (runs + gel lanes + yield line) | `runs`, `gels`, `prep` |
| `buildStepFig` | Line 21308 | Generates step timeline diagram SVG | `stepList()` |
| `buildConcFig` | Line 16086 | Generates NanoDrop $A_{280}$ concentration bar chart SVG | `ndSamples` |
| `buildNDSVG` | Line 16089 | Generates full NanoDrop panel SVG (spectra or bar chart) | `ndSamples` |
| `buildPrepSVG` | Line 8603 | Generates construct / expression / lysis panel SVG diagram | `prep` state |
| `buildStructSVG` | Line 12967 | Generates PDB protein structure domain diagram SVG | `struct` state |
| `renderList` | Line 9918 | Renders sidebar list of loaded runs, gels, and traces | `runs`, `gels`, `traces` |
| `syncControls` | Line 10212 | Synchronizes HTML input controls with `opt` settings state | `opt` object |
| `renderHome` | Line 17603 | Renders home screen project workspace cards list | `storeList()` |
| `renderSteps` | Line 20948 | Renders step timeline HTML controls and SVG diagram | `stepList()` |
| `renderStepSheet` | Line 20962 | Renders step detail editor sheet in UI | Selected step |
| `renderND` | Line 16029 | Renders NanoDrop data table, stats, and spectrum SVG | `ndSamples` |
| `renderSec` | Line 16144 | Renders SEC calibration standards panel and curve SVG | `secCals`, `runs` |
| `renderPrep` | Line 12464 | Renders construct / expression panel HTML controls and SVG | `prep` state |
| `renderNext` | Line 16409 | Renders next suggested action banner above figure | `nextStep()` |
| `downloads` | Line 21350 | Triggers browser file download of SVG, PNG, or JSON | Content blob, filename |
| `toPng` | Line 21398 | Renders SVG string onto HTML canvas and exports High-DPI PNG | SVG string, DPI/scale |
| `zip` | Line 21483 | Creates ZIP archive containing exported figure files | Files map |
| `saveFile` | Line 21353 | Triggers browser file download for text or binary content | Filename, content |

---

## Where to Change X

| Task | Functions / Objects to Edit | Location / Notes |
|---|---|---|
| **Add a new import format** | `loadFiles` (Line 11827), `addParsed` (Line 11977), Section `parsing` | Add parsing logic in `parsing: generic` or `parsing: ÄKTA` section |
| **Add a new figure option** | `DEF` (Line 2915), `syncControls` (Line 10212), `onOpt` (Line 10302), `buildRunPlainSVG` / `buildWorkflow` | Register default in `DEF`, bind UI control in `syncControls`, apply in SVG build functions |
| **Modify zoom inset behavior** | `zoomWindow` (Line 5376), `zoomCompose` (Line 5461), `buildRunFig` (Line 7993) | Adjust magnification, inset placement (`tr`, `tl`, `br`, `beside`), or connector line drawing in `figure: zoom inset` |
| **Adjust workflow full chromatograms** | `buildRunPlainSVG` (Line 5772), `opt.wfFull` | Edit x-axis windowing condition (`opt.wfFull && ov.nest`) under `figure: ÄKTA run chart` |
| **Modify workflow panel dragging** | `wfItem` (Line 10568), `wfSet` (Line 10576), `renderWfTool` (Line 10586), `#wfTool`, `#wfSelBox` | Adjust floating toolbar, drag delta calculations, or offset reset logic under `editing the workflow figure in place` |
| **Modify parallel workflow branching** | `wfFromOf` (Line 8251), `wfParents` (Line 8254), `wfBranches` (Line 8256), `composeRuns` (Line 7737) | Adjust branch topology, connector arrows, or branch grouping under `composite: run with gels, and the workflow` |
| **Update GenBank parsing or text pasting** | `parseGenBank` (Line 8371), `loadGenBankText` (Line 12446), `#gbPaste` | Edit feature/CDS extraction or paste box handling in `upstream steps` and `construct and expression panel` |
| **Modify side panel or More options** | `ADV` (Line 16293), `moreSync` (Line 16313), `grpStatus` (Line 16344), `#panelSearch` (Line 9712) | Edit progressive disclosure IDs in `ADV` or search behavior in `More options inside each section` |
| **Modify yield reporting & calculation** | `finalYield` (Line 8000), `finalYields` (Line 8018), `yieldLine` (Line 8024), `methodsText` (Line 9172) | Adjust recovery calculation, per-culture/per-gram cell basis, or yield line rendering under `composite` and `run conditions` |
| **Add a new column in summary table** | `sumRows` (Line 10834), `renderSumTable` (Line 11028) | Add field calculation in `sumRows` and HTML table header/cell in `renderSumTable` |
| **Add a new methods sentence** | `methodsText` (Line 9172), `runCondLines` (Line 9156), `manSentence` (Line 9059), `btwSentence` (Line 9052) | Edit sentence builders under `run conditions` section |
| **Add a new gel ladder preset** | `LADDERS` (Line 2968), `#g-preset` dropdown (Line 2975) | Add ladder entry with reference band sizes to `LADDERS` constant |
| **Add a new host contaminant protein** | `KNOWN_DEFAULT` (Line 2933) | Add protein entry `{ name, kda, kind: 'contam', ctx, src }` to `KNOWN_DEFAULT` array |
| **Modify peak integration math** | `integrateRegion` (Line 3948), `procFull` (Line 4369), `autoIntegrate` (Line 4469) | Edit baseline fitting or numerical integration algorithms under `peak integration` |
| **Modify SEC calibration fit** | `secCalFor` (Line 4073), `renderSec` (Line 16144), `onSec` (Line 16236) | Edit linear/polynomial calibration regression fitting in `size exclusion (SEC)` section |
| **Modify gel band auto-detection** | `detectBands` (Line 6775), `autoCrop` (Line 6577), `autoLadder` (Line 7265) | Adjust sensitivity thresholds or peak picking in `gel densitometry` section |
| **Modify lane purity calculation** | `lanePurity` (Line 7087), `renderBandTable` (Line 10376) | Adjust band background subtraction or total intensity normalization in `band tags and purity` |
| **Add a new NanoDrop file format** | `parseNanoDrop` (Line 15853), `looksNanoDrop` (Line 15781), `addNanoDrop` (Line 15933) | Add header recognition and row parsing under `NanoDrop: protein A280 readings` |
| **Modify step timeline / templates** | `LABQ` (Line 21024), `applyQuick` (Line 21109), `stepList` (Line 20867) | Edit protocol step templates in `quick fill` section |
| **Add field to project export JSON** | `projectData` (Line 16704), `openProject` (Line 16744), `packCloud` (Line 16905), `unpackCloud` (Line 17068) | Update export serializer and import deserializer under `projects` |
| **Modify figure SVG export (PNG/ZIP)** | `toPng` (Line 21398), `zip` (Line 21483), `downloads` (Line 21350), `saveFile` (Line 21353) | Update canvas rendering, resolution scaling, or archive creation in `export` section |
| **Modify construct / expression SVG** | `buildPrepSVG` (Line 8603), `constructSVG` (Line 8926), `ncSVG` (Line 8746) | Edit vector layout in `construct and expression panel` section |
| **Modify IndexedDB / Cloud storage** | `storeInit` (Line 16834), `saveOne` (Line 17156), `storeLoad` (Line 17230), `storeDelete` (Line 17240) | Edit storage drivers under `projects: browser & cloud storage` section |
| **Modify home screen project list** | `renderHome` (Line 17603), `openStoredProject` (Line 18043) | Edit workspace card rendering under `home` section |
| **Modify "What to do next" guidance** | `renderNext` (Line 16409), `nextStep` (Line 16363) | Edit step recommendation rules under `what to do next` section |
| **Modify figure preset dimensions** | `PRESETS` (Line 2958) | Update width, height, font size, line weight in `PRESETS` constant |
| **Add a new UI panel or tab** | `render` (Line 9692), `syncControls` (Line 10212), Section `collapsible panel sections` | Add HTML panel markup and bind rendering update in `UI` section |
