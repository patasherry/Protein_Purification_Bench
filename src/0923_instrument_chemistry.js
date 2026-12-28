/* ---------- instrument: chemistry ---------- */
/* ========================================================== PROTEIN CHEMISTRY ==
   Everything the separation depends on is worked out from the properties of the
   protein and of the column. Nothing below is a stored answer for a named
   protein. The constants are calibrated against published measurements and the
   checks that hold them are in the validation scripts shipped with this build.
   =============================================================================== */

/* -- a protein read from its sequence -- */
/* Bjellqvist pK set, the one the common sequence tools use. */
const PK_NTERM=7.50, PK_CTERM=3.55;
function seqCounts(seq){ const c={}; for(const ch of seq) c[ch]=(c[ch]||0)+1; return c; }
function seqMW(seq){ let m=18.0153; for(const ch of seq){ if(AA_MASS[ch]==null) return null; m+=AA_MASS[ch]; } return m; }
function pbSeqCharge(counts,pH,nChains=1){
  const n = Math.max(1,+nChains||1);
  let q = n*(1/(1+Math.pow(10,pH-PK_NTERM)) - 1/(1+Math.pow(10,PK_CTERM-pH)));
  for(const r in PK_POS) if(counts[r]) q += counts[r]/(1+Math.pow(10,pH-PK_POS[r]));
  for(const r in PK_NEG) if(counts[r]) q -= counts[r]/(1+Math.pow(10,PK_NEG[r]-pH));
  return q;
}
function pbSeqPI(seq){ const c=seqCounts(seq); let lo=0,hi=14;
  for(let i=0;i<60;i++){ const mid=(lo+hi)/2; if(pbSeqCharge(c,mid)>0) lo=mid; else hi=mid; } return (lo+hi)/2; }
/* Gill and von Hippel: A280 of a 1 mg/mL solution in a 1 cm cell. */
function seqExt(seq,cystine=true){ const c=seqCounts(seq), mw=seqMW(seq);
  const eps = 5500*(c.W||0)+1490*(c.Y||0)+(cystine?125*Math.floor((c.C||0)/2):0);
  return mw ? eps/mw : 0; }

/* -- charge from molecular weight and pI --
   Net charge grows with the distance from the pI and with the molecular surface,
   and saturates far from the pI. Calibrated on serum albumin, ovalbumin,
   conalbumin, lysozyme and myoglobin. */
/* A protein interacts with an ion-exchange ligand surface across a finite
   electrostatic screening patch (Debye screening footprint ~30 kDa equivalent),
   so dividing total charge by raw (MW)^2/3 down to small 12-18 kDa globules
   over-concentrates charge density on small proteins. */
const MW_PATCH_IEX = 30000;
function netCharge(mw,pI,pH){
  const size = 0.78*Math.pow((Math.max(mw,100)+MW_PATCH_IEX)/1e4, 2/3);
  const cap = 12*size;
  return cap*Math.tanh(-1.78*size*(pH-pI)/cap);
}
/* The charges actually in contact with the resin. Published characteristic
   charges, fitted from gradient-length series the way Yamamoto's method does
   it, run from about 3.5 to 8 on an ion exchanger while the net charge is six to
   twenty five. With mobile-phase parcel advection (v - x*Vm), a Yamamoto fit on
   this bench's own output recovers the characteristic contact charge directly. */
const Z_CONTACT = 1.55;
const zEff = charge => Math.min(12, Math.max(0.5, Z_CONTACT*Math.sqrt(Math.abs(charge))));
/* The eluent concentration that competes the protein off, set by how densely the
   charge sits across the resin-contact footprint. Calibrated across published
   anion-exchange elution windows for carbonic anhydrase, ovotransferrin,
   alpha-lactalbumin, ovalbumin, trypsin inhibitor, serum albumin,
   beta-lactoglobulin A/B and calmodulin. */
const EC_IEX = 0.062;
const ecIex = (mw,charge,scale) => EC_IEX*(scale||1)*Math.abs(charge)/Math.pow((Math.max(mw,100)+MW_PATCH_IEX)/1e4, 2/3);
/* An aggregate is not simply a larger smooth sphere. Where the folded surfaces
   meet, buried residues are exposed, so part of the population holds on to an
   exchanger even at a pH where the monomer's net charge would not bind at all.
   The patch is local, so its footprint is a monomer rather than the particle.
   This is why an anion exchange polishing step clears some, not all, of the
   high molecular weight material from a product that itself flows through. */
const AGG_PATCH = 3.2;            /* charges in an exposed patch */
const AGG_PATCH_FRAC = 0.55;      /* the share of the aggregate presenting one */
const ecPatch = scale => ecIex(50000, AGG_PATCH, scale);

/* The charge to use for this protein at this pH: the stated one where there is
   one, shifted by the rule's own pH dependence away from the pH it was stated
   at, and otherwise the rule. */
function chargeOf(p,pH){
  const rule = netCharge(p.mw,p.pI,pH);
  if(p.charge==null) return rule;
  const at = p.chargePH==null ? 7.0 : +p.chargePH;
  return +p.charge + (rule - netCharge(p.mw,p.pI,at));
}

/* -- immobilised metal affinity -- */
/* His is kept as the spelling older saved databases use; it means His6. */
const TAG_SITES = { His:3.0, His6:3.0, His8:3.5, His10:4.0, 'His-SUMO':3.0 };
/* A host-cell protein binds nickel through whatever histidines its own surface
   happens to present, and the surface grows with the mass: the recurring
   contaminants of a nickel capture run from 21 kDa SlyD to 100 kDa AceE do not
   elute together. With no measured site count the figure is taken from the
   surface area, mass to the two thirds, against the same 60 kDa reference the
   flat 1.2 was written for, and held between a third of that and twice it so a
   very small or very large protein does not run away with it. A protein whose
   histidines are known - a His-rich tail, a published site count - is given
   `metalSites` and the rule is not used. */
const HOST_SITES_REF_MW = 60000;
/* The tag figures above are a contact number, not a count of histidines: six
   tag histidines are worth 3.0, which is about half a unit each, because they
   are adjacent and chelate in pairs. A histidine that happens to sit on a
   protein's surface is worth less than one built into a tag, and the published
   contaminant windows say how much less: the 25 kDa host carbonic anhydrase
   comes off at 55 to 80 mM imidazole, the 21 kDa histidine-rich chaperone at
   80 to 120, the 74 kDa binder at 80 to 140, all of them far below a
   hexahistidine target at 250 to 300. SURFACE_Z is the one constant that puts
   the untagged branch below the target while still holding through the 20 mM
   wash every protocol starts with, and SURFACE_Z_MAX is the statement that a
   surface which happens to present histidines cannot out-chelate a tag built
   to do it, whatever number is typed into the field. */
const SURFACE_Z = 0.88, SURFACE_Z_MAX = 2.4;
/* A count of surface histidines, for a protein whose structure is known.
   Scattered histidines cannot all reach the metal at once, so the contacts a
   surface makes saturate rather than add up: the curve below approaches
   SURFACE_Z_MAX and never reaches it. It is anchored on this application's own
   carbonic anhydrase, which is carried as 1.7 contacts on the tag scale and
   presents about four reachable surface histidines, so a protein described
   either way now behaves the same. The straight line this replaces made four
   histidines 1.0, half of the same protein's other description, which bound
   and then washed off; and it put the whole difference between a failed and a
   complete recovery between the sixth histidine and the eighth. */
const SURFACE_HIS_HALF = 1.647;        /* histidines for half of SURFACE_Z_MAX */
const surfaceHisSites = n => { const h=Math.max(0,+n||0);
  return SURFACE_Z_MAX*h/(h+SURFACE_HIS_HALF); };
function zImac(p){
  if(p.tag) return TAG_SITES[p.tag] ?? 3.0;
  const stated =
    p.metalSites!=null ? Math.max(0,+p.metalSites) :
    p.surfaceHis!=null ? surfaceHisSites(p.surfaceHis) :
    !p.host ? 0.8 :
    1.2*clamp(Math.pow(Math.max(+p.mw||HOST_SITES_REF_MW,1)/HOST_SITES_REF_MW, 2/3), 0.35, 2.0);
  return SURFACE_Z*Math.min(stated, SURFACE_Z_MAX);
}
/* A histidine has to be unprotonated to reach the metal. pKa about 6. */
const imacPHFactor = pH => 1/(1+Math.pow(10,6.0-pH));
/* The tag is not the whole story. Two constructs carrying the same hexahistidine
   leader do not come off at the same imidazole: the published contaminant
   windows run from about 55 mM for the 25 kDa carbonic anhydrase of E. coli to
   140 mM for the 74 kDa ArnA, and the His-tag guides say plainly that the
   optimal imidazole is protein dependent. A larger protein presents the same
   tag on a larger body: it rolls on the surface more slowly, so more of its
   contacts are made before it leaves, and it takes more imidazole to clear.
   The term is deliberately weak - a sixth-root of the mass against a 29 kDa
   reference - so the tag ladder stays the first thing a student sees. At
   29 kDa it is exactly 1, which is why the published His6/His8/His10 figures
   this was fitted to do not move. */
const EC_IMAC_REF_MW = 29000;
const ecImacMass = mw => Math.pow(clamp((+mw||EC_IMAC_REF_MW)/EC_IMAC_REF_MW, 0.05, 40), 0.12);
const ecImac = (z,scale,mw) => 0.244*(scale||1)*Math.pow(Math.max(z,0.05),0.58)*ecImacMass(mw);
/* The share of a species that carries a metal-binding surface at all. */
function metalFractionOf(p){
  if(p.nucleic) return 0;
  if(p.metalFraction!=null) return clamp(+p.metalFraction,0,1);
  return p.tag ? 1 : (p.host ? 0.06 : 1);
}

/* -- retention -- */
/* ---------------------------------------------------------- UV response --
   A protein's absorbance is not one number. The library stores what 1 mg/mL
   reads at 280 nm, which is tryptophan and tyrosine and nothing else. Below
   about 230 nm the peptide bond takes over and every protein reads roughly
   the same 15 AU per mg/mL per cm whatever its aromatic content, which is
   exactly why a student monitors a tag-free or tryptophan-poor protein at
   215. At 260 nm a protein reads about 0.57 of its 280 figure while nucleic
   acid reads about 1.8 times its own, which is the whole of the 260/280
   ratio a student is taught to check. Past 300 nm neither absorbs.

   Four anchors, straight lines between them. A teaching bench does not need
   a spectrum, it needs the student to see that the number on the screen
   depends on the number in the method. */
const UV_ANCHORS = (p, e) => p && p.nucleic
  ? [[215, 2.50*e], [260, 1.80*e], [280, e], [320, 0.02*e]]
  : [[215, 15.0  ], [260, 0.57*e], [280, e], [320, 0.02*e]];
function extAtWave(p, nm){
  const e = +(p && p.ext) || 0;
  if(!(nm > 0) || Math.abs(nm-280) < 1e-9) return e;      /* 280 is the stored figure */
  const a = UV_ANCHORS(p, e);
  if(nm <= a[0][0]) return a[0][1];
  if(nm >= a[a.length-1][0]) return a[a.length-1][1];
  for(let i = 1; i < a.length; i++) if(nm <= a[i][0]){
    const t = (nm - a[i-1][0])/(a[i][0] - a[i-1][0]);
    return a[i-1][1] + (a[i][1] - a[i-1][1])*t;
  }
  return e;
}
/* A buffer is clear at 280 and is not clear at 215. Imidazole is the worst of
   them: the eluent of every metal affinity run absorbs hard below 240, which
   is why nobody monitors an imidazole gradient at 215. Of the buffering
   species, phosphate is the one that stays out of the way, and that is why it
   is the buffer of choice for low-wavelength work. Figures are AU per molar
   at 215 nm, falling to nothing by 240. */
const UV_LOW_IMID = 50;
const UV_LOW_SPECIES = { phosphate:0.5, hepes:8, tris:6, bistris:6, acetate:3, citrate:4, mes:5 };
function bufAbsAt(b, nm){
  const a = +(b && b.a280) || 0;
  if(!b || !(nm > 0) || nm >= 240) return a;
  const lift = Math.min(1, (240 - nm)/25);               /* full strength at 215 */
  const sp = UV_LOW_SPECIES[b.species] || 0;
  return a + lift*(UV_LOW_IMID*Math.max(0, +b.imid||0) + sp*Math.max(0, +b.conc||0));
}

const PHASE_RATIO = 0.5;
/* Stoichiometric displacement. k' is how many column volumes of eluent it takes
   to move the band one column volume. */
function kPrime(ec,z,E){
  if(!(z>0)||!(ec>0)) return 0;
  return Math.min(PHASE_RATIO*Math.pow(ec/Math.max(E,1e-4), z), 1e12);
}
/* -- conductivity --
   Molar conductivity is not a constant: every ion is slowed by the others
   around it, so a solution twice as concentrated is less than twice as
   conductive.  Kohlrausch's square-root law with the Onsager denominator,
   fitted to the published sodium chloride table from 1 mM to 1 M: 126.4 S cm2
   per mol at infinite dilution, 85.2 at 1 M.  A flat coefficient, which is what
   this was, reads a quarter low in a 10 mM buffer and is the number a student
   judges a buffer by. */
/* Where a UV monitor stops being linear. Past this the apex is flat and the
   area under-reports the mass, which is why a concentrated eluate is run on a
   shorter path length. */
const UV_LINEAR = 2000;
const LAM0_NACL = 126.4, KOHL_A = 89.3, KOHL_B = 1.167;
const lamNaCl = c => { const s = Math.sqrt(Math.max(c,0)); return LAM0_NACL - KOHL_A*s/(1+KOHL_B*s); };
/* mS/cm of pure sodium chloride at this molarity, and back again. */
const condOfNaCl = c => Math.max(0,c)*lamNaCl(Math.max(c,0));
function naClOfCond(k){
  if(!(k>0)) return 0;
  let lo = 0, hi = Math.max(0.001, k/LAM0_NACL);
  while(condOfNaCl(hi) < k && hi < 20) hi *= 2;
  for(let i=0;i<48;i++){ const mid=(lo+hi)/2; if(condOfNaCl(mid) < k) lo=mid; else hi=mid; }
  return (lo+hi)/2;
}
/* Kept for saved data and for anything that still asks: 1 M sodium chloride. */
const COND_PER_M = 86;

/* -- conductivity and temperature --
   Every figure above, and the conductivity written on a buffer, is at 25 C.
   Ions move more slowly in cold water because cold water is thicker, so the
   same buffer reads lower in a cold room with exactly as much salt in it.
   COND_T is the reading as a share of its 25 C value,
     1 + d*(a + b*d + c*sqrt(M)),  d = T - 25,
   fitted to the sodium chloride measurements of McCleskey (J. Chem. Eng. Data
   2011, 56, 317-327; 1 mM to 1 M, 5 to 45 C) and the limiting conductances of
   Robinson and Stokes (0 to 55 C). It returns all of them within 0.9%. About
   1.9% per degree in a dilute buffer and 1.8% at 1 M, taken from 25 C down to
   5 C. The one curve is used for every solution, sodium chloride being nearly
   all of what conducts in these buffers. */
const COND_REF_T = 25, COND_T = { a:2.0527e-2, b:6.928e-5, c:-1.1688e-3 }, COND_T_MIN = 0, COND_T_MAX = 60;
const COND_COMP_MAX = 3;                      /* % per degree */
/* A run with no temperature stated is read at the reference. */
const condTempOf = T => T==null || T==='' || !Number.isFinite(+T) ? COND_REF_T : clamp(+T, COND_T_MIN, COND_T_MAX);
function condTempRatio(k25,T){
  const d = condTempOf(T) - COND_REF_T;
  if(!d) return 1;
  return 1 + d*(COND_T.a + COND_T.b*d + COND_T.c*Math.sqrt(Math.min(1, naClOfCond(k25))));
}
/* What a monitor's own compensation divides by. It is one straight line of so
   many per cent per degree, whatever is in the cell, so it gets close to the
   25 C figure and not onto it. A factor of 0 is off. */
const condCompDivisor = (T,comp) => 1 + clamp(+comp||0, 0, COND_COMP_MAX)/100*(condTempOf(T) - COND_REF_T);
/* What the monitor shows for a solution that measures k25 at 25 C. */
const condReading = (k25,T,comp) => k25*condTempRatio(k25,T)/condCompDivisor(T,comp);

/* -- the buffering species --
   20 mM Tris and 50 mM phosphate are not the same solution.  What a buffering
   salt contributes is the share of it that carries a charge at this pH, which
   is what a buffer is for, times the conductivity of that ion and its
   counter-ion.  Phosphate is the one that matters here: at pH 7.4 it is a
   mixture of the single and double charged forms, so each mole carries about
   1.6 charges and a sodium for each of them. */
const BUFFER_SPECIES = {
  phosphate:{ label:'Sodium phosphate', pKa:[2.15,7.20,12.33], protonated:false, lam:85.0 },
  tris:     { label:'Tris-HCl',         pKa:[8.07],            protonated:true,  lam:105.8 },
  hepes:    { label:'HEPES-NaOH',       pKa:[7.50],            protonated:false, lam:90.0 },
  mes:      { label:'MES-NaOH',         pKa:[6.15],            protonated:false, lam:88.0 },
  acetate:  { label:'Sodium acetate',   pKa:[4.76],            protonated:false, lam:91.0 },
  citrate:  { label:'Sodium citrate',   pKa:[3.13,4.76,6.40],  protonated:false, lam:80.0 },
  bistris:  { label:'Bis-Tris-HCl',      pKa:[6.46],            protonated:true,  lam:100.0 }
};
/* Charges per mole of the buffering salt at this pH. */
function bufferEquivalents(species,pH){
  const s = BUFFER_SPECIES[species]; if(!s) return 0;
  const p = pH==null ? 7 : +pH;
  if(s.protonated) return 1/(1+Math.pow(10,p-s.pKa[0]));
  let num=0, den=1, term=1;
  for(let i=0;i<s.pKa.length;i++){ term *= Math.pow(10,p-s.pKa[i]); den += term; num += (i+1)*term; }
  return num/den;
}
/* Imidazole buffers at its own pKa, so what it adds depends on the pH too. */
const IMID_PKA = 7.0, LAM_IMID = 105;
const imidCharged = buf => Math.max(0,+buf.imid||0)/(1+Math.pow(10,(buf.pH==null?7:+buf.pH)-IMID_PKA));

const eluentOf = (buf,tech) => tech==='IMAC' ? (buf.imid||0) : naClOfCond(Math.max(0,buf.cond||0));
/* What a recipe of this composition would actually measure: the buffering salts
   themselves, the sodium chloride, and the share of the imidazole that is
   protonated at this pH. Used to fill the conductivity field in and to catch a
   buffer whose stated conductivity contradicts its recipe. */
function condFromRecipe(buf){
  const salt = Math.max(0,+buf.salt||0), imidH = imidCharged(buf);
  const species = buf.species && BUFFER_SPECIES[buf.species] ? buf.species : null;
  const seq = species ? bufferEquivalents(species,buf.pH)*Math.max(0,+buf.conc||0) : 0;
  /* Whatever the recipe does not itemise. A buffer written before the species
     field existed carries its buffering salts in this flat figure. */
  const stated = buf.base!=null ? +buf.base : (species ? 0 : 1.6);
  const I = salt + seq + imidH;                       /* mol/L of charge */
  const crowding = lamNaCl(I)/LAM0_NACL;
  return stated + crowding*(LAM0_NACL*salt + (species?BUFFER_SPECIES[species].lam:0)*seq + LAM_IMID*imidH);
}
/* Mixing two buffers in the gradient mixes what is dissolved in them, not
   their conductivities, and conductivity is not linear in concentration. The
   trace used to be drawn as a straight chord between the two inlet figures,
   which is right at both ends and up to a seventh low in the middle, so a
   student converting the trace back to molarity got a different answer from
   the one the retention model was using. Both now read the same quantity: the
   sodium chloride equivalent of each inlet, mixed, and converted back. */
function condMix(A,B,b){
  const ca = naClOfCond(Math.max(0,+A.cond||0)), cb = naClOfCond(Math.max(0,+B.cond||0));
  const f = b<0 ? 0 : b>1 ? 1 : b;
  return condOfNaCl(ca + (cb-ca)*f);
}

/* What holds this protein on this column in this buffer. */
function retentionFor(p,tech,col,pH){
  const scale = col.ligandScale||1;
  if(tech==='IMAC'){
    const z = zImac(p)*imacPHFactor(pH);
    return { z, ec:ecImac(z,scale,p.mw), frac:metalFractionOf(p), charge:null };
  }
  /* Polyanionic DNA/RNA carries a linear phosphate backbone of high linear charge
     density rather than a globular protein surface, eluting late at ~0.65-0.85 M NaCl. */
  if(p.nucleic && tech==='AIEX'){
    return { z:12, ec:0.82*scale, frac:1, charge:-200 };
  }
  /* A stated charge is a measurement at one pH, not a constant: it replaces
     what the rule gives at that pH and keeps the rule's pH dependence around
     it. Charge from mass and pI alone cannot tell ovalbumin from serum
     albumin, which practice separates to baseline. */
  const q = chargeOf(p,pH);
  const wanted = tech==='CIEX' ? q>0 : q<0;      /* an anion exchanger holds anions */
  if(p.aggregate){
    const ecP = ecPatch(scale), zP = zEff(AGG_PATCH);
    /* The net charge wins where it is the stronger hold; otherwise the patch
       holds back the share of the material that presents one. */
    const ecNet = wanted ? ecIex(p.mw,q,scale) : 0;
    return ecNet >= ecP ? { z:zEff(q), ec:ecNet, frac:1, charge:q }
                        : { z:zP, ec:ecP, frac:AGG_PATCH_FRAC, charge:q, patch:true };
  }
  if(!wanted) return { z:0, ec:0, frac:1, charge:q };
  return { z:zEff(q), ec:ecIex(p.mw,q,scale), frac:1, charge:q };
}

/* Error function (Abramowitz and Stegun 7.1.26), to within 1.5e-7: the share of
   a band that has left by a given volume. */
const erf = x => { const t = 1/(1+0.3275911*Math.abs(x));
  const y = 1 - (((((1.061405429*t-1.453152027)*t+1.421413741)*t-0.284496736)*t+0.254829592)*t)
              * Math.exp(-x*x);
  return x>=0 ? y : -y; };
const normCdf = (d,s) => 0.5*(1+erf(d/(Math.max(s,1e-9)*Math.SQRT2)));

/* -- band broadening -- */
const waterVisc = t => 2.414e-4*Math.pow(10, 247.8/Math.max((273.15+(Number.isFinite(t)?t:20))-140,1));  /* poise */
/* A buffer's stated viscosity is relative to water at room temperature, which
   is where it was measured. Water itself is 1.8 times as viscous at 4 degrees
   as at 37, and the back pressure follows it: a cold-room run on the same
   method and the same column reads high. Darcy's law is linear in viscosity,
   so the same factor multiplies the pressure and the plate height. */
/* A protein solution is itself viscous. Serum albumin's intrinsic viscosity is
   about 4 mL/g, so a milligram per millilitre adds about 0.4% and a hundred
   milligrams per millilitre roughly half again, rising faster than the line as
   the molecules begin to crowd (the Huggins term). The ion exchange handbook
   puts the ceiling for a load at 50 to 70 mg/mL and the size exclusion
   instructions say the separation stops depending on concentration below about
   10 mg/mL; both are this effect. */
const INTRINSIC_VISC = 0.004;      /* per mg/mL */
function sampleVisc(sample){
  const stated = sample && sample.buffer ? +sample.buffer.visc : null;
  const conc = (sample?.comps||[]).reduce((a,[,c])=>a+(+c||0),0);
  const kc = INTRINSIC_VISC*Math.max(0,conc);
  return Math.max(stated||1.02, 1.02 + kc + 0.4*kc*kc);
}
const TEMP_VISC_REF = 20;
const tempViscFactor = t => waterVisc(t==null?TEMP_VISC_REF:t)/waterVisc(TEMP_VISC_REF);
/* Radius of an anhydrous sphere of density 1.37 g/cm3, widened for hydration. */
const stokesRadius = mw => 1.853e-7*Math.cbrt(Math.max(mw,100)/1e4);                          /* cm */
const diffusion = (mw,t) => 60*1.381e-16*(273.15+(Number.isFinite(t)?t:20))/(6*Math.PI*waterVisc(t)*stokesRadius(mw));
/* van Deemter: packing, longitudinal diffusion, mass transfer into the bead.
   The last term is the slow one, and it is governed by how fast the solute
   moves inside the bead, not in free solution. A molecule whose own radius is
   a useful fraction of the pore radius is held back by the pore wall, so `h`
   is the ratio of the two diffusivities: 1 for a small marker and well under
   that for a protein. Renkin's hindrance, (1-lambda)^4, is the usual first
   approximation and is enough here. */
const plateHeight = (dp,u,Dm,c,h) => 2*dp + 1.4*Dm/Math.max(u,1e-6)
  + c*dp*dp*Math.max(u,1e-6)/Math.max(Dm*(h==null?1:h),1e-12);
const poreHindrance = (col,mw) => (col && col.exclusion && mw >= col.exclusion) ? 1
  : (col && col.pore>0 ? Math.max(0.02, Math.pow(Math.max(0, 1 - stokesRadius(mw)/col.pore), 4)) : 1);
/* A fouled bed is a worse bed, not only a tighter one: the particulates that
   raise the back pressure also block part of the surface and channel the flow,
   so the plate height grows with the fouling factor. At the top of the range
   the peak is about half again as wide. */
const FOUL_PLATE = 0.6;        /* plate height per unit of fouling above 1 */
/* A column loaded near its capacity does not give the peak a lightly loaded one
   gives. The sites ahead of the band are already taken, so the band spreads and
   its front steepens: resolution falls with load, which is why a gradient
   separation is loaded to a fraction of the capacity and not to breakthrough.
   Below about a tenth of capacity the effect is not visible. */
const LOAD_SPREAD = 0.8;       /* extra width at full capacity */
const LOAD_FRONT  = 0.6;       /* how much the front steepens at full capacity */
const FOUL_CAP   = 0.15;       /* share of the capacity lost per unit */
function plateCount(col,flow,mw,tempC,fouling){
  const area = Math.PI*Math.pow((col.diam||10)/20,2);                 /* cm2 */
  const H = plateHeight((col.dp||34)*1e-4, Math.max(flow,1e-4)/area, diffusion(mw,tempC),
                        col.cTerm??0.05, poreHindrance(col,mw))
            * (1 + FOUL_PLATE*Math.max(0,(fouling||1)-1));
  return Math.max(5, (col.bed||100)/10/H);
}
/* What a Yamamoto analysis of this bench's own runs returns for a protein:
   the slope of log gradient slope against log elution eluent, less one. It is
   computed the way a student would get it, by running the band down the
   column at two gradient slopes and reading where it leaves, rather than from
   a closed form, because the closed form assumes the band is strongly held
   right up to the moment it elutes and this one is not. Two integrations of
   the migration equation, a few thousand steps each. */
function yamamotoZ(ec, z, vm, e0, span, cv){
  if(!(z > 0) || !(ec > 0) || !(vm > 0)) return null;
  /* The gradient the student would run: the same starting eluent and the same
     span as this run, over five column volumes and over forty. Starting from
     the buffer the column is actually in matters, because a buffer that
     already carries ionic strength of its own lifts the low-slope end of the
     line and is part of what a real fit returns. */
  const E0 = Math.max(0, +e0 || 0);
  const SPAN = (+span > 0 ? +span : 10*ec);
  const CV = (+cv > 0 ? +cv : vm/0.7);
  const leavesAt = g => {
    const dV = vm/200;
    let x = 0, V = 0;
    for(let i = 0; i < 200000 && x < 1; i++){
      const u = Math.max(0, V - x*vm);
      const dx = dV/(vm*(1 + kPrime(ec, z, E0 + g*u)));
      if(x + dx >= 1){ V += ((1 - x)/dx)*dV; x = 1; break; }
      x += dx;
      V += dV;
    }
    return E0 + g*Math.max(0, V - vm);
  };
  const g1 = SPAN/(5*CV), g2 = SPAN/(40*CV);
  const i1 = leavesAt(g1), i2 = leavesAt(g2);
  if(!(i1 > 0) || !(i2 > 0) || Math.abs(Math.log(i1/i2)) < 1e-9) return null;
  const za = Math.log(g1/g2)/Math.log(i1/i2) - 1;
  return za > 0 && za < 60 ? +za.toFixed(2) : null;
}

/* Band compression under a linear gradient: the tail sees stronger eluent than
   the front and catches up. */
const gradientCompression = z => (z+1)/(2*z+1);

