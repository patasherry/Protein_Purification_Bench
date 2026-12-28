/* ---------- instrument: admin ---------- */

/* ========================================================= ADMINISTRATION == */

const ADM={page:'sys',selected:null};
function setupInventory(){
 DB.events??=[];DB.queue??=[];DB.samples=Array.isArray(DB.samples)?DB.samples.filter(s=>s&&typeof s.id==='string'&&Array.isArray(s.comps)):[];
 /* A backup from another line of the bench states what the tube is in as fields of
    its own. Read them into the sample buffer this build uses, so a restored sample
    is applied in the solution it was designed in. */
 for(const s of DB.samples){
  if(!s.buffer&&(Number.isFinite(+s.salt)||Number.isFinite(+s.imid))){
   s.buffer={salt:+s.salt||0,imid:+s.imid||0,pH:Number.isFinite(+s.pH)?+s.pH:null};
   if(s.buffer.pH==null)delete s.buffer.pH;
  }
 }
 /* Buffers became editable in v1.2.0, because the pH of the loading buffer now
    decides what binds. Older databases start from the built-in set. */
 DB.buffers=Array.isArray(DB.buffers)&&DB.buffers.length?DB.buffers.filter(b=>b&&typeof b.id==='string'):BUFFER_LIBRARY.map(b=>structuredClone(b));
 for(const stock of BUFFER_LIBRARY){
  const held=DB.buffers.find(b=>b.id===stock.id);
  if(!held){ DB.buffers.push(structuredClone(stock)); continue }
  for(const k of ['name','salt','imid','pH','visc','a280','cond','ri'])held[k]??=stock[k];
 }
 /* Protein properties arrived in v1.0.11. Older databases start from the built-in library, and any
    protein a built-in sample needs is restored, so a run always has properties to work from. */
 DB.proteins=Array.isArray(DB.proteins)?DB.proteins.filter(p=>p&&typeof p.id==='string'):PROTEIN_LIBRARY.map(p=>structuredClone(p));
 for(const stock of PROTEIN_LIBRARY){
  const held=DB.proteins.find(p=>p.id===stock.id);
  if(!held){ if(samplesUsing(stock.id).length)DB.proteins.push(structuredClone(stock)); continue }
  if(stock.nucleic&&held.ext===20)held.ext=stock.ext;   /* v1.0.11 listed the 260 nm value */
  held.name??=stock.name;held.mw??=stock.mw;held.pI??=stock.pI;held.ext??=stock.ext;
  if(!('tag' in held))held.tag=stock.tag;
  held.conformation??=stock.conformation||'globular';
 }
 for(const c of DB.columns||[]){
  const stock=COLUMN_LIBRARY.find(x=>x.id===c?.id);if(!stock)continue;
  for(const k of ['technique','plates','presPerFlow','dp','pore','cTerm','bed','diam','v0frac','vtfrac','exclusion','permeation','refFlow','vmfrac','ligandScale','capacity'])c[k]??=stock[k];
 }
 for(const s of DB.systems){
  s.model??=SYSTEM_LIBRARY.find(x=>x.id===s.id)?.id||'research25';
  s.enabled??=true;s.collector??=true;s.samplePump??=true;s.sampleValve??=s.model==='research25';
  s.station??='LAB-PC';s.serial??='SIM-'+s.id.toUpperCase();
 }
 DB.methods.forEach(lockInlet);
}
function audit(action,subject,detail=''){
 DB.events.unshift({at:new Date().toISOString(),user:curUser().name,action,subject,detail});
 DB.events.length=Math.min(DB.events.length,500)
}
function adminAction(title,fn,locked=false){
 const b=button(title,fn);b.disabled=!isAdmin()||activeRun()||locked;return b
}
function adminCommit(){
 saveDB();renderAdmin();if(MED.draft)renderMethod();
 if(!activeRun()&&!recording){syncMethods();setState(RUN.state)}
}
function buildAdmin(){
 const was=JSON.stringify(DB);
 setupInventory();
 /* setupInventory fills in fields that older databases lack. That is not an edit by the student, so
    the shared copy is brought up to date before any merge compares the two. */
 if(JSON.stringify(DB)!==was&&storedRaw)saveDB();
 const root=pb$('#m-admin');root.replaceChildren();
 const tabs=el('div',{class:'tabs',id:'admTabs'});root.append(tabs);
 for(const [id,label] of Object.entries({sys:'System Properties',col:'Column Logbook',buf:'Buffers',prot:'Protein Library',smp:'Sample Library',usr:'User Setup',events:'System Log',db:'Database Management'})){
  tabs.append(el('button',{'data-tab':id,onclick:()=>{ADM.page=id;renderAdmin()}},label));
  root.append(el('div',{class:'subpane',id:'ap-'+id}));
 }
 root.append(el('div',{id:'adminInfo'}));renderAdmin();
}
function renderAdmin(){
 if(!pb$('#admTabs'))return;
 $$('#admTabs button').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.tab===ADM.page)));
 $$('#m-admin .subpane').forEach(n=>n.classList.toggle('i-on',n.id==='ap-'+ADM.page));
 pb$('#adminInfo').textContent=activeRun()?'Configuration locked during acquisition.':isAdmin()?'Administrator · Virtual systems only · Changes stay in this browser.':'Read only · Use Switch user → Lab administrator to edit virtual systems.';
 const host=pb$('#ap-sys');host.replaceChildren();
 const s=DB.systems.find(x=>x.id===ADM.selected)||curSystem();ADM.selected=s.id;
 const model=SYSTEM_LIBRARY.find(x=>x.id===s.model);
 const methods=DB.methods.filter(m=>m.system===s.id);
 const used=methods.length||MED.draft?.system===s.id;
 const last=DB.systems.filter(x=>x.enabled).length===1&&s.enabled;
 const toolbar=el('div',{class:'toolbar'},adminAction('Define System…',()=>editSystem()),adminAction('Edit…',()=>editSystem(s)),adminAction('Duplicate…',()=>editSystem(s,true)),
  adminAction(s.enabled?'Deactivate':'Activate',()=>{
   s.enabled=!s.enabled;
   if(!s.enabled&&s.id===DB.activeSystem)DB.activeSystem=DB.systems.find(x=>x.enabled).id;
   audit(s.enabled?'Activated':'Deactivated',s.name);adminCommit()
  },last),
  adminAction('Set default',()=>{DB.activeSystem=s.id;audit('Default system',s.name);adminCommit()},!s.enabled||DB.activeSystem===s.id),
  adminAction('Delete',()=>{if(!confirm('Delete inactive system '+s.name+'?'))return;
   DB.systems=DB.systems.filter(x=>x.id!==s.id);for(const u of DB.users)if(u.access)delete u.access[s.id];ADM.selected=null;audit('Deleted system',s.name);adminCommit()
  },s.enabled||!!used),
  el('span',{class:'grow'}),button('Properties report',()=>download('system-properties.json','application/json',JSON.stringify({virtualSystem:s,linkedMethods:methods.map(m=>m.name)},null,2))));
 const list=table(['System name','Status','Instrument configuration','Workstation','Methods'],DB.systems.map(x=>[x.name+(x.id===DB.activeSystem?'  ★':''),x.enabled?'Active':'Inactive',SYSTEM_LIBRARY.find(t=>t.id===x.model)?.name||'Custom',x.station,DB.methods.filter(m=>m.system===x.id).length]));
 list.querySelectorAll('tbody tr').forEach((row,i)=>{
  const x=DB.systems[i];row.className=(x===s?'i-sel ':'')+(x.enabled?'online':'offline');row.tabIndex=0;row.setAttribute('aria-selected',String(x===s));
  row.onclick=()=>{ADM.selected=x.id;renderAdmin()};row.onkeydown=e=>{if(e.key==='Enter')row.click()};
 });
 const details=el('section',{class:'adminDetails'},el('h2',{},s.name),el('div',{class:'tagline'},s.serial+'  /  '+s.station),
 el('h3',{},'Instrument configuration'),table(['Property','Configuration'],[
 ['Profile',model?.name||'Custom'],['Flow limit',s.maxFlow+' mL/min'],['Pressure limit',s.maxPressure+' MPa'],['UV cell',s.uvPath+' mm'],['Channels',s.uvWavelengths.join(', ')+' nm'],['Inlets',s.inlets.join(', ')],['Sample pump',s.samplePump?'Installed':'Absent'],['Sample inlets',sampleLines(s).join(', ')||'None'],['Fraction collector',s.collector?s.fracSlots.length*12+' positions':'Absent'],['Sample loops',s.loops.join(', ')+' mL']]),
 el('h3',{},'Description'),el('p',{},s.note||'No description.'));
 host.append(toolbar,el('div',{class:'adminGrid'},el('section',{},el('h2',{},'Defined systems'),list,
 el('p',{class:'i-hint'},'★ Default for new methods. Existing methods keep their assigned system. To remove a system, first reassign its methods and deactivate it.'),
 el('h2',{},'Assigned methods'),...methods.map(m=>el('button',{class:'adminMethod',onclick:()=>editLinked(m)},m.name+'  →')),
 methods.length?null:el('p',{},'No saved methods assigned.')),details));
 renderManagementPanels();related();
}
function editSystem(current,duplicate=false){
 const original=duplicate?null:current,base=current||SYSTEM_LIBRARY[0];
 const model=el('select',{id:'sysModel'},...SYSTEM_LIBRARY.map(x=>el('option',{value:x.id},x.name)));
 model.value=base.model||base.id;
 const inp=(id,value,type='text')=>el('input',{type,id,value,step:'any',maxlength:100});
 const name=inp('sysName',current?current.name+(duplicate?' copy':''):'');
 const serial=inp('sysSerial',original?.serial||'SIM-'+pbUid().toUpperCase()),station=inp('sysPC',base.station||'LAB-PC');
 const flow=inp('sysFlow',base.maxFlow,'number'),pressure=inp('sysPressure',base.maxPressure,'number'),path=inp('sysPath',base.uvPath,'number');
 const pump=el('input',{type:'checkbox',id:'sysPump',checked:base.samplePump!==false}),collector=el('input',{type:'checkbox',id:'sysCollector',checked:base.collector!==false});
 const valve=el('input',{id:'sysSampleValve',type:'checkbox',checked:base.sampleValve??model.value==='research25',disabled:!pump.checked});
 const wasteA=el('input',{type:'checkbox',id:'sysWasteA',checked:base.systemWaste!==false}),wasteS=el('input',{type:'checkbox',id:'sysWasteS',checked:base.sampleWaste!==false,disabled:!pump.checked});
 pump.onchange=()=>wasteS.disabled=valve.disabled=!pump.checked;
 const note=el('textarea',{rows:2,maxlength:500},current?.note||'');
 model.onchange=()=>{const t=SYSTEM_LIBRARY.find(x=>x.id===model.value);valve.checked=t.id==='research25';flow.value=t.maxFlow;pressure.value=t.maxPressure;path.value=t.uvPath};
 const err=el('div',{role:'alert'});
 controlWindow(original?'Edit System Properties':'Define System',[el('div',{class:'inputGrid'},field('System name',name),field('Instrument configuration',model),field('Virtual serial number',serial),field('Workstation label',station)),
 el('fieldset',{},el('legend',{},'Components'),el('div',{class:'inputGrid'},field('Max flow (mL/min)',flow),field('Pressure limit (MPa)',pressure),field('UV path length (mm)',path),
 el('div',{},el('label',{},pump,' Sample pump'),el('br'),el('label',{},valve,' Sample inlet valve (S1–S7)'),el('br'),el('label',{},collector,' Fraction collector'),el('br'),el('label',{},wasteA,' System pump waste (practice)'),el('br'),el('label',{},wasteS,' Sample pump waste (practice)')))),field('Description',note),err],'Save',()=>{
  const fail=t=>{err.textContent=t;return false};
  if(![name,serial,station].every(i=>i.value.trim()))return fail('Enter a name, serial number and workstation.');
  if(DB.systems.some(x=>x!==original&&(x.name.toLowerCase()===name.value.trim().toLowerCase()||x.serial.toLowerCase()===serial.value.trim().toLowerCase())))return fail('System names and serial numbers must be unique.');
  if(![flow,pressure,path].every(x=>Number.isFinite(x.valueAsNumber)&&x.valueAsNumber>0))return fail('All three numeric settings must be positive.');
  if(flow.valueAsNumber>1000||pressure.valueAsNumber>100||path.valueAsNumber>100)return fail('The limits are 1000 mL/min, 100 MPa and a 100 mm path.');
  const t=SYSTEM_LIBRARY.find(x=>x.id===model.value);
  const next={...structuredClone(t),id:original?.id||pbUid(),model:t.id,name:name.value.trim(),station:station.value.trim(),serial:serial.value.trim(),maxFlow:+flow.value,maxPressure:+pressure.value,uvPath:+path.value,enabled:original?.enabled??true,samplePump:pump.checked,sampleValve:valve.checked,systemWaste:wasteA.checked,sampleWaste:wasteS.checked,collector:collector.checked,note:note.value};
  // Keep fittings that this form does not show, unless the configuration itself changes.
  if((base.model||base.id)===t.id)for(const k of ['inlets','loops','fracSlots','uvWavelengths'])if(Array.isArray(base[k]))next[k]=base[k].slice();
  if(original)Object.assign(original,next);else DB.systems.push(next);
  ADM.selected=next.id;audit(original?'Edited system':'Defined system',next.name,next.serial);adminCommit();
 },'systemProperties');
}

function selectedSystem(){
 const manual=pb$('#ctlMethod')?.selectedOptions[0]?.dataset.manual;
 if(manual)return DB.systems.find(s=>s.id===manual)||curSystem();
 const m=DB.methods.find(x=>x.id===pb$('#ctlMethod')?.value);
 return DB.systems.find(s=>s.id===m?.system)||curSystem()
}
function incompatible(m){
 const sys=DB.systems.find(s=>s.id===m.system);
 if(!sys?.enabled)return 'System is inactive. Assign an active system or reactivate it in Administration.';
 for(const ph of m.phases.filter(x=>x.type==='sample')){const problem=sampleError(ph.p,sys);if(problem)return problem}
 const settings=m.phases.find(p=>p.type==='settings')?.p;
 if(settings?.flow>sys.maxFlow)return 'Method exceeds the configured system flow limit.';
 return ''
}
function accessFor(s,base=false){
 if(!s.enabled)return 'Inactive';
 if(!base&&practiceConnections.get(s.id)===2)return 'Inactive';
 const user=curUser();if(isAdmin())return !base&&practiceConnections.get(s.id)===1?'View only':'Control';
 const right=user.access?.[s.id]||'Control';
 if(right==='None')return 'No access';
 return user.role==='Observer'||!base&&practiceConnections.get(s.id)===1?'View only':right
}
function connectionState(){
 if(pb$('#controlNav')&&!pb$('#controlNav').hidden)pb$('#controlNav').refresh();
 const s=selectedSystem(),permission=accessFor(s);
 const label=recording?'File replay':['Inactive','No access'].includes(permission)?permission:!connected?'Disconnected':permission==='View only'||viewOnly?'View only':'Control';
 const title=pb$('#connect');
 title.textContent=(['Inactive','Disconnected','No access'].includes(label)?'○ ':'● ')+label+' · '+(recording?'Local':s.name);
 title.classList.toggle('linked',connected&&s.enabled&&permission!=='No access'&&!recording);
 const standalone=!!pb$('#ctlMethod').selectedOptions[0]?.dataset.manual||!DB.methods.length;
 pb$('#m-control').classList.toggle('standalone',standalone&&!recording);
 if(standalone&&!RUN.sim)pb$('#manualSource').textContent='Blank';
 if(recording)return;
 if(permission!=='Control'){pb$('#btnRun').disabled=true;pb$('#btnManual').disabled=true;pb$('#systemState').textContent=permission}
 const method=DB.methods.find(m=>m.id===pb$('#ctlMethod').value);
 if(!activeRun()){
  const reason=method?incompatible(method):'Select Manual run or choose a saved method.';
  pb$('#btnRun').disabled=!!reason||!connected||viewOnly||permission!=='Control';
  if(reason)status(reason)
 }
 pb$('#ctlScheme').classList.toggle('noCollector',!s.collector);
 pb$('#ctlScheme').classList.toggle('noPump',!s.samplePump);
}

/* ---------------------------------------------------------- protein library */
function proteinPanel(){
 const host=pb$('#ap-prot');host.replaceChildren();
 const kindLabel=Object.fromEntries(PROTEIN_CLASSES);
 const grid=table(['Protein','Class','MW (Da)','pI','A280 1 mg/mL','His tag','Stated charge','Conformation','Extension','Dimerisation KD (uM)','Used by samples',''],DB.proteins.map(p=>[
  p.name,kindLabel[protClass(p)],p.mw.toLocaleString(),pbFmt(p.pI,2),pbFmt(p.ext,2),p.tag?'Yes':'No',
  p.charge==null?'From mass and pI':pbFmt(p.charge,1)+' at pH '+pbFmt(p.chargePH==null?7:p.chargePH,1),
  p.conformation==='disordered'?'Disordered':'Globular',
  p.shape==null?'Compact':pbFmt(p.shape,2)+' \u00d7 compact',
  p.kdUm==null?'--':pbFmt(p.kdUm,p.kdUm<1?4:2),
  samplesUsing(p.id).length||'--','']));
 grid.id='protGrid';
 grid.querySelectorAll('tbody tr').forEach((row,i)=>{
  const p=DB.proteins[i];
  row.lastChild.append(adminAction('Edit…',()=>editProtein(p)),adminAction('Duplicate…',()=>editProtein(p,true)),
   adminAction('Delete',()=>{
    if(!confirm('Remove '+p.name+' from the protein library? Saved results keep the properties they were run with.'))return;
    DB.proteins.splice(DB.proteins.indexOf(p),1);audit('Deleted protein',p.name);adminCommit()
   },!!samplesUsing(p.id).length));
 });
 const importBtn=adminAction('Import a PDB or AlphaFold model\u2026',()=>editProtein(null,false,true));
 importBtn.classList.add('i-primary');
 host.append(el('h2',{},'Protein Library'),
  el('p',{},'Properties of the proteins in the practice samples. Administrators can edit them, add proteins and restore the built-in values. Changes apply to the next run; results already saved keep the properties they were run with.'),
  el('div',{class:'callout'},
   el('h3',{},'Have a structure of your protein?'),
   el('p',{},'Give the bench a model file and it works out the mass, the pI, the A280, the histidines on '+
     'the surface and the shape of the particle for you. A .pdb or .cif file from the AlphaFold database '+
     'or the Protein Data Bank. It is read here in the browser and is not sent anywhere.'),
   el('div',{class:'toolbar'},importBtn)),
  el('div',{class:'toolbar'},adminAction('New protein, properties typed in\u2026',()=>editProtein()),
   adminAction('Restore built-in properties…',()=>{
    if(!confirm('Replace the whole protein library with the built-in properties? Proteins you added are removed.'))return;
    DB.proteins=PROTEIN_LIBRARY.map(x=>structuredClone(x));audit('Restored protein library','Proteins');adminCommit()
   })),
  grid,
  el('h3',{},'What the simulation does with these properties'),
  table(['Property','Effect on a simulated run'],[
   ['Molecular weight','Sets Kav and so the elution volume in size exclusion. With the pI it sets the net charge, and so the salt an ion exchange gradient needs. It also sets how fast the protein diffuses, which widens the peak of a large protein more than a small one.'],
   ['pI','With the molecular weight, sets the net charge at the pH of the buffer. A protein binds an anion exchanger only while that charge is negative, and the more negative it is the more salt it takes to bring it off.'],
   ['Stated charge','A measured net charge at a stated pH, which replaces what mass and pI would give. Mass and pI alone cannot tell two proteins of similar size and pI apart, so two that practice separates to baseline can come off a few mM apart here. Enter the charge from a titration or a calculation on the sequence and the two separate. The rule\u2019s pH dependence still applies around the stated pH.'],
   ['A280 of 1 mg/mL','Scales peak height and area wherever the protein elutes.'],
   ['His tag','Sets the number of chelating sites, and with them the imidazole concentration the protein comes off at. A longer tag needs more imidazole. Below about pH 6 the histidines are protonated and the tag stops working.'],
   ['Metal-binding sites and share','For a protein with no tag: how firmly its own surface histidines hold the metal, and what fraction of its mass holds at all. This is what puts a contaminant shoulder in front of the target on every real affinity capture.'],
   ['Extension from a structure','How far the particle is from a compact globule of the same chain length, read from the radius of gyration of a model file. 1.00 is compact and changes nothing. A protein 15% more extended than a compact globule elutes in size exclusion as a globular protein of 1.5 times its mass, because a column reads a radius and this bench reads a mass. Serum albumin and conalbumin are the textbook cases: both run early for their mass.'],
   ['Surface histidines','Counted from a structure, these are the histidines with more than a quarter of their area exposed to solvent, which are the ones that can reach the metal of an affinity column. Four of them bind about as firmly as this application\u2019s carbonic anhydrase, which is where the figure was anchored.'],
   ['Conformation','A compact globular protein and an extended chain of the same mass are different sizes in solution. A disordered protein is given the hydrodynamic radius its chain length implies and elutes, and broadens, exactly as the globular protein of that apparent mass does: 14.5 kDa of alpha-synuclein runs at about 62 kDa apparent, and with the peak width of a 62 kDa protein, which is narrower than a 14.5 kDa one. It changes size exclusion, not binding.'],
   ['Reversible dimerisation KD','A protein that associates reversibly runs as one peak between the monomer and the dimer, because the two exchange faster than they separate. Where the band is concentrated more of it is dimer, so the peak moves earlier with the load and the same sample diluted runs later. The exchange itself broadens the band, most of all where about half of it is dimer; a band that is almost all dimer runs as a dimer, and no wider than one. This is the usual reason a size exclusion peak will not sit still.'],
   ['Class','Host and nucleic acid are labels for the student. The separation follows the properties above, not the label.']]),
  el('p',{},'Nothing in the simulation is a stored answer for a named protein. A band is walked down the bed with the retention factor it has in the eluent reaching the column at that moment, so flowthrough, loss in the wash, elution in a gradient, elution on a step and protein left on the column are all the same calculation stopped at different places. Flow rate, gradient length, temperature, pH, buffer conductivity and column packing all change the result.'),
  el('p',{},'Proteins reach a run through a sample. Build one under Sample Library, where the designer predicts the contaminants that come with an expressed protein.'));
}
/* Reads a one-letter sequence into molecular weight, pI and A280. */
function sequenceReader(onRead){
 const box=el('textarea',{id:'instProtSeq',rows:3,placeholder:'Paste a one-letter amino acid sequence, FASTA header and line breaks included',spellcheck:'false'});
 const out=el('div',{class:'muted'});
 const read=()=>{
  const seq=cleanSeq(String(box.value).replace(/^>.*$/gm,''));
  if(seq.length<5){ out.textContent='Paste at least five residues.'; return }
  const mw=seqMW(seq);
  if(mw==null){ out.textContent='That sequence has a letter which is not an amino acid.'; return }
  const pI=pbSeqPI(seq), ext=seqExt(seq);
  out.textContent=`${seq.length} residues  ·  ${mw.toFixed(1)} Da  ·  pI ${pI.toFixed(2)}  ·  A280 of 1 mg/mL ${ext.toFixed(3)}`;
  onRead({mw:+mw.toFixed(1),pI:+pI.toFixed(2),ext:+ext.toFixed(3)});
 };
 return { node:el('div',{},field('Amino acid sequence',box),
   el('div',{class:'toolbar'},button('Read the sequence',read,'Work out mass, pI and A280 from the sequence')),out),
   read };
}
/* The AlphaFold database writes its title as a prediction for a named protein;
   the PDB writes a sentence about the experiment. Take the protein out of the
   first and leave the second alone. */
function structureName(a){
 const MAX = 140;
 const t = String(a?.title||'').trim();
 const m = t.match(/PREDICTION FOR (.+?)\s*\(([A-Z0-9]+)\)\s*$/i);
 const raw = m
  ? (n => n.charAt(0)+n.slice(1).toLowerCase()+' ('+m[2]+')')(m[1].trim())
  : (t ? t.charAt(0)+t.slice(1).toLowerCase() : 'Imported structure');
 let cand = raw.slice(0, MAX).trim();
 const taken = s => (DB?.proteins||[]).some(x => x?.name?.trim().toLowerCase() === s.toLowerCase());
 if(!taken(cand)) return cand;
 for(let n = 2; n < 1000; n++){
  const suf = ' ('+n+')';
  cand = raw.slice(0, MAX - suf.length).trim() + suf;
  if(!taken(cand)) return cand;
 }
 return cand;
}

/* Reads a model file into every property the simulation uses, and shows the
   student where each number came from. Nothing leaves the browser. */
function structureReader(onRead){
 const pick = el('input',{type:'file',accept:'.pdb,.ent,.cif,.mmcif,.txt',id:'protStructFile'});
 const drop = el('div',{class:'dropZone',tabindex:'0'},'Choose a .pdb or .cif file, or drop one here');
 const out = el('div',{class:'muted',id:'protStructReport'});
 const opts = el('div',{class:'toolbar'});
 const keep = el('input',{type:'checkbox',id:'protStructDrop'});
 /* Three readings are possible where a file holds more than one chain - the
    first chain alone, the biological unit the file deposits, and every chain in
    the file - and a tick box can only say two of them. */
 const which = el('select',{id:'protStructChains'});
 const keepLabel = el('label',{},keep,' Leave the low-confidence ends out of the mass as well');
 const oneLabel  = el('label',{},'Chains to read: ',which);
 opts.append(keepLabel, oneLabel);
 opts.hidden = true; keepLabel.hidden = true; oneLabel.hidden = true;
 const apply = button('Use these properties', () => { if(last) onRead(last); },
   'Copy the properties read from the structure into the fields above');
 apply.disabled = true;
 let text = null, last = null, name = '';
 const line = (label, value) => el('div',{},el('strong',{},label+': '),value);
 function run(){
  out.replaceChildren();
  if(text == null) return;
  const mode = oneLabel.hidden ? 'unit' : which.value;
  const a = analyseStructure(text, {
    oneChain: mode === 'one' ? true : mode === 'all' ? false : undefined,
    dropTermini: keep.checked });
  last = null; apply.disabled = true;
  if(a.error){ out.append(el('div',{role:'alert'}, a.error)); return; }
  last = a; apply.disabled = false;
  const kept = (a.keptIds || []).length || 1;
  const chainText = a.chains.length === 1 ? '1 chain'
    : a.chains.length+' chains, '+(kept === a.chains.length ? 'all used'
      : kept === 1 ? 'the first one used' : a.keptIds.join(', ')+' used');
  const art = n => (n === 8 || n === 11 || n === 18) ? 'an ' : 'a ';
  out.append(...[
   line('File', (name?name+' · ':'')+a.format+' · '+a.atoms.toLocaleString()+' atoms · '+
     a.residues+' residues · '+chainText+
     (a.plddt ? ' · mean pLDDT '+a.meanPlddt : ' · no confidence scores')),
   a.title ? line('Title', a.title) : null,
   line('From the sequence', a.mw.toLocaleString(undefined,{maximumFractionDigits:1})+' Da · pI '+
     a.pI.toFixed(2)+' · A280 of 1 mg/mL '+a.ext.toFixed(3)+
     ' (ε '+a.eps.toLocaleString()+' M⁻¹cm⁻¹, '+a.ss+' disulphide'+
     (a.ss===1?'':'s')+' counted from the coordinates)'),
   line('Histidines', a.surfaceHis+' of '+a.his.length+' are more than a quarter exposed'+
     (a.tag ? ', and '+art(a.tag.n)+a.tag.n+'-histidine '+a.tag.where+' tag was found in the sequence, read as '+
       a.tag.tag+' and left out of that count' : '; no histidine tag in the sequence')),
   line('Shape', 'radius of gyration '+a.rg.toFixed(2)+' Å against '+a.rgCompact.toFixed(2)+
     ' Å for a compact globule of '+a.shapeResidues+' residues, and a Kirkwood radius of '+
     a.kr.toFixed(2)+' Å against '+a.krCompact.toFixed(2)+' Å, so '+a.rawRg.toFixed(2)+
     ' and '+a.rawKr.toFixed(2)+' times as extended on the two readings and '+a.shapeRaw.toFixed(2)+
     ' on the mean of them'+
     (a.conformation === 'disordered' ? '. Read as a disordered chain, see below.'
      : a.shape === 1 ? '. Within the 10% the fit can tell apart, so it is taken as compact and the mass is left alone.'
      : '. It elutes in size exclusion as a globular protein of '+
        Math.round(secMwEff({mw:a.mw, shape:a.shape})/1000)+' kDa.')),
   ...a.notes.map(t => el('div',{},t)),
   ...a.limits.map(t => el('div',{},'What this cannot tell you: '+t))].filter(Boolean));
 }
 async function load(file){
  name = ''; text = null; last = null; apply.disabled = true;
  keep.checked = false; which.value = 'unit';
  opts.hidden = keepLabel.hidden = oneLabel.hidden = true;
  out.replaceChildren();
  if(!file) return;
  if(file.size > 40e6){ out.replaceChildren(el('div',{role:'alert'},'That file is larger than 40 MB.')); return; }
  name = file.name; text = await file.text();
  opts.hidden = false;
  const probe = analyseStructure(text, {});
  keepLabel.hidden = !probe.trimmed;
  const nch = probe.chains ? probe.chains.length : 1;
  oneLabel.hidden = !(nch > 1);
  if(nch > 1){
   const kept = (probe.keptIds || []).length || 1;
   const deposited = probe.assembly && probe.assembly.chains.length ? ' (the unit the file deposits)' : '';
   which.replaceChildren(
    el('option',{value:'unit'}, kept === 1 ? 'The first chain only'+deposited
      : kept === nch ? 'All '+nch+' chains'+deposited
      : 'Chains '+probe.keptIds.join(', ')+deposited),
    ...(kept !== 1 ? [el('option',{value:'one'},'The first chain only')] : []),
    ...(kept !== nch ? [el('option',{value:'all'},'All '+nch+' chains in the file')] : []));
   which.value = 'unit';
  }
  run();
 }
 pick.onchange = () => load(pick.files[0]);
 drop.onclick = () => pick.click();
 drop.onkeydown = e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); pick.click(); } };
 drop.ondragover = e => { e.preventDefault(); drop.classList.add('i-over'); };
 drop.ondragleave = () => drop.classList.remove('i-over');
 drop.ondrop = e => { e.preventDefault(); drop.classList.remove('i-over');
   load(e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]); };
 keep.onchange = run; which.onchange = run;
 return { node: el('div',{},
   field('Model file (PDB or mmCIF, from the AlphaFold database or the PDB)', el('div',{},drop,pick)),
   opts, out, el('div',{class:'toolbar'}, apply)) };
}

/* A live note of what the properties on screen mean for a separation. */
function propertyNote(get){
 const out=el('div',{class:'muted'});
 const update=()=>{
  const p=get(); if(!(p.mw>0)){ out.textContent=''; return }
  const q7=netCharge(p.mw,p.pI,7.0), q8=netCharge(p.mw,p.pI,8.0);
  const mwEff=secMwEff(p);
  const kav=secKav(COLUMN_LIBRARY.find(c=>c.id==='secwide'),mwEff);
  out.textContent=`Net charge ${q7.toFixed(1)} at pH 7.0 and ${q8.toFixed(1)} at pH 8.0. `+
   (q8<0?`It binds an anion exchanger above pH ${p.pI}; with ${zEff(q8).toFixed(1)} contact charges it would come off near `+
         `${Math.round(ecIex(p.mw,q8,1)*1000*0.75)} mM NaCl in a twenty column volume gradient. `
        :`It carries no negative charge at pH 8, so it passes straight through an anion exchanger. `)+
   `On the wide size exclusion column Kav is ${kav.toFixed(2)}`+
   (p.conformation==='disordered'?`, the Kav of a ${Math.round(mwEff/1000)} kDa globular protein: an extended chain `+
     `is larger than its mass suggests and comes off early.`:'.')+
   (p.kdUm>0?` It dimerises reversibly, so where the band is concentrated it runs earlier still.`:'');
 };
 return { node:out, update };
}
function editProtein(current,duplicate=false,fromStructure=false){
 const original=duplicate?null:current,base=current||{name:'',mw:50000,pI:6.0,ext:0.9,tag:null};
 const inp=(id,value,type='text')=>el('input',{type,id,value,step:'any',maxlength:id==='protName'?140:80});
 const name=inp('protName',current?current.name+(duplicate?' copy':''):'');
 const mw=inp('protMw',base.mw,'number'),pI=inp('protPi',base.pI,'number'),ext=inp('protExt',base.ext,'number');
 const tag=el('select',{id:'protTag'},el('option',{value:''},'No tag'),
   ...Object.keys(TAG_SITES).filter(t=>t!=='His').map(t=>
     el('option',{value:t,selected:t===base.tag||(t==='His6'&&base.tag==='His')},t)));
 const charge=inp('protCharge',base.charge??'','number');
 const chargePH=inp('protChargePh',base.chargePH??'','number');
 /* Clearing the charge clears the pH with it: blank means the rule again. */
 charge.oninput=()=>{ chargePH.disabled=charge.value===''; if(chargePH.disabled)chargePH.value=''; };
 chargePH.disabled=(base.charge??'')==='';
 const sites=inp('protSites',base.metalSites??'','number');
 sites.placeholder='His6 tag = 3.0';
 const shis=inp('protSurfHis',base.surfaceHis??'','number');
 shis.placeholder='e.g. 4';
 const mfrac=inp('protMfrac',base.metalFraction??'','number');
 const kind=el('select',{id:'protClass'},...PROTEIN_CLASSES.map(([v,label])=>el('option',{value:v,selected:v===protClass(base)},label)));
 const conf=el('select',{id:'protConf'},...PROTEIN_CONFORMATIONS.map(([v,label])=>
   el('option',{value:v,selected:v===(base.conformation||'globular')},label)));
 const kd=inp('protKd',base.kdUm??'','number'); kd.placeholder='None (one species)';
 const shape=inp('protShape',base.shape??'','number'); shape.placeholder='1.00 = compact globule';
 const err=el('div',{role:'alert'});
 const note=propertyNote(()=>({mw:mw.valueAsNumber,pI:pI.valueAsNumber,conformation:conf.value,
   kdUm:kd.value===''?null:kd.valueAsNumber,shape:shape.value===''?null:shape.valueAsNumber}));
 const seq=sequenceReader(v=>{ mw.value=v.mw; pI.value=v.pI; ext.value=v.ext; note.update(); });
 /* The sequence box stays, below the fields: a student who has only a sequence
    is not sent looking for a structure they do not have. */
 /* A structure fills in everything the sequence does and three things it cannot:
    the histidines that are on the surface, how extended the particle is, and
    whether the model is making a structural claim at all. */
 const struct=structureReader(a=>{
  if(!name.value.trim()) name.value=structureName(a);
  mw.value=a.mw; pI.value=a.pI; ext.value=a.ext;
  shape.value=a.shape===1?'':a.shape;
  conf.value=a.conformation;
  shis.value=a.surfaceHis;
  sites.value='';
  tag.value=a.tag?a.tag.tag:'';
  charge.value=''; chargePH.value=''; chargePH.disabled=true;
  note.update();
  err.textContent='';
 });
 conf.onchange=()=>note.update(); kd.oninput=()=>note.update(); shape.oninput=()=>note.update();
 mw.oninput=pI.oninput=note.update; note.update();
 controlWindow(original?'Edit protein properties':duplicate?'Duplicate protein':
   fromStructure?'New protein from a structure':'New protein',
  [el('div',{class:'callout'},
    el('h3',{},fromStructure?'Choose the model file':'Start from a structure, or type the properties below'),
    el('p',{},'Everything a sequence gives, plus the histidines on the surface and the shape of the '+
      'particle. Read here in the browser, not sent anywhere.'),
    struct.node),
   el('div',{class:'inputGrid'},field('Protein name',name),field('Class',kind),field('Molecular weight (Da)',mw),
    field('pI',pI),field('A280 of 1 mg/mL, 1 cm',ext),
    field('Conformation',conf),field('Reversible dimerisation KD (uM, blank for none)',kd),
    field('Extension from a structure (1.00 is a compact globule, blank for none)',shape)),
   el('label',{},tag,' His tag (chelates the metal on the IMAC column)'),
   el('div',{class:'inputGrid'},field('Net charge, measured (blank for mass and pI)',charge),
     field('pH it was measured at (blank for pH 7)',chargePH)),
   el('div',{class:'inputGrid'},field('Metal contact number, on the tag scale: His6 3.0, His8 3.5, His10 4.0 (blank for the default)',sites),
     field('Surface histidines, counted from a structure (used when the contact number is blank)',shis),
     field('Share of the mass that binds metal, 0 to 1 (blank for the default)',mfrac)),
   note.node, seq.node,
   original&&samplesUsing(original.id).length?el('p',{},'Used by: '+samplesUsing(original.id).map(s=>s.name).join(', ')):null,
   el('p',{},'Every one of these properties is read by the simulation. Molecular weight sets size exclusion and peak width, pI and molecular weight together set the charge and so the salt a protein comes off at, the tag and the metal-binding fields set the imidazole concentration, and A280 scales the peak.'),err],
  'Save',()=>{
   const fail=t=>{err.textContent=t;return false};
   if(!name.value.trim())return fail('Enter a protein name.');
   if(DB.proteins.some(x=>x!==original&&x.name.trim().toLowerCase()===name.value.trim().toLowerCase()))
    return fail('Protein names must be unique.');
   for(const [box,lbl] of [[mw,'molecular weight'],[pI,'pI'],[ext,'A280'],[charge,'net charge'],[chargePH,'pH'],[sites,'metal-binding sites'],[shis,'surface histidines'],[mfrac,'metal-binding share'],[kd,'dimerisation KD'],[shape,'extension']])
    if(box.validity?.badInput)return fail('Enter a valid number for '+lbl+'.');
   if(!(mw.valueAsNumber>=100&&mw.valueAsNumber<=1e9))return fail('Enter a molecular weight from 100 to 1,000,000,000 Da.');
   if(!(pI.valueAsNumber>=0&&pI.valueAsNumber<=14))return fail('Enter a pI between 0 and 14.');
   if(!(ext.valueAsNumber>=0&&ext.valueAsNumber<=100))return fail('Enter an A280 of 1 mg/mL from 0 to 100.');
   if(charge.value!==''&&!(charge.valueAsNumber>=-300&&charge.valueAsNumber<=300))return fail('Enter a net charge from -300 to 300, or leave it blank to use mass and pI.');
   if(chargePH.value!==''&&!(chargePH.valueAsNumber>=0&&chargePH.valueAsNumber<=14))return fail('Enter the pH the charge was measured at, from 0 to 14, or blank for pH 7.');
   if(sites.value!==''&&!(sites.valueAsNumber>=0&&sites.valueAsNumber<=12))return fail('Metal-binding sites must be from 0 to 12, or blank.');
   if(shis.value!==''&&!(Number.isFinite(shis.valueAsNumber)&&shis.valueAsNumber>=0&&shis.valueAsNumber<=500))return fail('Surface histidines must be from 0 to 500, or blank.');
   if(mfrac.value!==''&&!(mfrac.valueAsNumber>=0&&mfrac.valueAsNumber<=1))return fail('The metal-binding share must be from 0 to 1, or blank.');
   if(kd.value!==''&&!(kd.valueAsNumber>=1e-4&&kd.valueAsNumber<=1e5))return fail('Enter a dimerisation KD from 0.0001 to 100,000 uM, or leave it blank.');
   if(shape.value!==''&&!(shape.valueAsNumber>=SHAPE_MIN&&shape.valueAsNumber<=SHAPE_MAX))
    return fail('The extension must be from '+SHAPE_MIN.toFixed(2)+' to '+SHAPE_MAX.toFixed(2)+', or blank for a compact globule.');
   const next=applyProtClass({...(original?structuredClone(original):{}),id:original?.id||pbUid(),
    name:name.value.trim(),mw:mw.valueAsNumber,pI:pI.valueAsNumber,ext:ext.valueAsNumber,
    tag:tag.value||null,conformation:conf.value},kind.value);
   if(kd.value==='')delete next.kdUm; else next.kdUm=kd.valueAsNumber;
   if(shape.value===''||shape.valueAsNumber===1)delete next.shape; else next.shape=shape.valueAsNumber;
   if(charge.value===''){ delete next.charge; delete next.chargePH; }
   else { next.charge=charge.valueAsNumber;
          if(chargePH.value==='')delete next.chargePH; else next.chargePH=chargePH.valueAsNumber; }
   if(sites.value==='')delete next.metalSites; else next.metalSites=sites.valueAsNumber;
   if(shis.value==='')delete next.surfaceHis; else next.surfaceHis=shis.valueAsNumber;
   if(mfrac.value==='')delete next.metalFraction; else next.metalFraction=mfrac.valueAsNumber;
   if(original){ for(const k of ['charge','chargePH','metalSites','surfaceHis','metalFraction','kdUm','shape']) delete original[k];
                 Object.assign(applyProtClass(original,kind.value),next); }
   else DB.proteins.push(next);
   audit(original?'Edited protein':'Added protein',next.name,
    'MW '+next.mw+' · pI '+next.pI+' · A280 '+next.ext+(next.tag?' · '+next.tag+' tag':'')
    +(next.charge!=null?' · charge '+next.charge+' at pH '+(next.chargePH??7):'')
    +(next.conformation==='disordered'?' · disordered':'')
    +(next.shape!=null?' · extension '+next.shape:'')
    +(next.surfaceHis!=null?' · '+next.surfaceHis+' surface His':'')
    +(next.kdUm!=null?' · KD '+next.kdUm+' uM':''));
   adminCommit();
  },'proteinProperties');
}

/* =================================================== BUFFERS AND SAMPLES ==
   The pH and the conductivity of the loading buffer now decide what binds, so
   buffers are editable, and a sample can be designed from one protein.
   ========================================================================= */
const buffersUsing = id => DB.methods.filter(m=>m.phases.some(ph=>ph.p.inletA===id||ph.p.inletB===id));
const bufferRecipeText = b => [
  (+b.salt||0)>0 ? pbFmt(+b.salt||0,3)+' M NaCl' : null,
  b.species&&BUFFER_SPECIES[b.species] ? pbFmt((+b.conc||0)*1000,0)+' mM '+BUFFER_SPECIES[b.species].label : null,
  (+b.imid||0)>0 ? pbFmt((+b.imid||0)*1000,0)+' mM imidazole' : null
].filter(Boolean).join(' + ') || 'No salts itemised';
function bufferPanel(){
 const host=pb$('#ap-buf'); if(!host)return; host.replaceChildren();
 const grid=table(['Buffer','pH','NaCl (M)','Buffering salt','Imidazole (mM)','mS/cm at 25 °C','A280','Viscosity','RI offset (mAU)','Used by methods',''],
  DB.buffers.map(b=>[b.name,pbFmt(b.pH,2),pbFmt(b.salt,3),
   b.species&&BUFFER_SPECIES[b.species]?pbFmt((b.conc||0)*1000,0)+' mM '+BUFFER_SPECIES[b.species].label:'--',
   pbFmt((b.imid||0)*1000,0),pbFmt(b.cond,1),pbFmt(b.a280,3),pbFmt(b.visc,2),pbFmt(riOf(b),0),
   buffersUsing(b.id).length||'--','']));
 grid.id='bufGrid';
 grid.querySelectorAll('tbody tr').forEach((row,i)=>{
  const b=DB.buffers[i];
  row.lastChild.append(adminAction('Edit…',()=>editBuffer(b)),adminAction('Duplicate…',()=>editBuffer(b,true)),
   adminAction('Delete',()=>{
    if(!confirm('Remove '+b.name+' from the buffer list? Methods that name it fall back to the first buffer.'))return;
    DB.buffers.splice(DB.buffers.indexOf(b),1);audit('Deleted buffer',b.name);adminCommit()
   },!!buffersUsing(b.id).length||DB.buffers.length<2));
 });
 host.append(el('h2',{},'Buffers'),
  el('p',{},'The solutions the inlets can draw from. Conductivity is what the simulation reads as ionic strength, so it is the number that decides how much salt an anion exchange gradient needs. It is read against a real sodium chloride curve rather than a straight line, so 1 M measures about 85 mS/cm, 150 mM about 15 and 10 mM about 1.2: a tenth of the salt gives more than a tenth of the conductivity. These are 25 °C figures. A run at another temperature reads differently on the trace, about 2% for each degree, with the same salt in the buffer. Itemising the buffering salt makes 20 mM Tris and 50 mM phosphate different solutions, which they are. pH decides the charge a protein carries, how much of the buffering salt is charged, and whether a histidine tag can reach the metal.'),
  el('div',{class:'toolbar'},adminAction('New buffer…',()=>editBuffer()),
   adminAction('Restore built-in buffers…',()=>{
    if(!confirm('Replace the whole buffer list with the built-in solutions? Buffers you added are removed.'))return;
    DB.buffers=BUFFER_LIBRARY.map(x=>structuredClone(x));audit('Restored buffers','Buffers');adminCommit()
   })),
  grid,
  el('p',{},'The refractive index offset is what the solution alone does to the ultraviolet baseline, in mAU. Ethanol and sodium hydroxide read well above water although they absorb almost nothing at 280 nm, which is why a storage step steps the baseline instead of ending it. It changes the trace, never the separation.'),
  el('p',{},'Changing a buffer changes every method that draws from it, on the next run. Results already saved keep the buffer properties they were run with.'));
}
function editBuffer(current,duplicate=false){
 const original=duplicate?null:current;
 const base=current||{name:'',pH:7.0,salt:0,imid:0,cond:1.6,a280:0.003,visc:1.02,ri:0};
 const inp=(id,v,type='number')=>el('input',{type,id,value:v,step:'any',maxlength:80});
 const name=el('input',{type:'text',id:'bufName',maxlength:60,value:current?current.name+(duplicate?' copy':''):''});
 const pH=inp('bufPh',base.pH),salt=inp('bufSalt',base.salt),imid=inp('bufImid',(base.imid||0)*1000);
 const species=el('select',{id:'bufSpecies'},el('option',{value:''},'Not itemised'),
   ...Object.entries(BUFFER_SPECIES).map(([k,s])=>el('option',{value:k,selected:k===base.species},s.label)));
 const conc=inp('bufConc',((base.conc||0)*1000)||'');
 const cond=inp('bufCond',base.cond),a280=inp('bufA280',base.a280),visc=inp('bufVisc',base.visc);
 const ri=inp('bufRi',base.ri??RI_PLATEAU[base.id]??0);
 const cip=el('input',{type:'checkbox',id:'bufCip',checked:!!base.cip});
 const store=el('input',{type:'checkbox',id:'bufStore',checked:!!base.store});
 const note=el('div',{class:'muted'});
 const update=()=>{ const I=naClOfCond(cond.valueAsNumber||0);
  const recipe=condFromRecipe({salt:salt.valueAsNumber||0,imid:(imid.valueAsNumber||0)/1000,pH:pH.valueAsNumber,
    species:species.value||null,conc:(conc.valueAsNumber||0)/1000,base:species.value?0:undefined});
  note.textContent=`At ${pbFmt(cond.valueAsNumber,1)} mS/cm the simulation reads an ionic strength of ${I.toFixed(3)} M `+
   `sodium chloride equivalent. This recipe would measure about ${recipe.toFixed(1)} mS/cm. `+
   (pH.valueAsNumber<6?'Below about pH 6 a histidine tag is protonated and will not hold the metal.':''); };
 const fill=button('Use the recipe',()=>{
  const sM=Math.max(0,salt.valueAsNumber||0), iM=Math.max(0,(imid.valueAsNumber||0)/1000), cM=Math.max(0,(conc.valueAsNumber||0)/1000);
  cond.value=(+condFromRecipe({salt:sM,imid:iM,pH:pH.valueAsNumber,species:species.value||null,conc:cM,base:species.value?0:undefined})).toFixed(1);
  a280.value=(0.18*iM + (species.value ? 0.05*cM : (sM>0||iM>0 ? 0 : 0.001))).toFixed(3);
  visc.value=(1.00 + 0.085*sM + 0.12*iM + 0.35*cM).toFixed(2);
  update();
 });
 cond.oninput=pH.oninput=salt.oninput=imid.oninput=conc.oninput=update; species.onchange=update; update();
 const err=el('div',{role:'alert'});
 controlWindow(original?'Edit buffer':duplicate?'Duplicate buffer':'New buffer',
  [el('div',{class:'inputGrid'},field('Buffer name',name),field('pH',pH),field('Sodium chloride (M)',salt),
    field('Buffering salt',species),field('Buffering salt (mM)',conc),
    field('Imidazole (mM)',imid),field('Conductivity at 25 °C (mS/cm)',cond),field('A280 of the buffer',a280),
    field('Relative viscosity',visc),field('Refractive index offset (mAU)',ri)),
   el('label',{},cip,' Cleaning solution'),el('label',{},store,' Storage solution'),note,fill,
   original&&buffersUsing(original.id).length?el('p',{},'Used by: '+buffersUsing(original.id).map(m=>m.name).join(', ')):null,err],
  'Save',()=>{
   const fail=t=>{err.textContent=t;return false};
   if(!name.value.trim())return fail('Enter a buffer name.');
   if(DB.buffers.some(x=>x!==original&&x.name.trim().toLowerCase()===name.value.trim().toLowerCase()))
    return fail('Buffer names must be unique.');
   for(const [box,lbl] of [[pH,'pH'],[salt,'sodium chloride'],[conc,'buffering salt'],[imid,'imidazole'],[cond,'conductivity'],[a280,'A280'],[visc,'viscosity'],[ri,'refractive index offset']])
    if(box.validity?.badInput)return fail('Enter a valid number for '+lbl+'.');
   if(conc.value!==''&&!(conc.valueAsNumber>=0&&conc.valueAsNumber<=1000))return fail('Enter a buffering salt from 0 to 1000 mM, or leave it blank.');
   if(species.value&&(conc.value===''||!(conc.valueAsNumber>=0)||(conc.valueAsNumber===0&&!(salt.valueAsNumber>0||imid.valueAsNumber>0))))return fail('Enter the concentration of the buffering salt.');
   const ranges=[[pH,0,14,'pH'],[salt,0,6,'sodium chloride'],[imid,0,4000,'imidazole'],
     [cond,0,400,'conductivity'],[a280,0,100,'A280'],[visc,0.2,10,'viscosity'],
     [ri,-1000,1000,'refractive index offset']];
   for(const [input,lo,hi,label] of ranges)
    if(!(input.valueAsNumber>=lo&&input.valueAsNumber<=hi))return fail(`Enter a ${label} from ${lo} to ${hi}.`);
   const next={id:original?.id||pbUid(),name:name.value.trim(),pH:pH.valueAsNumber,salt:salt.valueAsNumber,
     imid:imid.valueAsNumber/1000,cond:cond.valueAsNumber,a280:a280.valueAsNumber,visc:visc.valueAsNumber,
     ri:ri.valueAsNumber};
   if(species.value){ next.species=species.value; next.conc=conc.valueAsNumber/1000; next.base=0; }
   if(cip.checked)next.cip=true; if(store.checked)next.store=true;
   if(original){ for(const k of ['cip','store','species','conc','base'])delete original[k]; Object.assign(original,next); }
   else DB.buffers.push(next);
   audit(original?'Edited buffer':'Added buffer',next.name,'pH '+next.pH+' · '+next.cond+' mS/cm');
   adminCommit();
  },'bufferProperties');
}

/* ------------------------------------------------------- sample library -- */
const sampleTotal = s => (s.comps||[]).reduce((a,[,c])=>a+(+c||0),0);
function samplePanel(){
 const host=pb$('#ap-smp'); if(!host)return; host.replaceChildren();
 const own=DB.samples;
 const bufText=s=>!s.buffer?'Running buffer':[(+s.buffer.salt||0)>0?pbFmt(s.buffer.salt,3)+' M NaCl':null,
   (+s.buffer.imid||0)>0?pbFmt(s.buffer.imid*1000,0)+' mM imidazole':null,
   s.buffer.pH!=null?'pH '+pbFmt(s.buffer.pH,1):null].filter(Boolean).join(', ')||'Running buffer';
 const rows=own.map(s=>[s.name,pbFmt(s.volume,2),s.comps.length,pbFmt(sampleTotal(s),2),
   s.clarified===false?'Not cleared':'Cleared',bufText(s),'']);
 const grid=table(['Sample','Volume (mL)','Components','Total protein (mg/mL)','Lysate','In',''],rows);
 grid.id='sampleGrid';
 grid.querySelectorAll('tbody tr').forEach((row,i)=>{
  const s=own[i];
  row.lastChild.append(adminAction('Open the designer…',()=>designSample(s)),
   button('Components…',()=>showSampleComponents(s)),
   adminAction('Delete',()=>{
    if(!confirm('Remove '+s.name+'? Results already saved keep the sample they were run with.'))return;
    DB.samples.splice(DB.samples.indexOf(s),1);
    const mine=DB.proteins.filter(p=>p.fromSample===s.id);
    if(mine.length&&confirm('Also remove the '+mine.length+' proteins this sample brought into the library?'))
     DB.proteins=DB.proteins.filter(p=>p.fromSample!==s.id);
    audit('Deleted sample',s.name);adminCommit()
   }));
 });
 host.append(el('h2',{},'Sample Library'),
  el('p',{},'Load the data for a protein and the designer works out what else is in the tube: the host protein background, the share of it that holds onto a metal column, nucleic acid, soluble aggregate and truncated product. The separation that follows is then calculated from those properties, not from a stored answer.'),
  el('div',{class:'toolbar'},adminAction('Design a sample from a protein…',()=>designSample())),
  own.length?grid:el('p',{class:'muted'},'No samples designed yet.'),
  el('h3',{},'Practice samples supplied with the bench'),
  table(['Sample','Volume (mL)','Components','Total protein (mg/mL)'],
   SAMPLE_PRESETS.map(s=>[s.name,pbFmt(s.volume,2),s.comps.length,pbFmt(sampleTotal(s),2)])),
  el('p',{},'Both lists appear in System Control under Sample. A designed sample is applied at the volume the method asks for, at the concentrations below.'));
}
function showSampleComponents(s){
 const rows=s.comps.map(([pid,conc])=>{ const p=protById(pid)||{name:'(removed from the library)',mw:0,pI:0,ext:0};
  return [p.name,p.mw?p.mw.toLocaleString():'--',pbFmt(p.pI,2),pbFmt(p.ext,2),p.tag||'--',pbFmt(conc,4),pbFmt(conc*s.volume,3)]; });
 controlWindow(s.name,[table(['Component','MW (Da)','pI','A280 1 mg/mL','Tag','mg/mL','mg applied'],rows),
   el('p',{},'Every component is a protein in the library, so you can edit any of them under Protein Library and run the sample again.')],
  'Close',()=>{},'sampleComponents');
}

function designSample(existing){
 const spec=Object.assign({name:'',mw:50000,pI:6.0,ext:1.0,tag:'',cTerminalTag:false,host:'ecoli',
   total:'',titre:0.4,volume:20,clarified:true,nuclease:false,cleaved:false,aggregation:6,
   bufSalt:'',bufImid:'',bufPh:''},existing?.spec||{});
 const inp=(id,v,type='number')=>el('input',{type,id,value:v,step:'any'});
 const name=el('input',{type:'text',id:'dsName',maxlength:60,value:spec.name||''});
 const mw=inp('dsMw',spec.mw),pI=inp('dsPi',spec.pI),ext=inp('dsExt',spec.ext);
 const tag=el('select',{id:'dsTag'},el('option',{value:''},'No tag'),
   ...Object.keys(TAG_MASSES).map(t=>el('option',{value:t,selected:t===spec.tag},t)));
 const cterm=el('input',{type:'checkbox',id:'dsCterm',checked:!!spec.cTerminalTag});
 const cleaved=el('input',{type:'checkbox',id:'dsCleaved',checked:!!spec.cleaved});
 const host=el('select',{id:'dsHost'},...Object.entries(EXPRESSION_HOSTS)
   .map(([k,h])=>el('option',{value:k,selected:k===spec.host},h.name)));
 const total=el('input',{type:'number',id:'dsTotal',step:'any',value:spec.total,placeholder:'Typical for the host'});
 const titre=inp('dsTitre',spec.titre),volume=inp('dsVolume',spec.volume);
 const clarified=el('input',{type:'checkbox',id:'dsClar',checked:spec.clarified!==false});
 const nuclease=el('input',{type:'checkbox',id:'dsNuc',checked:!!spec.nuclease});
 const agg=inp('dsAgg',spec.aggregation);
 /* What the tube is in. A sample arrives in whatever it was eluted or dialysed
    into, and that is what reaches the column while it is being applied. */
 const bufSalt=el('input',{type:'number',id:'dsBufSalt',step:'any',value:spec.bufSalt,placeholder:'Running buffer'});
 const bufImid=el('input',{type:'number',id:'dsBufImid',step:'any',value:spec.bufImid,placeholder:'Running buffer'});
 const bufPh=el('input',{type:'number',id:'dsBufPh',step:'any',value:spec.bufPh,placeholder:'Running buffer'});
 const sampleName=el('input',{type:'text',id:'dsSample',maxlength:60,value:existing?.name||''});
 const preview=el('div'), err=el('div',{role:'alert'});
 const note=propertyNote(()=>({mw:mw.valueAsNumber,pI:pI.valueAsNumber}));
 const seq=sequenceReader(v=>{ mw.value=v.mw; pI.value=v.pI; ext.value=v.ext; if(!name.value)name.value='Target protein'; refresh(); });

 const read=()=>({ name:name.value.trim()||'Target protein', mw:mw.valueAsNumber, pI:pI.valueAsNumber,
   ext:ext.valueAsNumber, tag:tag.value||null, cTerminalTag:cterm.checked, host:host.value,
   total:total.value===''?null:total.valueAsNumber, titre:titre.valueAsNumber, volume:volume.valueAsNumber,
   clarified:clarified.checked, nuclease:nuclease.checked, cleaved:cleaved.checked,
   aggregation:(agg.valueAsNumber||0)/100,
   bufSalt:bufSalt.value===''?'':bufSalt.valueAsNumber, bufImid:bufImid.value===''?'':bufImid.valueAsNumber,
   bufPh:bufPh.value===''?'':bufPh.valueAsNumber });
 let predicted=null;
 function refresh(){
  note.update();
  const s=read();
  if(!(s.mw>0&&s.pI>=0&&s.volume>0)){ preview.replaceChildren(el('p',{class:'muted'},'Fill in the molecular weight, the pI and the sample volume.')); return }
  predicted=predictSample(s);
  const rows=predicted.comps.filter(c=>c.conc>0).map(c=>[c.role,c.name,c.mw.toLocaleString(),pbFmt(c.pI,2),
    pbFmt(c.ext,2),c.tag||'--',pbFmt(c.conc,3),pbFmt(c.conc*s.volume,2)]);
  preview.replaceChildren(
   el('h4',{},'What the tube holds'),
   table(['Role','Component','MW (Da)','pI','A280 1 mg/mL','Tag','mg/mL','mg in '+pbFmt(s.volume,2)+' mL'],rows),
   el('p',{class:'muted'},`${pbFmt(predicted.lysate,2)} mg/mL of soluble protein in all, of which ${pbFmt(predicted.hcpTotal,2)} mg/mL is host protein. `+
     `The target is ${predicted.lysate>0?pbFmt(100*s.titre/predicted.lysate,1):'--'}% of it.`),
   ...predicted.notes.map(t=>el('p',{},t)));
 }
 for(const f of [name,mw,pI,ext,titre,volume,total,agg]) f.oninput=refresh;
 for(const f of [tag,host,cterm,cleaved,clarified,nuclease]) f.onchange=refresh;
 refresh();

 controlWindow(existing?'Design the sample again':'Design a sample from a protein',
  [el('h4',{},'The protein you are purifying'),
   el('div',{class:'inputGrid'},field('Protein name',name),field('Molecular weight (Da)',mw),field('pI',pI),
     field('A280 of 1 mg/mL, 1 cm',ext),field('Affinity tag',tag)),
   el('label',{},cterm,' The tag is at the C terminus, so a truncated product loses it'),
   el('label',{},cleaved,' The tag has been cleaved off before this step'),
   note.node, seq.node,
   el('h4',{},'How it was made'),
   el('div',{class:'inputGrid'},field('Expression host',host),
     field('Soluble protein in the lysate (mg/mL)',total),
     field('Target in the lysate (mg/mL)',titre),
     field('Sample volume (mL)',volume),
     field('Soluble aggregate (% of the target)',agg)),
   el('label',{},clarified,' The lysate has been cleared by centrifugation'),
   el('label',{},nuclease,' A nuclease has been used'),
   el('h4',{},'What it is in'),
   el('div',{class:'inputGrid'},field('Sodium chloride (M)',bufSalt),field('Imidazole (mM)',bufImid),
     field('pH',bufPh)),
   el('p',{class:'muted'},'Leave these blank and the sample arrives in the running buffer, as it always did. Fill them in and that is what reaches the column while the sample is being applied, which is how an eluate from the step before behaves: 250 mM imidazole in the tube will not stay on a nickel column, and 500 mM salt will not stay on an exchanger.'),
   el('h4',{},'Save it as'),
   field('Sample name',sampleName),
   preview,err],
  'Save the sample',()=>{
   const fail=t=>{err.textContent=t;return false};
   for(const [box,lbl] of [[mw,'molecular weight'],[pI,'pI'],[ext,'A280'],[total,'soluble protein'],[titre,'target concentration'],[volume,'sample volume'],[agg,'soluble aggregate'],[bufSalt,'sodium chloride'],[bufImid,'imidazole'],[bufPh,'pH']])
    if(box.validity?.badInput)return fail('Enter a valid number for '+lbl+'.');
   const s=read();
   if(!(s.mw>=100&&s.mw<=1e9))return fail('Enter a molecular weight from 100 to 1,000,000,000 Da.');
   if(!(s.pI>=0&&s.pI<=14))return fail('Enter a pI between 0 and 14.');
   if(!(s.ext>=0&&s.ext<=100))return fail('Enter an A280 of 1 mg/mL from 0 to 100.');
   if(!(s.volume>0&&s.volume<=1000))return fail('Enter a sample volume from 0 to 1000 mL.');
   if(!(s.titre>=0&&s.titre<=200))return fail('Enter a target concentration from 0 to 200 mg/mL.');
   if(s.total!=null&&!(Number.isFinite(s.total)&&s.total>=0&&s.total<=500))return fail('Enter a total soluble protein from 0 to 500 mg/mL, or leave it blank.');
   if(agg.value!==''&&!(agg.valueAsNumber>=0&&agg.valueAsNumber<=60))return fail('Enter soluble aggregate from 0 to 60%.');
   if(s.bufSalt!==''&&!(s.bufSalt>=0&&s.bufSalt<=6))return fail('Enter the sample sodium chloride from 0 to 6 M, or leave it blank.');
   if(s.bufImid!==''&&!(s.bufImid>=0&&s.bufImid<=4000))return fail('Enter the sample imidazole from 0 to 4000 mM, or leave it blank.');
   if(s.bufPh!==''&&!(s.bufPh>=0&&s.bufPh<=14))return fail('Enter the sample pH from 0 to 14, or leave it blank.');
   const label=sampleName.value.trim()||s.name+' in '+(EXPRESSION_HOSTS[s.host]||{name:'buffer'}).name.toLowerCase();
   if(DB.samples.some(x=>x!==existing&&x.name.trim().toLowerCase()===label.toLowerCase())
      ||SAMPLE_PRESETS.some(x=>x.name.toLowerCase()===label.toLowerCase()))
    return fail('Sample names must be unique.');
   if(!predicted||!predicted.comps.some(c=>c.conc>0))return fail('Nothing to apply: raise the target concentration.');
   const id=existing?.id||pbUid();
   DB.proteins=DB.proteins.filter(p=>p.fromSample!==id);
   const taken=new Set(DB.proteins.map(p=>p.name.toLowerCase()));
   const comps=[];
   for(const c of predicted.comps){
    if(!(c.conc>0))continue;
    let nm=c.name, k=2;
    while(taken.has(nm.toLowerCase())) nm=c.name+' ('+(k++)+')';
    taken.add(nm.toLowerCase());
    const p=applyProtClass({id:pbUid(),name:nm,mw:c.mw,pI:c.pI,ext:c.ext,tag:c.tag||null,fromSample:id},
      c.host?'host':c.aggregate?'aggregate':c.nucleic?'nucleic':'target');
    if(c.metalSites!=null)p.metalSites=c.metalSites;
    if(c.metalFraction!=null)p.metalFraction=c.metalFraction;
    DB.proteins.push(p); comps.push([p.id,c.conc]);
   }
   const hasBuf=[s.bufSalt,s.bufImid,s.bufPh].some(v=>v!=='');
   const next={id,name:label,volume:s.volume,clarified:s.clarified,comps,designed:true,
     ...(hasBuf?{buffer:{salt:s.bufSalt===''?0:s.bufSalt,imid:s.bufImid===''?0:s.bufImid/1000,
                         pH:s.bufPh===''?null:s.bufPh}}:{}),
     spec:{...s,aggregation:agg.valueAsNumber||0,total:total.value===''?'':total.valueAsNumber}};
   const at=DB.samples.findIndex(x=>x.id===id);
   if(at>=0)DB.samples[at]=next; else DB.samples.push(next);
   audit(existing?'Redesigned sample':'Designed sample',label,
     comps.length+' components · '+pbFmt(sampleTotal(next),2)+' mg/mL · '+s.name);
   adminCommit(); refreshControl();
  },'sampleDesigner');
}
function userPanel(){
 const host=pb$('#ap-usr');host.replaceChildren();
 const grid=table(['User','Access group','Status','System rights',''],DB.users.map(u=>[
  u.name+(u.id===DB.currentUser?' · current':''),u.role,u.enabled===false?'Inactive':'Active',
  u.role==='Administrator'?'All systems':DB.systems.map(s=>s.name+' · '+(u.access?.[s.id]==='None'?'None':u.role==='Observer'?'View only':u.access?.[s.id]||'Control')).join('   /   '),''
 ]));
 grid.querySelectorAll('tbody tr').forEach((row,i)=>row.lastChild.append(adminAction('Edit…',()=>editUser(DB.users[i]))));
 host.append(el('h2',{},'User Setup'),el('div',{class:'toolbar'},adminAction('New user…',()=>editUser())),grid,
 el('h3',{},'Access groups'),table(['Group','System control','Edit Administration','Method editing and replay','Saving methods'],[
 ['Administrator','All active systems','Yes','Yes','Yes'],['Operator','Assigned systems','No','Yes','Yes'],
 ['Observer','View only or none','No','Yes, read-only for saving','No']]),
 el('p',{},'An Observer can open a method, change it and replay it, and nothing it saves is kept: Save is refused and the draft stays on screen. Profiles with control access can also set the fraction size for the next run and the alarm recipient under System settings in System Control. The fraction size is a setting of the run, not of the database, which is why an Operator may set it. These are local practice profiles. Anyone can switch profiles. System rights apply to simulated control only. Saved data and methods are shared. Do not enter passwords.'));
}
function editUser(u){
 const name=el('input',{id:'profileName',type:'text',maxlength:60,value:u?.name||''});
 const role=el('select',{id:'profileRole'},...['Operator','Observer','Administrator'].map(v=>el('option',{selected:u?.role===v},v)));
 const enabled=el('input',{id:'profileOn',type:'checkbox',checked:u?.enabled!==false});
 const rights=DB.systems.map(s=>el('select',{'data-right':s.id},...['Control','View only','None'].map(v=>el('option',{selected:u?.access?.[s.id]===v},v))));
 const list=el('fieldset',{},el('legend',{},'System access'),...rights.map((select,i)=>field(DB.systems[i].name,select)));
 const update=()=>{
  list.disabled=role.value==='Administrator';
  rights.forEach(r=>{r.options[0].disabled=role.value==='Observer';if(r.options[0].disabled&&r.selectedIndex===0)r.selectedIndex=1})
 };
 role.onchange=update;update();
 if(u?.id===DB.currentUser)role.disabled=enabled.disabled=true;
 const error=el('div',{role:'alert'});
 controlWindow(u?'Edit user':'New user',[field('Display name',name),field('Access group',role),el('label',{},enabled,' Active profile'),list,error],'Save',()=>{
  if(!name.value.trim()||DB.users.some(x=>x!==u&&x.name.toLowerCase()===name.value.trim().toLowerCase())){error.textContent='Enter a unique display name.';return false}
  const profile={id:u?.id||pbUid(),role:role.value,name:name.value.trim(),enabled:enabled.checked,access:Object.fromEntries(rights.map(r=>[r.dataset.right,r.value]))};
  if(u)Object.assign(u,profile);else DB.users.push(profile);
  pb$('#whoName').textContent=curUser().name;audit(u?'Edited user':'Created user',profile.name,profile.role);adminCommit()
 },'profileEdit');
}
function eventPanel(){
 const host=pb$('#ap-events');host.replaceChildren();
 const filter=el('input',{type:'search',id:'filterEvents',placeholder:'Search events, users or systems',value:ADM.query||''});
 const rows=el('div');
 function matching(){return DB.events.filter(e=>Object.values(e).join(' ').toLowerCase().includes(filter.value.trim().toLowerCase()))}
 function render(){
  ADM.query=filter.value;const events=matching();
  const grid=table(['Time (UTC)','Profile','Event','Subject','Details','Result'],events.map(e=>[e.at.slice(0,19).replace('T',' '),e.user,e.action,e.subject,e.detail,'']));
  rows.replaceChildren(grid)
 }
 const downloadLog=()=>download('system-log.json','application/json',JSON.stringify(matching(),null,2));
 filter.oninput=render;render();
 host.append(el('h2',{},'System Log'),el('div',{class:'toolbar'},filter,button('Refresh',render),button('Export filtered log',downloadLog)),rows,el('p',{},'Most recent 500 events in this browser. This practice log is editable through backups and is not a compliance audit trail.'));
}

function databasePanel(){
 const host=pb$('#ap-db');
 /* The panel is rebuilt whenever another tab saves. What the student has typed and not yet applied
    stays on screen, with a line saying why the rest of the page moved. */
 const typedFrac=pb$('#fractionSize')?.value, typedTeach=pb$('#showTeaching')?.checked;
 const kept=typedFrac!==undefined&&(typedFrac!==String(DB.settings.fractionSize??'')||typedTeach!==!!DB.settings.teaching);
 const teaching=el('input',{type:'checkbox',id:'showTeaching',checked:kept?typedTeach:DB.settings.teaching,disabled:!isAdmin()||activeRun()});
 const frac=el('input',{type:'number',id:'fractionSize',step:'any',value:kept?typedFrac:(DB.settings.fractionSize??''),placeholder:'Method default',disabled:!isAdmin()||activeRun()});
 const err=el('div',{role:'alert',style:'color:#a53722'});
 host.replaceChildren(el('h2',{},'Database Management'),el('p',{},'This browser only. Backups include profiles, recorded curves, file names, methods, results and system history.'),
 table(['Systems','Profiles','Methods','Results','Log entries','Data size'],[[DB.systems.length,DB.users.length,DB.methods.length,DB.results.length,DB.events.length,(new Blob([JSON.stringify(DB)]).size/1024).toFixed(1)+' KiB']]),
 el('div',{class:'toolbar'},button('Back up database',()=>download('practice-bench-v1.7.0.json','application/json',JSON.stringify(DB))),
 adminAction('Restore backup…',chooseBackup),adminAction('Reset database…',()=>{
  if(!confirm('Replace this local database and all unsaved edits with the default systems and methods? Back up first if you want to keep them.'))return;
  const clean=DEFAULT_DB();
  clean.methods=['imac','aiex','sec'].map((k,i)=>defaultMethod(k,'research25',['ni1','q6','secwide'][i]));
  replaceDatabase(clean,'Reset database')
 })),el('p',{},'Restore accepts Practice Bench v0.7.0, v0.8.0, v0.9.0, v1.0.0, v1.0.1, v1.0.2, v1.0.3, v1.0.4, v1.0.5, v1.0.6, v1.0.7, v1.0.8, v1.0.9, v1.0.10, v1.0.11, v1.0.12, v1.0.13, v1.0.14, v1.2.0, v1.3.0, v1.3.1, v1.4.0, v1.5.0, v1.5.1, v1.5.2, v1.5.3, v1.5.4, v1.5.5, v1.5.6, v1.5.7, v1.6.0, v1.6.1, v1.6.2, v1.6.3, v1.6.4, v1.6.5, v1.6.6, v1.6.7, v1.6.8 and v1.7.0 JSON backups. Use a trusted local backup. Exported methods and instrument reports are separate files.'),
 unreadKeys().length?el('p',{},'Saved data that could not be read is kept in this browser. ',button('Download unread data',downloadUnread),' ',adminAction('Discard unread data…',()=>{
  if(!confirm('Permanently delete the saved data that could not be read? Download it first if you may need it.'))return;
  unreadKeys().forEach(k=>localStorage.removeItem(k));audit('Discarded unread data','Database');adminCommit()
 })):'',
 el('p',{},'Results stay in this browser until removed. Back up regularly. If browser storage fills up, new data stays in memory only.'),
 el('h3',{},'Simulator preferences'),el('label',{},teaching,' Show teaching notes'),field('Fraction size override (mL)',frac),err,
 adminAction('Apply preferences',()=>{
  if(frac.validity.badInput||frac.value!==''&&!(frac.valueAsNumber>=0.01&&frac.valueAsNumber<=100)){err.textContent='Enter a fraction size from 0.01 to 100 mL or leave this field blank.';return}
  DB.settings.teaching=teaching.checked;DB.settings.fractionSize=frac.value===''?null:frac.valueAsNumber;
  audit('Preferences changed','Simulator');adminCommit();
 }));
}
function chooseBackup(){
 const f=el('input',{type:'file',accept:'.json'});
 f.onchange=async()=>{
  if(!f.files.length)return;
  try{
   const next=validateBackup(upgradeBackup(JSON.parse(await f.files[0].text())));
   controlWindow('Review backup',[el('p',{},f.files[0].name),el('p',{},next.systems.length+' systems · '+next.methods.length+' methods · '+next.results.length+' results'),el('p',{},'Restore replaces all current local data and unsaved drafts. Back up first if needed.')],'Replace database',()=>replaceDatabase(next,'Restored backup'),'restorePreview')
  }catch{pbToast('Backup rejected. Current database unchanged.')}
 };f.click()
}
function replaceDatabase(next,action){
 if(activeRun()||!isAdmin())return false;
 const before=DB,actor=curUser().name,previousSelection=ADM.selected;
 try{
  DB=next;setupInventory();ADM.selected=null;ADM.query='';
  audit(action,'Database');DB.events[0].user=actor;storedRaw=localStorage.getItem(DB_KEY);
  connected=true;viewOnly=false;RUN.state='idle';RUN.manualRun=false;boot(true);
  if(saveDB())pbToast(action+' · complete.');
  else pbToast(action+' · open in memory only. Browser storage is full.',9000);
  return true;
 }catch{
  DB=before;ADM.selected=previousSelection;boot(true);saveDB();pbToast('Restore failed. Previous database retained.');return false;
 }
}

function renderManagementPanels(){
  const c=pb$('#ap-col'); c.innerHTML='';if(isAdmin())c.append(button('Column logbook…',columnRegister));
  c.append(el('table',{class:'i-g'},
    el('thead',{},el('tr',{},el('th',{},'Column'),el('th',{},'Technique'),el('th',{class:'num'},'CV mL'),
      el('th',{},'What it is for'),el('th',{class:'num'},'Max flow'),el('th',{class:'num'},'Max MPa'),
      el('th',{class:'num'},'Flow at rating'),el('th',{class:'num'},'Runs'),
      el('th',{class:'num'},'Volume mL'),el('th',{class:'num'},'Fouling factor'),el('th',{},'Last CIP'),el('th',{},''))),
    el('tbody',{},...DB.columns.map(col=>el('tr',{class:col.id===DB.activeColumn?'i-sel':''},
      el('td',{},col.name),el('td',{},col.technique),el('td',{class:'num'},col.cv),
      el('td',{},colSpecText(col)),
      el('td',{class:'num'},col.maxFlow),el('td',{class:'num'},col.maxPressure),
      el('td',{class:'num'+(flowAtRating(col,1.05,col.fouling||1)<col.maxFlow-1e-9?' i-warn':'')},
        flowAtRating(col,1.05,col.fouling||1).toFixed(1)),
      el('td',{class:'num'},col.runs||0),el('td',{class:'num'},(col.volumeMl||0).toFixed(0)),
      el('td',{class:'num'},(col.fouling||1).toFixed(2)),
      el('td',{},col.lastCIP||'--'),
      el('td',{},adminAction('Record CIP',()=>{
       if(!confirm('Record simulated cleaning for '+col.name+'?'))return;
       col.fouling=1;col.lastCIP=nowStamp();audit('Column cleaning',col.name);adminCommit()
      })))))));
 c.append(el('p',{},'Column history is shared across virtual systems. The fouling factor multiplies back pressure: 1.00 is a clean column. Record CIP adds a cleaning event and returns the factor to 1.00. Flow at rating is the flow this column reaches its own pressure rating at, with a water-like buffer and the fouling it carries now: where it is below the stated maximum flow, the pressure is what runs out first.'));
 bufferPanel();proteinPanel();samplePanel();userPanel();eventPanel();databasePanel();
}

