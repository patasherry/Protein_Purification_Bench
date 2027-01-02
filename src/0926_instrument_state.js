/* ---------- instrument: state ---------- */

/* ================================================================= STATE == */
const DB_KEY='ppb-instrument.v1';
const MAX_SAVED_RESULTS=20, MAX_DB_BYTES=3500000;
let evictedResults=0;
const DEFAULT_DB = () => ({
  users:[ { id:'admin', name:'Lab administrator', role:'Administrator' },
          { id:'student', name:'Student', role:'Operator' } ],
  currentUser:'student',
  systems: SYSTEM_LIBRARY.map(s=>({ ...s })),
  columns: COLUMN_LIBRARY.map(c=>({ ...c, fouling:1.0, runs:0, volumeMl:0, lastCIP:null })),
  proteins: PROTEIN_LIBRARY.map(p=>structuredClone(p)),
  buffers:BUFFER_LIBRARY.map(b=>structuredClone(b)),
  samples:[],
  activeSystem:'research25',
  activeColumn:'ni1',
  methods:[],
  results:[],
  settings:{ speed:60, teaching:true, fractionSize:null },
  events:[], queue:[]
});
let DB = null;
const UNREAD_KEY=DB_KEY+'.unread';
let saveBlocked=false;
/* Saved work that fails the checks is moved to its own key, never overwritten, so it can be downloaded. */
function setAside(raw){
  try{
    const old=localStorage.getItem(UNREAD_KEY),key=old&&old!==raw?UNREAD_KEY+'.'+Date.now():UNREAD_KEY;
    localStorage.removeItem(DB_KEY);
    try{ localStorage.setItem(key,raw); }catch(e){ localStorage.setItem(DB_KEY,raw); saveBlocked=true; }
  }catch(e){ saveBlocked=true; }
}
const unreadKeys=()=>{ try{ return Object.keys(localStorage).filter(k=>k.startsWith(UNREAD_KEY)); }catch(e){ return []; } };
function downloadUnread(){
  for(const k of unreadKeys()) download(k+'.json','application/json',localStorage.getItem(k));
  if(saveBlocked) download(DB_KEY+'.json','application/json',localStorage.getItem(DB_KEY)||'');
}
function unreadNotice(){
  pb$('#unreadNotice')?.remove();
  const box=el('div',{id:'unreadNotice',role:'alert'},
    el('span',{},'Saved work in this browser could not be read, so the bench opened with its default methods. The unread data was kept. '),
    el('button',{class:'i-btn sm',onclick:downloadUnread},'Download it'),
    el('button',{class:'i-btn sm',onclick:()=>box.remove()},'Close'));
  pb$('#instrument').append(box);
}
function loadDB(){
  let raw=null;
  try{ raw=localStorage.getItem(DB_KEY); }catch(e){}
  if(raw){
    try{
      const saved=JSON.parse(raw),blank=DEFAULT_DB();
      if(!saved||typeof saved!=='object'||Array.isArray(saved)) throw Error('Not a database.');
      for(const k in blank) if(!(k in saved)) saved[k]=blank[k];
      DB=validateBackup(saved); storedRaw=raw; return;
    }catch(e){ setAside(raw); unreadNotice(); }
  } else {
    let oldRaw=null;
    try{ oldRaw=localStorage.getItem('cpb.v150'); }catch(e){}
    if(oldRaw){
      try{
        const saved=JSON.parse(oldRaw),blank=DEFAULT_DB();
        if(!saved||typeof saved!=='object'||Array.isArray(saved)) throw Error('Not a database.');
        for(const k in blank) if(!(k in saved)) saved[k]=blank[k];
        DB=validateBackup(saved); saveDB(); return;
      }catch(e){}
    }
  }
  freshDB();
}
function freshDB(){
  evictedResults=0;
  DB = DEFAULT_DB();
  ['imac','aiex','sec'].forEach(k=>{
    const col = k==='imac'?'ni1':k==='aiex'?'q6':'secwide';
    const m = defaultMethod(k,'research25',col); DB.methods.push(m);
  });
  saveDB();
}
/* Two tabs can hold the same database. Before a save, and when another tab saves, whatever the other
   tab changed since the last shared copy is brought in, so neither tab erases the other's work. */
let storedRaw=null;
function mergeStored(raw){
  const mineBefore=JSON.parse(JSON.stringify(DB));
  try{
    if(!mergeInto(raw))return false;
    validateBackup(JSON.parse(JSON.stringify(DB)));
  }catch(e){ DB=mineBefore; return false; }
  storedRaw=raw;
  return true;
}
function mergeInto(raw){
  let theirs,base;
  try{ theirs=validateBackup(JSON.parse(raw)); base=storedRaw?JSON.parse(storedRaw):{}; }catch(e){ return false; }
  const text=x=>JSON.stringify(x),copy=(to,from)=>{ for(const k in to)if(!(k in from))delete to[k]; Object.assign(to,from); };
  for(const key of ['results','methods','systems','users','proteins','columns','buffers','samples']){
    const was=new Map((base[key]||[]).map(x=>[x.id,x])),mine=DB[key]||[],here=new Map(mine.map(x=>[x.id,x])),out=[];
    for(const x of theirs[key]||[]){
      const old=was.get(x.id),own=here.get(x.id);
      /* Absent here but present in the shared copy means this tab deleted it, whatever the other
         tab did to it since. Only a record the shared copy never had is new. */
      if(!own){ if(!old)out.push(x); continue; }
      const changed=!old||text(own)!==text(old),other=!old||text(x)!==text(old);
      if(key==='columns'&&old&&changed&&other){
        for(const k of ['runs','volumeMl'])own[k]=(x[k]||0)+(own[k]||0)-(old[k]||0);
        if((x.lastCIP||'')>(own.lastCIP||''))own.lastCIP=x.lastCIP;
        own.fouling=clamp((x.fouling||1)+(own.fouling||1)-(old.fouling||1),1,3);
      }else if(key==='methods'&&changed&&other&&text(own)!==text(x)){
        out.push({...x,id:pbUid(),name:x.name+' (other tab '+pbUid().slice(0,3)+')'});
      }else if(!changed)copy(own,x);
      out.push(own);
    }
    const there=new Set((theirs[key]||[]).map(x=>x.id)),kept=mine.filter(x=>!there.has(x.id)&&(!was.has(x.id)||text(was.get(x.id))!==text(x)));
    DB[key]=key==='results'?[...kept,...out].sort((a,b)=>a.created<b.created?1:a.created>b.created?-1:0):[...out,...kept];
  }
  /* A system or column that a method still needs is kept even if the other tab removed it. */
  for(const [key,field] of [['systems','system'],['columns','column']])for(const m of DB.methods)
    if(!DB[key].some(x=>x.id===m[field])){ const x=[...(base[key]||[]),...theirs[key]].find(x=>x.id===m[field]); if(x)DB[key].push({...x,enabled:true}); }
  const seen=new Set(),logged=new Set((base.events||[]).map(text));   /* events cleared by the other tab stay cleared */
  DB.events=[...(DB.events||[]).filter(e=>!logged.has(text(e))),...(theirs.events||[])].filter(e=>{ const k=text(e); return !seen.has(k)&&seen.add(k); }).sort((a,b)=>a.at<b.at?1:a.at>b.at?-1:0).slice(0,500);
  for(const key of ['settings','queue','library','activeSystem','activeColumn'])if(text(DB[key])===text(base[key]))DB[key]=theirs[key];
  /* Two tabs that each disable a different record must not leave the bench with no administrator,
     no active system, or two records of one name. */
  for(const key of ['users','systems','proteins','buffers','samples','methods','results']){
    const seenName=new Set(),where=x=>key==='methods'?(x.folder||'Methods').toLowerCase()+'/'
      :key==='results'?(x.folder||'Results').toLowerCase()+'/':'';
    for(const x of DB[key]||[]){
      if(seenName.has(where(x)+(x.name||'').toLowerCase()))x.name=x.name+' (other tab '+String(x.id).slice(0,3)+')';
      seenName.add(where(x)+(x.name||'').toLowerCase());
    }
  }
  if(!DB.users.some(u=>u.role==='Administrator'&&u.enabled!==false)){
    const u=DB.users.find(u=>u.role==='Administrator'&&(base.users||[]).some(o=>o.id===u.id&&o.enabled!==false))
          ||DB.users.find(u=>u.role==='Administrator');
    if(u)u.enabled=true;
  }
  const live=DB.systems.find(x=>x.enabled!==false)||DB.systems.find(x=>x.id===DB.activeSystem)||DB.systems[0];
  if(live&&live.enabled===false)live.enabled=true;
  if(!DB.users.some(u=>u.id===DB.currentUser&&u.enabled!==false))
    DB.currentUser=(DB.users.find(u=>u.id===theirs.currentUser&&u.enabled!==false)||DB.users.find(u=>u.enabled!==false)||DB.users[0])?.id;
  if(!DB.systems.some(x=>x.id===DB.activeSystem&&x.enabled!==false))DB.activeSystem=DB.systems.find(x=>x.enabled!==false)?.id;
  DB.queue=(DB.queue||[]).filter(id=>DB.methods.some(m=>m.id===id));
  return true;
}
function showMerged(){
  if(pb$('dialog[open]'))return setTimeout(showMerged,500);
  renderAdmin();syncMethods();pb$('#whoName').textContent=curUser().name;pb$('#whoRole').textContent=curUser().role;
  if(MED.draft){ const m=DB.methods.find(x=>x.id===MED.draft.id);
    if(m&&!dirty()&&JSON.stringify(m)!==MED.base)openMethod(m);
    else{ renderMethod();
      /* Only warn about a method the student themselves opened or changed, not the draft the
         program opened for itself at startup. */
      if(!m&&(dirty()||MED.touched))saveWarning('The method open in the editor was deleted in another tab. Saving it now creates it again, as a new method.');
      else if(!m&&DB.methods.length){openMethod(DB.methods[0]);MED.touched=false} } }
}
function instrumentStorageSync(e){
  if(MODE!=='instrument')return;
  if(e.key!==DB_KEY||!e.newValue||!DB||saveBlocked||e.newValue===storedRaw)return;
  if(mergeStored(e.newValue)){ showMerged(); status('Updated with changes saved in another tab.'); }
  else saveWarning('Another tab saved changes that cannot be combined with this tab. Back up the database in Administration, then reload the page.');
}
function saveWarning(text){
  pb$('#saveWarning')?.remove();
  const over=pb$('dialog[open]');
  const box=el('div',{id:'saveWarning',role:'alert',
    style:'position:fixed;bottom:0;left:0;right:0;background:#892226;color:white;padding:8px 12px;z-index:9999;display:flex;gap:10px;align-items:center'},
    el('span',{style:'flex:1'},text));
  box.append(el('button',{class:'i-btn sm',style:'background:#fff;color:#892226;border-color:#fff',
    onclick:()=>{box.remove();pb$('#links button,#modules button')?.focus({preventScroll:true})},
    'aria-label':'Dismiss this warning'},'Dismiss'));
  (over||pb$('#instrument')).append(box);
  if(over){ box.style.position='static';
    /* Closing the dialog must not take the warning with it: the work is still only in memory. */
    over.addEventListener('close',()=>{if(!box.dataset.gone){box.style.position='fixed';pb$('#instrument').append(box)}},{once:true});
  }
}
/* Two runs started in the same second, or one recording replayed twice, must not propose a name
   the save then refuses. */
function freeName(base,folder){
  const taken=n=>DB.results.some(r=>(r.folder||'Results').toLowerCase()===folder.toLowerCase()&&r.name.toLowerCase()===n.toLowerCase());
  if(!taken(base))return base;
  for(let i=2;i<999;i++)if(!taken(base+' ('+i+')'))return base+' ('+i+')';
  return base+' '+pbUid().slice(0,4);
}
function capResults(keep){
  let dropped=0;
  const dropOldest=()=>{
    for(let i=DB.results.length-1;i>=0;i--){
      if(keep&&(DB.results[i]===keep||DB.results[i].id===keep.id))continue;
      DB.results.splice(i,1); dropped++; return true;
    }
    return false;
  };
  while(DB.results.length>MAX_SAVED_RESULTS&&dropOldest());
  let raw=JSON.stringify(DB);
  while(raw.length>MAX_DB_BYTES&&dropOldest())raw=JSON.stringify(DB);
  if(dropped)evictedResults+=dropped;
  return raw;
}
function saveDB(keep){
  let merged=true;
  try{
    if(saveBlocked)throw Error();
    const now=localStorage.getItem(DB_KEY);
    if(now&&storedRaw&&now!==storedRaw){
      if(mergeStored(now))setTimeout(showMerged,0);
      else{ merged=false; throw Error('merge'); }
    }
    const raw=capResults(keep); localStorage.setItem(DB_KEY,raw); storedRaw=raw; pb$('#saveWarning')?.remove(); return true; }
  catch(e){
    saveWarning(merged?'Changes are in memory only. Back up the database in Administration before closing.'
      :'Saved data changed in another tab and cannot be combined with this tab. Back up the database in Administration, then reload the page.');
    return false;
  }
}
const curUser   = () => DB.users.find(u=>u.id===DB.currentUser) || DB.users[0];
const curSystem = () => DB.systems.find(s=>s.id===DB.activeSystem) || DB.systems[0];
const curColumn = () => DB.columns.find(c=>c.id===DB.activeColumn) || DB.columns[0];
const isAdmin   = () => curUser().role==='Administrator';
/* Patrick's decision, v1.4.0: an Observer may open, edit and replay a method,
   which is what the access table has always said, but may not save one. The
   table says so now, and so does the Save button. */
const canSave   = () => curUser().role!=='Observer';
const channels={
 UV:['UV','mAU','#1768ac'],CO:['Conductivity','mS/cm','#b36b00'],
 PB:['Conc B','%','#238253'],PR:['Pressure','MPa','#922eaa'],
 FL:['Flow','mL/min','#00888d'],PH:['pH','pH','#c14155']
};
const valveModes={manual:'Manual load',load:'Sample pump load',inject:'Inject',direct:'Direct inject',systemWaste:'System pump waste',sampleWaste:'Sample pump waste'};
/* Builds before v1.0.6 used other ids for the stock columns, systems, buffers and
   samples. They are listed here by checksum so older backups and method files still load. */
const EARLIER_IDS={4285603159:'ni1',4218492683:'ni5',920342154:'q6',1955815713:'secwide',1402530802:'secsmall',4144224258:'research25',1109423947:'compact25',3484723372:'nia2',2364532626:'lysate_t1',2168891281:'lysate_t2',1290246924:'t4_pool'};
function currentId(id){
 if(typeof id!=='string')return id;
 let h=2166136261;for(let i=0;i<id.length;i++)h=Math.imul(h^id.charCodeAt(i),16777619)>>>0;
 return Object.hasOwn(EARLIER_IDS,h)?EARLIER_IDS[h]:id
}
const ID_KEYS=new Set(['id','model','system','column','columnId','sampleId','inletA','inletB','activeSystem','activeColumn']);
function upgradeIds(x){
 if(Array.isArray(x)){if(typeof x[0]==='object')x.forEach(upgradeIds);return x}
 if(!x||typeof x!=='object')return x;
 if(typeof x.id==='string'&&x.serial==='SIM-'+x.id.toUpperCase())x.serial='SIM-'+currentId(x.id).toUpperCase();
 for(const k of Object.keys(x)){
  if(ID_KEYS.has(k))x[k]=currentId(x[k]);
  if(k==='access'&&x[k]&&typeof x[k]==='object')x[k]=Object.fromEntries(Object.entries(x[k]).map(([id,right])=>[currentId(id),right]));
  else if(x[k]&&typeof x[k]==='object')upgradeIds(x[k])
 }
 return x
}
/* The first builds, before v0.3.0, used vendor product names for the stock columns and systems. They
   are listed by length and two checksums, and only text the app wrote itself is changed. */
const EARLIER_NAMES=[[15,2203700352,40225920,'Ni affinity 1 mL'],[15,2916332420,752857988,'Ni affinity 5 mL'],[15,645844729,2777337593,'Q exchange 6 mL'],[29,1788136915,985714131,'SEC Wide 10/300'],[29,759151650,4251696162,'SEC Small 5/150'],[12,3196890933,3358633781,'Research 25'],[7,3562989152,770369120,'Compact 25']];
function currentText(text){
 if(typeof text!=='string')return text;
 const sum=(s,h)=>{for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)>>>0;return h};
 for(const [size,first,second,name] of EARLIER_NAMES)
  for(let i=0;i+size<=text.length;i++){
   const part=text.slice(i,i+size);
   if(sum(part,2166136261)===first&&sum(part,40389)===second)text=text.slice(0,i)+name+text.slice(i+size)
  }
 return text
}
function upgradeBackup(db){
 upgradeIds(db);
 const list=x=>Array.isArray(x)?x.filter(y=>y&&typeof y==='object'):[],update=(x,...keys)=>{for(const k of keys)if(x&&typeof x[k]==='string')x[k]=currentText(x[k])};
 for(const s of list(db?.systems))update(s,'name','note');
 for(const e of list(db?.events))update(e,'subject','detail');
 for(const r of list(db?.results)){
  update(r,'systemName','columnName');update(r.systemProfile,'name','note');
  for(const entry of [...list(r.log),...list(r.faults)])update(entry,'msg')
 }
 for(const c of Array.isArray(db?.columns)?db.columns:[]){
  const stock=COLUMN_LIBRARY.find(x=>x.id===c?.id);if(!stock)continue;
  c.name=stock.name;c.note=stock.note;c.ligand=stock.ligand;
  if(stock.technique==='SEC'&&(c.plates===3000||c.plates===1500))c.plates=stock.plates;
  for(const k of ['technique','plates','presPerFlow','dp','pore','cTerm','bed','diam','v0frac','vtfrac','exclusion','permeation','refFlow','vmfrac','ligandScale','capacity'])c[k]??=stock[k];
  c.fouling??=1
 }
 return db
}
function validateBackup(db){
 function check(ok){if(!ok)throw Error('Unsupported or incomplete Practice Bench database.')}
 const positive=x=>Number.isFinite(x)&&x>0;
 check(db&&db.settings&&typeof db.settings==='object'&&!Array.isArray(db.settings));
 for(const key of ['systems','users','methods','columns','results']){
  const list=db[key];check(Array.isArray(list)&&list.every(x=>typeof x?.id==='string'&&typeof x.name==='string')&&new Set(list.map(x=>x.id)).size===list.length);
 }
 check(db.users.every(u=>['Administrator','Operator','Observer'].includes(u.role)&&(!u.access||Object.values(u.access).every(v=>['Control','View only','None'].includes(v)))));
 const list=(x,ok)=>x==null||Array.isArray(x)&&x.every(y=>y&&typeof y==='object'&&ok(y));
 // A number box left blank is kept as an empty string, so that is allowed here.
 const validField=([k,,,dv],v)=>v==null||v===''||(typeof dv==='number'?Number.isFinite(v):typeof dv==='boolean'?typeof v==='boolean':typeof v==='string');
 const validPhase=p=>p&&Object.hasOwn(PHASE_TYPES,p.type)&&p.p&&typeof p.p==='object'&&!Array.isArray(p.p)&&PHASE_TYPES[p.type].fields.every(f=>validField(f,p.p[f[0]]));
 check(db.settings.hiddenRead==null||Array.isArray(db.settings.hiddenRead));
 check(db.buffers==null||Array.isArray(db.buffers)&&new Set(db.buffers.map(b=>b?.id)).size===db.buffers.length&&
   db.buffers.every(b=>typeof b?.id==='string'&&typeof b.name==='string'&&
     ['salt','imid','pH','visc','a280','cond','ri'].every(k=>b[k]==null||Number.isFinite(b[k]))));
 check(db.samples==null||Array.isArray(db.samples)&&new Set(db.samples.map(s=>s?.id)).size===db.samples.length&&
   db.samples.every(s=>typeof s?.id==='string'&&typeof s.name==='string'&&positive(s.volume)&&
     Array.isArray(s.comps)&&s.comps.every(c=>Array.isArray(c)&&c.length===2&&typeof c[0]==='string'&&Number.isFinite(c[1])&&c[1]>=0)));
 check(db.proteins==null||Array.isArray(db.proteins)&&new Set(db.proteins.map(p=>p?.id)).size===db.proteins.length&&
  db.proteins.every(p=>typeof p?.id==='string'&&typeof p.name==='string'&&positive(p.mw)&&
   Number.isFinite(p.pI)&&p.pI>=0&&p.pI<=14&&Number.isFinite(p.ext)&&p.ext>=0&&(p.tag==null||typeof p.tag==='string')&&
   (p.kdUm==null||Number.isFinite(p.kdUm)&&p.kdUm>0)&&(p.conformation==null||typeof p.conformation==='string')&&
   (p.shape==null||Number.isFinite(p.shape)&&p.shape>=SHAPE_MIN&&p.shape<=SHAPE_MAX)&&
   (p.surfaceHis==null||Number.isFinite(p.surfaceHis)&&p.surfaceHis>=0)));
 check(db.library==null||Array.isArray(db.library)&&db.library.every(validPhase));
 check(db.queue==null||Array.isArray(db.queue)&&db.queue.length<=12&&db.queue.every(id=>db.methods.some(m=>m.id===id)));
 check(db.users.some(x=>x.id===db.currentUser&&x.enabled!==false)&&db.users.some(x=>x.role==='Administrator'&&x.enabled!==false));
 check(db.systems.some(s=>s.id===db.activeSystem&&s.enabled!==false)&&db.columns.some(c=>c.id===db.activeColumn));
 check(db.systems.every(s=>positive(s.uvPath)&&positive(s.maxFlow)&&positive(s.maxPressure)&&['inlets','loops','uvWavelengths','fracSlots'].every(k=>Array.isArray(s[k]))));
 check(db.columns.every(c=>positive(c.cv)&&positive(c.maxFlow)&&positive(c.maxPressure)&&Number.isFinite(c.fouling)&&['IMAC','AIEX','SEC'].includes(c.technique)&&positive(c.plates)&&Number.isFinite(c.presPerFlow)&&c.presPerFlow>=0));
 check(db.columns.every(c=>['runs','volumeMl'].every(k=>c[k]==null||Number.isFinite(c[k]))&&(c.lastCIP==null||typeof c.lastCIP==='string')));
 check(db.settings.resultFolder==null||typeof db.settings.resultFolder==='string');
 check(db.columns.every(c=>c.register==null||Array.isArray(c.register)&&c.register.every(id=>typeof id==='string')));
  check(db.systems.every(s=>s.practiceSize==null||positive(s.practiceSize)&&s.practiceSize>=0.01&&s.practiceSize<=100));
  check(db.methods.every(m=>m.startPages==null||Array.isArray(m.startPages)));
  check(db.settings.fractionSize==null||positive(db.settings.fractionSize));
 check(db.events==null||Array.isArray(db.events)&&db.events.every(e=>typeof e.at==='string'));
 for(const m of db.methods){
  check((m.folder==null||typeof m.folder==='string')&&db.systems.some(s=>s.id===m.system)&&db.columns.some(c=>c.id===m.column));
  check(Array.isArray(m.phases)&&m.phases.length&&m.phases[0].type==='settings');
  check(m.phases.every((p,i)=>validPhase(p)&&(p.type==='settings')===(i===0)))
 }
 for(const r of db.results){
  check(r.valveEvents==null||Array.isArray(r.valveEvents)&&r.valveEvents.every(x=>x&&Object.hasOwn(valveModes,x.action)&&Number.isFinite(x.time)&&(x.action.endsWith('Waste')||positive(x.volume))));
  check(Array.isArray(r.faults)&&r.faults.every(f=>typeof f?.msg==='string')&&typeof r.columnName==='string');
  check(r.log==null||Array.isArray(r.log)&&r.log.every(x=>x&&(x.v==null||Number.isFinite(x.v))));
  check(r.folder==null||typeof r.folder==='string');
  check(!r.analysis?.range||Array.isArray(r.analysis.range)&&r.analysis.range.length===2&&r.analysis.range.every(Number.isFinite)&&r.analysis.range[0]<r.analysis.range[1]);
  const limits=r.analysis?.limits;
  check(limits==null||Array.isArray(limits)&&limits.every((p,i)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]<p[1]&&(!i||p[0]>=limits[i-1][1])));
  const pext=r.analysis?.peakExt;
  check(pext==null||Array.isArray(pext)&&pext.every(v=>v==null||Number.isFinite(v)&&v>=0&&v<=100));
  if(r.recorded)check(['min','mL'].includes(r.unit)&&positive(r.flow)&&Number.isFinite(r.lo)&&Number.isFinite(r.hi)&&r.hi>=r.lo&&Number.isFinite(r.elapsed));
  else {
   check(['injectionVolume','totalVolume','maxPressure','pressureLimit','flow'].every(k=>Number.isFinite(r[k])));
   check(Array.isArray(r.fractions)&&r.fractions.every(f=>Number.isFinite(f.v0)&&Number.isFinite(f.v1)));
   check(r.data?.V?.length>0&&(!r.pooled||Array.isArray(r.pooled)));
   check(list(r.segs,s=>Number.isFinite(s.v0)&&Number.isFinite(s.v1)&&typeof s.label==='string'));
   check(list(r.peaks,p=>Number.isFinite(p.mass)&&Number.isFinite(p.centerV))&&list(r.bound,b=>Number.isFinite(b.mass)&&Number.isFinite(b.crit))&&list(r.through,t=>Number.isFinite(t.mass))&&list(r.marks,m=>Number.isFinite(m.v)))
  }
  const prm=r.parameters;
  check(prm==null||prm.column&&typeof prm.column==='object'&&Array.isArray(prm.proteins)&&
   prm.proteins.every(p=>typeof p?.name==='string'&&Number.isFinite(p.mw)&&Number.isFinite(p.pI)&&Number.isFinite(p.ext)&&Number.isFinite(p.loaded)&&Number.isFinite(p.applied))&&
   ['flow','fouling'].every(k=>Number.isFinite(prm[k]))&&['cv','presPerFlow'].every(k=>Number.isFinite(prm.column[k])));
  if(r.methodSnapshot){
   const m=r.methodSnapshot;check(typeof m.name==='string'&&typeof m.id==='string'&&db.columns.some(c=>c.id===m.column)&&Array.isArray(m.phases)&&m.phases[0]?.type==='settings'&&m.phases.every(p=>Object.hasOwn(PHASE_TYPES,p.type)&&p.p&&typeof p.p==='object'))
  }
  if(r.recorded)check(Array.isArray(r.traces)&&r.traces.length&&r.traces.every(c=>Object.hasOwn(channels,c.key)&&Array.isArray(c.x)&&Array.isArray(c.y)&&c.x.length===c.y.length&&c.x.every((x,i)=>Number.isFinite(x)&&(!i||x>=c.x[i-1]))&&c.y.every(Number.isFinite)));
  else check(r.data&&Array.isArray(r.segs)&&Array.isArray(r.fractions)&&['UV','CO','PR','PB','V'].every(k=>Array.isArray(r.data[k])&&r.data[k].length===r.data.V.length&&r.data[k].every(Number.isFinite)))
 }
 return db
}
function download(name,mime,text){
  const b=new Blob([text],{type:mime}), u=URL.createObjectURL(b);
  const a=el('a',{href:u,download:name.replace(/[<>:"/\\|?*]/g,'-')}); document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(u),1500);
}
