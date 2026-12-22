(function(){
"use strict";
/* Content Security Policy for the stand-alone page (#1817). It limits where page script can send data or load images from,
   so injected markup cannot ship projects to an outside server with fetch or an image beacon. It does not limit which
   scripts run, so fonts and the on-demand TIFF libraries load as before. A page hosted with window.claude keeps its host's
   own policy, because the host's code and endpoints are not ours to list. Update connect-src with any new network use. */
if (!(window.claude && typeof window.claude.use === 'function')) { try { const m = document.createElement('meta'); m.httpEquiv = 'Content-Security-Policy';
  m.content = "connect-src 'self' blob: data: https://files.rcsb.org; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'none'";
  document.head.appendChild(m); } catch (e) {} }
const $ = s => document.querySelector(s);
const DEF = {npSkip:[], npClone:false, pdbCode:'', protSeq:'', protSrc:'', tagSeq:'', tagPos:'N', mode:'overlay', stack:60, flip:false, xmin:'', xmax:'', ymin:'', ymax:'',
  baseline:'none', smooth:0, normalize:false,
  showPeaks:true, peakRot:false, peakDec:2, prom:5, peakColor:'trace', peakMax:8,
  xlabel:'Retention time (min)', ylabel:'Absorbance (mAU)', showY:true, frame:false, ticksOut:true,
  scalebar:false, sbValue:'', sbUnit:'mAU', legend:'inside', dashTraces:false,
  runPad:15, sec:'grad', fracFmt:'full', fracEvery:0, phases:false, runTitle:false, bandSens:5, gelAutoCrop:true, bandLabels:'none', purBase:'lane', tagTol:2, tagShow:true, purRow:false, known: null, knownTol:6, knownMin:5, cleaveDetect:false, tagPreset:'', tagKda:'', protKda:'', knownShow:'arrows', knownOn:false, knownCount:false,
  /* ndA340Warn: 0.1 AU turbidity threshold (Thermo Scientific NanoDrop User Guide / Technical Bulletin T042; A340 > 0.1 indicates scattering from aggregates/particles) */
  secStds:false, targetName:'', taggedName:'', targetArrow:false, tagCounts:true, gelPos:'below', gelAlign:'center', gelScale:100, laneMark:'fill', gelView:'focus', ndNorm:'raw', ndFrom:240, ndCorr:true, ndFig:'conc', ndA340Warn:0.1, gelSpan:2.5, gelFocusKda:'', gelGap:0, gelSide:60, runGel:true, connectors:true, linkFrom:'axis', laneColors:true, laneAlpha:0.55,
  rxlabel:'Volume (mL)', rylabel:'Absorbance (mAU)', y2grad:'Buffer B (%)', y2cond:'Conductivity (mS/cm)',
  secCals: null, secMono:'', secAutoMono:true, secLabel:'mw', secMarks:'void', ovPeakText:'x', ovSecCal:'', ovIntBase:'drop',
  intMethod:'gauss', poolStyle:'band', poolColor:'#E69F00', poolAlpha:0.3, intBase:'line', intLabel:'num', intProm:5, intFill:true, eps:'', extinction:'', epsMode:'auto', cysOx:false, path:2,
  wfLayout:'row', wfYield:false, runCond:'short', wfTitle:'step', wfFit:true, noGelSlot:false, wfW:7.2, wfH:2.2, wfPad:'', wfGelH:1.3, wfLetters:true, wfGels:true, wfGelFull:false, wfFull:false, wfArrows:true, gelFrame:true, ladder:'biorad',
  zoomMode:false, zoomInset:false, zoomInsetPos:'tr', zoomInsetSize:0.4, zoomInsetW:0, zoomInsetH:0, zoomInsetX:null, zoomInsetY:null, zoomWinA:'', zoomWinB:'',
  preset:'single', w:3.5, h:2.6, fs:8, lw:0.75, font:'Arial', palette:'okabe', bg:true, dpi:600, uiTheme:'auto', panelW:368, panelHidden:false, qcPassport:false, tidy16:false};
const RANGE = ['xmin','xmax','ymin','ymax','zoomWinA','zoomWinB'];
/* Native E. coli proteins commonly co-purified by IMAC (Bolanos-Garcia & Davies 2006, Table 1), DnaK, and common purification additives.
   Sizes are calculated masses in kDa; "app" is an apparent SDS-PAGE size where a protein is known to run off its mass. */
/* ctx: where a match is believable. ecoli = lysate, IMAC and earlier lanes; post = after the tag is cut; any = everywhere */
const KNOWN_DEFAULT = [
  {name:'ArnA', kda:74.3, kind:'contam', on:true, ctx:'ecoli', src:'E. coli IMAC'},
  {name:'DnaK', kda:69.1, kind:'contam', on:true, ctx:'ecoli', src:'E. coli chaperone'},
  {name:'GlmS', kda:66.9, kind:'contam', on:true, ctx:'ecoli', src:'E. coli IMAC'},
  {name:'GroEL', kda:57.3, kind:'contam', on:true, ctx:'ecoli', src:'E. coli IMAC'},
  {name:'G6PD', kda:55.7, kind:'contam', on:false, ctx:'ecoli', src:'E. coli IMAC'},
  {name:'GlgA', kda:52.8, kind:'contam', on:false, ctx:'ecoli', src:'E. coli IMAC'},
  {name:'SucB', kda:44.0, kind:'contam', on:false, ctx:'ecoli', src:'E. coli IMAC'},
  {name:'ArgE', kda:42.3, kind:'contam', on:false, ctx:'ecoli', src:'E. coli IMAC'},
  {name:'CAT', kda:25.7, kind:'contam', on:false, ctx:'ecoli', src:'E. coli IMAC (only with CmR plasmids, e.g. pLysS)'},
  {name:'Can (YadF)', kda:25.1, kind:'contam', on:true, ctx:'ecoli', src:'E. coli IMAC'},
  {name:'Crp', kda:23.6, kind:'contam', on:false, ctx:'ecoli', src:'E. coli IMAC'},
  {name:'YodA', kda:22.3, kind:'contam', on:false, ctx:'ecoli', src:'E. coli IMAC'},
  {name:'SlyD', kda:20.9, app:25, kind:'contam', on:true, ctx:'ecoli', src:'E. coli IMAC (often runs near 25 kDa)'},
  {name:'SodC', kda:15.7, kind:'contam', on:false, ctx:'ecoli', src:'E. coli IMAC (mature form)'},
  {name:'Fur', kda:16.8, kind:'contam', on:false, ctx:'ecoli', src:'E. coli IMAC'},
  {name:'Hfq', kda:11.2, kind:'contam', on:true, ctx:'ecoli', src:'E. coli IMAC'},
  {name:'S15', kda:10.3, kind:'contam', on:false, ctx:'ecoli', src:'E. coli IMAC'},
  {name:'His-Ulp1', kda:27, kind:'contam', on:true, ctx:'post', src:'SUMO protease (approximate)'},
  {name:'His-SUMO tag', kda:13, app:19, kind:'contam', on:true, ctx:'post', src:'cleaved tag, runs near 19 kDa'},
  {name:'Lysozyme', kda:14.3, kind:'contam', on:false, ctx:'ecoli', src:'lysis additive (only if you added it)'},
  {name:'DNase I', kda:31, kind:'contam', on:false, ctx:'ecoli', src:'lysis additive'},
  {name:'His-TEV', kda:27, kind:'contam', on:false, ctx:'post', src:'TEV protease (approximate)'},
  {name:'BSA', kda:66.4, kind:'contam', on:false, ctx:'any', src:'carrier / standard'}];
DEF.known = KNOWN_DEFAULT.map(k => Object.assign({}, k));
const PRESETS = {single:{w:3.5,h:2.6,fs:8,lw:0.75}, onehalf:{w:5,h:3.2,fs:8,lw:0.75}, double:{w:7,h:3.4,fs:8,lw:0.75},
  slide:{w:9,h:5,fs:16,lw:1.5}, poster:{w:12,h:7,fs:24,lw:2.25},
  /* journal-specific widths (#2063): Nature 89 / 183 mm with 5-7 pt text; Cell 85 / 114 / 174 mm; ACS 3.25 / 7 in. The generic presets above are kept */
  nature1:{w:3.5,h:2.6,fs:7,lw:0.5}, nature2:{w:7.2,h:3.4,fs:7,lw:0.5}, cell1:{w:3.35,h:2.5,fs:7,lw:0.5}, cell15:{w:4.49,h:3,fs:7,lw:0.5}, cell2:{w:6.85,h:3.4,fs:7,lw:0.5},
  acs1:{w:3.25,h:2.4,fs:7,lw:0.5}, acs2:{w:7,h:3.4,fs:7,lw:0.5}};
const FONTS = {Arial:"Arial, Helvetica, sans-serif", Helvetica:"Helvetica, Arial, sans-serif",
  Calibri:"Calibri, Carlito, Arial, sans-serif", Times:"'Times New Roman', Times, serif"};
const PAL = {okabe:['#1a1a1a','#D55E00','#0072B2','#009E73','#CC79A7','#E69F00','#56B4E9'],
  gray:['#000000','#5a5a5a','#8f8f8f','#2e2e2e','#737373','#b0b0b0']};
const RUN_COLORS = {uv:'#0072B2', uv260:'#CC79A7', grad:'#009E73', cond:'#D55E00', shade:'#e9e9e9', frac:'#444444', phase:'#8a8a8a', link:'#9a9a9a'};
const LADDERS = {
  biorad:{name:'Bio-Rad Precision Plus', v:'250, 150, 100, 75, 50, 37, 25, 20, 15, 10', ref: [75, 50, 25]},
  prplus:{name:'Thermo PageRuler Plus Prestained', v:'250, 130, 100, 70, 55, 35, 25, 15, 10', ref: [70, 25]},
  prpre:{name:'Thermo PageRuler Prestained', v:'180, 130, 100, 70, 55, 40, 35, 25, 15, 10'},
  prun:{name:'Thermo PageRuler Unstained', v:'200, 150, 120, 100, 85, 70, 60, 50, 40, 30, 25, 20, 15, 10'},
  neb:{name:'NEB Color Prestained Broad Range', v:'245, 190, 135, 100, 80, 58, 46, 32, 25, 22, 17, 11'},
  custom:{name:'Custom (type values below)', v:''}};
$('#g-preset').innerHTML = Object.entries(LADDERS).map(([k,v]) => `<option value="${k}">${v.name}</option>`).join('');

const LEGACY_QUICK_SEED = [
  {id: 'leg-lys-kmg', k: 'lysis', n: 'Sonication, HEPES/KCl/Mg buffer', set: {lysMethod: 'Sonication', lysBuffer: '60 mM HEPES pH 7.6, 50 mM NaCl, 50 mM KCl, 10 mM MgCl2, 0.5 mM TCEP', lysAdd: 'EDTA-free protease inhibitor (1 tablet per 2 L of culture), benzonase (1 µL per L of culture) and 2 mg/mL lysozyme', lysSet: '75% amplitude, 30 s on, 30 s off, 3 min total, on ice', clarify: '10,000 × g, 30 min, 4 °C'}},
  {id: 'leg-clv-kmg', k: 'cleave', n: 'Ulp1 into HEPES/KCl/Mg buffer, overnight', set: {protease: 'Ulp1', dialBuffer: '60 mM HEPES pH 7.6, 50 mM NaCl, 50 mM KCl, 10 mM MgCl2, 0.5 mM TCEP', clvTemp: '4', clvTime: '16'}},
  {id: 'leg-run-kmg', k: 'run', n: 'HisTrap FF 1 mL, ÄKTA go, HEPES/KCl/Mg', set: {mCol: 'HisTrap FF 1 mL', mCV: '1', mFlow: '1', mFrac: '1', mInst: 'ÄKTA go', mBufA: '60 mM HEPES pH 7.6, 300 mM NaCl, 50 mM KCl, 10 mM MgCl2, 25 mM imidazole, 0.1 mM TCEP', mBufB: '60 mM HEPES pH 7.6, 50 mM NaCl, 50 mM KCl, 10 mM MgCl2, 250 mM imidazole'}},
  {id: 'leg-run-start', k: 'run', n: 'HisTrap 5 mL, ÄKTA start, 5 mL/min', set: {mCol: 'HisTrap FF 5 mL', mCV: '5', mFlow: '5', mBufA: '50 mM HEPES pH 7.6, 350 mM NaCl, 0.5 mM TCEP, 10 mM imidazole', mBufB: '50 mM HEPES pH 7.6, 350 mM NaCl, 0.5 mM TCEP, 300 mM imidazole', mWash: '25 mL of buffer A, then 25 mL of 6.7% B (30 mM imidazole)', mGrad: 'a step to 100% B (25 mL)', mFrac: '5', mInst: 'ÄKTA start'}},
  {id: 'leg-man-kmg', k: 'man', n: 'Dialysis, HEPES/KCl/Mg, 10% glycerol', set: {kind: 'dialysis', name: 'Dialysis', resin: 'dialysis cassette', buffer: '50 mM HEPES pH 7.6, 50 mM NaCl, 50 mM KCl, 10 mM MgCl2, 0.5 mM TCEP, 10% glycerol', elution: 'overnight at 4 °C'}},
  {id: 'leg-man-ulp1', k: 'man', n: 'Dialysis, Ulp1 storage buffer', set: {kind: 'dialysis', name: 'Dialysis', resin: 'dialysis tubing, at least 100× the eluate volume', buffer: '50 mM HEPES pH 8.0, 200 mM NaCl, 10 mM EDTA, 0.5 mM TCEP, 20% glycerol', elution: 'overnight at 4 °C'}},
  {id: 'leg-fin-kmg', k: 'final', n: 'Store in HEPES/KCl/Mg, 10% glycerol', set: {finBuffer: '50 mM HEPES pH 7.6, 50 mM NaCl, 50 mM KCl, 10 mM MgCl2, 0.5 mM TCEP, 10% glycerol'}},
  {id: 'leg-fin-ulp1', k: 'final', n: 'Store in the Ulp1 storage buffer', set: {finBuffer: '50 mM HEPES pH 8.0, 200 mM NaCl, 10 mM EDTA, 0.5 mM TCEP, 20% glycerol'}}];
let opt = Object.assign({}, DEF), savedOpt = null;
try { const s = JSON.parse(localStorage.getItem('hplc-fig-opt') || 'null'); if (s && typeof s === 'object' && !Array.isArray(s)) { Object.assign(opt, s); savedOpt = s; } } catch(e) {}
opt.xmin = opt.xmax = opt.ymin = opt.ymax = '';
/* the tidier defaults reach settings saved before them once. tidy15: a sequence is untagged unless a tag is chosen, but settings and projects saved under the old His-SUMO default keep it; tidy16: legacy lab presets move to myQuick only for pre-tidy16 browser localStorage */
const tidyOpt = (s, proj) => { if (!opt.tidy13) { if (!(proj && s && s.wfYield)) opt.wfYield = false; if (!(proj && s && s.secStds)) opt.secStds = false; opt.tidy13 = true; } if (!opt.tidy14) { if (!(proj && s && s.noGelSlot)) opt.noGelSlot = false; if (!(proj && s && s.wfGelH != null && s.wfGelH !== '') && numOr(opt.wfGelH, 1.8) === 1.8) opt.wfGelH = 1.3; opt.tidy14 = true; } if (!opt.tidy15) { if (s && !('tagPreset' in s)) opt.tagPreset = 'sumo'; opt.tidy15 = true; } if (s && s === savedOpt && !opt.tidy16) { const del = new Set(Array.isArray(opt.myQuickDel) ? opt.myQuickDel : []), curQ = Array.isArray(opt.myQuick) ? opt.myQuick.slice() : []; LEGACY_QUICK_SEED.forEach(q => { if (!del.has(q.id) && !curQ.some(x => x.id === q.id || (x.k === q.k && x.n === q.n))) curQ.push({id: q.id, k: q.k, n: q.n, set: Object.assign({}, q.set)}); }); opt.myQuick = curQ; opt.tidy16 = true; try { localStorage.setItem('hplc-fig-opt', JSON.stringify(opt)); } catch(e) {} } else if (!opt.tidy16) { opt.tidy16 = true; } if (!(numOr(opt.path, 0) > 0)) opt.path = DEF.path; }; tidyOpt(savedOpt);
/* known proteins and SEC calibrations from saved settings or a project file: drop entries that are not objects, and built-in proteins take their current sizes and notes */
const findKnownDef = k => k && KNOWN_DEFAULT.find(x => x.name === k.name && (!k.kind || k.kind === x.kind || (x.kind === 'contam' && k.kind === 'contaminant')));
function tidyKnown(L){ L = Array.isArray(L) ? L.filter(k => k && typeof k === 'object' && !Array.isArray(k)) : []; L.forEach(k => { const d = findKnownDef(k); if (d) { k.kind = d.kind; k.kda = d.kda; k.ctx = d.ctx; k.src = d.src; k.on = 'on' in k ? !!k.on : d.on; if (d.app != null) k.app = d.app; else delete k.app; } }); return L; }
function mergeKnown(mine, theirs){ const cl = L => Array.isArray(L) ? L.map(k => k && typeof k === 'object' && !Array.isArray(k) ? Object.assign({}, k) : k) : [], mk = tidyKnown(Array.isArray(mine) ? cl(mine) : KNOWN_DEFAULT.map(k => Object.assign({}, k))), pk = tidyKnown(cl(theirs)), same = (a, b) => a.name === b.name && +a.kda === +b.kda && (a.kind || 'contam') === (b.kind || 'contam'), out = [], push = k => { if (!out.some(x => same(x, k))) out.push(k); }; mk.forEach(m => { const p = pk.find(x => same(x, m)); push(p || m); }); pk.forEach(push); KNOWN_DEFAULT.forEach(d => { if (!out.some(x => x.name === d.name && x.kind === d.kind)) out.push(Object.assign({}, d)); }); return out; }
function tidyLists(){ opt.known = Array.isArray(opt.known) ? tidyKnown(opt.known) : KNOWN_DEFAULT.map(k => Object.assign({}, k)); secCals(); }
tidyLists();
function applyUiTheme(){ const v = opt && opt.uiTheme; if (v === 'light' || v === 'dark') document.documentElement.dataset.theme = v; else delete document.documentElement.dataset.theme; }
function saveOpt(){ try { localStorage.setItem('hplc-fig-opt', JSON.stringify(opt)); } catch(e) {} }
applyUiTheme();

let wfSel = null, wfSelKey = '', gelMovedAt = 0;
const undoStack = [], redoStack = [];
/* redo (#2173): an undo entry's now() keeps the state it is about to replace, as a function that puts it back. A redo entry is only
   good for the work it was made in, which is told by the prep object: opening other work replaces it */
function doUndo(){ const u = undoStack.pop(); if (!u) return; const fn = u.now && u.now(); u.fn(); if (fn) redoStack.push({label: u.label, fn, u, ctx: prep}); else redoStack.length = 0; syncUndo(); toast('Undid ' + u.label); }
function doRedo(){ const r = redoStack.pop(); if (!r || r.ctx !== prep) { redoStack.length = 0; syncUndo(); return; } r.u.at = 0; undoStack.push(r.u); r.fn(); syncUndo(); toast('Redid ' + r.label); }
function syncUndo(){ if (redoStack.length && redoStack[redoStack.length - 1].ctx !== prep) redoStack.length = 0; [['#undoBtn', undoStack, 'Undo', 'Ctrl+Z'], ['#redoBtn', redoStack, 'Redo', 'Ctrl+Y']].forEach(([id, st, w, k]) => { const b = $(id), t = st[st.length - 1]; b.disabled = !t; b.title = t ? `${w} ${t.label} (${k})` : `Nothing to ${w.toLowerCase()}`; }); }
const isFormFocus = el => !!(el && el.closest && (el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]') || el.isContentEditable));
function pushUndo(entry){
  if (!entry || typeof entry.fn !== 'function') return;
  redoStack.length = 0;
  const now = Date.now(), top = undoStack[undoStack.length - 1];
  if (entry.key && top && top.key === entry.key && now - (top.at || 0) < 1200) { top.at = now; return; }
  if (undoStack.length >= 25) undoStack.shift();
  undoStack.push({label: entry.label || 'change', fn: entry.fn, now: entry.now, key: entry.key || '', bandSnap: entry.bandSnap || '', at: now});
  syncUndo();
}
let rawFiles = [];
let traces = [], runs = [], gels = [], uid = 1, G = null, cur = 'overlay', marking = null, tagMode = '', srcDiag = {}, customTagSeq = opt.tagPreset === 'custom' ? (opt.tagSeq || '') : '';

