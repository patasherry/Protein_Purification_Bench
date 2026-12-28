/* ---------- projects: everything in one JSON file ---------- */
const SCHEMA_VERSION = 1;
/* the build a figure or project came from (#1844): shown on Home and written into every saved and exported project as appVersion,
   so results made before a scientific fix can be told apart. Calendar version; bump it when a change to reported numbers merges. */
const APP_VERSION = '2026.12.17';
{ const v = document.getElementById('appVersion'); if (v) v.textContent = 'Version ' + APP_VERSION; }
const plain = o => { const out = {}; Object.keys(o).forEach(k => { if (k[0] === '_' || typeof o[k] === 'function') return; if ((k === 'injX' || k === 'injShift' || k === 'pathFromFile' || k === 'shift' || k === 'poolConc' || k === 'poolFinalVol' || k === 'ndFinalVol') && !Object.prototype.hasOwnProperty.call(o, k)) return; out[k] = o[k]; }); return out; };
function clonePlain(v){
  if (Array.isArray(v)) return v.map(clonePlain);
  if (!v || typeof v !== 'object' || (typeof Element !== 'undefined' && v instanceof Element) || (typeof HTMLCanvasElement !== 'undefined' && v instanceof HTMLCanvasElement) || ArrayBuffer.isView(v)) return ArrayBuffer.isView(v) ? Array.from(v) : v;
  const o = {}; Object.keys(v).forEach(k => { if (typeof v[k] !== 'function') o[k] = clonePlain(v[k]); }); return o;
}
/* Co-located entity defaults, serialization, and deserialization (Run, Gel, Prep, NanoDrop, SecCal, Trace) */
const ENTITY_CODECS = {
  Run: {
    def: {color: RUN_COLORS.uv, uvi: 0, xmin: '', xmax: '', ymin: '', ymax: '', shade: '', inWf: true, integ: [], secMode: 'auto', show260: false, secAxis: '', fracs: [], shift: 0, blankId: ''},
    toJSON(r, forFile){
      const c = plain(r); if (forFile) delete c.blobId;
      ['shift', 'injX', 'injShift', 'pathFromFile', 'isStd', 'poolConc', 'poolFinalVol', 'ndFinalVol'].forEach(k => {
        if (Object.prototype.hasOwnProperty.call(r, k) && r[k] !== undefined) c[k] = r[k];
      });
      return c;
    },
    fromJSON(r){
      const rc = Object.assign({}, ENTITY_CODECS.Run.def, clonePlain(r));
      rc.blankId = r && typeof r.blankId === 'string' ? r.blankId : '';
      rc.fracs = Array.isArray(r.fracs) ? clonePlain(r.fracs) : r.fracs ? [clonePlain(r.fracs)] : [];
      rc.integ = Array.isArray(r.integ) ? clonePlain(r.integ) : [];
      /* phase marks and extra curves from a file (#1821, #1944): a partial, hand-edited or older project could carry them in a shape the
         figure code cannot draw, which crashed render and left the project blank. Keep only well-formed ones. */
      rc.phases = Array.isArray(r.phases) ? r.phases.filter(e => e && typeof e === 'object' && isFinite(+e.x)).map(e => Object.assign({}, clonePlain(e), {x: +e.x})) : [];
      const isFin = n => (typeof n === 'number' && isFinite(n)) || (typeof n === 'string' && n.trim() !== '' && isFinite(+n));
      const okCurve = v => !!v && typeof v === 'object' && !Array.isArray(v) && Array.isArray(v.xs) && Array.isArray(v.ys) && v.xs.length > 0 && v.xs.length === v.ys.length && v.xs.every(isFin) && v.ys.every(isFin);
      Object.keys(rc).forEach(k => { if (k === 'uvs') return; const v = rc[k]; if (/^(?:grad|cond|flow|pres|pressure|temp|pH|ph|uvpath|uv\d{3})$/.test(k) || (v && typeof v === 'object' && !Array.isArray(v) && ('xs' in v || 'ys' in v))) { if (!okCurve(v)) rc[k] = null; else { if (v.xs.some(x => typeof x !== 'number')) v.xs = v.xs.map(Number); if (v.ys.some(y => typeof y !== 'number')) v.ys = v.ys.map(Number); } } });
      if (typeof rc.peaks === 'string') rc.peaks = parsePeaks(rc.peaks);
      if (!Object.prototype.hasOwnProperty.call(r, 'injX') && Object.prototype.hasOwnProperty.call(r, 'injShift')) rc.injX = r.injShift;
      if ((!Object.prototype.hasOwnProperty.call(rc, 'injShift') || rc.injShift == null) && Object.prototype.hasOwnProperty.call(rc, 'injX') && rc.injX != null) {
        if (isSec(rc) || secGuess(rc)) rc.injShift = rc.injX;
      }
      if (!Object.prototype.hasOwnProperty.call(rc, 'shift') || rc.shift == null) rc.shift = 0;
      rc.secAuto = r && r.secAuto !== undefined ? r.secAuto : secGuess(rc);
      if (rc.secAuto && (r == null || r.crop === undefined)) rc.crop = 'peaks';
      if (/standard|\bstds?\b|calib|\bgf ?std/i.test((rc.file || '') + ' ' + (rc.method || ''))) {
        if (!r || r.inWf === undefined) rc.inWf = false;
        if (!r || r.isStd === undefined) rc.isStd = true;
      }
      return rc;
    }
  },
  Gel: {
    def: {rot: 0, fine: 0, cl: 0, cr: 0, ct: 0, cb: 0, black: 0, white: 255, invert: false, color: false, nLanes: 10, labels: 'M, 1, 2, 3, 4, 5, 6, 7, 8, 9', assign: [], preset: 'biorad', ladder: LADDERS.biorad.v, marks: [], tags: [], edits: {added: [], removed: []}, stain: 'other', sigMode: '', srgbLin: false, prepDef: {}, lanePrep: {}, runId: '', crop: {l: 0, r: 1, t: 0, b: 1}, rawHiClip: true, rawLoClip: true},
    toJSON(g, forFile){
      const o = plain(g);
      ['src', 'thumb', 'out', 'pix', 'hist', 'crop', 'cropPrev', 'bandHist'].forEach(k => delete o[k]);
      o.prepDef = g && g.prepDef && typeof g.prepDef === 'object' && !Array.isArray(g.prepDef) ? clonePlain(g.prepDef) : {};
      o.lanePrep = g && g.lanePrep && typeof g.lanePrep === 'object' && !Array.isArray(g.lanePrep) ? clonePlain(g.lanePrep) : {};
      const img16 = g && typeof (g._image16 || g.image16) === 'string' ? (g._image16 || g.image16) : '';
      if (forFile) {
        let img = g._img || g.image || '';
        if (!img && g.src) { try { /* always PNG: a JPEG copy of a large gel read differently after export and import (#1324, #1426). JPEG only if the browser cannot make the PNG. */
          img = g.src.toDataURL('image/png'); if (img.length < 100) img = g.src.toDataURL('image/jpeg', 0.95); g._img = img; } catch (e) {} }
        delete o.image; o.image = img; delete o.imageId;
        if (img16) o.image16 = img16; else delete o.image16;
        delete o.image16Id;
      } else if (img16) o.image16 = img16;
      return o;
    },
    fromJSON(sg, fallbackPreset){
      const g = Object.assign({}, ENTITY_CODECS.Gel.def, clonePlain(sg));
      if (sg && sg.src) g.src = sg.src;
      const preset = sg && sg.preset && LADDERS[sg.preset] ? sg.preset : (fallbackPreset && LADDERS[fallbackPreset] ? fallbackPreset : 'biorad');
      const defLad = (LADDERS[preset] || LADDERS.biorad).v;
      Object.assign(g, {
        name: sg && sg.name != null && sg.name !== '' ? String(sg.name) : 'Gel',
        rot: sg && sg.rot != null ? sg.rot : 0, fine: sg && sg.fine != null ? sg.fine : 0,
        cl: sg && sg.cl != null ? sg.cl : 0, cr: sg && sg.cr != null ? sg.cr : 0, ct: sg && sg.ct != null ? sg.ct : 0, cb: sg && sg.cb != null ? sg.cb : 0,
        black: sg && sg.black != null ? sg.black : 0, white: sg && sg.white != null ? sg.white : 255,
        invert: !!(sg && sg.invert), color: !!(sg && sg.color),
        nLanes: sg && sg.nLanes != null ? sg.nLanes : 10,
        labels: sg && sg.labels != null ? clonePlain(sg.labels) : ENTITY_CODECS.Gel.def.labels,
        preset,
        ladder: sg && (typeof sg.ladder === 'string' || Array.isArray(sg.ladder)) ? clonePlain(sg.ladder) : defLad,
        runId: sg && sg.runId != null ? String(sg.runId) : '',
        crop: sg && sg.crop && typeof sg.crop === 'object' && !Array.isArray(sg.crop) ? Object.assign({l: 0, r: 1, t: 0, b: 1}, clonePlain(sg.crop)) : {l: 0, r: 1, t: 0, b: 1},
        marks: sg && Array.isArray(sg.marks) ? clonePlain(sg.marks) : [],
        assign: sg && Array.isArray(sg.assign) ? clonePlain(sg.assign) : [],
        tags: sg && Array.isArray(sg.tags) ? clonePlain(sg.tags) : [],
        edits: sg && sg.edits && typeof sg.edits === 'object' && !Array.isArray(sg.edits) ? {added: Array.isArray(sg.edits.added) ? clonePlain(sg.edits.added) : [], removed: Array.isArray(sg.edits.removed) ? clonePlain(sg.edits.removed) : []} : {added: [], removed: []},
        stain: sg && sg.stain && STAIN_CFG[sg.stain] ? sg.stain : 'other',
        sigMode: sg && (sg.sigMode === 'od' || sg.sigMode === 'linear') ? sg.sigMode : '',
        srgbLin: !!(sg && sg.srgbLin),
        prepDef: sg && sg.prepDef && typeof sg.prepDef === 'object' && !Array.isArray(sg.prepDef) ? clonePlain(sg.prepDef) : {},
        lanePrep: sg && sg.lanePrep && typeof sg.lanePrep === 'object' && !Array.isArray(sg.lanePrep) ? clonePlain(sg.lanePrep) : {},
        rawHiClip: !(sg && sg.rawHiClip === false),
        rawLoClip: !(sg && sg.rawLoClip === false)
      });
      if (g.image16 != null && typeof g.image16 !== 'string') delete g.image16;
      if (g.image16Id != null && typeof g.image16Id !== 'string') delete g.image16Id;
      return g;
    }
  },
  Prep: {
    def: PREP_DEF,
    toJSON(pr, forFile){
      const pExp = JSON.parse(JSON.stringify(pr || PREP_DEF));
      if (pExp && pExp.cloning && Array.isArray(pExp.cloning.stages)) pExp.cloning.stages.forEach(s => {
        if (s && s.gel) { delete s.gel.adjImage; if (forFile) { delete s.gel.imageId; delete s.gel.origImageId; } }
      });
      return pExp;
    },
    fromJSON(pr){
      const isO = o => !!o && typeof o === 'object' && !Array.isArray(o);
      const out = Object.assign(JSON.parse(JSON.stringify(PREP_DEF)), isO(pr) ? JSON.parse(JSON.stringify(pr)) : {});
      ['btw', 'skip', 'stepMeta', 'offs', 'titles', 'wfOff', 'wfW'].forEach(k => { if (!isO(out[k])) out[k] = {}; });
      ['btw', 'stepMeta', 'wfOff'].forEach(k => Object.keys(out[k]).forEach(sub => { if (!isO(out[k][sub])) delete out[k][sub]; }));
      out.manual = Array.isArray(out.manual) ? out.manual.filter(isO) : [];
      out.constructs = Array.isArray(out.constructs) ? out.constructs.filter(isO).map(c => Object.assign({}, CONSTRUCT_SCHEMA, {derivedConstructIds: [], primers: [], clones: []}, c)) : [];
      out.primers = Array.isArray(out.primers) ? out.primers.filter(isO).map(p => Object.assign({}, PRIMER_SCHEMA, p)) : [];
      if (!('parentConstructId' in out)) out.parentConstructId = null;
      if (!Array.isArray(out.derivedConstructIds)) out.derivedConstructIds = [];
      if (!out.cMethod) out.cMethod = 'plasmid';
      if (!isO(out.cDetails)) out.cDetails = {};
      ['digest', 'overlap', 'recomb'].forEach(k => { if (!isO(out.cDetails[k])) out.cDetails[k] = {}; });
      canonClones(out); canonCloning(out); canonGrowth(out);
      if (out.gb && !Array.isArray(out.gb.feats)) out.gb = null;
      return out;
    }
  },
  NanoDrop: {
    def: {name: '', kind: 'protein', a280: null, a260: null, a230: null, a340: null, r280: null, r230: null, conc: null, unit: 'mg/mL', runId: '', stage: 'pool', dil: 1, hide: false},
    toJSON(n, forFile){ const c = plain(n); if (forFile) delete c.specId; return c; },
    fromJSON(n, runIds, btwMap){
      const isO = o => !!o && typeof o === 'object' && !Array.isArray(o);
      const out = Object.assign({}, ENTITY_CODECS.NanoDrop.def, clonePlain(n));
      if (out.stage === 'final' && ((runIds && runIds.has(out.runId)) || (btwMap && isO(btwMap[out.runId])))) out.stage = 'conc';
      return out;
    }
  },
  SecCal: {
    def: {name: 'Other column', col: 'custom', unit: 'mL', flow: '', v0: '', v0est: true, vt: '', set: 'biorad', stds: []},
    toJSON(c){ const o = plain(c); o.stds = Array.isArray(c && c.stds) ? c.stds.filter(s => s && typeof s === 'object' && !Array.isArray(s)).map(plain) : []; return o; },
    fromJSON(c){
      const isO = o => !!o && typeof o === 'object' && !Array.isArray(o);
      return Object.assign({}, ENTITY_CODECS.SecCal.def, clonePlain(c), {unit: (c && c.unit) || 'mL', stds: Array.isArray(c && c.stds) ? c.stds.filter(isO).map(clonePlain) : []});
    }
  },
  Trace: {
    def: {name: 'Trace 1', visible: true, cols: ['X', 'Y'], xc: 0, yc: 1, offset: 0, scale: 1, xshift: 0, peaks: [], ex: false, xu: null, yu: null, source: null},
    toJSON(t, forFile){ const c = plain(t); if (forFile) delete c.blobId; return c; },
    fromJSON(t, i, total, palFn){
      const cols = Array.isArray(t && t.cols) ? t.cols.slice() : ['X', 'Y'], xc = (t && t.xc) ?? 0, yc = (t && t.yc) ?? 1;
      const mx = (cols[xc] || '').match(/\(([^)]+)\)/), my = (cols[yc] || '').match(/\(([^)]+)\)/);
      return Object.assign({}, ENTITY_CODECS.Trace.def, clonePlain(t), {
        name: t && t.name != null && t.name !== '' ? String(t.name) : `Trace ${i + 1}`,
        color: (t && t.color) || (palFn ? palFn(i, total) : PAL.okabe[i % PAL.okabe.length]),
        visible: !(t && t.visible === false),
        cols, xc, yc,
        offset: (t && t.offset) ?? 0, scale: (t && t.scale) ?? 1, xshift: (t && t.xshift) ?? 0,
        peaks: parsePeaks(t && t.peaks),
        xu: t && t.xu !== undefined ? t.xu : (mx ? mx[1] : null),
        yu: t && t.yu !== undefined ? t.yu : (my ? my[1] : null),
        source: (t && t.source) ?? null
      });
    }
  }
};
/* ids and colours from a project file reach HTML and SVG attributes unescaped, so a crafted or damaged file could inject
   markup that runs and is saved with the project: an id holding an HTML-special character is renamed everywhere the file
   uses it (as a value or a key), and a colour that is not a colour is cleared so the default applies. Real ids are short
   tokens (r1, g1, nd3) and real colours come from the palette or a colour picker, so neither is ever touched.
   The same goes for a value of the wrong type: an id held in a list or object is turned into its text first (and then renamed if unsafe),
   a colour held in a list or object is cleared, and a number field (NUM_KEY) holding text that is not a number, or a list or object, is cleared
   so the blank-means-unset default applies. A number saved as text ('1.5') is left alone. */
const NUM_KEY = /^(?:dil|dilution|a2[68]0|r280|conc|kda|ve|len|xshift|offset|scale|rot|bright|contrast|rawOd|elapsed|volMl|protMgMl|ndVol|ndFinalVol)$/;
const UNSAFE_ID = /[<>"'`&\\\u0000-\u001f]/, OK_COLOR = /^(?:#[0-9a-f]{3,8}|[a-z]{3,20}|(?:rgb|hsl)a?\([0-9.,%\s]+\)|)$/i, COLOR_KEY = /^colou?r$|Colou?r$/;
function safeProjectStrings(o){
  const bad = new Map(), isO = v => !!v && typeof v === 'object' && !Array.isArray(v), clForms = new Set(), boolKeys = new Set(['bypass']); let n = 0;
  if (typeof CL_KIND === 'object' && CL_KIND) Object.values(CL_KIND).forEach(d => String((d && d.f) || '').split(';').forEach(s => { const p = s.split(':'); if (p[2] === 'c' && p[0]) boolKeys.add(p[0]); }));
  const addCl = r => { const st = isO(r) && isO(r.prep) && isO(r.prep.cloning) && Array.isArray(r.prep.cloning.stages) ? r.prep.cloning.stages : null;
    if (st) st.forEach(s => { if (isO(s) && Array.isArray(s.at)) s.at.forEach(a => { if (isO(a) && isO(a.f)) clForms.add(a.f); }); }); };
  addCl(o); if (isO(o) && isO(o.directory) && Array.isArray(o.directory.preparations)) o.directory.preparations.forEach(ip => { if (isO(ip)) addCl(ip.data); });
  const scan = x => { if (Array.isArray(x)) x.forEach(scan); else if (x && typeof x === 'object') {
    if (clForms.has(x)) { Object.keys(x).forEach(k => { const v = x[k]; if (v && typeof v === 'object') x[k] = boolKeys.has(k) ? Boolean(Array.isArray(v) ? v[0] : Object.keys(v).length) : String(v); }); return; }
    Object.keys(x).forEach(k => { let v = x[k];
      if ((k === 'id' || /[a-z]Id$/.test(k)) && v && typeof v === 'object') v = x[k] = String(v);
      if (COLOR_KEY.test(k) && v && typeof v === 'object') v = x[k] = '';  /* a gel's colour is a true/false flag, so only lists and objects go */
      if (NUM_KEY.test(k) && v != null && typeof v !== 'number' && typeof v !== 'boolean' && !(typeof v === 'string' && (!v.trim() || isFinite(+v)))) v = x[k] = '';
      if (k === 'id' && typeof v === 'string' && UNSAFE_ID.test(v) && !bad.has(v)) bad.set(v, `imp${++n}_${Math.random().toString(36).slice(2, 8)}`);
      if (COLOR_KEY.test(k) && typeof v === 'string' && !OK_COLOR.test(v.trim())) x[k] = '';
      scan(v); }); } };
  scan(o); if (!bad.size) return o;
  const fix = x => { if (Array.isArray(x)) x.forEach((v, i) => { if (typeof v === 'string' && bad.has(v)) x[i] = bad.get(v); else fix(v); });
    else if (x && typeof x === 'object') { if (clForms.has(x)) return; Object.keys(x).forEach(k => { let v = x[k]; if (typeof v === 'string' && bad.has(v)) v = bad.get(v); else fix(v);
      if (bad.has(k)) { delete x[k]; x[bad.get(k)] = v; } else x[k] = v; }); } };
  fix(o); return o;
}
function migrateProject(rawData){
  const isO = o => !!o && typeof o === 'object' && !Array.isArray(o), hasXY = c => isO(c) && Array.isArray(c.xs) && Array.isArray(c.ys);
  if (!isO(rawData)) return {app: 'HPLC Figure Bench', version: 1, schemaVersion: SCHEMA_VERSION, runs: [], traces: [], gels: [], struct: null, nanodrop: [], assays: [], rawFiles: [], srcDiag: {}, prep: ENTITY_CODECS.Prep.fromJSON(null), opt: null, directory: null};
  let skipped = 0;
  const keep = (list, ok) => { const a = Array.isArray(list) ? list : []; const out = a.filter(ok); skipped += a.length - out.length; return out; };
  rawData = safeProjectStrings(clonePlain(rawData));
  const out = clonePlain(rawData);
  delete out._lost;
  const rawRuns = keep(rawData.runs, r => isO(r) && r.id && Array.isArray(r.uvs) && r.uvs.length && r.uvs.every(hasXY));
  const rawTraces = keep(rawData.traces, t => isO(t) && Array.isArray(t.rows));
  const rawGels = keep(rawData.gels, isO);
  const ndIn = rawData.nanodrop !== undefined ? rawData.nanodrop : rawData.ndSamples;
  const rawNd = keep(ndIn, isO);
  const ASSAY_L = ['entries', 'replicates', 'blanks'], ASSAY_O = ['volumes', 'optics', 'proteinOverride', 'kinetics', 'fit', 'conditions', 'standard', 'protocol', 'display'], ASSAY_K = ['id', 'name', 'kind', 'mode', 'stepId', 'runId', ...ASSAY_L, ...ASSAY_O];
  const okAssay = a => isO(a) && ASSAY_K.some(k => a[k] !== undefined) && ASSAY_L.every(k => a[k] == null || Array.isArray(a[k])) && ASSAY_O.every(k => a[k] == null || isO(a[k])) && (!Array.isArray(a.entries) || !a.entries.length || a.entries.some(isO)) && (!isO(a.kinetics) || a.kinetics.points == null || Array.isArray(a.kinetics.points));
  const rawAssays = keep(rawData.assays, okAssay);
  const rawRf = Array.isArray(rawData.rawFiles) ? rawData.rawFiles.filter(isO).map(clonePlain) : [];
  const prepOut = ENTITY_CODECS.Prep.fromJSON(rawData.prep);
  let optOut = isO(rawData.opt) ? clonePlain(rawData.opt) : null;
  if (optOut) {
    const origOpt = rawData.opt;
    if (!(numOr(optOut.path, 0) > 0)) optOut.path = DEF.path;
    if (optOut.secCals != null) {
      const rawC = Array.isArray(optOut.secCals) ? optOut.secCals : isO(optOut.secCals) ? [optOut.secCals] : [];
      optOut.secCals = rawC.filter(isO).map(c => ENTITY_CODECS.SecCal.fromJSON(c));
    }
    if (!('secStds' in optOut) && (rawRuns.some(r => r.secMode === 'on') || (Array.isArray(optOut.secCals) && optOut.secCals.length > 0))) optOut.secStds = true;
    if (!optOut.tidy13) { if (!origOpt.wfYield) optOut.wfYield = false; if (!optOut.secStds) optOut.secStds = false; optOut.tidy13 = true; }
    if (!optOut.tidy14) { if (!origOpt.noGelSlot) optOut.noGelSlot = false; if (!(origOpt.wfGelH != null && origOpt.wfGelH !== '') && numOr(optOut.wfGelH, 1.8) === 1.8) optOut.wfGelH = 1.3; optOut.tidy14 = true; }
    if (!optOut.tidy15) { if (!('tagPreset' in origOpt)) optOut.tagPreset = 'sumo'; optOut.tidy15 = true; }
    if (!optOut.tidy16) optOut.tidy16 = true;
    if ('known' in optOut) optOut.known = tidyKnown(optOut.known);
  }
  let mx = 0;
  const scanList = L => { if (!Array.isArray(L)) return; L.forEach(x => { if (!x || x.id == null) return; const m = UID_RE.exec(String(x.id).trim()); if (m) mx = Math.max(mx, +m[1]); }); };
  [rawRuns, rawTraces, rawGels, rawNd, rawAssays, prepOut.manual, prepOut.constructs, prepOut.primers, prepOut.clones, prepOut.growth, optOut && optOut.secCals].forEach(scanList);
  if (isO(rawData.directory) && Array.isArray(rawData.directory.preparations)) rawData.directory.preparations.forEach(ip => {
    const pd = ip && ip.data; if (!isO(pd)) return;
    [pd.runs, pd.traces, pd.gels, pd.ndSamples || pd.nanodrop, pd.assays, pd.prep && pd.prep.manual, pd.prep && pd.prep.constructs, pd.prep && pd.prep.primers, pd.prep && pd.prep.clones, pd.prep && pd.prep.growth, pd.opt && pd.opt.secCals].forEach(scanList);
  });
  let nextN = Math.max(1, mx + 1, numOr(prepOut.nextUid, 0));
  const alloc = pfx => pfx ? pfx + (nextN++) : (nextN++);
  const dedup = (arr, pfx, sharedSeen) => {
    const seen = sharedSeen || new Set();
    arr.forEach(x => { const k = x.id != null ? String(x.id).trim() : ''; if (!k || seen.has(k)) x.id = alloc(pfx); seen.add(String(x.id)); });
    return arr;
  };
  const stepSeen = new Set();
  const runsOut = dedup(rawRuns.map(r => ENTITY_CODECS.Run.fromJSON(r)), 'r', stepSeen);
  const palName = (optOut && optOut.palette) || DEF.palette;
  const purePal = (i, n) => palName === 'blues' || palName === 'warm' ? lerpHex(palName === 'blues' ? '#08306b' : '#67000d', palName === 'blues' ? '#74b3dc' : '#f4a259', n <= 1 ? 0 : i/(n - 1)) : (PAL[palName] || PAL.okabe)[i % (PAL[palName] || PAL.okabe).length];
  const tracesOut = dedup(rawTraces.map((t, i, a) => ENTITY_CODECS.Trace.fromJSON(t, i, a.length, purePal)), '');
  const gelsOut = dedup(rawGels.map(g => ENTITY_CODECS.Gel.fromJSON(g, optOut && optOut.ladder)), 'g', new Set(stepSeen));
  dedup(prepOut.manual, 'm', stepSeen);
  dedup(prepOut.constructs, 'c');
  dedup(prepOut.primers, 'pr');
  dedup(prepOut.growth, 'od');
  const runIds = new Set(runsOut.map(r => r.id));
  const ndOut = dedup(rawNd.map(n => ENTITY_CODECS.NanoDrop.fromJSON(n, runIds, prepOut.btw)), 'nd');
  const assaysOut = dedup(rawAssays.map(a => makeAssay(a, true)), 'a');
  if (optOut && Array.isArray(optOut.secCals)) dedup(optOut.secCals, 'sc');
  let dirOut = rawData.directory ? cleanDirectory(clonePlain(rawData.directory)) : null;
  if (dirOut && Array.isArray(dirOut.preparations)) {
    dirOut.preparations = dirOut.preparations.map(ip => {
      if (!ip || !isO(ip.data)) return ip;
      const subIn = Object.assign({app: 'HPLC Figure Bench'}, ip.data);
      if (subIn.prep && isO(subIn.prep)) subIn.prep = Object.assign({}, subIn.prep, {nextUid: nextN});
      const subM = migrateProject(subIn); skipped += subM._skipped || 0;
      if (subM.prep && numOr(subM.prep.nextUid, 0) > nextN) nextN = numOr(subM.prep.nextUid, 0);
      return Object.assign({}, ip, {data: Object.assign({}, ip.data, {schemaVersion: SCHEMA_VERSION, runs: subM.runs, traces: subM.traces, gels: subM.gels, ndSamples: subM.nanodrop, assays: subM.assays, prep: subM.prep, opt: subM.opt, struct: subM.struct, srcDiag: subM.srcDiag, rawFiles: subM.rawFiles})});
    });
  }
  prepOut.nextUid = nextN;
  Object.assign(out, {
    app: isApp(rawData.app) ? rawData.app : 'HPLC Figure Bench',
    version: Number.isInteger(rawData.version) && rawData.version >= 1 ? rawData.version : 1,
    schemaVersion: SCHEMA_VERSION,
    runs: runsOut,
    traces: tracesOut,
    gels: gelsOut,
    struct: isO(rawData.struct) ? clonePlain(rawData.struct) : null,
    nanodrop: ndOut,
    assays: assaysOut,
    rawFiles: rawRf,
    srcDiag: isO(rawData.srcDiag) ? clonePlain(rawData.srcDiag) : {},
    prep: prepOut,
    opt: optOut,
    directory: dirOut
  });
  delete out.ndSamples;
  Object.defineProperty(out, '_skipped', {value: skipped, enumerable: false, configurable: true});
  return out;
}
function projectData(){
  /* upload ids belong to one saved project, so a file never carries them */
  const noId = (o, k) => { const c = plain(o); delete c[k]; return c; };
  if (prep && typeof prep === 'object') prep.nextUid = Math.max(uid, maxEntityUid() + 1, numOr(prep.nextUid, 0));
  const dir = cleanDirectoryForExport(PROJ ? PROJ.directory : null, true);
  /* The name shown to the user is Protein Purification Bench. This schema field stays 'HPLC Figure Bench' for good:
     change it and every project file saved before the rename fails to import, and every file saved after it fails to
     open in an older copy. The same goes for the 'hplc-fig-opt' settings key and the 'hfb-projects' database. */
  return Object.assign({app: 'HPLC Figure Bench', version: 1, appVersion: APP_VERSION, schemaVersion: SCHEMA_VERSION, saved: new Date().toISOString()},
    PROJ ? {name: PROJ.name, step: curStep} : {},
    {cur, opt: Object.assign({}, plain(opt), Array.isArray(opt.secCals) ? {secCals: opt.secCals.map(c => ENTITY_CODECS.SecCal.toJSON(c))} : {}),
     runs: runs.map(r => ENTITY_CODECS.Run.toJSON(r, true)),
     traces: traces.filter(t => !t.ex).map(t => ENTITY_CODECS.Trace.toJSON(t, true)),
     gels: gels.map(g => ENTITY_CODECS.Gel.toJSON(g, true)),
     struct: struct ? noId(struct, 'blobId') : null,
     nanodrop: ndSamples.map(n => ENTITY_CODECS.NanoDrop.toJSON(n, true)),
     assays: assays.map(assayClone),
     prep: ENTITY_CODECS.Prep.toJSON(prep, true),
     srcDiag: Object.assign({}, srcDiag),
     directory: dir});
}
let projUndo = null, failedGels = []; const isApp = a => a === 'HPLC Figure Bench' || a === 'Protein Purification Bench';
/* a project file can be partial or damaged: keep what can be used and count what was skipped */
function cleanProject(d){ const m = migrateProject(d); Object.assign(d, m); return m._skipped || 0; }
function hydrateProjectOpt(dopt, inPrepSwitch){
  if (dopt) {
    /* the remembered Choose steps of the new-project form (#2127) belong to this browser, not to the project being opened */
    const myNp = {npSkip: Array.isArray(opt.npSkip) ? opt.npSkip.slice() : [], npClone: !!opt.npClone};
    const myCals = secCals().slice(), myKnown = Array.isArray(opt.known) ? opt.known.slice() : null, myQ = Array.isArray(opt.myQuick) ? opt.myQuick.slice() : [], myQDel = Array.isArray(opt.myQuickDel) ? opt.myQuickDel.slice() : [], myPW = opt.panelW, myPH = opt.panelHidden;
    const inOpt = clonePlain(dopt), badOpt = checkOpt(inOpt); if (badOpt.length && !inPrepSwitch) toast(saneOptMsg(badOpt));
    Object.assign(opt, JSON.parse(JSON.stringify(DEF)), inOpt);
    opt.panelW = clampPanelW(myPW); opt.panelHidden = !!myPH; Object.assign(opt, myNp);
    { const pq = Array.isArray(opt.myQuick) ? opt.myQuick : [], del = new Set([...(myQDel || []), ...(Array.isArray(opt.myQuickDel) ? opt.myQuickDel : [])]); opt.myQuickDel = [...del]; opt.myQuick = myQ.concat(pq.filter(q => !myQ.some(m => m.id === q.id))).filter(q => !del.has(q.id)); }
    const pc = secCals(); opt.secCals = pc.concat(myCals.filter(c => !pc.some(x => x.id === c.id)));
    opt.known = mergeKnown(myKnown, dopt.known); tidyLists(); tidyOpt(dopt, true);
  } else {
    if (inPrepSwitch) QKEYS.forEach(k => { opt[k] = DEF[k]; }); else opt.path = DEF.path;
    opt.known = mergeKnown(opt.known, null); tidyLists();
  }
}
async function openProject(rawData, name, noUndo){
  if (!rawData || !isApp(rawData.app) || (rawData.runs !== undefined && !Array.isArray(rawData.runs))) { toast(`${name || 'That file'} is not a project saved by this tool`); return; }
  if (+rawData.schemaVersion > SCHEMA_VERSION) toast(`${name || 'This project'} was made by a newer version of this app. Saving it here may lose parts of it`);
  const data = migrateProject(rawData), skipped = data._skipped || 0;
  nextHidden.clear();
  projUndo = !noUndo && (runs.length || gels.length || traces.some(t => !t.ex) || assays.length) ? projectData() : null;
  uid = 1; ndUid = 1; undoStack.length = 0; /* what Ctrl+Z could undo belonged to the work this replaces (#2172) */
  const ng = []; failedGels = [];
  for (const sg of data.gels || []) { try { const img = new Image(); await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = sg.image; });
      const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
      if (typeof sg.image16 === 'string' && sg.image16) {
        const r16 = await decodeImage16(sg.image16, c.width, c.height);
        if (r16) { c._raw16 = r16.raw16; c._ceil16 = r16.ceil16; c._image16 = sg.image16.trim(); }
        else delete sg.image16Id;
      }
      const pngCache = typeof sg.image === 'string' && sg.image.startsWith('data:image/png') ? sg.image : '';
      const g = Object.assign(makeGel(sg.name || 'Gel', c, sg.id), sg); delete g.image; delete g.image16; if (pngCache) g._img = pngCache;
      processGel(g); g._prepA = null; ng.push(g); } catch (e) { failedGels.push(sg); toast(`Could not restore gel ${sg.name || ''}`); } }
  runs = data.runs.map(r => makeRun(r));
  traces = data.traces.map((t, i, a) => ENTITY_CODECS.Trace.fromJSON(t, i, a.length, paletteColor));
  gels = ng;
  rawFiles = Array.isArray(data.rawFiles) ? data.rawFiles.filter(r => r && r.blobId && r.name).map(r => Object.assign({}, r)) : [];
  struct = data.struct || null;
  prep = data.prep;
  ndSamples = data.nanodrop.slice();
  assays = data.assays.map(a => makeAssay(a));
  srcDiag = Object.assign({}, data.srcDiag);
  /* the project's settings apply, but calibrations and known proteins kept in this browser are merged rather than replaced */
  hydrateProjectOpt(data.opt, false);
  syncUid();
  cur = data.cur || 'overlay'; marking = null; tagMode = ''; customTagSeq = opt.tagPreset === 'custom' ? (opt.tagSeq || '') : '';
  clAll = false; clDoneOpen = false; tlHtml = '';
  await agEnsureAdjImage();
  if (PROJ) initProjectDirectory(PROJ, data.directory);
  renderList(); syncControls(); render(); saveOpt();
  toast(`Opened ${name || 'project'}: ${runs.length} run${runs.length === 1 ? '' : 's'}, ${traces.length} trace${traces.length === 1 ? '' : 's'}, ${gels.length} gel${gels.length === 1 ? '' : 's'}${skipped ? `. Skipped ${skipped} damaged or incomplete item${skipped === 1 ? '' : 's'} in the file` : ''}`);
  nextHidden.delete('undoOpen'); renderNext();
}
$('#projSave').addEventListener('click', () => {
  const hasDir = PROJ && PROJ.directory && ((PROJ.directory.folders || []).length > 1 || (PROJ.directory.files || []).length > 0 || (PROJ.directory.preparations || []).length > 1 || (PROJ.directory.preparations || []).some(p => p && p.data && ((p.data.runs && p.data.runs.length) || (p.data.gels && p.data.gels.length) || p.data.struct || (p.data.traces && p.data.traces.some(t => !t.ex)) || (p.data.assays && p.data.assays.length) || (p.data.prep && (p.data.prep.name || p.data.prep.gb || p.data.prep.parentConstructId || (p.data.prep.growth && p.data.prep.growth.length))))));
  if (!hasDir && !runs.length && !gels.length && !struct && !traces.some(t => !t.ex) && !assays.length && !prep.gb && !cleanSeq(opt.protSeq) && !prep.name && !prep.parentConstructId && !(prep.constructs && prep.constructs.length) && !(prep.growth && prep.growth.length) && !prep.cEnz && !prep.cOverlap && !prep.cRecomb && !CL().stages.length) { toast('Load some data first'); return; }
  /* a project's backup is named after the project, so backups of different preps do not share a name (#2054) */
  const nm = (PROJ && PROJ.name) || (runs[0] && runs[0].name) || (gels[0] && gels[0].name) || (traces.find(t => !t.ex) || {}).name || 'figures'; const d = projectData(); if (MODE === 'quick') d.quick = true;
  const omitted = PROJ && PROJ.directory && Array.isArray(PROJ.directory.files) ? PROJ.directory.files.filter(f => f && !f.archived && !f._dataUrl && !f.dataUrl).length : 0;
  saveFile(`${safe(nm)}_project.json`, JSON.stringify(d));
  if (omitted) toast(`Exported project (${omitted} attachment${omitted === 1 ? '' : 's'} >5 MB stored in this browser only and not embedded in .json)`);
});
$('#projOpen').addEventListener('click', () => $('#projFile').click());
$('#projFile').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; let data;
  try { data = JSON.parse(await f.text()); } catch (err) { toast(`Could not open ${f.name}`); return; }
  /* a file saved from Quick mode always carries prep, so its quick flag lets it reopen here instead of as a new project */
  if (MODE === 'quick' && (!data.prep || data.quick === true) && (!data.runs || !data.runs.some(r => r.inWf))) { try { await openProject(data, f.name); } catch (err) { toast(`Could not open ${f.name}`); } return; }
  await importAsProject(data, f.name); });
/* from the home screen or a project, a project file opens as a project of its own and never replaces the open one */
async function importAsProject(rawData, fname){
  if (!rawData || !isApp(rawData.app) || (rawData.runs !== undefined && !Array.isArray(rawData.runs))) { toast(`${fname} is not a project saved by this tool`); return; }
  const data = migrateProject(rawData);
  const targetHomeFolder = MODE === 'home' && !homeShowArchive && homeCurFolder && homeCurFolder !== 'root' ? homeCurFolder : 'root';
  await leaveWorkspace(); resetWorkspace(); try { await openProject(rawData, fname, true); } catch (e) { console.warn('import failed', e); toast(`Could not open ${fname}: the file is damaged`); showHome(); return; } stripBlobIds(); stripDirBlobIds(data.directory); traces = traces.filter(t => !t.ex);
  const projNm = hasTxt(data.name) ? String(data.name).trim() : fname.replace(/(_project)?\.json$/i, '').replace(/_/g, ' ');
  PROJ = mkProj(newPid(), projNm, Date.now());
  if (targetHomeFolder !== 'root') await assignProjectHomeFolder(PROJ.id, targetHomeFolder);
  initProjectDirectory(PROJ, data.directory);
  if (failedGels.length) PROJ.lost.gels = failedGels.map(g => Object.assign({}, g, {imageId: undefined, image16Id: undefined}));
  prep.on = true; MODE = 'proj'; enterApp(); applyProjUI(); renderList();
  const defStep = stepList().some(s => s.k === data.step) ? data.step : (data.cur && stepList().some(s => s.k === 'run:' + data.cur)) ? 'run:' + data.cur : (data.cur && stepList().some(s => s.k === data.cur)) ? data.cur : (runs.some(r => r.inWf) ? 'run:' + runs.find(r => r.inWf).id : 'construct');
  selectStep(defStep); await flushSave(true); toast(`Opened ${PROJ.name} as a new project`); }
