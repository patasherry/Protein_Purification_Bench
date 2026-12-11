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
/* the workflow figure's panels: the steps, plus a Concentrated and NanoDrop panel after each column that has one */
function wfFigListRaw(){ const L = wfList(), out = [];
  L.forEach(x => { out.push(x); if (prep.on && prep.btw && !x.prep && prep.btw[x.id]) out.push(ncObj(x)); });
  if (prep.on && prep.finPanel && FIN_KEYS.some(k => hasTxt(prep[k])) && !finHasPlot()) out.push(finObj());
  if (out.length) assays.forEach(a => { if (a && (!a.display || a.display.visible !== false) && a.display && a.display.placement === 'panel') out.push(assayPanelObj(a)); });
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
  if (ms.src === 'btw' || ms.nd) out.push(`${fmt(ms.c || (ms.nd && ms.nd.m), 2)}${ms.nd && ms.nd.sd != null ? ` ± ${fmt(ms.nd.sd, 2)}` : ''} mg/mL`);
  if (v > 0) out.push(`${fmtAuto(v)} ${u}${p && p.measured && p.src === 'btw' ? `, ${sig2(p.mg)} mg` : ''}`);
  const dv = [String(b.device || '').trim(), String(b.mwco || '').trim() ? `${String(b.mwco).trim()} kDa` : ''].filter(Boolean).join(', '); if (dv) out.push({t: dv, c: '#555555'});
  return out; }
/* a purification step with no chromatogram: a gravity or batch column, a precipitation, a dialysis, a concentration, anything else */
const MAN_KINDS = {column: 'Column without a chromatogram', batch: 'Batch binding', precip: 'Precipitation', dialysis: 'Dialysis or buffer exchange', conc: 'Concentration', other: 'Other step'};
const MAN_NAME = {column: 'Gravity column', batch: 'Batch binding', precip: 'Precipitation', dialysis: 'Dialysis', conc: 'Concentration', other: 'Other step'};
const manSteps = () => prep.on && Array.isArray(prep.manual) ? prep.manual.filter(m => m && m.id) : [];
const isManId = id => typeof id === 'string' && /^m\d+$/.test(id) && manSteps().some(m => m.id === id);
function manObj(m){ const o = prepObj[m.id] || (prepObj[m.id] = {id: m.id, prep: 'manual', gelOff: {}, fracs: [], integ: []}); prep.offs = prep.offs || {}; o.gelOff = prep.offs[m.id] || (prep.offs[m.id] = {});
  const nm = String(m.name || '').trim() || MAN_NAME[m.kind] || 'Other step';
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

/* ---- GenBank: name, length, features with positions and qualifiers, and the sequence ---- */
const CODON = 'FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG', NT = {T: 0, C: 1, A: 2, G: 3, U: 0};
const revComp = s => s.split('').reverse().map(c => ({A: 'T', T: 'A', G: 'C', C: 'G'})[c] || 'N').join('');
function translateNt(nt, codonStart, table, isPartial5){ if (table && table !== 1 && table !== 11) return ''; let p = ''; const startIdx = (codonStart - 1) || 0; for (let i = startIdx; i + 2 < nt.length; i += 3) { const a = NT[nt[i]], b = NT[nt[i+1]], c = NT[nt[i+2]]; let aa = a == null || b == null || c == null ? 'X' : CODON[a*16 + b*4 + c]; if (i === startIdx && !isPartial5) { const codon = nt.slice(i, i+3).toUpperCase(); if (table === 11 && ['TTG', 'CTG', 'ATT', 'ATC', 'ATA', 'ATG', 'GTG'].includes(codon)) aa = 'M'; else if ((table === 1 || !table) && ['ATG', 'TTG', 'CTG'].includes(codon)) aa = 'M'; } p += aa; } return p; }
/* a GenBank location as segments in reading order, each with its own strand (#1811). complement(join(901..1000,1..80)) and
   join(complement(1..80),complement(901..1000)) are the same reverse-strand feature, and single bases (join(1..100,150)) count. */
function gbSegs(loc){
  const s = String(loc || '').replace(/[<>\s]/g, ''); let i = 0;
  const node = () => { const m = /^(complement|join|order)\(/.exec(s.slice(i));
    if (m) { i += m[0].length; const kids = []; for (;;) { kids.push(...node()); if (s[i] !== ',') break; i++; } if (s[i] === ')') i++;
      return m[1] === 'complement' ? kids.reverse().map(g => ({s: g.s, e: g.e, comp: !g.comp})) : kids; }
    const r = /^(?:[\w.]+:)?(\d+)(?:(?:\.\.|\^)(\d+))?/.exec(s.slice(i)); if (!r) { i = s.length; return []; } i += r[0].length;
    return [{s: +r[1], e: r[2] ? +r[2] : +r[1], comp: false}]; };
  try { return node(); } catch (e) { return []; }
}
/* the coding strand's bases of a feature: each segment on its own strand, in reading order */
function gbFeatNt(f, seq){ const sg = gbSegs(f.loc);
  if (!sg.length) { const nt = seq.slice(f.a - 1, f.b); return f.rev ? revComp(nt) : nt; }
  return sg.map(g => { const x = seq.slice(g.s - 1, g.e); return g.comp ? revComp(x) : x; }).join(''); }
function parseGenBank(text){
  const L0 = text.replace(/\r/g, '').split('\n'), ei = L0.findIndex(l => /^\/\//.test(l)), L = ei < 0 ? L0 : L0.slice(0, ei), recs = Math.max(1, L0.filter(l => /^LOCUS/.test(l)).length), loc = L.find(l => /^LOCUS/.test(l)) || '', lm = loc.match(/^LOCUS\s+(\S+)\s+(\d+)\s*bp/i);
  if (!lm && !L.some(l => /^FEATURES/.test(l))) throw new Error('not GenBank');
  if (/^LOCUS\s+\S+\s+\d+\s*aa\b/i.test(loc)) throw new Error('protein record');
  const def = (() => { const i = L.findIndex(l => /^DEFINITION/.test(l)); if (i < 0) return ''; let t = L[i].slice(12).trim(); for (let k = i + 1; k < L.length && /^ {12}/.test(L[k]); k++) t += ' ' + L[k].trim(); return t.replace(/\.$/, ''); })();
  const feats = []; let inF = false, cur = null, qk = null;
  for (const l of L) {
    if (/^FEATURES/.test(l)) { inF = true; continue; } if (/^(ORIGIN|CONTIG|BASE COUNT)/.test(l)) inF = false; if (!inF) continue;
    const m = l.match(/^ {5}(\S+)\s+(\S.*)$/);
    if (m) { cur = {type: m[1], loc: m[2].trim(), q: {}}; feats.push(cur); qk = null; continue; }
    if (!cur || !/^ {21}/.test(l)) continue; const t = l.slice(21);
    const qm = t.match(/^\/([\w-]+)(?:=(.*))?$/); if (qm) { qk = qm[1]; cur.q[qk] = (qm[2] || '').replace(/^"/, '').replace(/"$/, ''); }
    else if (qk) cur.q[qk] += (qk === 'translation' ? '' : ' ') + t.trim().replace(/"$/, ''); else cur.loc += t.trim();
  }
  const oi = L.findIndex(l => /^ORIGIN/.test(l)); const seq = oi < 0 ? '' : L.slice(oi + 1).join('').replace(/[^A-Za-z]/g, '').toUpperCase();
  const len = lm ? +lm[2] : seq.length;
  const out = feats.map(f => { const nums = (f.loc.match(/\d+/g) || []).map(Number); if (!nums.length) return null;
    /* a SnapGene note that is only a colour ("color: #993366", or a bare hex code) is not a name (#2020) */
    const nt = f.q.note && !/^\s*(colou?r\s*:.*|#[0-9a-f]{3,8})\s*$/i.test(String(f.q.note)) ? f.q.note : '';
    const lab = String(f.q.label || f.q.gene || f.q.product || nt || f.type).replace(/\s+/g, ' ').trim();
    /* strand and span from the segments: on the reverse strand the reading order runs backwards along the plasmid, so the
       span is taken in plasmid order, and a segment that starts before the previous one ends crosses the origin */
    const sg = gbSegs(f.loc), rev = sg.length ? sg.every(g => g.comp) : /complement/.test(f.loc), gs = rev ? sg.slice().reverse() : sg;
    const wrap = sg.length ? gs.length > 1 && gs.some((g, k) => k > 0 && g.s < gs[k - 1].e) : /join/.test(f.loc) && nums[0] > nums[nums.length - 1];
    const codonStart = parseInt(f.q.codon_start) || 1, translTable = parseInt(f.q.transl_table) || 1, partial5 = rev ? />/.test(f.loc) : /</.test(f.loc);
    return {type: f.type, a: wrap ? (sg.length ? gs[0].s : nums[0]) : Math.min(...nums), b: wrap ? (sg.length ? gs[gs.length - 1].e : nums[nums.length - 1]) : Math.max(...nums), rev, label: lab, qtxt: [f.q.label, f.q.gene, f.q.product].filter(Boolean).join(' '), tx: (f.q.translation || '').replace(/[^A-Z*]/gi, '').toUpperCase(), wrap, loc: f.loc, codonStart, translTable, partial5}; }).filter(Boolean);
  return {name: lm ? lm[1] : 'plasmid', len, circ: /circular/i.test(loc), def, feats: out, seq, recs, lenBad: !!lm && seq.length >= 100 && seq.length !== +lm[2]};
}
const RES_RE = /\bkan|neo|aph\(|nptii|\bbla\b|amp|beta-lactamase|\bcat\b|chloramph|\bcmr?\b|\btet|spec|aad|(?<!twin[-_ ]?)strep(?![-_ ]?(?:tag|ii|tactin))|gent|zeo|\bble\b|hyg|\bbsd/i, REG_RE = /laci|\blac\s*repressor\b|\brop\b|arac|\bara\s*repressor\b|tetr|\btet\s*repressor\b|lacz|lac ?y|\bori\b/i;
const isBackbone = f => RES_RE.test(f.qtxt || f.label) || REG_RE.test(f.qtxt || f.label);
const resName = t => /kan|neo|aph|nptii/i.test(t) ? 'kanamycin' : /bla|amp|lactamase/i.test(t) ? 'ampicillin' : /\bcat\b|chloramph|\bcm/i.test(t) ? 'chloramphenicol' : /tet/i.test(t) ? 'tetracycline' : /spec|aad/i.test(t) ? 'spectinomycin' : /(?<!twin[-_ ]?)strep(?![-_ ]?(?:tag|ii|tactin))/i.test(t) ? 'streptomycin' : /gent/i.test(t) ? 'gentamicin' : /zeo|ble/i.test(t) ? 'zeocin' : /hyg/i.test(t) ? 'hygromycin' : t;
const RES_SHORT = {Kan: 'kanamycin', Amp: 'ampicillin', Cm: 'chloramphenicol', Spec: 'spectinomycin', Tet: 'tetracycline'};
/* the expressed ORF in a GenBank file: the CDS that contains the protein sequence, else the longest CDS that is not a marker or regulator */
function gbCassette(gb){
  const ps = cleanSeq(opt.protSeq), probe = ps.slice(0, Math.min(25, ps.length));
  const cds = gb.feats.filter(f => f.type === 'CDS').map(f => { let tx = f.tx; if (!tx && gb.seq) tx = translateNt(gbFeatNt(f, gb.seq), f.codonStart, f.translTable, f.partial5); return Object.assign({}, f, {tx: tx.replace(/\*[\s\S]*$/, '')}); }).filter(c => c.tx.length >= 30);
  let main = (probe && cds.find(c => !isBackbone(c) && c.tx.includes(probe))) || (probe && cds.find(c => c.tx.includes(probe))) || cds.filter(c => !isBackbone(c)).sort((p, q) => q.tx.length - p.tx.length)[0];
  if (!main && gb.seq && gb.seq.length >= 93) {
    const N = gb.seq.length, rc = revComp(gb.seq), ins = gb.feats.filter(f => (f.type === 'CDS' || f.type === 'misc_feature') && !isBackbone(f) && !/promoter|terminator|\boperator\b|\blac ?o\b|\brbs\b|ribosom|shine/i.test(f.label));
    const bb = gb.feats.filter(f => (f.type === 'CDS' && isBackbone(f)) || f.type === 'rep_origin'), rbsFs = gb.feats.filter(f => f.type === 'RBS' || /\brbs\b|ribosom|shine/i.test(f.label));
    const pfs = gb.feats.filter(f => !isBackbone(f) && (f.type === 'promoter' || f.type === 'RBS' || /promoter|\brbs\b|ribosom|shine/i.test(f.label))), seen = new Set(), cands = [];
    if (ins.length && pfs.length) pfs.forEach(pf => {
      const s = pf.rev ? rc : gb.seq, base0 = pf.rev ? N - pf.a : pf.b, lo0 = Math.max(0, base0 - 3), hi0 = gb.circ ? base0 + 250 : Math.min(N - 93, base0 + 250);
      const fSpan = f => f.wrap ? (pf.rev ? [N - f.b, 2*N - f.a + 1] : [f.a - 1, N + f.b]) : (pf.rev ? [N - f.b, N - f.a + 1] : [f.a - 1, f.b]);
      for (let st0 = lo0; st0 <= hi0; st0++) {
        const p0 = st0 % N, cod0 = p0 + 3 <= N ? s.slice(p0, p0 + 3) : gb.circ ? (s + s).slice(p0, p0 + 3) : '';
        if (cod0 !== 'ATG') continue;
        const maxNt = gb.circ ? N - 3 : N - p0 - 3;
        for (let ln = 3; ln <= maxNt; ln += 3) {
          const q0 = (p0 + ln) % N, cd = q0 + 3 <= N ? s.slice(q0, q0 + 3) : (s + s).slice(q0, q0 + 3);
          if (cd !== 'TAA' && cd !== 'TAG' && cd !== 'TGA') continue;
          if (ln >= 90) {
            const e0 = p0 + ln + 3, wrap = gb.circ && e0 > N, key = `${pf.rev ? 1 : 0}:${p0}:${ln}`;
            if (!seen.has(key)) {
              seen.add(key);
              const ovBp = f => { const [fs, fe] = fSpan(f); return Math.max(0, Math.min(e0, fe) - Math.max(p0, fs)) + (gb.circ ? Math.max(0, Math.min(e0, fe + N) - Math.max(p0, fs + N)) + Math.max(0, Math.min(e0, fe - N) - Math.max(p0, fs - N)) : 0); };
              const ov = ins.filter(f => ovBp(f) > 0);
              if (ov.length && !bb.some(f => ovBp(f) >= 30)) {
                const nt = p0 + ln <= N ? s.slice(p0, p0 + ln) : (s + s).slice(p0, p0 + ln), tx = translateNt(nt, 1, 11, false).replace(/\*+$/, '');
                if (tx.length >= 30) {
                  const a = pf.rev ? (wrap ? N - p0 : N - e0 + 1) : p0 + 1, b = pf.rev ? (wrap ? N - ((e0 - 1) % N) : N - p0) : (wrap ? ((e0 - 1) % N) + 1 : e0);
                  const ovCds = ov.filter(f => f.type === 'CDS' && f.rev === pf.rev);
                  const inFr = !ovCds.length || ovCds.every(f => { const [fs, fe] = fSpan(f), d = Math.min(e0, fe) > Math.max(p0, fs) ? fs - p0 : Math.min(e0, fe + N) > Math.max(p0, fs + N) ? fs + N - p0 : fs - N - p0; return (((d + (f.codonStart || 1) - 1) % 3) + 3) % 3 === 0; }) ? 1 : 0;
                  const cov = ov.reduce((sum, f) => sum + ovBp(f), 0);
                  const maxFe = Math.max(...ov.map(f => { const [fs, fe] = fSpan(f); return Math.min(e0, fe) > Math.max(p0, fs) ? fe : Math.min(e0, fe + N) > Math.max(p0, fs + N) ? fe + N : fe - N; }));
                  const goodEnd = maxFe >= e0 - 30 ? 1 : 0;
                  const hasRbs = rbsFs.some(r => { const [, re] = fSpan(r), d = p0 >= re ? p0 - re : gb.circ ? p0 + N - re : 999; return d >= 2 && d <= 20; }) ? 1 : 0;
                  const best = ov.slice().sort((u, v) => ovBp(v) - ovBp(u))[0];
                  cands.push({type: 'ORF', a, b, rev: pf.rev, wrap, label: best.label, tx, inFr, cov, goodEnd, hasRbs});
                }
              }
            }
          }
          break;
        }
      }
    });
    if (cands.length) {
      cands.sort((p, q) => (q.inFr - p.inFr) || (q.cov - p.cov) || (q.goodEnd - p.goodEnd) || (q.hasRbs - p.hasRbs) || (q.tx.length - p.tx.length));
      main = (probe && cands.find(c => c.tx.includes(probe))) || cands[0];
    }
  }
  if (!main) return null;
  const mod = x => main.wrap ? ((x + gb.len/2) % gb.len + gb.len) % gb.len - gb.len/2 : x;
  const up = f => mod(main.rev ? f.a - main.b : main.a - f.b), down = f => mod(main.rev ? main.a - f.b : f.a - main.b);
  const near = (re, lo, hi, d) => gb.feats.filter(f => f !== main && re(f) && d(f) >= lo && d(f) <= hi).sort((p, q) => d(p) - d(q))[0] || null;
  const prom = near(f => f.type === 'promoter' || /promoter/i.test(f.label), -30, 500, up), lacO = near(f => /lac ?o|operator/i.test(f.label) || (f.type === 'protein_bind' && /lac/i.test(f.label)), -30, 300, up);
  const rbs = near(f => f.type === 'RBS' || /\brbs\b|ribosom|shine/i.test(f.label), -5, 80, up), term = near(f => f.type === 'terminator' || /terminator/i.test(f.label), -30, 600, down);
  const res = gb.feats.filter(f => f.type === 'CDS' && RES_RE.test(f.qtxt || f.label)).map(f => resName(f.qtxt || f.label)), ori = gb.feats.filter(f => (f.type === 'rep_origin' || /\bori\b/i.test(f.label)) && !/f1|m13/i.test(f.label)).map(f => { const o = f.label.replace(/\s*(ori(gin)?( of replication)?)$/i, '').trim(); /* a sentence-length note is not an origin name (#2021) */ return o.split(/\s+/).length > 3 || o.length > 24 || /[,;]/.test(o) ? (/\b(pBR322|ColE1|pUC|p15A|pSC101|RSF1030|CloDF13|R6K)\b/i.exec(o) || ['ori'])[0] : o; });
  const modP = x => main.wrap ? ((x % gb.len) + gb.len) % gb.len : x;
  const mLen = modP(main.b - main.a);
  const inRange = f => { if (!main.wrap) return f.a >= main.a - 3 && f.b <= main.b + 3; const s = modP(f.a - main.a), e = modP(f.b - main.a); return (s <= mLen + 3 || s >= gb.len - 3) && (e <= mLen + 3 || e >= gb.len - 3); };
  const inner = gb.feats.filter(f => f !== main && inRange(f) && modP(f.b - f.a) < 0.9*mLen).map(f => ({label: f.label, a: Math.floor((main.rev ? modP(main.b - f.b) : modP(f.a - main.a))/3) + 1, b: Math.ceil(((main.rev ? modP(main.b - f.a) : modP(f.b - main.a)) + 1)/3)}));
  /* a promoter named only by a sentence ("tac promoter for inducible expression of …") is cut to the words before "promoter", at most three (#2021) */
  const promShort = l => { let t = String(l || ''); const pi = t.search(/promoter/i); t = pi >= 0 ? t.slice(0, pi) : t.split(/\s+(?:for|of)\s+|,|;/)[0]; t = t.replace(/[\s_\\-]+$/, '').trim(); const w = t.split(/\s+/).filter(Boolean); return (w.length > 3 ? w.slice(-3) : w).join(' '); };
  const promName = prom ? promShort(prom.label) || 'promoter' : '';
  return {main, tx: main.tx, prom: promName, lacO: !!lacO, rbs: !!rbs, term: !!term, res: [...new Set(res)], ori: [...new Set(ori)], inner};
}
/* where the tag ends and the protein begins: a protease site, else where the protein sequence starts */
const SITES = [['sumo', /(QIGG|EQTGG|QTGG)/g, 0, 'SUMO protease'], ['tev', /ENLYFQ(?=[^P])/g, 0, 'TEV protease'], ['3c', /LEVLFQ(?=GP)/g, 0, '3C protease'], ['thrombin', /LVPR(?=GS)/g, 0, 'thrombin'], ['ek', /DDDDK/g, 0, 'enterokinase'], ['xa', /IEGR/g, 0, 'factor Xa']];
const TAG_NAME_RE = [[/smt3|sumo/i, 'SUMO'], [/\bgst\b|glutathione/i, 'GST'], [/\bmbp\b|male|maltose/i, 'MBP'], [/\btrx|thioredoxin/i, 'Trx'], [/gfp/i, 'GFP'], [/strep/i, 'Strep-tag'], [/flag/i, 'FLAG'], [/avi/i, 'Avi']];
function splitOrf(tx, ps, inner){
  ps = ps || ''; const n = tx.length, pi = ps.length >= 8 ? tx.indexOf(ps.slice(0, Math.min(20, ps.length))) : -1;
  const specRe = /QIGG|EQTGG|QTGG|ENLYFQ(?=[^P])|LEVLFQ(?=GP)|LVPR(?=GS)/, affMot = /WSHPQFEK|DYKDDDDK|GLNDIFEAQKIEWHE/;
  const hasNtag = /^.{0,30}H{6}/.test(tx) || new RegExp(`^.{0,30}(?:${affMot.source})`).test(tx) || (inner || []).some(x => x.a <= 40 && TAG_NAME_RE.some(([re]) => re.test(x.label))) || specRe.test(tx.slice(0, 60));
  const hasCtag = /H{6}[^H]{0,30}$/.test(tx) || new RegExp(`(?:${affMot.source}).{0,30}$`).test(tx) || (inner || []).some(x => (x.b >= n - 40 || x.a >= n - 60) && TAG_NAME_RE.some(([re]) => re.test(x.label))) || specRe.test(tx.slice(Math.max(0, n - 60)));
  const cterm = pi === 0 || (pi < 0 && hasCtag && !hasNtag);
  let cut = null; SITES.forEach(([k, re, , nm]) => { re.lastIndex = 0; let m; while ((m = re.exec(tx))) { const pos = m.index + m[0].length;
    /* enterokinase and factor Xa motifs also occur in native proteins, so they count only close to the ends */
    const isSpec = k === 'sumo' || k === 'tev' || k === '3c' || k === 'thrombin';
    const tagPart = cterm ? tx.slice(pos) : tx.slice(0, pos);
    const hasFusion = /H{6}|KIEEG|MKIKTG|MKTEEG|KLVIW|FWYAVR|MSPIL|PILGYWK|GDHPPK|M?SDSEV|EQIGG|M?SDKII|WCGPC|M[VS]?SKGEE|FSYGVQC|MDELYK|WSHPQFEK|DYKDDDDK|GLNDIFEAQKIEWHE/i.test(tagPart) || (inner || []).some(x => (cterm ? x.b >= pos : x.a <= pos) && TAG_NAME_RE.some(([r]) => r.test(x.label)));
    const nearEnd = k !== 'ek' && k !== 'xa' || (cterm ? pos > n - 60 : pos < 60);
    const ok = nearEnd && (cterm ? (pi === 0 ? pos >= ps.length - 2 && pos <= ps.length + 30 : pos >= (isSpec && hasFusion ? n*0.18 : n*0.55)) : (pi > 0 ? pos <= pi + 2 && pos >= pi - 30 : pos <= (isSpec && hasFusion ? n*0.82 : n*0.55)));
    if (ok && (!cut || (cterm ? pos < cut.pos : pos > cut.pos))) cut = {pos, k, name: nm}; } });
  const bnd = cut ? cut.pos : pi > 0 ? pi : cterm && pi === 0 ? ps.length : 0; /* consistent cleavage boundary */
  const tagPart = cterm ? tx.slice(bnd) : tx.slice(0, bnd), prot = cterm ? tx.slice(0, bnd) : tx.slice(bnd);
  if (!tagPart.length || !prot.length) return {segs: [{name: '', a: 1, b: n, kind: 'prot'}], cut: null, tag: '', prot: tx, cterm: false};
  /* the tag in parts: the His run with its linker, then any larger tag (SUMO, GST, MBP ...) */
  const off = cterm ? bnd : 0, hm = /H{6,10}/.exec(tagPart), segs = [];
  const tagName = (a, b) => { const f = (inner || []).find(x => x.a <= b && x.b >= a && TAG_NAME_RE.some(([re]) => re.test(x.label))); if (f) return TAG_NAME_RE.find(([re]) => re.test(f.label))[1];
    if (cut && cut.k === 'sumo') return 'SUMO';
    const sub = tx.slice(Math.max(0, a - 1), b);
    if (/KIEEG|MKIKTG|MKTEEG|KLVIW|FWYAVR/i.test(sub)) return 'MBP';
    if (/MSPIL|PILGYWK|GDHPPK/i.test(sub)) return 'GST';
    if (/M?SDSEV/i.test(sub)) return 'SUMO';
    if (/M?SDKII|WCGPC/i.test(sub)) return 'Trx';
    if (/M[VS]?SKGEE|FSYGVQC|MDELYK/i.test(sub)) return 'GFP';
    if (/WSHPQFEK/i.test(sub)) return 'Strep-tag';
    if (/DYKDDDDK/i.test(sub)) return 'FLAG';
    if (/GLNDIFEAQKIEWHE/i.test(sub)) return 'Avi';
    const p = {gst: 'GST', hisgst: 'GST', mbp: 'MBP', hismbp: 'MBP', trx: 'Trx', gfp: 'GFP'}[opt.tagPreset]; return p || 'tag'; };
  if (hm) { const hEnd = hm.index + hm[0].length, rest = tagPart.length - hEnd;
    if (!cterm) { if (rest > 25) {
        /* the larger tag starts where the file's feature starts, or at SUMO's own first residues; the linker between (often a thrombin site) stays with His */
        const f = (inner || []).find(x => x.a > hEnd && x.a < bnd - 10 && TAG_NAME_RE.some(([re]) => re.test(x.label))), sm = /M?SDSEV/.exec(tagPart.slice(hEnd));
        const ts = f ? f.a : cut && cut.k === 'sumo' && sm ? hEnd + sm.index + 1 : hEnd + 1;
        segs.push({name: 'His' + hm[0].length, a: 1, b: ts - 1, kind: 'his'}, {name: tagName(ts, bnd), a: ts, b: bnd, kind: 'tag'}); } else segs.push({name: 'His' + hm[0].length, a: 1, b: bnd, kind: 'his'}); }
    else { const hs = hm.index; if (hs > 25) segs.push({name: tagName(off + 1, off + hs), a: off + 1, b: off + hs, kind: 'tag'}, {name: 'His' + hm[0].length, a: off + hs + 1, b: n, kind: 'his'}); else segs.push({name: 'His' + hm[0].length, a: off + 1, b: n, kind: 'his'}); } }
  else segs.push({name: tagName(off + 1, off + tagPart.length), a: off + 1, b: off + tagPart.length, kind: 'tag'});
  const pseg = {name: '', a: cterm ? 1 : bnd + 1, b: cterm ? bnd : n, kind: 'prot'};
  return {segs: cterm ? [pseg].concat(segs) : segs.concat([pseg]), cut, tag: tagPart, prot, cterm};
}
/* one model of the construct for the figure, from the GenBank file or from the Protein section */
function constructModel(){
  const ps = cleanSeq(opt.protSeq); let tx = '', cas = null, src = 'seq';
  if (prep.gb) { cas = gbCassette(prep.gb); if (cas && cas.tx) { tx = cas.tx; src = 'gb'; } }
  if (!tx) { const F = protForms(); if (!F.length) return null; tx = (F[1] || F[0]).seq; }
  const sp = splitOrf(tx, ps, cas && cas.inner), cdsN = cas && !/^(cds|orf|gene|insert)$/i.test(cas.main.label) ? (cas.main.label.split(/[-_ ]+/).filter(w => w.length >= 3 && !/^(rev|fwd|for|opt|co|wt|his\d*|\d+x?his|sumo|smt3|tev|gst|mbp|trx|gfp|tag|v\d+|\d+)$/i.test(w)).pop() || '') : '', sdesc = struct ? String((struct.ents.find(e => e.id === struct.ent) || {}).desc || '').trim() : '';
  const pn = String(opt.targetName || '').trim() || (cdsN && cdsN.length <= 12 && !/^his\d*$|^sumo$|^tag$/i.test(cdsN) ? cdsN : '') || (sdesc && sdesc.length <= 14 ? sdesc : '') || 'protein';
  sp.segs.forEach(s => { if (s.kind === 'prot') s.name = pn; });
  const tagParts = sp.segs.filter(s => s.kind !== 'prot').map(s => s.name), tn = String(opt.taggedName || '').trim() || (tagParts.length ? (sp.cterm ? [pn].concat(tagParts) : tagParts.concat([pn])).join('-') : pn);
  const gb = prep.gb, res = src === 'gb' && cas.res.length ? cas.res : prep.resist ? [RES_SHORT[prep.resist] || prep.resist] : [];
  /* how the ORF compares with the Protein section's sequence */
  let match = null; if (ps && !sp.tag) match = tx === ps ? {ok: true} : tx.includes(ps) ? {ok: true, extra: tx.length - ps.length} : {ok: false, mm: null};
  if (ps && sp.tag) { if (sp.prot === ps) match = {ok: true}; else if (tx.includes(ps)) match = {ok: true, extra: sp.prot.length - ps.length};
    else if (sp.prot.length === ps.length) { const mm = []; for (let i = 0; i < ps.length; i++) if (sp.prot[i] !== ps[i]) mm.push(`${ps[i]}${i + 1}${sp.prot[i]}`); match = {ok: false, mm}; } else match = {ok: false, mm: null}; }
  return {src, tx, segs: sp.segs, cut: sp.cut, cterm: sp.cterm, tagSeq: sp.tag, protSeq: sp.prot, pn, tn, tagParts,
    name: String(prep.name || '').trim() || (gb ? gb.name : ''), len: gb ? gb.len : null, circ: gb ? gb.circ : true, backbone: String(prep.backbone || '').trim(),
    prom: src === 'gb' ? (cas.prom || '') : (prep.promoter || 'T7'), lacO: src === 'gb' ? cas.lacO : /lac/i.test(prep.promoter || ''), rbs: src === 'gb' ? cas.rbs || !!cas.prom : true, term: src === 'gb' ? cas.term : /T7/i.test(prep.promoter || 'T7'),
    res, ori: src === 'gb' ? cas.ori : [], mTag: seqMass(tx)/1000, mProt: sp.tag ? seqMass(sp.prot)/1000 : null, mFree: sp.tag ? seqMass(sp.tag)/1000 : null, match, pi: seqPI(sp.prot) /* model incorporates remnant */,
    parentConstructId: prep.parentConstructId || null, derivedConstructIds: Array.isArray(prep.derivedConstructIds) ? prep.derivedConstructIds.slice() : []};
}
/* rich text in figure lines: E. coli in italics, OD600 with a subscript, × g with an italic g */
function richLine(t, fsz){ const d = r2(fsz*0.28), sz = r2(fsz*0.7);
  let s = esc(t).replace(/E\. coli/g, '<tspan font-style="italic">E. coli</tspan>').replace(/×[ \u00a0]?g\b/g, '×\u00a0<tspan font-style="italic">g</tspan>');
  for (const [tok, a, b] of [['OD600', 'OD', '600'], ['A280', 'A', '280']]) { const k = s.indexOf(tok); if (k >= 0) s = s.slice(0, k) + `${a}<tspan font-size="${sz}" dy="${d}">${b}</tspan><tspan dy="-${d}">` + s.slice(k + tok.length) + '</tspan>'; }
  return s; }
function wrapWords(t, room){ const out = []; let ln = ''; String(t).split(/ +/).flatMap(w => w.length > room ? w.match(new RegExp(`.{1,${Math.max(2, room)}}`, 'g')) : [w]).forEach(w => { if (ln && (ln + ' ' + w).length > room) { out.push(ln); ln = w; } else ln = ln ? ln + ' ' + w : w; }); if (ln) out.push(ln); return out; }
const nbsp = t => String(t).replace(/(\d) (°C|mM|µM|M|h|min|mL|L|g\/L|mg\/L|g|kDa|bp|%)(?=\s|,|\)|$)/g, '$1\u00a0$2').replace(/\bpH (\d)/g, 'pH\u00a0$1').replace(/(\d\u00a0(?:mM|µM|M|%)) (?=[A-Za-z])/g, '$1\u00a0').replace(/ × g\b/g, '\u00a0×\u00a0g').replace(/OD600 (\S)/g, 'OD600\u00a0$1');
/* a protease ratio as written: a bare number N is "1:N (w/w)", a bare ratio "1:N" gets "(w/w)", anything with its own unit ("1 U per mg", "10 U/mg", "1:50 mol/mol") stays as typed (#2061) */
const protRatioTxt = ra => { const r = String(ra || '').trim(); return /^\d+(\.\d+)?$/.test(r) ? `1:${r} (w/w)` : /^\d+(\.\d+)?\s*:\s*\d+(\.\d+)?$/.test(r) ? `${r} (w/w)` : r; };
/* how much protease went in. protBy is vol, amt or ratio; a project saved before it existed keeps its ratio. A unit left at '' is the first in its menu */
const protMode = () => ['vol', 'amt', 'ratio'].includes(prep.protBy) ? prep.protBy : hasTxt(prep.ratio) ? 'ratio' : 'vol';
function protAdded(){
  const mode = protMode(), pos = x => hasTxt(x) && isFinite(+x) && +x > 0 ? +x : null, g = x => String(+x.toPrecision(4));
  if (mode === 'ratio') return {mode, ratio: hasTxt(prep.ratio) ? protRatioTxt(prep.ratio) : ''};
  if (mode === 'amt') { const a = pos(prep.protAmt); return {mode, amt: a ? `${a} ${prep.protAmtU || 'µg'}` : ''}; }
  const vn = pos(prep.protVol), cn = pos(prep.protConc), vu = prep.protVolU || 'µL', cu = prep.protConcU || 'mg/mL'; let tot = '';
  /* mg/mL × µL = µg, µM × µL = pmol, U/µL × µL = U */
  if (vn && cn) { const q = (vu === 'mL' ? vn*1000 : vn)*cn; tot = cu === 'mg/mL' ? (q >= 1000 ? `${g(q/1000)} mg` : `${g(q)} µg`) : cu === 'µM' ? `${g(q/1000)} nmol` : `${g(cu === 'U/mL' ? q/1000 : q)} U`; }
  return {mode, vol: vn ? `${vn} ${vu}` : '', conc: cn ? `${cn} ${cu}` : '', tot}; }
/* the amount for the figure line */
function protAddedTxt(){ const d = protAdded(); return d.ratio || d.amt || (d.vol ? `${d.vol}${d.conc ? ` at ${d.conc} (${d.tot})` : ''}` : d.conc ? `${d.conc} stock` : ''); }
/* the protease and its amount for the methods sentence */
function protMethods(pr){ const d = protAdded(); if (d.mode === 'ratio') return pr ? `${pr}${d.ratio ? ` at ${d.ratio}` : ''}` : '';
  const nm = pr || 'protease'; return d.amt ? `${d.amt} of ${nm}` : d.vol ? `${d.vol} of ${d.conc ? `${d.conc} ` : ''}${nm}${d.tot ? ` (${d.tot})` : ''}` : d.conc ? `${nm} from a ${d.conc} stock` : pr; }
function prepLines(k){
  const p = prep, v = x => String(p[x] == null ? '' : p[x]).trim(), out = [];
  if (k === 'transform') { const pl = v('trPlasmid') || v('name') || (p.gb && p.gb.name) || ''; if (pl) out.push(pl);
    const st = v('strain'); if (st) out.push(/^e\.? ?coli/i.test(st) ? st.replace(/^e\.? ?coli/i, 'E. coli') : `E. coli ${st}`);
    if (v('trMethod')) out.push(v('trMethod').replace(/^./, c => c.toUpperCase()));
    const sel = v('trSel') || (p.resist ? (RES_SHORT[p.resist] || p.resist) : ''); if (sel) out.push(`Selection: ${sel}`);
    const cs = [v('trCol') ? `${v('trCol')}${/colon/i.test(v('trCol')) ? '' : ' colonies'}` : '', v('trStock') ? `Stock: ${v('trStock')}` : ''].filter(Boolean).join(', '); if (cs) out.push(cs); }
  else if (k === 'expr') { const st = v('strain'); if (st) out.push(/^e\.? ?coli/i.test(st) ? st.replace(/^e\.? ?coli/i, 'E. coli') : `E. coli ${st}`);
    const md = [v('medium'), numOr(p.cultureL, 0) > 0 ? `${fmtAuto(+p.cultureL)} L` : ''].filter(Boolean).join(', '); if (md) out.push(md);
    const kind = /auto|5052/i.test(v('medium')) && !v('inducer') && (p.indKind || 'IPTG') === 'IPTG' ? 'auto' : (p.indKind || 'IPTG'), amt = v('inducer'), od = v('od'), num = /^\d+(\.\d+)?$/.test(amt);
    if (kind === 'auto') out.push(/auto|5052/i.test(v('medium')) ? 'Autoinduction' : 'Autoinduction medium');
    else { const ind = !amt ? '' : kind === 'IPTG' ? (num ? `${amt} mM IPTG` : amt) : kind === 'arabinose' ? (num ? `${amt}% L-arabinose` : amt) : kind === 'rhamnose' ? (num ? `${amt}% L-rhamnose` : amt) : amt;
      if (ind || od) out.push(ind && od ? `${ind} at OD600 ${od}` : ind || `Induced at OD600 ${od}`); }
    const tt = [hasTxt(p.temp) ? `${v('temp')}${/^\-?\d+(\.\d+)?$/.test(v('temp')) ? ' °C' : ''}` : '', hasTxt(p.time) ? `${v('time')}${/^\d+(\.\d+)?$/.test(v('time')) ? ' h' : ''}` : ''].filter(Boolean).join(', '); if (tt) out.push(tt);
    const pg = numOr(p.pellet, 0), cl = numOr(p.cultureL, 0); if (pg > 0) out.push(`${fmtAuto(pg)} g wet cells${cl > 0 ? ` (${fmt(pg/cl, 1)} g/L)` : ''}`);
    const q = exprQuant(); if (q.level) out.push({t: `Tagged protein ≈${fmt(q.level.pct, 0)}% of total protein in lane ${q.level.lane}`, gap: true});
    if (q.sol) out.push({t: `≈${fmt(q.sol.pct, 0)}% soluble (${q.sol.s} vs ${q.sol.p})`, gap: !q.level});
    const lg = q.legend.filter(x => x[1] !== 'marker'); if (lg.length) out.push({t: lg.map(x => `${x[0]}\u00a0${x[1]}`).join(', ') + (q.sol ? '. S and P from equal culture volumes' : ''), c: '#555555'}); }
  else if (k === 'cleave') { const pr = cleaveProtease(), ra = protAddedTxt();
    if (pr || ra) out.push([pr, ra].filter(Boolean).join(', '));
    const bf = v('dialBuffer'); if (bf) out.push(`Dialyzed into ${bf}`);
    const tt = [hasTxt(p.clvTemp) ? `${v('clvTemp')}${/^\-?\d+(\.\d+)?$/.test(v('clvTemp')) ? ' °C' : ''}` : '', hasTxt(p.clvTime) ? `${v('clvTime')}${/^\d+(\.\d+)?$/.test(v('clvTime')) ? ' h' : ''}` : ''].filter(Boolean).join(', '); if (tt) out.push(tt);
    const nCh = parseInt(v('dialChanges'), 10), dv = [numOr(p.dialVol, 0) > 0 ? (nCh >= 0 ? `${nCh + 1} × ${fmtAuto(+p.dialVol)} L buffer` : `${fmtAuto(+p.dialVol)} L buffer`) : hasTxt(p.dialChanges) ? `${v('dialChanges')} buffer change${nCh === 1 ? '' : 's'}` : '', hasTxt(p.mwco) ? `${v('mwco')}${/^\d+(\.\d+)?$/.test(v('mwco')) ? ' kDa' : ''} MWCO` : ''].filter(Boolean).join(', '); if (dv) out.push(dv);
    const q = cleaveQuant(); if (q) out.push({t: `≈${fmt(q.pct, 0)}% cleaved (lane ${q.lane}, by moles)`, gap: true}); }
  else if (k === 'final') { const fc = hasTxt(p.finConc) ? numOr(p.finConc, null) : null, fv = hasTxt(p.finVol) ? numOr(p.finVol, null) : null;
    const cv = [fc != null ? `${sig2(fc)} mg/mL` : '', fv != null ? `${fmtAuto(fv)} mL` : '', fc != null && fv != null ? `${sig2(fc*fv)} mg` : ''].filter(Boolean).join(', '); if (cv) out.push(cv);
    if (hasTxt(p.finRatio)) out.push(`260/280: ${v('finRatio')}`);
    if (v('finBuffer')) out.push(v('finBuffer'));
    if (v('store')) out.push(v('store').replace(/^./, c => c.toUpperCase()));
    const qc = [v('qcPurity'), v('qcMass'), v('qcActivity')].filter(Boolean).join('; '); if (qc) out.push({t: qc, c: '#555555'}); }
  else { const m = v('lysMethod'); if (m) out.push(m.replace(/^./, c => c.toUpperCase()));
    const bf = v('lysBuffer'); if (bf) out.push(bf); const c = v('clarify'); if (c) out.push(/^\d/.test(c) ? `Spun ${c}` : c.replace(/^./, x => x.toUpperCase()));
    const lv = numOr(p.lysVol, 0); if (lv > 0) out.push(`${fmtAuto(lv)} mL clarified lysate`); }
  return out.map(x => typeof x === 'string' ? nbsp(x) : Object.assign({}, x, {t: nbsp(x.t)}));
}
let PREP_USED = 0;
function buildPrepSVG(r, ov){
  const S = style(ov), {W, H, fs, aw} = S, s = [S.head], L = fs*0.2, R = W - fs*0.2;
  const geo = {L, R, T: 0, B: H, xlo: 0, xhi: 1, y0: 0, y1: 1, P: [], px: x => L + x*(R - L), py: y => H - y*H, W, H, run: true, prep: r.prep, fracC: [], nFr: 0};
  PREP_USED = 0; if (r.prep === 'construct') s.push(constructSVG(W, H, fs, aw)); else if (r.prep === 'struct') s.push(structPanelSVG(W, H, fs, aw)); else if (r.prep === 'ndconc') s.push(ncSVG(W, H, fs, aw, r.run)); else s.push(condSVG(r.prep, W, H, fs, aw, r));
  geo.used = Math.min(H, PREP_USED || H); s.push('</svg>'); return {svg: s.join(''), geo};
}
/* publication-grade step schematics on a unified 180x116 viewBox (Okabe-Ito palette, >=0.85 strokes, collision-free) */
const sgClip = (s, n) => { const t = String(s == null ? '' : s).replace(/\s+/g, ' ').replace(/\((mL|nm|min|kDa)\)/gi, '$1').trim(); return t.length > n ? t.slice(0, Math.max(2, n - 1)).trim() + '…' : t; };
const GLYPH_GRAY_FILL = {'#ffffff':'#ffffff','#f8fafc':'#f5f5f5','#e2e8f0':'#e6e6e6','#56b4e9':'#e6e6e6','#009e73':'#e6e6e6','#cbd5e1':'#d4d4d4','#e69f00':'#d4d4d4','#0072b2':'#d4d4d4','#d55e00':'#bdbdbd','#7c5c47':'#bdbdbd','#475569':'#555555','#1e293b':'#222222'};
const GLYPH_GRAY_STROKE = {'#ffffff':'#ffffff','#1e293b':'#222222','#475569':'#555555','#94a3b8':'#8c8c8c'};
function stepGlyphSVG(kind, info){
  const d = info || {}, x = numOr(d.x, 0), y = numOr(d.y, 0), w = numOr(d.w, 180), h = numOr(d.h, 116);
  const wrap = (body, extra) => {
    if (opt.palette === 'gray') body = body.replace(/<text([^>]*?)fill="#[0-9a-fA-F]{6}"/g, '<text$1fill="#333333"').replace(/fill="(#[0-9a-fA-F]{6})"(\s+fill-opacity="0\.[123]\d*")?/g, (m, c) => `fill="${GLYPH_GRAY_FILL[c.toLowerCase()] || '#d4d4d4'}"`).replace(/stroke="(#[0-9a-fA-F]{6})"/g, (m, c) => `stroke="${GLYPH_GRAY_STROKE[c.toLowerCase()] || '#444444'}"`);
    return `<svg x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" viewBox="0 0 180 116" data-glyph="${esc(kind)}"${extra || ''}>${body}</svg>`;
  };
  if (kind === 'transform') {
    const m = String(d.trMethod != null ? d.trMethod : prep.trMethod || '').trim(), elec = /electropor|puls/i.test(m), glyc = /glycerol/i.test(m);
    const selRaw = String(d.trSel != null ? d.trSel : (prep.trSel || (prep.resist ? (RES_SHORT[prep.resist] || prep.resist) : ''))).trim();
    let sel0 = selRaw ? selRaw.split(',')[0].replace(/\s*\(1X.*\)/i, '').trim() : '';
    if (sel0.length > 16) sel0 = sel0.replace(/kanamycin/gi, 'Kan').replace(/ampicillin/gi, 'Amp').replace(/carbenicillin/gi, 'Carb').replace(/chloramphenicol/gi, 'Cm').replace(/spectinomycin/gi, 'Spec').replace(/tetracycline/gi, 'Tet');
    const selTxt = sel0 ? sgClip(sel0, 16) : 'Selection';
    const cap = elec ? 'Electroporation' : glyc ? 'Glycerol stock' : /heat\s*shock|42\s*°?\s*C/i.test(m) ? 'Heat-shock uptake' : 'Transformation';
    const cue = elec ? `<path d="M 44 76 L 39 83 L 43.5 83 L 40 90" fill="none" stroke="#0072B2" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round" data-tr-cue="pulse"/>`
      : glyc ? `<rect x="33" y="77" width="18" height="10" rx="3" fill="#56B4E9" fill-opacity="0.22" stroke="#0072B2" stroke-width="0.95" data-tr-cue="stock"/>`
      : `<path d="M 30 82 Q 34 78 38 82 T 46 82 T 54 82" fill="none" stroke="#D55E00" stroke-width="1.15" stroke-linecap="round" data-tr-cue="thermal"/>`;
    return wrap(`<g><circle cx="42" cy="24" r="9.5" fill="none" stroke="#0072B2" stroke-width="1.4"/><path d="M 42 14.5 A 9.5 9.5 0 0 1 51.5 24" fill="none" stroke="#009E73" stroke-width="2.1" stroke-linecap="round"/><line x1="42" y1="36" x2="42" y2="46" stroke="#0072B2" stroke-width="1.15" stroke-linecap="round"/><path d="M 39.5 43.2 L 42 46.5 L 44.5 43.2" fill="none" stroke="#0072B2" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round"/><rect x="22" y="50" width="40" height="22" rx="11" fill="#56B4E9" fill-opacity="0.20" stroke="#1E293B" stroke-width="1.35" stroke-dasharray="3.2 1.8"/><circle cx="42" cy="61" r="5.5" fill="none" stroke="#0072B2" stroke-width="1.15"/>${cue}</g><g><line x1="70" y1="58" x2="92" y2="58" stroke="#475569" stroke-width="1.3" stroke-linecap="round"/><path d="M 88.2 54.8 L 92.6 58 L 88.2 61.2" fill="none" stroke="#475569" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/><rect x="88" y="14" width="86" height="16" rx="8" fill="#009E73" fill-opacity="0.11" stroke="#009E73" stroke-width="0.95"/><text x="131" y="25" text-anchor="middle" font-size="8.2" font-weight="600" fill="#009E73">${esc(selTxt)}</text><circle cx="133" cy="63" r="25" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.4"/><circle cx="133" cy="63" r="22" fill="#E69F00" fill-opacity="0.14" stroke="#94A3B8" stroke-width="0.85"/><circle cx="123" cy="54" r="2.3" fill="#009E73" stroke="#1E293B" stroke-width="0.85"/><circle cx="138" cy="51" r="2.1" fill="#009E73" stroke="#1E293B" stroke-width="0.85"/><circle cx="145" cy="62" r="2.4" fill="#009E73" stroke="#1E293B" stroke-width="0.85"/><circle cx="127" cy="67" r="2.2" fill="#009E73" stroke="#1E293B" stroke-width="0.85"/><circle cx="137" cy="73" r="2.3" fill="#009E73" stroke="#1E293B" stroke-width="0.85"/><circle cx="119" cy="61" r="1.9" fill="#009E73" stroke="#1E293B" stroke-width="0.85"/><text x="90" y="108" text-anchor="middle" font-size="8.4" fill="#475569">${esc(cap)}</text></g>`);
  }
  if (kind === 'expr') {
    const md = String(d.medium != null ? d.medium : prep.medium || '').trim(), ik = d.indKind != null ? d.indKind : (prep.indKind || 'IPTG'), amt = String(d.inducer != null ? d.inducer : prep.inducer || '').trim();
    const isAuto = ik === 'auto' || (/auto|5052/i.test(md) && !amt && ik === 'IPTG'), isNum = /^\d+(\.\d+)?$/.test(amt);
    const pill = isAuto ? 'Auto-ind.' : amt ? sgClip(ik === 'IPTG' ? (isNum ? `${amt} mM IPTG` : amt) : ik === 'arabinose' ? (isNum ? `${amt}% Ara` : amt) : ik === 'rhamnose' ? (isNum ? `${amt}% Rha` : amt) : amt, 13) : (ik && ik !== 'IPTG' && ik !== 'other' ? sgClip('+ ' + ik, 13) : '+ Inducer');
    const od = String(d.od != null ? d.od : prep.od || '').trim(), tp = String(d.temp != null ? d.temp : prep.temp || '').trim();
    const tpTxt = tp ? (/^[−-]?\d+(\.\d+)?$/.test(tp) ? `${tp.replace('-', '−')} °C` : sgClip(tp, 8)) : '';
    const sub = [od ? `OD ${sgClip(od, 6)}` : '', tpTxt].filter(Boolean).join(' · ');
    return wrap(`<g><rect x="38" y="16" width="18" height="5" rx="2" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.25"/><path d="M 41 21 L 41 38 L 21 82 C 19.2 86 22 90 26.5 90 L 67.5 90 C 72 90 74.8 86 73 82 L 53 38 L 53 21" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.45" stroke-linejoin="round"/><path d="M 32.5 57 Q 40 54.5 47 57 T 61.5 57 L 72.2 81.5 C 73.6 85 71.2 88.8 67.2 88.8 L 26.8 88.8 C 22.8 88.8 20.4 85 21.8 81.5 Z" fill="#E69F00" fill-opacity="0.28"/><path d="M 32.5 57 Q 40 54.5 47 57 T 61.5 57" fill="none" stroke="#B45309" stroke-width="1.0"/><path d="M 27 72 L 32 70 L 29 78" fill="none" stroke="#475569" stroke-width="1.0" stroke-linecap="round" stroke-linejoin="round"/><path d="M 67 72 L 62 70 L 65 78" fill="none" stroke="#475569" stroke-width="1.0" stroke-linecap="round" stroke-linejoin="round"/><path d="M 28 95 Q 47 99 66 95" fill="none" stroke="#475569" stroke-width="0.95" stroke-linecap="round"/></g><g><rect x="88" y="14" width="80" height="17" rx="8.5" fill="#009E73" fill-opacity="0.12" stroke="#009E73" stroke-width="0.95"/><text x="128" y="25.5" text-anchor="middle" font-size="8.2" font-weight="600" fill="#009E73">${esc(pill)}</text><path d="M 92 40 L 92 78 L 164 78" fill="none" stroke="#475569" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M 95 75 C 110 75 116 70 125 58 C 134 46 142 43 161 43" fill="none" stroke="#0072B2" stroke-width="1.45" stroke-linecap="round"/>${isAuto ? '' : `<line x1="125" y1="34" x2="125" y2="53" stroke="#009E73" stroke-width="1.05" stroke-dasharray="2 1.5"/><circle cx="125" cy="58" r="2.4" fill="#009E73" stroke="#FFFFFF" stroke-width="0.85"/>`}${sub ? `<text x="128" y="91" text-anchor="middle" font-size="8.2" fill="#475569">${esc(sub)}</text>` : ''}<text x="90" y="108" text-anchor="middle" font-size="8.4" fill="#475569">Culture &amp; expression</text></g>`);
  }
  if (kind === 'lysis') {
    const m = String(d.lysMethod != null ? d.lysMethod : prep.lysMethod || '').trim();
    const mode = /homogeniz|microfluid|emulsiflex|french\s*press|high[\s-]*pressure|cell\s*disrupt/i.test(m) ? 'homogenize' : (!/sonicat/i.test(m) && /detergent|lysozym|b-?per|bugbuster|chaps|triton|chemical|enzymatic|osmotic/i.test(m)) ? 'chemical' : 'sonicate';
    const lCap = !m ? 'Cell lysis' : mode === 'homogenize' ? sgClip(m, 14) : mode === 'chemical' ? 'Chemical lysis' : /sonicat/i.test(m) ? 'Sonication' : sgClip(m, 14);
    const clRaw = String(d.clarify != null ? d.clarify : prep.clarify || '').trim(), gm = clRaw.match(/(\d[\d,.]*\s*(?:k\s*)?(?:×\s*g|x\s*g|rcf|rpm))/i);
    const clTxt = gm ? sgClip(gm[1].replace(/x\s*g/i, '× g'), 11) : clRaw ? sgClip(clRaw.split(',')[0], 10) : '× g';
    const left = mode === 'homogenize'
      ? `<rect x="22" y="28" width="22" height="44" rx="2" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.4"/><rect x="23.5" y="42" width="19" height="28.5" fill="#56B4E9" fill-opacity="0.28"/><line x1="33" y1="15" x2="33" y2="38" stroke="#1E293B" stroke-width="1.5" stroke-linecap="round"/><rect x="25.5" y="38" width="15" height="4" rx="1" fill="#475569"/><path d="M 44 54 L 56 54 L 56 64 L 68 64" fill="none" stroke="#1E293B" stroke-width="1.5" stroke-linejoin="round"/><path d="M 46 50 L 53 50 M 59 68 L 67 68" fill="none" stroke="#D55E00" stroke-width="1.15" stroke-linecap="round"/><circle cx="66" cy="76" r="2.2" fill="#0072B2" fill-opacity="0.7"/><circle cx="60" cy="82" r="1.9" fill="#0072B2" fill-opacity="0.7"/>`
      : mode === 'chemical'
      ? `<path d="M 24 36 L 24 85 C 24 88.5 26.8 91 30.5 91 L 61.5 91 C 65.2 91 68 88.5 68 85 L 68 36" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.4" stroke-linejoin="round"/><path d="M 25 50 L 25 84.5 C 25 87.5 27.5 90 30.5 90 L 61.5 90 C 64.5 90 67 87.5 67 84.5 L 67 50 Z" fill="#009E73" fill-opacity="0.16"/><line x1="25" y1="50" x2="67" y2="50" stroke="#009E73" stroke-width="0.95"/><path d="M 40 20 C 38.4 22.8 38.4 24.5 40 24.5 C 41.6 24.5 41.6 22.8 40 20 Z" fill="#009E73"/><path d="M 52 25 C 50.4 27.8 50.4 29.5 52 29.5 C 53.6 29.5 53.6 27.8 52 25 Z" fill="#E69F00" stroke="#B45309" stroke-width="0.85"/><rect x="33" y="60" width="26" height="16" rx="8" fill="#56B4E9" fill-opacity="0.24" stroke="#0072B2" stroke-width="1.15" stroke-dasharray="2.4 2"/><circle cx="42" cy="68" r="2" fill="#0072B2"/><circle cx="51" cy="67" r="2" fill="#0072B2"/>`
      : `<path d="M 24 36 L 24 85 C 24 88.5 26.8 91 30.5 91 L 61.5 91 C 65.2 91 68 88.5 68 85 L 68 36" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.4" stroke-linejoin="round"/><path d="M 25 48 L 25 84.5 C 25 87.5 27.5 90 30.5 90 L 61.5 90 C 64.5 90 67 87.5 67 84.5 L 67 48 Z" fill="#56B4E9" fill-opacity="0.22"/><line x1="25" y1="48" x2="67" y2="48" stroke="#0072B2" stroke-width="0.95"/><path d="M 41 13 L 41 25 L 44.5 33 L 44.5 62 L 47.5 62 L 47.5 33 L 51 25 L 51 13 Z" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.25" stroke-linejoin="round"/><path d="M 39 67 A 8.5 8.5 0 0 0 53 67" fill="none" stroke="#D55E00" stroke-width="1.15" stroke-linecap="round"/><path d="M 34.5 72 A 13.5 13.5 0 0 0 57.5 72" fill="none" stroke="#D55E00" stroke-width="1.05" stroke-linecap="round"/>`;
    return wrap(`<g>${left}<text x="46" y="108" text-anchor="middle" font-size="8.4" fill="#475569">${esc(lCap)}</text></g><g><line x1="75" y1="59" x2="105" y2="59" stroke="#475569" stroke-width="1.3" stroke-linecap="round"/><path d="M 101.2 55.8 L 105.6 59 L 101.2 62.2" fill="none" stroke="#475569" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/><text x="90" y="50" text-anchor="middle" font-size="8.2" font-weight="600" fill="#475569">${esc(clTxt)}</text></g><g><rect x="114" y="18" width="26" height="6.5" rx="2" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.3"/><path d="M 116.5 24.5 L 116.5 74 L 123 87.5 C 124.5 90 129.5 90 131 87.5 L 137.5 74 L 137.5 24.5" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.45" stroke-linejoin="round"/><path d="M 117.5 40 L 117.5 73.5 L 122 83 L 132 83 L 136.5 73.5 L 136.5 40 Z" fill="#56B4E9" fill-opacity="0.28"/><line x1="117.5" y1="40" x2="136.5" y2="40" stroke="#0072B2" stroke-width="0.95"/><path d="M 120.5 79.5 Q 127 76.5 134.5 74.5 L 130.8 87 C 129.4 89.5 124.6 89.5 123.2 87 Z" fill="#7C5C47" fill-opacity="0.88" stroke="#1E293B" stroke-width="0.85"/><line x1="139" y1="56" x2="149" y2="56" stroke="#0072B2" stroke-width="1.05"/><text x="152" y="58.8" font-size="8.4" font-weight="600" fill="#0072B2">S</text><line x1="136" y1="83" x2="149" y2="83" stroke="#7C5C47" stroke-width="1.05"/><text x="152" y="85.8" font-size="8.4" font-weight="600" fill="#7C5C47">P</text><text x="134" y="108" text-anchor="middle" font-size="8.4" fill="#475569">Clarified</text></g>`, ` data-lysis-mode="${mode}"`);
  }
  if (kind === 'cleave') {
    const mw = String(d.mwco != null ? d.mwco : prep.mwco || '').trim(), mwTxt = mw ? (/kda/i.test(mw) ? sgClip(mw, 12) : `${sgClip(mw, 8)} kDa`) : 'Dialysis';
    const pr = String(d.protease != null ? d.protease : (prep.protease || cleaveProtease() || '')).trim(), prTxt = pr ? sgClip(pr, 11) : 'Protease';
    return wrap(`<g><path d="M 16 26 L 16 86 C 16 90 19 93 23 93 L 65 93 C 69 93 72 90 72 86 L 72 26" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.45" stroke-linejoin="round"/><path d="M 17 38 L 17 85.5 C 17 89 19.5 92 23.5 92 L 64.5 92 C 68.5 92 71 89 71 85.5 L 71 38 Z" fill="#56B4E9" fill-opacity="0.18"/><line x1="17" y1="38" x2="71" y2="38" stroke="#0072B2" stroke-width="0.9"/><rect x="27" y="21" width="34" height="6" rx="2" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.2"/><rect x="31" y="27" width="26" height="48" rx="3" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.25"/><rect x="34.5" y="33" width="19" height="36" rx="1.5" fill="#0072B2" fill-opacity="0.22" stroke="#0072B2" stroke-width="1.0" stroke-dasharray="2.2 1.6"/><rect x="36" y="86" width="16" height="3.6" rx="1.8" fill="#FFFFFF" stroke="#475569" stroke-width="1.0"/><text x="44" y="108" text-anchor="middle" font-size="8.4" fill="#475569">${esc(mwTxt)}</text></g><g><rect x="88" y="18" width="26" height="14" rx="3" fill="#E69F00" fill-opacity="0.32" stroke="#B45309" stroke-width="1.1"/><text x="101" y="27.8" text-anchor="middle" font-size="8.2" font-weight="600" fill="#B45309">Tag</text><line x1="114" y1="25" x2="122" y2="25" stroke="#1E293B" stroke-width="1.25"/><line x1="118" y1="15" x2="118" y2="22" stroke="#D55E00" stroke-width="1.15" stroke-dasharray="1.8 1.4"/><rect x="122" y="18" width="44" height="14" rx="3" fill="#0072B2" fill-opacity="0.22" stroke="#0072B2" stroke-width="1.15"/><text x="144" y="27.8" text-anchor="middle" font-size="8.2" font-weight="600" fill="#0072B2">Target</text><line x1="92" y1="36" x2="92" y2="66" stroke="#475569" stroke-width="1.25" stroke-linecap="round"/><path d="M 89.2 62.4 L 92 66.5 L 94.8 62.4" fill="none" stroke="#475569" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/><rect x="100" y="43" width="68" height="16" rx="8" fill="#D55E00" fill-opacity="0.11" stroke="#D55E00" stroke-width="0.95"/><text x="134" y="53.8" text-anchor="middle" font-size="8.2" font-weight="600" fill="#D55E00">${esc(prTxt)}</text><rect x="86" y="72" width="26" height="14" rx="3" fill="#E69F00" fill-opacity="0.22" stroke="#B45309" stroke-width="1.05" stroke-dasharray="2.4 1.4"/><text x="99" y="81.8" text-anchor="middle" font-size="8.2" fill="#B45309">Tag</text><text x="118.5" y="81.8" text-anchor="middle" font-size="8.4" font-weight="600" fill="#475569">+</text><rect x="125" y="72" width="44" height="14" rx="3" fill="#009E73" fill-opacity="0.22" stroke="#009E73" stroke-width="1.2"/><text x="147" y="81.8" text-anchor="middle" font-size="8.2" font-weight="600" fill="#009E73">Target</text><text x="130" y="108" text-anchor="middle" font-size="8.4" fill="#475569">Tag cleavage</text></g>`);
  }
  if (kind === 'btw_conc') {
    const mw = String(d.mwco || '').trim(), mwTxt = mw ? (/kda/i.test(mw) ? sgClip(mw, 13) : `${sgClip(mw, 9)} kDa`) : 'MWCO filter';
    const vi = numOr(d.vIn, 0), vo = numOr(d.vOut, 0), u = d.unit || 'mL';
    const pill = vi > 0 && vo > 0 ? sgClip(`${fmtAuto(vi)}→${fmtAuto(vo)} ${u}`, 13) : vo > 0 ? sgClip(`→ ${fmtAuto(vo)} ${u}`, 13) : 'Concentrate';
    return wrap(`<g><rect x="37" y="12" width="34" height="6.5" rx="2" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.3"/><path d="M 40 18.5 L 40 73 L 50 91 C 51.8 94 56.2 94 58 91 L 68 73 L 68 18.5" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.45" stroke-linejoin="round"/><path d="M 43.5 76 L 50.4 90.2 C 51.9 92.6 56.1 92.6 57.6 90.2 L 64.5 76 Z" fill="#56B4E9" fill-opacity="0.22"/><line x1="43.5" y1="76" x2="64.5" y2="76" stroke="#56B4E9" stroke-width="0.9"/><path d="M 43 22 L 43 60 L 49 69 L 59 69 L 65 60 L 65 22 Z" fill="#FFFFFF" stroke="#1E293B" stroke-width="1.25" stroke-linejoin="round"/><path d="M 43.8 49 L 43.8 59.6 L 49.4 68.2 L 58.6 68.2 L 64.2 59.6 L 64.2 49 Z" fill="#0072B2" fill-opacity="0.28"/><line x1="43.8" y1="49" x2="64.2" y2="49" stroke="#0072B2" stroke-width="1.0"/><line x1="46.5" y1="53" x2="51.5" y2="67" stroke="#0072B2" stroke-width="1.15" stroke-dasharray="2.2 1.6"/><line x1="61.5" y1="53" x2="56.5" y2="67" stroke="#0072B2" stroke-width="1.15" stroke-dasharray="2.2 1.6"/><line x1="54" y1="27" x2="54" y2="42" stroke="#475569" stroke-width="1.2" stroke-linecap="round"/><path d="M 51.2 38.8 L 54 42.6 L 56.8 38.8" fill="none" stroke="#475569" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M 54 71.2 C 52.7 73 52.7 74.3 54 74.3 C 55.3 74.3 55.3 73 54 71.2 Z" fill="#56B4E9"/></g><g><line x1="69" y1="58" x2="84" y2="58" stroke="#0072B2" stroke-width="1.05"/><text x="87" y="55" font-size="8.4" font-weight="600" fill="#0072B2">Retentate</text><text x="87" y="65.5" font-size="8.2" fill="#475569">${esc(mwTxt)}</text><line x1="66" y1="84" x2="84" y2="84" stroke="#475569" stroke-width="1.0" stroke-dasharray="2 1.5"/><text x="87" y="86.8" font-size="8.2" fill="#475569">Filtrate</text><rect x="86" y="21" width="78" height="17" rx="8.5" fill="#0072B2" fill-opacity="0.10" stroke="#0072B2" stroke-width="0.95"/><text x="125" y="32.5" text-anchor="middle" font-size="8.2" font-weight="600" fill="#0072B2">${esc(pill)}</text><text x="90" y="108" text-anchor="middle" font-size="8.4" fill="#475569">Spin concentrator</text></g>`);
  }
  if (kind === 'btw_dil') {
    const vi = numOr(d.vIn, 0), vo = numOr(d.vOut, 0), u = d.unit || 'mL';
    const pill = vi > 0 && vo > 0 ? sgClip(`${fmtAuto(vi)}→${fmtAuto(vo)} ${u}`, 13) : vo > 0 ? sgClip(`→ ${fmtAuto(vo)} ${u}`, 13) : '+ Buffer';
    return wrap(`<g><path d="M 49 10 L 59 10 L 56.5 29 L 51.5 29 Z" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.25" stroke-linejoin="round"/><path d="M 54 32.5 C 52.3 35.5 52.3 37.5 54 37.5 C 55.7 37.5 55.7 35.5 54 32.5 Z" fill="#56B4E9" stroke="#0072B2" stroke-width="0.85"/><path d="M 54 41.5 C 52.5 44 52.5 45.8 54 45.8 C 55.5 45.8 55.5 44 54 41.5 Z" fill="#56B4E9"/><path d="M 35 45 L 35 84 C 35 89 39 93 44 93 L 64 93 C 69 93 73 89 73 84 L 73 45" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.45" stroke-linejoin="round"/><path d="M 36 55 L 36 83.5 C 36 88 39.5 92 44.5 92 L 63.5 92 C 68.5 92 72 88 72 83.5 L 72 55 Z" fill="#56B4E9" fill-opacity="0.22"/><line x1="36" y1="55" x2="72" y2="55" stroke="#0072B2" stroke-width="1.0"/><line x1="36" y1="76" x2="72" y2="76" stroke="#0072B2" stroke-width="0.95" stroke-dasharray="2.5 2"/><line x1="54" y1="73" x2="54" y2="59" stroke="#0072B2" stroke-width="1.2" stroke-linecap="round"/><path d="M 51.2 62.2 L 54 58.6 L 56.8 62.2" fill="none" stroke="#0072B2" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></g><g><rect x="86" y="21" width="76" height="17" rx="8.5" fill="#56B4E9" fill-opacity="0.18" stroke="#0072B2" stroke-width="0.95"/><text x="124" y="32.5" text-anchor="middle" font-size="8.2" font-weight="600" fill="#0072B2">${esc(pill)}</text><line x1="74" y1="55" x2="86" y2="55" stroke="#0072B2" stroke-width="1.0"/><text x="89" y="58" font-size="8.4" font-weight="600" fill="#0072B2">Final vol.</text><line x1="74" y1="76" x2="86" y2="76" stroke="#475569" stroke-width="0.95" stroke-dasharray="2 1.5"/><text x="89" y="79" font-size="8.2" fill="#475569">Initial pool</text><text x="90" y="108" text-anchor="middle" font-size="8.4" fill="#475569">Pool dilution</text></g>`);
  }
  if (kind === 'btw_exch') {
    const dv = String(d.device || '').trim(), pill = dv ? sgClip(dv.split(',')[0], 13) : 'Desalt / Exch.', cap = d.caption ? sgClip(d.caption, 18) : 'Buffer exchange';
    return wrap(`<g><rect x="44" y="12" width="24" height="5" rx="1.5" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.25"/><path d="M 46 17 L 46 69 L 53.5 76 L 53.5 82 L 58.5 82 L 58.5 76 L 66 69 L 66 17 Z" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.4" stroke-linejoin="round"/><rect x="47" y="23" width="18" height="11" fill="#56B4E9" fill-opacity="0.22"/><line x1="47" y1="23" x2="65" y2="23" stroke="#0072B2" stroke-width="0.9"/><rect x="47" y="34" width="18" height="33" fill="#E2E8F0" fill-opacity="0.6"/><line x1="47" y1="34" x2="65" y2="34" stroke="#475569" stroke-width="0.95"/><line x1="47" y1="67" x2="65" y2="67" stroke="#475569" stroke-width="0.95"/><rect x="47" y="54" width="18" height="7" fill="#0072B2" fill-opacity="0.34"/><rect x="47" y="40" width="18" height="5" fill="#E69F00" fill-opacity="0.36"/><path d="M 56 84.5 C 54.6 86.8 54.6 88.2 56 88.2 C 57.4 88.2 57.4 86.8 56 84.5 Z" fill="#0072B2"/><path d="M 46 90 L 46 96 C 46 98 48 99.5 50.5 99.5 L 61.5 99.5 C 64 99.5 66 98 66 96 L 66 90" fill="#56B4E9" fill-opacity="0.22" stroke="#1E293B" stroke-width="1.25"/></g><g><line x1="67" y1="42.5" x2="84" y2="42.5" stroke="#B45309" stroke-width="1.0" stroke-dasharray="2 1.5"/><text x="87" y="45.2" font-size="8.2" fill="#B45309">Salts / small mol.</text><line x1="67" y1="57.5" x2="84" y2="57.5" stroke="#0072B2" stroke-width="1.1"/><text x="87" y="60.2" font-size="8.4" font-weight="600" fill="#0072B2">Protein (new buf.)</text><rect x="86" y="18" width="78" height="16" rx="8" fill="#009E73" fill-opacity="0.11" stroke="#009E73" stroke-width="0.95"/><text x="125" y="29" text-anchor="middle" font-size="8.2" font-weight="600" fill="#009E73">${esc(pill)}</text><text x="90" y="110" text-anchor="middle" font-size="8.4" fill="#475569">${esc(cap)}</text></g>`);
  }
  if (kind === 'btw_filt') {
    const dv = String(d.device || '').trim(), nt = String(d.note || '').trim(), pm = `${dv} ${nt}`.match(/(\d+(?:\.\d+)?)\s*(µm|μm|um|nm)\b/i);
    const pill = pm ? `${pm[1]} ${pm[2].toLowerCase() === 'nm' ? 'nm' : 'µm'}` : dv ? sgClip(dv.split(',')[0], 12) : 'Filter';
    return wrap(`<g><line x1="48" y1="11" x2="64" y2="11" stroke="#1E293B" stroke-width="1.5" stroke-linecap="round"/><line x1="56" y1="11" x2="56" y2="27" stroke="#475569" stroke-width="1.5"/><rect x="49" y="27" width="14" height="4" rx="1" fill="#475569"/><line x1="44" y1="20" x2="68" y2="20" stroke="#1E293B" stroke-width="1.4" stroke-linecap="round"/><rect x="47" y="20" width="18" height="31" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.4"/><rect x="48" y="31" width="16" height="19" fill="#56B4E9" fill-opacity="0.28"/><rect x="41" y="53" width="30" height="9" rx="4.5" fill="#009E73" fill-opacity="0.18" stroke="#1E293B" stroke-width="1.35"/><line x1="44" y1="57.5" x2="68" y2="57.5" stroke="#009E73" stroke-width="1.15" stroke-dasharray="2 1.5"/><rect x="54" y="62" width="4" height="5" fill="#CBD5E1" stroke="#1E293B" stroke-width="1.1"/><path d="M 56 70.2 C 54.6 72.5 54.6 74 56 74 C 57.4 74 57.4 72.5 56 70.2 Z" fill="#0072B2"/><path d="M 46 77 L 46 91 C 46 94 48.5 96 51.5 96 L 60.5 96 C 63.5 96 66 94 66 91 L 66 77" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.4"/><path d="M 47 83 L 47 90.8 C 47 93.2 49 95 51.5 95 L 60.5 95 C 63 95 65 93.2 65 90.8 L 65 83 Z" fill="#56B4E9" fill-opacity="0.32"/></g><g><rect x="86" y="21" width="76" height="17" rx="8.5" fill="#009E73" fill-opacity="0.11" stroke="#009E73" stroke-width="0.95"/><text x="124" y="32.5" text-anchor="middle" font-size="8.2" font-weight="600" fill="#009E73">${esc(pill)}</text><line x1="72" y1="57.5" x2="86" y2="57.5" stroke="#009E73" stroke-width="1.05"/><text x="89" y="60.2" font-size="8.4" font-weight="600" fill="#1E293B">Membrane filter</text><line x1="68" y1="87" x2="86" y2="87" stroke="#0072B2" stroke-width="1.0"/><text x="89" y="89.8" font-size="8.2" fill="#0072B2">Clarified sample</text><text x="90" y="109" text-anchor="middle" font-size="8.4" fill="#475569">Pre-load filtration</text></g>`);
  }
  if (kind === 'btw_hold') {
    const nt = String(d.note || '').trim(), tm = nt.match(/([−-]?\d+(?:\.\d+)?)\s*°\s*C/i);
    const pill = tm ? `${tm[1].replace('-', '−')} °C${/o\/n|overnight/i.test(nt) ? ' / O/N' : ''}` : /on\s+ice/i.test(nt) ? 'On ice' : nt ? sgClip(nt, 11) : 'Hold O/N';
    return wrap(`<g><path d="M 28 58 L 31 90 C 31.3 92.5 33 94 35.5 94 L 74.5 94 C 77 94 78.7 92.5 79 90 L 82 58" fill="#56B4E9" fill-opacity="0.16" stroke="#475569" stroke-width="1.2" stroke-linejoin="round"/><rect x="42" y="18" width="26" height="6.5" rx="2" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.3"/><path d="M 44.5 24.5 L 44.5 75 L 51 87.5 C 52.5 90 57.5 90 59 87.5 L 65.5 75 L 65.5 24.5" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.45" stroke-linejoin="round"/><path d="M 45.5 46 L 45.5 74.5 L 51.6 86.5 C 52.8 88.5 57.2 88.5 58.4 86.5 L 64.5 74.5 L 64.5 46 Z" fill="#0072B2" fill-opacity="0.22"/><line x1="45.5" y1="46" x2="64.5" y2="46" stroke="#0072B2" stroke-width="0.95"/></g><g><circle cx="126" cy="48" r="19" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.4"/><line x1="126" y1="33" x2="126" y2="36" stroke="#475569" stroke-width="1.0"/><line x1="126" y1="60" x2="126" y2="63" stroke="#475569" stroke-width="1.0"/><line x1="111" y1="48" x2="114" y2="48" stroke="#475569" stroke-width="1.0"/><line x1="138" y1="48" x2="141" y2="48" stroke="#475569" stroke-width="1.0"/><line x1="126" y1="48" x2="126" y2="38" stroke="#0072B2" stroke-width="1.5" stroke-linecap="round"/><line x1="126" y1="48" x2="134" y2="52" stroke="#0072B2" stroke-width="1.5" stroke-linecap="round"/><circle cx="126" cy="48" r="1.8" fill="#1E293B"/><rect x="94" y="75" width="64" height="16" rx="8" fill="#0072B2" fill-opacity="0.10" stroke="#0072B2" stroke-width="0.95"/><text x="126" y="86" text-anchor="middle" font-size="8.2" font-weight="600" fill="#0072B2">${esc(pill)}</text><text x="90" y="108" text-anchor="middle" font-size="8.4" fill="#475569">Held overnight</text></g>`);
  }
  if (kind === 'man_gravity') {
    const rs = String(d.resin || '').trim(), rsTxt = rs ? sgClip(rs.split(',')[0], 14) : 'Affinity resin';
    const ar = String(d.arrow || '').trim(), elTxt = ar ? sgClip(ar, 14) : 'Eluate';
    return wrap(`<g><path d="M 41 12 L 45 22 L 45 69 L 52 75 L 52 80 L 58 80 L 58 75 L 65 69 L 65 22 L 69 12" fill="none" stroke="#1E293B" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/><rect x="46" y="26" width="18" height="17" fill="#56B4E9" fill-opacity="0.22"/><line x1="46" y1="26" x2="64" y2="26" stroke="#0072B2" stroke-width="0.9"/><rect x="46" y="43" width="18" height="25" fill="#009E73" fill-opacity="0.18"/><line x1="46" y1="43" x2="64" y2="43" stroke="#009E73" stroke-width="1.0"/><circle cx="50" cy="49" r="1.7" fill="#009E73" fill-opacity="0.55"/><circle cx="56" cy="51" r="1.7" fill="#009E73" fill-opacity="0.55"/><circle cx="60.5" cy="48.5" r="1.7" fill="#009E73" fill-opacity="0.55"/><circle cx="52" cy="57" r="1.7" fill="#009E73" fill-opacity="0.55"/><circle cx="58" cy="58" r="1.7" fill="#009E73" fill-opacity="0.55"/><circle cx="50" cy="63.5" r="1.7" fill="#009E73" fill-opacity="0.55"/><circle cx="56" cy="64" r="1.7" fill="#009E73" fill-opacity="0.55"/><circle cx="61" cy="63" r="1.7" fill="#009E73" fill-opacity="0.55"/><line x1="46" y1="68" x2="64" y2="68" stroke="#1E293B" stroke-width="1.4"/><line x1="48" y1="77.5" x2="62" y2="77.5" stroke="#475569" stroke-width="1.4" stroke-linecap="round"/><path d="M 55 82.8 C 53.6 85.2 53.6 86.7 55 86.7 C 56.4 86.7 56.4 85.2 55 82.8 Z" fill="#0072B2"/><path d="M 45 89 L 45 96 C 45 98 47 99.5 49.5 99.5 L 60.5 99.5 C 63 99.5 65 98 65 96 L 65 89" fill="#0072B2" fill-opacity="0.22" stroke="#1E293B" stroke-width="1.3"/></g><g><line x1="66" y1="34" x2="84" y2="34" stroke="#475569" stroke-width="1.0"/><text x="87" y="36.8" font-size="8.2" fill="#475569">Wash / Elution</text><line x1="66" y1="55" x2="84" y2="55" stroke="#009E73" stroke-width="1.05"/><text x="87" y="57.8" font-size="8.4" font-weight="600" fill="#009E73">${esc(rsTxt)}</text><line x1="66" y1="93" x2="84" y2="93" stroke="#0072B2" stroke-width="1.05"/><text x="87" y="95.8" font-size="8.4" font-weight="600" fill="#0072B2">${esc(elTxt)}</text><text x="90" y="111" text-anchor="middle" font-size="8.4" fill="#475569">Gravity-flow column</text></g>`);
  }
  if (kind === 'man_batch') {
    const rs = String(d.resin || '').trim(), pill = rs ? sgClip(rs.split(',')[0], 15) : 'Resin slurry';
    return wrap(`<g><path d="M 32 34 A 30 30 0 0 1 76 28" fill="none" stroke="#475569" stroke-width="1.15" stroke-linecap="round"/><path d="M 72.5 25.5 L 76.8 28.2 L 73.2 31.4" fill="none" stroke="#475569" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><path d="M 80 76 A 30 30 0 0 1 36 82" fill="none" stroke="#475569" stroke-width="1.15" stroke-linecap="round"/><path d="M 39.5 84.5 L 35.2 81.8 L 38.8 78.6" fill="none" stroke="#475569" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/><g transform="rotate(-32 56 56)"><rect x="44" y="20" width="24" height="6.5" rx="2" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.3"/><path d="M 46 26.5 L 46 76 L 52.5 88.5 C 54 91 58 91 59.5 88.5 L 66 76 L 66 26.5" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.45" stroke-linejoin="round"/><path d="M 47 42 L 47 75.5 L 53 87.5 C 54.2 89.5 57.8 89.5 59 87.5 L 65 75.5 L 65 42 Z" fill="#56B4E9" fill-opacity="0.24"/><line x1="47" y1="42" x2="65" y2="42" stroke="#0072B2" stroke-width="0.9"/><circle cx="52" cy="52" r="2.2" fill="#009E73" stroke="#1E293B" stroke-width="0.85"/><circle cx="59" cy="58" r="2.2" fill="#009E73" stroke="#1E293B" stroke-width="0.85"/><circle cx="53" cy="66" r="2.2" fill="#009E73" stroke="#1E293B" stroke-width="0.85"/><circle cx="59" cy="73" r="2.2" fill="#009E73" stroke="#1E293B" stroke-width="0.85"/><circle cx="55" cy="81" r="2.0" fill="#009E73" stroke="#1E293B" stroke-width="0.85"/></g></g><g><rect x="90" y="24" width="80" height="17" rx="8.5" fill="#009E73" fill-opacity="0.11" stroke="#009E73" stroke-width="0.95"/><text x="130" y="35.5" text-anchor="middle" font-size="8.2" font-weight="600" fill="#009E73">${esc(pill)}</text><text x="130" y="59" text-anchor="middle" font-size="8.2" fill="#475569">End-over-end</text><text x="130" y="70" text-anchor="middle" font-size="8.2" fill="#475569">binding</text><text x="90" y="108" text-anchor="middle" font-size="8.4" fill="#475569">Batch affinity capture</text></g>`);
  }
  if (kind === 'man_precip') {
    const rs = String(d.resin || '').trim(), lTxt = rs ? sgClip(rs.split(',')[0], 13) : 'Salting out';
    const ar = String(d.arrow || '').trim(), rTxt = ar ? sgClip(ar, 12) : 'Resuspend';
    return wrap(`<g><path d="M 22 36 L 22 86 C 22 90 25 93 29 93 L 69 93 C 73 93 76 90 76 86 L 76 36" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.45" stroke-linejoin="round"/><path d="M 23 50 L 23 85.5 C 23 89 25.5 92 29.5 92 L 68.5 92 C 72.5 92 75 89 75 85.5 L 75 50 Z" fill="#56B4E9" fill-opacity="0.20"/><line x1="23" y1="50" x2="75" y2="50" stroke="#0072B2" stroke-width="0.9"/><rect x="43" y="18" width="4" height="4" transform="rotate(20 45 20)" fill="#E69F00" stroke="#B45309" stroke-width="0.85"/><rect x="52" y="25" width="4" height="4" transform="rotate(-15 54 27)" fill="#E69F00" stroke="#B45309" stroke-width="0.85"/><rect x="46" y="34" width="4" height="4" transform="rotate(35 48 36)" fill="#E69F00" stroke="#B45309" stroke-width="0.85"/><circle cx="36" cy="64" r="2.1" fill="#0072B2" fill-opacity="0.65"/><circle cx="49" cy="68" r="2.3" fill="#0072B2" fill-opacity="0.65"/><circle cx="61" cy="63" r="2.0" fill="#0072B2" fill-opacity="0.65"/><circle cx="42" cy="76" r="2.4" fill="#0072B2" fill-opacity="0.75"/><circle cx="56" cy="77" r="2.2" fill="#0072B2" fill-opacity="0.75"/><path d="M 24 85 Q 37 81 49 84 T 74 84 L 74 86 C 74 89 72 91.5 68.5 91.5 L 29.5 91.5 C 26 91.5 24 89 24 86 Z" fill="#0072B2" fill-opacity="0.55" stroke="#0072B2" stroke-width="0.85"/><text x="49" y="108" text-anchor="middle" font-size="8.4" fill="#475569">${esc(lTxt)}</text></g><g><line x1="82" y1="60" x2="104" y2="60" stroke="#475569" stroke-width="1.3" stroke-linecap="round"/><path d="M 100.2 56.8 L 104.6 60 L 100.2 63.2" fill="none" stroke="#475569" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/><text x="93" y="52" text-anchor="middle" font-size="8.2" font-weight="600" fill="#475569">× g</text></g><g><rect x="114" y="18" width="26" height="6.5" rx="2" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.3"/><path d="M 116.5 24.5 L 116.5 74 L 123 87.5 C 124.5 90 129.5 90 131 87.5 L 137.5 74 L 137.5 24.5" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.45" stroke-linejoin="round"/><path d="M 117.5 44 L 117.5 73.5 L 123.6 86.5 L 130.4 86.5 L 136.5 73.5 L 136.5 44 Z" fill="#E2E8F0" fill-opacity="0.45"/><path d="M 120 79 Q 127 76 135 74 L 130.8 87 C 129.4 89.5 124.6 89.5 123.2 87 Z" fill="#0072B2" fill-opacity="0.82" stroke="#1E293B" stroke-width="0.85"/><line x1="139" y1="81" x2="149" y2="81" stroke="#0072B2" stroke-width="1.05"/><text x="152" y="83.8" font-size="8.2" font-weight="600" fill="#0072B2">Ppt</text><text x="128" y="108" text-anchor="middle" font-size="8.4" fill="#475569">${esc(rTxt)}</text></g>`);
  }
  if (kind === 'final_storage') {
    const st = String(d.store != null ? d.store : prep.store || '').trim(), tm = st.match(/([−-]?\d+(?:\.\d+)?)\s*°\s*C/i);
    const tNum = tm ? parseFloat(tm[1].replace('−', '-')) : NaN;
    const frozen = !isNaN(tNum) ? tNum < 0 : (/flash[\s-]*froz|froz|\bln2\b|liquid\s*nitrogen|cryo/i.test(st) && !/room\s*temp|\bRT\b|on\s*ice/i.test(st));
    const badge = tm ? `${tm[1].replace('-', '−')} °C` : /liquid\s*nitrogen|\bln2\b/i.test(st) ? 'LN₂ / Frozen' : /on\s*ice/i.test(st) ? 'On ice' : /room\s*temp|\bRT\b/i.test(st) ? 'Room temp.' : st ? sgClip(st.split(',')[0], 10) : 'Stored';
    const fcRaw = d.finConc != null ? d.finConc : prep.finConc, fc = hasTxt(fcRaw) ? numOr(fcRaw, null) : null;
    const cap = fc != null && fc >= 0 ? `Purified · ${sig2(fc)} mg/mL` : 'Purified aliquots';
    const snow = frozen ? `<g transform="translate(138 44)" stroke="#0072B2" stroke-width="1.3" stroke-linecap="round" data-fin-snow="1"><line x1="0" y1="-11" x2="0" y2="11"/><line x1="-9.5" y1="-5.5" x2="9.5" y2="5.5"/><line x1="-9.5" y1="5.5" x2="9.5" y2="-5.5"/><circle cx="0" cy="0" r="2.2" fill="#FFFFFF"/></g>` : '';
    const by = frozen ? 67 : 49, ty = frozen ? 78.5 : 60.5;
    return wrap(`<g><rect x="26" y="27" width="18" height="7" rx="2" fill="#0072B2" fill-opacity="0.22" stroke="#1E293B" stroke-width="1.3"/><path d="M 28 34 L 28 77 C 28 80 30.5 82 33.5 82 L 36.5 82 C 39.5 82 42 80 42 77 L 42 34 Z" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.35"/><path d="M 29 53 L 29 76.8 C 29 79.2 31 81 33.5 81 L 36.5 81 C 39 81 41 79.2 41 76.8 L 41 53 Z" fill="#56B4E9" fill-opacity="0.34"/><line x1="29" y1="53" x2="41" y2="53" stroke="#0072B2" stroke-width="0.9"/><rect x="52" y="27" width="18" height="7" rx="2" fill="#0072B2" fill-opacity="0.22" stroke="#1E293B" stroke-width="1.3"/><path d="M 54 34 L 54 77 C 54 80 56.5 82 59.5 82 L 62.5 82 C 65.5 82 68 80 68 77 L 68 34 Z" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.35"/><path d="M 55 53 L 55 76.8 C 55 79.2 57 81 59.5 81 L 62.5 81 C 65 81 67 79.2 67 76.8 L 67 53 Z" fill="#56B4E9" fill-opacity="0.34"/><line x1="55" y1="53" x2="67" y2="53" stroke="#0072B2" stroke-width="0.9"/><rect x="78" y="27" width="18" height="7" rx="2" fill="#0072B2" fill-opacity="0.22" stroke="#1E293B" stroke-width="1.3"/><path d="M 80 34 L 80 77 C 80 80 82.5 82 85.5 82 L 88.5 82 C 91.5 82 94 80 94 77 L 94 34 Z" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.35"/><path d="M 81 53 L 81 76.8 C 81 79.2 83 81 85.5 81 L 88.5 81 C 91 81 93 79.2 93 76.8 L 93 53 Z" fill="#56B4E9" fill-opacity="0.34"/><line x1="81" y1="53" x2="93" y2="53" stroke="#0072B2" stroke-width="0.9"/><rect x="19" y="71" width="84" height="19" rx="3" fill="#E2E8F0" fill-opacity="0.85" stroke="#1E293B" stroke-width="1.3"/><line x1="23" y1="77" x2="99" y2="77" stroke="#94A3B8" stroke-width="0.9"/></g><g>${snow}<rect x="108" y="${by}" width="60" height="17" rx="8.5" fill="#0072B2" fill-opacity="0.10" stroke="#0072B2" stroke-width="0.95"/><text x="138" y="${ty}" text-anchor="middle" font-size="8.4" font-weight="600" fill="#0072B2">${esc(badge)}</text><text x="90" y="108" text-anchor="middle" font-size="8.4" fill="#475569">${esc(cap)}</text></g>`);
  }
  const nm = String(d.name || d.resin || '').trim(), pill = nm && nm !== 'Other step' ? sgClip(nm.split(',')[0], 13) : 'Step';
  return wrap(`<g><rect x="26" y="18" width="24" height="6" rx="2" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.3"/><path d="M 28.5 24 L 28.5 74 L 35 87 C 36.5 89.5 39.5 89.5 41 87 L 47.5 74 L 47.5 24" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.45" stroke-linejoin="round"/><path d="M 29.5 48 L 29.5 73.5 L 35.6 86 C 36.8 88 39.2 88 40.4 86 L 46.5 73.5 L 46.5 48 Z" fill="#56B4E9" fill-opacity="0.26"/><line x1="29.5" y1="48" x2="46.5" y2="48" stroke="#0072B2" stroke-width="0.9"/><text x="38" y="106" text-anchor="middle" font-size="8.4" fill="#475569">Input</text></g><g><line x1="56" y1="56" x2="122" y2="56" stroke="#475569" stroke-width="1.3" stroke-linecap="round"/><path d="M 118.2 52.8 L 122.6 56 L 118.2 59.2" fill="none" stroke="#475569" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/><rect x="54" y="34" width="70" height="16" rx="8" fill="#0072B2" fill-opacity="0.10" stroke="#0072B2" stroke-width="0.95"/><text x="89" y="45" text-anchor="middle" font-size="8.2" font-weight="600" fill="#0072B2">${esc(pill)}</text></g><g><rect x="128" y="18" width="24" height="6" rx="2" fill="#E2E8F0" stroke="#1E293B" stroke-width="1.3"/><path d="M 130.5 24 L 130.5 74 L 137 87 C 138.5 89.5 141.5 89.5 143 87 L 149.5 74 L 149.5 24" fill="#F8FAFC" stroke="#1E293B" stroke-width="1.45" stroke-linejoin="round"/><path d="M 131.5 54 L 131.5 73.5 L 137.6 86 C 138.8 88 141.2 88 142.4 86 L 148.5 73.5 L 148.5 54 Z" fill="#56B4E9" fill-opacity="0.28"/><line x1="131.5" y1="54" x2="148.5" y2="54" stroke="#0072B2" stroke-width="0.95"/><text x="140" y="106" text-anchor="middle" font-size="8.4" fill="#475569">Output</text></g>`);
}
/* the Concentrated panel: the NanoDrop numbers on top, the spectra of its readings below */
let NC_ALIGN = null;
function ncSVG(W, H, fs, aw, run){ const nf = fs*0.85, lh = nf*1.3, s = [], lines = ncLines(run), sp = ndFinalOf(run).filter(x => x.spec);
  /* the numbers sit on top; the spectra fill the rest of the panel as a small chart with both axes, as tall as the chromatograms beside it */
  const tf = fs*0.9, yTitleW = fs*1.4, L0 = fs*0.3;
  let y = nf*1.05; if (!lines.length) { s.push(`<text x="${r2(L0)}" y="${r2(y)}" font-size="${r2(nf)}" fill="#888888">Load the NanoDrop export</text>`); y += lh; }
  lines.forEach((o, i) => { const x = typeof o === 'string' ? {t: o} : o; s.push(`<text x="${r2(L0)}" y="${r2(y)}" font-size="${r2(i === 0 ? fs : nf)}"${i === 0 ? ' font-weight="bold"' : ''} fill="${x.c || '#000000'}">${esc(x.t)}</text>`); y += i === 0 ? fs*1.3 : lh; });
  if (!sp.length) { const rec = (run && prep.btw && prep.btw[run.id]) || {}, how = rec.how || 'conc', gk = ({conc: 'btw_conc', dil: 'btw_dil', exch: 'btw_exch', filt: 'btw_filt', hold: 'btw_hold'})[how] || 'btw_conc';
    const gy = y + fs*0.15, availW = Math.max(48, W - fs*0.5), availH = Math.max(38, H - gy - fs*0.25), gw = Math.min(availW, availH*(180/116), fs*18.5), gh = gw*(116/180), gx = Math.max(L0, (W - gw)/2);
    s.push(stepGlyphSVG(gk, {x: gx, y: gy, w: gw, h: gh, mwco: rec.mwco, vIn: rec.vIn, vOut: rec.vOut, device: rec.device, note: rec.note, unit: runVolUnit(run)})); PREP_USED = Math.min(H, gy + gh + fs*0.2); return s.join(''); }
  const xlo = 240, xhi = 340, pal = PAL[opt.palette] || PAL.okabe, ys = sp.flatMap(q => q.spec.ab.filter((v, i) => q.spec.wl[i] >= xlo && q.spec.wl[i] <= xhi)), y0 = Math.min(0, ...ys), y1 = Math.max(...ys)*1.08 || 1;
  const B = NC_ALIGN && NC_ALIGN.B > y + fs*3 ? NC_ALIGN.B : H - tf*2.9, T = Math.max(y + fs*0.3, NC_ALIGN ? NC_ALIGN.T : 0);
  let yt = ticks(y0, y1, 3); yt = fitTicks(yt, y0, y1, 3, B - T, 0, fs*1.28); if (yt.v.length > 1) yt.v = yt.v.filter(v => v > y0); const ytl = yt.v.map(v => fmt(v, yt.dec)), L = L0 + yTitleW + Math.max(...ytl.map(t => t.length))*tf*0.56 + 4, R = W - fs*0.9;
  const px = x => L + (x - xlo)/(xhi - xlo)*(R - L), py = v => B - (v - y0)/(y1 - y0)*(B - T), tl = fs*0.35;
  s.push(`<line x1="${r2(px(280))}" y1="${r2(T)}" x2="${r2(px(280))}" y2="${r2(B)}" stroke="#a0a0a0" stroke-width="${r2(aw*0.6)}" stroke-dasharray="2 2"/>`);
  sp.forEach((q, k) => { let d = ''; q.spec.wl.forEach((w, i) => { if (w < xlo || w > xhi) return; d += (d ? 'L' : 'M') + r2(px(w)) + ' ' + r2(py(q.spec.ab[i])); }); s.push(`<path d="${d}" fill="none" stroke="${sp.length > 1 ? pal[k % pal.length] : (opt.palette === 'gray' ? '#222222' : '#0072B2')}" stroke-width="${r2(Math.max(0.6, aw*1.1))}" stroke-linejoin="round"/>`); });
  s.push(`<g stroke="#000000" stroke-width="${r2(aw)}" fill="none"><path d="M${r2(L)} ${r2(T)}V${r2(B)}H${r2(R)}"/>`);
  [250, 280, 310, 340].forEach(w => s.push(`<line x1="${r2(px(w))}" y1="${r2(B)}" x2="${r2(px(w))}" y2="${r2(B + tl)}"/>`)); yt.v.forEach(v => s.push(`<line x1="${r2(L)}" y1="${r2(py(v))}" x2="${r2(L - tl)}" y2="${r2(py(v))}"/>`)); s.push('</g>');
  s.push(`<g font-size="${r2(tf)}" fill="#000000">`); [250, 280, 310, 340].forEach(w => s.push(`<text x="${r2(px(w))}" y="${r2(B + tl + 3 + fs*0.78)}" text-anchor="middle">${w}</text>`));
  yt.v.forEach((v, i) => s.push(`<text x="${r2(L - tl - 2)}" y="${r2(py(v) + tf*0.35)}" text-anchor="end">${ytl[i]}</text>`));
  s.push(`<text x="${r2((L + R)/2)}" y="${r2(B + tl + 7 + fs*1.93)}" text-anchor="middle">Wavelength (nm)</text><text transform="translate(${r2(L0 + tf*0.8)} ${r2((T + B)/2)}) rotate(-90)" text-anchor="middle">A (10 mm)</text></g>`);
  PREP_USED = H; return s.join(''); }
/* OD600 growth curves and optional full-spectrum absorbance plots (no smoothing, extrapolation, invented error bars, or phase assignment) */
function growthValidReadings(list){
  const a = Array.isArray(list) ? list : (Array.isArray(prep.growth) ? prep.growth : []);
  return a.filter(r => r && r.elapsed != null && isFinite(+r.elapsed) && r.correctedOd != null && isFinite(+r.correctedOd));
}
function growthPalette(){ const p = PAL[opt.palette] || PAL.okabe; return p === PAL.okabe ? ['#0072B2', '#D55E00', '#009E73', '#CC79A7', '#E69F00', '#56B4E9', '#1a1a1a'] : p; }
function buildGrowthCurveBody(o){
  const ox = o.ox || 0, oy = o.oy || 0, W = o.W || 360, H = o.H || 210, fs = o.fs || 10, aw = Math.max(0.6, o.aw || 0.85), tl = fs*0.42;
  const valid = growthValidReadings(o.readings);
  if (!valid.length) return `<text x="${r2(ox + W/2)}" y="${r2(oy + H/2)}" text-anchor="middle" font-size="${r2(fs)}" fill="#666666">No OD600 readings entered</text>`;
  const defCult = String(prep.strain || '').trim() ? `${String(prep.strain).trim()} culture` : 'Culture 1';
  const groups = new Map();
  valid.forEach(r => { const k = String(r.cultureId || defCult).trim() || defCult; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); });
  groups.forEach(arr => arr.sort((a, b) => (+a.elapsed) - (+b.elapsed)));
  const xs = valid.map(r => +r.elapsed), ys = valid.map(r => +r.correctedOd);
  const xMin = Math.min(0, ...xs), xMaxRaw = Math.max(...xs), xMax = xMaxRaw > xMin ? xMaxRaw * 1.06 : xMin + 1;
  const yMin = 0, yMaxRaw = Math.max(...ys), yMax = yMaxRaw > 0 ? yMaxRaw * 1.16 : 1;
  const tf = fs * 0.85;
  let yt = ticks(yMin, yMax, 4); yt = fitTicks(yt, yMin, yMax, 4, H * 0.65, 0, fs * 1.25);
  const ytl = yt.v.map(v => fmt(v, yt.dec)), maxYCh = Math.max(3, ...ytl.map(t => t.length));
  const L = ox + Math.max(fs * 4.4, fs * 1.7 + maxYCh * tf * 0.58 + tl + 6);
  const legNames = [...groups.keys()];
  const maxLegCh = groups.size > 1 ? Math.min(14, Math.max(4, ...legNames.map(n => n.length))) : 0;
  const legW = groups.size > 1 ? Math.min(W * 0.34, maxLegCh * tf * 0.55 + fs * 2.3) : 0;
  const R = ox + W - (groups.size > 1 ? legW + fs * 0.9 : Math.max(fs * 1.8, 14));
  const T = oy + Math.max(fs * 2.1, 18), B = oy + H - Math.max(fs * 3.1, 28);
  const pw = Math.max(24, R - L), ph = Math.max(24, B - T);
  const px = x => L + (x - xMin) / (xMax - xMin || 1) * pw, py = y => B - (y - yMin) / (yMax - yMin || 1) * ph;
  let xt = ticks(xMin, xMax, 5); xt = fitTicks(xt, xMin, xMax, 5, pw, 2, fs * 0.6);
  const s = [];
  s.push(`<g stroke="#e5e7eb" stroke-width="${r2(Math.max(0.4, aw * 0.6))}">`);
  yt.v.forEach(v => { if (v > yMin && v < yMax) s.push(`<line x1="${r2(L)}" y1="${r2(py(v))}" x2="${r2(R)}" y2="${r2(py(v))}"/>`); });
  s.push(`</g>`);
  const pal = growthPalette(), mMap = Object.fromEntries(OD_MARKERS), placed = [];
  let ci = 0;
  groups.forEach((arr, name) => {
    const col = pal[ci++ % pal.length];
    const d = arr.map((pt, i) => `${i ? 'L' : 'M'}${r2(px(+pt.elapsed))} ${r2(py(+pt.correctedOd))}`).join(' ');
    s.push(`<path d="${d}" fill="none" stroke="${col}" stroke-width="${r2(Math.max(1.2, aw * 1.45))}" stroke-linejoin="round" data-culture="${esc(name)}"/>`);
    arr.forEach(pt => {
      const X = px(+pt.elapsed), Y = py(+pt.correctedOd);
      s.push(`<circle cx="${r2(X)}" cy="${r2(Y)}" r="${r2(Math.max(2.3, fs * 0.26))}" fill="${col}" stroke="#ffffff" stroke-width="${r2(Math.max(0.5, aw * 0.7))}" data-pt-od="${pt.correctedOd}" data-pt-t="${pt.elapsed}"/>`);
      if (pt.marker && mMap[pt.marker]) {
        const lbl = mMap[pt.marker], mf = fs * 0.76, lw = lbl.length * mf * 0.56 + 4;
        const lx = Math.max(L + lw / 2, Math.min(R - lw / 2, X));
        const by = placeLabel(placed, lx - lw / 2, lx + lw / 2, Y - fs * 0.55, mf * 1.15, oy + mf * 1.15);
        s.push(`<g class="od-marker" data-marker="${esc(pt.marker)}"><line x1="${r2(X)}" y1="${r2(B)}" x2="${r2(X)}" y2="${r2(Y)}" stroke="#666666" stroke-width="${r2(Math.max(0.5, aw * 0.75))}" stroke-dasharray="2.5 2"/>` +
          (by != null ? `<text x="${r2(lx)}" y="${r2(by)}" text-anchor="middle" font-size="${r2(mf)}" fill="#222222">${esc(lbl)}</text>` : '') + `</g>`);
      }
    });
  });
  s.push(`<g stroke="#000000" stroke-width="${r2(aw)}" fill="none"><path d="M${r2(L)} ${r2(T)}V${r2(B)}H${r2(R)}"/>`);
  xt.v.forEach(v => s.push(`<line x1="${r2(px(v))}" y1="${r2(B)}" x2="${r2(px(v))}" y2="${r2(B + tl)}"/>`));
  yt.v.forEach(v => s.push(`<line x1="${r2(L)}" y1="${r2(py(v))}" x2="${r2(L - tl)}" y2="${r2(py(v))}"/>`));
  s.push(`</g><g font-size="${r2(tf)}" fill="#000000">`);
  xt.v.forEach(v => s.push(`<text x="${r2(px(v))}" y="${r2(B + tl + tf * 0.95)}" text-anchor="middle">${fmt(v, xt.dec)}</text>`));
  yt.v.forEach((v, i) => s.push(`<text x="${r2(L - tl - 3)}" y="${r2(py(v) + tf * 0.34)}" text-anchor="end">${ytl[i]}</text>`));
  s.push(`<text x="${r2((L + R) / 2)}" y="${r2(oy + H - fs * 0.55)}" text-anchor="middle" font-size="${r2(fs * 0.92)}">Elapsed time (h)</text>`);
  s.push(`<text transform="translate(${r2(ox + fs * 1.15)} ${r2((T + B) / 2)}) rotate(-90)" text-anchor="middle" font-size="${r2(fs * 0.92)}">Corrected OD600</text></g>`);
  if (groups.size > 1) {
    let ly = T + tf * 0.85, lx = R + fs * 0.65; ci = 0;
    groups.forEach((_, name) => {
      if (ly > B) return;
      const col = pal[ci++ % pal.length], disp = name.length > 14 ? name.slice(0, 13) + '…' : name;
      s.push(`<g font-size="${r2(tf * 0.92)}" fill="#000000"><line x1="${r2(lx)}" y1="${r2(ly - tf * 0.3)}" x2="${r2(lx + fs * 1.0)}" y2="${r2(ly - tf * 0.3)}" stroke="${col}" stroke-width="${r2(Math.max(1.2, aw * 1.45))}"/><circle cx="${r2(lx + fs * 0.5)}" cy="${r2(ly - tf * 0.3)}" r="${r2(Math.max(1.8, fs * 0.2))}" fill="${col}"/><text x="${r2(lx + fs * 1.3)}" y="${r2(ly)}">${esc(disp)}</text></g>`);
      ly += tf * 1.3;
    });
  }
  return s.join('');
}
function buildGrowthCurveSVG(o){
  const W = (o && o.W) || 360, H = (o && o.H) || 205, fs = (o && o.fs) || 10.5, font = FONTS[opt.font] || FONTS.Arial;
  return `<svg width="${r2(W)}" height="${r2(H)}" viewBox="0 0 ${r2(W)} ${r2(H)}" xmlns="http://www.w3.org/2000/svg" font-family="${esc(font)}" font-size="${r2(fs)}" data-chart="od-growth"><rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>${buildGrowthCurveBody(Object.assign({W, H, fs}, o))}</svg>`;
}
function growthSpecReadings(list){
  const a = Array.isArray(list) ? list : (Array.isArray(prep.growth) ? prep.growth : []);
  return a.filter(r => r && r.spec && Array.isArray(r.spec.wl) && Array.isArray(r.spec.ab) && r.spec.wl.length >= 2 && r.spec.wl.length === r.spec.ab.length);
}
function buildGrowthSpecBody(o){
  const sp = growthSpecReadings(o && o.readings);
  if (!sp.length) return '';
  const ox = o.ox || 0, oy = o.oy || 0, W = o.W || 360, H = o.H || 165, fs = o.fs || 10, aw = Math.max(0.6, o.aw || 0.85), tl = fs * 0.42, tf = fs * 0.85;
  let xMin = Infinity, xMax = -Infinity, yMin = 0, yMax = -Infinity;
  sp.forEach(r => r.spec.wl.forEach((w, i) => { const v = r.spec.ab[i]; if (w < xMin) xMin = w; if (w > xMax) xMax = w; if (v < yMin) yMin = v; if (v > yMax) yMax = v; }));
  if (!(xMax > xMin)) { xMin -= 10; xMax += 10; }
  yMax = yMax > yMin ? yMax * 1.15 : yMin + 0.5;
  let yt = ticks(yMin, yMax, 3); yt = fitTicks(yt, yMin, yMax, 3, H * 0.6, 0, fs * 1.25);
  const ytl = yt.v.map(v => fmt(v, yt.dec)), maxYCh = Math.max(3, ...ytl.map(t => t.length));
  const L = ox + Math.max(fs * 4.4, fs * 1.7 + maxYCh * tf * 0.58 + tl + 6), R = ox + W - Math.max(fs * 1.8, 14);
  const T = oy + Math.max(fs * 2.1, 18), B = oy + H - Math.max(fs * 3.1, 28);
  const pw = Math.max(24, R - L), ph = Math.max(24, B - T);
  const px = x => L + (x - xMin) / (xMax - xMin || 1) * pw, py = y => B - (y - yMin) / (yMax - yMin || 1) * ph;
  let xt = ticks(xMin, xMax, 5); xt = fitTicks(xt, xMin, xMax, 5, pw, 2, fs * 0.6);
  const s = [], pal = growthPalette();
  if (600 >= xMin && 600 <= xMax) {
    const x6 = px(600), mf = fs * 0.78, mw = textW('600 nm', mf), lx = Math.max(L + mw / 2, Math.min(R - mw / 2, x6)), mc = opt.palette === 'gray' ? '#444444' : '#D55E00';
    s.push(`<g class="od-mark-600"><line x1="${r2(x6)}" y1="${r2(T)}" x2="${r2(x6)}" y2="${r2(B)}" stroke="${mc}" stroke-width="${r2(Math.max(0.8, aw * 1.1))}" stroke-dasharray="3 2" data-mark-600="1"/><text x="${r2(lx)}" y="${r2(T - fs * 0.35)}" text-anchor="middle" font-size="${r2(mf)}" fill="${mc}">600 nm</text></g>`);
  }
  sp.forEach((r, idx) => {
    const d = r.spec.wl.map((w, i) => `${i ? 'L' : 'M'}${r2(px(w))} ${r2(py(r.spec.ab[i]))}`).join(' ');
    s.push(`<path d="${d}" fill="none" stroke="${pal[idx % pal.length]}" stroke-width="${r2(Math.max(1.0, aw * 1.25))}" stroke-linejoin="round"/>`);
  });
  s.push(`<g stroke="#000000" stroke-width="${r2(aw)}" fill="none"><path d="M${r2(L)} ${r2(T)}V${r2(B)}H${r2(R)}"/>`);
  xt.v.forEach(v => s.push(`<line x1="${r2(px(v))}" y1="${r2(B)}" x2="${r2(px(v))}" y2="${r2(B + tl)}"/>`));
  yt.v.forEach(v => s.push(`<line x1="${r2(L)}" y1="${r2(py(v))}" x2="${r2(L - tl)}" y2="${r2(py(v))}"/>`));
  s.push(`</g><g font-size="${r2(tf)}" fill="#000000">`);
  xt.v.forEach(v => s.push(`<text x="${r2(px(v))}" y="${r2(B + tl + tf * 0.95)}" text-anchor="middle">${fmt(v, xt.dec)}</text>`));
  yt.v.forEach((v, i) => s.push(`<text x="${r2(L - tl - 3)}" y="${r2(py(v) + tf * 0.34)}" text-anchor="end">${ytl[i]}</text>`));
  s.push(`<text x="${r2((L + R) / 2)}" y="${r2(oy + H - fs * 0.55)}" text-anchor="middle" font-size="${r2(fs * 0.92)}">Wavelength (nm)</text>`);
  s.push(`<text transform="translate(${r2(ox + fs * 1.15)} ${r2((T + B) / 2)}) rotate(-90)" text-anchor="middle" font-size="${r2(fs * 0.92)}">Absorbance</text></g>`);
  return s.join('');
}
function buildGrowthSpecSVG(o){
  const body = buildGrowthSpecBody(o || {}); if (!body) return '';
  const W = (o && o.W) || 360, H = (o && o.H) || 165, fs = (o && o.fs) || 10.5, font = FONTS[opt.font] || FONTS.Arial;
  return `<svg width="${r2(W)}" height="${r2(H)}" viewBox="0 0 ${r2(W)} ${r2(H)}" xmlns="http://www.w3.org/2000/svg" font-family="${esc(font)}" font-size="${r2(fs)}" data-chart="od-spectrum"><rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>${body}</svg>`;
}
function buildGrowthFig(){
  const S = style({}), W = Math.max(S.W, 240), topH = Math.max(S.H, 180), {fs, aw} = S;
  const hasSpec = growthSpecReadings().length > 0, botH = hasSpec ? Math.max(150, Math.round(topH * 0.78)) : 0, totH = topH + botH;
  const s = [svgHead(W, totH)];
  if (opt.bg) s.push(`<rect width="${r2(W)}" height="${r2(totH)}" fill="#ffffff"/>`);
  s.push(buildGrowthCurveBody({ox: 0, oy: 0, W, H: topH, fs, aw, readings: prep.growth}));
  if (hasSpec) s.push(buildGrowthSpecBody({ox: 0, oy: topH, W, H: botH, fs, aw, readings: prep.growth}));
  s.push('</svg>');
  return {svg: s.join(''), geo: {W, H: totH, growth: true}};
}
function condSVG(k, W, H, fs, aw, r){
  const nf = fs*0.85, lh = nf*1.28, m = k === 'manual' && r && r.man ? r.man : null;
  let gk = k === 'final' ? 'final_storage' : k, gInfo = {};
  if (m) { const mk = m.kind || 'column', rs = String(m.resin || '').trim(), prm = `${rs} ${m.elution || ''}`.match(/\b(ulp1|sumo\s*protease|tev|3c|prescission|thrombin|enterokinase|factor\s*xa)\b/i), mwm = rs.match(/(\d+(?:\.\d+)?)\s*kda/i);
    if (mk === 'column' || mk === 'gravity') { gk = 'man_gravity'; gInfo = {resin: rs, arrow: m.arrow}; }
    else if (mk === 'batch') { gk = 'man_batch'; gInfo = {resin: rs}; }
    else if (mk === 'precip') { gk = 'man_precip'; gInfo = {resin: rs, arrow: m.arrow}; }
    else if (mk === 'conc') { gk = 'btw_conc'; gInfo = {mwco: mwm ? mwm[1] : '', vOut: m.vol, unit: 'mL'}; }
    else if (mk === 'dialysis') { gk = prm ? 'cleave' : 'btw_exch'; gInfo = prm ? {mwco: mwm ? mwm[1] : '', protease: prm[1]} : {device: rs, caption: 'Dialysis / Exch.'}; }
    else { gk = 'man_custom'; gInfo = {name: m.name, resin: rs}; } }
  const rawLines = m ? manLines(m).map(x => typeof x === 'string' ? nbsp(x) : Object.assign({}, x, {t: nbsp(x.t)})) : prepLines(k);
  const wide = W >= fs*27, padL = fs*0.3;
  let gx, gy, gw, gh, tx, top, lines;
  if (wide) { gw = Math.min(W*0.5, Math.max(48, H - fs*0.5)*(180/116), fs*17); gh = gw*(116/180); gx = padL; gy = fs*0.2; tx = gx + gw + fs*0.75; top = fs*0.85;
    const room = Math.max(8, Math.floor((W - tx - fs*0.4)/(nf*0.56)));
    lines = rawLines.flatMap(o => { const x = typeof o === 'string' ? {t: o} : o; return wrapWords(x.t, x.sm ? Math.floor(room/0.85) : room).map((t, j) => ({t, c: x.c, sm: x.sm, gap: x.gap && j === 0})); }); }
  else { const room = Math.max(8, Math.floor((W - padL*2 - fs*0.2)/(nf*0.55)));
    lines = rawLines.flatMap(o => { const x = typeof o === 'string' ? {t: o} : o; return wrapWords(x.t, x.sm ? Math.floor(room/0.85) : room).map((t, j) => ({t, c: x.c, sm: x.sm, gap: x.gap && j === 0})); });
    const nLn = Math.max(1, lines.length), gapH = lines.reduce((t, o) => t + (o.gap ? nf*0.4 : 0), 0), txtH = nLn*lh + gapH + fs*0.45;
    const maxGh = Math.max(fs*4.6, H - txtH - fs*0.35); gw = Math.min(Math.max(48, W - fs*0.4), maxGh*(180/116), fs*16.5); gh = gw*(116/180); gx = Math.max(fs*0.2, (W - gw)/2); gy = fs*0.15; tx = padL; top = gy + gh + fs*0.25; }
  const s = [stepGlyphSVG(gk, Object.assign({x: gx, y: gy, w: gw, h: gh}, gInfo))];
  const emptyMsg = k === 'transform' ? 'Strain and selection not entered' : k === 'expr' ? 'Conditions not entered' : k === 'cleave' ? 'Protease and dialysis not entered' : k === 'final' ? 'Storage details not entered' : k === 'manual' ? 'Details not entered' : 'Method not entered';
  if (!lines.length) { const ey = top + nf*0.95; if (ey <= H - fs*0.1) { s.push(`<text x="${r2(tx)}" y="${r2(ey)}" font-size="${r2(nf)}" fill="#888888">${emptyMsg}</text>`); PREP_USED = Math.max(PREP_USED, ey + nf*0.35); } }
  let y = top + nf*0.95; lines.forEach(o => { if (o.gap) y += nf*0.4; if (y > H - fs*0.12) return; const f = o.sm ? Math.max(fs*0.75, nf*0.85) : nf; s.push(`<text x="${r2(tx)}" y="${r2(y)}" font-size="${r2(f)}" fill="${o.c || '#000000'}">${richLine(o.t, f)}</text>`); PREP_USED = Math.max(PREP_USED, y + nf*0.35); y += o.sm ? f*1.25 : lh; });
  PREP_USED = Math.max(PREP_USED, gy + gh + fs*0.15); return s.join('');
}
/* the construct as a schematic: promoter, operator, RBS, the ORF in its parts (drawn to scale in residues), terminator, then the plasmid and the sizes of each form */
function constructSVG(W, H, fs, aw){
  const m = constructModel(), s = []; if (!m) return `<text x="${r2(fs*0.3)}" y="${r2(fs*1.2)}" font-size="${r2(fs*0.85)}" fill="#888888">Add a sequence or GenBank file</text>`;
  const lf = fs*0.75, sf = fs*0.75, nf = fs*0.85, stroke = '#333333', sw = r2(Math.max(0.5, aw)), L = fs*0.3, R = W - fs*0.3;
  const bh = fs*1.45, labRow = lf*1.25, cutRow = m.cut ? lf*1.3 : 0, yLine = fs*0.6 + cutRow + labRow + bh/2;
  /* fixed widths for the regulatory parts, the rest for the ORF */
  const parts = []; if (m.prom) parts.push(['prom', fs*1.5]); if (m.lacO) parts.push(['lacO', fs*0.8]); if (m.rbs) parts.push(['rbs', fs*0.85]);
  const tailW = m.term ? fs*1.25 : fs*0.4, gapP = fs*0.25; let x = L + fs*0.15;
  const lead = parts.reduce((t, p) => t + p[1] + gapP, 0), orfW = Math.max(fs*5, R - x - lead - tailW - gapP), ah = Math.min(fs*0.9, orfW*0.12);
  s.push(`<line x1="${r2(L)}" y1="${r2(yLine)}" x2="${r2(R)}" y2="${r2(yLine)}" stroke="${stroke}" stroke-width="${sw}"/>`);
  const below = [];
  parts.forEach(([k, w]) => {
    if (k === 'prom') { const hx = x + fs*0.2, ty = yLine - bh*0.95; s.push(`<path d="M${r2(hx)} ${r2(yLine)}V${r2(ty)}H${r2(x + w - fs*0.35)}" fill="none" stroke="${stroke}" stroke-width="${sw}"/><path d="M${r2(x + w - fs*0.1)} ${r2(ty)}L${r2(x + w - fs*0.42)} ${r2(ty - fs*0.24)}V${r2(ty + fs*0.24)}Z" fill="${stroke}"/>`);
      s.push(`<text x="${r2(hx)}" y="${r2(ty - fs*0.35)}" font-size="${r2(lf)}" fill="#333333">${esc(m.prom)}</text>`); }
    else if (k === 'lacO') { s.push(`<rect x="${r2(x)}" y="${r2(yLine - fs*0.28)}" width="${r2(w)}" height="${r2(fs*0.56)}" fill="#ffffff" stroke="${stroke}" stroke-width="${sw}"/>`); below.push([x + w/2, 'lacO', 1]); }
    else { const rr = w*0.42; s.push(`<path d="M${r2(x + w/2 - rr)} ${r2(yLine)}A${r2(rr)} ${r2(rr)} 0 0 1 ${r2(x + w/2 + rr)} ${r2(yLine)}Z" fill="#ffffff" stroke="${stroke}" stroke-width="${sw}"/>`); below.push([x + w/2, 'RBS', 0]); }
    x += w + gapP; });
  /* the ORF: parts to scale in residues, but never narrower than a short label */
  const isGray = opt.palette === 'gray';
  const sg0 = i => m.segs[i].kind === 'prot' ? fs*1.1 : Math.min(orfW*0.3, textW(m.segs[i].name, lf) + fs*0.6);
  const n = m.tx.length, minW = fs*1.1, raw = m.segs.map(sg => (sg.b - sg.a + 1)/n*orfW), need = raw.map((w, i) => Math.max(sg0(i), w));
  /* the room taken by widened tags comes out of each part's width above its own minimum */
  const over = need.reduce((t, w) => t + w, 0) - orfW, big = need.map((w, i) => Math.max(0, w - sg0(i))), bigT = big.reduce((t, w) => t + w, 0) || 1;
  const ws = need.map((w, i) => w - over*(big[i]/bigT)), x0 = x, x1 = x + orfW, y0 = yLine - bh/2, y1 = yLine + bh/2;
  const fillOf = k => isGray ? (k === 'prot' ? '#e6e6e6' : k === 'his' ? '#bdbdbd' : '#d4d4d4') : (k === 'prot' ? lerpHex(TAG_COL.target, '#ffffff', 0.6) : k === 'his' ? lerpHex(TAG_COL.tagged, '#ffffff', 0.35) : lerpHex(TAG_COL.tagged, '#ffffff', 0.68));
  const clip = `cl-orf-${Math.round(x0*10)}`; s.push(`<defs><clipPath id="${clip}"><path d="M${r2(x0)} ${r2(y0)}H${r2(x1 - ah)}L${r2(x1)} ${r2(yLine)}L${r2(x1 - ah)} ${r2(y1)}H${r2(x0)}Z"/></clipPath></defs><g clip-path="url(#${clip})">`);
  let xx = x0; const segX = m.segs.map((sg, i) => { const a = xx; xx += ws[i]; return [a, xx]; });
  m.segs.forEach((sg, i) => s.push(`<rect x="${r2(segX[i][0])}" y="${r2(y0)}" width="${r2(segX[i][1] - segX[i][0] + 0.3)}" height="${r2(bh)}" fill="${fillOf(sg.kind)}"/>`));
  s.push('</g>');
  segX.slice(0, -1).forEach(([, b]) => s.push(`<line x1="${r2(b)}" y1="${r2(y0)}" x2="${r2(b)}" y2="${r2(y1)}" stroke="${stroke}" stroke-width="${r2(sw*0.6)}"/>`));
  s.push(`<path d="M${r2(x0)} ${r2(y0)}H${r2(x1 - ah)}L${r2(x1)} ${r2(yLine)}L${r2(x1 - ah)} ${r2(y1)}H${r2(x0)}Z" fill="none" stroke="${stroke}" stroke-width="${sw}"/>`);
  /* names inside their part when they fit, else above it */
  const above = [];
  m.segs.forEach((sg, i) => { const [a, b] = segX[i], room = (b - a) - (i === m.segs.length - 1 ? ah*0.7 : 0) - fs*0.2, nm = sg.name, w = textW(nm, lf);
    if (w <= room) s.push(`<text x="${r2(a + (b - a - (i === m.segs.length - 1 ? ah*0.5 : 0))/2)}" y="${r2(yLine + lf*0.36)}" text-anchor="middle" font-size="${r2(lf)}" fill="#000000">${esc(nm)}</text>`);
    else above.push([(a + b)/2, nm]); });
  let aboveN = 0; const cutX = m.cut ? (ci => ci < 0 ? null : m.cterm ? segX[ci][1] : segX[ci][0])(m.segs.findIndex(sg => sg.kind === 'prot')) : null;
  /* a name that would sit on the protease mark is left off: the lines under the drawing name every part */
  above.forEach(([cx0, nm]) => { const hw = textW(nm, lf)/2, cx = Math.max(x0 + hw, Math.min(x1 - hw, cx0)); if (cutX != null && cutX > cx - hw - fs*0.35 && cutX < cx + hw + fs*0.35) return; aboveN++; s.push(`<text x="${r2(cx)}" y="${r2(y0 - lf*0.35)}" text-anchor="middle" font-size="${r2(lf)}" fill="#000000">${esc(nm)}</text>`); });
  /* residue numbers at the ends and the boundaries */
  const ticks = [1].concat(m.segs.map(sg => sg.b)), tkX = [x0].concat(segX.map(p => p[1])); let lastX = -1e9;
  const endL = Math.min(R, x1) - textW(String(ticks[ticks.length - 1]) + ' aa', sf);
  tkX.forEach((X, i) => { const t = String(ticks[i]), w = textW(t + (i === tkX.length - 1 ? ' aa' : ''), sf), last = i === tkX.length - 1; if (last) X = x1; if (!last && (X - lastX < w + fs*0.3 || (i > 0 && X + w/2 > endL - fs*0.3))) return; lastX = X;
    s.push(`<text x="${r2(Math.min(R, X))}" y="${r2(y1 + sf*1.05)}" text-anchor="${i === 0 ? 'start' : i === tkX.length - 1 ? 'end' : 'middle'}" font-size="${r2(sf)}" fill="#555555">${t}${i === tkX.length - 1 ? ' aa' : ''}</text>`); });
  /* the protease cut: a small wedge above the boundary with its name */
  if (m.cut) { const ci = m.segs.findIndex(sg => sg.kind === 'prot'), bx = m.cterm ? segX[ci][1] : segX[ci][0], ty = y0 - (aboveN ? lf*1.25 : 0) - fs*0.2;
    s.push(`<path d="M${r2(bx)} ${r2(y0 - 0.5)}L${r2(bx - fs*0.28)} ${r2(ty - fs*0.45)}H${r2(bx + fs*0.28)}Z" fill="${isGray ? '#555555' : TAG_COL.contam}"/>`);
    const tw = textW(m.cut.name, lf), cx = Math.max(L + tw/2, Math.min((m.term ? x1 + gapP + fs*0.45 - 4*lf*0.3 - fs*0.3 : R) - tw/2, bx)); s.push(`<text x="${r2(cx)}" y="${r2(ty - fs*0.6)}" text-anchor="middle" font-size="${r2(lf)}" fill="${isGray ? '#222222' : lerpHex(TAG_COL.contam, '#000000', 0.25)}">${esc(m.cut.name)}</text>`); }
  x = x1 + gapP;
  if (m.term) { const tx = x + fs*0.45; s.push(`<path d="M${r2(tx)} ${r2(yLine)}V${r2(yLine - bh*0.8)}M${r2(tx - fs*0.38)} ${r2(yLine - bh*0.8)}H${r2(tx + fs*0.38)}" fill="none" stroke="${stroke}" stroke-width="${r2(sw*1.3)}"/>`); below.push([tx, 'term', 1]); }
  /* operator and terminator are named above the line, the RBS below it, so neighbours never run together */
  below.forEach(([cx, t, up]) => s.push(`<text x="${r2(up ? cx : Math.min(cx + sf*1.1, x0 - fs*0.75))}" y="${r2(up ? (t === 'lacO' ? yLine - fs*0.45 : yLine - bh*0.95 - fs*0.35) : y1 + sf*1.05)}" text-anchor="${up ? 'middle' : 'end'}" font-size="${r2(sf)}" fill="#555555">${t}</text>`));
  /* caption: plasmid, then each form with its mass */
  let y = y1 + fs*2.1; const room = Math.max(8, Math.floor((R - L)/(nf*0.5))), out = [];
  const head = [m.name, m.len ? `${numOr(m.len, 0).toLocaleString('en-US')} bp` : ''].filter(Boolean).join(', '), resT = m.res.length ? `${m.res.join(', ')} resistance` : '', sub = [m.backbone, m.backbone ? resT : resT.replace(/^./, c => c.toUpperCase()), m.ori.length ? (m.ori[0] ? `${m.ori[0]} ori` : 'ori') : ''].filter(Boolean).join(', ');
  if (head) wrapWords(nbsp(head), room).forEach((t, i) => out.push({t, b: i === 0 && !!m.name}));
  if (m.src !== 'gb') out.push({t: 'Drawn from the Protein section sequence', c: '#555555'});
  if (sub) wrapWords(nbsp(sub), room).forEach(t => out.push({t, c: '#444444'}));
  const tagTxtCol = isGray ? '#222222' : TAG_COL.tagged, targTxtCol = isGray ? '#222222' : lerpHex(TAG_COL.target, '#000000', 0.15);
  if (m.tagParts.length) { out.push({gap: true}); wrapWords(nbsp(`${m.tn} ${fmt(m.mTag, 1)} kDa`), room).forEach(t => out.push({t, col: tagTxtCol}));
    if (m.cut) { wrapWords(nbsp(`${m.pn} ${fmt(m.mProt, 1)} kDa (${m.protSeq.length} aa) after cleavage`), room).forEach(t => out.push({t, col: targTxtCol}));
      wrapWords(nbsp(`Free ${m.tagParts.join('-')} ${fmt(m.mFree, 1)} kDa`), room).forEach(t => out.push({t, c: '#555555'})); }
    else wrapWords(nbsp(`${m.pn} ${fmt(m.mProt, 1)} kDa (${m.protSeq.length} aa) without the tag, no protease site found`), room).forEach(t => out.push({t, c: '#555555'}));
    const e1 = seqA280(m.protSeq); wrapWords(nbsp(`Cleaved: pI ${fmt(m.pi, 1)}${e1 ? `, A280 (1 mg/mL) ${fmt(e1, 2)}` : ''}`), room).forEach(t => out.push({t, c: '#444444'})); }
  else out.push({t: nbsp(`${m.pn} ${fmt(m.mTag, 1)} kDa`), col: targTxtCol});
  /* when the plasmid's ORF and the Protein section disagree, the figure says which one the gel sizes come from */
  if (FIG_SCREEN && m.src === 'gb' && m.match && !m.match.ok) out.push({t: 'Gel sizes use the Protein section, not this ORF (not in exports)', col: '#9a3b3b'});
  out.forEach(o => { if (o.gap) { y += nf*0.35; return; } if (y > H - fs*0.1) return; s.push(`<text x="${r2(L)}" y="${r2(y)}" font-size="${r2(nf)}"${o.b ? ' font-weight="bold"' : ''} fill="${o.col || o.c || '#000000'}">${richLine(o.t, nf)}</text>`); PREP_USED = Math.max(PREP_USED, y + nf*0.35); y += nf*1.25; });
  return s.join('');
}
function structPanelSVG(W, H, fs, aw){
  if (!struct || !struct.chains || !struct.chains.length) return `<text x="${r2(fs*0.3)}" y="${r2(fs*1.2)}" font-size="${r2(fs*0.85)}" fill="#888888">Load a PDB or mmCIF structure</text>`;
  const pr = projectStruct(struct); if (!pr) return '';
  const L = fs*0.3, R = Math.max(L + 20, W - fs*0.3), nf = fs*0.85, sf = fs*0.78, lh = nf*1.25, maxW = R - L;
  const isGray = opt.palette === 'gray', cols = isGray ? PAL.gray : STRUCT_COLS;
  const fitS = (t, f) => { let q = String(t || '').trim(); if (textW(q, f) <= maxW) return q; while (q.length > 3 && textW(q + '…', f) > maxW) q = q.slice(0, -1).trim(); return q + '…'; };
  const room = Math.max(8, Math.floor(maxW/(nf*0.56))), m = auMass(struct);
  const head = [struct.code, `${struct.chains.length} chain${struct.chains.length === 1 ? '' : 's'}`, m.all > 0 ? `${fmt(m.all/1000, 1)} kDa` : ''].filter(Boolean).join(', ');
  const det = [struct.method ? struct.method.toLowerCase().replace(/^./, c => c.toUpperCase()) : (struct.pred || (struct.src === 'file' && !/^[0-9][A-Z0-9]{3}$/.test(struct.code || ''))) ? 'Predicted model' : '', struct.res && `${struct.res} Å`].filter(Boolean).join(', ');
  const cap = [];
  wrapWords(nbsp(head), room).slice(0, 2).forEach((t, i) => cap.push({t: fitS(t, nf), f: nf, b: i === 0, c: '#000000'}));
  if (det) wrapWords(nbsp(det), Math.max(8, Math.floor(maxW/(sf*0.56)))).slice(0, 1).forEach(t => cap.push({t: fitS(t, sf), f: sf, c: '#444444'}));
  const capH = cap.reduce((t, o) => t + (o.f === sf ? sf*1.25 : lh), 0) + fs*0.35;
  const inBand = prep.structPos === 'start' && opt.wfLayout !== 'row', barRes = H >= fs*7.5 ? fs*1.65 : fs*0.3;
  const availW = Math.max(20, maxW - fs*0.4), maxPlotH = inBand ? Math.min(H - capH - barRes - fs*0.3, fs*7.6) : Math.min(H - capH - barRes - fs*0.3, W*0.78);
  const availH = Math.max(fs*3.2, maxPlotH), dx = Math.max(1, pr.x1 - pr.x0), dy = Math.max(1, pr.y1 - pr.y0), kk = Math.min(availW/dx, availH/dy);
  const plotW = dx*kk, plotH = dy*kk, ox = L + (maxW - plotW)/2;
  const extraY = opt.wfLayout === 'row' ? Math.max(0, H - (plotH + barRes + capH + fs*0.4))*0.35 : 0, oy = fs*0.25 + extraY;
  const X = q => ox + (q[0] - pr.x0)*kk, Y = q => oy + (pr.y1 - q[1])*kk, dz = (pr.z1 - pr.z0) || 1;
  const lw = Math.max(0.55, Math.min(1.45, kk*1.05)), col = ci => cols[ci % cols.length];
  const s = [`<g data-wf-struct="${esc(struct.code || 'model')}" stroke-linecap="round" fill="none">`];
  pr.segs.forEach(g => { const t = (pr.z1 - g.z)/dz; s.push(`<line x1="${r2(X(g.a))}" y1="${r2(Y(g.a))}" x2="${r2(X(g.b))}" y2="${r2(Y(g.b))}" stroke="${lerpHex(col(g.ci), '#ffffff', 0.52*t)}" stroke-width="${r2(lw*(1.15 - 0.45*t))}"/>`); });
  s.push('</g>');
  const bl = 10*kk, showBar = H >= fs*7.5 && bl >= fs*1.0 && bl <= maxW*0.48;
  let y = oy + plotH;
  if (showBar) {
    const halfTw = Math.max(bl/2, textW('10 Å', sf)/2 + 1), bx2 = Math.min(R, Math.max(L + bl, R - (halfTw - bl/2))), bx1 = bx2 - bl, by = oy + plotH + fs*0.42;
    s.push(`<line x1="${r2(bx1)}" y1="${r2(by)}" x2="${r2(bx2)}" y2="${r2(by)}" stroke="#000000" stroke-width="${r2(Math.max(0.6, aw*1.25))}"/><text x="${r2((bx1 + bx2)/2)}" y="${r2(by + sf*1.05)}" text-anchor="middle" font-size="${r2(sf)}" fill="#000000">10 Å</text>`);
    y = by + sf*1.35;
  }
  y += nf*1.0;
  cap.forEach(o => { if (y > H - fs*0.12) return; s.push(`<text x="${r2(L)}" y="${r2(y)}" font-size="${r2(o.f)}"${o.b ? ' font-weight="bold"' : ''} fill="${o.c}">${esc(o.t)}</text>`); PREP_USED = Math.max(PREP_USED, y + o.f*0.35); y += o.f === sf ? sf*1.25 : lh; });
  PREP_USED = Math.max(PREP_USED, oy + plotH + fs*0.2);
  return s.join('');
}

