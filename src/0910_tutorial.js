/* ---------- tutorial: interactive protein purification guide ---------- */
const TUT_KEY = 'ppb-tutorial-progress';
const TUT_GLOSSARY = [
  {k:'kDa', t:'Kilodalton (kDa)', d:'The unit used to measure protein weight. 1 kDa ≈ 1,000 Daltons (about 9 average amino acids). An average bacterial protein is ~30–60 kDa. Bigger number = heavier protein.'},
  {k:'plasmid', t:'Plasmid', d:'A small circular DNA "recipe card" we slip into bacteria. It carries the gene for our target protein plus an antibiotic-resistance pass so only cells with our recipe survive.'},
  {k:'inclusion', t:'Inclusion bodies', d:'Dense, misfolded protein "trash clumps" inside bacteria that will not dissolve in water. Usually caused by forcing cells to make protein too fast or too hot (e.g., 37 °C).'},
  {k:'od600', t:'OD600 (Optical Density at 600 nm)', d:'A cloudiness measurement of liquid bacterial culture. Clear broth is ~0.0; mid-log growth (ready to induce) is ~0.6; dense harvest culture is ~2–5.'},
  {k:'buffer', t:'Buffer', d:'A solution that resists changes in pH because it holds a weak acid together with its conjugate base (e.g., Tris, HEPES or sodium phosphate). It works best within about 1 pH unit of its pKa. The salt (usually 150–300 mM NaCl) is a separate additive that damps unwanted charge interactions. Keeping the pH at least 1 unit away from the protein’s pI helps prevent clumping.'},
  {k:'pi', t:'Isoelectric point (pI)', d:'The pH at which a protein has zero net electrical charge. Proteins are least soluble right at their pI and tend to precipitate.'},
  {k:'sup', t:'Supernatant vs. Pellet', d:'After spinning broken cells in a centrifuge, the clear liquid on top is the supernatant (contains soluble proteins) and the solid gunk packed at the bottom is the pellet (cell debris + insoluble clumps).'},
  {k:'resin', t:'Resin / Column', d:'A vertical tube packed with microscopic porous beads (resin). Liquid buffer flows through the beads while proteins interact with them.'},
  {k:'imac', t:'IMAC (Immobilized Metal Affinity Chromatography)', d:'A column of beads coated with Ni²⁺ ions that specifically grab a 6×His tag ("molecular handle") attached to your protein while other proteins wash away.'},
  {k:'imidazole', t:'Imidazole', d:'A small ring molecule that looks like the side chain of histidine. At low concentration (20 mM) it blocks weak background binding; at high concentration (250–500 mM) it outcompetes the 6×His tag and knocks your protein off the Ni²⁺ beads.'},
  {k:'edta', t:'EDTA', d:'A "molecular claw" (chelator) that grabs divalent metal ions like Mg²⁺ and Ni²⁺. Great for stopping metal-dependent proteases, but it ruins Ni-NTA columns (strips the Ni²⁺) and blocks DNase I (steals Mg²⁺).'},
  {k:'elute', t:'Elute / Flow-through (FT)', d:'Flow-through is liquid that passes straight through the column without sticking. Elution is when you change the buffer to wash your bound protein off the beads into numbered collection tubes.'},
  {k:'dialysis', t:'Dialysis', d:'Placing your protein inside a semi-permeable membrane bag surrounded by fresh buffer. Small molecules like imidazole drift out through the tiny pores while large proteins stay trapped inside.'},
  {k:'protease', t:'Protease (Ulp1 / SUMO protease)', d:'Molecular scissors that cut a specific tag off your protein. Ulp1 recognizes the 3D fold of the SUMO tag and cuts cleanly right after its Gly-Gly motif, leaving a scarless native N-terminus.'},
  {k:'revimac', t:'Reverse (Subtractive) IMAC', d:'Running your cleaved protein back over a Ni²⁺ column: now the untagged target walks straight into the flow-through, while the cut His-SUMO tag, His-Ulp1 protease, and sticky host proteins stay trapped on the beads.'},
  {k:'iex', t:'Ion Exchange Chromatography (IEX)', d:'Separating proteins by surface electrical charge using positively charged (anion exchange, Q) or negatively charged (cation exchange, SP) beads, eluting with an increasing salt gradient.'},
  {k:'sec', t:'Size-Exclusion Chromatography (SEC)', d:'Sorting native proteins by hydrodynamic size using porous beads. Large proteins skip the pores ("express lane") and elute first; small proteins enter every pore and elute last.'},
  {k:'v0', t:'Void volume (V₀) & Total volume (Vₜ)', d:'V₀ is the liquid volume outside the SEC beads—anything too large to enter any pore (like soluble aggregates) elutes right at V₀. Vₜ is the full column volume where tiny salts elute.'},
  {k:'monodisperse', t:'Monodisperse vs. Aggregate', d:'Monodisperse means every protein molecule in the sample is the same healthy size (one sharp, symmetric SEC peak). Aggregates are misfolded proteins stuck together in huge clumps that elute at V₀.'},
  {k:'sdspage', t:'SDS-PAGE', d:'A gel technique that unfolds ("denatures") proteins with SDS detergent, coats them with uniform negative charge, and pulls them through a mesh with electricity so small proteins race to the bottom and large ones stay near the top.'},
  {k:'eps', t:'Extinction coefficient (ε₂₈₀ / A₂₈₀⁰·¹%)', d:'How strongly a protein absorbs 280 nm UV light, determined by its Trp, Tyr, and disulfide cystine count. NanoDrop divides A₂₈₀ by A₂₈₀⁰·¹% to calculate mg/mL (Beer-Lambert law).'},
  {k:'mwco', t:'MWCO spin concentrator', d:'A centrifuge cup with a fine filter floor rated by Molecular Weight Cut-Off (kDa). Water and buffer pass through while your protein stays concentrated on top. Pick an MWCO 2–3× smaller than your protein.'},
  {k:'iptg', t:'IPTG (isopropyl β-D-1-thiogalactopyranoside)', d:'A lactose look-alike that switches on genes under lac control. In BL21(DE3) it releases the lac repressor, so the cell makes T7 RNA polymerase, which then reads your gene from the T7 promoter. Typical doses are 0.1–1 mM. Cells cannot break IPTG down, so the switch stays on.'},
  {k:'tcep', t:'TCEP (tris(2-carboxyethyl)phosphine)', d:'A reducing agent that stops cysteines from forming unwanted disulfide bonds. Unlike DTT it is odourless, works over a wide pH range and reduces the Ni²⁺ on IMAC beads far less, so 0.5–1 mM is common in IMAC buffers.'},
  {k:'coomassie', t:'Coomassie Brilliant Blue', d:'A blue dye that sticks to proteins (mostly to arginine, lysine and aromatic side chains). It stains SDS-PAGE gels so bands show up, and it is the dye in the Bradford assay. Darker band = more protein, within the stain’s linear range.'},
  {k:'densitometry', t:'Densitometry', d:'Measuring how dark each band on a gel image is. The intensity of a band is summed after the background is subtracted, and a band’s share of its whole lane estimates purity. It is only reliable while the stain and the imager are not saturated.'},
  {k:'kav', t:'K_av (SEC partition coefficient)', d:'Where a protein elutes on SEC relative to the void and total volumes: K_av = (Vₑ − V₀) ÷ (Vₜ − V₀). 0 means it elutes at V₀ (too big for any pore), 1 means it elutes at Vₜ. Plotting K_av against log(MW) for standard proteins gives a calibration line for estimating size.'},
  {k:'stokes', t:'Stokes radius', d:'The radius of a smooth sphere that would move through liquid the way your protein does. SEC sorts by this hydrodynamic size, not by mass, so long, floppy or unfolded proteins elute earlier and look heavier than they are.'},
  {k:'mau', t:'mAU (milli-absorbance units)', d:'One thousandth of an absorbance unit (1 AU = 1,000 mAU). Chromatography UV detectors report in mAU. Peak height depends on how much protein passes, its extinction coefficient and the detector’s path length (often 2 mm on an ÄKTA, not 1 cm).'},
  {k:'akta', t:'ÄKTA / FPLC', d:'FPLC (fast protein liquid chromatography) runs columns with pumps at a controlled flow rate and moderate pressure. ÄKTA (Cytiva) is the most common FPLC system. It records UV, conductivity, %B, pressure and fractions: the files this app reads.'},
  {k:'bradford', t:'Bradford and BCA assays', d:'Colour tests for total protein. Bradford: Coomassie dye turns from brown-red to blue (read at 595 nm) when it binds protein. BCA: protein reduces Cu²⁺ to Cu⁺, which bicinchoninic acid turns purple (read at 562 nm). Both are read against a standard curve, often BSA, and are used when A₂₈₀ is unreliable, such as in crude lysate full of nucleic acid.'},
  {k:'dnak', t:'DnaK (chaperone)', d:'The main Hsp70 chaperone of E. coli, about 70 kDa. It holds on to exposed hydrophobic stretches of unfolded proteins, so it often co-purifies with the target on IMAC as a band near 70 kDa. A wash with ATP and Mg²⁺ can help release it.'},
  {k:'fraction', t:'Fraction / Fraction collector', d:'Liquid leaving a column is collected in a row of tubes or wells, each one a fraction (named by position, e.g., A8). The fraction collector moves to the next tube after a set volume, so each fraction matches a window on the chromatogram.'},
  {k:'sonication', t:'Sonication', d:'Breaking cells open with high-frequency sound. Pulses of ultrasound make tiny bubbles that collapse and tear membranes. It is done on ice in short pulses so the sample does not heat up and unfold the protein, and it also shears DNA, which makes the lysate less viscous.'},
  {k:'bl21', t:'BL21(DE3)', d:'A common E. coli strain for making proteins. It lacks the Lon and OmpT proteases, and “DE3” means it carries the gene for T7 RNA polymerase under lac control, so IPTG switches on genes behind a T7 promoter.'},
  {k:'t7', t:'T7 promoter', d:'A short DNA sequence read only by T7 RNA polymerase (from the bacteriophage T7), not by the bacterium’s own polymerase. A gene placed after it stays off until T7 polymerase is made (after IPTG in BL21(DE3)), then is read very strongly.'},
  {k:'cv', t:'Flow rate & Column volume (CV)', d:'Flow rate is how fast buffer is pumped through the column, in mL/min. The column volume is the volume of the packed bed (5 mL for a HisTrap 5 mL). Washes and gradients are often written in CVs, e.g., “wash with 10 CV” or “gradient over 20 CV”, so a method scales between column sizes.'}
];
const tutTerm = (k, label) => `<button type="button" class="tut-term" data-term="${k}">${label}</button>`;

function tutLoadState(){
  try { const s = JSON.parse(localStorage.getItem(TUT_KEY) || 'null'); if (s && typeof s === 'object') return {idx: Number.isInteger(s.idx) ? s.idx : 0, done: Array.isArray(s.done) ? s.done : [], ans: s.ans && typeof s.ans === 'object' ? s.ans : {}, fold: s.fold && typeof s.fold === 'object' ? s.fold : {}, exPid: typeof s.exPid === 'string' ? s.exPid : ''}; } catch (e) {}
  return {idx: 0, done: [], ans: {}, fold: {}, exPid: ''};
}
let tutState = tutLoadState();
function tutSaveState(){ try { localStorage.setItem(TUT_KEY, JSON.stringify(tutState)); } catch (e) {} }

/* synthetic visuals for each module */
// Numeric axis ticks for a lab plot. o = {x:[px0,px1], y:[py0,py1], xr:[v0,v1], yr:[v0,v1], xt:[values], yt:[values], fx, fy, c}:
// xr maps onto the x pixels and yr onto the y pixels. x ticks sit on the line y = py0 and y ticks on x = px0, pointing away
// from the plot, so x:[600,195] draws the y ticks of a right-hand axis. fx/fy format the labels, c overrides the grey.
function tutAxis(o){
  const [x0, x1] = o.x, [y0, y1] = o.y, xr = o.xr || [0, 1], yr = o.yr || [0, 1], c = o.c || '#4d5468';
  const fx = o.fx || (v => String(v)), fy = o.fy || (v => String(v));
  const mx = v => x0 + (v - xr[0]) / (xr[1] - xr[0]) * (x1 - x0), my = v => y0 + (v - yr[0]) / (yr[1] - yr[0]) * (y1 - y0);
  const dy = y1 < y0 ? 1 : -1, dx = x1 > x0 ? -1 : 1;
  const xs = (o.xt || []).map(v => { const X = mx(v).toFixed(1); return `<line x1="${X}" y1="${y0}" x2="${X}" y2="${y0 + dy * 4}" stroke="${c}"/><text x="${X}" y="${y0 + (dy > 0 ? 14 : -7)}" text-anchor="middle">${fx(v)}</text>`; }).join('');
  const ys = (o.yt || []).map(v => { const Y = my(v); return `<line x1="${x0}" y1="${Y.toFixed(1)}" x2="${x0 + dx * 4}" y2="${Y.toFixed(1)}" stroke="${c}"/><text x="${x0 + dx * 7}" y="${(Y + 3.5).toFixed(1)}" text-anchor="${dx < 0 ? 'end' : 'start'}">${fy(v)}</text>`; }).join('');
  return `<g font-size="10" fill="${c}">${xs}${ys}</g>`;
}
function tutLab0(host){
  const stages = [
    {n:'1. Design DNA', sub:'Construct', dots:0, tgt:0, dna:true, pur:'n/a (DNA only)', yld:'—', note:'No protein exists yet: the tube holds plasmid DNA only. Insert the target gene into a plasmid with a 6×His-SUMO "handle" (64.0 kDa total fusion; target alone is 50.4 kDa).'},
    {n:'2. Grow Bacteria', sub:'Expression', dots:60, tgt:8, pur:'~5–10%', yld:'100% (start)', note:'Induce E. coli BL21(DE3) with IPTG at 18 °C so bacteria mass-produce soluble His6-SUMO-Standin.'},
    {n:'3. Pop Cells Open', sub:'Lysis', dots:52, tgt:8, pur:'~12%', yld:'~92%', note:'Sonicate on ice and spin at 30,000 × g to remove insoluble debris and keep the clear soluble supernatant.'},
    {n:'4. Fish Out by Tag', sub:'IMAC', dots:8, tgt:7, pur:'~85%', yld:'~80%', note:'Ni²⁺ beads grab the 6×His tag while a few thousand host proteins wash away in the flow-through. Elute with imidazole.'},
    {n:'5. Snip Tag Off', sub:'Reverse IMAC', dots:3, tgt:6, pur:'~94%', yld:'~75% (molar)', note:'Ulp1 protease cuts off the 13.5 kDa His6-SUMO tag. Running a 2nd Ni column traps the cut tag, protease, and sticky host proteins while untagged Standin (50.4 kDa) flows through.'},
    {n:'6. Sort by Size', sub:'SEC', dots:0, tgt:5, pur:'>98%', yld:'~60% (molar)', note:'Size-exclusion chromatography removes trace aggregates and free tag while exchanging into final storage buffer.'},
    {n:'7. Check Purity & Amount', sub:'Gel + NanoDrop', dots:0, tgt:5, pur:'>98%', yld:'5.9 mg pure', note:'SDS-PAGE confirms a single 50.4 kDa band; NanoDrop A₂₈₀ measures concentration and verifies zero DNA or turbidity.'}
  ];
  let sel = 0;
  host.innerHTML = `<div class="tut-lab-head"><h4 class="tut-lab-title">Interactive Pipeline: Purity vs. Yield Across 7 Steps</h4><p class="tut-lab-prompt">Click each stage to watch gray host proteins disappear while orange target protein concentrates.</p></div>
    <div class="tut-lab-bar" id="tut0Bar"></div><div class="tut-svg-wrap" id="tut0Svg"></div><div class="tut-lab-out" id="tut0Out"></div>`;
  const bar = host.querySelector('#tut0Bar'), svgW = host.querySelector('#tut0Svg'), out = host.querySelector('#tut0Out');
  const draw = () => {
    bar.innerHTML = stages.map((s, i) => `<button type="button" class="tut-pill" data-i="${i}" aria-pressed="${i === sel}">${s.n}</button>`).join('');
    const s = stages[sel];
    let seed = 42 + sel * 17; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const gray = Array.from({length: s.dots}, () => `<circle cx="${(34 + rnd() * 252).toFixed(1)}" cy="${(30 + rnd() * 100).toFixed(1)}" r="4.5" fill="#9aa2b6" opacity="0.78"/>`).join('');
    const org = Array.from({length: s.tgt}, (_, k) => `<circle cx="${(52 + (k * 31 + rnd() * 18) % 215).toFixed(1)}" cy="${(36 + ((k * 37 + rnd() * 25) % 88)).toFixed(1)}" r="7" fill="#D55E00" stroke="#7c3200" stroke-width="1.2"/>`).join('')
      + (s.dna ? [[70, 52], [128, 44], [196, 58], [246, 46], [98, 98], [222, 104]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="none" stroke="#CC79A7" stroke-width="2.2"/>`).join('') + `<text x="160" y="80" text-anchor="middle" font-size="11.5" font-weight="700" fill="#4d5468">Plasmid DNA only: no protein made yet</text>` : '');
    svgW.innerHTML = `<svg viewBox="0 0 640 160" width="640" height="160" role="img" aria-label="Sample mixture at ${s.n}">
      <rect x="20" y="16" width="280" height="128" rx="12" fill="#f7f8fb" stroke="#848a98" stroke-width="1.5"/>
      <text x="160" y="12" text-anchor="middle" font-size="11" font-weight="700" fill="#4d5468">Inside your tube: ${s.sub}</text>
      ${gray}${org}
      <rect x="330" y="24" width="290" height="112" rx="10" fill="#f4f6fa" stroke="#d8dce6"/>
      <circle cx="352" cy="48" r="6" fill="#D55E00" stroke="#7c3200"/><text x="366" y="52" font-size="12" fill="#151a28">Target protein (Standin)</text>
      <circle cx="352" cy="70" r="4.5" fill="#9aa2b6"/><text x="366" y="74" font-size="12" fill="#4d5468">A few thousand E. coli host proteins</text>
      <text x="346" y="102" font-size="12.5" font-weight="700" fill="#137257">Estimated purity: ${s.pur}</text>
      <text x="346" y="122" font-size="12.5" font-weight="700" fill="#0072B2">Cumulative recovery: ${s.yld}</text>
    </svg>`;
    out.innerHTML = `<strong>${s.n} (${s.sub}):</strong> ${s.note}`;
  };
  bar.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (!b) return; sel = +b.dataset.i; draw(); tutSay(out); });
  draw();
}

function tutLab1(host){
  const parts = [
    {id:'sw', x:26, w:112, c:'#0072B2', label:'On / Off Switch', tech:'T7 promoter + lac operator', desc:'Keeps the gene OFF while bacteria multiply, then switches protein production ON full blast when you add IPTG.'},
    {id:'ab', x:146, w:112, c:'#009E73', label:'Antibiotic Pass', tech:'KanR (Kanamycin resistance)', desc:'Only bacteria that took up this plasmid can grow on kanamycin plates/broth—stopping unwanted bacteria from taking over.'},
    {id:'tg', x:266, w:140, c:'#CC79A7', label:'Handle + Helper', tech:'6×His + SUMO + Ulp1 cut site (13.5 kDa)', desc:'6×His is the metal-binding handle for IMAC; SUMO helps the protein fold solubly; the Ulp1 site lets us snip the tag off cleanly later.'},
    {id:'pr', x:414, w:200, c:'#D55E00', label:'Your Protein', tech:'Standin target gene (50.4 kDa)', desc:'The actual protein you want to study! Fused to His6-SUMO, the starting protein weighs 64.0 kDa.'}
  ];
  const pts = [
    {t:0, od:0.05, lbl:'0 h — Inoculation', hazy:0.06, txt:'Fresh broth looks almost crystal clear (OD₆₀₀ = 0.05). Cells from a starter culture already in log phase start doubling at once, so this curve shows almost no lag phase.'},
    {t:0.75, od:0.19, lbl:'0.75 h — Early log', hazy:0.16, txt:'Cells are doubling every ~25 min at 37 °C (OD₆₀₀ = 0.19). Still too few cells to induce.'},
    {t:1.5, od:0.60, lbl:'1.5 h — Add IPTG! (0.60)', hazy:0.35, txt:'Sweet spot (OD₆₀₀ = 0.60)! Save an uninduced gel sample (T₀), add 0.5 mM IPTG, and cool to 18 °C overnight so folding keeps up with synthesis.'},
    {t:12, od:3.14, lbl:'12 h — Expressing at 18 °C', hazy:0.68, txt:'Culture is visibly cloudy (OD₆₀₀ = 3.14). Cool temperature slows synthesis so His6-SUMO-Standin folds into soluble protein instead of clumps.'},
    {t:19.2, od:4.18, lbl:'19.2 h — Harvest (4.18)', hazy:0.86, txt:'Opaque culture (OD₆₀₀ = 4.18). Save an induced sample (T₁), spin at 4,500 × g for 20 min to collect 9.4 g of wet cell pellet from 2 L.'}
  ];
  let selP = 0, selT = 2;
  host.innerHTML = `<div class="tut-lab-head"><h4 class="tut-lab-title">Interactive Construct Map &amp; OD₆₀₀ Growth Curve</h4><p class="tut-lab-prompt">1) Click any colored piece of the DNA construct to inspect its job. 2) Click a growth timepoint to see the flask cloudiness.</p></div>
    <div class="tut-svg-wrap" id="tut1Construct"></div><div class="tut-lab-out" id="tut1PartOut"></div>
    <div class="tut-lab-bar" id="tut1TimeBar"></div><div class="tut-svg-wrap" id="tut1Growth"></div><div class="tut-lab-out" id="tut1TimeOut"></div>`;
  const cWrap = host.querySelector('#tut1Construct'), pOut = host.querySelector('#tut1PartOut'), tBar = host.querySelector('#tut1TimeBar'), gWrap = host.querySelector('#tut1Growth'), tOut = host.querySelector('#tut1TimeOut');
  const drawC = () => {
    const rects = parts.map((p, i) => `<g data-p="${i}" tabindex="0" role="button" aria-pressed="${i === selP}" aria-label="${p.label}: ${p.tech}" style="cursor:pointer"><rect x="${p.x}" y="22" width="${p.w}" height="40" rx="6" fill="${p.c}" opacity="${i === selP ? 1 : 0.72}" stroke="${i === selP ? '#151a28' : 'none'}" stroke-width="2.5"/><text x="${p.x + p.w / 2}" y="46" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${p.label}</text></g>`).join('');
    cWrap.innerHTML = `<svg viewBox="0 0 640 82" width="640" height="82" role="group" aria-label="Plasmid construct diagram: 4 parts to choose from"><line x1="12" y1="42" x2="628" y2="42" stroke="#848a98" stroke-width="3"/>${rects}<text x="320" y="76" text-anchor="middle" font-size="11" fill="#4d5468">Click a block above — 4 parts of plasmid pET28-SUMO-Standin (4,331 bp)</text></svg>`;
    const p = parts[selP]; pOut.innerHTML = `<strong>${p.label}</strong> <em>(${p.tech})</em>: ${p.desc}`;
  };
  const drawG = () => {
    tBar.innerHTML = pts.map((pt, i) => `<button type="button" class="tut-pill" data-t="${i}" aria-pressed="${i === selT}">${pt.lbl}</button>`).join('');
    /* #2555: the y axis floor is -0.25, not 0, so the 0 h point (OD 0.05) is drawn above the axis line instead of on it,
       where the selected dot's 7 px radius ran into the "0" x tick label below. tutAxis is given the same range. */
    const px = t => 54 + (t / 20) * 350, py = od => 148 - ((od + 0.25) / 4.85) * 116;
    const path = pts.map((pt, i) => `${i ? 'L' : 'M'}${px(pt.t).toFixed(1)},${py(pt.od).toFixed(1)}`).join(' ');
    const dots = pts.map((pt, i) => `<circle data-t="${i}" tabindex="0" role="button" aria-pressed="${i === selT}" aria-label="${pt.lbl}, OD₆₀₀ ${pt.od.toFixed(2)}" cx="${px(pt.t).toFixed(1)}" cy="${py(pt.od).toFixed(1)}" r="${i === selT ? 7 : 4.5}" fill="${i === 2 ? '#D55E00' : '#0072B2'}" stroke="#fff" stroke-width="1.5" style="cursor:pointer"/>`).join('');
    const cur = pts[selT];
    gWrap.innerHTML = `<svg viewBox="0 0 640 186" width="640" height="186" role="group" aria-label="Synthetic OD600 growth curve and culture flask: 5 timepoints to choose from">
      <line x1="54" y1="148" x2="416" y2="148" stroke="#151a28" stroke-width="1.2"/><line x1="54" y1="24" x2="54" y2="148" stroke="#151a28" stroke-width="1.2"/>
      ${tutAxis({x:[54, 404], y:[148, 32], xr:[0, 20], yr:[-0.25, 4.6], xt:[0, 4, 8, 12, 16, 20], yt:[0, 1, 2, 3, 4]})}
      <path d="${path}" fill="none" stroke="#0072B2" stroke-width="2.4"/>
      <line x1="${px(1.5).toFixed(1)}" y1="26" x2="${px(1.5).toFixed(1)}" y2="148" stroke="#D55E00" stroke-dasharray="4 3" stroke-width="1.3"/>
      <text x="${(px(1.5) + 5).toFixed(1)}" y="38" font-size="11" font-weight="700" fill="#D55E00">IPTG + cool to 18 °C at 1.5 h</text>
      ${dots}
      <text x="235" y="178" text-anchor="middle" font-size="11.5" fill="#4d5468">Time after inoculation (hours)</text>
      <text x="16" y="88" text-anchor="middle" font-size="11.5" fill="#4d5468" transform="rotate(-90 16 88)">OD₆₀₀</text>
      <g transform="translate(465,18)">
        <path d="M46,10 L74,10 L74,38 L108,118 Q112,130 98,130 L22,130 Q8,130 12,118 L46,38 Z" fill="#f7f8fb" stroke="#4d5468" stroke-width="2"/>
        <path d="M31,74 L89,74 L106,116 Q109,126 96,126 L24,126 Q11,126 14,116 Z" fill="#e69f00" opacity="${cur.hazy.toFixed(2)}"/>
        <text x="60" y="148" text-anchor="middle" font-size="12" font-weight="700" fill="#151a28">OD₆₀₀ = ${cur.od.toFixed(2)}</text>
      </g>
    </svg>`;
    tOut.innerHTML = `<strong>${cur.lbl}:</strong> ${cur.txt}`;
  };
  cWrap.addEventListener('click', e => { const g = e.target.closest('g[data-p]'); if (!g) return; selP = +g.dataset.p; drawC(); tutSay(pOut); });
  tBar.addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (!b) return; selT = +b.dataset.t; drawG(); tutSay(tOut); });
  gWrap.addEventListener('click', e => { const c = e.target.closest('circle[data-t]'); if (!c) return; selT = +c.dataset.t; drawG(); tutSay(tOut); });
  const keyAct = e => e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar';
  cWrap.addEventListener('keydown', e => { const g = e.target.closest('g[data-p]'); if (!g || !keyAct(e)) return; e.preventDefault(); selP = +g.dataset.p; drawC(); tutSay(pOut); const f = cWrap.querySelector(`g[data-p="${selP}"]`); if (f) f.focus(); });
  gWrap.addEventListener('keydown', e => { const c = e.target.closest('circle[data-t]'); if (!c || !keyAct(e)) return; e.preventDefault(); selT = +c.dataset.t; drawG(); tutSay(tOut); const f = gWrap.querySelector(`circle[data-t="${selT}"]`); if (f) f.focus(); });
  drawC(); drawG();
}

function tutLab2(host){
  const modes = {
    good: {cls:'ok', title:'Healthy Prep (On Ice + DNase I + Mg²⁺ + EDTA-free inhibitors)', supTgt:10, pelTgt:1, dna:false, txt:'Clear soluble supernatant holds ~92% of your folded 64 kDa target protein. After spinning at 30,000 × g (45 min) and passing through a 0.45 µm filter, this liquid is ready for the IMAC column.'},
    hot: {cls:'bad', title:'Forgot Ice (Sonicated Too Hot!)', supTgt:1, pelTgt:10, dna:false, txt:'Heat from the sonicator probe unfolded your protein! Denatured protein clumped together and crashed down into the insoluble pellet—almost nothing is left in the supernatant.'},
    nodna: {cls:'warn', title:'Forgot DNase I (Viscous Genomic DNA)', supTgt:8, pelTgt:2, dna:true, txt:'Bacterial genomic DNA was released intact, turning the supernatant into thick, sticky "snot." Loading this onto an ÄKTA column will spike pressure and clog the column frit!'}
  };
  let cur = 'good';
  host.innerHTML = `<div class="tut-lab-head"><h4 class="tut-lab-title">Interactive Centrifuge Tube Explorer (30,000 × g Clarification)</h4><p class="tut-lab-prompt">Toggle lab conditions below to see where your orange target protein ends up after spinning.</p></div>
    <div class="tut-lab-bar" id="tut2Bar">
      <button type="button" class="tut-pill" data-m="good" aria-pressed="true">Healthy Prep</button>
      <button type="button" class="tut-pill" data-m="hot" aria-pressed="false">Forgot Ice</button>
      <button type="button" class="tut-pill" data-m="nodna" aria-pressed="false">Forgot DNase I</button>
    </div>
    <div class="tut-svg-wrap" id="tut2Svg"></div><div class="tut-lab-out" id="tut2Out"></div>`;
  const bar = host.querySelector('#tut2Bar'), svgW = host.querySelector('#tut2Svg'), out = host.querySelector('#tut2Out');
  const draw = () => {
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === cur));
    const m = modes[cur];
    const supDots = Array.from({length: m.supTgt}, (_, i) => `<circle cx="${86 + (i % 5) * 18}" cy="${48 + Math.floor(i / 5) * 20}" r="5.5" fill="#D55E00" stroke="#7c3200"/>`).join('');
    const pelDots = Array.from({length: m.pelTgt}, (_, i) => `<circle cx="${88 + (i % 5) * 17}" cy="${122 + Math.floor(i / 5) * 11}" r="5" fill="#D55E00" stroke="#7c3200"/>`).join('');
    const spaghetti = m.dna ? `<path d="M74,44 Q112,60 80,76 T140,94 M144,48 Q106,68 150,86 T88,104" fill="none" stroke="#CC79A7" stroke-width="2.4" opacity="0.85"/>` : '';
    svgW.innerHTML = `<svg viewBox="0 0 640 165" width="640" height="165" role="img" aria-label="Centrifuge tube clarification diagram">
      <path d="M68,20 L172,20 L172,118 Q172,148 120,148 Q68,148 68,118 Z" fill="#eef4fb" stroke="#4d5468" stroke-width="2"/>
      <path d="M70,112 L170,112 L170,118 Q170,146 120,146 Q70,146 70,118 Z" fill="#9a8873" opacity="0.72"/>
      ${spaghetti}${supDots}${pelDots}
      <line x1="176" y1="68" x2="225" y2="68" stroke="#0072B2" stroke-width="1.8"/>
      <text x="232" y="64" font-size="13" font-weight="700" fill="#0072B2">Supernatant (soluble lysate)</text>
      <text x="232" y="81" font-size="11.5" fill="#4d5468">Contains soluble proteins → filter (0.45 µm) &amp; load onto IMAC column.</text>
      <line x1="176" y1="128" x2="225" y2="128" stroke="#7c562c" stroke-width="1.8"/>
      <text x="232" y="124" font-size="13" font-weight="700" fill="#7c562c">Pellet (insoluble debris + inclusion bodies)</text>
      <text x="232" y="141" font-size="11.5" fill="#4d5468">Do NOT load on column! Save a tiny sample</text>
      <text x="232" y="155" font-size="11.5" fill="#4d5468">for SDS-PAGE before discarding.</text>
    </svg>`;
    out.className = 'tut-lab-out ' + m.cls;
    out.innerHTML = `<strong>${m.title}:</strong> ${m.txt}`;
  };
  bar.addEventListener('click', e => { const b = e.target.closest('button[data-m]'); if (!b) return; cur = b.dataset.m; draw(); tutSay(out); });
  draw();
}

function tutLab3(host){
  const g = (x, c, s) => Math.exp(-0.5 * ((x - c) / s) ** 2), sig = (x, c, w) => 1 / (1 + Math.exp(-(x - c) / w));
  const imacB = v => v < 25 ? 4 : v < 30 ? 10 : v < 70 ? 10 + 90 * (v - 30) / 40 : 100;
  const imacUv = v => 12 + imacB(v) * 0.12 + 1850 * sig(v, 2, 0.35) * (1 - sig(v, 14, 0.9)) + 120 * g(v, 27.2, 0.6) + 675 * g(v, 46.5, 2.1) + 140 * g(v, 58, 1.6);
  const phases = {
    ft: {x1:2, x2:20, lbl:'Flow-through (4% B = 20 mM imidazole)', col:'#4d5468', desc:'The huge 1,850 mAU peak is a few thousand E. coli host proteins washing straight through! Your 6×His target stays stuck to the Ni²⁺ beads.'},
    wash: {x1:25, x2:30, lbl:'10% B Wash (50 mM imidazole)', col:'#009E73', desc:'A small step to 50 mM imidazole knocks off weakly-bound host proteins (120 mAU bump) while your tightly-bound 6×His fusion stays attached.'},
    elute: {x1:41, x2:53, lbl:'Elution Peak A8–A10 (~35–48% B)', col:'#D55E00', desc:'Rising imidazole (10 → 100% B) outcompetes the 6×His tag! Your 64 kDa fusion elutes cleanly in A8–A10 (44–50 mL). A later shoulder at 58 mL holds minor contaminants.'}
  };
  const fracs = [
    {id:'A7', v:43, tgt:0.12, con:0.08}, {id:'A8', v:45, tgt:0.30, con:0.02},
    {id:'A9', v:47, tgt:0.42, con:0.03}, {id:'A10', v:49, tgt:0.22, con:0.02},
    {id:'A11', v:51, tgt:0.05, con:0.10}, {id:'A12', v:57, tgt:0.01, con:0.35}
  ];
  let phase = 'elute', picked = new Set(['A8', 'A9', 'A10']);
  host.innerHTML = `<div class="tut-lab-head"><h4 class="tut-lab-title">Synced IMAC Column Cartoon, Chromatogram &amp; Fraction Pooling Challenge</h4><p class="tut-lab-prompt">1) Click a phase to see what happens inside the Ni²⁺ column. 2) Toggle tubes A7–A12 and click <strong>Check pool</strong>.</p></div>
    <div class="tut-lab-bar" id="tut3Ph">
      <button type="button" class="tut-pill" data-ph="ft" aria-pressed="false">1. Flow-through</button>
      <button type="button" class="tut-pill" data-ph="wash" aria-pressed="false">2. 10% B Wash</button>
      <button type="button" class="tut-pill" data-ph="elute" aria-pressed="true">3. Elution Gradient</button>
    </div>
    <div class="tut-svg-wrap" id="tut3Svg"></div>
    <div class="tut-lab-out" id="tut3PhOut"></div>
    <div class="tut-lab-bar" id="tut3FracBar"></div>
    <div class="tut-lab-out" id="tut3PoolOut"></div>`;
  const phBar = host.querySelector('#tut3Ph'), svgW = host.querySelector('#tut3Svg'), phOut = host.querySelector('#tut3PhOut'), fBar = host.querySelector('#tut3FracBar'), pOut = host.querySelector('#tut3PoolOut');
  const drawSvg = () => {
    phBar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.ph === phase));
    const px = v => 195 + (v / 80) * 405, py = u => 162 - (Math.min(u, 2000) / 2000) * 130, pyB = b => 162 - (b / 100) * 130;
    let uvPath = '', bPath = '';
    for (let v = 0; v <= 80; v += 0.5) {
      uvPath += `${v ? 'L' : 'M'}${px(v).toFixed(1)},${py(imacUv(v)).toFixed(1)}`;
      bPath += `${v ? 'L' : 'M'}${px(v).toFixed(1)},${pyB(imacB(v)).toFixed(1)}`;
    }
    const ph = phases[phase];
    const beads = [42, 68, 94, 120].map(y => `<circle cx="48" cy="${y}" r="11" fill="#d9e7f7" stroke="#0072B2"/><circle cx="76" cy="${y + 4}" r="11" fill="#d9e7f7" stroke="#0072B2"/><circle cx="104" cy="${y}" r="11" fill="#d9e7f7" stroke="#0072B2"/>`).join('');
    const colState = phase === 'ft'
      ? `<circle cx="52" cy="46" r="5" fill="#D55E00"/><circle cx="80" cy="72" r="5" fill="#D55E00"/><circle cx="102" cy="96" r="5" fill="#D55E00"/><circle cx="62" cy="146" r="4" fill="#848a98"/><circle cx="78" cy="154" r="4" fill="#848a98"/><circle cx="92" cy="148" r="4" fill="#848a98"/><text x="76" y="176" text-anchor="middle" font-size="10.5" font-weight="700" fill="#4d5468">Host proteins wash out</text>`
      : phase === 'wash'
      ? `<circle cx="52" cy="46" r="5" fill="#D55E00"/><circle cx="80" cy="72" r="5" fill="#D55E00"/><circle cx="102" cy="96" r="5" fill="#D55E00"/><polygon points="72,142 80,142 76,152" fill="#009E73"/><text x="76" y="176" text-anchor="middle" font-size="10.5" font-weight="700" fill="#009E73">Low imidazole rinses</text>`
      : `<polygon points="48,40 54,50 42,50" fill="#009E73"/><polygon points="78,66 84,76 72,76" fill="#009E73"/><circle cx="64" cy="144" r="5.5" fill="#D55E00"/><circle cx="80" cy="154" r="5.5" fill="#D55E00"/><circle cx="94" cy="146" r="5.5" fill="#D55E00"/><text x="76" y="176" text-anchor="middle" font-size="10.5" font-weight="700" fill="#D55E00">Imidazole elutes target!</text>`;
    const fmarks = fracs.map((f, i) => { const on = picked.has(f.id), x0 = px(f.v - 1), x1 = px(f.v + 1); return `<rect x="${x0.toFixed(1)}" y="181" width="${(x1 - x0).toFixed(1)}" height="7" fill="${on ? '#D55E00' : '#d8dce6'}" stroke="#4d5468" stroke-width="0.6"/><text x="${px(f.v).toFixed(1)}" y="${i % 2 ? 211 : 198}" text-anchor="middle" font-size="9.5" font-weight="${on ? 700 : 400}" fill="${on ? '#D55E00' : '#4d5468'}">${f.id}</text>`; }).join('');
    svgW.innerHTML = `<svg viewBox="0 0 640 228" width="640" height="228" role="img" aria-label="IMAC column cartoon and chromatogram with fractions A7 to A12">
      <rect x="26" y="22" width="100" height="118" rx="10" fill="#f7f8fb" stroke="#4d5468" stroke-width="1.8"/>
      <text x="76" y="15" text-anchor="middle" font-size="11" font-weight="700" fill="#151a28">Ni²⁺ Column</text>
      ${beads}${colState}
      <rect x="${px(ph.x1).toFixed(1)}" y="30" width="${(px(ph.x2) - px(ph.x1)).toFixed(1)}" height="132" fill="${ph.col}" opacity="0.14"/>
      <line x1="195" y1="162" x2="600" y2="162" stroke="#151a28" stroke-width="1.2"/>
      <line x1="195" y1="30" x2="195" y2="162" stroke="#0072B2" stroke-width="1.2"/>
      <line x1="600" y1="30" x2="600" y2="162" stroke="#009E73" stroke-width="1.2"/>
      <path d="${bPath}" fill="none" stroke="#009E73" stroke-width="1.6" stroke-dasharray="5 3"/>
      <path d="${uvPath}" fill="none" stroke="#0072B2" stroke-width="2.2"/>
      ${tutAxis({x:[195, 600], y:[162, 32], xr:[0, 80], yr:[0, 2000], xt:[0, 10, 20, 30, 40, 50, 60, 70, 80], yt:[0, 500, 1000, 1500, 2000]})}
      ${tutAxis({x:[600, 195], y:[162, 32], yr:[0, 100], yt:[0, 50, 100], c:'#009E73'})}
      <text x="190" y="188" text-anchor="end" font-size="10" fill="#4d5468">Tubes</text>${fmarks}
      <text x="${px(8).toFixed(1)}" y="44" text-anchor="middle" font-size="10.5" font-weight="700" fill="#4d5468">FT (host)</text>
      <text x="${px(46.5).toFixed(1)}" y="106" text-anchor="middle" font-size="10.5" font-weight="700" fill="#D55E00">Target (A8–A10)</text>
      <text x="398" y="223" text-anchor="middle" font-size="11" fill="#4d5468">Elution Volume (mL)</text>
      <text x="152" y="96" text-anchor="middle" font-size="10.5" fill="#0072B2" transform="rotate(-90 152 96)">UV A₂₈₀ (mAU)</text>
      <text x="628" y="96" text-anchor="middle" font-size="10.5" fill="#009E73" transform="rotate(90 628 96)">%B (Imidazole)</text>
    </svg>`;
    phOut.innerHTML = `<strong>${ph.lbl}:</strong> ${ph.desc}`;
  };
  const drawPool = (checked) => {
    fBar.innerHTML = `<span style="font-size:12.5px;font-weight:600;color:#151a28">Pool tubes:</span>` +
      fracs.map(f => `<button type="button" class="tut-pill" data-fr="${f.id}" aria-pressed="${picked.has(f.id)}">${f.id}</button>`).join('') +
      `<button type="button" class="btn primary" id="tut3Check">Check pool</button>`;
    if (!checked) { pOut.className = 'tut-lab-out'; pOut.textContent = 'Select the fractions you want to combine (default: A8–A10) and click Check pool.'; return; }
    const sel = fracs.filter(f => picked.has(f.id));
    if (!sel.length) { pOut.className = 'tut-lab-out bad'; pOut.textContent = 'You didn’t select any tubes! Pick the main elution peak fractions.'; return; }
    const sumT = sel.reduce((a, f) => a + f.tgt, 0), sumC = sel.reduce((a, f) => a + f.con, 0);
    const yld = Math.round((sumT / 1.12) * 100), pur = Math.round((sumT / (sumT + sumC)) * 100);
    const only = ids => picked.size === ids.length && ids.every(id => picked.has(id));
    const exact = only(['A8', 'A9', 'A10']), wide = only(['A7', 'A8', 'A9', 'A10']), a7 = fracs[0], a7p = Math.round(a7.tgt / (a7.tgt + a7.con) * 100);
    pOut.className = 'tut-lab-out ' + (exact || wide ? 'ok' : pur < 80 ? 'bad' : 'warn');
    pOut.innerHTML = exact
      ? `<strong>Optimal pool for purity (A8–A10)!</strong> Recovery ≈ ${yld}% of eluted target at ~${pur}% purity: the centre of the main peak, leaving the A7 leading edge and the A11–A12 contaminant shoulder behind. Take this pool when no polishing step follows.`
      : wide ? `<strong>Good higher-yield pool (A7–A10)!</strong> Recovery ≈ ${yld}% of eluted target at ~${pur}% purity. A7 is the leading edge of the peak but still ~${a7p}% target, so taking it is fine if a polishing step such as SEC follows. For the purest pool, leave A7 out (A8–A10).`
      : `<strong>Pool (${sel.map(f => f.id).join(', ')}):</strong> Recovery ≈ ${yld}%, Purity ≈ ${pur}%. ${picked.has('A12') || picked.has('A11') ? 'Including the trailing shoulder (A11–A12) pulls in a contaminant peak!' : 'You left a big chunk of target behind. Try A8–A10 (purest) or A7–A10 (higher yield, if a polishing step follows).'}`;
  };
  phBar.addEventListener('click', e => { const b = e.target.closest('button[data-ph]'); if (!b) return; phase = b.dataset.ph; drawSvg(); tutSay(phOut); });
  fBar.addEventListener('click', e => {
    const b = e.target.closest('button[data-fr]');
    if (b) { const id = b.dataset.fr; if (picked.has(id)) picked.delete(id); else picked.add(id); drawPool(false); drawSvg(); tutSay(pOut); return; }
    if (e.target.closest('#tut3Check')) { drawPool(true); tutSay(pOut); }
  });
  drawSvg(); drawPool(false);
}

function tutLab4(host){
  const g = (x, c, s) => Math.exp(-0.5 * ((x - c) / s) ** 2), sig = (x, c, w) => 1 / (1 + Math.exp(-(x - c) / w));
  const revB = v => v < 30 ? 4 : v < 40 ? 4 + 96 * (v - 30) / 10 : 100;
  const revUv = v => 10 + revB(v) * 0.1 + 150 * sig(v, 4, 0.5) * (1 - sig(v, 24, 0.8)) + 260 * g(v, 35.5, 1.2) + 40 * g(v, 37.5, 0.9);
  let after = true;
  host.innerHTML = `<div class="tut-lab-head"><h4 class="tut-lab-title">Cleavage Schematic &amp; Reverse IMAC Chromatogram</h4><p class="tut-lab-prompt">Toggle before vs. after Ulp1 cleavage to see why the untagged target walks straight into the Flow-Through (B2–B6).</p></div>
    <div class="tut-lab-bar" id="tut4Bar">
      <button type="button" class="tut-pill" data-a="0" aria-pressed="false">Before Cleavage (64.0 kDa Fusion)</button>
      <button type="button" class="tut-pill" data-a="1" aria-pressed="true">After Ulp1 Cleavage + Reverse IMAC</button>
    </div>
    <div class="tut-svg-wrap" id="tut4Svg"></div><div class="tut-lab-out" id="tut4Out"></div>`;
  const bar = host.querySelector('#tut4Bar'), svgW = host.querySelector('#tut4Svg'), out = host.querySelector('#tut4Out');
  const draw = () => {
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.a === '1') === after));
    const px = v => 262 + (v / 50) * 348, py = u => 156 - (Math.min(u, 340) / 340) * 120, pyB = b => 156 - (b / 100) * 120;
    let uvP = '', bP = '';
    for (let v = 0; v <= 50; v += 0.4) { uvP += `${v ? 'L' : 'M'}${px(v).toFixed(1)},${py(revUv(v)).toFixed(1)}`; bP += `${v ? 'L' : 'M'}${px(v).toFixed(1)},${pyB(revB(v)).toFixed(1)}`; }
    const left = after
      ? `<rect x="18" y="28" width="76" height="32" rx="6" fill="#CC79A7"/><text x="56" y="41" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fff">His-SUMO</text><text x="56" y="54" text-anchor="middle" font-size="10" font-weight="700" fill="#fff">13.5 kDa</text>
         <text x="105" y="49" text-anchor="middle" font-size="14" font-weight="700" fill="#137257">✂</text>
         <rect x="116" y="28" width="96" height="32" rx="6" fill="#D55E00"/><text x="164" y="48" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fff">Standin 50.4 kDa</text>
         <text x="114" y="84" text-anchor="middle" font-size="11" font-weight="700" fill="#137257">Target has NO His-tag → flows through!</text>
         <text x="114" y="102" text-anchor="middle" font-size="11" fill="#4d5468">His-SUMO + His-Ulp1 (27 kDa)</text>
         <text x="114" y="117" text-anchor="middle" font-size="11" fill="#4d5468">+ sticky host proteins bind Ni²⁺.</text>`
      : `<rect x="26" y="38" width="76" height="34" rx="6" fill="#CC79A7"/><rect x="102" y="38" width="102" height="34" rx="6" fill="#D55E00"/>
         <text x="64" y="59" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fff">His-SUMO</text>
         <text x="153" y="59" text-anchor="middle" font-size="10.5" font-weight="700" fill="#fff">Standin (64.0 kDa)</text>
         <text x="115" y="96" text-anchor="middle" font-size="11" fill="#4d5468">Still fused together after IMAC #1.</text>
         <text x="115" y="114" text-anchor="middle" font-size="11" fill="#4d5468">Dialyze overnight at 4 °C with His6-Ulp1</text>
         <text x="115" y="129" text-anchor="middle" font-size="11" fill="#4d5468">to cut tag AND remove high imidazole.</text>`;
    svgW.innerHTML = `<svg viewBox="0 0 640 196" width="640" height="196" role="img" aria-label="Cleavage schematic and Reverse IMAC chromatogram">
      <rect x="10" y="14" width="210" height="148" rx="8" fill="#f7f8fb" stroke="#d8dce6"/>
      ${left}
      <rect x="${px(4).toFixed(1)}" y="34" width="${(px(24) - px(4)).toFixed(1)}" height="122" fill="#137257" opacity="${after ? 0.14 : 0.04}"/>
      <rect x="${px(32).toFixed(1)}" y="34" width="${(px(40) - px(32)).toFixed(1)}" height="122" fill="#CC79A7" opacity="${after ? 0.14 : 0.04}"/>
      <line x1="262" y1="156" x2="610" y2="156" stroke="#151a28" stroke-width="1.2"/><line x1="262" y1="34" x2="262" y2="156" stroke="#0072B2" stroke-width="1.2"/>
      ${tutAxis({x:[262, 610], y:[156, 36], xr:[0, 50], yr:[0, 340], xt:[0, 10, 20, 30, 40, 50], yt:[0, 100, 200, 300]})}
      <text x="232" y="95" text-anchor="middle" font-size="10.5" fill="#0072B2" transform="rotate(-90 232 95)">UV A₂₈₀ (mAU)</text>
      <path d="${bP}" fill="none" stroke="#009E73" stroke-width="1.5" stroke-dasharray="5 3"/>
      <path d="${uvP}" fill="none" stroke="#0072B2" stroke-width="2.2"/>
      <text x="${px(14).toFixed(1)}" y="78" text-anchor="middle" font-size="10.5" font-weight="700" fill="#137257">KEEP FT (B2–B6)</text>
      <text x="${px(14).toFixed(1)}" y="92" text-anchor="middle" font-size="10" fill="#137257">Cleaved 50.4 kDa</text>
      <text x="${px(36).toFixed(1)}" y="50" text-anchor="middle" font-size="10" font-weight="700" fill="#6a2f77">Bound waste (B7–B10)</text>
      <text x="436" y="188" text-anchor="middle" font-size="11" fill="#4d5468">Volume (mL) — Reverse IMAC</text>
    </svg>`;
    out.className = 'tut-lab-out ' + (after ? 'ok' : '');
    out.innerHTML = after
      ? '<strong>Reverse IMAC Result:</strong> Untagged Standin (50.4 kDa) cannot bind Ni²⁺, so you <strong>collect the Flow-Through (B2–B6)</strong>. Meanwhile, cleaved His-SUMO, His-Ulp1 protease, and any His-binding E. coli contaminants stick to the column until the imidazole wash (B7–B10).'
      : '<strong>Before Cleavage:</strong> Your 64.0 kDa fusion just eluted from IMAC #1 in ~250 mM imidazole. Adding His6-Ulp1 while dialyzing overnight both snips off the tag and drops imidazole back down so the 2nd Ni²⁺ column can capture the tag.';
  };
  bar.addEventListener('click', e => { const b = e.target.closest('button[data-a]'); if (!b) return; after = b.dataset.a === '1'; draw(); tutSay(out); });
  draw();
}

function tutLab5(host){
  const g = (x, c, s) => Math.exp(-0.5 * ((x - c) / s) ** 2);
  let agg = false, focus = 'mono';
  const info = {
    v0: 'Void volume V₀ (8.2 mL): Huge soluble aggregates cannot fit inside any bead pores, so they take the "express lane" around the beads and elute first (~8.6 mL).',
    mono: 'Healthy Monomer Peak (13.3 mL): Sharp, symmetric ("monodisperse") peak sitting between 75 kDa Conalbumin (12.28 mL) and 44 kDa Ovalbumin (13.74 mL) → confirms a ~50 kDa monomer! Pool C11–D1.',
    tag: 'Small Fragments / Free Tag (17.4 mL): Small molecules wander deep into every pore, taking the longest path and eluting late. Salts elute near Vₜ (24.0 mL).'
  };
  host.innerHTML = `<div class="tut-lab-head"><h4 class="tut-lab-title">Porous-Bead "Express Lane" &amp; Synthetic Superdex 200 SEC Trace</h4><p class="tut-lab-prompt">Toggle Healthy vs. Aggregated prep, or click V₀ / Monomer / Free Tag to inspect each elution zone.</p></div>
    <div class="tut-lab-bar" id="tut5Bar">
      <button type="button" class="tut-pill" data-agg="0" aria-pressed="true">Healthy Monodisperse Prep</button>
      <button type="button" class="tut-pill" data-agg="1" aria-pressed="false">Aggregated Prep (Trouble!)</button>
      <span style="margin-left:auto;display:inline-flex;gap:4px;flex-wrap:wrap">
        <button type="button" class="tut-pill" data-f="v0" aria-pressed="false">V₀ (8.2 mL)</button>
        <button type="button" class="tut-pill" data-f="mono" aria-pressed="true">Monomer (13.3 mL)</button>
        <button type="button" class="tut-pill" data-f="tag" aria-pressed="false">Free Tag (17.4 mL)</button>
      </span>
    </div>
    <div class="tut-svg-wrap" id="tut5Svg"></div><div class="tut-lab-out" id="tut5Out"></div>`;
  const bar = host.querySelector('#tut5Bar'), svgW = host.querySelector('#tut5Svg'), out = host.querySelector('#tut5Out');
  const draw = () => {
    bar.querySelectorAll('[data-agg]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.agg === '1') === agg));
    bar.querySelectorAll('[data-f]').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === focus));
    const uv = v => agg ? (2 + 1950 * g(v, 8.6, 0.42) + 480 * g(v, 11.4, 0.7) + 320 * g(v, 13.3, 0.5)) : (1.5 + 90 * g(v, 8.6, 0.28) + 2550 * g(v, 13.3, 0.42) + 120 * g(v, 17.4, 0.4));
    const px = v => 258 + ((v - 6) / 19) * 357, py = u => 158 - (Math.min(u, 2700) / 2700) * 124;
    let d = ''; for (let v = 6; v <= 25; v += 0.1) d += `${v === 6 ? 'M' : 'L'}${px(v).toFixed(1)},${py(uv(v)).toFixed(1)}`;
    const fx = focus === 'v0' ? 8.6 : focus === 'mono' ? 13.3 : 17.4;
    svgW.innerHTML = `<svg viewBox="0 0 640 198" width="640" height="198" role="img" aria-label="SEC porous bead cartoon and chromatogram">
      <rect x="10" y="14" width="196" height="150" rx="8" fill="#f7f8fb" stroke="#d8dce6"/>
      <text x="108" y="30" text-anchor="middle" font-size="11" font-weight="700" fill="#151a28">Why BIG elutes FIRST</text>
      <circle cx="62" cy="76" r="24" fill="#e2e6f6" stroke="#2b3c9b" stroke-dasharray="3 2"/><circle cx="144" cy="76" r="24" fill="#e2e6f6" stroke="#2b3c9b" stroke-dasharray="3 2"/>
      <circle cx="104" cy="126" r="22" fill="#e2e6f6" stroke="#2b3c9b" stroke-dasharray="3 2"/>
      <path d="M104,40 L104,96 L154,148" fill="none" stroke="#b0201f" stroke-width="2.4"/>
      <circle cx="104" cy="52" r="9" fill="#b0201f"/><text x="166" y="156" font-size="10" font-weight="700" fill="#b0201f">Big = fast</text>
      <path d="M40,42 C58,56 76,66 56,82 C44,94 82,118 104,126 C116,132 94,146 62,154" fill="none" stroke="#0072B2" stroke-width="1.8" stroke-dasharray="3 2"/>
      <circle cx="58" cy="78" r="4" fill="#0072B2"/><text x="20" y="156" font-size="10" font-weight="700" fill="#0072B2">Small = slow</text>
      <rect x="${(px(fx) - 18).toFixed(1)}" y="30" width="36" height="128" fill="#E69F00" opacity="0.18"/>
      <line x1="258" y1="158" x2="615" y2="158" stroke="#151a28" stroke-width="1.2"/><line x1="258" y1="30" x2="258" y2="158" stroke="#0072B2" stroke-width="1.2"/>
      ${tutAxis({x:[258, 615], y:[158, 34], xr:[6, 25], yr:[0, 2700], xt:[6, 10, 15, 20, 25], yt:[0, 1000, 2000]})}
      <text x="221" y="96" text-anchor="middle" font-size="10.5" fill="#0072B2" transform="rotate(-90 221 96)">UV A₂₈₀ (mAU)</text>
      <line x1="${px(8.2).toFixed(1)}" y1="30" x2="${px(8.2).toFixed(1)}" y2="158" stroke="#848a98" stroke-dasharray="4 3"/>
      <text x="${px(8.2).toFixed(1)}" y="25" text-anchor="middle" font-size="10.5" font-weight="700" fill="#4d5468">V₀ 8.2</text>
      <line x1="${px(24).toFixed(1)}" y1="30" x2="${px(24).toFixed(1)}" y2="158" stroke="#848a98" stroke-dasharray="4 3"/>
      <text x="${px(24).toFixed(1)}" y="25" text-anchor="middle" font-size="10.5" font-weight="700" fill="#4d5468">Vₜ 24</text>
      <path d="${d}" fill="none" stroke="${agg ? '#b0201f' : '#0072B2'}" stroke-width="2.4"/>
      <text x="${px(13.3).toFixed(1)}" y="${agg ? 132 : 42}" text-anchor="middle" font-size="10.5" font-weight="700" fill="#137257">Monomer (13.3 mL)</text>
      <text x="436" y="190" text-anchor="middle" font-size="11" fill="#4d5468">Elution Volume (mL) — Superdex 200 Increase 10/300 GL</text>
    </svg>`;
    out.className = 'tut-lab-out ' + (agg ? 'bad' : 'ok');
    const zone = `<strong>${focus === 'v0' ? 'Void Peak' : focus === 'mono' ? 'Monomer Peak' : 'Free Tag Peak'}${agg ? ' (what this zone means)' : ''}:</strong> ${info[focus]}`;
    out.innerHTML = agg
      ? `<strong>Aggregated Prep Warning:</strong> Most of the protein crashed into soluble clumps eluting right at the void volume V₀ (~8.6 mL)! Check salt concentration, buffer pH vs. pI, reducing agent (TCEP), or lower protein concentration.<br>${zone}`
      : zone;
  };
  bar.addEventListener('click', e => {
    const ba = e.target.closest('[data-agg]'), bf = e.target.closest('[data-f]');
    if (ba) { agg = ba.dataset.agg === '1'; draw(); }
    if (bf) { focus = bf.dataset.f; draw(); }
    if (ba || bf) tutSay(out);
  });
  draw();
}

function tutorialGelLanes(){
  return [
    {nm:'M', step:'MW Ladder', bands:[[250,.5],[150,.55],[100,.6],[75,.9],[50,.65],[37,.7],[25,.6],[20,.55],[15,.5],[10,.45]], note:'Molecular weight standards (kDa) used to read the size of every band.'},
    {nm:'Lysate', step:'Clarified Lysate', bands:[[150,.3],[110,.28],[85,.4],[70,.45],[64,.5],[55,.32],[45,.5],[40,.4],[33,.45],[28,.32],[24,.36],[19,.3],[15,.26]], note:'Thousands of E. coli proteins plus our overexpressed 64.0 kDa His6-SUMO-Standin band.'},
    {nm:'FT2', step:'IMAC Flow-Through', bands:[[150,.3],[110,.28],[85,.4],[70,.42],[64,.07],[55,.32],[45,.48],[40,.38],[33,.42],[28,.3],[24,.34],[19,.28],[15,.25]], note:'All host proteins passed through, while the 64.0 kDa target band is strongly depleted (it stuck to the Ni²⁺ column!).'},
    {nm:'A8', step:'IMAC Elution A8', bands:[[64,.62]], note:'Early IMAC elution fraction: clean 64.0 kDa fusion protein.'},
    {nm:'A9', step:'IMAC Peak A9', bands:[[70,.16],[64,1]], note:'Peak IMAC fraction: strong 64.0 kDa fusion plus a faint ~70 kDa band—classic co-purifying E. coli chaperone DnaK (69.1 kDa).'},
    {nm:'A10', step:'IMAC Elution A10', bands:[[64,.65]], note:'Late IMAC elution fraction: 64.0 kDa fusion.'},
    {nm:'Cleaved', step:'After Ulp1 Cleavage', bands:[[64,.14],[50.4,.9],[27,.3],[13.5,.6]], note:'Proof cleavage worked! The 64.0 kDa band shifted down to 50.4 kDa (target) + 13.5 kDa (free His-SUMO) + 27 kDa (His-Ulp1 protease).'},
    {nm:'B3', step:'Reverse IMAC FT (B3)', bands:[[50.4,.92]], note:'Clean cleaved 50.4 kDa target! All three His-tagged bands (64, 27, 13.5 kDa) were removed by the 2nd Ni column.'},
    {nm:'B9', step:'Reverse IMAC Bound (B9)', bands:[[64,.14],[27,.34],[13.5,.65]], note:'What stuck to the 2nd Ni column: cleaved His-SUMO (13.5 kDa), His-Ulp1 (27 kDa), and trace uncut fusion (64 kDa).'},
    {nm:'C11', step:'SEC Peak C11', bands:[[50.4,.72]], note:'Final polished monomer fraction C11 (>98% pure 50.4 kDa).'},
    {nm:'C12', step:'SEC Peak C12', bands:[[50.4,1]], note:'Center of the SEC monomer peak: single clean 50.4 kDa band (>98% pure).'},
    {nm:'D2', step:'SEC Tail D2', bands:[[50.4,.45]], note:'Trailing edge of SEC peak: pure 50.4 kDa target.'}
  ];
}
function tutLab6(host){
  const lanes = tutorialGelLanes();
  let sel = 6, spot = '';
  host.innerHTML = `<div class="tut-lab-head"><h4 class="tut-lab-title">Interactive Synthetic Coomassie SDS-PAGE Gel (12 Lanes)</h4><p class="tut-lab-prompt">Click (or Tab to and press Enter on) any lane to inspect its bands, or try the quick challenge: <strong>click the lane where cleavage first appears</strong>.</p></div>
    <div class="tut-svg-wrap" id="tut6Svg"></div>
    <p class="tut-lab-prompt" id="tut6Log">The size axis (kDa, left) is logarithmic: band position follows log₁₀ of mass, so 100 → 50 kDa and 50 → 25 kDa are the same distance apart.</p>
    <div class="tut-lab-bar"><button type="button" class="tut-pill" id="tut6SpotBtn">Challenge: Spot the band-shift lane (64 → 50.4 kDa)</button></div>
    <div class="tut-lab-out" id="tut6Out"></div>`;
  const svgW = host.querySelector('#tut6Svg'), out = host.querySelector('#tut6Out'), spotBtn = host.querySelector('#tut6SpotBtn');
  const yMw = mw => 34 + ((Math.log10(250) - Math.log10(mw)) / (Math.log10(250) - Math.log10(10))) * 158;
  const draw = () => {
    const x0 = 66, lw = 44;
    const cols = lanes.map((l, i) => {
      const x = x0 + i * lw;
      const bSvg = l.bands.map(([mw, a]) => `<rect x="${x + 5}" y="${(yMw(mw) - 2.4).toFixed(1)}" width="${lw - 10}" height="${(3.2 + 2.8 * a).toFixed(1)}" rx="2" fill="#1d2b6c" opacity="${Math.min(1, a).toFixed(2)}"/>`).join('');
      return `<g data-l="${i}" tabindex="0" role="button" aria-pressed="${i === sel}" aria-label="Lane ${l.nm}: ${l.step}" style="cursor:pointer"><rect x="${x}" y="22" width="${lw}" height="182" fill="${i === sel ? '#fff8dc' : '#e6e9f2'}" stroke="${i === sel ? '#D55E00' : '#cfd4df'}" stroke-width="${i === sel ? 2 : 0.8}"/>${bSvg}<text x="${x + lw / 2}" y="16" text-anchor="middle" font-size="9.5" font-weight="${i === sel ? 700 : 500}" fill="${i === sel ? '#D55E00' : '#151a28'}">${l.nm}</text></g>`;
    }).join('');
    const mwLbls = [250, 75, 50, 25, 15].map(m => `<text x="58" y="${(yMw(m) + 3).toFixed(1)}" text-anchor="end" font-size="9.5" fill="#4d5468">${m}</text>`).join('');
    svgW.innerHTML = `<svg viewBox="0 0 640 218" width="640" height="218" role="group" aria-label="Synthetic 12-lane SDS-PAGE Coomassie gel: 12 lanes to choose from">
      ${cols}${mwLbls}<text x="58" y="16" text-anchor="end" font-size="9.5" font-weight="700" fill="#4d5468">kDa</text>
      <text x="16" y="42" font-size="10" font-weight="700" fill="#2b3c9b">BIG</text>
      <text x="10" y="53" font-size="9" fill="#4d5468">(slow)</text>
      <line x1="25" y1="62" x2="25" y2="162" stroke="#2b3c9b" stroke-width="1.6"/>
      <polygon points="25,172 20,160 30,160" fill="#2b3c9b"/>
      <text x="7" y="186" font-size="10" font-weight="700" fill="#2b3c9b">SMALL</text>
      <text x="11" y="197" font-size="9" fill="#4d5468">(fast)</text>
      <text x="636" y="${(yMw(64) + 3).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="#CC79A7">64 kDa</text>
      <text x="636" y="${(yMw(50.4) + 3).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="#D55E00">50.4</text>
      <text x="636" y="${(yMw(13.5) + 3).toFixed(1)}" text-anchor="end" font-size="9.5" font-weight="700" fill="#6a2f77">13.5</text>
    </svg>`;
    const l = lanes[sel];
    out.className = 'tut-lab-out ' + (spot === 'ok' ? 'ok' : spot === 'try' ? 'warn' : '');
    out.innerHTML = (spot === 'ok' ? '<strong>Spot on!</strong> ' : spot === 'try' ? '<strong>Keep looking:</strong> Click the lane right after A10 where the 64 kDa band drops to 50.4 kDa + 13.5 kDa.<br>' : '') +
      `<strong>Lane ${l.nm} (${l.step}):</strong> ${l.note}`;
  };
  let challenge = false;
  spotBtn.addEventListener('click', () => { challenge = true; spot = 'try'; draw(); tutSay(out); });
  const pick = i => {
    sel = i;
    if (challenge) { spot = sel === 6 ? 'ok' : 'try'; if (sel === 6) challenge = false; } else spot = '';
    draw(); tutSay(out);
  };
  svgW.addEventListener('click', e => { const gEl = e.target.closest('g[data-l]'); if (gEl) pick(+gEl.dataset.l); });
  svgW.addEventListener('keydown', e => {
    const gEl = e.target.closest('g[data-l]'); if (!gEl || !(e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar')) return;
    e.preventDefault(); pick(+gEl.dataset.l); const f = svgW.querySelector(`g[data-l="${sel}"]`); if (f) f.focus();
  });
  draw();
}

/* #2553: the fold exercise on an invented prep of an untagged enzyme. Every figure is made up for the exercise and comes from no
   paper or lab record. Every cell is derived here from one basis, total units and total protein, with specific activity = units /
   protein and fold = specific activity / the crude extract's, so no figure is typed in twice and nothing is rounded before it is
   divided. #2556: the polish row's units are derived as 4600 * FOLD_REC, the same expression as its mass, because the footnote says
   the recovery is applied to units and protein alike. The factor therefore cancels and the row holds at 52.27 U/mg, exactly the
   Q row's. #2564: fmt0 and fmt2 round for display only, and the division happens before either.
   #2570: these sit outside tutLab7 so the task call-out at the top of the module can read the same answers and the same
   tolerance the lab marks with, rather than keeping a second copy of them. */
const FOLD_TOL = 0.02, FOLD_REC = 0.9, FOLD_ROUNDED = 14;  /* +-0.02 counts as right; the assumed polish recovery; the crude U/mg rounded too early */
const FOLD_CRUDE = {nm:'Crude extract', u:5200, mg:380};
const FOLD_ROWS = [{nm:'Q-Sepharose', aria:'Q-Sepharose', u:4600, mg:88.0}, {nm:'Size-exclusion polish', aria:'size-exclusion polish', u:4600 * FOLD_REC, mg:88.0 * FOLD_REC, note:'†'}];
const fmt0 = v => String(Math.round(v)), fmt1 = v => v.toFixed(1), fmt2 = v => v.toFixed(2), crudeSa = FOLD_CRUDE.u / FOLD_CRUDE.mg;
FOLD_ROWS.forEach(r => { r.sa = r.u / r.mg; r.fold = r.sa / crudeSa; });
const foldKey = i => `fold:7b:${i + 1}`;  /* 7b: answers saved for the earlier numbers are not marked against these */
const foldGet = i => String((tutState.fold || {})[foldKey(i)] || '').replace(/[^0-9.eE+-]/g, '').slice(0, 12);
const foldSet = (i, v) => { (tutState.fold = tutState.fold || {})[foldKey(i)] = String(v).slice(0, 12); tutSaveState(); };
/* both cells within FOLD_TOL of their answer. Read from the saved state, so it is true on the first render of the module
   after a reload as well, and never from the input elements, which do not exist until the lab is drawn. */
const tutFoldSolved = () => FOLD_ROWS.every((r, i) => { const v = parseFloat(foldGet(i)); return Number.isFinite(v) && Math.abs(v - r.fold) <= FOLD_TOL; });

function tutLab7(host){
  const g = (w, c, s) => Math.exp(-0.5 * ((w - c) / s) ** 2);
  let specMode = 'pure', a280 = 6.80;
  const eps01 = 1.741, volMl = 1.5;
  // Synthetic protein band (A₂₆₀/A₂₈₀ ≈ 0.56, peak 280 nm), nucleic acid band (peak 260 nm) and λ^-1.4 scattering.
  const prot = w => 0.86 * g(w, 278, 16.6) + 0.08 * g(w, 289, 5.2) + 0.65 * Math.exp(-(w - 220) / 9.2);
  const specs = {
    pure: {cls:'ok', r:'0.56', title:'Pure Protein (A₂₆₀/A₂₈₀ = 0.56, A₃₄₀ = 0.002)', fn: w => 0.001 + prot(w), callX:280, callY:1.0, callTxt:'Clean 280 nm Trp/Tyr peak!', msg:'Classic pure protein spectrum: peak centered at 280 nm, ratio A₂₆₀/A₂₈₀ ≈ 0.56, and flat baseline at 340 nm (no light scattering).'},
    dna: {cls:'bad', r:'1.25', title:'DNA / RNA Contamination (A₂₆₀/A₂₈₀ = 1.25)', fn: w => 0.003 + 0.6 * prot(w) + 1.12 * g(w, 260, 18), callX:260, callY:1.6, callTxt:'Peak shifts toward 260 nm (max ≈ 265 nm) = DNA/RNA!', msg:'Nucleic acid absorbs ~20× more per mg at 260 nm than Standin does (a Trp/Tyr-rich protein; for a typical protein with A₂₈₀⁰·¹% ≈ 1 it is ~35 to 45×), so it shifts the peak toward 260 nm and makes Beer-Lambert at 280 nm OVERESTIMATE protein concentration. For Standin it takes ~8% dsDNA by mass to push A₂₆₀/A₂₈₀ above 1.0, and only ~6% RNA, which absorbs more per mg at 260 nm. A raised ratio tells you nucleic acid is present, not how much.'},
    turbid: {cls:'warn', r:'0.68', title:'Turbid / Aggregated Sample (A₃₄₀/A₂₈₀ = 0.164)', fn: w => 0.001 + prot(w) + 0.18 * Math.pow(340 / w, 1.4), callX:340, callY:0.18, callEnd:true, callTxt:'Lifted baseline at 340 nm', callTxt2:'= light scattering!', msg:'Suspended aggregates scatter light across all wavelengths, lifting A₃₄₀ well above 0.05 AU (>2% of A₂₈₀): this curve scatters 0.164 of its own A₂₈₀ at 340 nm, eight times that rule of thumb, so at the 6.80 the slider starts on its A₃₄₀ is 1.11 AU. The slider below now subtracts A₃₄₀ from A₂₈₀, but that is only a first-order fix (scattering grows toward shorter wavelengths), so spin at 17,000 × g or filter before measuring.'}
  };
  host.innerHTML = `<div class="tut-lab-head"><h4 class="tut-lab-title">Synthetic NanoDrop UV Spectrum, Beer-Lambert Slider &amp; Purification Table</h4><p class="tut-lab-prompt">1) Toggle spectrum states to spot DNA or turbidity. 2) Slide A₂₈₀ to compute concentration for Standin (A₂₈₀⁰·¹% = 1.741).</p></div>
    <div class="tut-lab-bar" id="tut7Bar">
      <button type="button" class="tut-pill" data-s="pure" aria-pressed="true">Pure Protein (0.56)</button>
      <button type="button" class="tut-pill" data-s="dna" aria-pressed="false">DNA-Contaminated (1.25)</button>
      <button type="button" class="tut-pill" data-s="turbid" aria-pressed="false">Turbid / Aggregated</button>
    </div>
    <div class="tut-svg-wrap" id="tut7Svg"></div>
    <div class="tut-lab-out" id="tut7Out"></div>
    <div class="tut-slider-row"><label for="tut7Slider"><strong>Measured A₂₈₀ (1 cm eq.):</strong> <span id="tut7AVal">6.80</span> AU</label><input type="range" id="tut7Slider" min="0.5" max="12" step="0.1" value="6.8"><span id="tut7Corr"></span><span id="tut7Calc"></span></div>
    <div class="tut-table-wrap"><table class="tut-table tut-table-wide" id="tut7Table"><thead><tr><th>Step</th><th>Volume</th><th>A₂₈₀</th><th>A₂₈₀⁰·¹%</th><th>Conc (mg/mL)</th><th>Total protein (A₂₈₀, or Bradford†)</th><th>Purity</th><th>Target (mg)</th><th>Specific activity (U/mg)</th><th>Fold purification</th></tr></thead>
    <tbody>
      <tr><td>Clarified lysate (tagged 64.0 kDa)</td><td>40.0 mL</td><td>—</td><td>—</td><td>2.350 mg/mL†</td><td>94.00 mg†</td><td>~12%</td><td>11.28 mg</td><td>12.3</td><td>1.0</td></tr>
      <tr><td>IMAC pool (A8–A10, tagged 64.0 kDa)</td><td>6.0 mL</td><td>2.68</td><td>1.395</td><td>1.921 mg/mL</td><td>11.53 mg</td><td>~85%</td><td>9.80 mg</td><td>87.0</td><td>7.1</td></tr>
      <tr><td>Reverse IMAC FT (B2–B6, cleaved 50.4 kDa)</td><td>20.0 mL</td><td>0.67</td><td>1.741</td><td>0.385 mg/mL</td><td>7.70 mg</td><td>~94%</td><td>7.24 mg*</td><td>122.2</td><td>9.9</td></tr>
      <tr><td>SEC pool (C11–D1, concentrated)</td><td>1.5 mL</td><td>6.80</td><td>1.741</td><td>3.906 mg/mL</td><td>5.86 mg</td><td>~99%</td><td>5.80 mg</td><td>128.7</td><td>10.5</td></tr>
    </tbody></table></div>
    <p class="tut-lab-prompt">Target (mg) = total protein × purity. *Step yield is worked out on the target only, in moles (mg ÷ kDa): Reverse IMAC takes in 9.80 mg ÷ 64.0 kDa = 153 nmol of fusion and gives 7.24 mg ÷ 50.4 kDa = 144 nmol of cleaved Standin, a <strong>~94% molar recovery</strong>, even though cutting off the 13.5 kDa tag removes <strong>21.1% of each molecule’s mass</strong>. The other steps: lysate → IMAC 11.28 mg ÷ 64.0 kDa = 176 → 153 nmol (~87%), Reverse IMAC → SEC 144 → 5.80 mg ÷ 50.4 kDa = 115 nmol (~80%). Never compute yield from A₂₈₀ total protein across a step that changes purity: the contaminants it removes, and any tag mass cut off, would be counted as lost target.</p>
    <p class="tut-lab-prompt"><strong>Fold purification</strong> = the specific activity (U/mg of total protein) of a step ÷ that of the lysate, so it shows how many times the target was enriched. Synthetic activities assume 130 U/mg for pure Standin and the same activity per molecule with the tag on (130 × 50.4 ÷ 64.0 = 102.4 U/mg of fusion), so specific activity = purity × that value; it also rises after cleavage because each mg then holds more molecules. †Lysate protein by Bradford assay, since nucleic acids in a lysate inflate A₂₈₀.</p>
    <div class="tut-lab-head tut-task-head" id="tutFoldHead" tabindex="-1"><h4 class="tut-lab-title"><span class="tut-task-tag">Exercise</span>Your turn: work out the fold for a second synthetic prep</h4><p class="tut-lab-prompt">Units, protein and specific activity are given. Work out the two blank <strong>Fold purification</strong> cells and press Check (within 0.02 counts as right).</p></div>
    <div class="tut-table-wrap"><table class="tut-table" id="tutFoldTable"><thead><tr><th>Step</th><th>Total units</th><th>Total protein (mg)</th><th>Specific activity (U/mg)</th><th>Fold purification</th></tr></thead><tbody>
      <tr><td>${FOLD_CRUDE.nm}</td><td>${fmt0(FOLD_CRUDE.u)}</td><td>${fmt2(FOLD_CRUDE.mg)}</td><td>${fmt2(crudeSa)}</td><td><input class="tut-num" id="tutFoldRef" type="number" step="0.01" value="1.00" readonly aria-label="Fold purification for the crude extract, fixed at 1.00 by definition"><span class="tut-num-note">fixed</span></td></tr>
      ${FOLD_ROWS.map((r, i) => `<tr><td>${r.nm}${r.note || ''}</td><td>${fmt0(r.u)}</td><td>${fmt2(r.mg)}</td><td>${fmt2(r.sa)}</td><td><input class="tut-num" type="number" step="0.01" inputmode="decimal" data-fold="${i}" value="${foldGet(i)}" aria-label="Fold purification for the ${r.aria} step"></td></tr>`).join('')}
    </tbody></table></div>
    <p class="tut-lab-prompt">The crude extract is fixed at 1.00 because fold is defined against the lysate: the reference row is 1.00 by definition, not something to work out.</p>
    <div class="tut-lab-bar"><button type="button" class="btn primary" id="tutFoldCheck">Check</button><span class="tut-lab-prompt">Fold purification = this step’s specific activity ÷ the crude extract’s ${fmt2(crudeSa)} U/mg.</span></div>
    ${FOLD_ROWS.map((r, i) => `<div class="tut-lab-out" id="tutFoldFb${i}" hidden></div>`).join('')}
    <div class="tut-lab-out ok" id="tutFoldDone" hidden></div>
    <div class="tut-lab-cta" id="tutFoldBridge" hidden><p>The step timeline records each stage of a prep, and <strong>Figure and methods</strong> draws the whole purification as one figure with a written summary, so you can enter these three steps and let the app build it.</p><button type="button" class="btn" data-tut-app="0">Build this figure in the app →</button></div>
    <p class="tut-lab-prompt">All figures here are synthetic: an invented prep of an untagged enzyme, made up for this exercise. †Every figure on the polish row is constructed, its units as well as its protein: an assumed ${fmt1(FOLD_REC * 100)}% recovery is applied to units and protein alike (${fmt0(FOLD_ROWS[0].u)} × ${FOLD_REC} = ${fmt0(FOLD_ROWS[1].u)} units, and ${fmt2(FOLD_ROWS[0].mg)} × ${FOLD_REC} = ${fmt2(FOLD_ROWS[1].mg)} mg), which is why its specific activity holds at ${fmt1(FOLD_ROWS[1].sa)} U/mg.</p>`;
  const bar = host.querySelector('#tut7Bar'), svgW = host.querySelector('#tut7Svg'), out = host.querySelector('#tut7Out'), sl = host.querySelector('#tut7Slider'), aVal = host.querySelector('#tut7AVal'), calc = host.querySelector('#tut7Calc'), corr = host.querySelector('#tut7Corr');
  const drawSpec = () => {
    bar.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === specMode));
    const s = specs[specMode], px = w => 56 + ((w - 220) / 130) * 540, py = a => 148 - (Math.min(a, 1.8) / 1.8) * 120;
    let d = ''; for (let w = 220; w <= 350; w += 2) d += `${w === 220 ? 'M' : 'L'}${px(w).toFixed(1)},${py(s.fn(w)).toFixed(1)}`;
    const cc = specMode === 'pure' ? '#137257' : specMode === 'dna' ? '#b0201f' : '#8a5a00', cx = px(s.callX), cy = py(s.callY);
    const call = s.callEnd
      ? `<text x="${(cx - 14).toFixed(1)}" y="70" text-anchor="end" font-size="11.5" font-weight="700" fill="${cc}">${s.callTxt}</text><text x="${(cx - 14).toFixed(1)}" y="85" text-anchor="end" font-size="11.5" font-weight="700" fill="${cc}">${s.callTxt2}</text><line x1="${(cx - 10).toFixed(1)}" y1="90" x2="${(cx - 2).toFixed(1)}" y2="${(cy - 5).toFixed(1)}" stroke="${cc}" stroke-width="1.4"/><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="3" fill="${cc}"/>`
      : `<text x="${Math.min(580, cx + 8).toFixed(1)}" y="${Math.max(36, cy - 8).toFixed(1)}" font-size="11.5" font-weight="700" fill="${cc}">← ${s.callTxt}</text>`;
    svgW.innerHTML = `<svg viewBox="0 0 640 190" width="640" height="190" role="img" aria-label="Synthetic NanoDrop UV spectrum">
      <line x1="56" y1="148" x2="596" y2="148" stroke="#151a28" stroke-width="1.2"/><line x1="56" y1="22" x2="56" y2="148" stroke="#151a28" stroke-width="1.2"/>
      ${tutAxis({x:[56, 596], y:[148, 28], xr:[220, 350], yr:[0, 1.8], xt:[220, 240, 260, 280, 300, 320, 340], yt:[0, 0.5, 1, 1.5], fy: v => v.toFixed(1)})}
      <line x1="${px(260).toFixed(1)}" y1="24" x2="${px(260).toFixed(1)}" y2="148" stroke="#CC79A7" stroke-dasharray="4 3"/>
      <line x1="${px(280).toFixed(1)}" y1="24" x2="${px(280).toFixed(1)}" y2="148" stroke="#0072B2" stroke-dasharray="4 3"/>
      <line x1="${px(340).toFixed(1)}" y1="24" x2="${px(340).toFixed(1)}" y2="148" stroke="#848a98" stroke-dasharray="4 3"/>
      <text x="${px(260).toFixed(1)}" y="18" text-anchor="middle" font-size="10" fill="#CC79A7">260 nm</text>
      <text x="${px(280).toFixed(1)}" y="18" text-anchor="middle" font-size="10" font-weight="700" fill="#0072B2">280 nm</text>
      <text x="${px(340).toFixed(1)}" y="18" text-anchor="middle" font-size="10" fill="#4d5468">340 nm</text>
      <path d="${d}" fill="none" stroke="${specMode === 'pure' ? '#0072B2' : specMode === 'dna' ? '#b0201f' : '#b36b00'}" stroke-width="2.5"/>
      ${call}
      <text x="326" y="184" text-anchor="middle" font-size="11" fill="#4d5468">Wavelength (nm)</text>
      <text x="18" y="88" text-anchor="middle" font-size="11" fill="#4d5468" transform="rotate(-90 18 88)">Absorbance (AU)</text>
    </svg>`;
    out.className = 'tut-lab-out ' + s.cls;
    out.innerHTML = `<strong>${s.title}:</strong> ${s.msg}`;
  };
  const drawCalc = () => {
    /* #2499: the A₃₄₀ to subtract scales with the sample. Each spectrum above is a shape drawn on a fixed 0 to 1.8 AU axis, so
       its own A₃₄₀ ÷ A₂₈₀ is what carries over to a measurement, not its A₃₄₀ in absolute AU. The turbid curve scatters
       0.164 of its A₂₈₀ at 340 nm, so at the slider's 6.80 that is 1.11 AU: taking the drawn 0.18 instead subtracted 2.6% from
       a sample the figure shows as 21% scattering, which is a different sample. */
    const s = specs[specMode], rat = s.fn(340) / s.fn(280);
    const turb = specMode === 'turbid', a340 = a280 * rat, aUse = turb ? a280 - a340 : a280, c = aUse / eps01, mg = c * volMl;
    aVal.textContent = a280.toFixed(2);
    corr.innerHTML = turb ? `A₃₄₀ = ${rat.toFixed(3)} × A₂₈₀ = ${a340.toFixed(2)} (the spectrum's own A₃₄₀ ÷ A₂₈₀), so A₂₈₀ corrected = A₂₈₀ − A₃₄₀ = ${a280.toFixed(2)} − ${a340.toFixed(2)} = <strong>${aUse.toFixed(2)} AU</strong>` : '';
    calc.innerHTML = `→ ${turb ? `${aUse.toFixed(2)} ÷ ${eps01} = ` : ''}<strong>${c.toFixed(2)} mg/mL</strong> × ${volMl} mL = <strong>${mg.toFixed(2)} mg total</strong>${turb ? ' (A₃₄₀-corrected)' : ''}`;
  };
  bar.addEventListener('click', e => { const b = e.target.closest('button[data-s]'); if (!b) return; specMode = b.dataset.s; drawSpec(); drawCalc(); tutSay(out); });
  sl.addEventListener('input', () => { a280 = +sl.value; drawCalc(); });
  /* on change, not on input: the slider fires input on every pixel of a drag, which would flood the live region */
  sl.addEventListener('change', () => { tutSay(`${corr.textContent} ${calc.textContent}`); });
  /* the fold exercise. Answers live in tutState.fold under their own keys and never feed module completion, which is
     recomputed from the quiz answers alone (#2474). */
  const foldFb = (i, raw) => {
    const r = FOLD_ROWS[i], v = parseFloat(raw), near = a => Math.abs(v - a) <= FOLD_TOL;
    if (!String(raw).trim() || !Number.isFinite(v)) return {cls:'warn', txt:`type a number first: this step’s specific activity (${fmt2(r.sa)}) ÷ the crude extract’s ${fmt2(crudeSa)}.`};
    if (near(r.fold)) return {cls:'ok', txt:`correct, ${fmt2(r.sa)} ÷ ${fmt2(crudeSa)} = ${fmt2(r.fold)}.`};
    if (near(r.u / FOLD_CRUDE.u)) return {cls:'bad', txt:`that is the activity yield, the ratio of total units (${fmt0(r.u)} ÷ ${fmt0(FOLD_CRUDE.u)}). Fold compares specific activities, not totals.`};
    if (near(r.mg / FOLD_CRUDE.mg)) return {cls:'bad', txt:'that is the mass ratio. Fold is about activity per mg, not how much protein is left.'};
    if (i === FOLD_ROWS.length - 1 && near(1)) return {cls:'bad', txt:'fold is always measured against the lysate, not against the previous step. Against the Q pool this step is 1.00, which is what the note after Check comes back to, but the column is referenced to the lysate.'};
    if (near(r.sa)) return {cls:'bad', txt:`that is the specific activity itself. Divide it by the lysate’s ${fmt2(crudeSa)}.`};
    if (v > 10) return {cls:'bad', txt:`too large for a fold on this prep. The lysate already starts at ${fmt2(crudeSa)} U/mg, so the fold here is a small number, and a value in the tens or hundreds means a division has been missed: ${fmt2(r.sa)} ÷ ${fmt2(crudeSa)}.`};
    return {cls:'bad', txt:`not quite: divide this step’s specific activity (${fmt2(r.sa)}) by the lysate’s ${fmt2(crudeSa)}.`};
  };
  const foldCheck = () => {
    let allOk = true;
    FOLD_ROWS.forEach((r, i) => {
      const el = host.querySelector(`input[data-fold="${i}"]`), box = host.querySelector(`#tutFoldFb${i}`), fb = foldFb(i, el ? el.value : '');
      if (el) { el.classList.toggle('is-right', fb.cls === 'ok'); el.classList.toggle('is-wrong', fb.cls === 'bad'); }
      if (box) { box.className = 'tut-lab-out ' + fb.cls; box.innerHTML = `<strong>${r.nm}:</strong> ${fb.txt}`; box.hidden = false; }
      if (fb.cls !== 'ok') allOk = false;
    });
    const done = host.querySelector('#tutFoldDone'), bridge = host.querySelector('#tutFoldBridge');
    if (done) { done.innerHTML = allOk ? `<strong>Both right, and two things follow.</strong> First, the fold is <strong>flat across the polish step</strong>: specific activity holds at about ${fmt1(FOLD_ROWS[1].sa)} U/mg, so size exclusion here buys assurance of homogeneity rather than more purification. Second, <strong>rounding too early changes the answer</strong>: divide by a crude specific activity rounded to ${FOLD_ROUNDED} and the Q step comes out at ${fmt1(FOLD_ROWS[0].sa / FOLD_ROUNDED)}, not ${fmt2(FOLD_ROWS[0].fold)}, because ${fmt0(FOLD_CRUDE.u)} ÷ ${FOLD_CRUDE.mg} = ${fmt2(crudeSa)}. When a printed fold does not match your own division, check whether the table rounded first.` : ''; done.hidden = !allOk; }
    if (bridge) bridge.hidden = !allOk;
    tutTaskSync();  /* #2570: the call-out at the top of the module reads as done once both cells are right */
  };
  const foldBtn = host.querySelector('#tutFoldCheck');
  const foldSay = () => tutSay([...host.querySelectorAll('[id^="tutFoldFb"], #tutFoldDone')].filter(x => !x.hidden).map(x => x.textContent.trim()).filter(Boolean).join(' '));
  if (foldBtn) foldBtn.addEventListener('click', () => { foldCheck(); foldSay(); });
  const foldClear = () => { host.querySelectorAll('input[data-fold]').forEach(x => x.classList.remove('is-right', 'is-wrong'));
    host.querySelectorAll('[id^="tutFoldFb"], #tutFoldDone, #tutFoldBridge').forEach(x => { x.hidden = true; }); };
  host.addEventListener('input', e => { const el = e.target.closest('input[data-fold]'); if (!el) return; foldSet(+el.dataset.fold, el.value); foldClear(); tutTaskSync(true); });
  drawSpec(); drawCalc();
  if (FOLD_ROWS.every((r, i) => foldGet(i) !== '')) foldCheck();
}
/* #2570: the fold exercise was the tutorial's only thing to fill in and nothing said it was there: on main it starts
   1650 px down a 2936 px page at 1500 x 1000, inside the lab behind the spectrum and the ten-column purification table.
   This descriptor hangs off the lab function that draws it rather than naming a module number, so moving the lab to
   another module carries the call-out, the nav marker and the jump with it. (The module the code calls 7 is "Module 8 of
   8" on screen, which is exactly the kind of mismatch a hard-coded index invites.) */
tutLab7.exercise = {
  head: 'tutFoldHead',
  input: '#tutFoldTable input[data-fold]',
  solved: tutFoldSolved,
  tag: 'Your task',
  doneTag: 'Task done',
  todo: 'This module carries the one exercise in the tutorial you fill in yourself: the two blank <strong>Fold purification</strong> cells for a second synthetic prep, further down the module past the purification table.',
  done: 'You have already worked out this module’s exercise, the two <strong>Fold purification</strong> cells for the second synthetic prep, and both are right.',
  go: 'Take me to the exercise →',
  back: 'Back to the exercise →',
  say: 'Moved to the fold purification exercise. The first blank cell, fold purification for the Q-Sepharose step, now has keyboard focus.'
};
/* keep the call-out in step with the cells while the module is open, without re-rendering the module, which would throw
   away the lab's own state. demoteOnly is passed while a cell is being typed in: a number that is still being entered goes
   back to prompting, but only pressing Check promotes the call-out to done, so it never runs ahead of the lab's verdict. */
function tutTaskSync(demoteOnly){
  const box = $('#tutTaskCta'), m = TUT_MODS[tutState.idx], ex = m && m.lab && m.lab.exercise;
  if (!box || !ex) return;
  const done = !!ex.solved();
  if (demoteOnly && done) return;
  const p = box.querySelector('p'), b = box.querySelector('#tutTaskGo');
  box.classList.toggle('is-done', done);
  if (p) p.innerHTML = `<span class="tut-task-tag">${done ? ex.doneTag : ex.tag}</span>${done ? ex.done : ex.todo}`;
  if (b) { b.textContent = done ? ex.back : ex.go; b.classList.toggle('primary', !done); }
}
/* the call-out's button takes the student to the exercise for real: the heading scrolls to the top of the viewport and the
   first editable cell takes keyboard focus, so a keyboard or screen-reader user arrives where a mouse user does. The focus
   is taken with preventScroll so the browser's own jump to the input does not fight the scroll to the heading above it, and
   the move is announced through the one live region tutSay() owns (#2562) rather than a second one. smooth() is the app's
   own prefers-reduced-motion check. */
function tutGoExercise(){
  const m = TUT_MODS[tutState.idx], ex = m && m.lab && m.lab.exercise, stage = $('#tutStage');
  if (!ex || !stage) return;
  const head = stage.querySelector('#' + ex.head), inp = stage.querySelector(ex.input);
  if (head) head.scrollIntoView({behavior: smooth(), block: 'start'});
  if (inp) inp.focus({preventScroll: true});
  else if (head) head.focus({preventScroll: true});
  tutSay(ex.say);
}

const TUT_MODS = [
  {
    short:'The Big Picture',
    title:'The Big Picture: What Is Protein Purification?',
    tldr:'Protein purification separates ONE protein you want to study out of a few thousand other bacterial proteins—while keeping it folded and active—by balancing Purity against Yield.',
    body:`<p>Why purify a protein at all? Inside an <em>E. coli</em> cell, thousands of different proteins are mixed together. If you want to test what one enzyme does, measure drug binding, or solve its 3D structure, those few thousand other proteins get in the way.</p>
      <p>Protein weight is measured in ${tutTerm('kDa','kilodaltons (kDa)')}—bigger number = heavier protein (an average protein is ~30–60 kDa). Throughout this tutorial we will follow one completely synthetic teaching protein: <strong>His6-SUMO-Standin</strong> (64.0 kDa with its tag; 50.4 kDa after the tag is removed).</p>
      <div class="tut-cards">
        <div class="tut-card"><strong>1. Affinity (Tag)</strong><span>Grab your protein by a built-in molecular "handle" (${tutTerm('imac','IMAC')}).</span></div>
        <div class="tut-card"><strong>2. Charge (Optional)</strong><span>Separate by surface electrical charge (${tutTerm('iex','Ion Exchange, IEX')})—great for removing sticky DNA or stubborn contaminants.</span></div>
        <div class="tut-card"><strong>3. Size (Polishing)</strong><span>Sort healthy single proteins from clumps and scraps (${tutTerm('sec','Size-Exclusion, SEC')}).</span></div>
      </div>`,
    deeper:`<p><strong>Orthogonal purification:</strong> Running the same separation method twice rarely helps because contaminants that behave like your protein on column #1 will behave the same way again. Combining independent properties—<strong>Affinity → (optional Ion Exchange) → Size</strong>—gets you to &gt;95–98% purity in 2–3 steps while limiting yield loss.</p>`,
    lab:tutLab0,
    warn:`<strong>The Core Trade-off</strong><span>Every extra column makes your sample cleaner (higher <em>purity</em>), but you inevitably lose some protein to tubes, resin, and cut-off shoulders (lower <em>yield</em>). Aim for the fewest orthogonal steps needed for your downstream experiment.</span>`,
    quiz:[{
      q:'Why do biochemists usually combine two DIFFERENT column types (like Affinity IMAC followed by Size-Exclusion SEC) instead of running the same IMAC column twice?',
      opts:[
        {t:'Each column separates by a different physical property, so contaminants that slipped through step 1 get caught in step 2.', ok:true, fb:'Correct! Combining orthogonal properties (tag affinity + hydrodynamic size) removes contaminants that co-purified on the first column.'},
        {t:'Running the same column twice destroys the protein’s amino acid sequence.', ok:false, fb:'Not quite—chromatography doesn’t break peptide bonds. The real issue is that contaminants with similar affinity would just co-elute again.'},
        {t:'Because IMAC columns can only be used once and then must be thrown away.', ok:false, fb:'Actually, Ni-NTA / HisTrap columns are routinely stripped, recharged, and reused many times!'}
      ]
    }]
  },
  {
    short:'Design DNA & Expression',
    title:'Design DNA & Grow Bacteria (Construct & Expression)',
    tldr:'Turn bacteria into tiny factories that make huge amounts of your protein—with a molecular "handle" attached so you can fish it out later.',
    body:`<p>Before purifying anything, we put a circular DNA recipe (${tutTerm('plasmid','plasmid')}) into <em>E. coli</em> bacteria. Every expression plasmid has 4 simple jobs: an <strong>On/Off Switch</strong>, an <strong>Antibiotic Pass</strong>, a <strong>Handle + Solubility Helper</strong>, and <strong>Your Protein</strong>.</p>
      <ul>
        <li>Grow the bacteria at 37 °C until the broth reaches mid-log phase (${tutTerm('od600','OD₆₀₀')} ≈ 0.6).</li>
        <li>Save a tiny <strong>pre-induction (T₀)</strong> cell sample, then add <strong>IPTG</strong> to flip the switch ON and drop the temperature to <strong>18 °C overnight</strong>.</li>
        <li>Why cool to 18 °C? Making protein too fast at 37 °C causes it to misfold into insoluble ${tutTerm('inclusion','inclusion bodies')}. Slower synthesis at 18 °C gives newly made chains time to fold properly.</li>
      </ul>`,
    deeper:`<p><strong>Molecular details:</strong> Our synthetic plasmid <code>pET28-SUMO-Standin</code> uses a <strong>T7 promoter / lac operator</strong> in <em>E. coli</em> <strong>BL21(DE3)</strong> with <strong>Kanamycin (50 µg/mL)</strong> selection. Saving both uninduced (T₀) and induced (T₁) whole-cell aliquots lets you verify on SDS-PAGE that IPTG actually triggered expression before spending hours on chromatography.</p>`,
    lab:tutLab1,
    warn:`<strong>What Can Go Wrong?</strong><ul><li><strong>No protein band at all:</strong> Wrong antibiotic, expired IPTG, or a frameshift mutation in the plasmid (always sequence-verify your plasmid!).</li><li><strong>Huge band in the pellet, none in soluble liquid:</strong> Protein went into ${tutTerm('inclusion','inclusion bodies')}—try lower induction temperature (16–18 °C), lower IPTG (0.1–0.5 mM), or a solubility tag like SUMO.</li></ul>`,
    quiz:[{
      q:'You induced your culture at OD₆₀₀ = 1.8 at 37 °C for 4 hours. An SDS-PAGE gel shows a huge 64 kDa band in the insoluble pellet and nothing in the soluble supernatant. What happened, and what are the two best fixes?',
      opts:[
        {t:'The plasmid was lost; add more kanamycin and raise the temperature to 42 °C.', ok:false, fb:'A huge 64 kDa band proves the plasmid is there and expressing strongly! Raising temperature would make misfolding even worse.'},
        {t:'The protein misfolded into insoluble inclusion bodies; next time induce earlier (~OD₆₀₀ 0.6) and cool to 18 °C overnight.', ok:true, fb:'Exactly right! Inducing in healthy mid-log phase (OD₆₀₀ ~0.6) and cooling to 18 °C slows synthesis so the protein can fold into soluble form.'},
        {t:'The 6×His tag fell off inside the cell; switch to a different chromatography column.', ok:false, fb:'If the tag fell off, the band would shift down to 50.4 kDa, not stay at 64 kDa in the insoluble pellet.'}
      ]
    }]
  },
  {
    short:'Lysis & Clarification',
    title:'Pop Cells Open & Spin Down Debris (Lysis & Clarification)',
    tldr:'Break open the bacteria gently on ice to release soluble protein into protective buffer, then spin out the solid cell debris so only clear liquid enters your column.',
    body:`<p>Your protein is still trapped inside the harvested cell pellet. We resuspend the cells in a protective ${tutTerm('buffer','lysis buffer')}, pop them open with pulsed ultrasound (<strong>sonication on ice</strong>), and spin at high speed (<strong>30,000 × g, 45 min, 4 °C</strong>) to separate the clear ${tutTerm('sup','supernatant')} from the solid ${tutTerm('sup','pellet')}.</p>
      <div class="tut-cards">
        <div class="tut-card"><strong>Keep Protein Happy</strong><span>Buffer pH ≥ 1 unit away from ${tutTerm('pi','pI')}, 300 mM NaCl, and 1 mM <strong>TCEP</strong> reducing agent.</span></div>
        <div class="tut-card"><strong>Stop Protein-Chewing</strong><span>Work strictly on ice + add <strong>EDTA-free</strong> protease inhibitors.</span></div>
        <div class="tut-card"><strong>Chop Sticky DNA</strong><span>Add <strong>DNase I + Mg²⁺</strong> so released genomic DNA doesn’t clog the column.</span></div>
      </div>`,
    deeper:`<p><strong>Why EDTA-free inhibitors &amp; TCEP?</strong> Standard inhibitor tablets contain ${tutTerm('edta','EDTA')}, which chelates the Mg²⁺ that DNase I needs <em>and</em> strips Ni²⁺ right off your IMAC column in Step 3. Similarly, high DTT (&gt;5 mM) reduces Ni²⁺ to brown metallic Ni⁰, so 0.5–1 mM <strong>TCEP</strong> is safer for IMAC. Also distinguish <em>cell harvest</em> (~4,500 × g) from <em>clarification</em> (30,000 × g + 0.45 µm filtration to protect ÄKTA column frits).</p>`,
    lab:tutLab2,
    gold:`<strong>The #1 Golden Rule of Protein Purification</strong><span>Save a tiny 20 µL aliquot of <em>every</em> fraction—total lysate, insoluble pellet, and clarified supernatant—and never throw anything away until you see your protein on an SDS-PAGE gel!</span>`,
    warn:`<strong>What Can Go Wrong?</strong><ul><li><strong>Viscous, "snotty" lysate:</strong> Intact genomic DNA—add DNase I + 2 mM MgCl₂ or sonicate more thoroughly on ice.</li><li><strong>Foaming or warm tube during sonication:</strong> Causes instant protein denaturation; use short pulses (5 s on / 10 s off) with the tube buried in ice.</li></ul>`,
    quiz:[{
      q:'You accidentally used a protease inhibitor tablet containing 5 mM EDTA and forgot to add DNase I / MgCl₂. What two problems will hit you next?',
      opts:[
        {t:'The lysate will be viscous from uncut genomic DNA, AND the EDTA will inhibit DNase (chelated Mg²⁺) and strip Ni²⁺ off your upcoming IMAC column.', ok:true, fb:'Spot on! EDTA grabs both Mg²⁺ (needed by DNase I) and Ni²⁺ (needed on IMAC beads), making it a double trap.'},
        {t:'The supernatant will turn bright blue and the protein will cleave its own tag.', ok:false, fb:'EDTA does not cleave SUMO tags or turn lysate blue—it chelates divalent metal ions like Mg²⁺ and Ni²⁺.'},
        {t:'Nothing—EDTA makes His-tags bind even tighter to Ni²⁺ resin.', ok:false, fb:'The exact opposite! EDTA steals Ni²⁺ away from the resin so your His-tagged protein washes straight into the flow-through.'}
      ]
    }]
  },
  {
    short:'Affinity Capture (IMAC)',
    title:'Fish Out by Tag (IMAC Affinity Chromatography)',
    tldr:'Pour the clear cell lysate through metal-coated (Ni²⁺) beads that grab only your protein’s 6×His handle, wash away the other few thousand proteins, then knock your protein off into clean tubes using imidazole.',
    body:`<p>In ${tutTerm('imac','IMAC')} (e.g., a 5 mL HisTrap column), immobilized <strong>Ni²⁺ ions</strong> coordinate the six histidines on your 6×His tag. As liquid leaves the column on an ÄKTA FPLC, a UV beam measures protein absorbance at 280 nm (the blue chromatogram curve) while tubes collect fractions.</p>
      <ul>
        <li><strong>Load &amp; Low-Imidazole Wash (20 mM ${tutTerm('imidazole','imidazole')}):</strong> Nearly all of the few thousand host proteins fail to bind and pour out in the ${tutTerm('elute','flow-through')}—creating a huge UV peak (1,850 mAU). <em>That giant flow-through peak is good news!</em></li>
        <li><strong>Elution Gradient (20 → 500 mM imidazole):</strong> Rising imidazole outcompetes the 6×His tag for Ni²⁺, releasing your fusion protein cleanly into tubes <strong>A8–A10</strong>.</li>
      </ul>`,
    deeper:`<p><strong>Reading chromatograms honestly:</strong> UV peak height does <em>not</em> tell you purity or identity—a giant flow-through peak is just thousands of host proteins leaving, and imidazole itself causes a gentle upward UV baseline drift as %B rises. Always verify which tubes actually contain your 64 kDa target by SDS-PAGE! Also keep ${tutTerm('edta','EDTA')} out of IMAC buffers—EDTA is a molecular claw that strips Ni²⁺ right off the beads.</p>`,
    lab:tutLab3,
    warn:`<strong>What Can Go Wrong?</strong><ul><li><strong>Target found in the Flow-Through:</strong> Buffer contained EDTA (stripped Ni²⁺), tag is buried inside the folded protein, or column capacity was exceeded.</li><li><strong>Broad elution peak with extra bands:</strong> E. coli has natural histidine-rich proteins (like SlyD, ArnA) that bind weakly; adding a 10% B (50 mM imidazole) wash step cleans most of them out.</li></ul>`,
    quiz:[{
      q:'Your IMAC chromatogram shows a massive 1,850 mAU Flow-Through peak and a smaller 675 mAU peak at 35% B (A8–A10). A labmate panics: "We lost all our protein in the flow-through!" How do you respond?',
      opts:[
        {t:'Agree and immediately re-load the flow-through without checking.', ok:false, fb:'Hold on! Before re-running anything, remember what is actually in a cell lysate: ~90% of the total protein is E. coli host protein that SHOULD be in the flow-through.'},
        {t:'Reassure them that a huge FT peak is expected host proteins leaving, and run Lysate, FT, and A8–A10 on SDS-PAGE to confirm the 64 kDa band bound and eluted.', ok:true, fb:'Exactly right! UV A₂₈₀ measures ALL protein, not just your target. The gel confirms whether your 64 kDa band disappeared from FT and enriched in A8–A10.'},
        {t:'Add 10 mM EDTA to the sample so the protein binds tighter next time.', ok:false, fb:'Never add EDTA to an IMAC load—EDTA strips Ni²⁺ ions right off the resin!'}
      ]
    }]
  },
  {
    short:'Tag Removal & Rev. IMAC',
    title:'Snip the Tag Off & Run Reverse IMAC',
    tldr:'Cut off the His6-SUMO tag with Ulp1 protease while dialyzing out imidazole, then run a second Ni²⁺ column where your clean untagged protein walks straight into the flow-through while the tag and leftover junk stay trapped.',
    body:`<p>Why bother removing the tag? Large tags can block an active site, disturb oligomerization, or stop crystallization. We mix our IMAC pool with ${tutTerm('protease','His6-Ulp1 protease')} (1:100 w/w) and ${tutTerm('dialysis','dialyze')} overnight at 4 °C into imidazole-free buffer.</p>
      <div class="tut-callout gold"><strong>Wait—why do we KEEP the Flow-Through here when we THREW IT AWAY in Step 3?</strong><span>In Step 3, your protein wore a 6×His handle, so it stuck to Ni²⁺. Now Ulp1 has snipped that handle off! Your untagged 50.4 kDa target cannot bind Ni²⁺ and walks straight into <strong>Flow-Through tubes B2–B6</strong>. Meanwhile, the cut His6-SUMO tag (13.5 kDa), His6-Ulp1 protease (27 kDa), AND any sticky E. coli proteins that bound Ni²⁺ in Step 3 all stick to the column again and stay behind!</span></div>`,
    deeper:`<p><strong>How Ulp1 works:</strong> Unlike short-sequence proteases (TEV, thrombin) that leave a 1–3 amino acid "scar", Ulp1 recognizes the entire <strong>3D fold of SUMO</strong> and cleaves right after its C-terminal Gly-Gly motif (<code>GG↓X</code>), leaving a scarless native N-terminus (as long as X is not Proline). That is also why SUMO only works as an N-terminal tag.</p><p><strong>Why include 20 mM imidazole (4% B) in Reverse IMAC load buffer?</strong> Low imidazole prevents your cleaved target from sticking weakly via surface histidines while still letting the 6×His tag and His-Ulp1 bind tightly.</p>`,
    lab:tutLab4,
    warn:`<strong>What Can Go Wrong? (Two Opposite Failure Modes!)</strong><ul><li><strong>Cut tag &amp; His-Ulp1 leak into your Flow-Through:</strong> You forgot to dialyze out the high imidazole (~250 mM) from IMAC #1, so imidazole blocked the His-tags from binding the 2nd Ni²⁺ column.</li><li><strong>Cleaved target sticks to the column (poor FT yield):</strong> Either Ulp1 cleavage was incomplete (64 kDa fusion still has its tag), or your untagged protein has an endogenous surface His-patch (fix: include 15–20 mM imidazole in the Reverse IMAC load buffer).</li></ul>`,
    quiz:[{
      q:'You cleaved your His6-SUMO fusion overnight in the IMAC #1 elution tube WITHOUT dialyzing out the ~250 mM imidazole, then loaded it onto Reverse IMAC. Where do the cleaved target AND the His6-SUMO tag end up?',
      opts:[
        {t:'Both end up together in the Flow-Through, because high imidazole blocks the His6-SUMO tag and His6-Ulp1 from binding Ni²⁺.', ok:true, fb:'Correct! Without dialysis/desalting, 250 mM imidazole outcompetes the His-tags, so Reverse IMAC cannot trap the tag or protease.'},
        {t:'Both stick tightly to the column and elute only at 500 mM imidazole.', ok:false, fb:'High imidazole prevents binding rather than causing it—and the cleaved target has no His-tag anyway.'},
        {t:'The cleaved target binds the column while the His6-SUMO tag flows through.', ok:false, fb:'That’s backwards! High imidazole stops His-tagged species from binding, and the cleaved target lacks a His-tag.'}
      ]
    }]
  },
  {
    short:'Size Exclusion (SEC)',
    title:'Sort by Size (Size-Exclusion Chromatography, SEC)',
    tldr:'Sort native proteins by hydrodynamic size using porous beads—BIG molecules skip the pores and elute FIRST, while SMALL molecules explore every pore and elute LAST—removing clumps and exchanging into final storage buffer.',
    body:`<p>${tutTerm('sec','Size-Exclusion Chromatography (SEC)')} is the classic polishing step. Unlike IMAC, almost nothing sticks to the resin (SEC buffers carry 150–300 mM NaCl to stop weak ionic sticking). Instead, the column is packed with sponge-like porous beads:</p>
      <ul>
        <li><strong>Huge soluble aggregates</strong> are too big to enter any pore, so they take the express lane around the beads and elute first at the ${tutTerm('v0','void volume (V₀ = 8.2 mL)')}.</li>
        <li><strong>Your healthy folded target</strong> enters some pores and elutes in the middle as one sharp, symmetric (${tutTerm('monodisperse','monodisperse')}) peak at <strong>13.3 mL</strong> (pool <strong>C11–D1</strong>).</li>
        <li><strong>Tiny fragments &amp; salts</strong> explore every pore and elute last toward the total column volume (<strong>Vₜ = 24.0 mL</strong>)—meaning your protein exits completely exchanged into your final storage buffer!</li>
      </ul>`,
    deeper:`<p><strong>Checking oligomeric state with K<sub>av</sub>:</strong> Calibration standards on a Superdex 200 Increase 10/300 GL column plot partition coefficient <code>K_av = (V_e − V_0) / (V_t − V_0)</code> against <code>log₁₀(MW)</code>. Standin elutes at <strong>13.3 mL</strong>—between <strong>Conalbumin (75 kDa @ 12.28 mL)</strong> and <strong>Ovalbumin (44 kDa @ 13.74 mL)</strong>—confirming a ~50 kDa monomer. <em>Shape caveat:</em> SEC actually measures <strong>hydrodynamic (Stokes) radius</strong>, so elongated or intrinsically disordered proteins elute earlier and look larger than globular standards. Keep injection volume ≤ 2% of column volume (≤ 0.5 mL on a 24 mL column) for sharp peaks.</p>`,
    lab:tutLab5,
    warn:`<strong>What Can Go Wrong?</strong><ul><li><strong>Huge peak at V₀ (8.2–8.6 mL):</strong> Protein is aggregating—try adjusting NaCl, keeping pH away from pI, adding fresh TCEP, or concentrating less aggressively.</li><li><strong>Wide, flat-topped peak:</strong> Injected too large a sample volume (&gt;2% CV), overloading the column’s resolution.</li></ul>`,
    quiz:[{
      q:'Your 50.4 kDa protein gives a single sharp band at ~50 kDa on SDS-PAGE, but on a calibrated Superdex 200 SEC column it elutes at 11.6 mL—EARLIER than the 75 kDa Conalbumin standard (12.28 mL). What is the most likely explanation?',
      opts:[
        {t:'The protein degraded into smaller 25 kDa pieces.', ok:false, fb:'Smaller pieces enter more pores and elute LATER (higher volume, >15 mL), not earlier!'},
        {t:'It forms a native ~100 kDa homodimer (or has a very elongated shape) in solution, which SDS denatures into 50 kDa monomers on the gel.', ok:true, fb:'Excellent! SEC measures native size in solution (bigger elutes earlier), whereas SDS-PAGE unfolds complexes into individual monomers.'},
        {t:'The column ran backwards because small proteins elute first in SEC.', ok:false, fb:'Watch out for the classic trap! In SEC, BIGGER molecules elute FIRST (lower volume), and smaller ones elute later.'}
      ]
    }]
  },
  {
    short:'SDS-PAGE Gel Analysis',
    title:'See What You Have (SDS-PAGE Gel Analysis)',
    tldr:'Pull denatured proteins through a gel mesh with electricity so small proteins race to the bottom and large ones stay near the top—giving visual proof of purity, molecular weight, and tag cleavage.',
    body:`<p>Chromatograms tell you <em>when</em> UV-absorbing material left a column; ${tutTerm('sdspage','SDS-PAGE')} shows you <em>what</em> is actually inside each tube. Boiling samples with SDS detergent and reducing agent unfolds every protein into a linear chain coated with uniform negative charge, so they sort purely by monomer weight (kDa).</p>
      <div class="tut-callout"><strong>Watch Out — SEC vs. SDS-PAGE Sort in OPPOSITE Orders!</strong><span><strong>SEC (native):</strong> BIG elutes first, SMALL elutes last; keeps dimers/oligomers intact.<br><strong>SDS-PAGE (denatured):</strong> SMALL moves fastest (bottom of gel), BIG stays slow (top of gel); breaks dimers into monomers.</span></div>`,
    deeper:`<p><strong>Real-lab gel nuances:</strong> (1) Why does the 13.5 kDa free His-SUMO tag look strong on Coomassie gel (lane <code>Cleaved</code> &amp; <code>B9</code>) yet barely show up on UV A₂₈₀? Because His6-SUMO has 0 Trp and only 1 Tyr (<strong>ε₂₈₀ = 1,490 M⁻¹cm⁻¹</strong> vs. 87,780 for Standin)! (2) Don’t overload a lane—saturating the main band makes faint contaminants look smaller and artificially inflates densitometric purity. (3) Acidic tags like SUMO often migrate 2–4 kDa higher than their true sequence mass on real gels.</p>`,
    lab:tutLab6,
    warn:`<strong>What Can Go Wrong?</strong><ul><li><strong>Extra ~70 kDa band in IMAC (like lane A9):</strong> Often co-purifying E. coli chaperone <strong>DnaK</strong> (69.1 kDa) or GroEL (57.3 kDa)—usually removed by Reverse IMAC, ATP/Mg²⁺ wash, or SEC.</li><li><strong>Smearing or multiple smaller bands in final lane:</strong> Proteolytic degradation—work faster at 4 °C and verify fresh protease inhibitors were used at lysis.</li></ul>`,
    quiz:[{
      q:'On our synthetic gel, the "Cleaved" lane has bands at 50.4, 27, 13.5, and a faint 64.0 kDa. In the next lane ("B3", Reverse IMAC Flow-Through), ONLY the 50.4 kDa band remains. What were the three bands that vanished, and why did they disappear?',
      opts:[
        {t:'Cleaved His-SUMO (13.5 kDa), His-Ulp1 protease (27 kDa), and trace uncut fusion (64.0 kDa)—all three carry a 6×His tag, so they bound the 2nd Ni²⁺ column.', ok:true, fb:'Nailed it! Reading that band disappearance across lanes is the definitive proof that both cleavage and Reverse IMAC succeeded.'},
        {t:'They evaporated during dialysis overnight.', ok:false, fb:'Proteins (13.5–64 kDa) do not evaporate or pass through 10 kDa dialysis tubing—they were captured by the Ni²⁺ resin in Reverse IMAC.'},
        {t:'They were all degraded by SDS detergent before loading the gel.', ok:false, fb:'SDS denatures (unfolds) proteins, it does not digest them—and lane B9 (Reverse IMAC elution) proves all three eluted off the column!'}
      ]
    }]
  },
  {
    short:'Concentration, Yield & QC',
    title:'Measure Amount, Purity & Storage (NanoDrop & Purification Table)',
    tldr:'Measure how much pure protein you recovered using UV light (A₂₈₀), check for hidden DNA or turbidity, verify activity, and freeze single-use aliquots safely.',
    body:`<p>A NanoDrop measures UV absorbance (normalized to a <strong>1.0 cm pathlength</strong>) using just 1–2 µL of protein—always <strong>blank with the exact sample buffer</strong> first! Under the hood it uses the <strong>Beer-Lambert law</strong>: <code>c (mg/mL) = A₂₈₀ / A₂₈₀⁰·¹%</code>, where ${tutTerm('eps','A₂₈₀⁰·¹%')} comes from your sequence’s Trp and Tyr residues (for cleaved Standin: 10 Trp, 22 Tyr → <strong>ε₂₈₀ = 87,780 M⁻¹cm⁻¹</strong>, <strong>A₂₈₀⁰·¹% = 1.741</strong>).</p>
      <ul>
        <li><strong>A₂₆₀/A₂₈₀ ratio:</strong> Pure protein ≈ <strong>0.56–0.60</strong>. For Standin it takes ~8% dsDNA by mass to push it &gt;1.0, and only ~6% RNA, which absorbs more per mg (nucleic acids absorb ~20–25× more strongly per mg at 260 nm than Standin, a Trp/Tyr-rich protein; ~35 to 45× more than a typical protein with A₂₈₀⁰·¹% ≈ 1). A raised ratio tells you nucleic acid is present, not how much.</li>
        <li><strong>A₃₄₀ baseline:</strong> Should be near zero (<strong>&lt; 0.02–0.05 AU and &lt; 2% of A₂₈₀</strong>). Elevated A₃₄₀ means light scattering from aggregates.</li>
        <li><strong>Pure ≠ Active!</strong> Good QC checks three pillars: <strong>Purity</strong> (SDS-PAGE), <strong>Homogeneity</strong> (SEC), and <strong>Function</strong> (e.g., specific activity U/mg or ligand binding—included in the app’s Example Project).</li>
        <li><strong>Purification table:</strong> <em>Specific activity</em> (U/mg) is the enzyme activity units divided by the total protein mass, and <em>fold purification</em> is the specific activity of a step divided by that of the lysate.</li>
      </ul>`,
    deeper:`<p><strong>5-Second Final Storage Checklist:</strong> (1) Concentrate using an ${tutTerm('mwco','MWCO spin filter')} rated <strong>2–3× smaller</strong> than your protein (10–30 kDa MWCO for 50.4 kDa Standin—never 50 kDa!). (2) Spin briefly (17,000 × g, 5 min) to clear micro-aggregates. (3) Measure final A₂₈₀ in duplicate. (4) Divide into small single-use aliquots (avoid freeze-thaw cycles!). (5) Flash-freeze in liquid nitrogen (LN₂) and store at −80 °C.</p>`,
    lab:tutLab7,
    warn:`<strong>Watch Out for Proteins Without Trp/Tyr</strong><span>If a protein has zero Trp and few Tyr residues, A₂₈₀ is unreliable—use a colorimetric assay like <strong>Bradford</strong> or <strong>BCA</strong> instead.</span>`,
    quiz:[
      {
        q:'Your purified Standin SEC pool (1.5 mL, A₂₈₀⁰·¹% = 1.741) reads A₂₈₀ = 6.80, A₂₆₀/A₂₈₀ = 0.56, A₃₄₀ = 0.002. What are its concentration and total mass?',
        opts:[
          {t:'~3.91 mg/mL and ~5.86 mg total (pure, non-turbid sample).', ok:true, fb:'Correct! 6.80 / 1.741 = 3.91 mg/mL; 3.91 mg/mL × 1.5 mL = 5.86 mg total, with clean A₂₆₀/A₂₈₀ and flat A₃₄₀.'},
          {t:'~11.84 mg/mL and ~17.76 mg total.', ok:false, fb:'You multiplied instead of dividing! Beer-Lambert gives c = A₂₈₀ / A₂₈₀⁰·¹% = 6.80 / 1.741.'},
          {t:'~6.80 mg/mL and ~10.20 mg total.', ok:false, fb:'That assumes A₂₈₀⁰·¹% = 1.0, which overestimates concentration by 74% for a Trp/Tyr-rich protein like Standin.'}
        ]
      },
      {
        q:'Another sample reads A₂₈₀ = 2.0 AU, but its A₂₆₀/A₂₈₀ ratio is 1.35. Is the Beer-Lambert protein concentration accurate, overestimated, or underestimated?',
        opts:[
          {t:'Accurate—only proteins absorb at 280 nm.', ok:false, fb:'Nucleic acids peak at 260 nm, but they still absorb strongly at 280 nm too!'},
          {t:'Overestimated—contaminating DNA/RNA adds extra absorbance at 280 nm.', ok:true, fb:'Exactly right! Nucleic acid contamination inflates A₂₈₀, making you think you have far more protein than is really there.'},
          {t:'Underestimated—DNA blocks UV light from reaching the protein.', ok:false, fb:'Absorbances are additive in Beer-Lambert law, so extra UV-absorbing contaminants push A₂₈₀ upward.'}
        ]
      },
      {
        q:'Take the purification table above. Your enzyme assay gives 1,156 U in the clarified lysate (94.00 mg total protein, 12.3 U/mg) and 754 U in the final SEC pool (5.86 mg, 128.7 U/mg). What is the fold purification of the SEC pool?',
        opts:[
          {t:'~0.65-fold: 754 U ÷ 1,156 U, so the purification made the sample worse.', ok:false, fb:'That ratio of total units is the yield (65% of the activity recovered), not the fold purification. Fold purification compares specific activity (U/mg), which rose from 12.3 to 128.7 U/mg.'},
          {t:'~16-fold: 94.00 mg ÷ 5.86 mg, because that much protein was removed.', ok:false, fb:'Losing protein mass alone does not prove enrichment, because you can throw away your target too. Only the activity per mg shows how much the target was enriched: 128.7 ÷ 12.3 ≈ 10.5-fold.'},
          {t:'~10.5-fold: 128.7 U/mg ÷ 12.3 U/mg.', ok:true, fb:'Correct! Fold purification = specific activity of the step ÷ specific activity of the lysate = 128.7 ÷ 12.3 ≈ 10.5-fold. Keeping 65% of the units while U/mg rises 10.5-fold is the usual purity vs. yield trade-off.'}
        ]
      }
    ]
  }
];

function tutOpenGlossary(focusKey){
  const m = $('#tutGlossaryModal'), list = $('#tutGlossList'), inp = $('#tutGlossSearch');
  if (!m || !list) return;
  const draw = q => {
    const f = String(q || '').trim().toLowerCase();
    const rows = TUT_GLOSSARY.filter(g => !f || g.t.toLowerCase().includes(f) || g.d.toLowerCase().includes(f) || g.k.toLowerCase().includes(f));
    list.innerHTML = rows.length
      ? rows.map(g => `<div class="tut-gloss-item${g.k === focusKey ? ' is-hi' : ''}" data-gk="${g.k}"><dt>${g.t}</dt><dd>${g.d}</dd></div>`).join('')
      : '<p class="hint">No matching glossary terms.</p>';
  };
  if (inp) { inp.value = ''; inp.oninput = () => draw(inp.value); }
  draw('');
  if (!m.open) m.showModal();
  if (focusKey) { const el = list.querySelector(`[data-gk="${focusKey}"]`); if (el) el.scrollIntoView({block:'center'}); }
}

/* each module's bridge into the real app (#2469): the step of the synthetic example project that does this job for real data */
const TUT_APP = [
  {step: 'figure', t: 'The step timeline on the left records each stage of a prep, and <strong>Figure and methods</strong> draws the whole purification as one figure with a written summary and Methods text.'},
  {step: 'construct', t: 'The <strong>Construct</strong> step reads GenBank and plasmid files (.gb, .gbk, .ape, .dna) or a protein FASTA and works out the tagged protein’s mass and ε₂₈₀. The <strong>Expression</strong> step logs OD₆₀₀ growth readings typed in or imported as CSV or TSV.'},
  {step: 'lysis', t: 'The <strong>Lysis</strong> step records the lysis method, buffer, additives and clarification spin, and writes them into the Methods text.'},
  {run: /^IMAC$/i, t: 'The <strong>ÄKTA run chart</strong> and <strong>peak integration</strong> read CSV, TSV and UNICORN 7 .zip exports, shade the fractions you pooled and report the pool’s mass.'},
  {step: 'cleave', t: 'The <strong>protease cleavage</strong> step records the protease, ratio and dialysis, and its gel lanes estimate how much tag was removed. The reverse IMAC run follows it in the timeline.'},
  {run: /size exclusion/i, t: 'The <strong>SEC run chart</strong> and <strong>SEC calibration</strong> fit your column’s standards (Kav against log MW) to give the apparent mass of each peak, from CSV, TSV or UNICORN 7 .zip exports.'},
  {run: /^IMAC$/i, gel: true, t: 'The <strong>gel tools</strong> read PNG, JPEG and TIFF gel photos, crop to the lanes, calibrate band sizes from the ladder and measure band purity by densitometry.'},
  {step: 'final', t: 'The <strong>NanoDrop</strong> tools read NanoDrop CSV, TSV and TXT exports, and the <strong>Final sample</strong> step turns concentration and volume into the yield.'}
];
/* Modules 5 and 8 also hand off to Virtual Bench Trainer (#2670), where the student runs the His6-SUMO-Standin cleavage
   and reverse-IMAC decisions on a simulated sample without touching saved tutorial progress or Bench projects. */
const TUT_PRACTICE = {
  4: 'Want hands-on practice with cleavage and reverse IMAC? Step into <strong>Virtual Bench Trainer</strong> to run simulated <strong>His6-SUMO-Standin</strong> decisions, check A₂₈₀ and SDS-PAGE, and diagnose recovery.',
  7: 'Ready to put all eight modules into practice? Step into <strong>Virtual Bench Trainer</strong> to run a simulated <strong>His6-SUMO-Standin</strong> purification and record your decisions.'
};
/* #2560: one example project for the whole tutorial, not one per bridge click. The project's id is remembered in
   tutState, so a second click reopens it; a new one is made only when none is remembered or the remembered one is gone
   (deleted, or a store that lists nothing). Older saved progress simply has no exPid and gets one on the first click. */
async function tutExampleProject(){
  const pid = tutState.exPid;
  if (pid) { const list = await storeList().catch(() => []); if (list.some(x => x && x.id === pid)) { await openStoredProject(pid); return; } }
  await openExampleProject(made => { if (made !== tutState.exPid) { tutState.exPid = made; tutSaveState(); } });
}
function tutOpenInApp(i){
  const a = TUT_APP[i]; if (!a) return;
  tutExampleProject().then(() => {
    const r = a.run ? runs.find(x => x && a.run.test(x.stepName || '')) : null, k = r ? 'run:' + r.id : a.step;
    if (k && stepList().some(s => s.k === k)) selectStep(k);
    const g = a.gel && gels[gels.length - 1]; if (g) selectFig(g.id);
  }).catch(e => toast('Could not open the example project: ' + (e && e.message || e)));
}
/* #2555: a mini-lab's result goes to the one live region tutLive() owns as well as to the visible .tut-lab-out box, so a
   screen-reader user hears what the sighted user reads. Called from the labs' event handlers and not from their draw
   functions, so opening a module announces the module and not a lab the student has not touched yet. */
function tutSay(x){ const lv = tutLive(); if (!lv || !x) return;
  /* innerText, not textContent: a result box may hold a <br>, and textContent would run the two sentences together */
  lv.textContent = (typeof x === 'string' ? x : (x.innerText || x.textContent || '')).replace(/\s+/g, ' ').trim(); }
/* screen readers hear only the feedback sentence, not the whole re-drawn module (#2469) */
function tutLive(){
  let el = $('#tutLive'); const st = $('#tutStage');
  if (!el && st && st.parentNode) { el = document.createElement('div'); el.id = 'tutLive'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.style.cssText = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;clip-path:inset(50%);white-space:nowrap'; st.parentNode.insertBefore(el, st.nextSibling); }
  return el;
}
function tutDoneSync(idx){
  const allOk = TUT_MODS[idx].quiz.every((q, k) => { const p = tutState.ans[`${idx}:${k}`]; return p != null && q.opts[p] && q.opts[p].ok; });
  tutState.done = (tutState.done || []).filter(d => d !== idx); if (allOk) tutState.done.push(idx);
}

/* #2564: the "scroll →" hint belongs on the lab wrappers that really overflow, and nothing in CSS can measure that: a
   viewport width is a guess about the content, which is how #2558 came to hint a table that fits and hide one that does not.
   So the overflow is measured here, after each module is drawn and on every resize, and the wrapper is marked .tut-over. The
   stylesheet's scroll-driven animation still fades the hint while the wrapper is scrolled where that is supported. */
function tutMarkOver(){
  document.querySelectorAll('#tutorial .tut-svg-wrap, #tutorial .tut-table-wrap').forEach(w => {
    w.classList.toggle('tut-over', w.scrollWidth - w.clientWidth > 1);
  });
}
addEventListener('resize', tutMarkOver);

function renderTutorial(modIdx){
  if (typeof modIdx === 'number' && modIdx >= 0 && modIdx < TUT_MODS.length) { tutState.idx = modIdx; tutSaveState(); }
  const idx = Math.max(0, Math.min(TUT_MODS.length - 1, tutState.idx || 0));
  tutState.idx = idx;
  const doneSet = new Set(tutState.done || []);
  const pct = Math.round((doneSet.size / TUT_MODS.length) * 100);
  if ($('#tutProgText')) $('#tutProgText').textContent = `${doneSet.size} / ${TUT_MODS.length} completed`;
  if ($('#tutProgFill')) $('#tutProgFill').style.width = `${pct}%`;
  /* #2570: which module carries the fill-in exercise is read off the lab that draws it, never written here as a number */
  const exIdx = TUT_MODS.findIndex(x => x.lab && x.lab.exercise), ex = exIdx === idx ? TUT_MODS[idx].lab.exercise : null;
  const exDone = !!ex && !!ex.solved();
  const nav = $('#tutList');
  if (nav) {
    /* the exercise marker is its own cell, so the completion tick keeps its column and its meaning: a tick is a finished
       quiz, the pencil only says this entry has something to fill in */
    nav.innerHTML = TUT_MODS.map((m, i) => `<li><button type="button" class="tut-nav-btn" data-mod="${i}" aria-current="${i === idx ? 'step' : 'false'}"><span class="tut-nav-num">${i + 1}</span><span>${m.short}</span>${i === exIdx ? '<span class="tut-nav-task" role="img" aria-label="Has an exercise to fill in" title="Has an exercise to fill in">✎</span>' : '<span class="tut-nav-task" aria-hidden="true"></span>'}<span class="tut-nav-chk" aria-label="${doneSet.has(i) ? 'Completed' : ''}">${doneSet.has(i) ? '✓' : ''}</span></button></li>`).join('');
  }
  const m = TUT_MODS[idx], stage = $('#tutStage');
  if (!stage) return;
  stage.removeAttribute('aria-live');
  const live = tutLive(); if (live && live.dataset.mod !== String(idx)) { live.textContent = ''; live.dataset.mod = String(idx); }
  const quizHtml = m.quiz.map((q, qi) => {
    const key = `${idx}:${qi}`, picked = tutState.ans[key];
    const opts = q.opts.map((o, oi) => {
      const cls = picked === oi ? (o.ok ? ' is-right' : ' is-wrong') : '';
      return `<button type="button" class="tut-opt${cls}" data-qi="${qi}" data-oi="${oi}">${o.t}</button>`;
    }).join('');
    const fb = picked != null && q.opts[picked]
      ? `<div class="tut-fb ${q.opts[picked].ok ? 'ok' : 'bad'}">${q.opts[picked].fb}</div><div><button type="button" class="btn quiet" data-retry="${qi}">Try again</button></div>` : '';
    return `<div class="tut-q"><p class="tut-q-text">${qi + 1}. ${q.q}</p><div class="tut-opts">${opts}</div>${fb}</div>`;
  }).join('');
  stage.innerHTML = `
    <div><p class="tut-mod-kicker">Module ${idx + 1} of ${TUT_MODS.length}</p><h3 class="tut-mod-title">${m.title}</h3></div>
    <div class="tut-tldr"><strong>Main Point</strong>${m.tldr}</div>
    ${ex ? `<div class="tut-cta tut-task${exDone ? ' is-done' : ''}" id="tutTaskCta"><p><span class="tut-task-tag">${exDone ? ex.doneTag : ex.tag}</span>${exDone ? ex.done : ex.todo}</p><button type="button" class="btn${exDone ? '' : ' primary'}" id="tutTaskGo" data-tut-task="1">${exDone ? ex.back : ex.go}</button></div>` : ''}
    <div class="tut-body">${m.body}</div>
    ${m.deeper ? `<details class="tut-deeper"><summary>Go deeper (optional biochemistry details)</summary>${m.deeper}</details>` : ''}
    <section class="tut-lab" id="tutLabHost" aria-label="Interactive synthetic mini-lab"></section>
    ${TUT_APP[idx] ? `<div class="tut-cta tut-bridge"><p>${TUT_APP[idx].t}</p><button type="button" class="btn" data-tut-app="${idx}">Open this in the app →</button></div>` : ''}
    ${m.gold ? `<div class="tut-callout gold">${m.gold}</div>` : ''}
    <div class="tut-callout">${m.warn}</div>
    <section class="tut-quiz" aria-label="Quick Check"><h3>Quick Check</h3>${quizHtml}</section>${TUT_PRACTICE[idx] ? `<div class="tut-cta tut-practice"><p>${TUT_PRACTICE[idx]}</p><button type="button" class="btn primary" data-tut-practice="${idx}" style="max-width:100%;white-space:normal">Practice this in Virtual Bench Trainer →</button></div>` : ''}`;
  const labHost = stage.querySelector('#tutLabHost');
  if (labHost && typeof m.lab === 'function') m.lab(labHost);
  /* once now, and once more after the frame the web font lands in, since a wider font can push a table past its wrapper */
  tutMarkOver(); requestAnimationFrame(tutMarkOver);
  if ($('#tutPrev')) $('#tutPrev').disabled = idx === 0;
  if ($('#tutNext')) { $('#tutNext').disabled = idx === TUT_MODS.length - 1; $('#tutNext').textContent = idx === TUT_MODS.length - 1 ? 'Finished ✓' : 'Next →'; }
  if ($('#tutStepCount')) $('#tutStepCount').textContent = `Module ${idx + 1} / ${TUT_MODS.length}`;
}

{
  const list = $('#tutList'), stage = $('#tutStage'), prev = $('#tutPrev'), next = $('#tutNext'), gBtn = $('#tutGlossaryBtn'), gClose = $('#tutGlossClose'), rBtn = $('#tutResetBtn');
  if (list) list.addEventListener('click', e => { const b = e.target.closest('button[data-mod]'); if (!b) return; renderTutorial(+b.dataset.mod); window.scrollTo(0, 0); });
  if (prev) prev.addEventListener('click', () => { if (tutState.idx > 0) { renderTutorial(tutState.idx - 1); window.scrollTo(0, 0); } });
  if (next) next.addEventListener('click', () => { if (tutState.idx < TUT_MODS.length - 1) { renderTutorial(tutState.idx + 1); window.scrollTo(0, 0); } });
  if (gBtn) gBtn.addEventListener('click', () => tutOpenGlossary());
  if (gClose) gClose.addEventListener('click', () => { const m = $('#tutGlossaryModal'); if (m && m.open) m.close(); });
  if (rBtn) rBtn.addEventListener('click', () => { if (!confirm('Clear all tutorial progress and answers?')) return; tutState = {idx: 0, done: [], ans: {}, fold: {}, exPid: ''}; tutSaveState(); renderTutorial(0); toast('Tutorial progress reset.'); });
  if (stage) stage.addEventListener('click', e => {
    const t = e.target.closest('button.tut-term[data-term]');
    if (t) { tutOpenGlossary(t.dataset.term); return; }
    const tk = e.target.closest('button[data-tut-task]');
    if (tk) { tutGoExercise(); return; }
    const ap = e.target.closest('button[data-tut-app]');
    if (ap) { tutOpenInApp(+ap.dataset.tutApp); return; }
    const pr = e.target.closest('button[data-tut-practice]');
    if (pr) { tutSaveState(); showPractice(); return; }
    const idx = tutState.idx, rt = e.target.closest('button[data-retry]');
    if (rt) { const qi = +rt.dataset.retry; delete tutState.ans[`${idx}:${qi}`]; tutDoneSync(idx); tutSaveState(); renderTutorial(idx);
      const lv = tutLive(); if (lv) lv.textContent = `Question ${qi + 1} cleared. Choose an answer.`;
      const f = stage.querySelector(`button.tut-opt[data-qi="${qi}"]`); if (f) f.focus({preventScroll: true}); return; }
    const o = e.target.closest('button.tut-opt[data-qi]');
    if (!o) return;
    const qi = +o.dataset.qi, oi = +o.dataset.oi, op = TUT_MODS[idx].quiz[qi].opts[oi];
    tutState.ans[`${idx}:${qi}`] = oi;
    tutDoneSync(idx);
    tutSaveState();
    renderTutorial(idx);
    const f = stage.querySelector(`button.tut-opt[data-qi="${qi}"][data-oi="${oi}"]`), fb = f && f.closest('.tut-q').querySelector('.tut-fb'), lv = tutLive();
    if (lv) lv.textContent = `${op.ok ? 'Correct.' : 'Not quite.'} ${fb ? fb.textContent.trim() : ''}`;
    if (f) f.focus({preventScroll: true});
  });
}
