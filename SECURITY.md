# Security policy

Protein Purification Bench is a single HTML file that runs in your browser. It sends nothing anywhere except the requests listed under **Network dependencies** in `AGENTS.md` (fonts, two libraries for TIFF gels, and RCSB PDB when you ask for a structure).

## Reporting a problem

Please report a security problem privately, through [Report a vulnerability](https://github.com/patasherry/Protein_Purification_Bench/security/advisories/new) on this repository, and not as an issue. Issues are public.

Useful things to include: what an attacker could do, the steps or the file that shows it, and the version of the app (shown on Home) or the commit you used.

You should hear back within two weeks. A fix goes into `main` and the next release.

## Supported versions

Only the newest copy on `main` and the newest release get fixes.

## Scope

In scope: the app (`protein-purification-bench.html` and `src/`), and the automation in `.github/` and `tools/` that runs on this repository.

Out of scope: problems in a browser itself, and anything that needs someone to already control your computer.
