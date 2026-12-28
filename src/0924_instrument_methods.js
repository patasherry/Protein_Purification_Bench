/* ---------- instrument: methods ---------- */
/* =============================================================== METHODS ==
   A method is an ordered list of phases. Each phase expands into one or
   more instruction segments the run engine walks through.
   ========================================================================= */
const PHASE_TYPES = {
  settings: { label:'Method Settings', colour:'#6b7785', fixed:true,
    fields:[ ['flow','Flow rate','mL/min',1.0], ['pressureLimit','Pre-column pressure limit','MPa',0.3],
             ['uvWave','UV wavelength','nm',280], ['temp','Temperature','C',5],
             ['condComp','Conductivity compensation to 25 C','%/C, 0 = off',0] ] },
  equil:    { label:'Equilibration', colour:'#2f7d32',
    fields:[ ['volume','Volume','CV',5], ['pctB','Target %B','%',0], ['inletA','Inlet A','',null], ['inletB','Inlet B','',null] ] },
  sample:   { label:'Sample Application', colour:'#b36b00',
    fields:[ ['mode','Injection mode','',null], ['loopSize','Capillary loop capacity','mL',2],
             ['sampleVol','Sample volume applied','mL',1.0], ['emptyLoop','Empty loop with','mL',2],
             ['collectFT','Collect flowthrough','',true] ] },
  wash:     { label:'Column Wash', colour:'#1b5e96',
    fields:[ ['volume','Volume','CV',10], ['pctB','Target %B','%',0] ] },
  gradient: { label:'Elution - gradient', colour:'#8e2fa8',
    fields:[ ['volume','Gradient length','CV',20], ['startB','Start %B','%',0], ['endB','End %B','%',100] ] },
  step:     { label:'Elution - step', colour:'#8e2fa8',
    fields:[ ['volume','Volume','CV',5], ['pctB','Step to %B','%',100] ] },
  isocratic:{ label:'Isocratic elution (SEC)', colour:'#1b5e96',
    fields:[ ['volume','Volume','CV',1.3], ['pctB','%B','%',0] ] },
  cip:      { label:'CIP / Strip', colour:'#b32d2d',
    fields:[ ['volume','Volume','CV',5], ['inletA','CIP solution','',null], ['contact','Contact time','min',0] ] },
  storage:  { label:'Column Storage', colour:'#55616d',
    fields:[ ['volume','Volume','CV',3], ['inletA','Storage solution','',null] ] }
};

function defaultMethod(kind,sys,col){
  const small = kind==='sec' && col==='secsmall';
  const base = { id:pbUid(), name:'', system:sys, column:col, created:nowStamp(), phases:[] };
  const P = (type,p)=>({ id:pbUid(), type, p:Object.assign({},p) });
  const colObj = COLUMN_LIBRARY.find(c=>c.id===col) || COLUMN_LIBRARY[0];
  /* The anion exchanger is run at 3.0 mL/min, a two-minute residence time on the
     6 mL bed, and not at the 4.0 its data sheet allows: at 4.0 the 20% ethanol of
     the storage phase takes the column past its own 0.60 MPa rating. */
  const F = small ? 0.3 : Math.min({ imac:1.0, aiex:3.0, sec:0.5 }[kind] ?? 1.0, colObj.maxFlow);
  base.phases.push(P('settings',{ flow:F, pressureLimit:colObj.maxPressure, uvWave:280, temp:5, condComp:0 }));
  if(kind==='imac'){
    base.name='IMAC capture';
    base.phases.push(
      P('equil',   { volume:5, pctB:0, inletA:'nia', inletB:'nib' }),
      P('sample',  { mode:'pump', loopSize:5, sampleVol:20, emptyLoop:5, collectFT:true }),
      P('wash',    { volume:10, pctB:0 }),
      P('gradient',{ volume:20, startB:0, endB:100 }),
      P('cip',     { volume:5, inletA:'naoh', contact:0 }),
      P('storage', { volume:3, inletA:'etoh20' }));
  } else if(kind==='aiex'){
    base.name='Anion exchange polish';
    base.phases.push(
      P('equil',   { volume:5, pctB:0, inletA:'qa', inletB:'qb' }),
      P('sample',  { mode:'loop', loopSize:2, sampleVol:2, emptyLoop:2, collectFT:true }),
      P('wash',    { volume:5, pctB:0 }),
      P('gradient',{ volume:20, startB:0, endB:50 }),
      P('step',    { volume:5, pctB:100 }),
      P('cip',     { volume:5, inletA:'naoh', contact:0 }),
      P('storage', { volume:3, inletA:'etoh20' }));
  } else {
    base.name='Size exclusion';
    base.phases.push(
      P('equil',    { volume:1.2, pctB:0, inletA:'secb', inletB:'secb' }),
      /* under 2% of the column volume */
      P('sample',   small ? (l=>({ mode:'loop', loopSize:l, sampleVol:0.05, emptyLoop:l, collectFT:false }))(Math.min(...((DB?.systems||SYSTEM_LIBRARY).find(s=>s.id===sys)?.loops||[0.5])))
                          : { mode:'loop', loopSize:0.5, sampleVol:0.4, emptyLoop:0.5, collectFT:false }),
      P('isocratic',{ volume:1.3, pctB:0 }),
      P('storage',  { volume:1.2, inletA:'etoh20' }));
  }
  return base;
}

/* =============================================================== SAMPLES == */
const SAMPLE_PRESETS = [
  { id:'lysate_t1', name:'Clarified lysate - His-SUMO-Target 1 expression', volume:20, clarified:true,
    comps:[ ['tagged_t1',0.45], ['hcp_hi',0.30], ['hcp_mid',0.55], ['hcp_lo',0.40], ['nuc',0.05] ] },
  { id:'lysate_t2', name:'Clarified lysate - His-SUMO-Target 2 expression', volume:20, clarified:true,
    comps:[ ['tagged_t2',0.60], ['hcp_hi',0.25], ['hcp_mid',0.50], ['hcp_lo',0.35], ['nuc',0.04] ] },
  { id:'lysate_raw', name:'UNCLARIFIED lysate (not centrifuged)', volume:20, clarified:false,
    comps:[ ['tagged_t1',0.45], ['hcp_hi',0.40], ['hcp_mid',0.70], ['hcp_lo',0.50], ['nuc',0.15] ] },
  { id:'imac_pool', name:'IMAC pool, uncleaved', volume:5, clarified:true,
    comps:[ ['tagged_t1',1.80], ['hcp_mid',0.09], ['aggr',0.06] ] },
  { id:'cleaved', name:'Ulp1-cleaved IMAC pool', volume:5, clarified:true,
    comps:[ ['t1',1.10], ['hissumo',0.30], ['tagged_t1',0.12], ['aggr',0.05] ] },
  { id:'q_pool', name:'Anion exchange pool, concentrated', volume:0.5, clarified:true,
    comps:[ ['t1',6.0], ['aggr',0.35], ['hcp_mid',0.10] ] },
  { id:'t4_pool', name:'Target 4 pool for SEC', volume:0.5, clarified:true,
    comps:[ ['t4',5.0], ['aggr',0.50], ['hcp_lo',0.25] ] }
];

/* ====================================================== PREDICTED SAMPLE ==
   What else is in the tube. The background is built from published proteome
   statistics rather than from a stored recipe, so changing the host, the titre
   or the tag changes what the student has to separate.
   ========================================================================= */
const EXPRESSION_HOSTS = {
  ecoli:  { name:'E. coli lysate', total:9.0, mwMedian:31000, mwSpread:0.80,
            modes:[['acidic',0.68,5.2],['basic',0.32,8.9]], nucleic:0.016, metalRich:0.022, chaperone:0.018 },
  yeast:  { name:'Yeast lysate', total:7.0, mwMedian:38000, mwSpread:0.80,
            modes:[['acidic',0.62,5.5],['basic',0.38,8.6]], nucleic:0.012, metalRich:0.015, chaperone:0.022 },
  insect: { name:'Insect cell lysate', total:5.5, mwMedian:40000, mwSpread:0.85,
            modes:[['acidic',0.66,5.6],['basic',0.34,8.5]], nucleic:0.010, metalRich:0.012, chaperone:0.016 },
  cho:    { name:'Mammalian culture supernatant', total:1.2, mwMedian:45000, mwSpread:0.75,
            modes:[['acidic',0.72,5.0],['basic',0.28,8.4]], nucleic:0.004, metalRich:0.008, chaperone:0.010 },
  none:   { name:'Purified material only', total:0, mwMedian:0, mwSpread:0, modes:[], nucleic:0, metalRich:0, chaperone:0 }
};
/* Five weight classes at the deciles of the log-normal mass distribution. */
const HCP_BINS = [[-1.28,0.12],[-0.52,0.21],[0,0.27],[0.52,0.24],[1.28,0.16]];
const TAG_MASSES = { 'His6':840, 'His8':1100, 'His10':1370, 'His-SUMO':13000, 'GST':26000, 'MBP':42500 };

function hashSeed(s){ let h=2166136261;
  for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); }
  h^=h>>>15; h=Math.imul(h,2246822507); h^=h>>>13; h=Math.imul(h,3266489909); h^=h>>>16; return h>>>0; }
const spread = (key,width) => ((hashSeed(key)/4294967296)*2-1)*width;
const dp = (x,d) => { const f=Math.pow(10,d); return Math.round(x*f)/f; };

/* spec: { name, mw, pI, ext, tag, cTerminalTag, host, total, titre, volume,
           clarified, nuclease, cleaved, aggregation }                        */
function predictSample(spec){
  const host = EXPRESSION_HOSTS[spec.host] || EXPRESSION_HOSTS.none;
  const key  = [spec.name,spec.mw,spec.pI,spec.tag,spec.host,spec.titre,spec.volume,spec.cleaved].join('|');
  const comps = [], notes = [];
  const mw = Math.max(500,+spec.mw||50000), pI = clamp(+spec.pI||6.5, 0, 14);
  const clampPI = x => dp(clamp(x, 0, 14), 2);
  const ext = spec.ext!=null ? +spec.ext : 1.0;
  const titre = Math.max(0,+spec.titre||0);
  const tagMw = spec.tag ? (TAG_MASSES[spec.tag] ?? 1000) : 0;
  const agg = clamp(spec.aggregation!=null?+spec.aggregation:0.06, 0, 0.6);
  const cleaved = !!spec.cleaved && !!spec.tag;
  const carried = cleaved ? null : (spec.tag||null);
  const add = o => { comps.push(o); return o; };

  add({ name:spec.name||'Target protein', mw:Math.round(mw), pI:clampPI(pI), ext:dp(ext,3), tag:carried,
        conc:dp(titre*(1-agg-0.06),4), role:'Target' });
  if(agg>0) add({ name:(spec.name||'Target')+' aggregate', mw:Math.round(mw*6), pI:clampPI(pI),
        ext:dp(ext*0.92,3), tag:carried, aggregate:true, conc:dp(titre*agg,4), role:'Soluble aggregate' });
  add({ name:(spec.name||'Target')+' truncated', mw:Math.round(mw*0.62), pI:clampPI(pI+0.25), ext:dp(ext*0.9,3),
        tag:spec.cTerminalTag?null:carried, conc:dp(titre*0.06,4), role:'Truncated product' });
  if(cleaved){
    add({ name:(spec.tag||'Tag')+' released', mw:Math.max(600,Math.round(tagMw)), pI:clampPI(pI+0.6),
          ext:tagMw>5000?0.55:0.10, tag:spec.tag, conc:dp(titre*0.22,4), role:'Released tag' });
    add({ name:(spec.name||'Target')+', uncleaved', mw:Math.round(mw+tagMw), pI:clampPI(pI+0.1), ext:dp(ext,3),
          tag:spec.tag, conc:dp(titre*0.10,4), role:'Uncleaved' });
    notes.push('Cleavage is never complete. The released tag and the protein that was never cut both still carry the tag, which is why a second pass over the affinity column is the usual way to take them out.');
  }

  const lysate = (spec.total!=null && spec.total!=='' ? +spec.total : host.total)*(spec.clarified===false?1.35:1);
  const hcpTotal = Math.max(0, lysate - titre);
  let n = 0;
  for(const [label,share,modePI] of host.modes){
    for(const [z,bin] of HCP_BINS){
      n++;
      const m = host.mwMedian*Math.exp(z*host.mwSpread)*(1+spread(key+'m'+n,0.06));
      const conc = hcpTotal*share*bin*(1-host.metalRich-host.chaperone);
      if(conc<1e-4) continue;
      add({ name:`Host protein ${Math.round(m/1000)} kDa, ${label}`, mw:Math.round(m),
            pI:clampPI(modePI+spread(key+'p'+n,0.55)), ext:dp(0.90+spread(key+'e'+n,0.12),3),
            host:true, metalSites:0.8, metalFraction:0.04, conc:dp(conc,4), role:'Host protein' });
    }
  }
  if(hcpTotal>0){
    add({ name:'Host protein, metal-binding', mw:26000, pI:5.6, ext:0.88, host:true,
          metalSites:1.9, metalFraction:1, conc:dp(hcpTotal*host.metalRich,4), role:'Metal-binding host protein' });
    add({ name:'Host chaperone, 58 kDa', mw:58000, pI:4.9, ext:0.74, host:true,
          metalSites:1.2, metalFraction:0.35, conc:dp(hcpTotal*host.chaperone,4), role:'Chaperone' });
  }
  const nuc = lysate*host.nucleic*(spec.nuclease?0.08:1);
  if(nuc>1e-4) add({ name:'Nucleic acid', mw:500000, pI:2.0, ext:10.0, nucleic:true, metalFraction:0,
        conc:dp(nuc,4), role:'Nucleic acid' });

  if(spec.clarified===false) notes.push('Lysate that has not been cleared still carries membrane and cell debris. It fouls the inlet frit and raises the back pressure on every later run.');
  if(titre>lysate*0.45&&lysate>0) notes.push(`A titre of ${titre} mg/mL is more than 45% of the soluble protein in the lysate. Few expressions reach that; check the figure against a gel or an A280.`);
  if(!spec.nuclease&&host.nucleic>0.01) notes.push('Nucleic acid binds an anion exchanger harder than any protein here, and a milligram of it absorbs about ten times as much at 280 nm. Without a nuclease step, expect it late in the salt gradient.');
  return { comps, notes, hcpTotal:dp(hcpTotal,3), lysate:dp(lysate,3) };
}

/* Where a run collects: cleaning and storage solutions go to waste, so collection pauses for those
   phases and resumes afterwards; a trailing one ends collection for good. */
function collectionPlan(segs,start,total){
 const spans=segs.filter(s=>(s.cip||s.storage)&&s.v1>start).map(s=>({v0:Math.max(s.v0,start),v1:s.v1}))
   .filter(s=>s.v1>s.v0+1e-9).sort((a,b)=>a.v0-b.v0);
 /* Two cleaning phases back to back are one stretch to waste, not two stops. */
 const shut=spans.reduce((a,s)=>{const last=a.at(-1);
   if(last&&s.v0<=last.v1+1e-9)last.v1=Math.max(last.v1,s.v1); else a.push({...s}); return a},[]);
 let collectEnd=total;
 for(let i=segs.length-1;i>=0;i--){ const s=segs[i]; if(s.cip||s.storage)collectEnd=s.v0; else break }
 collectEnd=Math.max(collectEnd,start);
 const paused=shut.filter(s=>s.v0<collectEnd).reduce((a,s)=>a+Math.min(s.v1,collectEnd)-s.v0,0);
 const span=Math.max(collectEnd-start-paused,0);
 /* How far down the run a given collected volume reaches, counting the paused phases on the way. */
 const collected=v=>{ let left=v,at=start;
  for(const s of shut.filter(s=>s.v0<collectEnd).sort((a,b)=>a.v0-b.v0)){
   if(s.v0-at>=left)return at+left-start;
   left-=s.v0-at; at=Math.min(s.v1,collectEnd);
  }
  return Math.min(at+left,collectEnd)-start };
 /* How far a whole number of tubes reaches: each window starts a fresh tube, as the collector does. */
 const reach=(tubes,size)=>{ let left=tubes,at=start;
  for(const s of shut.filter(s=>s.v0<collectEnd).sort((a,b)=>a.v0-b.v0)){
   const n=Math.ceil((s.v0-at)/size-1e-9);
   if(n>=left)return Math.min(at+left*size,s.v0);
   left-=n; at=Math.min(s.v1,collectEnd);
  }
  return Math.min(at+left*size,collectEnd) };
 return {shut,collectEnd,paused,span,collected,reach};
}
/* What a sample phase actually applies: a loop takes at least its own volume to empty. */
/* The empty loop setting is a volume in millilitres. A value that is not a
   number (an old method, or a caller passing a flag) falls back to the loop. */
const emptyVolume=p=>{ if(p.mode!=='loop') return +p.sampleVol||0;
  const v=p.emptyLoop; return (typeof v==='number'&&isFinite(v)&&v>=0) ? v
    : Math.max(+p.sampleVol||0,+p.loopSize||0); };
