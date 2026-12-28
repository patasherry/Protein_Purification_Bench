/* ---------- upstream steps: construct, expression and lysis, drawn before the first column ---------- */
/* Construct and Primer schemas scaffolded for cloning lineage and downstream purification linking (Issue #1304) */
const CONSTRUCT_SCHEMA = {
  id: '', name: '', target: '', insertName: '', sourceOrganism: '', templateType: '', templateId: '',
  insertSeq: '', vectorName: '', backbone: '', vectorSeq: '', promoter: 'T7', tag: '', cleavageSite: '',
  fusionPartner: '', resist: '', ori: '', method: '', expectedLength: null, orientation: 'fwd',
  readingFrame: 1, sequenceMap: null, notes: '', parentConstructId: null, derivedConstructIds: [],
  primers: [], clones: [], selectedCloneId: null,
  cMethod: 'plasmid', cEnz: '', cOverlap: '', cRecomb: '', cDetails: { digest: {}, overlap: {}, recomb: {} }
};
function makeConstruct(p){
  const id = p && p.id != null && String(p.id).trim() !== '' ? p.id : nextUid('c');
  return Object.assign({}, CONSTRUCT_SCHEMA, {
    id,
    derivedConstructIds: [],
    primers: [],
    clones: []
  }, p && typeof p === 'object' ? p : {}, {id});
}
const PRIMER_SCHEMA = {
  id: '', name: '', orientation: 'fwd', seq: '', bindingSeq: '', addedSeq5: '', feature: '',
  tm: null, gc: null, expectedAmplicon: null, constructId: '', vendor: '', grade: 'desalt',
  stockConc: '', workingConc: '', notes: ''
};
function makePrimer(p){
  const id = p && p.id != null && String(p.id).trim() !== '' ? p.id : nextUid('pr');
  return Object.assign({}, PRIMER_SCHEMA, {id}, p && typeof p === 'object' ? p : {}, {id});
}
/* screened colonies (Issue #1305): failed and unused clones stay as provenance; selectedCloneId names the one that entered expression, or null */
const CLONE_STATUS = {pending: 'Not checked', verified: 'Verified', failed: 'Failed', unselected: 'Not used'}, cloneSt = s => Object.prototype.hasOwnProperty.call(CLONE_STATUS, s) ? s : 'pending';
function canonClones(pr){
  const seen = new Set();
  pr.clones = (Array.isArray(pr.clones) ? pr.clones : []).filter(c => c && typeof c === 'object' && !Array.isArray(c)).map(c => ({id: String(c.id == null ? '' : c.id), name: String(c.name == null ? '' : c.name), status: cloneSt(c.status), stock: String(c.stock == null ? '' : c.stock)})).filter(c => c.id && !seen.has(c.id) && seen.add(c.id));
  const s = pr.clones.find(c => c.id === String(pr.selectedCloneId));
  pr.selectedCloneId = pr.selectedCloneId != null && s && s.status !== 'failed' ? s.id : null;
  return pr;
}
const selClone = () => (prep.clones || []).find(c => c.id === prep.selectedCloneId && c.status !== 'failed') || null;
const OD_MARKERS = [['inoculation', 'Inoculation'], ['induction', 'Induction'], ['temp_shift', 'Temp. shift'], ['sampling', 'Sampling'], ['harvest', 'Harvest']];
function normOdMarker(v){ const s = String(v == null ? '' : v).trim().toLowerCase(); return !s ? '' : /^inoc/.test(s) ? 'inoculation' : /^induc/.test(s) ? 'induction' : /temp|shift/.test(s) ? 'temp_shift' : /^sampl/.test(s) ? 'sampling' : /^harv/.test(s) ? 'harvest' : ''; }
function odBlankNum(b){
  if (b == null || typeof b === 'boolean' || typeof b === 'object') return null;
  const raw = String(b).trim();
  if (!raw || !/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(raw)) return null;
  const n = Number(raw.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}
function calcGrowthOd(rawOd, dilution, blank, subBlank){
  if (rawOd == null || !isFinite(+rawOd)) return null;
  const dil = dilution == null || !isFinite(+dilution) || +dilution <= 0 ? 1 : +dilution;
  const b = subBlank ? odBlankNum(blank) : null;
  return +(((+rawOd) - (b != null ? b : 0)) * dil).toFixed(6);
}
function rowCorrectedOd(r, subBlank){
  const raw = r.rawOd, dil = r.dilution == null || !isFinite(+r.dilution) || +r.dilution <= 0 ? 1 : +r.dilution;
  const fc = r.fileCorrectedOd != null && isFinite(+r.fileCorrectedOd) ? +r.fileCorrectedOd : null;
  if (raw == null || !isFinite(+raw)) return fc != null ? +fc.toFixed(6) : null;
  const b = subBlank ? odBlankNum(r.blank) : null;
  if (b != null) return +(((+raw) - b) * dil).toFixed(6);
  if (fc != null) return +fc.toFixed(6);
  return +((+raw) * dil).toFixed(6);
}
function normalizeGrowthRow(r, idx, subBlank){
  const o = r && typeof r === 'object' && !Array.isArray(r) ? r : {};
  const strIn = v => v == null || typeof v === 'object' || typeof v === 'boolean' ? '' : String(v);
  const id = String(o.id != null && typeof o.id !== 'object' && typeof o.id !== 'boolean' && String(o.id).trim() !== '' ? o.id : ('gr' + (idx + 1) + '_' + Date.now().toString(36)));
  const timestamp = strIn(o.timestamp != null ? o.timestamp : o.time);
  const isNumIn = v => v !== '' && v != null && typeof v !== 'boolean' && typeof v !== 'object' && isFinite(+v);
  const elRaw = !isNumIn(o.elapsed) ? null : +o.elapsed;
  const dilRaw = o.dilution !== undefined ? o.dilution : o.dil;
  const dilution = !isNumIn(dilRaw) || +dilRaw <= 0 ? 1 : +dilRaw;
  const rawIn = !isNumIn(o.rawOd) ? null : +o.rawOd;
  const fileCorrectedOd = !isNumIn(o.fileCorrectedOd) ? null : +(+o.fileCorrectedOd).toFixed(6);
  const corrIn = o.correctedOd !== undefined ? o.correctedOd : o.od;
  const corrFb = !isNumIn(corrIn) ? null : +corrIn;
  const rawOd = rawIn;
  const effFileCorr = fileCorrectedOd != null ? fileCorrectedOd : (rawIn == null && corrFb != null ? +corrFb.toFixed(6) : null);
  const blank = strIn(o.blank);
  const correctedOd = rowCorrectedOd({rawOd, dilution, blank, fileCorrectedOd: effFileCorr}, !!subBlank);
  const sp = o.spec && typeof o.spec === 'object' && Array.isArray(o.spec.wl) && Array.isArray(o.spec.ab) && o.spec.wl.length >= 2 && o.spec.wl.length === o.spec.ab.length
    ? {wl: o.spec.wl.map(Number).filter(isFinite), ab: o.spec.ab.map(Number).filter(isFinite)} : null;
  const spec = sp && sp.wl.length >= 2 && sp.wl.length === sp.ab.length ? sp : null;
  const marker = normOdMarker(strIn(o.marker));
  return {id, timestamp, elapsed: elRaw, cultureId: strIn(o.cultureId), rawOd, dilution, correctedOd, fileCorrectedOd: effFileCorr, blank, instrument: strIn(o.instrument), operator: strIn(o.operator), marker, harvestLink: marker === 'harvest' || o.harvestLink === true || o.harvestLink === 'true' || o.harvestLink === 1, notes: strIn(o.notes), spec};
}
function canonGrowth(pr){
  if (!pr || typeof pr !== 'object') return pr;
  pr.growthSubBlank = pr.growthSubBlank === true || pr.growthSubBlank === 'true' || pr.growthSubBlank === 1;
  const raw = Array.isArray(pr.growth) ? pr.growth : Array.isArray(pr.odReadings) ? pr.odReadings : [];
  const seen = new Set();
  pr.growth = raw.filter(x => x && typeof x === 'object' && !Array.isArray(x)).map((x, i) => { const r = normalizeGrowthRow(x, i, pr.growthSubBlank); if (seen.has(r.id)) r.id = r.id + '_' + (i + 1); seen.add(r.id); return r; });
  return pr;
}
const PREP_DEF = {on: true, construct: true, transform: false, expr: true, lysis: true, finPanel: false, structPanel: false, structPos: 'end', structWfW: 1, name: '', backbone: '', promoter: 'T7', resist: '', strain: '', medium: '', cultureL: '', od: '', inducer: '', temp: '', time: '', pellet: '', lysMethod: '', lysBuffer: '', clarify: '', lysVol: '', lysLanes: false, indKind: 'IPTG', gb: null,
  cleave: false, cleaveAfter: '', protease: '', ratio: '', protBy: '', protVol: '', protVolU: '', protConc: '', protConcU: '', protAmt: '', protAmtU: '', clvTemp: '', clvTime: '', dialBuffer: '', mwco: '', dialVol: '', dialChanges: '', store: '',
  trPlasmid: '', trMethod: '', trSel: '', trCol: '', trStock: '', clones: [], selectedCloneId: null, exStarter: '', exHarvest: '', exStore: '', lysAdd: '', lysSet: '', finConc: '', finVol: '', finRatio: '', finBuffer: '', qcPurity: '', qcMass: '', qcActivity: '', btw: {}, manual: [], skip: {}, stepMeta: {}, wfOff: {}, wfW: {}, growth: [],
  constructs: [], primers: [], parentConstructId: null, derivedConstructIds: [],
  cMethod: 'plasmid', cEnz: '', cOverlap: '', cRecomb: '', cDetails: { digest: {}, overlap: {}, recomb: {} },
  /* the cloning workflow (#1402). includeCloning is deliberately not here: CL() sets it, so a project saved before it existed is migrated from its records */
  cloning: {type: '', tpl: '', stages: [], ext: {src: '', ver: '', note: ''}}, growthSubBlank: false};
let prep = JSON.parse(JSON.stringify(PREP_DEF));
const PREP_LANE = ['expr', 'lysis', 'cleave'], PREP_NAME = {construct: 'Construct', transform: 'Transformation', expr: 'Expression', lysis: 'Lysis', cleave: 'Dialysis and cleavage', final: 'Final sample', struct: 'Protein structure'}, prepObj = {};
const hasTxt = v => String(v == null ? '' : v).trim() !== '';
const TR_KEYS = ['trPlasmid', 'trMethod', 'trSel', 'trCol', 'trStock'], EXPR_KEYS = ['strain', 'medium', 'cultureL', 'od', 'inducer', 'temp', 'time', 'pellet', 'exStarter', 'exHarvest', 'exStore'], LYS_KEYS = ['lysMethod', 'lysBuffer', 'clarify', 'lysVol', 'lysAdd', 'lysSet'], FIN_KEYS = ['finConc', 'finVol', 'finRatio', 'finBuffer', 'store', 'qcPurity', 'qcMass', 'qcActivity'];
/* the steps before the first column, as stand-ins for runs so the workflow lays them out the same way */
const skipped = k => !!(prep.skip && prep.skip[k]);
/* the upstream steps that can be skipped (left out of the figure and methods, nothing deleted); Construct joined them in #2125 */
const SKIPPABLE = ['construct', 'transform', 'expr', 'lysis'];
/* a dragged upstream panel's offset (SVG units), kept in prep.wfOff[k] */
const wfPos = k => { const o = (prep.wfOff || {})[k] || {}; return {wfDx: numOr(o.dx, 0), wfDy: numOr(o.dy, 0)}; };
const hasWfStruct = () => !!(struct && Array.isArray(struct.chains) && struct.chains.length && prep.structPanel);
function structPanelObj(){ const o = prepObj.wfstruct || (prepObj.wfstruct = {id: 'wfstruct', prep: 'struct', gelOff: {}, fracs: [], integ: []});
  const nm = hasTxt((prep.titles || {}).struct) ? prep.titles.struct.trim() : PREP_NAME.struct;
  return Object.assign(o, {name: nm, stepName: nm, inWf: true, shade: '', note: '', wfW: numOr(prep.structWfW, 1), gelZ: 1}, wfPos('struct')); }
function prepSteps(){
  const stStart = hasWfStruct() && prep.structPos === 'start' ? [structPanelObj()] : [];
  if (!prep.on) return stStart;
  const lanes = id => gels.some(g => lanesFor(g, id).length), ks = [];
  /* with only a protein sequence, nothing is added until the user enters a plasmid, conditions, or expression lanes */
  const engaged = !!prep.gb || hasTxt(prep.name) || hasTxt(prep.backbone) || TR_KEYS.concat(EXPR_KEYS, LYS_KEYS).some(k => hasTxt(prep[k])) || lanes('expr') || lanes('lysis');
  if (prep.construct && !skipped('construct') && engaged && (prep.gb || cleanSeq(opt.protSeq))) ks.push('construct');
  if (prep.transform && !skipped('transform') && (TR_KEYS.some(k => hasTxt(prep[k])) || hasTxt(prep.strain) || !!(prep.stepMeta && prep.stepMeta.transform && prep.stepMeta.transform.date))) ks.push('transform');
  if (prep.expr && !skipped('expr') && (EXPR_KEYS.some(k => hasTxt(prep[k])) || lanes('expr'))) ks.push('expr');
  if (prep.lysis && !skipped('lysis') && (LYS_KEYS.some(k => hasTxt(prep[k])) || lanes('lysis'))) ks.push('lysis');
  return stStart.concat(ks.map((k, i) => { const o = prepObj[k] || (prepObj[k] = {id: k, prep: k, gelOff: {}, fracs: [], integ: []}), nx = ks[i + 1] || 'run'; prep.offs = prep.offs || {}; o.gelOff = prep.offs[k] || (prep.offs[k] = {});
    const note = k === 'construct' ? (nx === 'transform' || nx === 'expr' ? 'Transform' : '') : k === 'transform' ? 'Inoculate' : k === 'expr' ? (nx === 'lysis' ? 'Harvest' : 'Harvest and lyse') : 'Lysate';
    const nm = hasTxt((prep.titles || {})[k]) ? prep.titles[k].trim() : k === 'expr' && exprQuant().solLanes ? 'Expression and solubility' : PREP_NAME[k];
    const defW = k === 'construct' ? 1.1 : k === 'expr' ? 1 : 0.85;
    return Object.assign(o, {name: nm, stepName: nm, inWf: true, shade: '', note, wfW: numOr((prep.wfW || {})[k], defW), gelZ: 1}, wfPos(k)); }));
}
/* the dialysis and protease step sits between two columns: after the run it follows (the tagged IMAC by default) */
function cleaveRunId(){ const wf = runs.filter(r => r.inWf); if (wf.some(r => r.id === prep.cleaveAfter)) return prep.cleaveAfter;
  const t = wf.find(isImacRun); return (t || wf[0] || {}).id || ''; }
function cleaveStep(){
  if (!prep.cleave) return null; const o = prepObj.cleave || (prepObj.cleave = {id: 'cleave', prep: 'cleave', gelOff: {}, fracs: [], integ: []}); prep.offs = prep.offs || {}; o.gelOff = prep.offs.cleave || (prep.offs.cleave = {});
  const pr = cleaveProtease(), defNm = pr ? `${pr} cleavage` : 'Protease cleavage', nm = hasTxt((prep.titles || {}).cleave) ? prep.titles.cleave.trim() : defNm;
  return Object.assign(o, {name: nm, stepName: nm, inWf: true, shade: '', note: 'Dialysate', wfW: numOr((prep.wfW || {}).cleave, 1.2), gelZ: 1}, wfPos('cleave'));
}
function cleaveProtease(){ const t = String(prep.protease || '').trim(); if (t) return t; const m = (prep.gb || cleanSeq(opt.protSeq)) ? constructModel() : null, k = m && m.cut ? m.cut.k : (/sumo/i.test(opt.tagPreset || '') ? 'sumo' : '');
  return ({sumo: 'Ulp1', tev: 'TEV', '3c': '3C', thrombin: 'thrombin', ek: 'enterokinase', xa: 'factor Xa'})[k] || ''; }
/* the run list with the cleavage step in its place */
function wfList(){ let list = runs.filter(r => r.inWf); const c = cleaveStep();
  if (c) { const i = list.findIndex(r => r.id === cleaveRunId()); if (i >= 0) list = list.slice(0, i + 1).concat([c], list.slice(i + 1)); }
  /* steps without a chromatogram sit after the step they follow, or before the first column */
  let head = 0, pend = manSteps();
  for (let guard = 0; pend.length && guard < 60; guard++) { const next = [];
    pend.forEach(m => { if (!m.after) { list.splice(head++, 0, manObj(m)); return; } const i = list.findIndex(x => x.id === m.after); if (i < 0) next.push(m); else list.splice(i + 1, 0, manObj(m)); });
    if (next.length === pend.length) { next.forEach(m => list.push(manObj(m))); break; } pend = next; }
  return list; }
const finHasPlot = () => ndSamples.some(s => s.stage === 'final' && s.spec && !s.hide) || assays.some(a => a && a.stepId === 'final' && (!a.display || a.display.visible !== false) && a.display && a.display.placement === 'panel');
function finObj(){ const o = prepObj.final || (prepObj.final = {id: 'final', prep: 'final', gelOff: {}, fracs: [], integ: []});
  const nm = hasTxt((prep.titles || {}).final) ? prep.titles.final.trim() : PREP_NAME.final;
  return Object.assign(o, {name: nm, stepName: nm, inWf: true, shade: '', note: '', wfW: numOr((prep.wfW || {}).final, 0.9), gelZ: 1}, wfPos('final')); }
const assayHasRows = a => !!(a && ((Array.isArray(a.entries) && a.entries.length) || (Array.isArray(a.replicates) && a.replicates.length) || (Array.isArray(a.kinetics && a.kinetics.points) && a.kinetics.points.length)));
const isWfAssayPanel = (a, hasSteps) => !!(a && (!a.display || a.display.visible !== false) && (hasSteps ? (a.display && a.display.placement === 'panel') : (PROJ && assayHasRows(a) && ((a.display && a.display.placement === 'panel') || a.mode === 'kinetics' || a.mode === 'profile' || a.mode === 'standard' || !a.runId || !runs.some(r => r.id === a.runId)))));
/* the workflow figure's panels: the steps, plus a Concentrated and NanoDrop panel after each column that has one */
function wfFigListRaw(){ const L = wfList(), out = [];
  L.forEach(x => { out.push(x); if (prep.on && prep.btw && !x.prep && prep.btw[x.id]) out.push(ncObj(x)); });
  if (prep.on && prep.finPanel && FIN_KEYS.some(k => hasTxt(prep[k])) && !finHasPlot()) out.push(finObj());
  const hasSteps = out.length > 0;
  assays.forEach(a => { if (isWfAssayPanel(a, hasSteps)) out.push(assayPanelObj(a)); });
  if (hasWfStruct() && prep.structPos !== 'start') out.push(structPanelObj());
  return out; }
/* branches: a step may come from an earlier step (wfFrom, with a note wfFromNote); with none set, each step follows the one before, as always */
const wfFromOf = r => !r ? '' : r.prep === 'manual' ? String((r.man || {}).wfFrom || '') : r.prep === 'ndconc' ? String(((prep.btw || {})[r.run && r.run.id] || {}).wfFrom || '') : r.prep ? '' : String(r.wfFrom || '');
const wfFromNoteOf = r => !r ? '' : String((r.prep === 'manual' ? (r.man || {}).wfFromNote : r.prep === 'ndconc' ? ((prep.btw || {})[r.run && r.run.id] || {}).wfFromNote : r.prep ? '' : r.wfFromNote) || '').trim();
/* the index each step comes from: its wfFrom when that step is earlier in the list, otherwise the step before (skipping side-branched manual steps) */
function wfParents(L){ const aux = x => !!(x && (x.prep === 'assay' || x.prep === 'struct')); return L.map((r, i) => { if (aux(r)) return -1; const f = wfFromOf(r); let j = f ? L.findIndex(x => String(x.id) === String(f)) : -1; if (j < 0 && /^nc:/.test(f)) j = L.findIndex(x => String(x.id) === f.slice(3)); if (j >= 0 && j < i) return j; let p = i - 1; while (p >= 0 && ((L[p].prep === 'manual' && wfFromOf(L[p])) || aux(L[p]))) p--; return p; }); }
/* paths from the starting material to each branch end */
function wfBranches(L0){
  const L = L0 || wfList(); if (!L.length) return []; if (!L.some(r => wfFromOf(r))) return [L];
  const par = wfParents(L), isParent = new Set(par.filter(p => p >= 0)), leaves = [];
  L.forEach((r, i) => { if (!isParent.has(i)) leaves.push(i); });
  if (leaves.length <= 1) return [L];
  return leaves.map(leafIdx => {
    const path = []; let cur = leafIdx; const seen = new Set();
    while (cur >= 0 && !seen.has(cur)) { seen.add(cur); path.unshift(L[cur]); cur = par[cur]; }
    return path;
  });
}
/* with branches, each step is followed by its own branch, so a branch is drawn in one piece */
function wfFigList(){ const L = wfFigListRaw(); if (!L.some(r => wfFromOf(r))) return L;
  const par = wfParents(L), kids = L.map(() => []); par.forEach((q, i) => { if (q >= 0) kids[q].push(i); });
  const out = [], walk = i => { out.push(L[i]); kids[i].forEach(walk); }; walk(0);
  L.forEach(x => { if (!out.includes(x)) out.push(x); }); return out; }
function assayPanelObj(a){ const id = 'assay:' + a.id, o = prepObj[id] || (prepObj[id] = {id, prep: 'assay', gelOff: {}, fracs: [], integ: []});
  const nm = String(a.name || '').trim() || 'Activity assay';
  return Object.assign(o, {name: nm, stepName: nm, inWf: true, shade: '', note: '', wfW: numOr(a.wfW, 1), gelZ: 1, assay: a, wfDx: numOr(a.wfDx, 0), wfDy: numOr(a.wfDy, 0)}); }
function ncObj(r){ const id = 'nc:' + r.id, o = prepObj[id] || (prepObj[id] = {id, prep: 'ndconc', gelOff: {}, fracs: [], integ: []}), b = prep.btw[r.id] || {};
  const nm = hasTxt(b.title) ? b.title.trim() : ({dil: 'Diluted', exch: 'Buffer exchanged', filt: 'Filtered', hold: 'Held overnight'})[b.how] || 'Concentrated';
  return Object.assign(o, {name: nm, stepName: nm, inWf: true, shade: '', note: String(b.arrow || '').trim(), wfW: numOr(b.wfW, 0.85), gelZ: 1, run: r, wfDx: numOr(b.wfDx, 0), wfDy: numOr(b.wfDy, 0)}); }
/* what a Concentrated panel says: the NanoDrop mean, the volume and the mg */
function ncLines(r){ const p = poolRows(r), ms = poolMeas(r), b = (prep.btw || {})[r.id] || {}, out = [], v = numOr(b.vOut, 0), u = runVolUnit(r);
  const c = ms.c ?? (ms.nd && ms.nd.m), mg = p ? (p.measured && p.src === 'btw' ? p.mg : null) : (btwMg(r) || {}).mg;
  if ((ms.src === 'btw' || ms.nd) && c != null) out.push(`${fmt(c, 2)}${ms.nd && ms.nd.sd != null ? ` ± ${fmt(ms.nd.sd, 2)}` : ''} mg/mL`);
  if (v > 0) out.push(`${fmtAuto(v)} ${u}${mg != null ? `, ${sig2(mg)} mg` : ''}`);
  const mw = String(b.mwco || '').trim().replace(/(?:\s*kda)+$/i, '').trim(), dv = [String(b.device || '').trim(), mw ? `${mw} kDa` : ''].filter(Boolean).join(', '); if (dv) out.push({t: dv, c: '#555555'});
  return out; }
/* a purification step with no chromatogram: a gravity or batch column, a precipitation, a dialysis, a concentration, anything else */
const MAN_KINDS = {column: 'Column without a chromatogram', batch: 'Batch binding', precip: 'Precipitation', dialysis: 'Dialysis or buffer exchange', conc: 'Concentration', other: 'Other step'};
const MAN_NAME = {column: 'Gravity column', batch: 'Batch binding', precip: 'Precipitation', dialysis: 'Dialysis', conc: 'Concentration', other: 'Other step'};
function manDefName(m){ return m && m.kind === 'dialysis' && DESALT_DEV.test(String(m.resin || '').trim()) ? 'Buffer exchange' : (m && MAN_NAME[m.kind]) || 'Other step'; }
const manSteps = () => prep.on && Array.isArray(prep.manual) ? prep.manual.filter(m => m && m.id) : [];
const isManId = id => typeof id === 'string' && /^m\d+$/.test(id) && manSteps().some(m => m.id === id);
function manObj(m){ const o = prepObj[m.id] || (prepObj[m.id] = {id: m.id, prep: 'manual', gelOff: {}, fracs: [], integ: []}); prep.offs = prep.offs || {}; o.gelOff = prep.offs[m.id] || (prep.offs[m.id] = {});
  const nm = String(m.name || '').trim() || manDefName(m);
  return Object.assign(o, {name: nm, stepName: nm, inWf: true, shade: '', note: String(m.arrow || '').trim(), wfW: numOr(m.wfW, 1), gelZ: numOr(m.gelZ, 1), man: m, wfDx: numOr(m.wfDx, 0), wfDy: numOr(m.wfDy, 0)}); }
function manMg(m){ const c = numOr(m.conc, null), v = numOr(m.vol, null); return c !== null && v !== null && c >= 0 && v >= 0 ? c*v : null; }
function manLines(m){ const t = x => String(x == null ? '' : x).trim(), out = [], c = numOr(m.conc, null), v = numOr(m.vol, null);
  if (t(m.resin)) out.push(t(m.resin)); if (t(m.buffer)) out.push(t(m.buffer)); if (t(m.wash) && (m.kind === 'column' || m.kind === 'batch')) out.push('Wash: ' + t(m.wash)); if (t(m.elution)) out.push(t(m.elution));
  if (v != null || c != null) out.push([v != null ? `${fmtAuto(v)} mL` : '', c != null ? `${fmtAuto(c)} mg/mL` : '', c != null && v != null ? `${sig2(c*v)} mg` : ''].filter(Boolean).join(', '));
  if (t(m.note)) out.push({t: t(m.note), c: '#555555'}); return out; }
/* the amount loaded on the next column: the last measured amount after this step and before the next column, the share loaded when only part of it was */
function loadedAfter(r){ const wf = wfList(), i = wf.indexOf(r); let mg = r && r.id ? (btwMg(r) || {}).mg || null : null; if (mg) mg *= btwSplit(btwOf(r) || (prep.btw || {})[r.id]).f;
  for (let j = i + 1; i >= 0 && j < wf.length && wf[j].prep; j++) if (wf[j].prep === 'manual') { const a = manMg(wf[j].man); if (a !== null) mg = a; }
  return mg; }
/* cleavage gel lanes: before and after the protease */
const CLV_PRE = /^([-−–]\s?(ulp1?|sumo( protease)?|tev|3c|thrombin|protease|enz(yme)?)\b.*|uncut|uncleaved|before( \w+)?|pre[\s-]?(cleavage|dialysis)|t ?0|0 ?h)$/i,
  CLV_POST = /^([+]\s?(ulp1?|sumo( protease)?|tev|3c|thrombin|protease|enz(yme)?)\b.*|cut|cleaved|after( \w+)?|post[\s-]?(cleavage|dialysis)|dialy[sz]ed|o\/?n|overnight|\d+ ?h)$/i;
/* expression gel lanes (U, I, S, P, time points) go with Expression; lysate, pellet and clarified lanes go with Lysis when asked */
const EXP_U = /^(u|ui|un|uninduced|non[\s-]?induced|pre|pre[\s-]?ind(uction|uced)?|t ?0|0 ?h|[-−–]\s?iptg|no iptg)$/i,
  EXP_I = /^(i|ind|induced|post|post[\s-]?ind(uction|uced)?|[+]\s?iptg|\d+(\.\d+)? ?(h|hr|hrs|hours?)|o\/?n|overnight)$/i,
  EXP_X = /^(s|sol|soluble|p|insol|insoluble|wcl|whole[\s-]?cell|tc|total|t|sup|pel|pellet|supernatant|lys|lysate)$/i,
  LYS_X = /^(lys|lysate|crude|crude lysate|clarified|clarified lysate|cleared|cleared lysate|cl|sup|supernatant|soluble|pellet|pel|insoluble|debris)$/i;
function prepAuto(g){
  const labs = gelLabels(g).map(l => String(l || '').trim()), key = labs.join('|') + (prep.on ? 1 : 0) + (prep.lysLanes ? 1 : 0) + (prep.lysis ? 1 : 0) + (prep.cleave ? 1 : 0);
  if (g._prepA && g._prepA.key === key) return g._prepA.map; const map = labs.map(() => null);
  /* a gel with a lane before and a lane after the protease (−Ulp1 / +Ulp1, uncut / cut) is the cleavage gel */
  const named = l => /ulp|sumo|tev|3c|thrombin|protease|enz|cut|cleav|dialy|before|after/i.test(l);
  if (prep.cleave && labs.some(l => CLV_PRE.test(l)) && labs.some(l => CLV_POST.test(l)) && labs.some(l => (CLV_PRE.test(l) || CLV_POST.test(l)) && named(l)) && !(labs.some(l => EXP_U.test(l) && !CLV_PRE.test(l)) && labs.some(l => /^(i|ind|induced)$/i.test(l)))) {
    labs.forEach((l, i) => { if (CLV_PRE.test(l) || CLV_POST.test(l) || /^(s|sol|soluble|p|insol|insoluble)$/i.test(l)) map[i] = 'cleave'; }); g._prepA = {key, map}; return map; }
  if (prep.on) { const expG = labs.some(l => EXP_U.test(l)) && labs.some(l => EXP_I.test(l));
    labs.forEach((l, i) => { if (expG && (EXP_U.test(l) || EXP_I.test(l) || EXP_X.test(l))) map[i] = 'expr'; else if (prep.lysLanes && prep.lysis && LYS_X.test(l)) map[i] = 'lysis'; }); }
  g._prepA = {key, map}; return map;
}
const PREP_OPT = () => (prep.on ? '<option value="expr">Expression</option><option value="lysis">Lysis</option>' : '') + manSteps().map(m => `<option value="${esc(m.id)}">${esc(manObj(m).name)}</option>`).join('') + (prep.cleave ? '<option value="cleave">Dialysis and cleavage</option>' : '');

/* expression level (target band as a share of the induced lane) and solubility (soluble vs insoluble band) from the expression gel */
const EXP_S = /^(s|sol|soluble|sup|supernatant)$/i, EXP_P = /^(p|insol|insoluble|pel|pellet)$/i;
/* how much was cut: in the after lane, cleaved protein against the remaining fusion, in moles */
function cleaveQuant(){
  const F = protForms(); let out = null;
  gels.forEach(g => { if (out) return; const cp = cleavePlan(g), mC = F[1] ? F[0].mass/1000 : cp ? cp.P : 0, mT = F[1] ? F[1].mass/1000 : cp ? cp.P + cp.T : 0; if (!(mC > 0 && mT > 0)) return;
    const idx = lanesFor(g, 'cleave'); if (!idx.length || !calib(g)) return; const labs = gelLabels(g), ln = gelBands(g), sat = gelSaturatedIdx(g);
    const post = idx.filter(i => CLV_POST.test(String(labs[i] || '').trim())).pop(); if (post == null || sat.has(post)) return;
    const bs = ln[post] ? ln[post].bands : [], sumo = /sumo/i.test(opt.tagPreset || ''), dist = (b, kda, app) => b.mw != null ? Math.min(Math.abs(Math.log(b.mw/kda)), app ? Math.abs(Math.log(b.mw/app)) : Infinity) : Infinity;
    let c = 0, t = 0; bs.forEach(b => { const tg = tagOf(g, post, b); if (tg) { if (tg.kind === 'target') c += b.area; else if (tg.kind === 'tagged') t += b.area; } else { const dC = dist(b, mC), dT = dist(b, mT, sumo ? mT + 4 : 0); if (dC < Math.log(1.06) && dC <= dT) c += b.area; else if (dT < Math.log(1.06)) t += b.area; } });
    if (t + c <= 0) return; out = {pct: molarCleavagePct(c, t, mC, mT), lane: String(labs[post]).trim()}; });
  return out; }
function exprQuant(){
  const out = {level: null, sol: null, solLanes: false, legend: []};
  const F = protForms(), m = F[1] || F[0]; const kda = m ? m.mass/1000 : numOr(opt.protKda, 0); 
  gels.forEach(g => { const idx = lanesFor(g, 'expr'); if (!idx.length) return; const labs = gelLabels(g), ln = gelBands(g), sat = gelSaturatedIdx(g);
    const at = i => { const L = ln[i]; if (!L || !kda || sat.has(i)) return null; const bs = L.bands.filter(b => b.mw != null && Math.abs(b.mw/kda - 1) <= 0.08); return bs.length ? {pct: bs.reduce((t, b) => t + b.pct, 0), area: bs.reduce((t, b) => t + b.area, 0)} : {pct: 0, area: 0}; };
    const lab = i => String(labs[i] || '').trim();
    const iI = idx.filter(i => EXP_I.test(lab(i))).pop(), iS = idx.find(i => EXP_S.test(lab(i))), iP = idx.find(i => EXP_P.test(lab(i)));
    if (iS != null || iP != null) out.solLanes = true;
    if (iI != null && out.level == null && calib(g)) { const a = at(iI); if (a && a.pct > 0) out.level = {pct: a.pct, lane: lab(iI)}; }
    if (iS != null && iP != null && out.sol == null && calib(g)) { const a = at(iS), b = at(iP); if (a && b) { const ldS = laneLoadInfo(g, iS), ldP = laneLoadInfo(g, iP), volNorm = !!(ldS.scaleTotal && ldP.scaleTotal), sVal = volNorm ? a.area * ldS.scaleTotal : a.area, pVal = volNorm ? b.area * ldP.scaleTotal : b.area; if (sVal + pVal > 0) out.sol = {pct: 100 * sVal / (sVal + pVal), s: lab(iS), p: lab(iP), volNorm}; } }
    const L = {u: 'uninduced', ui: 'uninduced', i: 'induced', s: 'soluble', p: 'insoluble', t: 'total', tc: 'total cell', wcl: 'whole cell lysate', m: 'marker'};
    idx.forEach(i => { const k = lab(i).toLowerCase(); if (L[k] && !out.legend.some(x => x[0] === lab(i))) out.legend.push([lab(i), L[k]]); }); });
  return out;
}

