/* ---------- activity assays: data model ---------- */
let assays = [];
const KAT_PER_U = 1000/60;
const ASSAY_PROTOCOL_DEF = {substrate: '', substrateConc: '', buffer: '', pH: null, pHTemp: null, tempC: null, wavelengthNm: null, eps_mM: null, pathCm: 1, stoichiometry: null, rxnVolMl: null, enzVolMl: null, protCvPct: null, unitDef: '', readoutKind: 'abs'};
const ASSAY_FIT_DEF = {model: 'mm', enzConc_uM: null, activeSitesPerMol: 1, weight: 'none', inhibUnit: 'mM', cpSubstrate: null, cpKm: null};
const ASSAY_STANDARD_DEF = {model: 'linear', concUnit: 'mg/mL', signalLabel: ''};
const ASSAY_DISPLAY_DEF = {visible: true, placement: 'track', color: '#D55E00', showErr: 'sd', yUnit: 'U/mL', logX: false};
const ASSAY_DEF = {
  id: '', name: '', kind: 'continuous', stepId: '', runId: '', stage: 'pool',
  rawUnit: '',
  replicates: [], blanks: [], dilution: 1,
  volumes: {assay: null, sample: null, unit: 'uL'},
  optics: {wavelength: null, epsilon: null, pathCm: 1, stoichiometry: 1},
  proteinOverride: {conc: null, concSd: null, mass: null, massSd: null, vol: null, volSd: null, unit: 'mg/mL'},
  kinetics: {substrate: '', unit: 'mM', vUnit: '', points: []},
  fit: {model: 'mm', enzConc_uM: null, activeSitesPerMol: 1, weight: 'none', inhibUnit: 'mM', cpSubstrate: null, cpKm: null},
  conditions: {buffer: '', temp: '', ph: ''},
  notes: '', hide: false, signalDecreases: false
};
function assayClone(v){
  if (Array.isArray(v)) return v.map(assayClone);
  if (v && typeof v === 'object') {
    const o = {};
    Object.keys(v).forEach(k => { if (k[0] !== '_' && typeof v[k] !== 'function') o[k] = assayClone(v[k]); });
    return o;
  }
  return v;
}
function makeAssay(obj, noAlloc){
  const s = (obj && typeof obj === 'object' && !Array.isArray(obj)) ? assayClone(obj) : {};
  const sub = (def, v) => Object.assign({}, assayClone(def), (v && typeof v === 'object' && !Array.isArray(v)) ? v : {});
  const list = v => Array.isArray(v) ? v.filter(x => x !== null && x !== undefined) : [];
  const out = Object.assign(assayClone(ASSAY_DEF), s);
  const rawId = s.id == null ? '' : String(s.id).trim();
  out.id = rawId || (noAlloc ? '' : nextUid('a'));
  if (!noAlloc && rawId) { const m = UID_RE.exec(out.id); if (m && +m[1] >= uid) uid = +m[1] + 1; }
  out.name = s.name == null ? '' : String(s.name);
  out.kind = (s.kind == null || s.kind === '') ? ASSAY_DEF.kind : String(s.kind);
  out.stepId = s.stepId == null ? '' : String(s.stepId);
  out.runId = s.runId == null ? '' : String(s.runId);
  out.stage = (s.stage == null || s.stage === '') ? ASSAY_DEF.stage : String(s.stage);
  out.rawUnit = s.rawUnit == null ? '' : String(s.rawUnit);
  out.replicates = list(s.replicates);
  out.blanks = list(s.blanks);
  out.dilution = numOr(s.dilution, ASSAY_DEF.dilution);
  out.volumes = sub(ASSAY_DEF.volumes, s.volumes);
  out.optics = sub(ASSAY_DEF.optics, s.optics);
  out.proteinOverride = sub(ASSAY_DEF.proteinOverride, s.proteinOverride);
  out.kinetics = sub(ASSAY_DEF.kinetics, s.kinetics);
  out.kinetics.points = list(out.kinetics.points);
  out.fit = sub(ASSAY_DEF.fit, s.fit || (s.kinetics && s.kinetics.fit));
  out.conditions = sub(ASSAY_DEF.conditions, s.conditions);
  const e0 = Array.isArray(s.entries) && s.entries[0] && typeof s.entries[0] === 'object' ? s.entries[0] : null;
  out.mode = ['fractions', 'steps', 'kinetics', 'profile', 'standard'].includes(s.mode) ? s.mode : e0 ? ('role' in e0 ? 'standard' : 'conc' in e0 ? 'kinetics' : 'fracLabel' in e0 ? 'fractions' : ('group' in e0 || 'xLabel' in e0) ? 'profile' : 'steps') : (Array.isArray(out.kinetics && out.kinetics.points) && out.kinetics.points.length ? 'kinetics' : 'steps');
  out.standard = sub(ASSAY_STANDARD_DEF, s.standard);
  out.protocol = sub(ASSAY_PROTOCOL_DEF, s.protocol);
  out.entries = list(s.entries).filter(e => e && typeof e === 'object').map(e => Object.assign({}, e, Array.isArray(e.rawVals) ? {rawVals: e.rawVals.slice()} : {}));
  out.display = sub(ASSAY_DISPLAY_DEF, s.display);
  out.notes = s.notes == null ? '' : String(s.notes);
  out.hide = !!s.hide;
  out.signalDecreases = !!s.signalDecreases;
  return out;
}
