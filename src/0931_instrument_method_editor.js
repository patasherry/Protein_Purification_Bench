/* ---------- instrument: method editor ---------- */

/* ========================================================= METHOD EDITOR == */
const MED={};
const phaseLabel=p=>p.label?.trim()||PHASE_TYPES[p.type].label;
const chosen=()=>MED.draft?.phases.find(p=>p.id===MED.phaseId);
const selectedCol=()=>DB.columns.find(c=>c.id===MED.draft?.column)||DB.columns[0];
const pbSnapshot=()=>JSON.stringify(MED.draft);
const dirty=()=>MED.draft&&pbSnapshot()!==MED.base;
const canReplace=()=>!dirty()||confirm('Discard unsaved changes to the current method?');
const button=(name,fn,title=name)=>el('button',{class:'i-btn sm',onclick:fn,title,'aria-label':title===name?null:title},name);
const paneNames={mTools:'Toolbar',navPanel:'Method Navigator',libraryPanel:'Phase Library',graphPanel:'Gradient',picturePanel:'Process Picture'};
const standardPanes=['mTools','libraryPanel','graphPanel'];
function paneLayout(ids){
 if(!Array.isArray(ids))ids=Array.isArray(curUser().editorPanes)?curUser().editorPanes:standardPanes;
 const has=id=>ids.includes(id);
 for(const id in paneNames)pb$('#'+id).hidden=!has(id);
 const board=pb$('#workbench'),nav=has('navPanel'),lib=has('libraryPanel'),pic=has('picturePanel'),graph=has('graphPanel');
 pb$('#methodSide').hidden=!(nav||lib);
 board.classList.toggle('noSide',!nav&&!lib);
 board.classList.toggle('dual',pic&&graph);
 board.classList.toggle('single',!pic&&!graph);
 board.classList.toggle('pictureOnly',pic&&!graph);
 if(ids!==standardPanes&&ids!==curUser().editorPanes){curUser().editorPanes=ids;saveDB()}
 drawMethodPicture();gradient();
 /* Hiding the pane the focus was in leaves nothing focused; the View menu it came from takes it. */
 const had=document.activeElement;
 if(had===document.body||had&&(had.offsetParent===null||had.closest('[hidden]')))
  ([...$$('#methodMenu button')].find(b=>b.textContent.startsWith('View'))||pb$('#mOpen'))?.focus({preventScroll:true});
 pb$('#mPhases .i-sel')?.scrollIntoView({block:'nearest'})
}
function drawMethodPicture(){
 const host=pb$('#methodPicture');
 if(!host||pb$('#picturePanel').hidden)return;
 const m=MED.draft;host.replaceChildren();
 if(!m){pb$('#pictureLabel').textContent='';return}
 const sys=DB.systems.find(s=>s.id===m.system),col=selectedCol(),segs=expandMethod(m,col).segs,seg=segs.find(s=>s.phaseId===MED.phaseId);
 const injection=segs.find(s=>s.injection);
 const start=injection?(injection.collectFT?injection.v0:injection.v1):0;
 const size=practiceSize(sys)||DB.settings.fractionSize
   ||defaultFraction(collectionPlan(segs,start,segs.at(-1)?.v1??0).span,(sys?.fracSlots?.length||0)*12,col.technique);
 const plan=collectionPlan(segs,start,segs.at(-1)?.v1??0);
 const tubes=(sys?.fracSlots?.length||0)*12;
 const covered=plan.reach(tubes,size);
 const collecting=sys?.collector&&seg&&!seg.cip&&!seg.storage&&seg.v0>=start&&seg.v0<Math.min(plan.collectEnd,covered);
 const tmp=el('div',{html:flowScheme()});
 litScheme(tmp,seg,seg?.b0||0,collecting);
 tmp.querySelector('#colTag').textContent=col.technique;
 if(!sys?.collector)tmp.querySelectorAll('#bx-frac,#fp-frac,text[x="180"]').forEach(n=>n.remove());
 if(!sys?.samplePump)tmp.querySelectorAll('#bx-smp,#fp-smp,text[y="17"]').forEach(n=>n.remove());
 tmp.querySelectorAll('[id]').forEach(n=>n.id='editor-'+n.id);
 tmp.querySelectorAll('[marker-end]').forEach(n=>n.setAttribute('marker-end','url(#editor-ar)'));
 host.append(tmp.firstChild);
 pb$('#pictureLabel').textContent=(sys?.name||'')+' · '+(seg?'Start of '+seg.label:'Overview')
}
function editorMenu(anchor,entries,point){
 const pop=el('div',{class:'editorPop',popover:'auto'});
 for(const [label,action,flag] of entries){
  const cmd=typeof action==='string'?pb$('#'+action):null;
  const b=button(label,()=>{pop.hidePopover();if(cmd)cmd.click();else action();anchor?.focus?.({preventScroll:true})});
  if(cmd)b.disabled=cmd.disabled;
  if(flag!=null)b.setAttribute('aria-pressed',String(flag));
  pop.append(b)
 }
 pb$('#instrument').append(pop);pop.ontoggle=e=>{if(e.newState==='closed')pop.remove()};pop.showPopover();
 const box=anchor.getBoundingClientRect();
 pop.style.left=Math.max(4,Math.min(point?.clientX??box.left,innerWidth-pop.offsetWidth-5))+'px';
 pop.style.top=Math.max(4,Math.min(point?.clientY??box.bottom,innerHeight-pop.offsetHeight-5))+'px';
 pop.querySelector('button:enabled')?.focus()
}
function editorMenus(){
 const bar=pb$('#methodMenu');
 const menus={
 File:()=>[['New method…','mNew'],['Open method…','mOpen'],['Save','mSave'],['Save As…','mAs'],['Revert to saved','mRevert'],['Import…','mImport'],['Export','mExport'],['Delete saved method','mDel']],
 Edit:()=>[['Undo','mUndo'],['Redo','mRedo'],['Check method','mCheck'],['Method notes',()=>choosePage('notes')]],
 View:()=>[...Object.entries(paneNames).map(([id,label])=>[label,()=>{
  const chosen=Object.keys(paneNames).filter(k=>k===id?pb$('#'+k).hidden:!pb$('#'+k).hidden);paneLayout(chosen)
 },!pb$('#'+id).hidden]),['Restore to Default',()=>paneLayout([...standardPanes])]],
 Phases:()=>[['Insert Phase from Library','insertPhase'],['Duplicate phase','mCopy'],['Move up','mUp'],['Move down','mDown'],['Remove phase','mDrop'],['Save to Phase Library…','mKeep']],
 Method:()=>[['Start Protocol…',configureStart],['Method queue…',()=>batch?pbToast('Queue in progress.'):queueDialog()],['Variable List',()=>choosePage('vars')],['Method Summary',()=>choosePage('summary')],['Send to System Control','mRunNow']]
 };
 for(const [label,entries] of Object.entries(menus)){
  const b=button(label,()=>editorMenu(b,entries()));b.setAttribute('aria-haspopup','true');bar.append(b)
 }
 bar.append(el('span',{id:'editorTitle'}));
 pb$('#mOpen').onclick=()=>{
  if(pb$('#navPanel').hidden)paneLayout(Object.keys(paneNames).filter(k=>k==='navPanel'||!pb$('#'+k).hidden));
  pb$('#mFilter').value='';navigatorList();pb$('#mFilter').focus()
 };
 pb$('#insertPhase').onclick=()=>{if(MED.libraryChoice)addPhase(MED.libraryChoice)};
 paneLayout()
}
function choosePage(page){MED.page=page;renderMethod()}
function selectTile(row,p){
 $$('#lib .tile button:first-child').forEach(b=>b.setAttribute('aria-pressed',String(b===row.firstChild)));
 MED.libraryChoice=p;pb$('#insertPhase').disabled=!MED.draft
}

function buildMethod(){
 const root=pb$('#m-method');
 root.innerHTML=`<div id="methodMenu"></div><div class="toolbar" id="mTools">
 <button id="mNew" class="i-btn">New…</button><button class="i-btn" id="mOpen">Open…</button><button id="mSave" class="i-btn">Save</button><button id="mAs" class="i-btn">Save As…</button>
 <div class="sep"></div><button id="mUndo" class="i-btn">↶ Undo</button><button id="mRedo" class="i-btn">↷ Redo</button>
 <div class="sep"></div><button class="i-btn" id="mImport">Import…</button><button class="i-btn" id="mExport">Export</button>
 <span class="grow"></span><span id="mDirty"></span><button class="i-btn" id="mCheck">Check method</button>
 <button class="i-btn i-primary" id="mRunNow" title="Simulator only. On an instrument, open the saved method in System Control.">Send to System Control →</button><span class="simOnly" title="Simulator only">sim</span></div>
 <div class="panes" id="workbench">
 <div id="methodSide"><div class="pane" id="navPanel"><h2>Method Navigator</h2><input type="search" id="mFilter" placeholder="Find a method or folder" aria-label="Filter methods"><div id="methods" class="body flush"></div><div class="edbar"><button class="i-btn sm" id="mRevert">Revert</button><button class="i-btn sm" id="mDel">Delete saved method</button></div></div>
 <div class="pane" id="libraryPanel"><h2>Phase Library</h2><div id="lib" class="body flush"></div><div class="edbar" id="libFoot"><button id="insertPhase" class="i-btn" disabled>Insert</button></div></div></div>
 <div class="pane" id="outlinePanel"><h2>Method Outline <span class="right" id="mCount"></span></h2>
 <div id="draftTitle"></div><div class="body flush" id="mPhases"></div>
 <div class="edbar"><button class="i-btn sm" id="mUp" title="Move up" aria-label="Move up">▲</button><button class="i-btn sm" id="mDown" title="Move down" aria-label="Move down">▼</button><button class="i-btn sm" id="mCopy">Duplicate</button><button class="i-btn sm" id="mDrop">Remove</button></div>
 <div class="edbar"><button class="i-btn sm" id="mKeep">Save to Phase Library…</button></div></div>
 <div class="pane" id="propPanel"><div class="tabs" id="edTabs">
 <button data-page="props">Phase Properties</button><button data-page="text">Text Instructions</button><button data-page="vars">Variable List</button><button data-page="notes">Method Notes</button><button data-page="summary">Summary</button></div>
 <div id="mParams" class="body"></div></div>
 <div class="pane" id="graphPanel"><h2>Method gradient <span id="mStats" class="right"></span><select id="mAxis" aria-label="Gradient axis"><option>mL</option><option>CV</option><option>min</option></select></h2>
 <div id="mChart"></div><div id="graphKey"><b><i></i>% B</b><span><i class="dash"></i>Conductivity (mS/cm)</span> Drag the blue tab for length or circles for % B.</div></div>
 <div class="pane" id="picturePanel" hidden><h2>Process Picture <span class="right" id="pictureLabel"></span></h2><div id="methodPicture"></div></div></div><div id="mStatus" role="status"></div>`;
 pb$('#mFilter').oninput=navigatorList;
 pb$('#mNew').onclick=newMethodDialog;pb$('#mSave').onclick=()=>saveMethod();
 pb$('#mAs').onclick=saveAsDialog;
 pb$('#mUndo').onclick=()=>historyStep('undo','redo');pb$('#mRedo').onclick=()=>historyStep('redo','undo');
 pb$('#mAxis').onchange=gradient;
 pb$('#mCheck').onclick=()=>{MED.page='summary';renderMethod()};
 pb$('#mRevert').onclick=()=>{
  const saved=DB.methods.find(x=>x.id===MED.draft?.id);
  if(saved&&confirm('Discard changes and reopen the saved method?'))openMethod(saved)
 };
 pb$('#mDel').onclick=()=>{
  if(!canSave())return pbToast('An Observer profile cannot delete saved methods.');
  const m=MED.draft;if(queueLocked(m?.id)||activeRun()&&!recording&&RUN.options?.method?.id===m?.id)return pbToast('This method is in use. Finish the run before deleting it.');
  if(!m||!confirm('Delete '+m.name+' and discard its draft?'+(DB.queue.includes(m.id)?' All entries for this method will be removed from the queue.':'')))return;
  const oldQueue=DB.queue,oldMethods=DB.methods;
  DB.queue=DB.queue.filter(id=>id!==m.id);DB.methods=DB.methods.filter(x=>x.id!==m.id);audit('Deleted method',m.name);
  if(!saveDB()){DB.events.shift();DB.queue=oldQueue;DB.methods=oldMethods;return}
  openMethod(DB.methods[0]);syncMethods();
 };
 pb$('#mRunNow').onclick=()=>{
  if(activeRun()||recording)return pbToast('Finish the current run and return to Simulation first.');
  if(!MED.draft)return;
  if(dirty()&&DB.methods.some(m=>m.id===MED.draft.id)&&!confirm('Save the changes to '+MED.draft.name+' and send it to System Control? The saved method will be replaced.'))return;
  if(!saveMethod())return;
  switchModule('control');syncMethods(MED.draft.id);
  pbToast(pb$('#btnRun').disabled?'Method loaded. Control access is required to run it.':'Method ready. Select Run to review the Start Protocol.');
 };
 pb$('#mUp').onclick=()=>movePhase(-1);pb$('#mDown').onclick=()=>movePhase(1);
 pb$('#mCopy').onclick=()=>addPhase(chosen());
 pb$('#mDrop').onclick=()=>{const p=chosen();if(!p||p.type==='settings')return;edit(()=>{const a=MED.draft.phases,i=a.indexOf(p);a.splice(i,1);MED.phaseId=a[i-1].id})};
 pb$('#mKeep').onclick=keepPhase;
 pb$('#mExport').onclick=()=>download((MED.draft?.name.trim()||'practice-method')+'.json','application/json',JSON.stringify({format:'CPB-method-1',method:MED.draft},null,2));
 pb$('#mImport').onclick=importMethod;
 $$('#edTabs button').forEach(b=>b.onclick=()=>{MED.page=b.dataset.page;renderMethod()});
 pb$('#mPhases').ondragover=e=>e.preventDefault();
 pb$('#mPhases').ondrop=e=>{
  e.preventDefault();const target=e.target.closest('[data-index]');
  if(!MED.draft)return;let i=target?+target.dataset.index:MED.draft.phases.length;
  if(target&&e.clientY>target.getBoundingClientRect().top+target.offsetHeight/2)i++;
  i=Math.max(1,i);
  const drag=MED.drag;if(!drag)return;
  if(drag.newPhase)addPhase(drag.newPhase,i);
  else{const a=MED.draft.phases,from=a.findIndex(p=>p.id===drag.id);if(from<1)return;
   edit(()=>{const p=a.splice(from,1)[0];a.splice(i>from?i-1:i,0,p);MED.phaseId=p.id;MED.page='props'})}
 };
 root.ondragend=()=>{MED.drag=null;$$('#mPhases .i-over').forEach(x=>x.classList.remove('i-over'))};
 MED.observer?.disconnect();MED.observer=new ResizeObserver(gradient);MED.observer.observe(pb$('#mChart'));
 editorMenus();phaseLibrary();openMethod(DB.methods[0]);MED.touched=false;
}
function syncMethods(id){
 if(activeRun()||recording){MED.pending=true;return}
 MED.pending=false;
 const ms=pb$('#ctlMethod'),old=id||ms.value;
 ms.replaceChildren(...DB.methods.map(m=>el('option',{value:m.id},m.name+' — '+(DB.columns.find(c=>c.id===m.column)?.name||''))));
 const manual=DB.systems.find(s=>'manual:'+s.id===old);
 if(manual){manualSelection(manual);if(!RUN.sim||id)showPreview();else {connectionState();related()}return}
 if(DB.methods.some(m=>m.id===old))ms.value=old;
 if(!DB.methods.length){
  RUN.result=null;RUN.sim=null;RUN.i=0;setState('idle');drawReadouts();pb$('#sbSystem').textContent='System: '+curSystem().name;pb$('#sbColumn').textContent='Column: '+curColumn().name;pb$('#ctlLog').replaceChildren();
  pb$('#plotTitle').textContent='No saved methods';pb$('#points').textContent='';
  RUN.chart.set({series:[],marks:[],shade:[],fractions:[],zoom:null});
 }else if(id||!RUN.sim||ms.value!==old)showPreview();else {connectionState();related()}
}
function openMethod(m,fresh=false){
 if(m)MED.touched=true;   /* the student has a method open in front of them */
 MED.draft=m?structuredClone(m):null;MED.phaseId=m?.phases[0].id;MED.base=fresh?'':pbSnapshot();
 MED.page='props';MED.undo=[];MED.redo=[];MED.group=null;renderMethod();
}
function edit(fn,target){
 if(!target||MED.group!==target){
  MED.undo.push([pbSnapshot(),MED.phaseId]);if(MED.undo.length>80)MED.undo.shift();
 }
 MED.group=target;MED.redo=[];fn();
 if(target)refreshDraft();else renderMethod();
}
function historyStep(from,to){
 const item=MED[from].pop();if(!item)return;
 MED[to].push([pbSnapshot(),MED.phaseId]);MED.draft=JSON.parse(item[0]);MED.phaseId=item[1];MED.group=null;
 // The system in an earlier edit may have been deleted since.
 if(MED.draft&&!DB.systems.some(s=>s.id===MED.draft.system)){MED.draft.system=curSystem().id;pbToast('The earlier system was deleted. This draft now uses '+curSystem().name+'.')}
 renderMethod();
}
function saveMethod(){
 const m=MED.draft;if(!m)return false;
 if(!canSave()){pbToast('An Observer profile can edit and replay a method but cannot save one. Switch to an Operator or Administrator profile to save.');return false}
 if(queueLocked(m.id)){pbToast('This method is in the running queue. Use Save As to make a separate copy.');return false}
 const issues=checkMethod();
 if(issues.length){MED.page='summary';renderMethod();pbToast(issues[0]);return false}
 const copy=structuredClone(m),index=DB.methods.findIndex(x=>x.id===m.id);
 lockInlet(copy);
 copy.name=copy.name.trim();copy.folder=methodFolder(copy);
  const previous=DB.methods[index];
  if(previous&&!dirty())return true;
  copy.revision=(previous?.revision||0)+1;copy.author=curUser().name;copy.modified=nowStamp();
 if(index<0)DB.methods.push(copy);else DB.methods[index]=copy;audit('Saved method',copy.name,copy.folder+' · Revision '+copy.revision);
 if(!saveDB()){DB.events.shift();if(index<0)DB.methods.pop();else DB.methods[index]=previous;return false}
 MED.draft=structuredClone(copy);MED.base=pbSnapshot();renderMethod();syncMethods();return true;
}
function saveAsDialog(){
 const m=MED.draft,input=el('input',{id:'saveName',type:'text',value:m.name+' copy'}),folder=el('input',{id:'saveFolder',type:'text',value:m.folder||'Methods'});
 const err=el('div',{role:'alert'});
 controlWindow('Save Method As',[field('Name',input),field('Folder',folder),err],'Save',()=>{
  const original=structuredClone(m);
  MED.draft={...structuredClone(m),id:pbUid(),created:nowStamp(),name:input.value,folder:folder.value};
  if(!saveMethod()){err.textContent=checkMethod()[0]||'Could not save the copy.';MED.draft=original;renderMethod();return false}
  openMethod(MED.draft);pb$('#mFilter').value='';navigatorList();
 },'saveMethodAs');
}
function navigatorList(){
 const box=pb$('#methods'),q=pb$('#mFilter').value.toLowerCase();box.replaceChildren();
 const groups=new Map();
 for(const m of DB.methods){
  const dir=m.folder||'Methods';if(!(dir+' '+m.name).toLowerCase().includes(q))continue;
  /* The method name check folds case, so two spellings of one folder are one folder here too. */
  const key=dir.toLowerCase();
  if(!groups.has(key))groups.set(key,{name:dir,items:[]});groups.get(key).items.push(m);
 }
 for(const [,{name:folder,items:methods}] of groups){
  const tree=el('details',{open:true},el('summary',{},folder+'  ('+methods.length+')'));
  for(const m of methods)tree.append(el('button',{class:m.id===MED.draft?.id?'current':'',onclick:()=>{if(m.id!==MED.draft?.id&&canReplace())openMethod(m)}},m.name));
  box.append(tree);
 }
 if(!groups.size)box.append(el('div',{class:'i-empty'},DB.methods.length?'No methods match':'No saved methods'));
 if(DB.queue.length&&'method queue'.includes(q))box.append(button('Method queue ('+DB.queue.length+')',()=>batch?pbToast('Queue in progress.'):queueDialog()))
}
function addPhase(template,at){
 const a=MED.draft?.phases;if(!a||!template||template.type==='settings')return;
 const p=structuredClone(template);p.id=pbUid();
 const i=at??(chosen()?a.indexOf(chosen())+1:a.length);
 edit(()=>{a.splice(i,0,p);MED.phaseId=p.id;MED.page='props'});
 pb$('#mPhases .i-sel')?.scrollIntoView({block:'nearest'});
}
function movePhase(dir){
 const a=MED.draft.phases,i=a.indexOf(chosen());if(i<1||i+dir<1||i+dir>=a.length)return;
 edit(()=>{a.splice(i+dir,0,a.splice(i,1)[0])});
}
function dragItem(node,data){
 node.draggable=true;node.ondragstart=e=>{MED.drag=data;e.dataTransfer.setData('text/plain','phase');e.dataTransfer.effectAllowed=data.id?'move':'copy'};
}
function phaseLibrary(){
 const box=pb$('#lib');box.replaceChildren();MED.libraryChoice=null;pb$('#insertPhase').disabled=true;
 function tile(p,personal){
  const row=el('div',{class:'tile'},el('button',{onclick:()=>selectTile(row,p),ondblclick:()=>addPhase(p),onkeydown:e=>{if(e.key==='Enter'){e.preventDefault();selectTile(row,p);addPhase(p)}},oncontextmenu:e=>{e.preventDefault();selectTile(row,p);editorMenu(row,[['Insert','insertPhase']],e)},title:'Select, then click Insert or double-click'},el('i',{style:'background:'+PHASE_TYPES[p.type].colour}),phaseLabel(p)));
  if(personal&&canSave())row.append(button('×',()=>{if(!canSave())return;DB.library=DB.library.filter(x=>x!==p);saveDB();phaseLibrary()},'Remove from library'));
  dragItem(row,{newPhase:p});box.append(row);
 }
 if(DB.library?.length){box.append(el('strong',{},'Personal'));DB.library.forEach(p=>tile(p,true));box.append(el('strong',{},'Predefined'))}
 for(const [type,t] of Object.entries(PHASE_TYPES)){
  if(t.fixed)continue;
  const p=Object.fromEntries(t.fields.map(([k,,,v])=>[k,v??(k==='mode'?'loop':'water')]));
  if(type==='cip')p.inletA='naoh';if(type==='storage')p.inletA='etoh20';
  tile({type,p});
 }
}
function keepPhase(){
 if(!canSave())return pbToast('An Observer profile cannot save phases to the library.');
 const p=chosen(),name=el('input',{type:'text',value:phaseLabel(p)});
 const err=el('div',{role:'alert'});
 controlWindow('Personal Phase Library',[field('Phase name',name),err],'Save',()=>{
  if(!name.value.trim()){err.textContent='Enter a phase name.';return false}
  (DB.library??=[]).push({...structuredClone(p),label:name.value.trim()});saveDB();phaseLibrary();
 },'personalPhase');
}

function methodFolder(m){return m.folder?.trim()||'Methods'}
function checkMethod(m=MED.draft){
 const issues=[];
 if(!m)return ['Create or open a method.'];
 if(m.startPages!=null&&!Array.isArray(m.startPages))issues.push('Review Start Protocol.');
 if(!m.name.trim()||/[<>:"/\\|?*]/.test(m.name))issues.push('Enter a valid method name.');
 if(badName(methodFolder(m)))issues.push('Enter a valid folder name. '+NAME_RULE);
 if(DB.methods.some(x=>x.id!==m.id&&x.name.trim().toLowerCase()===m.name.trim().toLowerCase()&&methodFolder(x).toLowerCase()===methodFolder(m).toLowerCase()))issues.push('Choose a unique method name in this folder.');
 if(m.phases.length>300)issues.push('The simulator supports up to 300 phases per method.');
 if(m.phases.length<2)issues.push('Add at least one phase from the library.');
 if(m.phases.filter(p=>p.type==='sample').length>1)issues.push('The simulator supports one sample application per method.');
 for(const [i,ph] of m.phases.entries()){
  const fail=t=>issues.push((i+1)+' · '+phaseLabel(ph)+' — '+t);
  for(const [key,label,,dv] of PHASE_TYPES[ph.type].fields){
   const v=ph.p[key];
   if(typeof dv!=='number'||(key==='loopSize'||key==='emptyLoop')&&ph.p.mode==='pump')continue;
   if(key==='condComp'&&v==null)continue;       /* saved before v1.6.7: off */
   if(!Number.isFinite(v)||Math.abs(v)>1e6)fail('Check '+label+'.');
   else if(key==='temp'&&(v<COND_T_MIN||v>COND_T_MAX))fail('Enter a temperature from '+COND_T_MIN+' to '+COND_T_MAX+' °C.');
   else if(key==='condComp'&&(v<0||v>COND_COMP_MAX))fail('Enter a conductivity compensation from 0 to '+COND_COMP_MAX+' % per degree. 0 is off.');
   else if(['volume','sampleVol','flow','pressureLimit','loopSize','uvWave'].includes(key)&&v<=0)fail(label+' must be positive.');
   else if(['pctB','startB','endB'].includes(key)&&(v<0||v>100))fail('Enter a percentage from 0 to 100.');
   else if(key==='contact'&&v<0)fail('Contact time must be non-negative.');
  }
 }
 const reason=incompatible(m);if(reason)issues.push(reason);
 return issues;
}
/* Column limits are advice, not errors, so a student can still run the method and see the alarm. */
function columnWarnings(m=MED.draft,sample){
 const s=m?.phases[0]?.p,col=DB.columns.find(c=>c.id===m?.column),out=[];
 if(s&&col&&s.flow>col.maxFlow)out.push('Flow '+s.flow+' mL/min is above the '+col.maxFlow+' mL/min limit of '+col.name+'.');
 if(s&&col&&s.pressureLimit>col.maxPressure)out.push('The pressure limit of '+s.pressureLimit+' MPa is above the '+col.maxPressure+' MPa limit of '+col.name+'.');
 /* What the run would reach, before the student starts it. Walk the expanded
    method segments with the same shared helper as simulate(), so the editor
    reports the first phase that exceeds the limit (and any later higher peak). */
 if(s&&col&&Number.isFinite(+s.flow)&&+s.flow>0){
  const flow=+s.flow;
  const limit=Number.isFinite(+s.pressureLimit)&&+s.pressureLimit>0?+s.pressureLimit:+col.maxPressure;
  const fouling=+col.fouling||1;
  const hasSamplePhase=(m?.phases||[]).some(ph=>ph.type==='sample');
  const activeSample=sample!==undefined?sample
   :(hasSamplePhase&&typeof sampleById==='function'?sampleById(pb$('#ctlSample')?.value):null);
  const {segs}=expandMethod(m,col);
  const pw=walkSegmentPressures(segs,col,flow,+s.temp,fouling,limit,activeSample,{useSample:!!activeSample});
  if(pw.haltSeg&&pw.haltPressure>limit+1e-9){
   const firstLabel=pw.haltSeg.label||'First phase';
   const peakLabel=pw.peakLabel||'a later phase';
   const peakHigher=pw.predAt?.seg&&pw.predAt.seg!==pw.haltSeg&&pw.predPressure>pw.haltPressure+0.005;
   const firstSampleClause=pw.haltSample&&activeSample?' (with '+activeSample.name+')':'';
   const peakSampleClause=peakHigher&&pw.peakSample&&activeSample?' (with '+activeSample.name+')':'';
   const laterNote=peakHigher?' (peaking later at about '+pw.predPressure.toFixed(2)+' MPa in '+peakLabel+peakSampleClause+')':'';
   const bufferNote=hasSamplePhase&&!activeSample?' (assuming buffer viscosity; select a sample in System Control to include sample viscosity)':'';
   const safeLimit=Math.max(0,limit-0.012);
   const safeRaw=safeLimit/Math.max(pw.predPressure/flow,1e-6);
   const safeText=safeRaw>=0.1?(Math.floor(safeRaw*10)/10).toFixed(1):(Math.floor(safeRaw*100)/100).toFixed(2);
   out.push('At '+s.flow+' mL/min this method first exceeds the '+limit.toFixed(2)+' MPa limit in '+
    firstLabel+firstSampleClause+' at about '+pw.haltPressure.toFixed(2)+' MPa'+laterNote+
    ', so the run alarms and pauses there and collects nothing after it'+bufferNote+
    '. Run at '+safeText+' mL/min or less.');
  }
 }
 const phases=m?.phases||[];
 for(let i=0;i<phases.length;i++){
  const ph=phases[i];
  if(!(ph.type==='cip'||ph.type==='storage'))continue;
  const after=phases.slice(i+1).find(p=>p.p&&'inletA' in p.p);
  const next=phases.slice(i+1).find(p=>p.type!=='cip'&&p.type!=='storage');
  if(next&&(!after||phases.indexOf(after)>phases.indexOf(next)))
   out.push(phaseLabel(ph)+' is followed by '+phaseLabel(next)+', which has no inlet of its own, so the run stays on '+bufById(ph.p.inletA).name+'. Insert an Equilibration after it to change the buffer.');
 }
 for(const ph of phases)if(ph.type==='cip'&&!bufById(ph.p.inletA).cip)out.push(phaseLabel(ph)+' uses '+bufById(ph.p.inletA).name+'. For cleaning in place choose '+(buffers().filter(b=>b.cip).map(b=>b.name).join(' or ')||'a cleaning solution')+'.');
 if(s&&+s.uvWave<240){
  const sys=(DB?.systems||SYSTEM_LIBRARY).find(x=>x.id===m?.system);
  const pathCm=(sys?.uvPath||2)/10;
  const used=[...new Set(phases.flatMap(p=>[p.p?.inletA,p.p?.inletB]).filter(Boolean))].map(bufById).filter(b=>b&&!b.cip&&!b.store);
  const worstMau=used.reduce((a,b)=>Math.max(a,(bufAbsAt(b,+s.uvWave)-(+b.a280||0))*1000*pathCm),0);
  if(worstMau>20)out.push('At '+s.uvWave+' nm the selected buffers absorb about '+Math.round(worstMau)+' mAU in the '+(sys?.uvPath||2)+' mm flow cell before any protein elutes.');
 }
 return out
}
function field(title,input){return el('label',{class:'i-f'},el('span',{},title),input)}
function bind(target,key,options=null,kind='text'){
 function update(e){
  const input=e.target;
  edit(()=>{target[key]=kind==='checkbox'?input.checked:kind==='number'?(input.value===''?'':Number(input.value)):input.value},input);
 }
 const attrs={'data-field':key,oninput:update,onblur:()=>MED.group=null};
 if(options)return el('select',attrs,...options.map(([v,name])=>el('option',{value:v,selected:v===target[key]},name)));
 if(kind==='textarea')return el('textarea',{...attrs,rows:6},target[key]||'');
 if(kind==='checkbox')return el('input',{...attrs,type:kind,checked:target[key]!==false});
 return el('input',{...attrs,type:kind,step:'any',value:target[key]??(key==='condComp'?0:'')});
}
function lockInlet(m){
 const sys=DB.systems.find(s=>s.id===m.system);
 for(const ph of m.phases)if(ph.type==='sample'&&usesLine(ph.p)&&!ph.p.sampleLine)ph.p.sampleLine=sampleLines(sys)[0]
}
function sampleLines(sys){
 if(!sys?.samplePump)return [];
 return sys.sampleValve?['S1','S2','S3','S4','S5','S6','S7']:['Sample pump']
}
function usesLine(p){return p.mode==='pump'||p.mode==='loop'&&p.fillBy==='pump'}
function sampleSummary(p,sys){
 const line=p.sampleLine||(sys?.sampleValve==null?'Inlet not recorded':sampleLines(sys)[0]||'Unavailable');
 if(p.mode==='pump')return 'Pump Injection · '+line+' · '+p.sampleVol+' mL';
 return 'Loop Injection · '+(p.fillBy==='pump'?'Sample pump load · '+line:'Manual load')+' · '+p.loopSize+' mL loop · '+p.sampleVol+' mL sample · Empty loop with '+emptyVolume(p)+' mL'
}
function sampleError(p,sys){
 if(p.mode==='loop'&&p.fillBy&&!['pump','manual'].includes(p.fillBy))return 'Choose how to fill the loop.';
 if(!['pump','loop'].includes(p.mode))return 'Choose an injection route.';
 if(usesLine(p)){
  if(!sys?.samplePump)return 'Selected system has no sample pump.';
  if(p.sampleLine&&!sampleLines(sys).includes(p.sampleLine))return 'Choose a sample inlet installed on this system.'
 }
 if(!Number.isFinite(p.sampleVol)||p.sampleVol<=0)return 'Enter a positive sample volume.';
 if(p.mode==='loop'){
  if(!sys?.loops.includes(p.loopSize))return 'Select a loop size from System Properties.';
  if(p.sampleVol>p.loopSize)return 'The sample exceeds the selected virtual loop capacity.';
  const empty=emptyVolume(p);
  if(!(Number.isFinite(empty)&&empty>0&&empty<=1e6))return 'Check the Empty loop with volume.';
  if(empty<p.loopSize)return 'Empty the loop with at least the loop volume ('+p.loopSize+' mL). A smaller volume leaves sample in the loop.';
  if(empty>10*p.loopSize)return 'The Empty loop with volume is more than ten times the loop capacity.'
 }
 return ''
}
function sampleControls(p,sys,change){
 const inputs=[],lines=sampleLines(sys);
 function select(key,title,pairs,value){
  const node=el('select',{'data-field':key,onchange:e=>change(key,key==='loopSize'?+e.target.value:e.target.value)});
  if(!pairs.some(([v])=>v===value))node.append(el('option',{value:'',disabled:true,selected:true},'Unavailable · select another'));
  pairs.forEach(([v,t])=>node.append(el('option',{value:v,selected:v===value},t)));
  inputs.push(field(title,node))
 }
 function number(key,title,value){
  const node=el('input',{type:'number',step:'any',min:0,value,'data-field':key,oninput:e=>{
   change(key,e.target.value===''?'':e.target.valueAsNumber,e.target);
   if(key==='sampleVol'){   /* Empty loop with follows it, so show the number that will run */
    const box=e.target.closest('.inputGrid')||e.target.closest('#mParams'),o=box&&box.querySelector('[data-field=emptyLoop]');
    if(o&&o!==document.activeElement&&p.emptyLoop!=null)o.value=p.emptyLoop;
   }}});
  inputs.push(field(title+' (mL)',node))
 }
 select('mode','Injection',[['loop','Loop Injection'],...(sys.samplePump?[['pump','Pump Injection']]:[])],p.mode);
 if(p.mode==='loop'){
  select('fillBy','Fill the loop using',[['manual','Manual load'],...(sys.samplePump?[['pump','Sample pump']]:[])],p.fillBy||'manual');
  select('loopSize','Capillary loop capacity',sys.loops.map(v=>[v,v+' mL']),p.loopSize)
 }
 if(usesLine(p))select('sampleLine','Sample inlet',lines.map(v=>[v,v]),p.sampleLine||lines[0]);
 number('sampleVol','Sample volume',p.sampleVol);
 if(p.mode==='loop'){number('emptyLoop','Empty loop with',emptyVolume(p));
  inputs.push(el('p',{class:'i-hint'},'A real system needs at least one loop volume to push the sample out. The trainer applies the whole sample whatever you enter (sim).'));}
 return inputs
}
function updateRoute(p,sys,key,value){
 const least=v=>Math.max(v||0,p.loopSize||0);
 const followed=p.emptyLoop==null||p.emptyLoop===p.sampleVol||p.emptyLoop===least(p.sampleVol);
 if(p.mode==='loop'&&p.emptyLoop==null)p.emptyLoop=least(p.sampleVol);
 if(key==='sampleVol'&&followed&&value!=='')p.emptyLoop=least(value);
 p[key]=value;
 if(key==='loopSize'&&p.mode==='loop')p.emptyLoop=Math.min(Math.max(p.emptyLoop||0,value),10*value);
 if(key==='mode'&&value==='loop'){
  if(!sys.loops.includes(p.loopSize))p.loopSize=sys.loops.find(n=>n>=p.sampleVol)||sys.loops.at(-1);
  p.emptyLoop=Math.max(p.emptyLoop||0,p.sampleVol,p.loopSize||0);
  if(!sys.samplePump)p.fillBy='manual'
 }
 if(usesLine(p)&&!p.sampleLine)p.sampleLine=sampleLines(sys)[0]
}
function editInjection(phase){
 const draft=structuredClone(phase.p),sys=DB.systems.find(s=>s.id===MED.draft.system);
 const grid=el('div',{class:'inputGrid'}),err=el('div',{role:'alert'});
 const draw=()=>grid.replaceChildren(...sampleControls(draft,sys,(k,v,input)=>{updateRoute(draft,sys,k,v);if(!input)draw()}));
 draw();controlWindow('Edit instruction · Injection valve',[grid,err],'Apply',()=>{
  const issue=sampleError(draft,sys);if(issue){err.textContent=issue;return false}
  if(JSON.stringify(draft)===JSON.stringify(phase.p))return;   /* nothing was changed, so nothing is edited */
  edit(()=>{phase.p=draft;phase.textEdited=true;MED.phaseId=phase.id})
 },'instructionEdit')
}
function instructionEditor(phase,kind,fields){
 if(kind==='Injection valve')return editInjection(phase);
 const draft=structuredClone(phase),inputs=fields.map(([key,label,unit,dv])=>{
  const options=key==='mode'?[['loop','Capillary loop'],['pump','Sample pump']]:key.startsWith('inlet')?buffers().map(b=>[b.id,b.name]):null;
  const input=options?el('select',{},...options.map(([v,name])=>el('option',{value:v,selected:v===phase.p[key]},name))):
   typeof dv==='boolean'?el('input',{type:'checkbox',checked:phase.p[key]!==false}):el('input',{type:'number',step:'any',value:phase.p[key]});
  input.dataset.key=key;return field(label+(unit?' ('+unit+')':''),input)
 });
 const error=el('div',{role:'alert'});
 controlWindow('Edit instruction · '+kind,[el('h3',{},phaseLabel(phase)),...inputs,error],'Apply',()=>{
  for(const input of $$('#instructionEdit [data-key]')){
   const key=input.dataset.key;
   if(input.type==='number'&&!Number.isFinite(input.valueAsNumber)){error.textContent='Enter a number.';return false}
   draft.p[key]=input.type==='checkbox'?input.checked:input.type==='number'?input.valueAsNumber:input.value
  }
  if(JSON.stringify(draft.p)===JSON.stringify(phase.p))return;
  const pos=MED.draft.phases.indexOf(phase);
  const proposed=structuredClone(MED.draft);proposed.phases[pos]=draft;
  const before=new Set(checkMethod()),issue=checkMethod(proposed).find(t=>t.startsWith((pos+1)+' · ')||!before.has(t));
  if(issue){error.textContent=issue;return false}
  edit(()=>{phase.p=draft.p;MED.phaseId=phase.id;if(phase.type!=='settings')phase.textEdited=true})
 },'instructionEdit')
}
function phaseFields(p){
 if(p.type==='sample'){
  const sys=DB.systems.find(s=>s.id===MED.draft.system);
  return [...sampleControls(p.p,sys,(k,v,target)=>edit(()=>updateRoute(p.p,sys,k,v),target)),field('Collect flowthrough',bind(p.p,'collectFT',null,'checkbox'))]
 }
 return PHASE_TYPES[p.type].fields.map(([key,label,unit,dv])=>{
  const options=key.startsWith('inlet')?buffers().map(b=>[b.id,b.name]):null;
  const input=bind(p.p,key,options,typeof dv==='number'?'number':'text');
  const extra=['contact'].includes(key)?' · metadata only':'';
  return field(label+(unit?' ('+unit+')':'')+extra,input);
 });
}
function renderMethod(){
 const m=MED.draft,p=chosen(),box=pb$('#mParams');box.replaceChildren();navigatorList();
 $$('#edTabs button').forEach(b=>b.setAttribute('aria-selected',String(MED.page===b.dataset.page)));
 if(!m){box.append(el('div',{class:'i-empty'},'Choose New to create a method.'));refreshDraft();return}
 if(MED.page==='props'){
  if(p?.textEdited&&p.type!=='settings'){
   box.append(el('h3',{},phaseLabel(p)+' · Phase Variables'),el('div',{class:'inputGrid'},...phaseFields(p)),
    button('Return to form view',()=>edit(()=>{delete p.textEdited})),
    el('p',{class:'i-hint'},'Returning to the form keeps the current values. Use Undo to reverse edits.'))
  }else if(!p||p.type==='settings'){
   box.append(el('h3',{},'Method Settings'),el('div',{class:'inputGrid'},
    field('Method name',bind(m,'name')),field('Folder',bind(m,'folder')),
    field('System',bind(m,'system',DB.systems.filter(s=>s.enabled!==false||s.id===m.system).map(s=>[s.id,s.name+(s.enabled===false?' · inactive':'')]))),
    field('Column',bind(m,'column',DB.columns.map(c=>[c.id,c.name]))),
    ...phaseFields(m.phases[0])),el('div',{id:'columnInfo'}));
  }else{
   box.append(el('h3',{},PHASE_TYPES[p.type].label),field('Phase name',bind(p,'label')),el('div',{class:'inputGrid'},...phaseFields(p)));
   pb$('input[data-field=label]',box).placeholder=PHASE_TYPES[p.type].label;
  }
 }else if(MED.page==='vars'){
  for(const ph of m.phases)box.append(el('fieldset',{},el('legend',{},phaseLabel(ph)),el('div',{class:'inputGrid'},...phaseFields(ph))));
 }else if(MED.page==='notes'){
  box.append(el('h3',{},'Method properties'),table(['Property','Value'],[['Created',m.created||'—'],['Last saved',m.modified||'—'],['Saved by',m.author||'—'],['Revision',m.revision||'—']]),field('Method notes',bind(m,'notes',null,'textarea')),el('p',{},'These notes are saved with the method and included in its exported file.'));
 }else if(MED.page==='summary'){
  const plan=expandMethod(m,selectedCol());
  box.append(el('h3',{},'Method check'),el('p',{},'Simulator checks only. Instrument compatibility has not been verified.'));
  for(const issue of checkMethod())box.append(el('div',{class:'issue'},issue));
  const warnings=columnWarnings();
  for(const text of warnings)box.append(el('div',{class:'issue'},text));
  if(!checkMethod().length)box.append(el('div',{class:warnings.length?'i-hint':'pass'},warnings.length?'The method can be saved and run. Review the column limits above first.':'No method errors found.'));
  box.append(table(['Phase','Start (mL)','End (mL)','Time (min)'],plan.segs.map(s=>[s.label,pbFmt(s.v0),pbFmt(s.v1),pbFmt((s.v1-s.v0)/plan.flow)])));
 }else{
  const plan=expandMethod(m,selectedCol());
  const rows=textInstructions(m,selectedCol(),plan),grid=table(['mL','Instruction','Parameters',''],rows.map(r=>[...r,'']));
   grid.id='textGrid';
   let i=0;
   grid.querySelectorAll('tbody tr').forEach((tr,j)=>{
    const kind=rows[j][1];if(kind==='Block')i++;
    /* The collection row is printed at the end of the sample phase, which falls in the next block. */
    const phase=kind==='Fraction collection'?m.phases.find(x=>x.type==='sample'):m.phases[i];
    if(kind==='End_Method'||!phase)return;
    if(kind==='Fraction collection'&&!/^Start, flowthrough|^Start after injection|^Off/.test(rows[j][2]))return;
    const keys={'Flow rate':['flow'],'Alarm pre-column pressure':['pressureLimit'],'UV wavelength':['uvWave'],'Temperature':['temp'],'Conductivity compensation':['condComp'],'Block':['volume','inletA','inletB'],'Injection valve':['mode','loopSize','sampleVol'],'Gradient':['startB','endB'],'Concentration B':['pctB'],'Fraction collection':['collectFT']}[kind]||[];
    const fields=PHASE_TYPES[phase.type].fields.filter(([k])=>keys.includes(k));
    tr.classList.toggle('selectedBlock',phase===p);
    if(kind==='Block')tr.classList.add('blockRow');
    if(fields.length){
     const open=()=>instructionEditor(phase,kind,fields);
     tr.lastChild.append(button('Edit…',open));tr.ondblclick=e=>{if(!e.target.closest('button'))open()}
    }
   });
   box.append(el('p',{class:'i-hint'},'Edit a supported instruction below. This simulator uses structured fields and cannot run instrument code.'),grid);
   const active=grid.querySelector('.selectedBlock');if(active)box.scrollTop=Math.max(0,active.offsetTop-grid.offsetTop-15);
 }
 refreshDraft();
}
function table(headers,rows){
 return el('table',{class:'i-g'},el('thead',{},el('tr',{},...headers.map(x=>el('th',{},x)))),el('tbody',{},...rows.map(r=>el('tr',{},...r.map(x=>el('td',{},String(x)))))));
}
function choosePhase(id){MED.phaseId=id;if(MED.page!=='text')MED.page='props';MED.group=null;renderMethod()}
function refreshDraft(){
 related();
 const m=MED.draft,p=chosen(),a=m?.phases||[],idx=a.indexOf(p),issues=checkMethod();
 pb$('#insertPhase').disabled=!m||!MED.libraryChoice;
 pb$('#editorTitle').textContent=m?(DB.systems.find(s=>s.id===m.system)?.name||'')+'  /  '+methodFolder(m)+'  /  '+(m.name||'Untitled')+(dirty()?' *':''):'';
 drawMethodPicture();
 pb$('#mDirty').textContent=dirty()?'● Unsaved changes':m?.revision?'Revision '+m.revision:m?'Saved':'';
 const caution=columnWarnings()[0];
 pb$('#mStatus').textContent=issues[0]||caution||'Method check passed · Local simulator format';
 pb$('#mStatus').classList.toggle('invalid',!!(issues.length||caution));
 pb$('#mUndo').disabled=!MED.undo.length;pb$('#mRedo').disabled=!MED.redo.length;
 /* A button that disables itself must not leave the keyboard with nothing focused. */
 for(const id of ['#mUndo','#mRedo'])if(pb$(id).disabled&&document.activeElement===pb$(id)){
  const other=pb$(id==='#mUndo'?'#mRedo':'#mUndo');
  (!other.disabled?other:[...pb$(id).parentElement.querySelectorAll('button')].find(b=>!b.disabled&&b.offsetParent!==null))?.focus({preventScroll:true});
 }
 for(const id of ['mSave','mAs','mExport','mCheck','mRunNow'])pb$('#'+id).disabled=!m;
 pb$('#mDel').disabled=!canSave()||!m||!DB.methods.some(x=>x.id===m.id);
 pb$('#mRevert').disabled=pb$('#mDel').disabled||!dirty();
 pb$('#mUp').disabled=idx<2;pb$('#mDown').disabled=idx<1||idx===a.length-1;
 for(const id of ['mCopy','mDrop','mKeep'])pb$('#'+id).disabled=idx<1;
 pb$('#draftTitle').textContent=m?.name||'Untitled';pb$('#mCount').textContent=Math.max(0,a.length-1)+' phases';
 const box=pb$('#mPhases'),top=box.scrollTop;box.replaceChildren();
 a.forEach((ph,i)=>{
  const v=ph.p,t=PHASE_TYPES[ph.type];
  const desc=i===0?v.flow+' mL/min · '+v.pressureLimit+' MPa':ph.type==='sample'?v.sampleVol+' mL · '+v.mode:v.volume+' CV'+(ph.type==='gradient'?' · '+v.startB+' → '+v.endB+' % B':v.pctB!=null?' · '+v.pctB+' % B':'');
  const row=el('button',{class:'phase'+(ph===p?' i-sel':''),'data-index':i,onclick:()=>choosePhase(ph.id)},el('span',{class:'i-sw',style:'background:'+t.colour}),el('span',{class:'seq'},String(i).padStart(2,'0')),el('div',{},el('div',{class:'nm'},ph.textEdited?el('b',{class:'textFlag',title:'Edited in Text Instructions'},'Edited as text'):null,phaseLabel(ph)),el('div',{class:'dt'},desc)));
  if(i)dragItem(row,{id:ph.id});row.ondragover=e=>{e.preventDefault();row.classList.add('i-over')};row.ondragleave=()=>row.classList.remove('i-over');
  box.append(row);
 });
 box.scrollTop=top;
 if(pb$('#columnInfo'))pb$('#columnInfo').textContent=selectedCol().technique+'  ·  '+selectedCol().cv+' mL / CV  ·  '+selectedCol().maxFlow+' mL/min maximum';
 gradient();
}
function importMethod(){
 if(!canReplace())return;
 const input=el('input',{type:'file',accept:'.json'});
 input.onchange=async()=>{
  try{
   const f=input.files[0];if(!f||f.size>1000000)throw Error();
   const obj=JSON.parse(await f.text()),raw=upgradeIds(obj.method);
   if(obj.format!=='CPB-method-1'||!DB.columns.some(c=>c.id===raw.column)||!DB.systems.some(s=>s.id===raw.system)||!Array.isArray(raw.phases)||!raw.phases.length||raw.phases.length>300)throw Error();
   const m={id:pbUid(),name:String(raw.name||'Imported')+' copy',column:raw.column,system:raw.system,created:nowStamp(),notes:String(raw.notes||''),folder:String(raw.folder||'Methods'),phases:raw.phases.map((ph,i)=>{
    if(!Object.hasOwn(PHASE_TYPES,ph.type)||(ph.type==='settings')!==(i===0))throw Error();
    const p={};
    for(const [k,,,dv] of PHASE_TYPES[ph.type].fields){
     const v=ph.p[k]??dv;
     // A blank number stays blank, and Check method reports it.
     if(typeof dv==='number'&&v===''){p[k]=v;continue}
     if(k.startsWith('inlet')&&!buffers().some(b=>b.id===v)||k==='mode'&&!['pump','loop'].includes(v)||typeof dv==='number'&&(!Number.isFinite(v)||Math.abs(v)>1e6)||typeof dv==='boolean'&&typeof v!=='boolean')throw Error();
     p[k]=v;
    }
    if(ph.type==='sample'){
     for(const key of ['fillBy','sampleLine','emptyLoop'])if(ph.p[key]!=null)p[key]=ph.p[key];
     if(p.fillBy&&!['manual','pump'].includes(p.fillBy)||p.sampleLine&&typeof p.sampleLine!=='string'||p.emptyLoop!=null&&p.emptyLoop!==''&&!Number.isFinite(p.emptyLoop))throw Error()
    }
    return {id:pbUid(),type:ph.type,label:String(ph.label||''),p,...(ph.textEdited===true?{textEdited:true}:{})};
   })};
   if(Array.isArray(raw.startPages)&&raw.startPages.every(v=>v==='Review'||Object.hasOwn(START_PAGES,v)))m.startPages=raw.startPages;
   if(typeof raw.question==='string')m.question=raw.question.slice(0,100);
   openMethod(m,true);const issue=checkMethod()[0];
   pbToast('Imported as an unsaved copy.'+(issue?' To fix before saving: '+issue:''),issue?6000:2600);
  }catch{pbToast('Select a valid Practice Bench method JSON file.')}
 };input.click();
}
function instrumentBeforeUnload(e){if(MODE!=='instrument')return;if(dirty()||activeRun()){e.preventDefault();e.returnValue=''}}
function instrumentMethodKeys(e){
 if(MODE!=='instrument')return;
 if(!pb$('#m-method.i-on')||pb$('dialog[open]')||!(e.ctrlKey||e.metaKey))return;
 const k=e.key.toLowerCase();
 if(k==='s'){e.preventDefault();pb$(e.shiftKey?'#mAs':'#mSave').click()}
 if(!e.target.closest('input,textarea')&&['z','y'].includes(k)){e.preventDefault();pb$(k==='y'||e.shiftKey?'#mRedo':'#mUndo').click()}
}

function gradient(){
 const host=pb$('#mChart'),m=MED.draft;if(!host)return;
 host.replaceChildren();pb$('#mStats').textContent='';
 if(!m||m.phases.length<2){host.append(el('div',{class:'i-empty'},'Add a phase to display the gradient.'));return}
 const col=selectedCol(),plan=expandMethod(m,col),total=plan.totalVolume,unit=pb$('#mAxis').value;
 if(!(total>0&&Number.isFinite(total)&&plan.flow>0)||plan.segs.some(s=>s.v1<s.v0))return;
 pb$('#mStats').textContent=pbFmt(total)+' mL   ·   '+pbFmt(total/col.cv)+' CV   ·   '+pbFmt(total/plan.flow,1)+' min';
 const w=Math.max(300,host.clientWidth),h=Math.max(120,host.clientHeight),left=45,right=w-48,top=29,bottom=h-24;
 const X=v=>left+v/total*(right-left),Y=b=>bottom-clamp(b,0,100)/100*(bottom-top);
 const ns='http://www.w3.org/2000/svg';
 const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.setAttribute('role','img');svg.setAttribute('aria-label','Programmed gradient. '+plan.segs.map(s=>s.label+' '+s.b0+(s.b1===s.b0?'':' to '+s.b1)+'% B').join(', '));host.append(svg);
 function add(tag,a,t){const n=document.createElementNS(ns,tag);for(const k in a)n.setAttribute(k,a[k]);if(t!==undefined)n.textContent=t;svg.append(n);return n}
 const label=(x,y,t,anchor='middle',fill='#445769')=>add('text',{x,y,'text-anchor':anchor,fill,'font-size':11},t);
 const div=unit==='min'?plan.flow:unit==='CV'?col.cv:1;
 const cond=(s,p)=>{const a=bufById(s.inletA).cond;return condReading(a+(bufById(s.inletB).cond-a)*clamp(p,0,100)/100,plan.settings.temp,plan.settings.condComp)};
 const max=Math.max(1,...plan.segs.map(s=>Math.max(cond(s,s.b0),cond(s,s.b1))));
 for(let i=0;i<=4;i++){
  const y=Y(25*i);add('path',{d:'M'+left+' '+y+' H'+right,stroke:'#dce5eb'});
  label(left-7,y+4,i*25,'end','#007663');label(right+6,y+4,pbFmt(max*i/4,1),'start','#985a0f');
 }
 for(let i=0;i<=6;i++)label(X(total*i/6),h-7,pbFmt(total*i/6/div,1));
 const bPath=[],cPath=[];
 for(const [i,s] of plan.segs.entries()){
  const x=X(s.v0),width=X(s.v1)-x,active=s.phaseId===MED.phaseId;
  const rect=add('rect',{x,y:4,width,height:bottom-4,fill:s.colour,'fill-opacity':active?.18:.045,stroke:active?s.colour:'#dfe7ec','stroke-width':active?1.5:.5});
  const title=document.createElementNS(ns,'title');title.textContent=s.label;rect.append(title);
  rect.onclick=()=>choosePhase(s.phaseId);
  if(width>23)label(x+width/2,18,width>85?(s.label.length>width/6.5?s.label.slice(0,Math.floor(width/6.5)-1).trimEnd()+'…':s.label):String(i+1),'middle',s.colour==='#b36b00'?'#8f5600':s.colour);
  for(const [v,b] of [[s.v0,s.b0],[s.v1,s.b1]]){
   bPath.push(X(v)+','+Y(b));cPath.push(X(v)+','+Y(cond(s,b)/max*100));
  }
 }
 add('polyline',{points:cPath.join(' '),fill:'none',stroke:'#b36b00','stroke-dasharray':'5 3','stroke-width':1.6});
 add('polyline',{points:bPath.join(' '),fill:'none',stroke:'#007663','stroke-width':2.2});
 const p=chosen(),s=plan.segs.find(x=>x.phaseId===p?.id);if(!s)return;
 const edge=add('rect',{x:X(s.v1)-5,y:5,width:10,height:17,rx:2,fill:'#155575','data-resize':'length',style:'cursor:ew-resize;touch-action:none'});
 const tip=document.createElementNS(ns,'title');tip.textContent='Drag horizontally to change phase length';edge.append(tip);
 edge.onpointerdown=e=>{
  e.preventDefault();const key=s.injection?(s.mode==='loop'?'emptyLoop':'sampleVol'):'volume',length=Number(s.injection?emptyVolume(p.p):p.p[key]),anchor=e.clientX;
  const scale=total/(s.injection?1:col.cv)/(right-left)*w/svg.getBoundingClientRect().width;
  const group={};
  const resize=ev=>{
   const size=Math.max(.01,Math.round((length+(ev.clientX-anchor)*scale)*100)/100);
   if(size===p.p[key])return;
   edit(()=>p.p[key]=size,group);
   const input=pb$('#mParams [data-field='+key+']');if(input&&MED.page==='props')input.value=size;
  };
  const finish=()=>{window.removeEventListener('pointermove',resize);window.removeEventListener('pointerup',finish);window.removeEventListener('pointercancel',finish);renderMethod()};
  window.addEventListener('pointermove',resize);window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);
 };
 for(const [k,v] of s.gradient?[['startB',s.v0],['endB',s.v1]]:p.p.pctB!=null?[['pctB',(s.v0+s.v1)/2]]:[]){
  const node=add('circle',{cx:X(v),cy:Y(p.p[k]),r:6,fill:'#fff',stroke:'#007663','stroke-width':2,'data-handle':k});
  node.onpointerdown=e=>{
   e.preventDefault();const bounds=svg.getBoundingClientRect();
   const group={};let changed=false;
   const update=ev=>{
    const b=Math.round(clamp(100*(bottom-(ev.clientY-bounds.top)*h/bounds.height)/(bottom-top),0,100));
    if(b===p.p[k])return;
    changed=true;edit(()=>p.p[k]=b,group);
    const input=pb$('#mParams [data-field='+k+']');if(input&&MED.page==='props')input.value=b;
   };
   const done=()=>{window.removeEventListener('pointermove',update);window.removeEventListener('pointerup',done);window.removeEventListener('pointercancel',done);if(changed)renderMethod()};
   window.addEventListener('pointermove',update);window.addEventListener('pointerup',done);window.addEventListener('pointercancel',done);
  };
 }
}

function newMethodDialog(){
  if(!canReplace())return;
  const d=el('dialog',{id:'newMethod'},
    el('h3',{},'New method'),
    el('div',{class:'dbody'},
      el('label',{class:'i-f'},el('span',{},'Method name'),el('input',{type:'text',id:'nmName',value:'New method'})),
      el('label',{class:'i-f'},el('span',{},'Start from template'),
        el('select',{id:'nmKind'},
          el('option',{value:'imac'},'IMAC capture (Ni affinity)'),
          el('option',{value:'aiex'},'Anion exchange (Q exchange)'),
          el('option',{value:'sec'},'Size exclusion (SEC Wide)'),
          el('option',{value:'blank'},'Empty method'))),
      el('label',{class:'i-f'},el('span',{},'System'),
        el('select',{id:'nmSys'},...DB.systems.filter(s=>s.enabled).map(s=>el('option',{value:s.id,selected:s.id===DB.activeSystem},s.name)))),
      el('label',{class:'i-f'},el('span',{},'Column'),
        el('select',{id:'nmCol'},...DB.columns.map(c=>el('option',{value:c.id},c.name)))),
      el('div',{class:'i-hint'},'The template sets sensible phase volumes and a flow rate within that column’s limit. Everything can be changed afterwards.')),
    el('div',{class:'dfoot'},
      el('button',{class:'i-btn',onclick:()=>d.close()},'Cancel'),
      el('button',{class:'i-btn i-primary',onclick:()=>{
        const kind=pb$('#nmKind',d).value, sys=pb$('#nmSys',d).value, col=pb$('#nmCol',d).value;
        const m = kind==='blank'
          ? { id:pbUid(), name:pb$('#nmName',d).value||'New method', system:sys, column:col, created:nowStamp(),
              phases:[{id:pbUid(),type:'settings',p:{flow:Math.min(1,(DB.columns.find(c=>c.id===col)||{}).maxFlow??1),pressureLimit:(DB.columns.find(c=>c.id===col)||{}).maxPressure||0.3,uvWave:280,temp:5,condComp:0}}] }
          : defaultMethod(kind,sys,col);
        if(kind!=='blank') m.name=pb$('#nmName',d).value||m.name;
        m.folder='Methods';openMethod(m,true);d.close();switchModule('method'); }},'Create')));
  const kindSel=()=>{ const k=pb$('#nmKind',d).value;
    pb$('#nmCol',d).value = k==='imac'?'ni1':k==='aiex'?'q6':k==='sec'?'secwide':pb$('#nmCol',d).value;
    pb$('#nmName',d).value=({imac:'IMAC capture',aiex:'Anion exchange polish',sec:'Size exclusion',blank:'Empty method'})[k]+' '+(DB.methods.length+1); };
  openDialog(d); pb$('#nmKind',d).onchange=kindSel; kindSel();
  d.addEventListener('close',()=>d.remove());
}
function textInstructions(m,col,plan){
  const rows=[['0.00','Base','Volume, mL']];
  const S=m.phases.find(p=>p.type==='settings')?.p||{};
  rows.push(['0.00','Flow rate',`${S.flow} mL/min`]);
  rows.push(['0.00','Alarm pre-column pressure',`${S.pressureLimit} MPa`]);
  rows.push(['0.00','UV wavelength',`${S.uvWave} nm`]);
  if(S.temp!=null) rows.push(['0.00','Temperature',`${S.temp} °C`]);
  if(S.temp!=null) rows.push(['0.00','Conductivity compensation',+S.condComp>0?`${S.condComp} %/°C to ${COND_REF_T} °C`:'Off']);
  /* Collection is written exactly as the run plans it, whether or not the method applies a sample. */
  const fracRows=[],collector=DB.systems.find(sys=>sys.id===m.system)?.collector!==false;
  const ftSeg=plan.segs.find(s=>s.collectFT!==undefined);
  const fracStart=ftSeg?(ftSeg.collectFT?ftSeg.v0:ftSeg.v1):0;
  const cp=collectionPlan(plan.segs,fracStart,plan.totalVolume);
  if(collector&&cp.collectEnd>fracStart+1e-9){
    fracRows.push([fracStart,ftSeg?(ftSeg.collectFT?'Start, flowthrough collected':'Start after injection'):'Start']);
    for(const s of cp.shut.filter(s=>s.v0<cp.collectEnd-1e-9)){
      const which=plan.segs.find(x=>Math.abs(x.v0-s.v0)<1e-9);
      fracRows.push([s.v0,'Stop · '+(which?phaseLabel({label:which.label,type:which.type}):'cleaning')+' goes to waste']);
      if(s.v1<cp.collectEnd-1e-9)fracRows.push([s.v1,'Start again']);
    }
    fracRows.push([cp.collectEnd,'Stop']);
  }
  /* A cleaning phase that begins where collection would begin leaves a window of no length. The
     collector never opens there, so neither row is printed. */
  for(let i=0;i<fracRows.length-1;i++)
   if(/^Start/.test(fracRows[i][1])&&/^Stop/.test(fracRows[i+1][1])&&fracRows[i+1][0]<=fracRows[i][0]+1e-9){
    fracRows.splice(i,2); i=Math.max(-1,i-2);
   }
  if(fracRows.length===1)fracRows.length=0;
  if(collector&&ftSeg&&!ftSeg.collectFT&&cp.span<=1e-9&&!fracRows.length)fracRows.push([ftSeg.v0,'Off (flowthrough not collected)']);
  /* Nothing collected before it, so the first row is not a restart. */
  if(/^Start again/.test(fracRows[0]?.[1]||''))fracRows[0][1]=ftSeg?(ftSeg.collectFT?'Start, flowthrough collected':'Start after injection'):'Start';
  for(const s of plan.segs){
    const bNote = (s.setsB || s.type==='equil' || s.inletB!==s.inletA) ? `, inlet B ${bufById(s.inletB).name}` : '';
    rows.push([s.v0.toFixed(2),'Block',`${s.label}  (inlet A ${bufById(s.inletA).name}${bNote})`]);
    if(s.injection) rows.push([s.v0.toFixed(2),'Injection valve',sampleSummary(s.application,DB.systems.find(sys=>sys.id===m.system))+(!collector?` · Flowthrough ${s.collectFT?'collected':'to waste'}`:'')]);
    if(s.gradient)  rows.push([s.v0.toFixed(2),'Gradient',`${s.b0}% to ${s.b1}% B over ${(s.v1-s.v0).toFixed(1)} mL`]);
    else if(s.setsB)rows.push([s.v0.toFixed(2),'Concentration B',`${s.b0} %`]);
    for(const f of fracRows)if(f[0]>=s.v0-1e-9&&f[0]<s.v1-1e-9)rows.push([f[0].toFixed(2),'Fraction collection',f[1]]);
  }
  for(const f of fracRows)if(f[0]>=(plan.segs.at(-1)?.v1??0)-1e-9)rows.push([f[0].toFixed(2),'Fraction collection',f[1]]);
  rows.push([plan.totalVolume.toFixed(2),'End_Method','']);
  return rows;
}

