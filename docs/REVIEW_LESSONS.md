# Review lessons

One line per thing a review missed or got wrong, newest at the bottom. The local AI is sent the newest 20 bullet lines with every job, together with `docs/LOCAL_AI_BRIEF.md`, so a lesson written here changes its next review. Write each one as something to look for, in one line starting with `- `. Remove a line once it stops being useful.

The manager keeps a second list on the PC by itself (`.ppb-lessons.txt` or `.hfb-lessons.txt` in the user folder): one line for each pull request the automatic gate sends back, with the reason. That list needs no upkeep.

- A project can hold plain HPLC traces with no ÄKTA run. Check that a change to loading or to the step list still gives those traces a place to appear (#1415).
- The same test can be counted under two suite names. Count failing checks by their id, not by suite (#1419).
- GitHub does not close an issue when the workflow token merges its pull request. A change that relies on "Closes #N" needs the issue closed in code (#1412).
- A test helper that drags something and drags it back does not return it to the exact pixel. Use the app's own Reset control before the next check (#1421).
- A new header control can squeeze the project name at narrow widths. Check the phone layout whenever the header gains anything (#1403).
- A new CSS class can collide with one already in the stylesheet (`.sw` was the colour swatch). Search the file for the class name before adding it (#1435).
- A check can fail on main only because of spelling (`#ffffff` vs `#fff`). Ask whether main actually looks or behaves wrong, and end the notes with a Blocking line (#1531).
- Moving text from an inherited colour to a named constant changes how it looks when the constant is not the inherited colour (#1531: ÄKTA fraction labels, black to `RUN_COLORS.frac` #444444).
- Detector-saturated chromatograms form flat plateaus (`ys[i..j] === max`); peak detection and suitability metrics (`Apex`, `As`, `Tf`) must center across the plateau rather than pinning to its leftmost sample (#2433, #2438, #2440).
- Canvas rotation before gel cropping or densitometry must fill uncovered corners with `#000000` when `g.invert` is true, or `#ffffff` corners become maximum `dk = 255` stain (#2421, #2422).
- When a step has multiple NanoDrop readings or a far-UV `A205` spectrum outside `240–340 nm`, figures (`buildQcPassportSVG`, `ncSVG`) must use the active replicate mean and finite wavelength bounds rather than `samples[0]` or hardcoded `240..340` (#2449, #2451).
