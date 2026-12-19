# Guided Standin exercise

The synthetic construct, host and approximate masses follow the worked example in `src/0910_tutorial.js`. The capture eluate is the starting point. The separate demo exercises replay.

All quantities, costs, buffer labels and signals in the exercise are teaching assumptions. The inventory tracks normalized amounts of each component. The starting fusion represents 100 target equivalents. Host background is a single illustrative component. No empirical affinity or expression estimates are implied.

The toy column distributes normalized quantities across four fixed profiles by component class. Each fraction volume is `Math.floor(input volume * volumeFactors[i])` using `standinCase.volumeFactors` (`[0.5, 0.5, 0.5, 0.5]`), so the four outputs sum to at most 2× the load volume while component amounts stay normalized. Synthetic UV and A280 use the combined signal. The gel reuses authored tutorial lanes for component patterns and a blank for the background-only case. It illustrates band presence, with no quantitative densitometry. The conversion fraction and protease quantity are illustrative constants. Molar recovery counts tagged and free target equivalents relative to the initial 100. Activity assumes one simulated unit per remaining target equivalent. Repeat noise is keyed separately. These exercise values have no experimental calibration.
