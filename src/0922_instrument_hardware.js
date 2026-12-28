/* ---------- instrument: hardware ---------- */
/* ============================================================== HARDWARE ==
   Column and system specifications. Figures are the published nominal
   values for these consumables; the student can edit them in Administration.
   ========================================================================= */
/* The rated plate count of a column is what a small marker gives on it at the
   recommended flow, and it follows the bead: a 34 micrometre agarose adsorber
   with a 25 to 30 mm bed cannot give thousands of plates, which is why a
   protein peak on these columns reports a few hundred. The 8.6 micrometre size
   exclusion beads in a 300 mm bed do give ten thousand. These figures were
   three thousand and fifteen hundred, which no run ever reproduced. */
const COLUMN_LIBRARY = [
  { id:'ni1', name:'Ni affinity 1 mL', technique:'IMAC', cv:1.0, bed:25, diam:7,
    maxPressure:0.30, maxFlow:4.0, presPerFlow:0.090, plates:260,
    dp:34, refFlow:1.0, vmfrac:0.70, ligandScale:1.0,
    capacity:40, ligand:'Ni agarose', note:'Prepacked affinity column, 1 mL bed.' },
  { id:'ni5', name:'Ni affinity 5 mL', technique:'IMAC', cv:5.0, bed:25, diam:16,
    maxPressure:0.30, maxFlow:10.0, presPerFlow:0.022, plates:260,
    dp:34, refFlow:5.0, vmfrac:0.70, ligandScale:1.0,
    capacity:40, ligand:'Ni agarose', note:'Prepacked affinity column, 5 mL bed.' },
  { id:'q6',    name:'Q exchange 6 mL', technique:'AIEX', cv:6.0, bed:30, diam:16,
    maxPressure:0.60, maxFlow:10.0, presPerFlow:0.055, plates:300,
    dp:34, refFlow:4.0, vmfrac:0.70, ligandScale:1.0,
    capacity:25, ligand:'Q resin', note:'Strong anion exchanger. Rated to 0.6 MPa.' },
  { id:'secwide',  name:'SEC Wide 10/300', technique:'SEC', cv:23.6, bed:300, diam:10,
    maxPressure:1.50, maxFlow:1.0, presPerFlow:0.700, plates:10500,
    dp:8.6, refFlow:0.5, cTerm:0.12, pore:2.4e-6,
    v0frac:0.33, vtfrac:0.95, exclusion:1.2e6, permeation:1.1e3,
    capacity:0, ligand:'Cross-linked agarose', note:'Preparative SEC. Recommended flow 0.5 mL/min.' },
  { id:'secsmall', name:'SEC Small 5/150', technique:'SEC', cv:3.0, bed:150, diam:5.0,
    maxPressure:1.80, maxFlow:0.45, presPerFlow:1.40, plates:5250,
    dp:8.6, refFlow:0.125, cTerm:0.12, pore:2.4e-6,
    /* Same medium as the 10/300 above, so the same fractionation range: a
       shorter bed of one resin costs plates, not range. */
    v0frac:0.33, vtfrac:0.95, exclusion:1.2e6, permeation:1.1e3,
    capacity:0, ligand:'Cross-linked agarose/dextran', note:'Analytical SEC, 3 mL bed.' }
];

/* The flow a column can take without passing its own pressure rating, with
   water-like buffer and a clean bed.  Both numbers on a column's data sheet are
   nominal maxima and they do not always agree; where they do not, the pressure
   is the one the hardware enforces. */
/* The tubing, fittings and flow cell between the pump and the outlet are a
   laminar path in series with the bed, so the same viscosity multiplies both:
   a cold or a viscous eluent raises the whole of the pressure and not only the
   column's share. The constant is written against the 1.02 of a water-like
   buffer, which is what it was fitted at. */
const SYS_PRES_PER_FLOW = 0.015/1.02;
const pressurePerFlow = (col,visc,fouling) =>
  ((+col.presPerFlow||0)*(fouling||1) + SYS_PRES_PER_FLOW)*(visc==null?1.05:visc);
const flowAtRating = (col,visc,fouling) =>
  (+col.maxPressure||0) / Math.max(pressurePerFlow(col, visc==null?1.05:visc, fouling), 1e-6);

const SYSTEM_LIBRARY = [
  { id:'research25', name:'Research 25', maxFlow:25, maxPressure:2.0, uvPath:2,
    uvWavelengths:[280,260,215], inlets:['A1','A2','A3','A4','B1','B2'],
    fracSlots:['1.A','1.B','1.C','1.D','1.E','1.F','2.A','2.B'], loops:[0.1,0.5,1,2,5,10], dispersion:0.10,
    note:'Research-scale system, 2 mm UV cell, 96-well fraction collector.' },
  { id:'compact25', name:'Compact 25', maxFlow:25, maxPressure:2.0, uvPath:2,
    uvWavelengths:[280], inlets:['A1','A2','B1','B2'],
    fracSlots:['1.A','1.B','1.C','1.D'], loops:[0.5,1,2,5], dispersion:0.14,
    note:'Compact research system, single-wavelength UV.' }
];

/* Example buffers for the practice methods. */
const BUFFER_LIBRARY = [
  { id:'nia',    name:'Ni A  (20 mM imidazole)',  salt:0.300, imid:0.020, pH:7.6, visc:1.05, a280:0.004,
    species:'phosphate', conc:0.020, base:0, cond:31.2 },
  { id:'nia10',  name:'Ni A 10 mM (10 mM imidazole, 150 mM NaCl)', salt:0.150, imid:0.010, pH:7.6, visc:1.03, a280:0.002,
    species:'phosphate', conc:0.020, base:0, cond:17.6 },
  { id:'nib',    name:'Ni B  (500 mM imidazole)', salt:0.300, imid:0.500, pH:7.6, visc:1.10, a280:0.090,
    species:'phosphate', conc:0.020, base:0, cond:37.9 },
  { id:'nia2', name:'Ni A 2 (20 mM imidazole, second batch)',  salt:0.300, imid:0.020, pH:7.6, visc:1.05, a280:0.004,
    species:'phosphate', conc:0.020, base:0, cond:31.2 },
  { id:'qa',     name:'Q A  (20 mM imidazole pH 7.0)', salt:0.000, imid:0.020, pH:7.0, visc:1.02, a280:0.004,
    base:0, cond:1.0 },
  { id:'qb',     name:'Q B  (20 mM imid + 1 M NaCl)', salt:1.000, imid:0.020, pH:7.0, visc:1.08, a280:0.004,
    base:0, cond:85.8 },
  { id:'bta',    name:'Bis-Tris A (20 mM Bis-Tris pH 6.2)', salt:0.000, imid:0.000, pH:6.2, visc:1.01, a280:0.001,
    species:'bistris', conc:0.020, base:0, cond:1.2 },
  { id:'btb',    name:'Bis-Tris B (20 mM Bis-Tris + 1 M NaCl pH 6.2)', salt:1.000, imid:0.000, pH:6.2, visc:1.08, a280:0.001,
    species:'bistris', conc:0.020, base:0, cond:85.9 },
  { id:'trisa',  name:'Tris A (20 mM Tris pH 8.0)', salt:0.000, imid:0.000, pH:8.0, visc:1.01, a280:0.001,
    species:'tris', conc:0.020, base:0, cond:1.1 },
  { id:'trisb',  name:'Tris B (20 mM Tris + 1 M NaCl pH 8.0)', salt:1.000, imid:0.000, pH:8.0, visc:1.08, a280:0.001,
    species:'tris', conc:0.020, base:0, cond:85.9 },
  { id:'secb',   name:'SEC buffer (HEPES/NaCl)',  salt:0.150, imid:0.000, pH:7.6, visc:1.03, a280:0.001,
    species:'hepes', conc:0.020, base:0, cond:16.1 },
  { id:'water',  base:0.1, name:'Ultrapure water',          salt:0.000, imid:0.000, pH:7.0, visc:1.00, a280:0.000, cond:0.1, ri:-6 },
  { id:'naoh',   name:'0.5 M NaOH (CIP)',         salt:0.000, imid:0.000, pH:13.5, visc:1.05, a280:0.000, base:120.0, cond:120.0, ri:15, cip:true },
  { id:'etoh20', name:'20% ethanol (storage)',    salt:0.000, imid:0.000, pH:7.0, visc:1.70, a280:0.002, base:0.2, cond:0.2, ri:120, store:true },
  { id:'etoh70', name:'70% ethanol (sanitise)',   salt:0.000, imid:0.000, pH:7.0, visc:2.20, a280:0.003, base:0.2, cond:0.2, ri:430, store:true }
];

/* Generic teaching proteins. ext = A280 of a 1 mg/mL solution, 1 cm. */
const PROTEIN_LIBRARY = [
  { id:'tagged_t1', name:'His-SUMO-Target 1', mw:62000, pI:6.4, ext:0.92, tag:'His', cleaves:['t1','hissumo'] },
  { id:'t1',    name:'Target 1 (cleaved)', mw:49000, pI:6.0, ext:0.95, tag:null },
  { id:'hissumo', name:'His-SUMO tag',          mw:13000, pI:6.6, ext:0.55, tag:'His' },
  { id:'tagged_t2',name:'His-SUMO-Target 2',      mw:45000, pI:5.6, ext:0.78, tag:'His', cleaves:['t2','hissumo'] },
  { id:'t2',   name:'Target 2 (cleaved)',      mw:32000, pI:5.2, ext:0.80, tag:null },
  { id:'t3',   name:'Target 3 (acidic)',                mw:67000, pI:4.35, ext:0.70, tag:null },
  { id:'t4',     name:'Target 4 (dimer)',           mw:88000, pI:6.8, ext:0.85, tag:null },
  { id:'aggr',    name:'Aggregate / void peak', mw:2.0e6, pI:6.0, ext:0.70, tag:null, aggregate:true },
  { id:'hcp_hi',  name:'Host protein, high MW', mw:150000, pI:5.0, ext:0.80, tag:null, host:true, metalSites:2.2, metalFraction:0.06 },
  { id:'hcp_mid', name:'Host protein, mid MW',  mw:60000, pI:6.2, ext:0.85, tag:null, host:true, metalSites:1.9, metalFraction:0.06 },
  { id:'hcp_lo',  name:'Host protein, low MW',  mw:20000, pI:7.4, ext:0.75, tag:null, host:true, metalSites:1.5, metalFraction:0.06 },
  { id:'nuc',     name:'Nucleic acid',          mw:500000, pI:2.0, ext:10.0, tag:null, nucleic:true, metalFraction:0 },
  /* The three host proteins above are bulk host protein: a small share of it
     presents any metal-binding surface at all. The three below are the named
     nickel binders a capture run actually fights, the ones a student sees on
     the gel above their own band. Their site counts are set so that each
     elutes in the window reported for it: about 55 to 80 mM imidazole for the
     25 kDa host carbonic anhydrase, 80 to 120 mM for the 21 kDa
     histidine-rich chaperone, and 80 to 140 mM for the 74 kDa binder, with
     most of each population carrying the surface rather than a twentieth of
     it. Mass alone cannot know about a histidine-rich tail, which is why
     these carry a site count instead of leaving it to the rule. */
  { id:'hcp_hisrich', name:'Host protein, histidine-rich (21 kDa)', mw:21000, pI:4.9, ext:0.29, tag:null,
    host:true, metalSites:1.99, metalFraction:0.9 },
  { id:'hcp_ca',      name:'Host carbonic anhydrase (25 kDa)',      mw:25000, pI:6.2, ext:1.61, tag:null,
    host:true, metalSites:1.70, metalFraction:0.85 },
  { id:'hcp_74',      name:'Host nickel binder, 74 kDa',            mw:74000, pI:6.4, ext:1.20, tag:null,
    host:true, metalSites:1.76, metalFraction:0.85 }
];
/* Properties come from the editable library in Administration once the database is open. */
const protById = id => (DB?.proteins||PROTEIN_LIBRARY).find(p=>p.id===id);
const PROTEIN_CLASSES = [['target','Target or tag'],['host','Host protein'],['aggregate','Aggregate or void'],['nucleic','Nucleic acid']];
const protClass = p => p.host?'host':p.aggregate?'aggregate':p.nucleic?'nucleic':'target';
function applyProtClass(p,kind){
  delete p.host; delete p.aggregate; delete p.nucleic;
  if(kind==='host')p.host=true; else if(kind==='aggregate')p.aggregate=true; else if(kind==='nucleic')p.nucleic=true;
  return p;
}
/* Samples name their components by id, so a protein a sample needs is always present. */
const allSamples = () => [...SAMPLE_PRESETS, ...(Array.isArray(DB?.samples)?DB.samples:[])];
const sampleById = id => allSamples().find(s=>s.id===id);
const samplesUsing = id => allSamples().filter(s=>Array.isArray(s.comps)&&s.comps.some(([pid])=>pid===id));

