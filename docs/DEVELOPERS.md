# Developer and Architecture Reference

## Storage and Backups

*   **Browser Storage:** Saves figure preferences, SEC calibrations, and custom contaminant lists in `localStorage` (`hplc-fig-opt`), and saves projects automatically in `IndexedDB` (`hfb-projects`).
*   **Automatic backups:** Each project saved in the browser keeps dated backups in a second `IndexedDB` database (`hfb-backups`): up to 3 from today, 1 for each earlier day, 10 in all. **Restore a backup** in the project's menu lists them. They do not replace an exported file, because clearing the browser's data removes both.
*   **Host Integration:** Uses cloud database and asset storage when hosted in an environment providing `window.claude`.
*   **Project Backups:** Export and import complete projects as `.json` files via **"Export project"** and **"Open project (.json)"** (in the header and on the home screen; dropping instrument data or gel images directly on the home screen opens Quick-Figure mode automatically).

## External Libraries and Network Dependencies

*   **Fonts:** Instrument Sans from Google Fonts (`fonts.googleapis.com` and `fonts.gstatic.com`).
*   **TIFF Gel Support:** Built-in offline reader for uncompressed and Deflate 8/16-bit TIFFs; `pako` 2.1.0 and `UTIF` 3.1.0, both from `cdn.jsdelivr.net`, loaded on demand only when an LZW or specialized TIFF image is opened. Both are pinned by Subresource Integrity, so the browser refuses them if the CDN serves anything other than the published files.
*   **PDB Structures:** Structure files fetched on demand from RCSB Protein Data Bank (`files.rcsb.org/download/`) when a PDB code is loaded.
*   **Content Security Policy:** When the page is opened on its own, it tells the browser that script may only send data to RCSB (and load images from the page itself), so nothing in a project can be sent anywhere else.

## Repository Layout

*   `protein-purification-bench.html`: Single-file web application (HTML, CSS, and JavaScript). It is still the app: the tests and reviewers read it, and it is the file people open.
*   `src/`: The same application as one small file per section (`src/NNNN_name.html|css|js`, and each script section's file begins with its `/* ---------- name ---------- */` marker). Joined in order, they are the HTML byte for byte. [`docs/CODEMAP.md`](CODEMAP.md) names each section's file.
*   `tools/build.js`: Keeps `src/` and the HTML the same, in plain Node with nothing to install. Edit `src/` and run `node tools/build.js` (or edit the HTML and run it to carry the edit into `src/`), then commit both. `node tools/build.js --check` says whether they agree, and `--split` rebuilds `src/` from the HTML after a merge conflict. AGENTS.md has the full rules.
*   `README.md`: User-facing documentation.
*   `LICENSE` / `CITATION.cff`: The MIT license and how to cite the app.
*   `AGENTS.md` / `CLAUDE.md`: Shared instructions and rules for coding agents.
*   `.github/workflows/`: GitHub Actions for automated browser tests and PR reviews.
*   `tests/`: Automated Playwright browser test suite and synthetic test datasets.

**A note on the name.** The app was called HPLC Figure Bench until November 2026. Exported project files still write `"app": "HPLC Figure Bench"` (while the importer accepts both `"HPLC Figure Bench"` and `"Protein Purification Bench"`), and the browser still stores settings under `hplc-fig-opt` and projects under `hfb-projects`, so everything you saved under the old name keeps working and a file you save today still opens in an older copy of the app.

## UI Controls Reference

Key interface controls and DOM element IDs verified by the documentation label suite (`tests/suites/51_readme_labels.js`):

*   **Shell, side panel, and navigation:** **Search settings/data/files** (`#panelSearch`), **Collapse side menu** (`#panelToggle`), **Resize side menu** (`#panelResize`), collapsed per-section **More options** folds (`details.more`), front-page home view (`#home`, reachable via `#homeBtn`), **Explorer** (`#openDirBtn`, with `#projDirCrumbs` breadcrumbs), and the pinned **Target protein structure** (`#projTitleCard`) preview card.
*   **Zoom and workflow figure options:** **"Zoom mode: drag on figure to select window"**, **"Show Inset View: whole run, with the X window magnified"**, **"Full uncropped gel in the workflow"** (`#o-wfGelFull`), **"Full chromatogram in the workflow"** (`#o-wfFull`), **"Margin under text panels (pt)"** (`#o-wfPad`), **Final yield under the figure** (`#o-wfYield`), **3D structure panel in workflow** (`#wf-structPanel`), **QC Passport figure mode** (`#o-qcPassport`), and **Export QC Passport** (`#savePassportSvg`).
*   **Step, construct, and growth controls:** **Comes from** (`#ssFrom`), **Protease added as** (`#pr-protBy`), **Final sample panel** (`#pr-finPanel`, alongside `#pr-transform` on transformation), **Show 3D structure in workflow figure** (`#pr-structPanel`), **Structure panel position** (`#pr-structPos`), tag preset selector (`#o-tagPreset2`), **OD₆₀₀ growth monitoring** (`#odGrowthSec`), **"Raw readings include the blank (plate reader)"** (`#odSubBlank`), and **Show in figure** (`#odFigBtn`).
