# Contributing

Protein Purification Bench is built by its owner, Patrick Sherry, with a set of coding agents. This page says how work reaches the repository and how anyone else can take part.

## Issues

Issues are the agents' work queue, so they come from Patrick and from trusted automation. An issue from anyone else is labelled `outside-author` and parked until Patrick has read it (`owner-vetted`). Nothing in it is acted on before then. You are still welcome to open one for a bug or an idea: it will be read.

A security problem goes through [Report a vulnerability](https://github.com/patasherry/Protein_Purification_Bench/security/advisories/new) instead (see `SECURITY.md`).

## Pull requests

Pull requests from forks are never merged automatically. If you have a fix, open an issue first and describe it.

Every pull request follows `.github/pull_request_template.md`: the issue it closes, a check that fails on `main` and passes on the branch, exactly what was run, and whether any reported number changes. A change to a reported number needs Patrick's OK before it merges, and a change to a scientific constant needs a cited source as well.

## Where to read more

- `AGENTS.md`: the rules every change follows, for people and agents alike.
- `docs/DEVELOPERS.md`: how the code and the build are laid out.
- `tests/README.md`: how to run the test suite.

## Branches and citing

The Branch sweep workflow deletes the branch of a closed pull request after a week, and a branch that never had a pull request after two weeks. To cite the app, follow `CITATION.cff`.
