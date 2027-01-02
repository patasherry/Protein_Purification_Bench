# Goals

This file sets the direction for every agent on this project: the local manager, the Antigravity CLI, Codex, Claude Code and the lead. Patrick owns it. Edit the list in plain words whenever priorities change.

## The end goal

An app Patrick can trust with his real purification data: every number it reports is right, his instrument files load without fuss, and a figure is ready for a paper or committee with little hand fixing.

It is also where a new student in the lab learns purification, before they touch a real column. Pitch that teaching so an undergraduate can follow it.

## Priorities, in order

1. **Problems Patrick reports** (issues labelled `from-patrick`). These go to the front of the work queue.
2. **Numbers the app reports**: yields, concentrations, peak areas, SEC masses, gel purity, Methods text. A wrong number is worse than a missing feature. A simulated number counts here as soon as it can reach a real project, a figure or Methods text. A number that stays inside a practice exercise is priority 4.
3. **Loading real instrument files**: ÄKTA/UNICORN exports, HPLC exports, NanoDrop files, gel images. A file that won't load stops all work.
4. **Teaching that holds up**: the tutorial, the trainer and the instrument simulator. A student must not come away believing something false. Wrong teaching is worse than a thin lesson.
5. **Figures that need no hand fixing**: labels that don't overlap, sensible defaults, clean export.
6. **Speed and ease of use** in the everyday workflow.
7. **Cleanup** (dead code, wording, tidy tests): only after the above, and never in a way that slows the others.

## What not to spend time on

- New features nobody asked for. The tutorial, the trainer and the instrument simulator were asked for, so work on those three is not in this category. Anything beyond them still is.
- Rewrites, reformatting, frameworks or build tools (beyond `tools/build.js`, which keeps `src/` and the HTML the same).
- Audit findings about things Patrick doesn't use, unless they make a number wrong or teach a student something false.

## Who decides

The local AI on Patrick's PC decides first and takes as long as it needs: three checked attempts. When it still can't, it asks Gemini, then ChatGPT, then tries once more with their notes, and only then the lead (Claude). Numbers the app reports are Patrick's call.

## How direction is checked

Once a day the lead (Claude) reads what the manager and the coding workers did against this file, fixes anything that went the wrong way, and posts a **Lead check-in** on issue #17. The manager reads the newest check-in before it routes questions or triages issues, so the check-in steers what it does next.
