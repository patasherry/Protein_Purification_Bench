/* ---------- instrument: engine ---------- */
/* ============================================================ RUN ENGINE == */
/* What a solution of its own refractive index does to the ultraviolet baseline,
   in mAU. A buffer carries its own `ri`; these are the defaults for the built-in
   solutions, kept so that a database written before the field existed behaves as
   it did. A student meets this first as "why does the baseline jump in ethanol". */
const RI_PLATEAU = { etoh70:430, etoh20:120, naoh:15, water:-6 };
const riOf = (buf,id) => (buf && Number.isFinite(+buf.ri) ? +buf.ri : (RI_PLATEAU[id ?? buf?.id] ?? 0));
const buffers = () => (Array.isArray(DB?.buffers)&&DB.buffers.length ? DB.buffers : BUFFER_LIBRARY);
const bufById = id => buffers().find(b=>b.id===id) || buffers()[0];

/* Expand a method into run segments carrying absolute run volume. */
function expandMethod(method, col){
  const settings = method.phases.find(p=>p.type==='settings')?.p || {flow:1};
  const flow = +settings.flow > 0 ? +settings.flow : 1;
  let v = 0, segs = [], inletA='water', inletB='water';
  for(const ph of method.phases){
    const T = PHASE_TYPES[ph.type]; if(!T || T.fixed) continue;
    if(ph.p.inletA) inletA = ph.p.inletA;
    if(ph.p.inletB) inletB = ph.p.inletB;
    const mk = (len,b0,b1,extra={})=>{
      const s = Object.assign({ setsB:ph.type==="gradient"||ph.p.pctB!=null, phaseId:ph.id, type:ph.type, label:ph.label?.trim()||T.label, colour:T.colour,
        v0:v, v1:v+len, b0, b1, inletA, inletB, flow }, extra);
      segs.push(s); v += len; return s;
    };
    const cv = col.cv;
    switch(ph.type){
      case 'equil':     mk(Math.max(0,+ph.p.volume||0)*cv, +ph.p.pctB||0, +ph.p.pctB||0); break;
      case 'wash':      mk(Math.max(0,+ph.p.volume||0)*cv, +ph.p.pctB||0, +ph.p.pctB||0); break;
      case 'isocratic': mk(Math.max(0,+ph.p.volume||0)*cv, +ph.p.pctB||0, +ph.p.pctB||0); break;
      case 'step':      mk(Math.max(0,+ph.p.volume||0)*cv, +ph.p.pctB||0, +ph.p.pctB||0); break;
      case 'gradient':  mk(Math.max(0,+ph.p.volume||0)*cv, +ph.p.startB||0, +ph.p.endB||0, {gradient:true}); break;
      case 'cip':       mk(Math.max(0,+ph.p.volume||0)*cv, 0, 0, {cip:true}); break;
      case 'storage':   mk(Math.max(0,+ph.p.volume||0)*cv, 0, 0, {storage:true}); break;
      case 'sample': {
        const vol = +emptyVolume(ph.p)||0,applied=Math.max(0,vol);
        const inherited=segs.at(-1)?.b1??0;
        const s = mk(applied, inherited, inherited, { sample:true, injection:true, mode:ph.p.mode,
                                  collectFT:ph.p.collectFT!==false, loopSize:ph.p.mode==='loop'?+ph.p.loopSize:0,application:{...ph.p} });
        s.injectionVolume = s.v0;
        break; }
    }
  }
  return { segs, flow, totalVolume:v, settings };
}

const segAt = (segs,v) => { for(const s of segs) if(v>=s.v0 && v<s.v1) return s; return segs[segs.length-1]; };
function pctBAt(segs,v){ const s=segAt(segs,v); if(!s) return 0;
  const f = s.v1>s.v0 ? (v-s.v0)/(s.v1-s.v0) : 0; return s.b0 + (s.b1-s.b0)*f; }

/* Smallest common fraction size that lets the installed tubes cover the run up to CIP or storage. */
function defaultFraction(volume,tubes,tech){
  const least=tech==='SEC'?0.2:1;
  return tubes ? [0.2,0.3,0.5,1,1.5,2,3,4,5,8,10,15,20,50,100].find(x=>x>=least&&x*tubes>=volume-1e-9)??100 : least;
}

/* A compact globular protein and an extended chain of the same mass are not the
   same size in solution, and size exclusion separates size, not mass. The chain's
   hydrodynamic radius follows Marsh and Forman-Kay's relation for disordered
   proteins, and it is read back onto Wilkins' globular calibration, which is the
   line a size exclusion column is calibrated against. Alpha-synuclein, 14.5 kDa,
   comes out at about 62 kDa apparent, against the 57 to 60 kDa it is reported at. */
const PROTEIN_CONFORMATIONS = [['globular','Compact globular'],['disordered','Intrinsically disordered or extended']];
/* A model file says more than that. The radius of gyration of the coordinates,
   against the radius of gyration a compact globule of the same chain length
   would have, is how far the particle departs from a sphere, and a size
   exclusion column separates on exactly that. `shape` carries the ratio: 1.00
   is a compact globule, and the apparent mass is the true mass times its cube,
   because the column reads a radius and the bench reads a mass. Fitted and
   held in the validation scripts; a protein with no structure has no `shape`
   and nothing about it changes. */
const SHAPE_MIN = 0.5, SHAPE_MAX = 4;
function secMwEff(p){
  if(!p) return undefined;
  if(p.conformation==='disordered'){
    const rh = 2.49*Math.pow(Math.max(5,(+p.mw||5000)/110), 0.509);    /* angstrom */
    return 110*Math.pow(rh/4.75, 1/0.29);
  }
  const f = +p.shape;
  if(f > 0 && Math.abs(f-1) > 1e-9) return (+p.mw||0)*Math.pow(clamp(f,SHAPE_MIN,SHAPE_MAX),3);
  return p.mw;
}


/* What a column is for, in one line: the fractionation range of a size exclusion
   column, read off its own calibration, or the capacity of an adsorber. */
function colSpecText(c){
  if(!c) return '';
  if(c.technique==='SEC'){
    const f=m=>m>=1e6?+(m/1e6).toFixed(1)+' MDa':+(m/1e3).toFixed(1)+' kDa';
    return f(c.permeation||5e3)+' to '+f(c.exclusion||4e7)+', globular';
  }
  return (c.capacity||0)+' mg/mL capacity';
}

/* Kav / elution volume for size exclusion. */
function secKav(col,mw){
  const hi=Math.log10(col.exclusion||4e7), lo=Math.log10(col.permeation||5e3);
  return clamp((hi-Math.log10(mw))/(hi-lo),0,1);
}

/* Walk expanded run segments in execution order to find the peak pressure and
   the first segment exceeding `limit`. Shared by simulate() and the Method
   Editor's columnWarnings() pre-run check. */
function walkSegmentPressures(segs, col, flow, temp, fouling, limit, sample, opts){
  const tv = tempViscFactor(+temp);
  const useSample = opts?.useSample ?? true;
  let predPressure = 0, predAt = null, peakSample = false, peakLabel = '';
  let haltAt = null, haltSeg = null, haltPressure = 0, haltSample = false;
  for(const s of segs){
    const A = bufById(s.inletA), B = bufById(s.inletB);
    const va = +A.visc||1.02, vb = +B.visc||1.02;   /* a buffer written without one is water-like */
    /* While the sample is going on, the sample is what reaches the pump head
       and the bed: a glycerol or ethanol sample, or a very concentrated one,
       raises the pressure over the whole of the load. */
    const vs = (s.sample && useSample) ? sampleVisc(sample) : null;
    const sampleDriven = !!(s.sample && sample!=null && vs!=null && vs > va);
    let worst = 0, at = s.v0;
    for(const b of [0, 1]){
      const frac = (b ? Math.max(s.b0,s.b1) : Math.min(s.b0,s.b1))/100;
      const visc = (vs!=null ? Math.max(vs, va) : va + (vb-va)*frac)*tv;
      const p = pressurePerFlow(col,visc,fouling)*flow;
      if(p > predPressure){
        predPressure = p;
        predAt = { seg:s, visc };
        peakSample = sampleDriven;
        peakLabel = s.label || '';
      }
      if(p > worst){
        worst = p;
        /* a rising gradient reaches its own worst at the end of the segment */
        at = (b && s.b1!==s.b0) ? s.v1 : s.v0;
      }
    }
    if(haltSeg==null && worst > limit){
      haltAt = +Math.min(at, s.v1).toFixed(3);
      haltSeg = s;
      haltPressure = worst;
      haltSample = sampleDriven;
    }
  }
  return { predPressure, predAt, peakSample, peakLabel, haltAt, haltSeg, haltPressure, haltSample };
}

/* ---- the simulation ------------------------------------------------- */
function simulate(opts){
  const { method, column:col, system:sys, sample, columnState } = opts;
  const rand = rng(opts.seed || 12345);
  const plan = expandMethod(method, col);
  const { segs, flow } = plan;
  const total = plan.totalVolume;
  // Commands are replayed at the original volume with the same random seed.
  const commands=(opts.commands??=[]);
  function setting(key,v,fallback){
    for(let i=commands.length-1;i>=0;i--){
      const cmd=commands[i];
      if(cmd.k===key && cmd.v<=v) return v>=cmd.until?fallback:cmd.value;
    }
    return fallback;
  }
  const manualB=v=>commands.some(c=>c.k==='pctb'&&c.v<=v)&&setting('pctb',v,null)!=null;
  const mix=v=>setting('pctb',v,pctBAt(segs,v));
  if(!total || !segs.length) return { error:'The method has no phases to run.' };

  const injSeg = segs.find(s=>s.injection);
  const injectionVolume = injSeg ? injSeg.v0 : 0;
  const faults = [];

  /* What the monitor is set to. Everything the detector draws is read at this
     wavelength, not at 280. */
  const uvWave = +plan.settings.uvWave || 280;
  const extOf = p => extAtWave(p, uvWave);

  /* How much buffer went through the bed before the sample did. A packed bed
     needs several of its own volumes to reach the starting conditions: the
     liquid in the pores turns over slowly, and until it has, part of the
     column is still in whatever it was stored or cleaned in. Loading onto a
     column that is not there yet is why a first peak sometimes comes off in
     the wrong place or not at all. */
  if(injSeg){
    const before = segs.filter(s=>s.v1<=injSeg.v0+1e-9);
    const equilCV = before.filter(s=>s.type==='equil').reduce((a,s)=>a+(s.v1-s.v0),0)/col.cv;
    const dirty = before.some(s=>s.cip||s.storage);
    const minEquil = col.technique==='SEC' ? (dirty ? 1.5 : 1.0) : 3;
    if(equilCV < minEquil) faults.push({ k:'equil', sev:'warn',
      msg: equilCV<=0
        ? `Nothing was run through the column before the sample. A bed has to be brought to the `+
          `starting buffer before anything is loaded onto it: give it at least ${col.technique==='SEC'?'1.2':'5'} column volumes `+
          `of buffer.`
        : `The column saw ${equilCV.toFixed(1)} column volumes of equilibration before the load. A `+
          `packed bed needs about ${col.technique==='SEC'?'1.2':'5'} to reach its starting conditions`+
          (dirty ? `, and more after a cleaning or storage step, because the pores are still full of `+
                   `what was in them` : `, because the liquid inside the beads turns over slowly`)+
          `. This simulation loads onto the buffer you asked for whatever the equilibration was, so `+
          `the run below is the best case; on the instrument a short equilibration costs binding and `+
          `moves the first peak.` });
  }

  /* A wavelength the eluent will not let the student use. Imidazole and most
     of the good buffers absorb hard below 240 nm, and no amount of
     auto-zeroing recovers a baseline that is already off scale. */
  if(uvWave < 215) faults.push({ k:'uvlow', sev:'warn',
    msg:`The monitor is set to ${uvWave} nm. This bench is calibrated down to 215 nm and no `+
        `further, so everything below it is reported at the 215 nm figure: the peaks here are the `+
        `215 nm peaks and not what a real monitor would show. The peptide bond absorbs harder as `+
        `the wavelength falls, so a reading at 205 nm would be well above this one.` });
  if(uvWave < 240){
    const used = [...new Set(segs.flatMap(s=>[s.inletA,s.inletB]))].map(bufById).filter(Boolean);
    const worst = used.reduce((a,b)=>Math.max(a, bufAbsAt(b,uvWave) - (+b.a280||0)), 0);
    const pathCm = (sys.uvPath||2)/10;
    const worstMau = worst*1000*pathCm;
    if(worstMau > 20) faults.push({ k:'uvwave', sev:'warn',
      msg:`At ${uvWave} nm the buffers themselves absorb: the baseline alone reaches about `+
          `${Math.round(worstMau)} mAU in the ${sys.uvPath||2} mm cell before any protein reaches the detector. Imidazole and the `+
          `amine buffers absorb hard below 240 nm. Monitor at 280 nm, or change to a phosphate `+
          `buffer with no imidazole in it.` });
  }

  /* -- pressure and flow -- */
  const fouling = columnState?.fouling ?? 1.0;
  const limit=Math.min(sys.maxPressure,+plan.settings.pressureLimit||col.maxPressure);
  if(flow > col.maxFlow)
    faults.push({ k:'flow', sev:'bad', msg:`Flow rate ${flow} mL/min is above the ${col.maxFlow} mL/min maximum for ${col.name}.` });
  /* The pressure the run will reach, from the plan rather than from the trace.
     The live controller alarms on the sampled curve, so a student always saw
     it; a caller that reads the result without sampling the curve, which is
     every test and every grading script, was told nothing. */
  const pw = walkSegmentPressures(segs, col, flow, +plan.settings.temp, fouling, limit, sample);
  const predPressure = +pw.predPressure.toFixed(4), predAt = pw.predAt;
  const haltAt = pw.haltAt, haltSeg = pw.haltSeg;
  if(predPressure > limit)
    faults.push({ k:'pressure', sev:'bad',
      msg:`At ${flow} mL/min this method reaches about ${predPressure.toFixed(3)} MPa, above the `+
          `${limit.toFixed(2)} MPa limit this run is set to. The system alarms and pauses when it gets there`+
          (haltAt==null ? '. '
            : haltAt < 0.01 ? `, as soon as the pump starts, so nothing in this method runs at all. `
            : `, about ${haltAt.toFixed(1)} mL in`+
              (haltSeg&&haltSeg.label?` (${haltSeg.label})`:'')+
              `, and nothing after that point is collected. `)+
          `Run at ${(limit/Math.max(predPressure/flow,1e-6)).toFixed(2)} mL/min or less`+
          (fouling>1.05 ? `, or clean the column: fouling is multiplying the back pressure by ${fouling.toFixed(2)}.` : '.') });
  /* A flow inside the column's stated maximum can still be outside its stated
     pressure rating.  Both are on the data sheet; only one is enforced. */
  {
    const fr = flowAtRating(col, predAt?predAt.visc:1.05, fouling);
    if(flow <= col.maxFlow && flow > fr + 1e-9 && predPressure <= limit)
      faults.push({ k:'presrating', sev:'warn',
        msg:`${col.name} is rated to ${col.maxFlow} mL/min and to ${col.maxPressure} MPa, and at ${flow} mL/min `+
            `it reaches about ${predPressure.toFixed(3)} MPa. The two ratings do not agree: on this column the `+
            `pressure runs out first, at about ${fr.toFixed(1)} mL/min. The pressure rating is the one the `+
            `hardware enforces.` });
  }

  /* An inlet names a buffer by its id. bufById falls back to the first buffer
     in the library when it cannot resolve one, which let a caller pass a buffer
     object, or a stale id, and run a whole method on the wrong eluent with
     nothing said: a gradient would never rise and every band would simply be
     reported as retained. Say so instead. */
  {
    const known = new Set(buffers().map(b=>b.id));
    const bad = [];
    for(const sg of segs) for(const key of ['inletA','inletB']){
      const v = sg[key];
      if(v==null) continue;
      if(typeof v!=='string') bad.push(`${key} on ${sg.name||sg.type||'a phase'} is a ${typeof v}, not a buffer id`);
      else if(!known.has(v)) bad.push(`${key} on ${sg.name||sg.type||'a phase'} names "${v}", which is not in the buffer library`);
    }
    if(bad.length) faults.push({ k:'badinlet', sev:'error', msg:
      `An inlet does not name a buffer: ${[...new Set(bad)].slice(0,4).join('; ')}. `+
      `The run fell back to ${buffers()[0].name}, so the gradient did not do what the method says. `+
      `An inlet takes a buffer's id, such as "${buffers()[0].id}", not the buffer itself.` });
  }

  /* -- what binds, what washes through -- */
  const aBuf = bufById(injSeg ? injSeg.inletA : segs[0].inletA);
  const bBuf = bufById(injSeg ? injSeg.inletB : segs[0].inletB), loadB = mix(injSeg ? injSeg.v0 : 0)/100;
  const load = { salt:aBuf.salt+(bBuf.salt-aBuf.salt)*loadB, imid:aBuf.imid+(bBuf.imid-aBuf.imid)*loadB };
  const loadName = loadB>0 ? `The column is loaded at ${+(loadB*100).toFixed(1)}% B, which` : 'Buffer A';
  const tech = col.technique;
  const comps = (sample?.comps||[]).map(([pid,conc])=>{
    const p = protById(pid); return p ? { p, mass:conc*(sample.volume||0), conc } : null; }).filter(Boolean);

  /* ---------- how far each species travels down the bed ----------
     Every species is walked through the method with the retention factor it has
     in the eluent reaching the column at that moment. Flowthrough, loss in the
     wash, elution in the gradient, elution on a step and protein left on the
     column are all the same calculation stopped at different places. */
  const vm = (col.vmfrac||0.70)*col.cv;
  const tempC = +plan.settings.temp;
  const disp = sys.dispersion ?? 0.10;
  /* The sample is made up in something, and until v1.4.0 that something was
     always the running buffer: a load condition had to be staged by writing it
     into buffer A, which is not what a student does. A sample with a buffer of
     its own carries it onto the column for as long as it is being applied. */
  const smpBuf = (()=>{ const b = sample && sample.buffer;
    if(!b) return null;
    const made = { name:(sample.name||'Sample')+' buffer', salt:Math.max(0,+b.salt||0),
      imid:Math.max(0,+b.imid||0), pH:b.pH==null?null:+b.pH,
      species:b.species||null, conc:+b.conc||0, base:b.base, visc:+b.visc||1.02, a280:+b.a280||0 };
    made.cond = b.cond!=null ? +b.cond : condFromRecipe(made);
    return made; })();
  const inLoad = v => !!injSeg && v>=injSeg.v0-1e-12 && v<injSeg.v1;
  const parcelAt = (v,x=0) => tech==='SEC' ? v : Math.max(0, v - x*vm);
  const sampleBufAt = (v,x=0) => (smpBuf && inLoad(tech==='SEC' ? v : v - x*vm)) ? smpBuf : null;
  /* The ultraviolet cell and the conductivity cell are after the column. What
     the sample was dissolved in reaches them one hold-up volume later on an
     adsorber, and at the total volume on a size exclusion column, which is
     where the same run already draws its salt front. Drawn at the valve, as it
     was, the conductivity trace and the ultraviolet trace of one desalting run
     contradicted each other. */
  const sbLag = () => tech==='SEC' ? (col.vtfrac||0.95)*col.cv : vm;
  const sampleBufSeen = v => (smpBuf && inLoad(v - sbLag())) ? smpBuf : null;
  const pHAt = (v,x=0) => { const sb=sampleBufAt(v,x); if(sb&&sb.pH!=null) return sb.pH;
    const u=parcelAt(v,x), s=segAt(segs,u), b=mix(u)/100;
    const A=bufById(s.inletA), B=bufById(s.inletB); return A.pH+(B.pH-A.pH)*b; };
  const eluentAt = (v,x=0) => { const sb=sampleBufAt(v,x); if(sb) return eluentOf(sb,tech);
    const u=parcelAt(v,x), s=segAt(segs,u), b=mix(u)/100;
    const A=bufById(s.inletA), B=bufById(s.inletB);
    const a=eluentOf(A,tech), e=eluentOf(B,tech); return a+(e-a)*b; };
  /* What the inlets actually deliver, as the buffer recipes state it. The
     retention model reads conductivity, which also carries the buffering salts,
     so this is the smaller number a student reads off a gradient table. */
  const modulatorAt = (v,x=0) => { const key=tech==='IMAC'?'imid':'salt';
    const sb=sampleBufAt(v,x); if(sb) return +sb[key]||0;
    const u=parcelAt(v,x), s=segAt(segs,u), b=mix(u)/100;
    const A=bufById(s.inletA), B=bufById(s.inletB);
    const a=+A[key]||0, e=+B[key]||0; return a+(e-a)*b; };
  const retCache = new Map();
  const retAt = (p,v,x=0) => {
    const ph = pHAt(v,x);
    const key = p.id+'|'+ph.toFixed(2);
    let r = retCache.get(key);
    if(!r){ r = retentionFor(p,tech,col,ph); retCache.set(key,r); }
    return r;
  };
  /* When loading a His-tagged protein directly inside a high-imidazole sample plug (>40 mM),
     free imidazole saturates open Ni2+ coordination sites and slows de novo chelate nucleation. */
  const localK = (p,v,x,escale) => {
    const r = retAt(p,v,x), E = eluentAt(v,x);
    let k = kPrime(r.ec*(escale||1), r.z, E);
    if(tech==='IMAC' && E > 0.04 && sampleBufAt(v,x)) k /= (1 + Math.pow((E - 0.04)/0.14, 2));
    return k;
  };
  const dvMig = Math.max(0.005, total/4000);
  /* How far down the bed a band that entered at `from` has moved by `to`, as a
     share of the bed. Above 1 it has left the column. */
  function travelled(p,from,to,escale){
    let x=0, v=from;
    while(v<to){
      const s=segAt(segs,parcelAt(v,x)); if(s.cip||s.storage) break;
      x += dvMig/(vm*(1+localK(p,v,x,escale)));
      v += dvMig;
      if(x>=4) break;
    }
    return x;
  }
  /* Walk one band from the front of the injection to wherever it leaves. */
  function migrate(p,from,escale,x0){
    const startX = Math.max(0,+x0||0);
    let x=startX, v=from, k=0, kSum=0;
    while(v<total){
      const s=segAt(segs,parcelAt(v,x));
      if(s.cip||s.storage) return { v, k, kAvg:k, seg:s, stripped:true };
      k = localK(p,v,x,escale);
      const dx = dvMig/(vm*(1+k));
      if(x+dx>=1){
        const f=(1-x)/dx, at=v+f*dvMig;
        kSum += k*(1-x);
        const kAvg = kSum/Math.max(1-startX,1e-6);
        return { v:at, k, kAvg, seg:segAt(segs,parcelAt(at,1)) };
      }
      kSum += k*dx;
      x+=dx; v+=dvMig;
    }
    return { v:null, k, x, retained:true };
  }

  /* Two things spread a band's hold on the column. One is when each molecule
     went on. The other is that a population is not uniform: the same protein
     presents its surface to the ligand a little differently molecule to
     molecule, so a hold measured as one number is really a narrow distribution
     about it. Without the second, everything near the critical eluent is all or
     nothing - a wash that takes none of a marginal binder at one concentration
     takes all of it at the next, and a hold of five column volumes at just
     under the critical point moves nothing at all, which is not what a step
     elution looks like. Three classes about ten per cent apart, weighted
     towards the weaker side as a surface-contact distribution is, are enough to
     make the edge a slope. */
  const AFF_CLASSES = [[0.88,0.32],[1.0,0.53],[1.10,0.15]];
  /* How much of the bed the injection itself spreads a bound band over. The
     front of the injection goes on first and travels while the rest is still
     being applied, so the band occupies a length of bed set by the injection
     volume divided by what holds it during the load. A tightly held protein
     stops in a thin layer at the head whatever volume it arrived in, which is
     what a capture step is for; a marginal binder carries most of the
     injection's own width into its peak, which is volume overload. */
  const vinjAll = injSeg ? Math.max(0,+injSeg.application.sampleVol||0) : 0;
  const injSigmaFor = kLoad => vinjAll/Math.sqrt(12)/(1+Math.min(Math.max(kLoad,0),1e6));
  const bound = [], through = [], onColumn = [], washed = [];
  const loadStart = injSeg ? injSeg.v0 : 0, loadEnd = injSeg ? injSeg.v1 : 0;
  const loadPH = pHAt(loadStart), loadE = eluentAt(loadStart), loadFrac = mix(loadStart)/100;
  /* anything leaving within a hold-up volume of the end of the load is flowthrough */
  const ftLimit = loadEnd + 1.2*vm;
  /* where the method first tries to take protein off: a gradient, or a step up */
  const elutionStart = (segs.find(s=>s.v0>=loadEnd && (s.gradient || Math.max(s.b0,s.b1)/100 > loadFrac+1e-9))||{}).v0 ?? total;
  let boundMass = 0;
  /* Size exclusion has no adsorption step. Nothing binds, nothing is held back
     and nothing is left on the column, so the classification below is skipped
     and the per-protein snapshot is built from the peaks instead. */
  for(const c of (tech==='SEC' ? [] : comps)){
    if(!(c.mass>0)) continue;
    const r = retentionFor(c.p,tech,col,loadPH);
    const free = c.mass*(1-r.frac);
    if(free>1e-9) through.push({ p:c.p, mass:free, conc:c.conc, why:'nosite' });
    const held = c.mass - free;
    if(held<=1e-9) continue;
    const kLoad = kPrime(r.ec,r.z,loadE);
    if(!(r.z>0)){
      through.push({ p:c.p, mass:held, conc:c.conc, why:'nobind', kLoad, r });
      continue;
    }
    const hit = migrate(c.p, loadStart);
    if(hit.retained){ onColumn.push({ p:c.p, mass:held, conc:c.conc }); boundMass += held; continue; }
    /* The sample goes on over the whole of the load, so the band is spread
       along the bed: the first molecules on have had the load and the wash to
       travel in, the last ones only the wash. Where that spread brackets the
       end of the bed, part of the material has left and part is still on the
       column when the elution starts. This is what makes a competing eluent in
       the binding buffer trade yield for purity, by degrees, instead of doing
       nothing at all until a hidden threshold and then everything at once. */
    /* Two things spread a band's hold on the column, and both decide how much
       of it is still there when the elution starts. One is when each molecule
       went on, which is the bracket below. The other is that a population is
       not uniform: the same protein presents its surface to the ligand a little
       differently molecule to molecule, so a hold measured as one number is
       really a narrow distribution about it. Without the second, everything
       near the critical eluent is all or nothing - a wash that takes none of a
       marginal binder at one concentration takes all of it at the next, and a
       hold five column volumes long at just under the critical point moves
       nothing at all. Three classes about ten per cent apart, weighted
       towards the weaker side as a surface-contact distribution is, are enough
       to make the edge a slope. */

    const goneByClass = (at,escale) => {
      if(!(at>loadStart)) return 0;
      if(smpBuf && loadEnd>loadStart){
        const M = 15; let out = 0;
        for(let m = 0; m < M; m++){
          const v0 = loadStart + ((m + 0.5)/M)*(loadEnd - loadStart);
          if(travelled(c.p, v0, at, escale) >= 1) out++;
        }
        return out/M;
      }
      const first = travelled(c.p, loadStart, at, escale);
      if(first <= 1) return 0;
      const last = loadEnd>loadStart ? travelled(c.p, loadEnd, at, escale) : first;
      if(last >= 1) return 1;
      return clamp((first-1)/Math.max(first-last,1e-9), 0, 1);
    };
    const goneBy = at => AFF_CLASSES.reduce((a,[e,w])=>a+w*goneByClass(at,e), 0);
    const washExit = Math.min(elutionStart + vm, total);
    const sFT = hit.stripped ? 0 : goneBy(ftLimit);
    const sEl = hit.stripped ? 0 : Math.max(sFT, goneBy(washExit));
    const ftMassOf = held*sFT, lostMass = held*(sEl-sFT), keptMass = held-ftMassOf-lostMass;
    if(ftMassOf>1e-9) through.push({ p:c.p, mass:ftMassOf, conc:c.conc, why:'nobind', kLoad, r });
    if(lostMass>1e-9){
      through.push({ p:c.p, mass:lostMass, conc:c.conc, why:'washloss', kLoad,
                     at:+hit.v.toFixed(3), r });
      washed.push(c.p.name);
    }
    if(keptMass<=1e-9) continue;
    /* `hit` is where the front of the injection came off. Where part of the
       band has already gone by the end of the load, what is left is the
       material that went on last, and it cannot come off before the sample has
       finished going on: drawing it at the front's position put a peak inside
       the injection window, ahead of its own load. */
    let keptHit = hit;
    const elutionAt = Math.min(elutionStart,total);
    if(!hit.stripped && hit.v != null && hit.v < Math.max(ftLimit,washExit)){
      const late = migrate(c.p, loadEnd);
      keptHit = late.retained ? hit : late;
    }
    /* What is left when the elution reaches the outlet is still on the column
       then: it has to come off in the gradient or the step, not at the wash eluent. */
    if(!keptHit.stripped && !keptHit.retained && keptHit.v != null && keptHit.v < washExit){
      const left = AFF_CLASSES.map(([e,w])=>({ e, w, rem:1-goneByClass(washExit,e) })).filter(q=>q.rem>1e-6);
      const main = left.length ? left.reduce((a,q)=>q.w*q.rem>a.w*a.rem?q:a) : null;
      const covered = main ? Math.min(0.999,
        (loadEnd>loadStart ? travelled(c.p, loadEnd, elutionAt, main.e) : travelled(c.p, loadStart, elutionAt, main.e))) : 1;
      if(!main || covered >= 1){
        through.push({ p:c.p, mass:keptMass, conc:c.conc, why:'washloss', kLoad,
                       at:+keptHit.v.toFixed(3), r });
        washed.push(c.p.name);
        continue;
      }
      const on = migrate(c.p, elutionAt, main.e, covered);
      keptHit = on.retained ? { ...on, retained:true } : on;
      if(keptHit.retained){ onColumn.push({ p:c.p, mass:keptMass, conc:c.conc }); boundMass += keptMass; continue; }
    }
    bound.push({ p:c.p, mass:keptMass, conc:c.conc, r, hit:keptHit, kLoad, partial:keptMass<held-1e-9 });
    boundMass += keptMass;
  }

  /* ---------- how much the column can hold ----------
     Dynamic capacity falls as the sample is pushed through faster, and the
     species that hold on least tightly are the ones that break through. */
  const residence = flow>0 ? col.cv/flow : 0;
  const dbc = clamp(1-0.5*Math.exp(-residence/2), 0.3, 1);
  /* What is already in the binding buffer takes sites the sample wanted. */
  const COMPETE_K = tech==='IMAC' ? 0.10 : 0.15;
  const competeRef = tech==='IMAC' ? 0.020 : 0;
  const runLoadCompete = tech==='IMAC'
    ? (eluentOf(aBuf,tech) + (eluentOf(bBuf,tech) - eluentOf(aBuf,tech))*loadB)
    : Math.max(0, (+aBuf.salt||0) + ((+bBuf.salt||0) - (+aBuf.salt||0))*loadB);
  /* Sample-matrix competition is already simulated across the sample plug by travelled/migrate
     and diagnosed by `samplebuf`, so `loadeluent` reports running Buffer A / load %B only. */
  const loadCompete = runLoadCompete;
  const loadSource = loadB > 0 ? `Loading at ${+(loadB*100).toFixed(1)}% B` : 'Buffer A';
  const competition = (1 + competeRef/COMPETE_K)/(1 + loadCompete/COMPETE_K);
  const cap = (col.capacity||0)*col.cv*dbc*clamp(1-FOUL_CAP*Math.max(0,fouling-1),0.4,1)
              *clamp(competition,0.2,1.5);
  if(cap>0 && Math.abs(competition-1)>0.05) faults.push({ k:'loadeluent', sev:'info',
    msg:`${loadSource} carries ${(loadCompete*1000).toFixed(0)} mM `+
        `${tech==='IMAC'?'imidazole':'sodium chloride'}, against the `+
        `${(competeRef*1000).toFixed(0)} mM this technique is usually run at. That competes for the `+
        `same sites the sample wants, so the column holds about `+
        `${competition<1?`${((1-competition)*100).toFixed(0)}% less`:`${((competition-1)*100).toFixed(0)}% more`} `+
        `than it otherwise would: ${cap.toFixed(0)} mg here. A higher load eluent buys purity with `+
        `capacity, and then with yield.` });
  if(cap && boundMass > cap){
    /* A species that never comes off is still only held to the column's
       capacity. What the bed could not take was never adsorbed and left in the
       flowthrough, whatever the method did afterwards, so the retained pool is
       ranked with the rest: as the tightest binders, since they held against
       everything the method offered, and the overload spills from the weakest
       end whether that end elutes or not. */
    const ranked = [...bound, ...onColumn.map(c=>({ p:c.p, mass:c.mass, conc:c.conc, onCol:c, kLoad:Infinity }))]
                     .sort((a,b)=>b.kLoad-a.kLoad);
    let room = cap, spilled = 0;
    for(const b of ranked){
      const keep = Math.min(b.mass, room); room -= keep;
      const spill = b.mass-keep;
      if(spill>1e-9){ through.push({ p:b.p, mass:spill, conc:b.conc, why:'breakthrough' }); spilled += spill; }
      b.mass = keep;
      if(b.onCol) b.onCol.mass = keep;
    }
    for(let i=onColumn.length-1;i>=0;i--) if(!(onColumn[i].mass>1e-9)) onColumn.splice(i,1);
    boundMass = cap;
    if(spilled>1e-9) faults.push({ k:'capacity', sev:'warn',
      msg:`Loaded ${(cap+spilled).toFixed(1)} mg of binding protein onto a column holding about ${cap.toFixed(0)} mg at ${flow} mL/min `+
          `(${residence.toFixed(1)} min residence time). ${spilled.toFixed(1)} mg broke through into the flowthrough, the weakest binders first.` });
  }

  /* -- what the student should be told -- */
  const targetOf = () => comps.filter(c=>!c.p.host&&!c.p.nucleic&&!c.p.aggregate)
     .sort((a,b)=>b.mass-a.mass)[0];
  const tgt = targetOf();
  if(tech!=='SEC' && tgt){
    const held = bound.filter(b=>b.p.id===tgt.p.id).reduce((a,b)=>a+b.mass,0);
    const applied = tgt.mass;
    const appliedAll = comps.reduce((a,c)=>a+c.mass,0);
    const runLoadE = eluentOf(aBuf,tech) + (eluentOf(bBuf,tech) - eluentOf(aBuf,tech))*loadB;
    const fromSampleBuf = !!(smpBuf && loadE > runLoadE + 1e-4);
    const theOrigin = fromSampleBuf
      ? 'the sample buffer'
      : (loadB > 0 ? `the loading mixture (${+(loadB*100).toFixed(1)}% B)` : 'Buffer A');
    const capOrigin = theOrigin[0].toUpperCase() + theOrigin.slice(1);
    const saltNote = fromSampleBuf && tech !== 'IMAC' && (+smpBuf.salt || 0) > 0
      ? `, ${Math.round(smpBuf.salt*1000)} mM NaCl`
      : '';
    /* A subtractive pass puts the target in the flowthrough on purpose. Only a
       column that held almost nothing at all is a mistake worth flagging. */
    if(applied>0 && held/applied < 0.5 && boundMass < 0.10*appliedAll){
      const r = retentionFor(tgt.p,tech,col,loadPH);
      const reason = tech==='IMAC'
        ? (imacPHFactor(loadPH)<0.5
            ? `${fromSampleBuf ? 'The sample buffer' : 'Buffer A'} is at pH ${loadPH.toFixed(1)}. Below about pH 6 the histidines are protonated and cannot reach the metal.`
            : (!tgt.p.tag && !(r.z > 0))
            ? `${tgt.p.name} carries no affinity tag and too few exposed surface histidines to hold the metal in ${(loadE*1000).toFixed(0)} mM imidazole.`
            : `${capOrigin} carries ${(loadE*1000).toFixed(0)} mM imidazole, enough to compete ${tgt.p.name} off the metal.`)
        : (!(r.z > 0) || r.charge >= 0
            ? `${fromSampleBuf ? 'The sample buffer' : 'Buffer A'} is at pH ${loadPH.toFixed(1)} and ${tgt.p.name} has a pI of ${tgt.p.pI}. Its net charge there is ${r.charge.toFixed(1)}, so it is not negatively charged enough to bind an anion exchanger.`
            : `${capOrigin} is at ${(loadE*1000).toFixed(0)} mM ionic strength${saltNote ? ` (${saltNote.slice(2)})` : ''}, which already competes ${tgt.p.name} off the exchanger.`);
      /* Collecting the flowthrough, while contaminants stay on the column, is a
         subtractive step working exactly as designed. Say what it achieved
         instead of calling the run a failure. */
      const contaminantBound = bound.filter(b=>b.p.host||b.p.nucleic||b.p.aggregate)
        .reduce((a,b)=>a+b.mass,0);
      const inFlow = through.filter(c=>c.p.id===tgt.p.id).reduce((a,c)=>a+c.mass,0);
      const subtractive = injSeg && injSeg.collectFT!==false && contaminantBound>1e-9
        && inFlow > 0.8*applied;
      if(subtractive) faults.push({ k:'flowthrough', sev:'info',
        msg:`This is a flowthrough step. At pH ${loadPH.toFixed(1)} ${tgt.p.name} does not bind the column, `+
            `so ${(100*inFlow/applied).toFixed(0)}% of it came through unretained, while `+
            `${contaminantBound.toFixed(2)} mg of contaminant stayed behind and comes off in the elution. `+
            `The product is in the flowthrough fractions, not in a peak.`+
            (()=>{ const rode=through.filter(c=>c.p.id!==tgt.p.id&&(c.p.host||c.p.nucleic||c.p.aggregate))
                     .reduce((a,c)=>a+c.mass,0);
                   return rode>1e-9 ? ` ${rode.toFixed(2)} mg of contaminant came through with it and is in that pool too.` : ''; })() });
      else {
        const washPart = through.filter(c=>c.p.id===tgt.p.id&&c.why==='washloss').reduce((a,c)=>a+c.mass,0);
        const ftPart   = through.filter(c=>c.p.id===tgt.p.id&&c.why!=='washloss').reduce((a,c)=>a+c.mass,0);
        /* When washloss (>1e-3 mg) already reports washPart, only emit nobind if actual unbound flowthrough ftPart dominates. */
        if(!(washPart>1e-3 && ftPart<=0.5*applied)){
          faults.push({ k:'nobind', sev:'bad', msg:reason+(washPart>ftPart
            ? ` It went on to the column and came off again while the sample and the wash were running: `+
              `${washPart.toFixed(2)} mg of the ${applied.toFixed(2)} mg applied is in the flowthrough, not in a peak.`
            : ' Most of it went straight through the column.') });
        }
      }
    }
    const appliedTotal = comps.reduce((a,c)=>a+c.mass,0);
    const already = faults.some(f=>f.k==='nobind'||f.k==='flowthrough');
    for(const c of comps){
      if(c.p.host || c.p.nucleic || c.p.aggregate) continue;
      if(c.p.id===tgt.p.id && already) continue;
      if(!(c.mass > 0.05*appliedTotal)) continue;
      const out = through.filter(t=>t.p.id===c.p.id&&t.why!=='breakthrough'&&t.why!=='washloss')
                         .reduce((a,t)=>a+t.mass,0);
      if(out > 0.9*c.mass){
        const rComp = retentionFor(c.p,tech,col,loadPH), qComp = chargeOf(c.p,loadPH);
        const whyNoBind = tech==='IMAC'
          ? (imacPHFactor(loadPH)<0.5
              ? `At pH ${loadPH.toFixed(1)} its histidines are protonated and cannot coordinate the metal.`
              : !c.p.tag
              ? `It carries no affinity tag and too few exposed surface histidines to hold the metal in ${(loadE*1000).toFixed(0)} mM imidazole.`
              : `${capOrigin} (${(loadE*1000).toFixed(0)} mM imidazole) competed it off the metal during application.`)
          : (!(rComp.z > 0) || qComp >= 0
              ? `At pH ${loadPH.toFixed(1)} its charge is ${qComp.toFixed(1)}, so this column has nothing to hold it by.`
              : `At pH ${loadPH.toFixed(1)} its net charge is ${qComp.toFixed(1)}, which would bind in low salt, but ${theOrigin} (${(loadE*1000).toFixed(0)} mM ionic strength${saltNote}) competed it off the exchanger during application.`);
        faults.push({ k:'nobind', sev:'warn',
          msg:`${c.p.name} did not bind: ${out.toFixed(2)} mg of the ${c.mass.toFixed(2)} mg applied `+
              `is in the flowthrough, not in a peak. ${whyNoBind}` });
      }
    }
  }
  /* A number typed into the metal contact field is on the tag's scale, and a
     count of histidines read off a structure is not. Say so rather than
     quietly holding it at the ceiling. */
  if(tech==='IMAC') for(const c of comps){
    if(c.p.tag) continue;
    const fromHis = c.p.metalSites==null && c.p.surfaceHis!=null;
    const st = fromHis ? surfaceHisSites(c.p.surfaceHis) : c.p.metalSites;
    if(st==null || !(st>SURFACE_Z_MAX)) continue;
    if(fromHis){ faults.push({ k:'metalsites', sev:'info',
      msg:`${c.p.name} presents ${(+c.p.surfaceHis).toFixed(0)} surface histidines, which is `+
          `${st.toFixed(2)} metal contacts. The run held that at ${SURFACE_Z_MAX.toFixed(1)}: past a point `+
          `a surface cannot reach any more of the metal at once, and it does not out-chelate a tag `+
          `built for the job.` }); continue; }
    faults.push({ k:'metalsites', sev:'info',
      msg:`${c.p.name} is set to ${(+st).toFixed(1)} metal contacts with no tag. That field is on the same `+
          `scale as a tag, where a hexahistidine tag is ${TAG_SITES.His6.toFixed(1)}, so the run held it at `+
          `${SURFACE_Z_MAX.toFixed(1)}: a surface that happens to present histidines does not out-chelate a tag `+
          `built to do it. If ${(+st).toFixed(0)} is a count of histidines read off a structure, put it in the `+
          `surface histidine field instead, which reads it as ${surfaceHisSites(st).toFixed(2)} contacts.` });
  }
  /* A buffer is only as good as its recipe. The simulation reads conductivity,
     so a buffer saying 1 M sodium chloride while its conductivity still reads
     like water would quietly behave as water. */
  for(const id of [...new Set(segs.flatMap(s=>[s.inletA,s.inletB]))]){
    const b=bufById(id); if(!b || b.cip || b.store) continue;
    const want=condFromRecipe(b), have=+b.cond||0;
    if(Math.abs(have-want)>Math.max(3, 0.25*want)) faults.push({ k:'bufcond', sev:'warn',
      msg:`${b.name} is written as ${(+b.salt||0).toFixed(2)} M sodium chloride`+
          (b.species&&BUFFER_SPECIES[b.species]?`, ${((+b.conc||0)*1000).toFixed(0)} mM ${BUFFER_SPECIES[b.species].label}`:'')+
          ` and ${((+b.imid||0)*1000).toFixed(0)} mM imidazole at pH ${(+b.pH||7).toFixed(1)}, which would measure about `+
          `${want.toFixed(1)} mS/cm, but its conductivity is set to ${have.toFixed(1)} mS/cm. The simulation reads the `+
          `conductivity, so this buffer behaves as ${naClOfCond(have).toFixed(3)} M salt, not as its recipe says. `+
          `Correct one of the two in Administration > Buffers.` });
  }
  /* The conductivity trace is read at the run temperature. Said once, because
     a student who reads a cold trace off a 25 C table finds a third less salt
     than there is. The saltiest running buffer is the example. An eighth is the
     line, so an ordinary 20 C bench, a tenth low, is not remarked on. */
  {
    const T = condTempOf(plan.settings.temp), comp = clamp(+plan.settings.condComp||0, 0, COND_COMP_MAX);
    const top = [...new Set(segs.flatMap(s=>[s.inletA,s.inletB]))].map(bufById)
      .filter(b=>b && !b.cip && !b.store && +b.cond>0).sort((a,b)=>b.cond-a.cond)[0];
    if(top){
      const shown = condReading(+top.cond, T, comp), off = shown/top.cond - 1;
      if(Math.abs(off) > 0.12) faults.push({ k:'condtemp', sev:'info',
        msg: comp>0
          ? `Conductivity is compensated from ${T} to ${COND_REF_T} °C at ${comp}% per degree, which leaves ${top.name} `+
            `reading ${shown.toFixed(1)} mS/cm against ${(+top.cond).toFixed(1)} at ${COND_REF_T} °C, ${Math.abs(100*off).toFixed(0)}% `+
            `${off>0?'high':'low'}. Between 1.8 and 2.1% per degree suits a sodium chloride buffer.`
          : `Conductivity is read at the run temperature, ${T} °C, and is not compensated. ${top.name} reads `+
            `${shown.toFixed(1)} mS/cm here and ${(+top.cond).toFixed(1)} at ${COND_REF_T} °C, ${Math.abs(100*off).toFixed(0)}% `+
            `${off<0?'lower':'higher'}, with the same salt in it. Do not read salt off this trace with a ${COND_REF_T} °C `+
            `table. To report every run at ${COND_REF_T} °C, set Conductivity compensation in Method Settings to about 2% per degree.` });
    }
  }
  /* A species with no absorbance is invisible on the trace, which looks like a
     recovery problem rather than a missing number. */
  {
    const blind = comps.filter(c=>c.mass>0 && !(+c.p.ext>0)).map(c=>c.p.name);
    if(blind.length) faults.push({ k:'noext', sev:'warn',
      msg:`${blind.join(', ')} ${blind.length>1?'have':'has'} no A280 of 1 mg/mL set, so `+
          `${blind.length>1?'they contribute':'it contributes'} nothing to the ultraviolet trace. `+
          `${blind.length>1?'They are':'It is'} still in the peak list and in the fractions. `+
          `Set the absorbance in Administration > Protein Library.` });
  }
  /* The method states how much goes on the column. A caller handing the
     simulation a different prepared volume would otherwise load the mass of
     one and the band width of the other, with nothing said about it. */
  /* The method editor will not let the loop be emptied with less than the
     sample volume, because on the instrument the rest of the sample would
     still be sitting in the loop. A caller driving the engine directly can
     set it, and the run then puts the whole mass on over a shorter segment
     with nothing said about it. */
  if(injSeg && injSeg.mode==='loop'){
    const asked = +injSeg.application.sampleVol||0, emptied = injSeg.v1-injSeg.v0;
    if(asked>0 && emptied < asked - 1e-9) faults.push({ k:'looptoosmall', sev:'warn',
      msg:`The loop is emptied with ${emptied.toFixed(2)} mL against a ${asked} mL sample, so `+
          `${(asked-emptied).toFixed(2)} mL of it would still be in the loop when the next phase starts. `+
          `The run below puts the whole mass on over the shorter volume. Empty the loop with at least `+
          `the sample volume.` });
  }
  if(injSeg && sample && +sample.volume>0){
    const asked = +injSeg.application.sampleVol||0;
    if(asked>0 && Math.abs(asked-(+sample.volume))>0.005*Math.max(asked,+sample.volume))
      faults.push({ k:'samplevol', sev:'warn',
        msg:`The method applies ${asked} mL but the sample is recorded as ${+sample.volume} mL. `+
            `The mass on the column was taken from the ${+sample.volume} mL, the band width from the `+
            `${asked} mL. Make the two agree before reading anything off this run.` });
  }
  /* A species whose net charge is of the wrong sign and which binds anyway is
     worth a word: on the face of it a positively charged particle has no
     business on an anion exchanger. */
  {
    const patched = bound.filter(b=>b.r&&b.r.patch).map(b=>b.p.name);
    if(patched.length) faults.push({ k:'patch', sev:'info',
      msg:`${patched.join(', ')} ${patched.length>1?'are aggregates':'is an aggregate'}. Where the folded `+
          `surfaces meet, buried charged residues are exposed, so part of the material holds on to the `+
          `exchanger through those patches even though the net charge of the particle would not bind. `+
          `That is why a polishing step clears some, not all, of the high molecular weight material, and `+
          `why what it does clear comes off early in the gradient.` });
  }
  /* A sample in a stronger eluent than the running buffer is a load condition
     a student has to notice: for as long as the sample is going on, that is
     what the column sees. */
  if(smpBuf && tech!=='SEC'){
    const mine = eluentOf(smpBuf,tech), running = eluentOf(aBuf,tech);
    const slipped = through.filter(c=>c.mass>1e-9).reduce((a,c)=>a+c.mass,0);
    const unit = tech==='IMAC' ? 'mM imidazole' : 'mM ionic strength as sodium chloride';
    if(mine > running*1.2 + 0.02 && slipped <= 1e-9) faults.push({ k:'samplebuf', sev:'info',
      msg:`The sample is in ${(mine*1000).toFixed(0)} ${unit}, against ${(running*1000).toFixed(0)} in buffer A. `+
          `While the sample is going on, that is what reaches the column. Nothing was lost this time, because `+
          `the load was short enough for the wash to catch the band, but a larger volume of the same sample `+
          `would start coming off during the load. Dilute the sample or desalt it into buffer A.` });
    if(mine > running*1.2 + 0.02 && slipped > 1e-9) faults.push({ k:'samplebuf', sev:'warn',
      msg:`The sample is in ${(mine*1000).toFixed(0)} ${unit}, against ${(running*1000).toFixed(0)} in buffer A. `+
          `While the sample is going on, that is what reaches the column, so the first of it to go on `+
          `starts moving down the bed straight away: ${slipped.toFixed(2)} mg did not stay on the column. `+
          `Exchange or dilute the sample before loading it, or load a volume small enough for the bed to `+
          `dilute it.` });
  }
  if(sample && sample.clarified===false){
    faults.push({ k:'fouling', sev:'warn',
      msg:'Unclarified lysate was applied. Particulates have fouled the inlet frit, which will raise the back pressure on the next run.' });
  }

  /* -- peak list -- */
  const peaks = [];      /* {name, centerV, sigma, mass, ext, tail, src} */
  const lost = [];       /* bands that left before the elution: drawn, not product */
  const secRows = [];    /* the per-protein snapshot of a size exclusion run */
  const plateauShape = (v,a,b) => clamp((v-a)/(0.45*col.cv),0,1)*(v<=b ? 1 : Math.exp(-(v-b)/(0.5*col.cv)));
  const plateaus = [];   /* {v0, v1, mass, ext, name} */

  if(tech==='SEC'){
    const V0 = (col.v0frac||0.33)*col.cv, Vt = (col.vtfrac||0.95)*col.cv;
    const vinj = injSeg ? injSeg.application.sampleVol : 0;
    const overload = vinj / col.cv;
    if(overload > 0.04) faults.push({ k:'secvol', sev:'bad',
      msg:`Injection volume is ${(overload*100).toFixed(1)}% of the column volume. Above about 2% the peaks broaden and resolution is lost on this column.` });
    else if(overload > 0.02) faults.push({ k:'secvol', sev:'warn',
      msg:`Injection volume is ${(overload*100).toFixed(1)}% of the column volume, a little over the 2% guideline.` });
    {
      const sv = sampleVisc(sample), ev = +bufById(injSeg?injSeg.inletA:segs[0].inletA).visc || 1.02;
      const conc = (sample?.comps||[]).reduce((a,[,c])=>a+(+c||0),0);
      if(sv/Math.max(ev,0.5) > 1.15) faults.push({ k:'sampvisc', sev:'warn',
        msg:`The sample is about ${sv.toFixed(2)} times as viscous as the eluent`+
            (conc>10?` (${conc.toFixed(0)} mg/mL of protein)`:'')+`. A sample that much thicker than the `+
            `buffer behind it does not go on as a flat band: the peaks come off wider and tailing. `+
            `Dilute the sample, or load the same mass in a larger volume.` });
    }
    for(const c of comps){
      if(c.mass<=0) continue;
      const mwEff = secMwEff(c.p);
      if(col.exclusion && mwEff >= col.exclusion) faults.push({ k:'secrange', sev:'warn',
        msg:`${c.p.name} is ${Math.round(mwEff/1000)} kDa, at or above this column's exclusion limit of `+
            `${Math.round(col.exclusion/1000)} kDa. It comes off in the void with everything else that `+
            `large, and the apparent mass its position implies means nothing. Use a column whose range covers it.` });
      else if(col.permeation && mwEff <= col.permeation) faults.push({ k:'secrange', sev:'warn',
        msg:`${c.p.name} is ${Math.round(mwEff)} Da, at or below this column's permeation limit of `+
            `${Math.round(col.permeation)} Da. It comes off at the total volume with the salt, and the `+
            `apparent mass its position implies means nothing.` });
      const kav = secKav(col, mwEff);
      const Ve  = V0 + kav*(Vt-V0);
      const sCol = Ve/Math.sqrt(plateCount(col,flow,mwEff,tempC,fouling));
      const sInj = vinj/Math.sqrt(12);
      const dispSec = col.cv < 10 ? disp*Math.pow(col.cv/23.6, 0.78) : disp;
      const minStepSec = col.cv < 10 ? 0.002 : 0.01;
      const sigmaBase = Math.max(Math.sqrt(sCol*sCol + sInj*sInj + dispSec*dispSec), 1.2*Math.max(minStepSec,total/4000));
      /* A sample much more viscous than the eluent does not go on as a flat
         band: the eluent behind it pushes fingers into it, and the peak comes
         off wider and with a drawn-out rear. Below about a tenth of the
         difference it is not visible, which is why the column instructions put
         the threshold at 10 mg/mL. */
      const sVisc = sampleVisc(sample), eVisc = +bufById(injSeg?injSeg.inletA:segs[0].inletA).visc || 1.02;
      const fingering = clamp(sVisc/Math.max(eVisc,0.5) - 1.05, 0, 3);
      let kavUsed = kav, VeUsed = Ve, sigma = sigmaBase*(1 + 0.9*fingering), tail = 1 + 0.6*fingering, assoc = 0;
      /* A protein that dimerises reversibly is not one species on the column. The
         monomer and the dimer exchange faster than they separate, so the band runs
         as one peak at the population-weighted position, broadened by the exchange
         itself. The population is set by the concentration at the top of the band,
         so the same sample diluted runs later. */
      if(+c.p.kdUm > 0 && !c.p.aggregate && c.mass > 0){
        const kavDim = secKav(col, 2*mwEff);
        const VeDim  = V0 + kavDim*(Vt-V0);
        const cTop = c.mass/(sigmaBase*Math.sqrt(2*Math.PI));          /* mg/mL at the apex */
        const T = cTop/Math.max(+c.p.mw,1)*1e6;                        /* uM, as monomer */
        const kd = +c.p.kdUm;
        const mono = (-kd + Math.sqrt(kd*kd + 8*kd*T))/4;              /* uM of free monomer */
        const fMono = clamp(T>0 ? mono/T : 1, 0, 1);
        assoc = 1 - fMono;
        kavUsed = fMono*kav + assoc*kavDim;
        VeUsed  = V0 + kavUsed*(Vt-V0);
        const sRxn = 0.22*Math.sqrt(fMono*assoc)*Math.abs(VeDim - Ve);
        sigma = Math.sqrt(sigmaBase*sigmaBase + sRxn*sRxn);
        tail = 1 + 0.35*fMono*assoc;
        if(assoc > 0.02) faults.push({ k:'assoc', sev:'info',
          msg:`${(assoc*100).toFixed(0)}% of ${c.p.name} is dimer at the concentration this band reaches `+
              `(KD ${kd} uM). It runs as one peak between the monomer and the dimer, broadened by the exchange `+
              `itself, which is widest where about half of it is dimer. Load the same mass in a larger volume, `+
              `or less of it, and the peak moves towards the monomer.` });
      }
      /* The band is applied over the whole of the injection, so its middle
         enters the bed half an injection after the valve turns: a 5 mL
         injection on a 24 mL column puts the apex 2.5 mL later than a 25 uL
         one, which is most of what a student sees when they overload the
         volume. `ve` stays the elution volume from the column itself. */
      peaks.push({ name:c.p.name, centerV:injectionVolume+vinj/2+VeUsed, sigma, mass:c.mass, ext:extOf(c.p),
                   tail, src:c.p.id, kav:+kavUsed.toFixed(3),
                   /* the column's own plate count for this molecule at this flow,
                      the same figure an adsorption peak carries */
                   plates:Math.round(plateCount(col,flow,mwEff,tempC,fouling)) });
      secRows.push({ id:c.p.id, name:c.p.name, mw:c.p.mw, pI:c.p.pI, ext:c.p.ext, tag:c.p.tag||null,
                     kind:protClass(c.p), applied:+(c.conc*(sample?.volume||0)).toFixed(4),
                     loaded:+c.mass.toFixed(4), binds:false, charge:null, z:null, crit:null,
                     kav:+kavUsed.toFixed(3), ve:+VeUsed.toFixed(3),
                     mwEff:Math.round(mwEff), assoc:+assoc.toFixed(3) });
    }
    /* salt / small molecule marker rides out at the total volume */
    /* The small molecules the sample was dissolved in ride out at the total
       volume. They are a marker, not protein: marker peaks carry no protein
       mass and are left out of a mass balance. A sample made up in the running
       buffer has no front, which is what sample.saltFront:false says. */
    /* A salt front is the small molecules the sample was made up in leaving at
       the total volume. A sample already in the running buffer has nothing to
       leave: drawing one anyway put a marker on every run, at a fixed mass and
       a fixed width whatever the injection, and on the small column it was the
       largest feature in the chromatogram. */
    const runBuf = bufById(injSeg?injSeg.inletA:segs[0].inletA);
    const differs = !!smpBuf && (Math.abs((+smpBuf.salt||0)-(+runBuf.salt||0))>0.005
                              || Math.abs((+smpBuf.imid||0)-(+runBuf.imid||0))>0.002
                              || Math.abs((+smpBuf.cond||0)-(+runBuf.cond||0))>0.5);
    /* Where the sample buffer is not stated the sample was made up in
       something, and the front stands as it always did. Where it is stated and
       it is the running buffer, there is nothing to come off. */
    /* How much comes off scales with how much was injected and how far the
       sample buffer sits from the running buffer. A fixed figure made a 0.05 mL
       injection on the 5/150 the tallest feature in the run, and put the same
       0.12 mg on a 0 M sample as on a 0.3 M one. 0.4 mL of a buffer 0.3 M
       apart is the reference, so the shipped 10/300 method is unchanged. The
       width carries the injection and the system's own spreading, like every
       other band in the same injection. */
    if(injSeg && sample?.saltFront!==false && (smpBuf ? differs : true)){
      const vinjS = Math.max(0,+(sample?.volume)||0);
      const excess = smpBuf ? Math.max(Math.abs((+smpBuf.salt||0)-(+runBuf.salt||0)),
                                       Math.abs((+smpBuf.imid||0)-(+runBuf.imid||0))) : 0.30;
      const sColS = Vt/Math.sqrt(col.plates)*1.4;
      peaks.push({ name:'Salt front', centerV:injectionVolume+vinjS/2+Vt*1.01,
                 sigma:Math.sqrt(sColS*sColS + vinjS*vinjS/12 + disp*disp),
                 mass:+(0.12*clamp(vinjS/0.4,0.05,20)*clamp(excess/0.30,0.05,6)).toFixed(4),
                 ext:1.0, tail:1.2, src:'salt', marker:true });
    }
  } else {
    /* Anything that reaches the outlet while the sample is still going on, or
       within a hold-up volume of it, is flowthrough: one plateau over the load. */
    const ftMass = through.filter(c=>c.why!=='washloss').reduce((a,c)=>a+c.mass,0);
    if(ftMass>0 && injSeg){
      const start = injSeg.v0 + Math.min(0.45*col.cv, 0.35*(injSeg.v1-injSeg.v0));
      const stop = injSeg.v1 + vm, h = col.cv/400;
      let area = 0;                       /* of the shape drawn below, for unit height */
      for(let v=start+h/2; v<stop+3.5*col.cv; v+=h) area += plateauShape(v,start,stop)*h;
      plateaus.push({ v0:start, v1:stop, area, mass:ftMass,
                      ext: through.filter(c=>c.why!=='washloss').reduce((a,c)=>a+c.mass*extOf(c.p),0)/Math.max(ftMass,1e-9),
                      name:'Flowthrough', kind:'flowthrough',
                      /* The same material as run.through, summed: one drawn
                         feature, not a collection of its own. A mass balance
                         adds peaks, through, onColumn; adding plateaus to that
                         counts the unbound material twice. */
                      overlaps:'through',
                      comps: through.filter(c=>c.why!=='washloss').map(c=>({ id:c.p.id, name:c.p.name, ext:extOf(c.p),
                                               mass:+c.mass.toFixed(5),
                                               share:c.mass/Math.max(ftMass,1e-9) })) });
      /* Unbound material has no peak of its own, but it does have a position
         and a width: the flowthrough window it leaves in. */
      for(const c of through){ if(c.why==='washloss') continue;
                               c.centerV=(start+stop)/2; c.sigma=(stop-start)/4;
                               c.v0=start; c.v1=stop; }
    }
    /* Material that left the column before the elution started is drawn where
       it came off, because that is what the trace shows, but it is counted as
       lost rather than as product: it is in run.through with why 'washloss',
       and these entries repeat it for the picture only. */
    for(const c of through){
      if(c.why!=='washloss' || !(c.mass>1e-3)) continue;
      const N = plateCount(col, flow, c.p.mw, tempC, fouling);
      const kAt = c.r ? kPrime(c.r.ec, c.r.z, eluentAt(c.at)) : 0;
      const band = vm*(1+Math.min(kAt,2e4))/Math.sqrt(N);
      const sigma = Math.max(clamp(Math.sqrt(band*band+disp*disp),0.012*col.cv,0.45*col.cv),
                             1.2*Math.max(0.01,total/4000));
      lost.push({ name:c.p.name, centerV:c.at, from:loadEnd, moveFrom:Math.max(loadEnd,c.at-4*sigma),
                  sigma, lead:sigma*0.8, mass:c.mass, ext:extOf(c.p), tail:1.4, src:c.p.id,
                  crit:+eluentAt(c.at,1).toFixed(4), critSalt:+modulatorAt(c.at,1).toFixed(4),
                  lostInWash:true, overlaps:'through' });
      c.centerV=c.at; c.sigma=sigma;
    }
    const washTotal = through.filter(c=>c.why==='washloss').reduce((a,c)=>a+c.mass,0);
    if(washed.length && washTotal > 1e-3) faults.push({ k:'washloss', sev:'warn',
      msg:`${[...new Set(washed)].join(', ')} left the column before the elution started, `+
          `${(through.filter(c=>c.why==='washloss').reduce((a,c)=>a+c.mass,0)).toFixed(2)} mg in all. `+
          `The eluent in the load and the wash is stronger than these species can hold against, so what `+
          `comes off during the wash is lost, not collected as product. Lower the eluent in buffer A or `+
          `in the sample, or shorten the wash.` });
    /* The characteristic charge the exchanger model works in is a count of
       contacts, and a surface cannot make an unbounded number of them, so it
       is held at twelve. Past about thirty net charges every protein reports
       the same figure, and a student comparing two of them learns nothing from
       it; what still separates them is the salt each one needs. */
    { const capped = [...new Set(bound.filter(b=>b.r&&b.r.z>=11.99).map(b=>b.p.name))];
      if(capped.length) faults.push({ k:'zcap', sev:'info',
        msg:`${capped.join(', ')} ${capped.length>1?'are':'is'} held at the model's ceiling of twelve `+
            `contacts. A protein surface cannot place more than about that many residues on the `+
            `exchanger at once however negative it is overall, so the characteristic charge stops `+
            `telling these apart. Compare the salt each one needs instead, which still does.` }); }
    if(onColumn.length) faults.push({ k:'retained', sev:'warn',
      msg:`${onColumn.map(c=>c.p.name).join(', ')} never reached the end of the column within this method. `+
          `${onColumn.length>1?'They are':'It is'} still bound, and a cleaning step would take ${onColumn.length>1?'them':'it'} to waste.` });

    /* How much of the capacity this run used: the width and the shape of every
       bound peak follow it. */
    const capUsed = cap>0 ? clamp(boundMass/cap,0,1) : 0;
    const loadSpread = 1 + LOAD_SPREAD*Math.pow(capUsed,1.5);
    const hasGradSeg = segs.some(s=>s.gradient);
    if(capUsed > 0.3) faults.push({ k:'loadres', sev:'info',
      msg:`This run used ${(capUsed*100).toFixed(0)}% of the column's capacity at this flow `+
          `(${boundMass.toFixed(1)} mg of about ${cap.toFixed(0)} mg). Above about 30% the bands spread, `+
          `the front steepens and the rear draws out behind it, so resolution falls: the peaks here are `+
          `${((loadSpread-1)*100).toFixed(0)}% `+
          `wider than the same method lightly loaded. `+(hasGradSeg ? `Load less, or use a step rather than a gradient.` : `Load less, or use a larger column.`) });
    /* Where the classes of one band leave in the same phase, they are one
       peak and the band is what it always was. Where they leave in different
       phases because a step is sub-threshold for the main population, they split
       into separate features; when a step is already suprathreshold (k' <= 4) and
       simply short in volume, the stronger chaser compresses the single moving zone
       from behind rather than splitting it into two peaks. */
    const drawn = [];
    for(const b of bound){
      if(!(b.mass>1e-9)) continue;
      if(b.hit.stripped || b.hit.v==null || b.partial){ drawn.push(b); continue; }
      const washExit2 = Math.min(elutionStart + vm, total);
      const cls = AFF_CLASSES.map(([e,w])=>({ e, w, hit: migrate(b.p, loadStart, e) }))
        .filter(c=>!(c.hit.v!=null && c.hit.v < washExit2));
      if(!cls.length || cls.some(c=>c.hit.retained || c.hit.v==null || c.hit.stripped)){ drawn.push(b); continue; }
      const groups = [];
      for(const c of cls){
        const seg = c.hit.seg || segAt(segs,parcelAt(c.hit.v,1));
        const g = groups.find(q=>q.seg===seg);
        if(g){ g.w += c.w; g.cls.push(c); } else groups.push({ seg, w:c.w, cls:[c] });
      }
      if(groups.length<2){ drawn.push(b); continue; }
      const firstHitV = groups[0].cls[0].hit.v;
      const kFirstNominal = kPrime(b.r.ec, b.r.z, eluentAt(firstHitV, 1));
      if(kFirstNominal <= 4.0){
        /* Suprathreshold step cut short by volume: keep as one single compressed band */
        drawn.push(b);
        continue;
      }
      const wTotal = groups.reduce((a,g)=>a+g.w,0);
      const parts = [];
      for(const g of groups){
        const mid = g.cls.reduce((a,c)=>a+c.w*c.hit.v,0)/g.w;
        const rep = g.cls.reduce((a,c)=>Math.abs(c.hit.v-mid)<Math.abs(a.hit.v-mid)?c:a, g.cls[0]);
        const part = { ...b, mass:b.mass*g.w/wTotal, hit:rep.hit, fraction:+(g.w/wTotal).toFixed(2) };
        parts.push(part); drawn.push(part);
      }
      faults.push({ k:'partialstep', sev:'info',
        msg:`${b.p.name} did not all come off in one place. A population is not held by one `+
            `affinity: the weakest part of it moves at an eluent the rest holds against, so a hold `+
            `just under what the band needs takes a share of it and leaves the rest for the next `+
            `step. ${parts.map(q=>`${(100*q.fraction).toFixed(0)}% at about ${q.hit.v.toFixed(1)} mL`).join(', ')}. `+
            `A linear gradient takes it off in one peak.` });
    }
    for(const b of drawn){
      const hit = b.hit, s = hit.seg || segAt(segs,parcelAt(hit.v,1));
      /* a manual %B change is a step, even in the middle of a gradient */
      const manualStep = !hit.stripped && !method.manual && manualB(parcelAt(hit.v,1));
      const ramp = !!s.gradient && !manualStep && !hit.stripped;
      const N = plateCount(col, flow, b.p.mw, tempC, fouling);
      let sigma;
      if(hit.stripped){
        sigma = clamp(hit.v/Math.sqrt(col.plates)*1.4, 0.18*col.cv, 0.35*col.cv);
      } else {
        const kBand = (!ramp && hit.kAvg!=null && hit.kAvg > hit.k)
          ? Math.sqrt(0.5*hit.kAvg*hit.kAvg + 0.5*hit.k*hit.k) : hit.k;
        const band = vm*(1+Math.min(kBand,2e4))/Math.sqrt(N)*(ramp?gradientCompression(b.r.z):1)*loadSpread;
        const sInj = injSigmaFor(b.r ? kPrime(b.r.ec,b.r.z,loadE) : 0);
        sigma = Math.sqrt(band*band + disp*disp + sInj*sInj);
        sigma = clamp(sigma, 0.012*col.cv, 0.45*col.cv);
      }
      sigma = Math.max(sigma, 1.2*Math.max(0.01,total/4000));
      const lead = (ramp ? sigma : sigma*0.6)/(1 + LOAD_FRONT*Math.pow(capUsed,1.5));
      let from = s.v0!=null ? s.v0 : hit.v;
      if(manualStep) for(let i=commands.length-1;i>=0;i--)
        if(commands[i].k==='pctb'&&commands[i].v<=hit.v){ from=commands[i].v; break }
      const transit = vm*(1+Math.min(hit.k,1e4));
      const moveFrom = Math.max(from, hit.v - transit - 4*sigma);
      peaks.push({ name:b.p.name, centerV:hit.v, from, moveFrom, sigma, lead,
                   mass:b.mass, ext:extOf(b.p), tail:(ramp?1.0:1.4)*(1 + 0.5*Math.pow(capUsed,1.5)),
                   stripped:!!hit.stripped, crit:+eluentAt(hit.v,1).toFixed(4),
                   critSalt:+modulatorAt(hit.v,1).toFixed(4),
                   leadFactor:+(lead/Math.max(sigma,1e-9)).toFixed(3),
                   kElute:+Math.min(hit.k,1e6).toFixed(3), plates:Math.round(N), src:b.p.id,
                   ...(b.fraction!=null?{shareOfBand:b.fraction}:{}) });
    }
  }

  /* A peak table is read down the page in the order the peaks come off. */
  peaks.sort((a,b)=>a.centerV-b.centerV);

  /* When a short terminal elution step ends the method while >1% of a peak's tail is still inside
     the bed (past `total`), keep `drawMass` for the physical UV curve and tube integrals over [0, total]
     while transferring the uneluted tail share `(1 - fOut)` into `onColumn` and warning via `shortstep`. */
  if(tech!=='SEC'){
    for(const pk of peaks){
      if(pk.marker || !(pk.mass>1e-9)) continue;
      const lead = pk.lead ?? pk.sigma, back = pk.sigma*(pk.tail ?? 1);
      if(!(total < pk.centerV + 5*back)) continue;
      const f = lead/Math.max(lead + back, 1e-12);
      const cdfAt = x => x <= pk.centerV ? f*2*normCdf(x - pk.centerV, lead) : f + (1 - f)*2*(normCdf(x - pk.centerV, back) - 0.5);
      const fOut = clamp(cdfAt(total) - cdfAt(0), 0, 1);
      if(1 - fOut > 0.01){
        const fullMass = pk.mass, uneluted = fullMass*(1 - fOut), eluted = fullMass*fOut;
        pk.drawMass = fullMass;
        pk.mass = eluted;
        let remToTrim = uneluted;
        for(const b of bound){
          if(b.p.id === pk.src && b.mass > 1e-9 && remToTrim > 1e-9){
            const cut = Math.min(b.mass, remToTrim);
            b.mass -= cut; remToTrim -= cut;
          }
        }
        const pObj = comps.find(c=>c.p.id===pk.src)?.p || protById(pk.src);
        const ex = onColumn.find(c=>c.p.id===pk.src);
        if(ex) ex.mass += uneluted; else if(pObj) onColumn.push({ p:pObj, mass:uneluted, conc:0 });
        faults.push({ k:'shortstep', sev:'warn',
          msg:`${pk.name} was still leaving the column when the method ended at ${total.toFixed(1)} mL: `+
              `about ${uneluted.toFixed(2)} mg (${Math.round((1 - fOut)*100)}%) of its tail remained in the bed. `+
              `Lengthen the final elution step by 2–3 column volumes.` });
      }
    }
  }

  /* A UV monitor is linear to about 2 AU. Past that the apex flattens and the
     area is under-reported by the clipped Gaussian cap integral rather than by
     the peak-height ratio. */
  {
    const mm = (sys.uvPath||2)/10;
    const baseAtV = v => {
      const u = parcelAt(v, 1), sg = segAt(segs, u), fb = mix(u)/100;
      const sbD = sampleBufSeen(v);
      const Ad = sbD || bufById(sg.inletA), Bd = sbD || bufById(sg.inletB);
      const aa = bufAbsAt(Ad, uvWave), ab = bufAbsAt(Bd, uvWave);
      return (aa + (ab - aa)*fb)*1000*mm + (riOf(Ad, sg.inletA) + (riOf(Bd, sg.inletB) - riOf(Ad, sg.inletA))*fb) - 12*((Ad.salt + (Bd.salt - Ad.salt)*fb) - Ad.salt);
    };
    let worstTotal = 0, worstLossPct = 0;
    for(const q of peaks.concat(lost)){
      const h = (q.drawMass??q.mass)/(((q.lead??q.sigma)+q.sigma*q.tail)/2*Math.sqrt(2*Math.PI))*q.ext*1000*mm;
      const b0 = baseAtV(q.centerV);
      const tot = b0 + h;
      if(tot > UV_LINEAR && h > 0){
        const ceil = Math.max(0, UV_LINEAR - b0);
        let loss = 1;
        if(ceil > 0 && ceil < h){
          const u = Math.sqrt(Math.log(h/ceil));
          loss = erf(u) - 2*(ceil/h)*u/Math.sqrt(Math.PI);
        }
        if(tot > worstTotal){ worstTotal = tot; worstLossPct = Math.max(1, Math.round(100*loss)); }
      }
    }
    for(const pl of plateaus){
      const h = pl.mass/Math.max(pl.area,1e-9)*pl.ext*1000*mm;
      const b0 = baseAtV((pl.v0+pl.v1)/2);
      const tot = b0 + h;
      if(tot > UV_LINEAR && h > 0){
        const ceil = Math.max(0, UV_LINEAR - b0);
        const loss = 1 - clamp(ceil/h, 0, 1);
        if(tot > worstTotal){ worstTotal = tot; worstLossPct = Math.max(1, Math.round(100*loss)); }
      }
    }
    if(worstTotal > UV_LINEAR) faults.push({ k:'uvrange', sev:'warn',
      msg:`The tallest peak would reach about ${Math.round(worstTotal)} mAU. A UV monitor is linear to roughly ${UV_LINEAR} mAU, so the apex on the trace is flat and its area is too small by about ${worstLossPct}%. Load less, or fit a shorter path length flow cell than the ${sys.uvPath||2} mm one.` });
  }

  /* A wash held above what a band needs is a step elution however the phase
     is labelled, and the engine treats it as one. Nothing else in the run says
     so, so a student who wrote "wash" and collected the product in the wash
     fractions would see a clean single peak and no comment. */
  {
    const inWash = peaks.filter(q=>{ const sg = segAt(segs,parcelAt(q.centerV,1));
      return sg && (sg.type==='wash'||sg.type==='equil') && q.mass>1e-3; });
    if(inWash.length){
      const sg = segAt(segs,parcelAt(inWash[0].centerV,1));
      faults.push({ k:'washpeak', sev:'warn',
        msg:`${inWash.map(q=>`${q.name} (${q.mass.toFixed(2)} mg)`).join(', ')} came off during `+
            `${sg.label||'the wash'} at about ${inWash[0].centerV.toFixed(1)} mL, before the elution `+
            `started. A wash held above what the band needs is a step elution whatever the phase is `+
            `called, so the product is in the wash fractions. Lower the wash, or make the phase a step `+
            `and collect it.` });
    }
  }

  /* -- sample the curves -- */
  const step = Math.max(tech==='SEC' && col.cv < 10 ? 0.002 : 0.01, total/4000);
  const n = Math.ceil(total/step)+1;
  // Plan the method once. Only observations acquired by the clock enter the arrays.
  const V=[], UV=[], CO=[], PB=[], PR=[], TM=[], FL=[], tube=[];
  // Physical volume advances during Hold. Method position only advances in Run.
  let extra=0;
  const displayed=segs.map(s=>({...s})),holds=[];
  // Protein that has started to leave the column keeps moving while the method is held. A size
  // exclusion peak starts at injection, any other peak at the foot of its leading edge.
  const onset=pk=>tech==='SEC'&&injSeg?injectionVolume
    :pk.moveFrom!=null?pk.moveFrom:Math.max(pk.centerV-4*pk.sigma,pk.from??-Infinity);
  // Volume held before a manual %B command does not move a peak that the command creates.
  const moved=pk=>heldFrom(onset(pk))-(pk.skip||0);
  const heldFrom=from=>holds.reduce((sum,h)=>sum+(h.at>=from?h.size:0),0);
  const heldBefore=from=>holds.reduce((sum,h)=>sum+(h.at<from?h.size:0),0);
  function due(i,held=false){
    if(!i)return 0;
    const prev=(i-1-extra)*step;
    return TM[i-1]+(held?step:Math.min(step,total-prev))/setting('flow',prev,flow);
  }
  const path = (sys.uvPath||2)/10;   /* cm */
  let condLag = null, uvLag = null, maxP = 0, alarmV = null;
  const tau = 0.35*Math.max(col.cv*0.08, 0.4);

  function acquire(held=false){
    const i=V.length;
    if(i-extra>=n)return;
    TM[i]=due(i,held);
    if(held){
      const prev=V[i-1];
      if(!this.holding)holds.push({at:(i-1-extra)*step,size:0});
      holds.at(-1).size+=step;
      for(const part of displayed){
        if(part.v0>prev)part.v0+=step;
        if(part.v1>prev)part.v1+=step;
      }
      extra++;this.count++;this.totalVolume=total+extra*step;
      const injDisp=displayed.find(p=>p.injection);
      this.injectionVolume=injDisp?.v0||0;
      if(injDisp)this.injectionMid=+(injDisp.v0+(+injDisp.application?.sampleVol||0)/2).toFixed(4);
      refreshTubes(this.totalVolume);
    }else if(this.holding)refreshTubes(this.totalVolume);
    this.holding=held;
    const v=Math.min(total,(i-extra)*step),rate=setting('flow',v,flow);
    V[i]=v+extra*step;FL[i]=rate;this.position=v;
    const s=segAt(segs,v), b=mix(v)/100;
    const sb = sampleBufAt(v);
    const A = sb || bufById(s.inletA), B = sb || bufById(s.inletB);
    const vDet = tech==='SEC' ? v : Math.max(0, v - vm);
    const sDet = tech==='SEC' ? s : segAt(segs, vDet);
    const bDet = tech==='SEC' ? b : mix(vDet)/100;
    const sbDet = sampleBufSeen(v);
    const Ad = sbDet || bufById(sDet.inletA), Bd = sbDet || bufById(sDet.inletB);
    PB[i] = bDet*100;

    /* conductivity, with mixer and post-column mobile-phase holdup lag.
       Ad, Bd and bDet are what the post-column cell sees; A, B and b are at the inlet. */
    const condTarget = condReading(sbDet ? sbDet.cond : condMix(Ad,Bd,bDet), plan.settings.temp, plan.settings.condComp);
    condLag = condLag==null ? condTarget : condLag + (condTarget-condLag)*Math.min(1, step/tau);
    CO[i] = condLag + 0.03*gauss(rand);

    /* pressure */
    const va = +A.visc||1.02, vb = +B.visc||1.02;  /* a buffer written without one is water-like */
    /* While the sample is going on it is the sample that is in the bed, and a
       concentrated protein solution is thicker than the buffer it is in. */
    const visc = Math.max(va + (vb - va)*b, inLoad(v) ? sampleVisc(sample) : 0)*tempViscFactor(tempC);
    const p = pressurePerFlow(col,visc,fouling)*rate + 0.004*gauss(rand);
    PR[i] = Math.max(0,p); if(p>maxP) maxP=p;
    if(alarmV==null && p>limit) alarmV = v;

    /* UV baseline: buffer absorbance, refractive index artefacts, salt drift */
    const aa = bufAbsAt(Ad, uvWave), ab = bufAbsAt(Bd, uvWave);   /* a buffer written without one is clear */
    const bufA = (aa + (ab-aa)*bDet) * 1000 * path;
    const riA = riOf(Ad, sDet.inletA), riB = riOf(Bd, sDet.inletB);
    const ri = riA + (riB-riA)*bDet;
    const saltDrift = -12 * ((Ad.salt + (Bd.salt-Ad.salt)*bDet) - Ad.salt);
    let base = bufA + ri + saltDrift;
    uvLag = uvLag==null ? base : uvLag + (base-uvLag)*Math.min(1, step/(tau*1.6));

    /* peaks */
    let sig = 0;
    for(const pk of peaks.concat(lost)){
      const d = v + (holds.length?moved(pk):0) - pk.centerV;
      if(Math.abs(d) > 7*pk.sigma*pk.tail) continue;
      const lead = pk.lead ?? pk.sigma, sg = d>0 ? pk.sigma*pk.tail : lead;
      const cpeak = (pk.drawMass??pk.mass)/((lead+pk.sigma*pk.tail)/2*Math.sqrt(2*Math.PI));
      sig += cpeak*Math.exp(-(d*d)/(2*sg*sg)) * pk.ext * 1000 * path;
    }
    for(const pl of plateaus){
      const at = v + (holds.length?heldFrom(injectionVolume):0);
      if(at<pl.v0-0.6*col.cv || at>pl.v1+3.5*col.cv) continue;
      sig += pl.mass/Math.max(pl.area,1e-9)*plateauShape(at,pl.v0,pl.v1)*pl.ext*1000*path;
    }
    /* The cell cannot report more than it can see: past its linear range the
       apex is flat, which is what makes the area of an overloaded peak too
       small. The run says so in the `uvrange` fault. */
    UV[i] = Math.min(uvLag + sig, UV_LINEAR) + 0.45*gauss(rand) - (this.uvZero||0);
    // A synthetic detector pulse independent of sample chemistry.
    for(const origin of this.pulses||[]){
      const z=(V[i]-origin)/step;
      if(z<=48)UV[i]+=80*Math.exp(-0.5*((z-22)/5)**2)
    }
  }
  function override(k,value,extra){
    const v=this.position;
    const next=k==='pctb'?segs.find(p=>p.v0>v&&(p.cip||p.storage)):null;
    commands.push({k,value,v,physical:V.at(-1),until:next?.v0,...extra});
    if(k==='pctb')this.bRelease=next?.phaseId;
    if(k==='flow') this.flow=value;
    if(method.manual&&(k==='inletA'||k==='inletB'))segs[0][k]=displayed[0][k]=value;
    if(k==='pctb'&&!method.manual){
      // A peak already leaving the column finishes as it began. Any remaining bound share of the same species still responds.
      const leaving=peaks.filter(p=>v+moved(p)>=onset(p)),again=simulate(opts);
      const leftBySrc=new Map();
      for(const q of leaving) leftBySrc.set(q.src,(leftBySrc.get(q.src)||0)+q.mass);
      const later=[];
      const bySrc=new Map();
      for(const p of again.peaks){ if(!bySrc.has(p.src))bySrc.set(p.src,[]); bySrc.get(p.src).push(p); }
      for(const [src,list] of bySrc){
        const already=leftBySrc.get(src)||0;
        if(!(already>1e-9)){ later.push(...list); continue; }
        const totalAgain=list.reduce((a,p)=>a+p.mass,0);
        const rem=totalAgain-already;
        if(!(rem>1e-6)) continue;
        const post=list.filter(p=>p.centerV>v || v+moved(p)<onset(p));
        const use=post.length?post:[list.at(-1)];
        const useSum=use.reduce((a,p)=>a+p.mass,0);
        for(const p of use) later.push({...p, mass:useSum>0 ? p.mass*(rem/useSum) : rem/use.length});
      }
      for(const p of later)if(p.from<=v+Math.max(0.01,total/3000)){
        if(p.moveFrom!=null)p.moveFrom=Math.min(p.moveFrom,v);
        p.from=v;p.skip=heldFrom(onset(p))}
      // Before injection the change can decide what binds at all; after injection it can strand or release bound species.
      if(injSeg&&v<injSeg.v0){
        plateaus.splice(0,plateaus.length,...again.plateaus);
        lost.splice(0,lost.length,...again.lost);
        Object.assign(this,{bound:again.bound,through:again.through,onColumn:again.onColumn,faults:again.faults,parameters:again.parameters});
      } else {
        this.onColumn.splice(0,this.onColumn.length,...again.onColumn);
        this.bound.splice(0,this.bound.length,...again.bound);
        this.faults.splice(0,this.faults.length,...again.faults);
        Object.assign(this.parameters,again.parameters);
      }
      peaks.splice(0,peaks.length,...leaving,...later);
      peaks.sort((a,b)=>a.centerV-b.centerV);
      refreshTubes(this.totalVolume)
    }
    if(k==='frac')refreshTubes(this.totalVolume);
    const seg=segAt(segs,v), b=mix(v)/100;
    const aBuf=bufById(seg.inletA), bBuf=bufById(seg.inletB);
    this.pendingB=b*100;
    if(k!=='frac') this.pendingPressure=this.flow*pressurePerFlow(col,
      ((+aBuf.visc||1.02)+((+bBuf.visc||1.02)-(+aBuf.visc||1.02))*b)*tempViscFactor(tempC),fouling);
  }

  /* -- fractions -- */
  const fracStart = opts.fractionStart!=null ? opts.fractionStart
        : (injSeg ? (injSeg.collectFT ? injSeg.v0 : injSeg.v1) : 0);
  const fractions = [];
  const slots=sys.collector===false?[]:sys.fracSlots||['1.A'];
  const collection = collectionPlan(segs,fracStart,total);
  const { shut, collectEnd } = collection;
  const fracSize = opts.fractionSize || defaultFraction(collection.span, slots.length*12, tech);
  let fi = 0;
  function collect(from,to){
    /* Counted off the start of the window: adding a size such as 0.2 mL a hundred times leaves a
       sliver of a tube at the end, which would take a collector position of its own. */
    const n=Math.ceil((to-from)/fracSize-1e-9);
    for(let k=0; k<n && fi<slots.length*12; k++){
      const v=from+k*fracSize,slot=slots[Math.floor(fi/12)];
      fractions.push({id:slot+'.'+(fi%12+1),v0:v,v1:Math.min(v+fracSize,to),i:fi++});
    }
  }
  function physical(v){return v+holds.reduce((sum,h)=>sum+(h.at<v?h.size:0),0)}
  /* ---------- what is in each tube ----------
     A fraction is a volume window, so what it holds is the part of each band
     that left the column inside that window. Evaluation integrates the trace
     and so answers this from the ultraviolet signal, with a baseline and a
     detection limit; these are the masses the trace was drawn from, which is
     what a pooling exercise is marked against.
     The peak is the asymmetric Gaussian the trace is drawn with: its leading
     half carries lead/(lead+tail) of the mass and its tail the rest. */
  const apexOf = pk => pk.centerV + heldBefore(onset(pk)) + (pk.skip||0);
  function peakMassIn(pk,a,b){
    const c = apexOf(pk), lead = pk.lead ?? pk.sigma, back = pk.sigma*(pk.tail ?? 1);
    const f = lead/(lead+back);
    const left = x => x<=c ? f*2*normCdf(x-c,lead) : f + (1-f)*2*(normCdf(x-c,back)-0.5);
    return (pk.drawMass??pk.mass)*Math.max(0, left(b)-left(a));
  }
  function plateauMassIn(pl,a,b){
    const d = physical(pl.v0) - pl.v0, h = col.cv/400;
    const from = Math.max(a, pl.v0+d-0.6*col.cv), to = Math.min(b, pl.v1+d+3.5*col.cv);
    let acc = 0;
    for(let v=from+h/2; v<to; v+=h) acc += plateauShape(v-d,pl.v0,pl.v1)*h;
    return pl.mass*acc/Math.max(pl.area,1e-9);
  }
  function fillFractions(){
    for(const f of fractions){
      const by = new Map();
      const add = (id,name,mass,extra) => { if(!(mass>1e-6)) return;
        const row = by.get(id) || (by.set(id,{ id, name, mass:0, ...extra }), by.get(id));
        row.mass += mass; };
      for(const pk of peaks) add(pk.src, pk.name, peakMassIn(pk,f.v0,f.v1),
                                 pk.marker ? { marker:true } : {});
      for(const pk of lost) add(pk.src, pk.name, peakMassIn(pk,f.v0,f.v1), { lostInWash:true });
      for(const pl of plateaus) for(const c of (pl.comps||[]))
        add(c.id, c.name, plateauMassIn(pl,f.v0,f.v1)*c.share, { unbound:true });
      const comps = [...by.values()].map(r=>({ ...r, mass:+r.mass.toFixed(5) }))
                     .sort((x,y)=>y.mass-x.mass);
      f.comps = comps;
      f.mass = +comps.filter(c=>!c.marker).reduce((a,c)=>a+c.mass,0).toFixed(5);
    }
  }
  let collectorShort=false;
  function refreshTubes(end){
    fractions.length=fi=0;
    let start=null;
    const byHand=commands.filter(c=>c.k==='frac'),opens=physical(fracStart);
    const stops=physical(Math.min(collectEnd,end));
    const programmed=[{physical:opens,value:true,plan:true},
        ...shut.flatMap(s=>[{physical:physical(s.v0),value:false,plan:true},
          ...(s.v1<collectEnd-1e-9?[{physical:physical(Math.min(s.v1,end)),value:true,plan:true}]:[])]),
        ...(stops>opens?[{physical:stops,value:false,plan:true}]:[])];
    /* A hand 'off' is not undone by the method: the programmed restart after it is dropped. Every
       other programmed event stands, so cleaning and storage solution still goes to waste and
       collection still ends where the method ends it. */
    const handBefore=pos=>{const c=byHand.filter(x=>(x.physical??x.v)<=pos).at(-1);return c?c.value:null};
    const changes=[...programmed.filter(e=>!(e.value&&handBefore(e.physical)===false)),...byHand];
    changes.sort((a,b)=>(a.physical??a.v)-(b.physical??b.v));
    for(const cmd of changes){
      const pos=cmd.physical??cmd.v;
      if(cmd.value){if(start===null||pos<start)start=pos}
      else{if(start!==null)collect(start,pos);start=null}
    }
    if(start!==null)collect(start,end);
    collectorShort = !!slots.length && fractions.length===slots.length*12
      && fractions.at(-1).v1 < physical(Math.min(collectEnd,end))-1e-6;
    fillFractions();
  }
  refreshTubes(total);
  if(slots.length && fractions.length===slots.length*12 && fractions.at(-1).v1 < collectEnd-1e-6)
    faults.push({ k:'tubes', sev:'warn',
      msg:`The collector has ${slots.length*12} positions. At ${fracSize} mL each it is full at ${fractions.at(-1).v1.toFixed(1)} mL, before collection ends at ${collectEnd.toFixed(1)} mL. Later protein goes to waste. Use a larger fraction size.` });

  /* Every property the curves were built from, kept with the result. The later simulation stages
     recalculate from this snapshot, which results saved without it cannot offer. */
  /* The eluent this run's gradient starts and ends at, which is what the
     Yamamoto figure in the snapshot below is computed over. */
  const yamGrad = segs.find(s=>s.gradient) || segs.filter(s=>!s.cip&&!s.storage).at(-1);
  const yamE0 = yamGrad ? eluentAt(yamGrad.v0) : 0;
  const yamSpan = yamGrad ? Math.abs(eluentAt(yamGrad.v1) - yamE0) : 0;

  const parameters = { version:1, technique:tech, seed:opts.seed||12345, flow, uvPath:sys.uvPath||2, uvWave,
    fouling, pressureLimit:limit, predictedPressure:predPressure,
    flowAtRating:+flowAtRating(col,predAt?predAt.visc:1.05,fouling).toFixed(2),
    column:(({id,name,technique,cv,bed,diam,plates,capacity,presPerFlow,maxFlow,maxPressure,
              v0frac,vtfrac,exclusion,permeation,ligand})=>
      ({id,name,technique,cv,bed,diam,plates,capacity,presPerFlow,maxFlow,maxPressure,
        v0frac,vtfrac,exclusion,permeation,ligand,
        ...(technique==='SEC' ? { v0:+((v0frac||0.33)*cv).toFixed(3),
                                  vt:+((vtfrac||0.95)*cv).toFixed(3) } : {}) }))(col),
    buffers:[...new Set(segs.flatMap(s=>[s.inletA,s.inletB]))].map(id=>{
      const b=bufById(id); return {id:b.id,name:b.name,salt:b.salt,imid:b.imid,pH:b.pH,visc:b.visc,a280:b.a280,cond:b.cond,ri:riOf(b,id)}; }),
    proteins: tech==='SEC' ? secRows :
      [...bound.map(c=>({...c,binds:true})),
       ...onColumn.map(c=>({...c,binds:true,retained:true,r:retentionFor(c.p,tech,col,loadPH)})),
       ...through.map(c=>({...c,binds:false}))]
      .reduce((rows,c)=>{ /* a species can be on both lists: part of it bound, part did not (or part remained on column) */
        const prevRet=c.retained&&rows.find(x=>x.p.id===c.p.id&&x.binds);
        if(prevRet){ prevRet.mass+=c.mass; prevRet.tailOnColumn=+(+(prevRet.tailOnColumn||0)+c.mass).toFixed(4); return rows; }
        const bound=!c.binds&&rows.find(x=>x.p.id===c.p.id);
        if(bound){ if(c.why==='breakthrough')bound.brokeThrough=(bound.brokeThrough||0)+ +c.mass.toFixed(4);
                   else if(c.why==='washloss'){ bound.lostInWash=true; bound.leftAt=+(+c.at).toFixed(3);
                     bound.lostMass=(bound.lostMass||0)+ +c.mass.toFixed(4);
                     bound.lostCrit=+modulatorAt(c.at).toFixed(4); }
                   else bound.stayedFree=(bound.stayedFree||0)+ +c.mass.toFixed(4); }
        else rows.push(c);
        return rows; },[])
      .map(c=>({ ...(c.retained?{retained:true}:{}), ...(c.brokeThrough?{brokeThrough:+c.brokeThrough.toFixed(4)}:{}),
                 ...(c.lostInWash?{lostInWash:true, leftAt:c.leftAt, lostMass:+c.lostMass.toFixed(4), lostCrit:c.lostCrit}:{}),
                 ...(c.stayedFree?{stayedFree:+c.stayedFree.toFixed(4)}:{}), id:c.p.id, name:c.p.name, mw:c.p.mw, pI:c.p.pI, ext:c.p.ext, tag:c.p.tag||null,
                 kind:protClass(c.p), applied:+(c.conc*(sample?.volume||0)).toFixed(4),
                 loaded:+c.mass.toFixed(4), binds:c.binds,
                 charge:c.r&&c.r.charge!=null?+c.r.charge.toFixed(1):null,
                 z:c.r?+c.r.z.toFixed(2):null,
                 /* the same hold read the way a paper reports it */
                 zYam:c.r&&c.r.z>0&&c.r.ec>0?yamamotoZ(c.r.ec,c.r.z,vm,yamE0,yamSpan,col.cv):null,
                 /* `needs` is an isocratic figure: the eluent at which this
                    protein creeps one column volume per column volume, k' of 1.
                    A gradient takes a band off below it, because the band has
                    been creeping all the way up the gradient and leaves while it
                    is still held.  How far below is set by the characteristic
                    charge: an exchanger's z of 4 to 8 makes the hold fall away
                    steeply and the peak lands within a few per cent of `needs`,
                    while a metal column's z near 3 is shallow enough that the
                    band is gone by about half of it.  Neither figure is wrong,
                    but a student sizing a wash wants the second one too, so
                    `needsGrad` runs this build's own migration forward from the
                    start of the elution and reports the eluent at which a band
                    sitting at the head of the bed would come off. */
                 needs:c.r&&c.r.z>0&&c.r.ec>0?+(c.r.ec*Math.pow(PHASE_RATIO,1/c.r.z)).toFixed(4):null,
                 needsGrad:tech!=='SEC'&&c.r&&c.r.z>0&&c.r.ec>0&&elutionStart<total
                   ?(()=>{ const m=migrate(c.p,elutionStart,1,0);
                           return m&&m.v!=null?+eluentAt(m.v,1).toFixed(4):null; })():null,
                 ...(c.r&&c.r.patch?{patch:true}:{}),
                 /* A band the wash took off did bind: it is reported where it
                    came off, not as a blank row, so the student can see that it
                    was held and then lost rather than never held at all. */
                 ...(c.why==='washloss'?{lostInWash:true, leftAt:+(+c.at).toFixed(3)}:{}),
                 crit:c.hit&&c.hit.v!=null?+eluentAt(c.hit.v,1).toFixed(4):
                      (c.why==='washloss'&&c.at!=null?+eluentAt(c.at,1).toFixed(4):null),
                 critSalt:c.hit&&c.hit.v!=null?+modulatorAt(c.hit.v,1).toFixed(4):
                      (c.why==='washloss'&&c.at!=null?+modulatorAt(c.at,1).toFixed(4):null) })),
    model:{ name:'stoichiometric displacement with a migrating band', vm:+vm.toFixed(3),
            dispersion:disp, temperature:tempC, condComp:clamp(+plan.settings.condComp||0,0,COND_COMP_MAX), condRefT:COND_REF_T,
            residence:+residence.toFixed(2), dbc:+dbc.toFixed(3),
            /* The milligrams this column holds in this run, fouling included,
               which is the figure the capacity and load faults quote. `dbc` is
               only the flow's share of it. */
            capacityMg:+cap.toFixed(2) } };

  return { methodName:method.name, column:col, system:sys, parameters,
    /* `injectionVolume` is where the sample starts going on. A published
       elution volume is measured from the middle of the injection, which is
       where the middle of the band enters the bed: on a size exclusion run the
       apex is drawn there, so this is the figure to subtract from it. The
       per-protein snapshot's `ve` already answers the same question. */
    injectionMid:+(injectionVolume+(injSeg?(+injSeg.application?.sampleVol||0):0)/2).toFixed(4),
    sampleName:sample?.name,segs:displayed,flow,totalVolume:total,injectionVolume,step,physical,apex:pk=>pk.centerV+heldBefore(onset(pk))+(pk.skip||0),position:0,planned:total,
    tube, curves:{ V,UV,CO,PB,PR,TM,FL }, peaks, plateaus, lost, fractions, fracSize,
    faults, pressureLimit:limit, acquire, due, override, count:n,
    /* null when the run finishes. Otherwise the volume at which the pressure
       alarm pauses it, so a caller that never plays the trace knows that the
       peaks past this point were never collected. */
    haltAt,
    get collectorShort(){return collectorShort},
    bound:bound.map(b=>({name:b.p.name,mass:b.mass,crit:b.hit&&b.hit.v!=null?+eluentAt(b.hit.v,1).toFixed(4):null,
      z:b.r?+b.r.z.toFixed(2):null,charge:b.r&&b.r.charge!=null?+b.r.charge.toFixed(1):null})),
    /* Resolution between each neighbouring pair of peaks, the way a column is
       judged: the distance between the centres over the sum of the widths. */
    resolutions:(()=>{ const q=peaks.filter(x=>!x.marker).sort((a,b)=>a.centerV-b.centerV);
      return q.slice(1).map((b,i)=>({ from:q[i].name, to:b.name,
        /* two shares of one band are not two species: the figure is how far
           apart the method put them, which is what `split` says. */
        ...(q[i].src===b.src?{split:true}:{}),
        rs:+(Math.abs(b.centerV-q[i].centerV)/(2*(q[i].sigma+b.sigma))).toFixed(2) })); })(),
    onColumn:onColumn.map(c=>({name:c.p.name,mass:c.mass})),
    through:through.map(c=>({id:c.p.id,name:c.p.name,mass:c.mass,why:c.why||null,
      centerV:c.centerV??null,sigma:c.sigma??null,v0:c.v0??null,v1:c.v1??null})),
    uvPath:sys.uvPath||2, uvWave, seed:opts.seed||12345, created:nowStamp() };
}

