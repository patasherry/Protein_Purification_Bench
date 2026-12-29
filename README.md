# Protein Purification Bench

Protein Purification Bench makes publication-quality protein purification figures, quantitative summary tables, and draft Materials & Methods text from real lab chromatograms, SDS-PAGE and agarose gels, NanoDrop spectra, size-exclusion (SEC) standards, and enzyme activity assays — all inside a single offline HTML file.

Open `protein-purification-bench.html` in Chrome, Edge, Firefox, or Safari — everything runs locally in your browser and your lab data never leaves your computer.

> **Important — Backups and browser storage:** Projects live in this browser's local storage only. Clearing browser site data removes saved projects and automatic backups — click **"Export project"** regularly to save a portable `.json` backup file.

## Quick start

1. Open `protein-purification-bench.html` in your browser (or click **"Make a quick figure with example data"** on the home screen to try built-in chromatograms first).
2. Drop an ÄKTA or HPLC export (`.csv`, `.tsv`, `.txt`, or UNICORN 7 `.zip`), a gel image, or paste two columns from a spreadsheet anywhere on the page.
3. Drag across a chromatogram peak to integrate it (or click **"Detect peaks"** under **Peak integration**), or mark pooled fractions and gel lanes.
4. Pick a journal column width preset (Nature, Cell, ACS, generic single- or double-column, slide, or poster) in the side panel.
5. Click **"Save PNG"** (600 dpi default; 300 or 1200 dpi available) or **"Save SVG"** below the figure preview to save a publication-ready file.

## Quick figure

Drop any chromatogram or paste two columns from Excel onto the home screen (or append `#quick` to the page URL) to jump straight into Quick-Figure mode without creating a project.

### Reading, zooming, and integrating chromatograms

*   **Live hover readout:** Point anywhere on an ÄKTA run to read elution volume, raw recorded UV (before display smoothing or baseline drift removal), fraction name, and `%B` in the corner of the preview.
*   **Peak-to-table highlighting:** Hover any row in the peak table — or any integrated peak on the chart — to outline its partner on screen without altering exported figures.
*   **Zoom inset and Zoom mode:** Magnify a selected retention or elution window alongside the full recorded run using an in-plot inset (which automatically avoids peaks, `%B`/conductivity traces, fraction shading, and legends)
    or an external **Above (callout panel)** or **Beside (second panel)** view under **Window** so 100% of the overview trace stays unobstructed. Drag or resize insets directly on the figure; zooming never changes integrated areas or masses.
*   **Peak integration and blank subtraction:** Drag across a peak or click **"Detect peaks"** to integrate areas, and optionally subtract another run's linearly interpolated UV trace under **Run conditions** as a blank before peaks, pools, and protein masses are calculated.
*   **Undo, search, shortcuts, and dark mode:** Undo or redo edits with the arrows below the figure (`Ctrl+Z` / `Ctrl+Y`, or `Cmd+Z` / `Shift+Cmd+Z` on macOS), search controls from the top of the side panel or expand **More options** folds, and press `?` for keyboard shortcuts.
    The application shell adapts automatically to system dark mode while figure previews and SVG/PNG exports always retain white-background publication styling (Arial, 600 dpi, and Okabe-Ito colorblind-safe palettes by default).

*   Open **Practice** on Home to enter the Virtual Bench Trainer. Choose Home to return to your projects.

*   Practice saves a separate session locally. Download the session to move it between browsers, then choose Open session.

*   Select an earlier Practice step and act again to keep both attempts in your downloaded history.

*   Use the Guided notebook to save observations, interpretations and confidence on the selected step. Each attempt shows its own entries and those on shared earlier steps.

*   Before running a Practice operation, optionally record whether you expect an improvement, a loss, little change, or are unsure, with a short reason, to compare beside the observed result.

*   Practice observations are repeatable. Each repeat has its own number.

*   New session opens the Guided Standin exercise at the capture eluate, with an optional **Class / Exercise Seed** (or `#trainer?seed=` link) for reproducible class runs and an optional pseudonymous **Assignment ID / Lab ID** saved locally and included in downloaded session files.

*   The sample card distinguishes known, estimated, measured, unmeasured and unavailable information.

*   Guided actions show a fit hint and explain their defaults. Use Tab and Enter to choose an action.

*   Practice produces a synthetic UV trace and four collections. Peak heights describe mixture absorbance.

*   Choose an output to inspect it for free. Use the inventory to work on another collection, or revisit an earlier decision to fork the attempt.

*   In Practice, each measurement shows its cost in sample and simulated time. Reopen a recorded observation for free.

*   SDS-PAGE in Practice uses authored teaching lanes from the tutorial. Interpret the band positions before checking another attempt.

*   For the Standin exercise, compare a direct run with a branch using Cleave tag. Inspect the same collection in each attempt using the gel.

*   The activity readout reports simulated units. Each paid observation updates the selected sample and shared time budget.

### Example project and interactive tutorial

*   **Full synthetic example project:** Click **"Open an example project"** on the home screen to explore an editable end-to-end prep featuring PCR/Gibson cloning with a calibrated agarose gel, a His6-SUMO construct and 3D Cα model,
    an OD₆₀₀ growth curve, lysis, IMAC, SUMO protease cleavage, reverse IMAC, calibrated SEC, fraction-linked SDS-PAGE, full-spectrum NanoDrop replicates, Michaelis–Menten kinetics, and a Project Explorer folder with a companion mutagenesis preparation.
*   **8-module purification tutorial:** Click **"Learn protein purification (Tutorial)"** on the home screen, click **Tutorial** in an open project's top bar, or open `#tutorial` in the URL for a 100% synthetic interactive guide
    covering construct design, expression, lysis, IMAC, Ulp1 tag cleavage & reverse IMAC, SEC, SDS-PAGE analysis, and NanoDrop/purification tables, complete with mini-labs, a searchable glossary, and Quick Check questions.
*   **Saved tutorial progress and capstone exercise:** Tutorial progress is stored separately from your projects so you can resume anytime from the home screen.
    The last module carries a fill-in fold-purification exercise on a synthetic prep, marked with a pencil in the module list and a **Your task** box at the top of the module that jumps straight to the first blank cell.
*   **Simulated chromatography instrument:** Click **"Practice on a simulated instrument"** on the home screen to open the simulated instrument mode. Independent teaching simulator. Not affiliated with or endorsed by Cytiva. Simulated data are not real results.
    The instrument mode includes Administration, Method Editor, and System Control so a student can edit and run the three practice methods. After a run finishes, click **"Export for the Bench"** in System Control to save a UNICORN-style CSV (marked as training data), then add that CSV to a Bench project as an ÄKTA run. Practice data and results stay in this browser under `ppb-instrument.v1`, and data saved by the standalone page carries over.
*   **Sequence-derived pI parity:** The simulated instrument computes pI from a sequence (and from an imported structure's sequence) exactly as the **Protein** panel does, using Bjellqvist residue-specific N- and C-terminal pKa values.

## Full purification project

Enter a project name on the home screen and click **"Start project"** to record an entire preparation from plasmid to final sample, updating the composite workflow figure, purification summary table, and draft Materials & Methods text automatically.

### Project organization, Explorer, and step timeline

*   **Front-page folders and Project Explorer:** Organize projects on the home screen with nested folders, search, sorting, list/grid views, drag-and-drop, and archive/restore.
    Inside an open project, click **Explorer** in the header to manage folders, file attachments, and multiple companion protein preparations (each keeping its own cloning, construct, sequence/ε₂₈₀, runs, gels, NanoDrop data, and lineage under stable internal IDs).
*   **Steps timeline and fraction pools:** Record construct, transformation, expression, lysis, every chromatography column (type fraction ranges such as `T3-T6`, `T5#2`, or `A1-A6`, or click **Suggest**),
    between-column concentration or buffer exchange, dialysis and protease cleavage (entered by stock volume and concentration, total µg/mg/U/nmol, or ratio), gravity/batch/precipitation steps, and final sample cryostorage.
*   **Plain analytical traces:** Two-column time-and-signal files without fractions (such as analytical HPLC exports) group automatically under an **HPLC traces** overlay step inside a project.
*   **Choosing and skipping steps:** Omit Construct, Transformation, Expression, or Lysis from the figure and Methods via **Skip this step** / **Include this step** or **Choose steps** (a skipped Construct still supplies the sequence for masses and yields).
*   **Optional steps at creation or later:** Under **Add now (optional)** on the new-project **Choose steps** menu, you can pre-populate a gravity or spin column, batch binding, precipitation, protease cleavage, or enzyme activity step — the same steps **"Add run"** adds later in the timeline.

### Cloning, construct, structures, and OD₆₀₀ growth

*   **Cloning workflow:** Switch **Cloning** on under **Choose steps** (or **Project settings**, with safe archival and **Restore cloning**) to track Around-the-Horn mutagenesis, gBlock-to-pDEST HiFi assembly, PCR plasmid cloning, or custom workflows
    (plus Mix and Go competent-cell batches via **Add a stage**), complete with multi-attempt history, completeness flags before expression, lineage summaries, and generated cloning Methods text.
*   **Agarose-gel verification:** Cloning gel stages accept PNG, JPEG, and TIFF DNA gel images with non-destructive crop, rotation, brightness/contrast, auto-detected lanes, DNA ladder `log₁₀(bp)` migration calibration, expected-vs.-observed bp tables, and **Generate figure** export.
*   **Sequence, tags, and GenBank:** Paste an amino acid sequence or FASTA in **Protein** and click **"Use for gel and SEC"** to apply calculated tagged, cleaved, and free-tag masses, Bjellqvist pI, and step-aware reduced A₂₈₀ (1 mg/mL) values;
    tag presets lacking a built-in sequence (such as GST or MBP) withhold pre-cleavage ε₂₈₀ until the tag sequence or a manual ε₂₈₀ is provided.
    Dropping a GenBank file (`.gb`, `.gbk`, `.ape`) — or pasting flat-file records via **Paste GenBank text** under **Construct** — draws a scaled expression cassette schematic and extracts the target ORF.
*   **3D structures:** Fetch a 4-character RCSB PDB entry or click **"Load structure file"** to open a local `.cif` or `.pdb` structure (including AlphaFold or ColabFold predictions),
    adding a Cα backbone preview card and an optional lettered 3D structure panel with a 10 Å scale bar in the workflow figure.
*   **Expression OD₆₀₀ growth monitoring:** Record culture OD₆₀₀ time courses on the **Expression** step manually, via multi-culture CSV/TSV import, or from NanoDrop 600 nm / full-spectrum exports
    to plot dilution-corrected growth curves (with optional plate-reader blank subtraction, raw > 1.0 warnings, and inoculation/induction/harvest markers) and 600 nm spectra.

### Parallel branches, workflow layout, and QC Passport

*   **Branched purification schemes:** Split an intermediate pool across downstream columns by setting a step's **Comes from** parent (with a fraction/pool note on the forked arrow)
    to report independent branch recovery yields in the summary table and Methods text.
*   **Workflow figure layout:** Show full recorded chromatograms or full uncropped gel lanes in the composite workflow figure, illustrate non-chromatogram stages with data-bound vector schematics,
    adjust text-panel margins, and drag panels interactively (**Reset position** restores automatic placement).
*   **Purification QC Passport:** Export an optional horizontal card-per-step supplementary QC figure pairing each run's pooled chromatogram thumbnail and UV path length,
    linked NanoDrop mini-spectrum and A₂₈₀/A₂₆₀ ratio, and cropped SDS-PAGE lanes connected by sample-lineage arrows.

## Gels and densitometry

Drop an 8- or 16-bit TIFF, PNG, or JPEG SDS-PAGE image to quantify band sizes, lane purity, protease cleavage, and fraction recovery alongside your chromatography runs.

*   **Auto-crop and ladder calibration:** Automatically trims to the stained lanes between wells and dye front, follows tilted or fanning lanes, subtracts rolling-ball background,
    and matches the marker lane (Bio-Rad Precision Plus by default, or select another preset under **Ladder**) to interpolate band sizes piecewise-linearly in `log₁₀(kDa)`.
*   **Band tagging, purity, and cleavage:** Click bands on the gel or cycle chips in the band table to mark **Target**, **Tagged**, or **Contaminant** species for lane purity %, molar protease cleavage efficiency (`area / MW`), and `U`/`I`/`S`/`P` expression and solubility quantification.
*   **Lane profiles:** Open **Lane profiles** below the bands table to inspect background-subtracted densitometry curves by eye, overlay multiple lanes, and save the profile plot as SVG.
*   **Fraction-to-lane linking and stain guardrails:** Lanes named after fractions or pools (`T3`, `Pool`, `Lysate`, `-Ulp1`/`+Ulp1`) link automatically to chromatography steps with optional connector lines,
    while optional sample-prep loading inputs and stain modes (Coomassie/Silver optical density vs. SYPRO Ruby/Stain-Free linear fluorescence) compute neat-equivalent µL loaded, check linear dynamic-range guardrails, and scale band areas to total fraction recovery.

## Size-exclusion (SEC) calibration and activity assays

Link analytical sizing, UV spectrophotometry, and enzyme kinetics directly to your purification steps so oligomeric state, specific activity, and fold purification stay consistent across figures, tables, and prose.

### SEC calibration and NanoDrop spectra

*   **SEC standard curves:** In **Size exclusion (SEC)**, tick **"Size peaks with calibration standards (apparent MW, Kav, oligomer state)"**, pick a standard kit (Bio-Rad, Cytiva HMW/LMW, or custom),
    choose a standards run under **"Read standard volumes from"**, and click **"Read peaks"** to confirm peak matching and fit `log₁₀(MW)` against `Kav` or `Ve`.
*   **Cleavage-aware oligomeric state:** Calibrated SEC peaks report apparent molecular weight and oligomeric state automatically against the active monomer mass for that stage of the prep (tagged monomer mass before protease cleavage, cleaved target monomer mass after cleavage).
*   **NanoDrop A280/A205 and full spectra:** Import `.csv`, `.tsv`, or `.txt` files from NanoDrop One, 2000, or 8000 (Protein A280, A205, Proteins & Labels, and full UV spectra) or click **"Type a reading"**;
    vendor preambles and status flags are stripped automatically, A₃₄₀ turbidity and A₂₈₀/A₂₆₀ ratios (`1.5–2.5` for purified protein) are checked, and measured pool masses update step yields.

### Enzyme activity assays and steady-state kinetics

*   **Four assay modes:** Import plate-reader `.csv`, `.tsv`, or `.txt` tables (Gen5, BMG, and SoftMax preambles skipped automatically), paste spreadsheet columns, or enter rates directly across purification steps, chromatogram fraction profiles, steady-state substrate kinetics, and pH/temperature/condition profiles.
*   **Nonlinear kinetics and STRENDA checks:** Fit steady-state rates by Levenberg–Marquardt nonlinear regression to Michaelis–Menten, Hill, or Haldane substrate-inhibition models, with non-destructive STRENDA warnings when substrate concentrations do not adequately bracket `Km` (about `0.2–5 × Km`).
*   **Inhibition and IC50 models:** Fit competitive, noncompetitive, and mixed reversible inhibition (reporting `Ki` and `alphaKi`), or four-parameter `IC50` dose-response curves (reporting top, bottom, `IC50`, Hill slope, and optional Cheng–Prusoff `Ki` when assay `[S]` and `Km` are entered).
*   **Standard-curve calibration and compact tables:** Convert optical slopes (`ΔA/min`) via Beer–Lambert extinction coefficients or product standard-curve calibration into IUBMB units (`U/mL`, `U`, `U/mg`), SI katals (`nkat/mL`, `1 U = 16.67 nkat`),
    purification fold, split-adjusted activity recovery, and apparent `kcat`. Step-assay tables show a compact core view by default with a **More columns** toggle for technical conversion details.

## Supported files, exports, and data safety

### Supported inputs

*   **Chromatography:** `.csv`, `.tsv`, `.txt`, UNICORN 7 `.zip` archives, `.asc`, `.dat`, `.arw` (Waters Empower preambles and AU → mAU scaling), `.xy`, and pasted spreadsheet columns.
*   **Gels and 3D structures:** PNG, JPEG, and 8/16-bit TIFF (`.tif`, `.tiff`, built-in offline uncompressed/Deflate decoder plus on-demand `pako`/`UTIF` loading for LZW or specialized TIFFs); local `.cif`, `.mmcif`, `.pdb`, and `.ent` structure files or live RCSB PDB fetches by 4-character code.
*   **Sequences and plasmids:** Protein FASTA (`.fasta`, `.fa`, `.faa`), plain amino acid sequences, GenBank and plasmid files (`.gb`, `.gbk`, `.genbank`, `.ape`), and pasted GenBank flat-file text.
*   **Spectra, growth, and assays:** NanoDrop `.csv`/`.tsv`/`.txt` exports, OD₆₀₀ culture growth tables, and plate-reader or spreadsheet enzyme activity tables.
*   **Project files and unsupported binary formats:** Portable `.json` project backups exported from this app. SnapGene binary `.dna` files, spreadsheets (`.xlsx`), and HEIC/PDF images are not read directly; export them as GenBank (`.gb`), CSV, or PNG/JPEG/TIFF first.

### Publication exports, backups, and troubleshooting

*   **Figures and journal presets:** Click **"Copy SVG"**, **"Save SVG"**, **Copy PNG**, **"Save PNG"** (300, 600, or 1200 dpi), or **"Save all (ZIP)"** to bundle every figure and CSV table.
    Width presets cover generic 3.5 / 5 / 7 in columns (8 pt), Nature (89 / 183 mm), Cell (85 / 114 / 174 mm), and ACS (3.25 / 7 in) columns (7 pt), slides, and posters.
*   **Tables and Methods text:** Click **Copy table** on any summary, peak, or band table for Excel/Word, **"Save table (CSV)"** for purification summary, peak integration, gel densitometry, or OD₆₀₀ CSVs, and **"Copy methods"** for STRENDA-aligned Materials & Methods and Results prose.
*   **Portable `.json` backups and raw blobs:** Click **"Export project"** to download a complete `.json` backup (runs, traces, gels, NanoDrop data, activity assays, structures, settings, and Project Explorer folders, preparations, and attachments up to 5 MB each),
    **"Open project (.json)"** to load a backup, or **"Save as project"** to turn a quick figure into a saved project. Rolling local snapshots (**Restore a backup**, up to 10 per project) and uploaded original files listed under **Raw files (n)** reside in browser IndexedDB (raw blobs are not embedded in `.json` exports) and are deleted if browser site data is cleared.
*   **Troubleshooting missing numbers:** Whenever a mass, concentration, or fit cannot be reported, inline summary notes explain why — for example, when a chromatogram x-axis is in minutes without a recorded flow rate, when a UV curve is `260 nm` rather than `280 nm`, or when a pre-cleavage fusion tag lacks an extinction coefficient.

### Reference documentation, license, and citation

*   **Calculations and architecture:** See [docs/METHODS.md](docs/METHODS.md) for UV and NanoDrop mass equations, branch-aware yields, gel densitometry math, and SEC calibration rules,
    and [docs/DEVELOPERS.md](docs/DEVELOPERS.md) for browser storage databases, external libraries and Content Security Policy, UI control selectors, and repository build layout.
*   **License and citation:** Protein Purification Bench is released under the [MIT License](LICENSE). Cite it using [CITATION.cff](CITATION.cff) (or GitHub's *Cite this repository* button) along with the commit or version date used.
    On-demand TIFF decoders retain their own licenses: `pako` (MIT and Zlib) and `UTIF` (MIT).
