/* ---------- instrument: structure ---------- */

/* ========================================================= STRUCTURE READER ==
   A student who has a model of their protein - a file from the AlphaFold
   database, or a crystal structure from the PDB - knows more about it than its
   mass and its pI. This reads such a file, in the browser and with nothing sent
   anywhere, and works out the properties the simulation already uses: the mass,
   pI and A280 of the sequence it finds, the histidines that are actually on the
   surface and so can reach the metal of an affinity column, and how far the
   particle departs from a compact globule.

   What it cannot do is named where it is reported. A model of one chain says
   nothing about how many chains the particle has. AlphaFold's low-confidence
   regions are not a shape: they are the model saying it does not know, and a
   file from the database carries the signal peptide, which is not part of the
   protein a student purifies.
   =============================================================================== */
const RES3_TO_1 = { ALA:'A',ARG:'R',ASN:'N',ASP:'D',CYS:'C',GLU:'E',GLN:'Q',GLY:'G',HIS:'H',
  ILE:'I',LEU:'L',LYS:'K',MET:'M',PHE:'F',PRO:'P',SER:'S',THR:'T',TRP:'W',TYR:'Y',VAL:'V',
  MSE:'M',SEC:'U',PYL:'O',HSD:'H',HSE:'H',HSP:'H',CSO:'C',CME:'C',CSD:'C',PTR:'Y',SEP:'S',TPO:'T' };
const MOD_AA_3 = new Set(['MSE','SEC','PYL','HSD','HSE','HSP','CSO','CME','CSD','PTR','SEP','TPO']);
/* van der Waals radii, angstrom, and the radius of a water molecule rolled
   over the surface. Anything the file does not name is taken for carbon. */
const VDW_RADII = { C:1.70,N:1.55,O:1.52,S:1.80,P:1.80,SE:1.90,F:1.47,CL:1.75,BR:1.85,I:1.98,H:1.20 };
const SASA_PROBE = 1.40;
const ATOM_MASS = { C:12.011,N:14.007,O:15.999,S:32.06,SE:78.97,P:30.974,H:1.008 };
/* Tien and colleagues' theoretical maximum area of each residue in a
   Gly-X-Gly tripeptide, square angstrom: the denominator that turns an area
   into the fraction of a residue which is exposed. */
const MAX_ASA = { A:129,R:274,N:195,D:193,C:167,E:223,Q:225,G:104,H:224,I:197,L:201,K:236,
  M:224,F:240,P:159,S:155,T:172,W:285,Y:263,V:174,U:167,O:236 };
/* The residue names a nucleic acid chain uses. A file of DNA parses as a chain
   of residues this reader knows nothing about, which would otherwise be read as
   a protein of no mass at all. */
const NUCLEIC_RES = new Set(['DA','DC','DG','DT','DU','DI','DN','A','C','G','T','U','I','N','RA','RC','RG','RU']);
/* A residue with more than a quarter of its area exposed is on the surface.
   This is the threshold the structural literature has used since Rost and
   Sander, and on this application's own carbonic anhydrase it counts four
   reachable histidines, which is the figure the metal-binding constant was
   anchored on before any structure could be read. */
const SASA_SURFACE = 0.25;
/* AlphaFold writes its per-residue confidence in the temperature column.
   Below 70 the model is not making a structural claim. */
const PLDDT_LOW = 70;
/* The radius of gyration of a compact globule, angstrom, against the cube root
   of its residue count: fitted over fourteen compact structures, crystal and
   predicted, with a scatter of 3.4%. The scatter is why a particle within 10%
   of it is called compact and its mass is left alone. Measured Stokes radii
   agree that the two proteins this calls extended are extended: serum albumin
   and conalbumin run 8% and 20% larger than a compact protein of their mass in
   the gel filtration calibration tables, against the 15% and 24% read here. */
const SHAPE_COMPACT_A = 2.767;
/* The same reference for the second reading below, fitted the same way on the
   same structures: the median of the Kirkwood radius over the cube root of the
   residue count, 4.2% scatter against the radius of gyration's 7.7%. */
const SHAPE_COMPACT_KR = 2.935;
/* The Kirkwood sum is over pairs, so a large assembly is sampled rather than
   summed whole: 3,000 alpha carbons at an even stride, which holds the radius to
   a fraction of a per cent and keeps a 20,000-residue capsid under a second. */
const KR_MAX_POINTS = 3000;
/* A terminal segment of a predicted model whose residues come within DETACHED_A
   of nothing else in the chain, their own neighbours in sequence aside, is not
   packed against the particle: the database draws a signal peptide as an
   isolated helix beside the protein, at a confidence the scores cannot tell from
   the rest, and a helix beside the protein is not part of its size. On the panel
   this finds the signal peptide of ribonuclease A (27 residues against a known
   26), conalbumin, bovine albumin and lysozyme, and nothing at all on a folded
   structure. Past DETACHED_MOST of the chain it has found the chain itself,
   which is a disordered one, and below DETACHED_CORE left over there is no core
   to measure at all. */
const DETACHED_A = 12, DETACHED_SEQ = 8, DETACHED_MIN = 5,
      DETACHED_MOST = 0.35, DETACHED_CORE = 0.3;
/* Inside this band the reader cannot tell a particle from a compact globule and
   says so rather than moving the mass. It is set by how well the reading agrees
   with measured Stokes radii, not by the fit's own scatter: over the gel
   filtration calibration proteins the two agree to about 5%, and twice that is
   the width below which a difference means nothing. Ovalbumin is the case it
   catches - the coordinates make it 8% extended and its measured radius 5%, a
   disagreement inside the method's own resolution. */
const SHAPE_FLAT = 0.10;
/* Past this, a single predicted conformation is not describing a particle: an
   apparent mass three times the true one is beyond any folded protein, and the
   AlphaFold model of alpha-synuclein, a long confident helix, reads 3.0 here
   while the protein in a tube behaves as a 60 kDa coil. */
const SHAPE_PREDICTED_MAX = 1.35;
/* Rh/Rg of a uniform sphere, and what the calibration proteins give: 1.30
   plus or minus 0.05 over cytochrome c, myoglobin, carbonic anhydrase,
   ovalbumin, serum albumin and conalbumin. */
const SHAPE_RH_RG = 1.291;

/* What the file itself says the particle is.  A crystallographer deposits the
   biological unit beside the coordinates - REMARK 350 in a PDB file - naming
   which chains make one molecule and how many copies of them the particle
   takes.  That statement is the only thing in the file that can tell a crystal
   form's copies from the subunits of a particle, because the geometry cannot:
   two ovalbumin molecules packed in 1OVA bury 1,314 square angstrom of one
   another, more than a ferritin subunit buries against its neighbour in 1QGH
   (1,220), and ovalbumin is a monomer while the ferritin is a cage.  Where the
   file says nothing - a prediction, or coordinates stripped of their header -
   there is nothing to go on and one chain is still the reading taken. */
function parsePdbAssembly(text){
  const out = [];
  let cur = null;
  for(const line of String(text).split(/\r?\n/)){
    if(!line.startsWith('REMARK 350')) continue;
    const body = line.slice(11).trim();
    let m;
    if((m = /^BIOMOLECULE:\s*(\d+)/.exec(body))){
      cur = { id:+m[1], unit:null, chains:[], ops:new Set() }; out.push(cur); continue; }
    if(!cur) continue;
    if((m = /^(?:AUTHOR DETERMINED BIOLOGICAL UNIT|SOFTWARE DETERMINED QUATERNARY STRUCTURE):\s*(.+)$/.exec(body))){
      if(!cur.unit) cur.unit = m[1].trim().toLowerCase(); continue; }
    if((m = /^(?:APPLY THE FOLLOWING TO CHAINS|AND CHAINS):\s*(.+)$/.exec(body))){
      for(const c of m[1].split(',')){ const s = c.trim(); if(s) cur.chains.push(s); } continue; }
    if((m = /^BIOMT1\s+(\d+)/.exec(body))) cur.ops.add(+m[1]);
  }
  return out.map(a => ({ id:a.id, unit:a.unit, chains:a.chains, copies:Math.max(1, a.ops.size) }))
            .filter(a => a.chains.length);
}
/* mmCIF keeps the same thing in _pdbx_struct_assembly, but its chain list is in
   label_asym_id where the coordinates here are read by auth_asym_id, so only
   the count is taken and only from the single-record form.  A file whose
   assembly block is a loop_ reads as a file that says nothing. */
function parseCifAssembly(text){
  const m = /_pdbx_struct_assembly\.oligomeric_count\s+(\d+)/.exec(text);
  const w = /_pdbx_struct_assembly\.oligomeric_details\s+['"]?([a-z\- ]+)/i.exec(text);
  if(!m) return [];
  return [{ id:1, unit:w ? w[1].trim().toLowerCase() : null, chains:[], copies:1, count:+m[1] }];
}
/* -- the file -- */
function parseStructureFile(text){
  const warn = [], atoms = [];
  const s = String(text);
  const head = s.slice(0, 4000);
  const isCif = /_atom_site\./.test(s) && /^\s*(data_|#|loop_)/m.test(head);
  const plddt = /ALPHAFOLD/i.test(head) || /_ma_qa_metric/.test(s);
  if(isCif) parseCifAtoms(s, atoms); else parsePdbAtoms(s, atoms);
  let title = '';
  if(isCif){
    const m = s.match(/^_struct\.title\s+(?:;([\s\S]*?)^;|'([^']*)'|"([^"]*)"|(\S+))/m);
    if(m){ const raw = (m[1] ?? m[2] ?? m[3] ?? m[4] ?? '').trim();
      if(raw !== '?' && raw !== '.') title = raw; }
    if(!title){
      const eid = (s.match(/^_entry\.id\s+['"]?([^\s'"]+)/m) || s.match(/^data_(\S+)/m) || [])[1] || '';
      if(eid && eid !== '?' && eid !== '.') title = plddt && !/^AF-/i.test(eid) ? 'AlphaFold model '+eid : eid;
    }
  } else {
    const tLines = [...s.matchAll(/^TITLE\s+(?:\d+\s+)?(.*)$/gm)].map(m => m[1].trim());
    title = tLines.join(' ');
  }
  title = title.trim().replace(/\s+/g, ' ');
  const assembly = isCif ? parseCifAssembly(text) : parsePdbAssembly(text);
  return { format: isCif ? 'mmCIF' : 'PDB', atoms, plddt, title, warn, assembly };
}
const altOk = a => !a || a==='.' || a==='?' || a===' ' || a==='A' || a==='1';
function parsePdbAtoms(text, atoms){
  let model = 0, stop = false;
  const terChains = new Set();
  for(const line of String(text).split(/\r?\n/)){
    const rec = line.slice(0,6);
    if(rec.startsWith('MODEL')){ if(++model > 1) stop = true; continue; }
    if(stop) continue;
    if(rec.startsWith('TER')){ terChains.add(line[21]||'A'); continue; }
    if(rec !== 'ATOM  ' && rec !== 'HETATM') continue;
    if(!altOk(line[16])) continue;
    const chain = line[21]||'A';
    const resName = line.slice(17,20).trim().toUpperCase();
    /* In PDB format, standard polymeric amino acids are always ATOM records; HETATM is only polymeric for modified residues (MOD_AA_3) prior to that chain's TER. */
    if(rec === 'HETATM' && (!MOD_AA_3.has(resName) || terChains.has(chain))) continue;
    const x = +line.slice(30,38), y = +line.slice(38,46), z = +line.slice(46,54);
    if(!(isFinite(x) && isFinite(y) && isFinite(z))) continue;
    const name = line.slice(12,16).trim();
    let el2 = line.slice(76,78).trim().toUpperCase();
    if(!el2) el2 = (/^[0-9]/.test(name) ? name[1] : name[0]) || 'C';
    atoms.push({ el:el2, name, resName, chain, resSeq:line.slice(22,27).trim(),
      x, y, z, b:+line.slice(60,66) });
  }
}
/* Enough of mmCIF for its atom_site loop, which is all a coordinate file has. */
function parseCifAtoms(text, atoms){
  const lines = String(text).split(/\r?\n/);
  for(let i = 0; i < lines.length; ){
    if(!/^\s*loop_/.test(lines[i])){ i++; continue; }
    let j = i+1; const cols = [];
    while(j < lines.length && /^\s*_/.test(lines[j])) cols.push(lines[j++].trim());
    if(!cols.some(c => c.startsWith('_atom_site.'))){ i = j; continue; }
    const at = n => cols.indexOf('_atom_site.'+n);
    const pick = (...n) => { for(const k of n){ const v = at(k); if(v >= 0) return v; } return -1; };
    const c = { group:at('group_PDB'), el:at('type_symbol'), name:pick('auth_atom_id','label_atom_id'),
      alt:at('label_alt_id'), comp:pick('auth_comp_id','label_comp_id'),
      chain:pick('auth_asym_id','label_asym_id'), seq:pick('auth_seq_id','label_seq_id'),
      lseq:at('label_seq_id'), ins:at('pdbx_PDB_ins_code'),
      x:at('Cartn_x'), y:at('Cartn_y'), z:at('Cartn_z'), b:at('B_iso_or_equiv'),
      model:at('pdbx_PDB_model_num') };
    for(; j < lines.length; j++){
      const raw = lines[j];
      if(!raw.trim() || /^\s*(#|loop_|_|data_|save_)/.test(raw)) break;
      const f = raw.match(/'[^']*'|"[^"]*"|\S+/g); if(!f) continue;
      const get = k => { if(k < 0 || f[k] == null) return '';
        const v = f[k].replace(/^['"]|['"]$/g,''); return (v === '.' || v === '?') ? '' : v; };
      if(c.model >= 0 && get(c.model) && +get(c.model) > 1) continue;
      if(!altOk(get(c.alt))) continue;
      const resName = get(c.comp).toUpperCase();
      /* In mmCIF, non-polymer HETATM ligands lack label_seq_id ('.') and unmodified standard amino acids as HETATM are always non-polymer ligands. */
      if(get(c.group) === 'HETATM' && (!MOD_AA_3.has(resName) || (c.lseq >= 0 && !get(c.lseq)))) continue;
      const x = +get(c.x), y = +get(c.y), z = +get(c.z);
      if(!(isFinite(x) && isFinite(y) && isFinite(z))) continue;
      atoms.push({ el:(get(c.el)||'C').toUpperCase(), name:get(c.name), resName,
        chain:get(c.chain)||'A', resSeq:get(c.seq)+get(c.ins), x, y, z, b:+get(c.b) });
    }
    i = j;
  }
}
/* Atoms in file order, grouped into residues. */
function structureResidues(atoms){
  const out = [], seen = new Map();
  for(const a of atoms){
    const key = a.chain+'|'+a.resSeq+'|'+a.resName;
    let r = seen.get(key);
    if(!r){ r = { chain:a.chain, resSeq:a.resSeq, resName:a.resName,
      aa:RES3_TO_1[a.resName]||'X', atoms:[] }; seen.set(key, r); out.push(r); }
    r.atoms.push(a);
  }
  for(const r of out) r.plddt = r.atoms.reduce((t,a)=>t+(+a.b||0),0)/r.atoms.length;
  return out;
}
/* Shrake and Rupley: roll a water over every atom and count the directions in
   which it still touches solvent. The neighbour grid keeps the cost linear, so
   a thousand residues take well under a second. */
function sasaPoints(n){
  const pts = [], inc = Math.PI*(3-Math.sqrt(5));
  for(let i = 0; i < n; i++){
    const y = 1 - 2*(i+0.5)/n, r = Math.sqrt(Math.max(0,1-y*y)), phi = i*inc;
    pts.push([Math.cos(phi)*r, y, Math.sin(phi)*r]);
  }
  return pts;
}
function structureSasa(atoms, nPoints, subset){
  const pts = sasaPoints(nPoints || 92);
  const rad = atoms.map(a => (VDW_RADII[a.el] ?? 1.70) + SASA_PROBE);
  const cell = 2*rad.reduce((m,r)=>Math.max(m,r), 2);
  const grid = new Map(), key = (i,j,k) => i+','+j+','+k;
  atoms.forEach((a,n) => {
    const k = key(Math.floor(a.x/cell), Math.floor(a.y/cell), Math.floor(a.z/cell));
    const b = grid.get(k); if(b) b.push(n); else grid.set(k,[n]);
  });
  const out = new Float64Array(atoms.length), near = [];
  const todo = subset || atoms.map((a,i) => i);
  for(const n of todo){
    const a = atoms[n], ra = rad[n];
    const ci = Math.floor(a.x/cell), cj = Math.floor(a.y/cell), ck = Math.floor(a.z/cell);
    near.length = 0;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
      const b = grid.get(key(ci+i,cj+j,ck+k)); if(!b) continue;
      for(const m of b){ if(m === n) continue;
        const dx = atoms[m].x-a.x, dy = atoms[m].y-a.y, dz = atoms[m].z-a.z, sum = ra+rad[m];
        if(dx*dx+dy*dy+dz*dz < sum*sum) near.push(m); }
    }
    let open = 0;
    for(const p of pts){
      const px = a.x+ra*p[0], py = a.y+ra*p[1], pz = a.z+ra*p[2];
      let free = true;
      for(const m of near){
        const dx = px-atoms[m].x, dy = py-atoms[m].y, dz = pz-atoms[m].z;
        if(dx*dx+dy*dy+dz*dz < rad[m]*rad[m]){ free = false; break; }
      }
      if(free) open++;
    }
    out[n] = 4*Math.PI*ra*ra*open/pts.length;
  }
  return out;
}
/* How much of one chain's surface its neighbours cover, by rolling the same
   water over that chain alone and then over it in the whole file.  The
   published figure for an interface is the area of one contact, so what is
   reported is the largest single one: four copies of a monomer packed in a
   crystal each touch three others, and the sum over all of them would read like
   a particle.  Rather than roll the water once per pair, which on a
   twelve-subunit cage is twelve rolls, each square angstrom this chain loses is
   credited to whichever other chain lies nearest that atom, which costs the
   same two rolls and still separates one large interface from several small
   ones.  This is a cross-check and not the decision: see parsePdbAssembly. */
const INTERFACE_REACH = 12;          /* angstrom: far enough to name the neighbour */
function chainInterfaceArea(res, chainId, nPoints){
  const atoms = [], idx = [], other = [];
  for(const r of res) for(const a of r.atoms){
    if(r.chain === chainId) idx.push(atoms.length); else other.push({ x:a.x, y:a.y, z:a.z, c:r.chain });
    atoms.push(a);
  }
  if(!idx.length || !other.length) return { total:0, best:0, partner:null };
  const own = idx.map(i => atoms[i]);
  const alone = structureSasa(own, nPoints);
  const inAll = structureSasa(atoms, nPoints, idx);
  const cell = INTERFACE_REACH, grid = new Map(), key = (i,j,k) => i+','+j+','+k;
  other.forEach((a,n) => { const k = key(Math.floor(a.x/cell), Math.floor(a.y/cell), Math.floor(a.z/cell));
    const b = grid.get(k); if(b) b.push(n); else grid.set(k,[n]); });
  const per = new Map();
  let total = 0;
  for(let k = 0; k < idx.length; k++){
    const lost = alone[k] - inAll[idx[k]];
    if(!(lost > 0)) continue;
    total += lost;
    const a = own[k];
    const ci = Math.floor(a.x/cell), cj = Math.floor(a.y/cell), ck = Math.floor(a.z/cell);
    let bestD = INTERFACE_REACH*INTERFACE_REACH, who = null;
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let m=-1;m<=1;m++){
      const b = grid.get(key(ci+i,cj+j,ck+m)); if(!b) continue;
      for(const n of b){ const o = other[n];
        const dx = o.x-a.x, dy = o.y-a.y, dz = o.z-a.z, d = dx*dx+dy*dy+dz*dz;
        if(d < bestD){ bestD = d; who = o.c; } }
    }
    if(who !== null) per.set(who, (per.get(who)||0) + lost);
  }
  let best = 0, partner = null;
  for(const [c,v] of per) if(v > best){ best = v; partner = c; }
  return { total, best, partner };
}
/* Mass-weighted radius of gyration of the heavy atoms, angstrom. */
function structureRg(atoms){
  let M = 0, cx = 0, cy = 0, cz = 0;
  for(const a of atoms){ const w = ATOM_MASS[a.el] ?? 12.011;
    M += w; cx += w*a.x; cy += w*a.y; cz += w*a.z; }
  if(!M) return 0;
  cx /= M; cy /= M; cz /= M;
  let t = 0;
  for(const a of atoms){ const w = ATOM_MASS[a.el] ?? 12.011;
    t += w*((a.x-cx)**2 + (a.y-cy)**2 + (a.z-cz)**2); }
  return Math.sqrt(t/M);
}
/* The Kirkwood-Riseman hydrodynamic radius of the alpha carbons, angstrom:
   N squared over the sum of the reciprocal distances between them. A radius of
   gyration weights the mass by the square of its distance from the centre, so a
   hollow middle and a moving hinge count as size; this sum weights it by the
   reciprocal, which is nearer to how a molecule tumbling in a tube feels its own
   mass. Neither is right alone, which is why the reader averages them: against
   twelve published Stokes radii the radius of gyration runs 16% high on an
   intact antibody and this sum 11% low on conalbumin, while their mean beats
   both on scatter (4.8% against 6.0% and 5.5%) and on worst case (9.4% against
   16.1% and 11.0%). */
function structureKirkwood(res){
  let pts = [];
  for(const r of res){ const a = r.atoms.find(x => x.name === 'CA'); if(a) pts.push(a); }
  if(pts.length > KR_MAX_POINTS){
    const step = pts.length/KR_MAX_POINTS, taken = [];
    for(let k = 0; k < KR_MAX_POINTS; k++) taken.push(pts[Math.floor(k*step)]);
    pts = taken;
  }
  const n = pts.length;
  if(n < 2) return 0;
  let sum = 0;
  for(let i = 0; i < n; i++) for(let j = i+1; j < n; j++){
    const dx = pts[i].x-pts[j].x, dy = pts[i].y-pts[j].y, dz = pts[i].z-pts[j].z;
    sum += 1/Math.sqrt(dx*dx + dy*dy + dz*dz);
  }
  return sum ? n*n/(2*sum) : 0;
}

/* Disulphides from the coordinates: two cysteine sulphurs within 2.5 angstrom.
   A sequence calculator has to assume them; a structure can count them, and
   each one is worth 125 to the molar absorptivity at 280 nm. */
function structureDisulphides(res){
  const sg = [];
  for(const r of res) if(r.aa === 'C')
    for(const a of r.atoms) if(a.name === 'SG') sg.push(a);
  let n = 0;
  for(let i = 0; i < sg.length; i++) for(let j = i+1; j < sg.length; j++){
    const dx = sg[i].x-sg[j].x, dy = sg[i].y-sg[j].y, dz = sg[i].z-sg[j].z;
    if(dx*dx+dy*dy+dz*dz < 2.5*2.5) n++;
  }
  return n;
}
/* A histidine tag in the sequence is a tag, not a surface: the simulation has
   its own contact number for one, so the tag's own histidines are left out of
   the surface count. */
function findHisTag(seq){
  const m = String(seq).match(/H{6,}/g);
  if(!m) return null;
  const run = m.reduce((a,b) => b.length > a.length ? b : a);
  const n = run.length;
  const at = String(seq).indexOf(run);
  return { n, tag: n >= 10 ? 'His10' : n >= 8 ? 'His8' : 'His6',
    where: at < String(seq).length/2 ? 'N-terminal' : 'C-terminal', start: at };
}

/* Everything above, applied to one file. `opt.trim` drops the low-confidence
   ends, `opt.oneChain` keeps the first chain only. */
function analyseStructure(text, opt){
  opt = opt || {};
  const file = parseStructureFile(text);
  const notes = [], limits = [];
  if(!file.atoms.length) return { error:'No atom coordinates were found in that file. '+
    'A PDB file has ATOM records and an mmCIF file an atom_site loop.' };
  if(file.atoms.length > 120000) return { error:'That file has '+file.atoms.length.toLocaleString()+
    ' atoms, more than this reader will take.' };
  let res = structureResidues(file.atoms);
  /* Identify nucleic-acid chains per chain (where nucleotides outnumber amino acids) and strip
     them before building chainIds, sameChain, oneChain, chainsKept, Rg and SASA, while still
     rejecting pure nucleic-acid files that hold no protein chain. */
  {
    const rawIds = [...new Set(res.map(r => r.chain))];
    const nucChainIds = [];
    let nucCountDropped = 0;
    for(const cid of rawIds){
      const crs = res.filter(r => r.chain === cid);
      const nNuc = crs.filter(r => NUCLEIC_RES.has(r.resName)).length;
      const nAa = crs.filter(r => r.aa !== 'X').length;
      if(nNuc > nAa){ nucChainIds.push(cid); nucCountDropped += crs.length; }
    }
    if(nucChainIds.length){
      const nucSet = new Set(nucChainIds);
      const protRes = res.filter(r => !nucSet.has(r.chain));
      const aaLeft = protRes.filter(r => r.aa !== 'X').length;
      if(aaLeft < 10){
        const totalNuc = res.filter(r => NUCLEIC_RES.has(r.resName)).length;
        return { error:'That file holds '+totalNuc+
          ' nucleotides and '+aaLeft+' amino acids, so it is a nucleic acid rather than a protein. '+
          'Add a nucleic acid to the library by hand: the simulation treats it as a class of its own.' };
      }
      res = protRes;
      notes.push('Left out '+nucCountDropped+' nucleotide residue'+(nucCountDropped>1?'s':'')+
        ' (chain'+(nucChainIds.length>1?'s ':' ')+nucChainIds.join(', ')+
        ') so only the protein coordinates are read.');
      limits.push(nucCountDropped+' residue'+(nucCountDropped>1?'s are':' is')+
        ' the nucleotides of a bound nucleic acid: a protein-DNA or protein-RNA file is read as '+
        'the protein alone, and the nucleic acid is in neither the mass nor the size, though in a '+
        'tube it would be in both.');
    }
  }
  const chainIds = [...new Set(res.map(r => r.chain))];
  const chains = chainIds.map(id => {
    const rs = res.filter(r => r.chain === id);
    return { id, n: rs.length, seq: rs.map(r => r.aa).join(''),
      at: new Map(rs.map(r => [r.resSeq+(r.iCode||''), r.aa])) };
  });
  /* Two chains are copies of one another when they agree on the amino acids at
     the residue numbers they share. Comparing the sequences as strings misses a
     copy that the crystallographer could resolve less of: the gap between a
     copy and a different chain is 0.997 against 0.099, so the test is not
     delicate. */
  const SAME_CHAIN = 0.95;
  const sameChain = (a, b) => {
    const minLen = Math.min(a.n, b.n), maxLen = Math.max(a.n, b.n);
    if(minLen < 5 || minLen/Math.max(maxLen, 1) < 0.75) return false;
    const minShared = Math.min(20, Math.max(5, Math.floor(0.8*minLen)));
    let shared = 0, same = 0;
    for(const [num, aa] of a.at){ const other = b.at.get(num);
      if(other === undefined) continue; shared++; if(other === aa) same++; }
    if(shared >= minShared && same/shared >= SAME_CHAIN) return true;
    /* Some multi-chain PDB entries number Chain B continuously after Chain A (e.g. 1..108, 109..216). */
    {
      const req = Math.max(minShared, Math.floor(0.75*minLen));
      for(let d = -(b.seq.length - req); d <= a.seq.length - req; d++){
        const i0 = Math.max(0, d), i1 = Math.min(a.seq.length, b.seq.length + d);
        const ov = i1 - i0; if(ov < req) continue;
        let eq = 0;
        for(let i = i0; i < i1; i++) if(a.seq[i] === b.seq[i - d]) eq++;
        if(eq/ov >= SAME_CHAIN) return true;
      }
    }
    return false;
  };
  const identical = chains.length > 1 && chains.every(c => c === chains[0] || sameChain(c, chains[0]));
  /* Copies or subunits. The file's own deposited unit decides it where there is
     one; the contact area is measured either way and reported beside it. */
  const iface = identical ? chainInterfaceArea(res, chainIds[0]) : null;
  const buried = iface ? Math.round(iface.best) : null;
  const asm = (file.assembly || []).find(a => a.chains.includes(chainIds[0]))
            || (file.assembly || [])[0] || null;
  const unitIds = asm ? asm.chains.filter(c => chainIds.includes(c)) : [];
  const deposited = unitIds.length ? unitIds : null;
  /* A unit of one chain, or no statement at all, both read as one chain where
     the chains are copies. Otherwise the unit's own chains are kept. */
  const oneChain = opt.oneChain == null
    ? (identical && (!deposited || deposited.length === 1))
    : !!opt.oneChain;
  /* Three readings are possible and the box is one tick, so: ticked is the first
     chain alone, unticked is every chain the file holds, and untouched is the
     deposited unit, which is usually one of the two and sometimes neither. */
  const keepIds = oneChain ? [chainIds[0]]
                : opt.oneChain === false ? chainIds
                : (deposited && deposited.length < chainIds.length ? deposited : chainIds);
  if(keepIds.length < chainIds.length){
    res = res.filter(r => keepIds.indexOf(r.chain) >= 0);
    const why = oneChain
      ? (deposited ? 'the file deposits a biological unit of this one chain'
         : asm ? 'the file deposits no unit that names this chain'
         : 'the file says nothing about its biological unit, and identical chains in a crystal '+
           'form are more often copies than a particle')
      : 'the file deposits its biological unit as chains '+keepIds.join(', ');
    notes.push('Chain'+(keepIds.length > 1 ? 's '+keepIds.join(', ') : ' '+keepIds[0])+', '+
      res.length+' residues of the file\u2019s '+chainIds.length+' chains: '+why+'.'+
      (identical && buried != null ? ' The nearest neighbour covers '+buried+
        ' square angstrom of the first chain.' : ''));
  } else if(chainIds.length > 1){
    notes.push('All '+chainIds.length+' chains are kept'+
      (deposited && deposited.length < chainIds.length
        ? ', because the box below is unticked. The unit deposited with the file is '+
          (asm.unit ? asm.unit+', ' : '')+'chains '+deposited.join(', ')+' - tick the box for the '+
          'first chain alone, or leave it alone for the deposited unit.'
        : deposited ? ': the file deposits its biological unit as '+
          (asm.unit ? asm.unit+', ' : '')+'chains '+deposited.join(', ')+'.'
        : '.')+
      (identical && buried != null ? ' The nearest neighbour covers '+buried+
        ' square angstrom of the first chain.' : ''));
  }
  if(asm && asm.copies > 1) limits.push('The deposited biological unit is built by applying '+
    asm.copies+' symmetry operations to the chains in this file, so the particle is about '+
    asm.copies+' times what is read here. Only the coordinates actually present are read: '+
    'multiply the mass yourself, or fetch the file with the assembly written out.');
  /* The low-confidence ends of a predicted model are not part of the particle's
     shape: a model that says it does not know where a tail is has not put it
     anywhere meaningful. Trim per chain so homo-oligomers drop each chain's
     disordered leader/tail symmetrically, and fall back to disordered conformation
     rather than erroring when an IDP model is 100% below pLDDT 70. */
  let trimmed = null, resShape = res;
  if(file.plddt){
    const lowRun = list => { let k = 0; while(k < list.length && list[k].plddt < PLDDT_LOW) k++; return k; };
    const keptIds = [...new Set(res.map(r => r.chain))];
    /* A confident model can still put a segment where the protein has none: see
       DETACHED_A above. A terminal run that reaches nothing else in the chain is
       read like a low-confidence end, out of the shape, and out of the mass only
       if the student says so. */
    const ca = res.map(r => r.atoms.find(a => a.name === 'CA'));
    const clearOf = (i, lo, hi) => {
      const p = ca[i];
      if(!p) return false;
      for(let j = 0; j < ca.length; j++){
        if(j >= lo && j <= hi) continue;
        if(Math.abs(j-i) <= DETACHED_SEQ) continue;
        const q = ca[j];
        if(!q) continue;
        const dx = p.x-q.x, dy = p.y-q.y, dz = p.z-q.z;
        if(dx*dx + dy*dy + dz*dz < DETACHED_A*DETACHED_A) return false;
      }
      return true;
    };
    let dLead = 0, dTail = 0;
    if(keepIds.length === 1 && ca.every(Boolean)){
      while(dLead < res.length-DETACHED_SEQ && clearOf(dLead, 0, dLead)) dLead++;
      while(dTail < res.length-DETACHED_SEQ && clearOf(res.length-1-dTail, res.length-1-dTail, res.length-1)) dTail++;
      if(dLead < DETACHED_MIN) dLead = 0;
      if(dTail < DETACHED_MIN) dTail = 0;
      /* On a chain that is extended all through, every residue reaches nothing.
         An unfolded chain is not a folded particle with an arm beside it, so past
         a third of the chain the rule stands down and the reading below decides. */
      if(dLead + dTail > DETACHED_MOST*res.length){ dLead = 0; dTail = 0; }
    }
    if(dLead || dTail) notes.push('A terminal segment of this model reaches nothing else in the '+
      'chain: '+(dLead ? dLead+' residue'+(dLead>1?'s':'')+' at the start' : '')+
      (dLead && dTail ? ' and ' : '')+(dTail ? dTail+' residue'+(dTail>1?'s':'')+' at the end' : '')+
      '. A model draws such a segment confidently and beside the protein rather than in it, so it '+
      'is left out of the size. What it is depends on which end it is on. '+
      (dLead ? 'At the start it may be a signal peptide, which a database model carries and the '+
        'protein a student purifies does not, or a cloning tag. ' : '')+
      (dTail ? 'At the end it is not a signal peptide, since those are cut off the start: a '+
        'cloning tail, a membrane anchor, or a flexible arm of a protein that really has one, all '+
        'read this way, and so does a loose end of a protein with nothing extra on it at all. ' : '')+
      'Check it against the sequence database before the box below takes it out of the mass as '+
      'well. Where the segment ends here is where the model stops touching itself, which is near '+
      'a real boundary but is not the cleavage site.');
    const nextShape = [], nextDrop = [];
    let anyTrim = false, firstInfo = null, noCoreSaid = false;
    for(const cid of keptIds){
      const crs = res.filter(r => r.chain === cid);
      const one = keptIds.length === 1;
      const lead = Math.max(lowRun(crs), one ? dLead : 0),
            tail = Math.max(lowRun([...crs].reverse()), one ? dTail : 0);
      /* A model can be ends and almost nothing else: the database model of
         preproinsulin is 95 low-confidence residues out of 110, and a shape read
         off the 15 left is a shape read off a fragment. Where trimming would
         leave less than a third of the chain, nothing is trimmed and the chain is
         read whole, which the disordered reading below then catches. */
      const keptAfter = crs.length - (lead >= 5 ? lead : 0) - (tail >= 5 ? tail : 0);
      const noCore = lead < crs.length && keptAfter < Math.max(20, DETACHED_CORE*crs.length);
      if(noCore && !noCoreSaid){
        noCoreSaid = true;
        limits.push('Trimming the ends of this model would leave '+keptAfter+' of its '+
          crs.length+' residues, so there is no folded core here to measure: the whole chain is '+
          'read instead, and a chain that is mostly ends is read as a disordered one.');
      }
      if(lead >= crs.length){
        /* 100% low-confidence chain: keep full chain as disordered unless user explicitly asked to drop termini */
        if(!opt.dropTermini) nextDrop.push(...crs);
        anyTrim = true;
        if(!firstInfo) firstInfo = { lead:crs.length, tail:0, first:crs[0].resSeq, last:crs[crs.length-1].resSeq,
          leadLast:crs[crs.length-1].resSeq, tailFirst:null };
      } else if(!noCore && (lead >= 5 || tail >= 5)){
        const a = lead >= 5 ? lead : 0, b = (tail >= 5 && a + tail < crs.length) ? tail : 0;
        const sliced = crs.slice(a, crs.length - b);
        nextShape.push(...sliced);
        nextDrop.push(...(opt.dropTermini ? sliced : crs));
        if(a || b){
          anyTrim = true;
          if(!firstInfo) firstInfo = { lead:a, tail:b, first:crs[0].resSeq, last:crs[crs.length-1].resSeq,
            leadLast: a ? crs[a-1].resSeq : null, tailFirst: b ? crs[crs.length-b].resSeq : null };
        }
      } else {
        nextShape.push(...crs);
        nextDrop.push(...crs);
      }
    }
    if(anyTrim && firstInfo){
      trimmed = firstInfo;
      const a = trimmed.lead, b = trimmed.tail;
      if(opt.dropTermini) res = nextDrop;
      resShape = nextShape.length ? nextShape : res;
      if(res.length){
        const tailReason = a && !b
          ? ': a database model can carry an N-terminal signal peptide, which is cut off the protein a student purifies, so check whether this is one. Confidence sets that boundary, not the cleavage site, so it can fall either side of it'
          : !a && b
          ? ': check whether this is a flexible C-terminal tail of the native protein or a cloning extension'
          : ': a database model can carry an N-terminal signal peptide or an unstructured terminal tail, so check whether they belong to the protein you purify';
        notes.push('Residues '+(a ? trimmed.first+' to '+trimmed.leadLast : '')+
          (a && b ? ' and ' : '')+(b ? trimmed.tailFirst+' to '+trimmed.last : '')+
          (dLead || dTail ? ' are either below pLDDT '+PLDDT_LOW+' or reach nothing else in the chain'
                        : ' are below pLDDT '+PLDDT_LOW)+' and are left out of the shape'+
          (opt.dropTermini ? ', the mass, the pI and the A280' :
            '. They are still counted in the mass, the pI and the A280'+tailReason)+'.');
      }
    }
  }
  if(!res.length || !resShape.length) return { error:'Nothing is left of that model once its low-confidence ends are removed.' };
  const aminoAcids = res.filter(r => r.aa !== 'X').length;
  const nucleotides = res.filter(r => NUCLEIC_RES.has(r.resName)).length;
  if(nucleotides > aminoAcids) return { error:'That file holds '+nucleotides+
    ' nucleotides and '+aminoAcids+' amino acids, so it is a nucleic acid rather than a protein. '+
    'Add a nucleic acid to the library by hand: the simulation treats it as a class of its own.' };
  if(aminoAcids < 10) return { error:'That file holds '+aminoAcids+' amino acid'+
    (aminoAcids===1?'':'s')+'. A model has to be most of a chain before anything can be read off it.' };
  const seq = res.map(r => r.aa).join('');
  const unknown = res.filter(r => r.aa === 'X').length;
  if(unknown) limits.push(unknown+' residue'+
    (unknown>1?'s are not standard amino acids and count':' is not a standard amino acid and counts')+
    ' for nothing in the mass or the pI.');
  /* mass, pI and A280 from the sequence the file holds */
  const s = seq.replace(/X/g,'');
  const counts = seqCounts(s);
  const mwSeq = seqMW(s);
  const chainsKept = new Set(res.map(r => r.chain)).size;
  const mw = (mwSeq || 0) + 18.0153*(chainsKept-1);     /* one terminus pair per chain */
  const ss = structureDisulphides(res);
  const eps = 5500*(counts.W||0) + 1490*(counts.Y||0) + 125*ss;
  const ext = mw ? eps/mw : 0;
  /* For a multi-chain model pbSeqCharge multiplies the terminal term by chainsKept, so every chain gets the first residue's N-terminal pK and the last residue's C-terminal pK. */
  let lo = 0, hi = 14;
  for(let i = 0; i < 60; i++){ const mid = (lo+hi)/2; if(pbSeqCharge(counts, mid, chainsKept, PK_NT[s[0]] ?? 7.5, PK_CT[s.at(-1)] ?? 3.55) > 0) lo = mid; else hi = mid; }
  const pI = (lo+hi)/2;
  /* surface histidines, the tag's own excluded across every kept chain (never across chain boundaries or unresolved sequence gaps) */
  const area = structureSasa(res.flatMap(r => r.atoms));
  let k = 0; const his = [];
  for(const r of res){
    let a = 0; for(let i = 0; i < r.atoms.length; i++, k++) a += area[k];
    r.area = a; r.rsa = a/(MAX_ASA[r.aa] || 200);
  }
  const tagSet = new Set();
  const taggedChains = [];
  let tag = null;
  const keptChainObjs = [...new Set(res.map(r => r.chain))].map(cid => {
    const crs = res.filter(r => r.chain === cid);
    return { id:cid, crs, n:crs.length, seq:crs.map(r => r.aa).join(''),
      at:new Map(crs.map(r => [r.resSeq, r.aa])) };
  });
  for(const co of keptChainObjs){
    const crs = co.crs;
    let runStart = -1, runLen = 0;
    const flushRun = () => {
      if(runLen >= 6){
        const tagType = runLen >= 10 ? 'His10' : runLen >= 8 ? 'His8' : 'His6';
        const where = (runStart + runLen/2) < crs.length/2 ? 'N-terminal' : 'C-terminal';
        const resNums = new Set();
        for(let m = runStart; m < runStart + runLen; m++){ tagSet.add(crs[m]); resNums.add(crs[m].resSeq); }
        taggedChains.push({ co, resNums, where });
        if(!tag || runLen > tag.n) tag = { n:runLen, tag:tagType, where, start:runStart, chain:co.id };
      }
      runStart = -1; runLen = 0;
    };
    for(let idx = 0; idx < crs.length; idx++){
      if(crs[idx].aa === 'H'){
        if(runLen > 0){
          const prevN = parseInt(crs[idx-1].resSeq, 10), curN = parseInt(crs[idx].resSeq, 10);
          if(Number.isFinite(prevN) && Number.isFinite(curN) && Math.abs(curN - prevN) > 1) flushRun();
        }
        if(runLen === 0) runStart = idx;
        runLen++;
      } else if(runLen > 0) flushRun();
    }
    if(runLen > 0) flushRun();
  }
  /* If one subunit of a homo-oligomer resolves only a partial stub of the same terminal tag (e.g. 2 of 10 His), mask that copy's stub too. */
  for(const co of keptChainObjs){
    for(const tc of taggedChains){
      if(tc.co !== co && sameChain(co, tc.co)){
        for(const r of co.crs) if(r.aa === 'H' && tc.resNums.has(r.resSeq)) tagSet.add(r);
      }
    }
  }
  res.forEach(r => { if(r.aa === 'H'){
    const inTag = tagSet.has(r);
    his.push({ resSeq:r.resSeq, chain:r.chain, rsa:r.rsa, inTag });
  }});
  const surfaceHis = his.filter(h => !h.inTag && h.rsa > SASA_SURFACE).length;
  const borderline = his.filter(h => !h.inTag && h.rsa > 0.15 && h.rsa <= SASA_SURFACE).length;
  if(borderline) limits.push(borderline+' further histidine'+(borderline>1?'s sit':' sits')+
    ' just under the quarter-exposed line and '+(borderline>1?'are':' is')+' not counted. '+
    'A count near the threshold is the least certain number here.');
  /* shape: pLDDT disorder metrics reflect the kept chain(s) as a whole, while Rg is read off resShape.
     Short peptides (< 50 residues) lack a globular core, so their compact reference has a 50-residue thickness floor. */
  const plddtList = res.map(r => r.plddt);
  const meanPlddt = plddtList.reduce((a,b)=>a+b, 0)/res.length;
  const lowFrac = plddtList.filter(v => v < PLDDT_LOW).length/res.length;
  const rg = structureRg(resShape.flatMap(r => r.atoms));
  const kr = structureKirkwood(resShape);
  const rgCompactRaw = SHAPE_COMPACT_A*Math.cbrt(resShape.length);
  const krCompactRaw = SHAPE_COMPACT_KR*Math.cbrt(resShape.length);
  const rgBase = resShape.length < 50 ? Math.max(rgCompactRaw, SHAPE_COMPACT_A*Math.cbrt(50)) : rgCompactRaw;
  const krBase = resShape.length < 50 ? Math.max(krCompactRaw, SHAPE_COMPACT_KR*Math.cbrt(50)) : krCompactRaw;
  const rgCompactRef = rg >= rgCompactRaw ? rgBase : rgCompactRaw;
  const rawRg = rg >= rgCompactRaw ? Math.max(1, rg/rgBase) : rg/rgCompactRaw;
  const rawKr = kr ? (kr >= krCompactRaw ? Math.max(1, kr/krBase) : kr/krCompactRaw) : rawRg;
  const raw = (rawRg + rawKr)/2;
  const shapeRaw = +raw.toFixed(3);
  let shape = Math.abs(raw-1) <= SHAPE_FLAT ? 1 : clamp(raw, SHAPE_MIN, SHAPE_MAX);
  let conformation = 'globular';
  const extended = raw > SHAPE_PREDICTED_MAX;
  if(file.plddt && (lowFrac > 0.5 || extended)){
    conformation = 'disordered'; shape = 1;
    notes.push(extended
      ? 'These coordinates are '+shapeRaw.toFixed(2)+' times as extended as a compact protein of the '+
        'same chain length, which no folded particle is. One predicted conformation cannot carry '+
        'a claim that large, so the chain is read as disordered and its size comes from the '+
        'chain-length relation instead. Confidence scores do not catch this on their own: a model '+
        'can be confident about a long helix that the protein only adopts on a membrane. A protein '+
        'that is part folded domain and part long tail lies between the two readings this bench '+
        'has, and the size it gives here is the larger of them.'
      : Math.round(lowFrac*100)+'% of the model is below pLDDT '+PLDDT_LOW+
        ', so it is read as a disordered chain and its size comes from the chain-length '+
        'relation, not from these coordinates: a low-confidence model is one arbitrary '+
        'conformation out of many, and its radius of gyration is not the radius of a particle.');
  } else if(extended){
    limits.push('These coordinates are '+shapeRaw.toFixed(2)+' times as extended as a compact protein '+
      'of the same chain length. An experimental structure is taken as it comes, but check that '+
      'the file is one particle and not a crystal form\u2019s copies before trusting the size. '+
      'A particle that is hinged or hollow still reads more extended here than its measured Stokes '+
      'radius makes it, even on the mean of the two readings: an intact antibody reads 1.43 '+
      'against a measured 1.33, and the GroEL barrel 1.22 against a measured 1.17, because a '+
      'radius of gyration counts the empty middle and a moving hinge, and a molecule tumbling in '+
      'a tube does not. The radius of gyration alone put the antibody at 1.55.');
  } else if(file.plddt && lowFrac > 0.15){
    limits.push(Math.round(lowFrac*100)+'% of the part used for the shape is below pLDDT '+
      PLDDT_LOW+', so the shape is less certain than the rest.');
  }
  if(!file.plddt) limits.push('This file carries no AlphaFold confidence scores, so nothing here '+
    'rests on them: a crystal structure is taken as it comes, and residues it does not resolve '+
    'are not in it at all.');
  if(identical) limits.push('All '+chains.length+' chains in the file are the same sequence'+
    (deposited ? ', and the unit deposited with it holds '+deposited.length+' of them'
               : ', and the file deposits no biological unit')+'. A deposited unit is the '+
    'crystallographer\u2019s reading and not a measurement in solution: for ovalbumin (1OVA) it '+
    'says dimeric, where the protein runs as a 45 kDa monomer on the very columns here. The '+
    'area the contact buries cannot settle it either - two ovalbumin copies bury more of one '+
    'another than a ferritin subunit buries in its cage - so where the mass matters, check the '+
    'sequence database\u2019s own subunit line and use the box to say which it is. This reading '+
    'is '+chainsKept+' chain'+(chainsKept>1?'s':'')+', so one chain is about '+
    Math.round(mw/Math.max(1,chainsKept)).toLocaleString()+' Da.'+
    (deposited && deposited.length === 2 ? ' A deposited unit of two identical chains is the '+
      'least reliable kind there is: a pair that only touch in the lattice is easy to take for a '+
      'dimer, and that is exactly what happened to the ovalbumin above.' : ''));
  limits.push('The pI is the sequence calculation, the same one a pasted sequence gives, and a '+
    'structure does not improve it: for hen lysozyme it computes 9.3 against a measured 11.3. '+
    'The net charge this bench uses still comes from the mass and the pI.');
  limits.push('Bound metals, glycans and anything else the protein carries change the mass and '+
    'the size, and none of them is in a prediction of a bare chain. A membrane protein brings its '+
    'own surround as well - the detergent micelle or nanodisc it has to be kept in - which can be '+
    'as heavy as the protein and is what size exclusion then sees. None of that is in a '+
    'coordinate file. Where the file deposits no biological unit, as a prediction does not, what '+
    'is read here is one molecule of one chain.');
  return { format:file.format, title:file.title, plddt:file.plddt, atoms:file.atoms.length,
    residues:res.length, shapeResidues:resShape.length, oneChain, chains: chains.map(c => ({ id:c.id, n:c.n, seq:c.seq })), chainsKept, identical,
    buried, buriedAll: iface ? Math.round(iface.total) : null,
    assembly: asm ? { unit:asm.unit, chains:asm.chains, copies:asm.copies } : null,
    keptIds: keepIds, trimmed, seq, unknown, ss,
    mw:+mw.toFixed(1), pI:+pI.toFixed(2), ext:+ext.toFixed(3), eps,
    tag, his, surfaceHis, rg:+rg.toFixed(2), rh:+(SHAPE_RH_RG*rg).toFixed(2),
    kr:+kr.toFixed(2), rawRg:+rawRg.toFixed(3), rawKr:+rawKr.toFixed(3),
    krCompact:+(SHAPE_COMPACT_KR*Math.cbrt(resShape.length)).toFixed(2),
    rgCompact:+rgCompactRef.toFixed(2),
    shapeRaw, shape:+shape.toFixed(3), conformation,
    meanPlddt:+meanPlddt.toFixed(1), lowFrac:+lowFrac.toFixed(3), notes, limits };
}
