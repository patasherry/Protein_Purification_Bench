/* ---------- protein: sequence properties and PDB structures ---------- */
/* average residue masses (Da), as ExPASy ProtParam */
const AA_MASS = {A:71.0788, R:156.1875, N:114.1038, D:115.0886, C:103.1388, E:129.1155, Q:128.1307, G:57.0519, H:137.1411, I:113.1594, L:113.1594, K:128.1741, M:131.1926,
  F:147.1766, P:97.1167, S:87.0782, T:101.1051, W:186.2132, Y:163.1760, V:99.1326, U:150.0388, O:237.3018};
const AA3 = {ALA:'A', ARG:'R', ASN:'N', ASP:'D', CYS:'C', GLN:'Q', GLU:'E', GLY:'G', HIS:'H', ILE:'I', LEU:'L', LYS:'K', MET:'M', PHE:'F', PRO:'P', SER:'S', THR:'T', TRP:'W', TYR:'Y', VAL:'V',
  MSE:'M', SEC:'U', PYL:'O', SEP:'S', TPO:'T', PTR:'Y', CSO:'C', HYP:'P', MLY:'K', KCX:'K', CME:'C', LLP:'K'};
/* anhydrous average nucleotide residue masses (Da) from IUPAC atomic weights / wwPDB CCD (#2029) */
const DNA_RES = {DA:'A', DC:'C', DG:'G', DT:'T', DU:'U', DI:'I'}, RNA_RES = {A:'A', C:'C', G:'G', U:'U', I:'I'};
const DNA_MASS = {A:313.209, C:289.184, G:329.208, T:304.196, U:290.169, I:314.194}, RNA_MASS = {A:329.208, C:305.183, G:345.207, U:306.168, I:330.193, T:320.195};
function ntMass(s, isDna, no5p){ if (!s) return 0; const M = isDna ? DNA_MASS : RNA_MASS, d = isDna ? 308.9 : 321.2; let m = no5p ? -61.965 : 18.01524; for (const c of s) m += M[c] ?? d; return Math.max(0, m); }
/* tag sequences used when the user has not pasted their own */
const TAG_SEQ = {his: 'MGSSHHHHHHSSGLVPRGSH', /* cleaves at R|G, leaving GSH */
  histev: 'MGSSHHHHHHSSGENLYFQG', his3c: 'MGSSHHHHHHSSGLEVLFQGP',
  sumo: 'MGSSHHHHHHGSGLVPRGSASMSDSEVNQEAKPEVKPEVKPETHINLKVSDGSSEIFFKIKKTTPLRRLMEAFAKRQGKEMDSLRFLYDGIRIQADQTPEDLDMEDNDIIEAHREQIGG'};
/* the same presets for Tag end C-terminal: protein, protease site, then His6 (the protease site stays on the protein). A C-terminal SUMO has no preset: SUMO protease cannot cut it there (#2027) */
const TAG_SEQ_C = {his: 'LVPRGSHHHHHH', histev: 'ENLYFQGHHHHHH', his3c: 'LEVLFQGPHHHHHH'};
const tagPresetSeq = (k, pos) => (pos === 'C' ? TAG_SEQ_C : TAG_SEQ)[k] || '';
/* a pasted sequence: the first FASTA record only, without Pearson ';' comment lines, and up to the first stop '*' (#2031) */
const seqRec = s => String(s || '').replace(/^;.*$/gm, '').split(/^\s*>.*$/m).find(x => /[A-Za-z*]/.test(x)) || '';
const cleanSeq = s => seqRec(s).toUpperCase().replace(/\*[\s\S]*$/, '').replace(/[^A-Z]/g, '');
function seqMass(s){ if (!s) return 0; let m = 18.01524; for (const c of s) m += AA_MASS[c] ?? 110; return m; }
const seqUnknowns = s => { let u = 0; for (const c of s) if (!(c in AA_MASS)) u++; return u; };
const seqCys = s => { let n = 0; for (const c of s) if (c === 'C') n++; return n; };
const cysNote = n => n >= 2 ? (opt.cysOx ? 'assuming all cysteines oxidized to cystine' : 'assuming reduced cysteines') : '';
/* Pace et al. (1995) Protein Sci. 4:2411-2423: ε280 = 5500*nW + 1490*nY (+ 125*nCystine when disulfides are oxidized) */
const seqA280 = s => { let w = 0, y = 0, cys = 0; for (const c of s) { if (c === 'W') w++; else if (c === 'Y') y++; else if (c === 'C') cys++; } const m = seqMass(s); return m ? (5500*w + 1490*y + (opt.cysOx ? 125*Math.floor(cys/2) : 0))/m : null; };
/* isoelectric point with the Bjellqvist pK set (ExPASy), by bisection on the net charge */
const PK_POS = {K: 10.0, R: 12.0, H: 5.98}, PK_NEG = {D: 4.05, E: 4.45, C: 9.0, Y: 10.0}, PK_NT = {A: 7.59, M: 7.0, S: 6.93, P: 8.36, T: 6.82, V: 7.44, E: 7.7}, PK_CT = {D: 4.55, E: 4.75};
function seqCharge(s, pH){
  if (!s || pH == null || isNaN(pH)) return null; const n = {}; for (const c of s) n[c] = (n[c] || 0) + 1;
  const nt = PK_NT[s[0]] ?? 7.5, ct = PK_CT[s[s.length - 1]] ?? 3.55;
  let z = 1/(1 + 10**(pH - nt)) - 1/(1 + 10**(ct - pH));
  for (const k in PK_POS) z += (n[k] || 0)/(1 + 10**(pH - PK_POS[k]));
  for (const k in PK_NEG) z -= (n[k] || 0)/(1 + 10**(PK_NEG[k] - pH));
  return z;
}
function seqPI(s){
  if (!s) return null;
  const q = pH => seqCharge(s, pH);
  let lo = 0, hi = 14; for (let i = 0; i < 60; i++) { const m = (lo + hi)/2; if (q(m) > 0) lo = m; else hi = m; } return (lo + hi)/2;
}
function parseBufferPH(str){
  if (str == null) return null; const s = String(str).trim(); if (!s) return null;
  const m = s.match(/\bpH\s*(?:[=:]\s*)?(\d+(?:\.\d+)?)/i);
  if (m) return parseFloat(m[1]);
  if (/^\d+(?:\.\d+)?$/.test(s)) { const v = parseFloat(s); if (v >= 0 && v <= 14) return v; }
  return null;
}
function iexType(r){
  const t = typeof r === 'string' ? r : ' ' + [r && (r.mCol || r.col), r && guessColumn(r), r && r.name, r && r.file, r && r.method].filter(Boolean).join(' ').replace(/[_]+/g, ' ') + ' ';
  if (/\b(q|deae|anx|aex|qff|qhp|hiq|hq)\b|anion|mono[\s.-]*q|hi[\s.-]*trap[\s.-]*q|resource[\s.-]*q|capto[\s.-]*q|poros[\s.-]*h?q/i.test(t)) return 'anion';
  if (/\b(sp|cm|cex|spff|sphp|hs)\b|cation|mono[\s.-]*s\b|hi[\s.-]*trap[\s.-]*sp?\b|resource[\s.-]*s\b|capto[\s.-]*s\b|poros[\s.-]*h?s\b/i.test(t)) return 'cation';
  return '';
}
function targetPI(){
  const s = cleanSeq(opt.protSeq); return s ? seqPI(s) : null;
}
function checkBufferCharge(r, k){
  const F = protForms(); if (!F.length) return null;
  const hasTag = !!(opt.tagPreset || cleanSeq(opt.tagSeq));
  const form = (r && r.ndForm) ? r.ndForm : (hasTag ? ndForm(r) : 'untagged');
  const tf = F.find(x => x.k === 'Tagged') || (F.length > 1 ? F[1] : null);
  const uf = F.find(x => x.k === 'Untagged') || F[0];
  if (form === 'tagged' && !tf) return null;
  const sel = form === 'tagged' ? tf : uf;
  if (!sel || !sel.seq || sel.pi == null || isNaN(sel.pi)) return null;
  const pi = sel.pi, s = sel.seq;
  const c = runCond(r), val = k === 'mBufA' ? (c.mBufA || r.bufA || '') : (c.mBufB || r.bufB || '');
  const ph = parseBufferPH(val); if (ph == null) return null;
  const diff = Math.abs(ph - pi), z = seqCharge(s, ph), zStr = z != null ? ` (net charge Z = ${z > 0 ? '+' : ''}${fmt(z, 1)})` : '';
  const formLab = form === 'tagged' ? 'tagged' : 'untagged';
  if (diff <= 0.5) {
    return {type: 'precip', ph, text: 'Near-pI precipitation warning', title: `Buffer pH ${fmt(ph, 1)} is within 0.5 units of theoretical pI ${fmt(pi, 2)}${zStr} (${formLab} form); isoelectric precipitation risk.`};
  }
  const iex = iexType(r);
  if (iex === 'anion' && ph <= pi) {
    return {type: 'binding', ph, text: 'Anion-exchange opposite-charge non-binding warning', title: `Buffer pH ${fmt(ph, 1)} ≤ pI ${fmt(pi, 2)}${zStr} (${formLab} form): protein has net non-negative charge and will not bind to an anion exchanger (flowthrough loss).`};
  }
  if (iex === 'cation' && ph >= pi) {
    return {type: 'binding', ph, text: 'Cation-exchange opposite-charge non-binding warning', title: `Buffer pH ${fmt(ph, 1)} ≥ pI ${fmt(pi, 2)}${zStr} (${formLab} form): protein has net non-positive charge and will not bind to a cation exchanger (flowthrough loss).`};
  }
  return null;
}
function checkPrepBufferCharge(prepField){
  const pi = targetPI(); if (pi == null) return null;
  const s = cleanSeq(opt.protSeq), val = prep[prepField], ph = parseBufferPH(val); if (ph == null) return null;
  const diff = Math.abs(ph - pi), z = seqCharge(s, ph), zStr = z != null ? ` (net charge Z = ${z > 0 ? '+' : ''}${fmt(z, 1)})` : '';
  if (diff <= 0.5) {
    return {type: 'precip', ph, text: 'Near-pI precipitation warning', title: `Buffer pH ${fmt(ph, 1)} is within 0.5 units of theoretical pI ${fmt(pi, 2)}${zStr}; isoelectric precipitation risk.`};
  }
  return null;
}
function chargeBadgeHtml(r, k){
  const ch = checkBufferCharge(r, k), wid = `chw-${k}${r.id}`, cls = ch ? (ch.type === 'precip' ? 'charge-badge warn-badge charge-precip-warn' : 'charge-badge warn-badge charge-binding-warn') : 'charge-badge warn-badge';
  return `<span class="${cls}" id="${wid}" data-charge-badge="${k}" data-charge-warn="${ch ? ch.type : ''}" title="${esc(ch ? ch.title : '')}"${ch ? '' : ' hidden'}>${esc(ch ? ch.text : '')}</span>`;
}
function syncChargeWarnings(r, card){
  if (!card) return;
  card.querySelectorAll('[data-charge-badge]').forEach(badge => {
    const k = badge.dataset.chargeBadge, ch = checkBufferCharge(r, k);
    badge.hidden = !ch;
    if (ch) {
      badge.textContent = ch.text; badge.title = ch.title; badge.dataset.chargeWarn = ch.type;
      badge.className = ch.type === 'precip' ? 'charge-badge warn-badge charge-precip-warn' : 'charge-badge warn-badge charge-binding-warn';
    } else {
      badge.textContent = ''; badge.title = ''; badge.dataset.chargeWarn = ''; badge.className = 'charge-badge warn-badge';
    }
  });
}
function syncPrepChargeWarnings(){
  ['lysBuffer', 'dialBuffer', 'finBuffer'].forEach(k => {
    const b = document.querySelector(`[data-charge-prep="${k}"]`); if (!b) return;
    const ch = checkPrepBufferCharge(k);
    b.hidden = !ch;
    if (ch) {
      b.textContent = ch.text; b.title = ch.title; b.dataset.chargeWarn = ch.type; b.className = 'charge-badge warn-badge charge-precip-warn';
    } else {
      b.textContent = ''; b.title = ''; b.dataset.chargeWarn = '';
    }
  });
}
function syncAllChargeWarnings(){
  const l = $('#list');
  if (l) l.querySelectorAll('.trace.run').forEach(card => {
    const r = runs.find(x => x.id === card.dataset.id);
    if (r) syncChargeWarnings(r, card);
  });
  syncPrepChargeWarnings();
}
function stepBufferMarkers(){
  const markers = [];
  if (prep.on) {
    if (prep.lysBuffer) { const ph = parseBufferPH(prep.lysBuffer); if (ph != null) markers.push({name: 'Lysis', ph, buf: prep.lysBuffer}); }
    if (prep.dialBuffer) { const ph = parseBufferPH(prep.dialBuffer); if (ph != null) markers.push({name: 'Dialysis', ph, buf: prep.dialBuffer}); }
    if (prep.finBuffer) { const ph = parseBufferPH(prep.finBuffer); if (ph != null) markers.push({name: 'Storage', ph, buf: prep.finBuffer}); }
  }
  runs.forEach((r, idx) => {
    const c = runCond(r), rName = (r.stepName || r.name || `Run ${idx + 1}`).trim();
    const phA = parseBufferPH(c.mBufA || r.bufA); if (phA != null) markers.push({name: `${rName} (A)`, ph: phA, buf: c.mBufA || r.bufA});
    const phB = parseBufferPH(c.mBufB || r.bufB); if (phB != null) markers.push({name: `${rName} (B)`, ph: phB, buf: c.mBufB || r.bufB});
  });
  return markers;
}
function renderChargeCurveCard(seq, pi){
  const card = $('#protChargeCard'); if (!card || !seq) return;
  const markers = stepBufferMarkers(), pts = []; let maxZ = 1;
  for (let p = 20; p <= 120; p++) {
    const ph = p / 10, z = seqCharge(seq, ph);
    if (z != null) { pts.push({ph, z}); if (Math.abs(z) > maxZ) maxZ = Math.abs(z); }
  }
  const boundZ = Math.max(5, Math.ceil(maxZ));
  const x = ph => (36 + (ph - 2) / 10 * 284).toFixed(1), y = z => (16 + (boundZ - z) / (2 * boundZ) * 118).toFixed(1);
  const y0 = y(0), d = pts.map((pt, i) => (i === 0 ? 'M' : 'L') + x(pt.ph) + ',' + y(pt.z)).join(' ');
  const xPI = pi >= 2 && pi <= 12 ? x(pi) : null;
  const piSvg = xPI ? `<line x1="${xPI}" y1="16" x2="${xPI}" y2="134" stroke="#64748b" stroke-dasharray="3,3"/><circle cx="${xPI}" cy="${y0}" r="4" fill="#64748b"/><text x="${xPI}" y="12" text-anchor="middle" font-size="10" fill="var(--ink)" font-weight="600">pI ${fmt(pi, 2)}</text>` : '';
  const mkSvg = markers.map(mk => {
    const z = seqCharge(seq, mk.ph); if (z == null || mk.ph < 2 || mk.ph > 12) return '';
    const mx = x(mk.ph), my = y(z), near = Math.abs(mk.ph - pi) <= 0.5, col = near ? '#d97706' : '#2563eb';
    const label = `${mk.name} pH ${fmt(mk.ph, 1)} (Z=${z > 0 ? '+' : ''}${fmt(z, 1)})`;
    return `<g class="step-marker" title="${esc(label)}">
      <line x1="${mx}" y1="${y0}" x2="${mx}" y2="${my}" stroke="${col}" stroke-width="1.2" stroke-dasharray="2,2" opacity="0.8"/>
      <circle cx="${mx}" cy="${my}" r="4" fill="${col}" stroke="#fff" stroke-width="1.2"/>
      <text x="${mx}" y="${+my > +y0 ? +my + 11 : +my - 5}" text-anchor="middle" font-size="9" fill="${col}" font-weight="600">${esc(mk.name)}</text>
    </g>`;
  }).join('');
  const xTicks = [2, 4, 6, 8, 10, 12].map(t => `<text x="${x(t)}" y="146" text-anchor="middle" font-size="9" fill="var(--muted)">${t}</text>`).join('');
  card.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px;">
      <strong style="font-size:11.5px;color:var(--ink);">Net Charge Curve Z(pH)</strong>
      <button type="button" class="icon" id="closeChargeCard" title="Close" aria-label="Close" style="font-size:13px;cursor:pointer;background:none;border:none;color:var(--muted);padding:0 4px;">✕</button>
    </div>
    <svg viewBox="0 0 340 160" style="width:100%;max-width:340px;height:auto;display:block;margin:0 auto;overflow:visible;">
      <rect x="36" y="16" width="284" height="118" fill="var(--field)" stroke="var(--line2)" rx="2"/>
      <line x1="36" y1="${y0}" x2="320" y2="${y0}" stroke="var(--line2)" stroke-dasharray="2,2"/>
      <text x="32" y="20" text-anchor="end" font-size="9" fill="var(--muted)">+${boundZ}</text>
      <text x="32" y="${+y0 + 3}" text-anchor="end" font-size="9" fill="var(--muted)">0</text>
      <text x="32" y="134" text-anchor="end" font-size="9" fill="var(--muted)">-${boundZ}</text>
      ${xTicks}
      <text x="178" y="157" text-anchor="middle" font-size="9" fill="var(--muted)">pH</text>
      <path d="${d}" fill="none" stroke="var(--accent)" stroke-width="2"/>
      ${piSvg}
      ${mkSvg}
    </svg>
    <div style="font-size:10px;color:var(--muted);margin-top:4px;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;">
      <span><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#64748b;margin-right:3px;"></span>pI (${fmt(pi, 2)})</span>
      ${markers.length ? `<span><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#2563eb;margin-right:3px;"></span>Working step pH</span>` : ''}
      ${markers.some(m => Math.abs(m.ph - pi) <= 0.5) ? `<span><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:#d97706;margin-right:3px;"></span>Near pI (|ΔpH| ≤ 0.5)</span>` : ''}
    </div>`;
}
/* mmCIF: tokens (quotes and ; text fields), then categories; filter large loops while reading */
function parseCif(text, keep){
  const L = text.split(/\r?\n/), cats = {}; let toks = [], ti = 0;
  const pull = () => { while (ti >= toks.length) { if (li >= L.length) return null; toks = []; ti = 0; const ln = L[li++];
      if (ln[0] === ';') { const buf = [ln.slice(1)]; while (li < L.length && L[li][0] !== ';') buf.push(L[li++]); li++; toks.push({v: buf.join(' ').trim(), q: 1}); continue; }
      for (let j = 0; j < ln.length;) { const c = ln[j]; if (c === ' ' || c === '\t') { j++; continue; } if (c === '#') break;
        if (c === "'" || c === '"') { let k = j + 1; while (k < ln.length && !(ln[k] === c && (k + 1 === ln.length || ln[k + 1] === ' ' || ln[k + 1] === '\t'))) k++; toks.push({v: ln.slice(j + 1, k), q: 1}); j = k + 1; }
        else { let k = j; while (k < ln.length && ln[k] !== ' ' && ln[k] !== '\t') k++; toks.push({v: ln.slice(j, k), q: 0}); j = k; } } }
    return toks[ti++]; };
  let li = 0, t = pull();
  const isTag = x => x && !x.q && (x.v[0] === '_' || /^(loop_|data_|save_)/i.test(x.v));
  while (t) {
    if (!t.q && /^loop_$/i.test(t.v)) { const keys = []; t = pull(); while (t && !t.q && t.v[0] === '_') { keys.push(t.v); t = pull(); }
      if (!keys.length) continue; const cat = keys[0].slice(1).split('.')[0], names = keys.map(k => k.split('.')[1]), f = keep && keep[cat], rows = [];
      while (t && !isTag(t)) { const r = {}; for (let k = 0; k < names.length && t; k++) { r[names[k]] = t.v; if (k < names.length - 1) t = pull(); } if (!f || f(r)) rows.push(r); t = pull(); }
      cats[cat] = rows; }
    else if (!t.q && t.v[0] === '_') { const [c, n] = t.v.slice(1).split('.'); const v = pull(); (cats[c] = cats[c] || [{}])[0][n] = v ? v.v : ''; t = pull(); }
    else t = pull();
  }
  return cats;
}
const cifVal = v => v == null || v === '?' || v === '.' ? '' : v;
const isTraceAtom = (rn, an, isAtom) => AA3[rn] ? an === 'CA' : (DNA_RES[rn] || RNA_RES[rn]) ? an === 'P' : (isAtom && (an === 'CA' || an === 'P'));
function structFromCif(text){
  const c = parseCif(text, {atom_site: r => isTraceAtom(r.label_comp_id, r.label_atom_id, !r.group_PDB || r.group_PDB === 'ATOM') && (!r.pdbx_PDB_model_num || r.pdbx_PDB_model_num === '1') && /^[.?A1]?$/.test(r.label_alt_id || '.')});
  const one = k => (c[k] || [{}])[0] || {};
  const ents = (c.entity || []).map(e => ({id: e.id, type: e.type, desc: cifVal(e.pdbx_description), fw: +e.formula_weight || 0, n: +e.pdbx_number_of_molecules || 1, seq: '', ptype: '', chains: []}));
  (c.entity_poly || []).forEach(p => { const e = ents.find(x => x.id === p.entity_id); if (!e) return; e.ptype = p.type || ''; e.seq = cleanSeq(cifVal(p.pdbx_seq_one_letter_code_can)); e.chains = cifVal(p.pdbx_strand_id).split(',').map(x => x.trim()).filter(Boolean); });
  const ch = new Map(); (c.atom_site || []).forEach(a => { const id = a.label_asym_id, rn = a.label_comp_id; if (!ch.has(id)) ch.set(id, {id: cifVal(a.auth_asym_id) || id, ent: a.label_entity_id, ca: [], res: '', kind: ''}); const q = ch.get(id); q.ca.push([+a.Cartn_x, +a.Cartn_y, +a.Cartn_z]); q.res += AA3[rn] || DNA_RES[rn] || RNA_RES[rn] || 'X'; const k = AA3[rn] ? 'prot' : DNA_RES[rn] ? 'dna' : RNA_RES[rn] ? 'rna' : ''; if (k && !q.kind) q.kind = k; });
  /* a coordinates-only file has no entity table: group chains by their modeled sequence */
  if (!ents.length) [...ch.values()].forEach(q => { const unk = /^X*$/.test(q.res), kind = q.kind || 'prot', prot = kind === 'prot', isDna = kind === 'dna', ptype = unk ? '' : prot ? 'polypeptide(L)' : isDna ? 'polydeoxyribonucleotide' : 'polyribonucleotide';
    let e = ents.find(x => x.seq === q.res && x.ptype === ptype); if (!e) { e = {id: String(ents.length + 1), type: 'polymer', desc: !unk && !prot ? (isDna ? 'DNA' : 'RNA') : '', seq: q.res, ptype, chains: [], n: 0, partial: true}; e.fw = !ptype ? 0 : prot ? seqMass(q.res) : ntMass(q.res, isDna, false); ents.push(e); } e.chains.push(q.id); e.n++; q.ent = e.id; });
  ch.forEach(q => { delete q.res; delete q.kind; });
  const res = cifVal(one('refine').ls_d_res_high) || cifVal(one('em_3d_reconstruction').resolution) || cifVal(one('reflns').d_resolution_high);
  return {code: cifVal(one('entry').id).toUpperCase(), title: cifVal(one('struct').title), method: cifVal(one('exptl').method), res, ents, chains: [...ch.values()].filter(x => x.ca.length > 1), fmt: 'cif'};
}
function structFromPdb(text){
  const seqres = new Map(), seqKind = new Map(), ca = new Map(), comp = {}; let code = '', title = '', method = '', res = '', model = 0, molId = '', done = false;
  text.split(/\r?\n/).forEach(l => { const rec = l.slice(0, 6).trim();
    if (rec === 'HEADER') code = l.slice(62, 66).trim();
    else if (rec === 'TITLE') title += ' ' + l.slice(10).trim();
    else if (rec === 'EXPDTA') method = l.slice(10).trim();
    else if (rec === 'REMARK' && /^REMARK   2 RESOLUTION\./.test(l)) res = (l.match(/([\d.]+)\s*ANGSTROM/) || [])[1] || '';
    else if (rec === 'COMPND') { const t = l.slice(10).trim(); let m; if ((m = t.match(/MOL_ID:\s*(\d+)/))) molId = m[1]; else if ((m = t.match(/MOLECULE:\s*(.*?);?$/))) (comp[molId] = comp[molId] || {}).desc = m[1]; else if ((m = t.match(/CHAIN:\s*(.*?);?$/))) (comp[molId] = comp[molId] || {}).chains = m[1].split(',').map(x => x.trim()); }
    else if (rec === 'SEQRES') { const id = l[11]; const s = seqres.get(id) || []; l.slice(19).trim().split(/\s+/).forEach(r => { if (!r) return; s.push(AA3[r] || DNA_RES[r] || RNA_RES[r] || 'X'); const k = AA3[r] ? 'prot' : DNA_RES[r] ? 'dna' : RNA_RES[r] ? 'rna' : ''; if (k && !seqKind.has(id)) seqKind.set(id, k); }); seqres.set(id, s); }
    else if (rec === 'MODEL') model++;
    else if (rec === 'ENDMDL' && model) done = true;
    else if (!done && (rec === 'ATOM' || rec === 'HETATM')) { const an = l.slice(12, 16).trim(), rn = l.slice(17, 20).trim();
      if (isTraceAtom(rn, an, rec === 'ATOM') && /[ A1]/.test(l[16])) { const id = l[21]; if (!ca.has(id)) ca.set(id, {id, ca: [], res: '', kind: ''}); const q = ca.get(id); q.ca.push([+l.slice(30, 38), +l.slice(38, 46), +l.slice(46, 54)]); q.res += AA3[rn] || DNA_RES[rn] || RNA_RES[rn] || 'X'; const k = AA3[rn] ? 'prot' : DNA_RES[rn] ? 'dna' : RNA_RES[rn] ? 'rna' : ''; if (k && !q.kind) q.kind = k; } } });
  /* entities: chains with the same sequence */
  /* a chain with no SEQRES (AlphaFold2 and ColabFold models) takes its sequence from its modeled Cα residues, as structFromCif does (#2028) */
  const ents = []; [...new Set([...seqres.keys(), ...ca.keys()])].forEach(id => { const sr = (seqres.get(id) || []).join(''), cq = ca.get(id), mr = !sr && cq && !/^X*$/.test(cq.res) ? cq.res : '', seq = sr || mr;
    const kind = seqKind.get(id) || (cq && cq.kind) || (/^[ACDEFGHIKLMNPQRSTVWYUOX]+$/.test(seq) && !/^[ACGTU]+$/.test(seq) ? 'prot' : 'dna'), prot = kind === 'prot', isDna = kind === 'dna';
    const ptype = prot ? 'polypeptide(L)' : isDna ? 'polydeoxyribonucleotide' : 'polyribonucleotide';
    let e = ents.find(x => x.seq && x.seq === seq && x.ptype === ptype); if (!e) {
      const mi = Object.keys(comp).find(k => (comp[k].chains || []).includes(id)); e = {id: String(ents.length + 1), type: 'polymer', desc: mi ? comp[mi].desc : (!prot ? (isDna ? 'DNA' : 'RNA') : ''), seq, ptype, chains: [], n: 0}; if (mr) e.partial = true; e.fw = prot ? seqMass(seq) : ntMass(seq, isDna, !!(cq && sr && cq.ca.length > 0 && cq.ca.length < (seqres.get(id) || []).length)); ents.push(e); }
    e.chains.push(id); e.n++; if (cq) cq.ent = e.id; });
  ca.forEach(q => { delete q.res; delete q.kind; });
  return {code: code.toUpperCase(), title: title.trim(), method, res, ents, chains: [...ca.values()].filter(x => x.ca.length > 1), fmt: 'pdb'};
}
const isProtEnt = e => e && e.seq && /polypeptide/i.test(e.ptype || '');
function parseStructure(text, name, src){ const st = /^\s*(data_|#)/.test(text) || /\.(cif|mmcif)$/i.test(name || '') ? structFromCif(text) : structFromPdb(text);
  const hasPdbId = /^[0-9][A-Z0-9]{3}$/.test(st.code || ''); st.src = src || (hasPdbId && (st.method || st.res) ? 'pdb' : 'file');
  if (!hasPdbId) {
    if (src === 'pdb') st.code = (String(name || '').match(/^([0-9][A-Za-z0-9]{3})\b/) || ['', ''])[1].toUpperCase() || 'PDB';
    else { const base = String(name || 'model').replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, '') || 'model', af = (st.code || base).match(/^AF-([A-Za-z0-9]+(?:-\d+)?)-F\d+/i);
      st.code = af ? `AlphaFold (${af[1].toUpperCase()})` : (st.code || base); if (!st.method && !st.res) st.pred = true; }
  }
  if (!st.chains.length && !st.ents.length) throw new Error('No chains found'); return st; }
/* mass of the asymmetric unit: every entity except water, each times its number of copies */
function auMass(st){ let all = 0, poly = 0; st.ents.forEach(e => { if (/water/i.test(e.type)) return; const m = e.fw*e.n; all += m; if (e.type === 'polymer') poly += m; }); return {all, poly}; }
let struct = null;
function setStruct(st, quiet){
  struct = st; if (!quiet) opt.pdbCode = !st.pred && /^[0-9][A-Z0-9]{3}$/.test(st.code || '') ? st.code : ''; const pe = st.ents.filter(isProtEnt);
  const main = pe.slice().sort((a, b) => b.n*b.seq.length - a.n*a.seq.length)[0]; st.ent = main ? main.id : '';
  if (main && !quiet && (!cleanSeq(opt.protSeq) || opt.protSrc)) { opt.protSeq = main.seq; opt.protSrc = st.code; }
  /* a structure with no protein chain does not leave the previous structure's sequence in the Protein section */
  else if (!main && !quiet && opt.protSrc) { opt.protSeq = ''; opt.protSrc = ''; }
  if (PROJ && !quiet) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
  saveOpt(); cur = 'struct'; syncControls(); render();
  if (!quiet) { const m = auMass(st); toast(`Loaded ${st.code}: ${st.chains.length} chain${st.chains.length === 1 ? '' : 's'}, asymmetric unit ${fmt(m.all/1000, 1)} kDa`); }
}
const pdbStatus = (t, html) => { const el = $('#pdbStatus'); if (html) el.innerHTML = t; else el.textContent = t; };
async function loadPdb(raw){
  const code = String(raw || '').trim().toUpperCase(); if (!/^[0-9][A-Z0-9]{3}$/.test(code)) { pdbStatus('A PDB code has 4 characters, like 1UBQ.'); return; }
  pdbStatus(`Loading ${code}…`);
  try { const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 15000);
    const r = await fetch(`https://files.rcsb.org/download/${code}.cif`, {signal: ctl.signal}); clearTimeout(tm);
    if (r.status === 404) { pdbStatus(`${code} is not in the PDB.`); return; } if (!r.ok) throw new Error('http ' + r.status);
    setStruct(parseStructure(await r.text(), code + '.cif', 'pdb')); pdbStatus(''); }
  catch (e) { pdbStatus(`This view cannot reach the PDB. <a href="https://files.rcsb.org/download/${code}.cif" target="_blank" rel="noopener">Download ${code}.cif</a>, then drop it here or <button type="button" class="linkbtn" id="pdbPick">choose the file</button>.`, true); }
}
async function loadStructFile(f){ try { setStruct(parseStructure(await f.text(), f.name, 'file')); pdbStatus(''); } catch (e) { toast(`Could not read a structure from ${f.name}`); } }
$('#pdbGet').addEventListener('click', () => loadPdb($('#pdbCode').value));
$('#pdbFileBtn').addEventListener('click', () => $('#pdbFile').click());
$('#pdbCode').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); loadPdb(e.target.value); } });
$('#pdbStatus').addEventListener('click', e => { if (e.target.id === 'pdbPick') $('#pdbFile').click(); });
$('#pdbFile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) loadStructFile(f); });
$('#protEnt').addEventListener('change', e => { if (!struct) return; struct.ent = e.target.value; const en = struct.ents.find(x => x.id === struct.ent); if (en) { opt.protSeq = en.seq; opt.protSrc = struct.code; } saveOpt(); syncControls(); render(); });
['#o-tagPreset', '#o-tagPreset2'].forEach(sel => $(sel).addEventListener('change', e => { if (opt.tagPreset !== e.target.value) { if (opt.tagPreset === 'custom' && e.target.value !== 'custom' && opt.tagSeq) customTagSeq = opt.tagSeq; opt.tagPreset = e.target.value; } opt.tagSeq = opt.tagPreset === 'custom' ? customTagSeq : ''; syncControls(); saveOpt(); renderList(); syncAllChargeWarnings(); render(); }));
/* the three forms a purification sees: untagged, tagged, and the tag on its own */
/* protForms is called once per lane and band on every gel render, and each call works out pI by bisection for three
   sequences: cache it on everything it reads (#1809: Fill labels took 12 s with a gel loaded). Callers get copies. */
let protFormsMemo = {key: null, val: []};
function protForms(){
  const key = [opt.protSeq, opt.tagSeq, opt.tagPreset, opt.tagPos, opt.cysOx].map(String).join('\u0001');
  if (protFormsMemo.key !== key) protFormsMemo = {key, val: protFormsCalc()};
  return protFormsMemo.val.map(x => Object.assign({}, x));
}
function protFormsCalc(){
  const p = cleanSeq(opt.protSeq), tg = cleanSeq(opt.tagSeq) || tagPresetSeq(opt.tagPreset, opt.tagPos), name = (TAG_PRESETS[opt.tagPreset] || ['tag'])[0];
  if (!p) return [];
  if (!tg) return [{k: 'Untagged', seq: p}].map(x => Object.assign(x, {mass: seqMass(x.seq), pi: seqPI(x.seq), a280: seqA280(x.seq), unk: seqUnknowns(x.seq)}));
  const fusion = opt.tagPos === 'C' ? p + tg : tg + p;
  const sp = splitOrf(fusion, p), pn = sp.cut ? sp.cut.name : 'protease';
  const scar = sp.prot !== p ? (sp.cterm && sp.prot.startsWith(p) ? `Includes C-terminal ${sp.prot.slice(p.length)} left after ${pn} cleavage` : !sp.cterm && sp.prot.endsWith(p) ? `Includes N-terminal ${sp.prot.slice(0, sp.prot.length - p.length)} left after ${pn} cleavage` : '')
    : sp.cut && sp.cterm && sp.cut.k !== 'sumo' ? `Includes C-terminal ${sp.cut.k === 'tev' ? 'ENLYFQ' : sp.cut.k === '3c' ? 'LEVLFQ' : sp.cut.k === 'thrombin' ? 'LVPR' : 'protease site'} left after ${pn} cleavage`
    : sp.cut && !sp.cterm && sp.cut.k === 'tev' && sp.prot ? `Includes N-terminal +${sp.prot[0]} (P1′ residue after ENLYFQ↓${sp.prot[0]} ${pn} cleavage)`
    : sp.cut && !sp.cterm && sp.cut.k === '3c' && sp.prot.length >= 2 ? `Includes N-terminal ${sp.prot.slice(0, 2)} left after ${pn} cleavage`
    : sp.cut && !sp.cterm && sp.cut.k === 'thrombin' && sp.prot.length >= 2 ? `Includes N-terminal ${sp.prot.startsWith('GSH') ? 'GSH' : sp.prot.slice(0, 2)} left after ${pn} cleavage` : '';
  const out = [
    {k: 'Untagged', t: scar || undefined, scar, seq: sp.prot},
    {k: 'Tagged', t: `${name} on the ${opt.tagPos === 'C' ? 'C' : 'N'} terminus`, seq: fusion},
    {k: 'Tag only', t: name, seq: sp.tag}
  ];
  return out.map(x => Object.assign(x, {mass: seqMass(x.seq), pi: seqPI(x.seq), a280: seqA280(x.seq), unk: seqUnknowns(x.seq)}));
}
const epsMwDa = () => { const F = protForms(), f = opt.epsMode === 'tagged' && F[1] ? F[1] : F[0]; return (f && f.mass > 0) ? f.mass : (numOr(opt.protKda, 0) > 0 ? +opt.protKda * 1000 : 0); };
const fmtA280 = (v, d = 2) => { const x = +v; if (!(x > 0) || x >= 0.1) return fmt(x, d); const k = 2 - Math.floor(Math.log10(+x.toPrecision(3)) + 1e-12); return k > 20 ? x.toPrecision(3) : fmt(x, Math.max(d, k)); };
function renderProt(){
  const put = (sel, v) => { const e = $(sel); if (e && e !== document.activeElement && e.value !== v) e.value = v; };
  put('#pdbCode', opt.pdbCode || ''); put('#protSeq', opt.protSeq || ''); put('#tagSeq', opt.tagSeq || '');
  $('#tagSeq').placeholder = tagPresetSeq(opt.tagPreset, opt.tagPos) || "Paste the tag's sequence, including any linker and protease site";
  $('#protPanel').classList.toggle('notag', !opt.tagPreset && !cleanSeq(opt.tagSeq) && !($('#tagSeq').value || '').trim());
  const epsSel = $('#o-epsMode');
  if (epsSel) {
    const F = protForms();
    const v = opt.epsMode || 'auto';
    const ut = F.length && F[0].a280 ? `Untagged (${fmtA280(F[0].a280, 3)})` : 'Untagged';
    const tg = F.length > 1 && F[1].a280 ? `Tagged (${fmtA280(F[1].a280, 3)})` : 'Tagged';
    epsSel.innerHTML = `<option value="auto">Auto (by step)</option><option value="untagged">${esc(ut)}</option><option value="tagged">${esc(tg)}</option>`;
    epsSel.value = v;
  }
  const pe = struct ? struct.ents.filter(isProtEnt) : [], ew = $('#protEntWrap'); ew.hidden = pe.length < 2;
  if (pe.length > 1) { const h = pe.map(e => `<option value="${esc(e.id)}"${e.id === struct.ent ? ' selected' : ''}>${esc(e.desc || 'Entity ' + e.id)} (chain${e.chains.length > 1 ? 's' : ''} ${esc(e.chains.join(', '))})</option>`).join(''); const sl = $('#protEnt'); if (sl._h !== h) { sl._h = h; sl.innerHTML = h; } }
  const F = protForms();
  $('#protTable').innerHTML = F.length ? `<tr><th>Form</th><th title="Residues">aa</th><th>kDa</th><th>pI</th><th title="A280 of a 1 mg/mL solution, 1 cm path, ${opt.cysOx ? 'cystines oxidized' : 'cysteines reduced'}">A₂₈₀</th></tr>` +
    F.map(x => `<tr><td${x.t ? ` title="${esc(x.t)}"` : ''}>${esc(x.k)}${x.unk ? `<br><span class="warnc" style="font-size:0.85em">(approximate: ${x.unk} unknown residue${x.unk > 1 ? 's' : ''} counted as average)</span>` : ''}</td><td>${x.seq.length}</td><td>${x.unk ? '≈ ' : ''}${fmt(x.mass/1000, 1)}</td><td class="prot-pi-cell" data-pi="${x.pi ?? ''}" data-seq="${esc(x.seq || '')}" tabindex="0" role="button" style="cursor:pointer;text-decoration:underline dotted var(--muted);" title="Click or hover to view net charge curve Z(pH)">${x.unk ? '≈ ' : ''}${fmt(x.pi, 2)}</td><td>${x.a280 ? (x.unk ? '≈ ' : '') + fmtA280(x.a280, 2) : '<span title="No Trp or Tyr">none</span>'}</td></tr>`).join('') : '';
  const cw = $('#cysOxWrap'); if (cw) cw.hidden = !F.some(x => seqCys(x.seq) >= 2);
  $('#protUse').hidden = !F.length;
  { const seqEps = F.length ? F.slice(0, 2).map(x => { const t = x.a280 ? `${x.k}: ε₂₈₀ ${Math.round(x.a280*x.mass).toLocaleString('en-US')} M⁻¹cm⁻¹, E1% ${fmtA280(x.a280*10, 2)}, A₂₈₀ of 1 mg/mL ${fmtA280(x.a280, 3)}${(c => c >= 2 ? (opt.cysOx ? ` (${cysNote(c)}, +${125*Math.floor(c/2)} M⁻¹cm⁻¹ for ${Math.floor(c/2)} cystine${Math.floor(c/2) > 1 ? 's' : ''}; reduced ε₂₈₀ ${Math.round(x.a280*x.mass - 125*Math.floor(c/2)).toLocaleString('en-US')} M⁻¹cm⁻¹, Pace et al., 1995)` : ` (${cysNote(c)}; with all ${2*Math.floor(c/2)} of ${c} Cys as cystine, ε₂₈₀ ${Math.round(x.a280*x.mass + 125*Math.floor(c/2)).toLocaleString('en-US')} M⁻¹cm⁻¹, Pace et al., 1995)`) : '')(seqCys(x.seq))}` : ''; return x.unk ? (t ? t + ` ` : `${x.k}: `) + `(approximate: ${x.unk} unknown residue${x.unk > 1 ? 's' : ''} counted as average)` : t; }).filter(Boolean).join('. ') + (F.some(x => x.a280 || x.unk) ? '.' : '') : '', man = manEps();
    $('#protEps').textContent = man > 0 && man <= 100 ? `Using custom A₂₈₀ of 1 mg/mL (${fmtA280(man, 3)}, E1% ${fmtA280(man*10, 2)})` + (seqEps ? `; sequence estimate: ${seqEps}` : F.length ? '; sequence estimate: none (no Trp or Tyr).' : '.') : seqEps; }
  { const man = manEps(), mw = epsMwDa(), wh = man > 100 ? `${esc(Math.round(man).toLocaleString('en-US'))} looks like a molar ε₂₈₀ (M⁻¹cm⁻¹), not A₂₈₀ of 1 mg/mL — Beer-Lambert mass is withheld.${mw > 0 ? ` <button type="button" class="linkbtn" data-epsconv="1">Convert ÷ MW → ${fmtA280(man/mw, 2)}</button>` : ' Divide by MW (Da) to get A₂₈₀ of 1 mg/mL.'}` : man > 10 ? `Unit check: ${esc(fmtAuto(man))} is used as A₂₈₀ of 1 mg/mL (most proteins are 0.3–3.5; check this is not mM⁻¹cm⁻¹ or E1%).` : '';
    ['#epsWarn', '#extWarn'].forEach(sel => { const w = $(sel); if (!w) return; if (w._h !== wh) { w._h = wh; w.innerHTML = wh; } w.hidden = !wh; }); }
  if (struct) { const m = auMass(struct), np = struct.chains.length;
    const big = struct.ents.filter(e => e.fw >= 500 && !/water/i.test(e.type)), cut = t => t.length > 26 ? t.slice(0, 24).trim() + '…' : t;
    const parts = big.slice(0, 4).map(e => `${e.n > 1 ? e.n + ' × ' : ''}${fmt(e.fw/1000, 1)} kDa${e.desc ? ' ' + cut(e.desc) : ''}`).join(' + ') + (big.length > 4 ? ' + …' : '');
    $('#auInfo').textContent = `${struct.code} asymmetric unit: ${np} chain${np === 1 ? '' : 's'}, ${fmt(m.all/1000, 1)} kDa${parts ? ` (${parts})` : ''}${Math.abs(m.all - m.poly) > 50 ? ` (polymer ${fmt(m.poly/1000, 1)} kDa)` : ''}${struct.fmt === 'pdb' ? ', polymer chains only' : ''}${struct.ents.some(e => e.partial) ? ', from modeled residues only' : ''}.`; }
  else $('#auInfo').textContent = '';
  const hasSt = !!(struct && Array.isArray(struct.chains) && struct.chains.length);
  { const sw = $('#structWfWrap'), sp = $('#structPosWrap'), ww = $('#wfStructWrap');
    if (sw) sw.hidden = !hasSt;
    if (sp) sp.hidden = !(hasSt && prep.structPanel);
    if (ww) ww.hidden = !hasSt; }
  renderTitleCard();
  const pv = $('#protView'); if (pv) { pv.hidden = !(PROJ && curStep === 'construct' && struct); if (!pv.hidden) pv.querySelectorAll('[data-pview]').forEach(b => b.setAttribute('aria-pressed', String((b.dataset.pview === 'struct') === (cur === 'struct')))); }
  /* say plainly when the table is not the loaded entry, or the gel and SEC still use an older size */
  const note = $('#protNote'), main = struct && struct.ents.find(e => e.id === struct.ent), mine = cleanSeq(opt.protSeq), man = manEps(), fNote = opt.epsMode === 'tagged' && F[1] ? F[1] : F[0], isDna = mine.length >= 24 && mine.replace(/[ACGTU]/g, '').length / mine.length <= 0.10, msg = [];
  if (isDna) msg.push(`This looks like a DNA/RNA sequence (A/C/G/T only). <button type="button" class="linkbtn" id="protTransDna">Translate DNA ORF</button>`);
  else if (mine && !(man > 0 && man <= 100) && fNote && fNote.a280 === 0) msg.push(`${fNote.k === 'Tagged' ? 'This tagged sequence' : F.length > 1 && F[1].a280 > 0 ? 'The untagged sequence' : 'This sequence'} has no Trp or Tyr (ε₂₈₀ = 0), so A₂₈₀ cannot quantify it; use A₂₀₅ or a dye-binding assay.`);
  if (F.length === 1 && opt.tagPreset && opt.tagPreset !== 'custom' && !tagPresetSeq(opt.tagPreset, opt.tagPos) && TAG_PRESETS[opt.tagPreset]) msg.push(`Enter your ${esc(TAG_PRESETS[opt.tagPreset][0])} tag sequence above (or load a GenBank file) to compute tagged mass and pre-cleavage A₂₈₀; until then, pre-cleavage mg are withheld.`);
  { const raw = String(opt.protSeq || ''), nr = (raw.match(/^\s*>/gm) || []).length, r = seqRec(raw).toUpperCase(), si = r.indexOf('*'), after = si < 0 ? 0 : r.slice(si + 1).replace(/[^A-Z]/g, '').length;
    if (nr > 1) msg.push(`${nr} FASTA records pasted; using the first.`);
    if (after) msg.push(`Stop (*) after residue ${mine.length}: the ${after} residue${after > 1 ? 's' : ''} after it ${after > 1 ? 'are' : 'is'} not counted.`); }
  if (F.length > 1 && F[0].scar) msg.push(`${esc(F[0].scar)}.`);
  if (main && mine && mine !== main.seq) msg.push(`The table uses your pasted sequence, not ${esc(struct.code)}. <button type="button" class="linkbtn" id="protTake">Use ${esc(struct.code)}</button>`);
  if (F.length && +opt.protKda > 0 && Math.abs(opt.protKda - F[0].mass/1000) > 0.15) msg.push(`Gel and SEC still use ${fmt(+opt.protKda, 1)} kDa. <button type="button" class="linkbtn" id="protApply">Update to ${fmt(F[0].mass/1000, 1)}</button>`);
  const h = msg.join(' '); if (note._h !== h) { note._h = h; note.innerHTML = h; } note.hidden = !h;
}
let tcPrevFig = '';
function renderTitleCard(){
  const tc = $('#projTitleCard'); if (!tc) return;
  const hasSt = !!(struct && Array.isArray(struct.chains) && struct.chains.length);
  if (!hasSt) { tc.hidden = true; tc._k = ''; tc.innerHTML = ''; return; }
  tc.hidden = false;
  const m = auMass(struct), np = struct.chains.length, onSt = cur === 'struct';
  const nm = projProtein() || (PROJ && PROJ.name) || struct.title || struct.code || 'Target protein';
  const showBadge = !!(struct.code && nm.toUpperCase() !== struct.code.toUpperCase());
  const meta = [`${np} chain${np === 1 ? '' : 's'}`, m.all > 0 ? `${fmt(m.all/1000, 1)} kDa` : '', struct.res ? `${struct.res} Å` : ''].filter(Boolean).join(' · ');
  const k = [struct.code, nm, meta, opt.palette, onSt ? 1 : 0].join('\u0001');
  if (tc._k !== k) {
    tc._k = k;
    tc.innerHTML = `<div class="tc-top"><button type="button" class="tc-thumb" id="tcStructView" title="${onSt ? 'Return to previous figure' : 'View 3D protein structure'}" aria-label="${esc(onSt ? 'Return to previous figure' : 'View 3D structure ' + (struct.code || ''))}">${buildStructThumb(struct, 54, 38)}</button>`
      + `<div class="tc-body"><div class="tc-title-row"><span class="tc-name" title="${esc(nm)}">${esc(nm)}</span>${showBadge ? `<span class="pdb-badge">${esc(struct.code)}</span>` : ''}</div><div class="tc-meta" title="${esc(meta)}">${esc(meta)}</div></div></div>`
      + `<div class="tc-foot"><label class="check" title="Include the 3D protein structure as a panel in the purification workflow figure"><input type="checkbox" id="tc-structPanel" data-prep="structPanel"${prep.structPanel ? ' checked' : ''}>In workflow figure</label><button type="button" class="btn mini" data-tc-view="1">${onSt ? 'Back to figure' : 'View 3D'}</button></div>`;
  }
  const cb = tc.querySelector('#tc-structPanel'); if (cb && cb !== document.activeElement) cb.checked = !!prep.structPanel;
}
$('#projTitleCard').addEventListener('click', e => {
  const b = e.target.closest('#tcStructView, [data-tc-view]'); if (!b || !struct) return;
  if (cur === 'struct') {
    const fs = figures(), back = (tcPrevFig && tcPrevFig !== 'struct' && fs.some(x => x.id === tcPrevFig)) ? tcPrevFig : fs.some(x => x.id === 'workflow') ? 'workflow' : PROJ ? 'step:construct' : (fs.find(x => x.id !== 'struct') || {id: 'overlay'}).id;
    cur = back;
  } else { tcPrevFig = cur || ''; cur = 'struct'; }
  syncControls(); render();
});
$('#protView').addEventListener('click', e => { const b = e.target.closest('[data-pview]'); if (!b) return; cur = b.dataset.pview === 'struct' && struct ? 'struct' : 'step:construct'; syncControls(); render(); });
$('#protNote').addEventListener('click', e => { if (e.target.id === 'protTake' && struct) { const en = struct.ents.find(x => x.id === struct.ent); if (en) { opt.protSeq = en.seq; opt.protSrc = struct.code; saveOpt(); syncControls(); render(); } } else if (e.target.id === 'protApply') applyProt(); else if (e.target.id === 'protTransDna') { const s = cleanSeq(opt.protSeq); let tx = translateNt(s, 1, 11, false).replace(/\*.*$/, ''); if (tx.length < 8) { const m = s.match(/A[TU]G(?:[A-Z]{3})+/); if (m) tx = translateNt(m[0], 1, 11, false).replace(/\*.*$/, '') || tx; } if (tx) { opt.protSeq = tx; opt.protSrc = ''; $('#protSeq').value = tx; saveOpt(); syncControls(); render(); } } });
$('#protSeq').addEventListener('input', () => { opt.protSrc = ''; syncAllChargeWarnings(); });
$('#protSeq').addEventListener('change', () => { syncAllChargeWarnings(); });
let chargePinned = false;
$('#protTable').addEventListener('click', e => {
  const cell = e.target.closest('.prot-pi-cell'); if (!cell) return;
  const seq = cell.dataset.seq || cleanSeq(opt.protSeq), pi = parseFloat(cell.dataset.pi) || seqPI(seq);
  const card = $('#protChargeCard'); if (!card) return;
  if (!card.hidden && chargePinned) { card.hidden = true; chargePinned = false; }
  else { chargePinned = true; renderChargeCurveCard(seq, pi); card.hidden = false; }
});
$('#protTable').addEventListener('mouseenter', e => {
  const cell = e.target.closest('.prot-pi-cell'); if (!cell || chargePinned) return;
  const seq = cell.dataset.seq || cleanSeq(opt.protSeq), pi = parseFloat(cell.dataset.pi) || seqPI(seq);
  const card = $('#protChargeCard'); if (!card) return;
  renderChargeCurveCard(seq, pi); card.hidden = false;
}, true);
$('#protPanel').addEventListener('mouseleave', () => {
  if (chargePinned) return; const card = $('#protChargeCard'); if (card) card.hidden = true;
});
$('#protPanel').addEventListener('click', e => {
  if (e.target.id === 'closeChargeCard' || e.target.closest('#closeChargeCard')) {
    const card = $('#protChargeCard'); if (card) card.hidden = true; chargePinned = false;
  }
});
function applyProt(quiet){ const F = protForms(); if (!F.length) return; const u = F[0], t = F[2];
  opt.protKda = +fmt(u.mass/1000, 1); if (t) opt.tagKda = +fmt(t.mass/1000, 1);
  saveOpt(); syncControls(); render(); { const b = $('#protUse'); b.textContent = 'Applied'; b.disabled = true; setTimeout(() => { b.textContent = 'Use for gel and SEC'; b.disabled = false; }, 1600); }
  if (quiet !== true) toast(`Protein ${u.unk ? '≈ ' : ''}${opt.protKda} kDa${t ? `, tag ${t.unk ? '≈ ' : ''}${opt.tagKda} kDa` : ''} now used for the gel and SEC estimates${u.unk ? ` (approximate: ${u.unk} unknown residue${u.unk > 1 ? 's' : ''} counted as average)` : ''}`);}
$('#protUse').addEventListener('click', () => applyProt());

