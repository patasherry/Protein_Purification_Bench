/* ---------- instrument: control ---------- */

let recording=null;
const RUN = { sim:null, i:0, state:'idle', timer:null, log:[], chart:null, result:null };
let connected=true;
function clockText(m=0){
  const t=Math.floor(m*60+1e-6);
  return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(x=>String(x).padStart(2,'0')).join(':');
}
function showPreview(){
  if(!['idle','done'].includes(RUN.state))return;
  const m=DB.methods.find(a=>a.id===pb$('#ctlMethod').value);
  RUN.manualRun=false;
  if(!m){
   RUN.sim=null;RUN.result=null;RUN.i=0;setState('idle');drawReadouts();
   pb$('#ctlLog').replaceChildren();pb$('#plotTitle').textContent='Manual run ready';pb$('#points').textContent='';
   pb$('#sbSystem').textContent='System: '+selectedSystem().name;pb$('#sbColumn').textContent='Select a column in Manual run';
   RUN.chart.set({series:[],shade:[],marks:[],fractions:[],zoom:null});litScheme(pb$('#ctlScheme'),null,0,false);return
  }
  const col=DB.columns.find(a=>a.id===m.column)||curColumn();
  const sys=DB.systems.find(a=>a.id===m.system)||curSystem();
  const p=expandMethod(m,col);
  RUN.zoom=null; RUN.stack=[]; RUN.sim=null; RUN.i=0; RUN.result=null; setState('idle');
  pb$('#sbColumn').textContent='Column: '+col.name; pb$('#sbSystem').textContent='System: '+sys.name;
  drawReadouts();
  pb$('#pathInfo').textContent=col.name;
  litScheme(pb$('#ctlScheme'),null,0,false);
  pb$('#colTag').textContent=col.technique;
  pb$('#ctlCursor').textContent='';
  pb$('#ctlLog').replaceChildren();
  pb$('#plotTitle').textContent='Method preview · % B';
  pb$('#points').textContent=p.totalVolume.toFixed(1)+' mL  /  '+(p.totalVolume/p.flow).toFixed(1)+' min';
  const div=RUN.axisTime?p.flow:1;
  RUN.chart.set({fixedY:null,yZoom:null,xmin:0,xmax:p.totalVolume/div||1,zoom:null,xlabel:RUN.axisTime?'Time (min)':'Volume (mL)',
    fractions:[],marks:[],shade:p.segs.map(s=>({...s,v0:s.v0/div,v1:s.v1/div})),
    series:[{key:'PB',x:p.segs.flatMap(s=>[s.v0/div,s.v1/div]),y:p.segs.flatMap(s=>[s.b0,s.b1]),colour:'#16815b',width:2}]});
  const box=pb$('#ctlLog');
  box.append(el('div',{class:'planLine'},el('b',{},'Start'),el('b',{},'Duration'),el('b',{},'Planned phase')));
  for(const s of p.segs)box.append(el('div',{class:'planLine'},el('span',{},clockText(s.v0/p.flow)),el('span',{},((s.v1-s.v0)/p.flow).toFixed(1)+' min'),el('span',{},s.label)));
}
const SIM_NOTE='Simulator only. There is no such control on an instrument.';
const simTag=()=>el('span',{class:'simOnly',title:SIM_NOTE},'sim');
function setupDesk(){
  const pane=pb$('#ctlPanes'),toolbar=pb$('#m-control .toolbar');
  RUN.axisTime=false;
  const [read,plot,,log]=pane.children;
  plot.querySelector('h2').firstChild.replaceWith(el('span',{id:'plotTitle'},'Chromatogram'));
  log.querySelector('h2').firstChild.replaceWith(el('span',{id:'logTitle'},'Run log'));
  toolbar.insertBefore(pb$('#btnManual'),pb$('#btnEnd').nextSibling);
  pb$('#btnManual').textContent='Manual…';
  const scale=el('select',{'aria-label':'Horizontal axis',id:'scale'},el('option',{},'Volume'),el('option',{},'Time'));
  scale.onchange=()=>{RUN.axisTime=scale.selectedIndex===1;RUN.chart.state.zoom=null;if(RUN.sim)pushCurves();else showPreview()};
  plot.querySelector('h2').append(el('span',{id:'points'}),el('label',{class:'follow'},el('input',{type:'checkbox',id:'follow',onchange:()=>{if(RUN.sim)pushCurves()}}),'Follow'),scale);
  read.append(el('progress',{id:'progress',max:1,value:0,'aria-label':'Method progress'}));
  const grip=el('div',{class:'grip',title:'Drag to resize panels'});
  pane.append(grip);
  grip.onpointerdown=e=>grip.setPointerCapture(e.pointerId);
  grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId))pane.style.setProperty('--bottom',clamp(pane.getBoundingClientRect().bottom-e.clientY,135,Math.max(135,pane.clientHeight-315))+'px')};
  grip.ondblclick=()=>pane.style.removeProperty('--bottom');
  log.querySelector('.right').append(el('button',{class:'i-btn sm',onclick:()=>{
    const s=RUN.sim;if(!s||!RUN.i)return pbToast('Start a run to record measurements.');
    const c=s.curves;
    const lines=[`time_min,volume_ml,uv${s.uvWave||280}_mau,conductivity_ms_cm,percent_b,pressure_mpa,flow_ml_min,fraction`];
    c.V.forEach((v,i)=>lines.push([c.TM[i],v,c.UV[i],c.CO[i],c.PB[i],c.PR[i],c.FL[i]].map(x=>x.toFixed(6)).concat(s.tube[i]).join(',')));
    download('simulated-stream-'+s.seed+'.csv','text/csv',lines.join('\r\n'));
  }},'Export stream CSV'));
  pb$('#ctlMethod').onchange=pb$('#ctlSample').onchange=showPreview;
  pb$('#connect').onclick=connectionDialog;
  pb$('#helpDesk').onclick=()=>{
    const d=el('dialog',{id:'helpWindow'},el('h3',{},'Chromatography Practice Bench  /  '
      +((pb$('#titlebar .version')?.textContent||'').trim()||'PB v1.7.0')),
      el('div',{class:'dbody'},el('h3',{},'Working across modules'),
      el('p',{},'In Administration, select a system and choose New method. Save in Method Editor, then use Send to System Control to preview the saved method.'),
      el('p',{},'For a series, open Method queue in Method Editor. Add saved methods from one system and save the queue. Choose Run queue in System Control to review all entries before starting.'),
      el('p',{},'In Method Editor, click once to select a library phase, select its predecessor in the outline and click Insert. Double-click a library phase to insert directly. Open shows the Method Navigator. Use View to show the Process Picture or restore the default layout.'),
      el('p',{},'Text Instructions supports structured edits. An “Edited as text” tag marks a phase edited here. Return to form view brings back its form and keeps the edited values.'),
      el('p',{},'Use Revert to discard unsaved changes to an existing method. Save As creates an independent method. Changing the saved method leaves previous results intact.'),
      el('p',{},'To start a run, select a method in the Method Navigator and choose Run. Start Protocol opens on the result name and location. Method → Start Protocol adds pages for variables, questions and method information. With the column logbook on, column selection follows Start. Administration → Column Logbook registers practice IDs. Run · Add appends a waiting method. Running methods lets you move or remove pending entries. End cancels pending runs.'),
      el('p',{},'Green indicates the selected route. Dashed green means stopped. Gray routes are closed. Waste positions show the route and stop fraction collection. The simulated signals continue. Log filters affect the display only. Use F1 for help.'),
      el('p',{},el('b',{},'What this trainer does not model. '),
        'Read no lesson into these two. The temperature changes the conductivity reading, the peak '+
        'width and the back pressure, but not where a protein elutes and not the pH of a buffer. '+
        'And no run marks the column void volume, so you cannot read t0 off the trace.'),
      el('p',{},el('b',{},'What it does model. '),
        'The sample volume sets how much protein reaches the column. Loop and sample-pump injection '+
        'give the same run when the loop is emptied with exactly the sample volume; emptying it with '+
        'more buffer lengthens the load. Everything else on screen follows from the properties in '+
        'Administration, and changing one of those changes the run.'),
      el('p',{},el('b',{},'Where your work is kept. '),
        'In this browser, on this computer, and nowhere else. It holds about thirty full results; after '+
        'that a run stays in memory only and a warning says so. Back up the database in Administration, '+
        'or delete results you have finished with, before you close the browser. A backup file restores '+
        'into this or any later version of the bench.'),
      el('p',{},'Marked “sim” or described as practice: Speed, the Sample list, Send to System Control, the detector test pulse and the paused start of a manual run exist only in this trainer. On an instrument the run takes real time and the sample is whatever you load.'),
      el('h3',{},'Manual practice'),
      el('p',{},'Choose Manual run to start independently of a saved method. Check the column, inlets and result name. Manual runs start paused at time zero. Review the first reading and change speed if needed, then select Continue. Hold keeps simulated flow running at the current method position. Pause stops the simulated pumps, so no readings are added.'),
      el('p',{},'In manual simulation, choose Injection valve for sample application. Manual load and Sample pump load store a tracer in a virtual loop. Inject uses its contents once. Direct inject uses the selected sample inlet and leaves the loop unchanged. Detector test pulse is independent of valve operation.'),
      el('p',{},'Use Manual to select an instruction. Insert builds a list and Execute applies it in order. An empty list executes the current selection. The timer pauses on the first reading at or after the requested interval. The tracer is an artificial UV pulse for practice only. Auto-zero affects future readings.'),
      el('p',{},'End saves the partial trace.'),
      el('h3',{},'System Control'),el('p',{},'Select a method to preview the programmed concentration. Press Run to acquire simulated readings. The clock is shown in hours, minutes and seconds.'),
      el('p',{},'Hold keeps simulated flow running at the current method position. Pause stops the simulated pumps, so no readings are added. Continue resumes the method.'),
      el('p',{},'Click an active pump, mixer, UV detector or collector for manual instructions. Drag horizontally to zoom across time or volume. Drag a rectangle to zoom both axes. Right-click the chart for display options.'),
      el('p',{},'Hold approximates detector response at a fixed method position. Instrument-specific valve behaviour and alarm recovery are not validated.'),
      el('p',{},'Independent simulation. No hardware link. Not affiliated with or endorsed by Cytiva. UNICORN is a trademark of Global Life Sciences Solutions USA LLC or an affiliate doing business as Cytiva. Behaviour may differ from lab software.')),
      el('div',{class:'dfoot'},el('button',{class:'i-btn i-primary',onclick:()=>d.close()},'Close')));
    d.onclose=()=>d.remove();openDialog(d);
  };
}

function buildControl(){
  const eng=pb$('#instrumentEngine'); eng?.remove();
  const root = pb$('#m-control'); root.innerHTML='';
  root.append(
    el('div',{class:'toolbar'},
      el('label',{class:'sr',for:'ctlMethod'},'Method'),
      el('span',{},'Method:'), el('select',{id:'ctlMethod',style:'max-width:230px'}),
      el('span',{id:'sampleLabel'},'Sample ',simTag()),el('span',{id:'manualSource'},'Blank'), el('select',{id:'ctlSample','aria-label':'Practice sample',title:SIM_NOTE,style:'max-width:230px'}),
      el('div',{class:'sep'}),
      el('button',{class:'i-btn i-primary',id:'btnRun'},'Run'),
      el('button',{class:'i-btn',id:'btnHold',disabled:true},'Hold'),
      el('button',{class:'i-btn',id:'btnEnd',disabled:true},'End'),
      el('div',{class:'sep'}),
      el('span',{},'Speed:'),simTag(),
      el('select',{id:'ctlSpeed','aria-label':'Simulation speed',title:SIM_NOTE},
        ...[1,5,10,30,60,300,0].map(v=>el('option',{value:v},v?v+'×':'Instant'))),
      el('div',{class:'sep'}),
      el('button',{class:'i-btn',id:'exportBench',disabled:true,title:'Save this run as a CSV that a Bench project reads as an ÄKTA run.'},'Export for the Bench'),
      el('div',{class:'grow'}),
      el('span',{id:'ctlPhase',class:'badge'},'Ready')),
    el('div',{class:'panes',id:'ctlPanes'},
      el('div',{class:'pane'}, el('h2',{},'Run data'), el('div',{class:'body',id:'ctlRead'})),
      el('div',{class:'pane'}, el('h2',{},'Chromatogram',el('span',{class:'right',id:'ctlCursor'},'')),
        el('div',{class:'chartwrap',id:'ctlChart','data-readout':'1'}),
        el('div',{class:'legend',id:'ctlLegend'})),
      el('div',{class:'pane'},el('h2',{},'Process picture',el('span',{class:'right',id:'pathInfo'})),el('div',{class:'scheme',id:'ctlScheme',html:flowScheme()}),el('div',{id:'routeStatus'})),
      el('div',{class:'pane'}, el('h2',{},'Logbook',
          el('span',{class:'right'}, el('button',{class:'i-btn sm',id:'btnManual'},'Manual instruction'))),
        el('div',{class:'body flush logbook',id:'ctlLog'}))));

  RUN.chart?.observer?.disconnect();
  RUN.chart = Chart(pb$('#ctlChart'));
  introCard();
  setupDesk();
  pb$('#ctlChart').addEventListener('cursor',e=>{
    const v=e.detail; if(!RUN.sim||v<0) { pb$('#ctlCursor').textContent=''; return; }
    const c0=RUN.sim.curves;
    if(RUN.axisTime?v>c0.TM.at(-1):v>c0.V.at(-1)){pb$('#ctlCursor').textContent='';return;}
    const i=RUN.axisTime?c0.TM.findIndex(t=>t>=v):clamp(Math.round(v/RUN.sim.step),0,RUN.i-1);
    if(i<0)return;
    const c=RUN.sim.curves;
    pb$('#ctlCursor').textContent=(RUN.axisTime?c.TM[i].toFixed(2)+' min  |  ':'')+`${c.V[i].toFixed(2)} mL  |  ${c.UV[i].toFixed(1)} mAU  |  ${c.CO[i].toFixed(2)} mS/cm  |  ${c.PB[i].toFixed(0)} %B`;
  });
  const leg=pb$('#ctlLegend');
  [['UV','UV 280 nm','var(--uv)'],['CO','Cond','var(--cond)'],['PB','%B','var(--pct)'],['PR','Pressure','var(--pres)']]
    .forEach(([k,t,c],idx)=>{
      const cb=el('input',{type:'checkbox',checked:idx<3?true:false});
      cb.addEventListener('change',()=>{ const s=RUN.chart.state.series.find(s=>s.key===k); if(s){s.on=cb.checked;RUN.chart.draw();} });
      leg.append(el('label',{},cb,el('span',{class:'i-chip',style:`background:${c}`}),t));
    });

  pb$('#btnRun').onclick=()=>activeRun()?appendRun():startProtocol();
  pb$('#btnHold').onclick=holdRun;
  pb$('#btnEnd').onclick=()=>{const live=moving();stopTimer();if(confirm('End this run and save the measurements collected so far?'))endRun(true);else if(live)tickStart()};
  pb$('#ctlSpeed').onchange=e=>{
    if(RUN.state==='hold'&&!recording&&+e.target.value===0){e.target.value=String(DB.settings.speed||60);pbToast('Continue the method before selecting Instant.');return}
    DB.settings.speed=+e.target.value; saveDB(); if(moving())tickStart();
  };
  pb$('#btnManual').onclick=()=>activeRun()?manualDialog():manualStart();
  pb$('#exportBench').onclick=()=>{if(!canExportResult(RUN.result))return;exportForBench(RUN.result);};
  setupControlTools();
  refreshControl();
  if(eng){const box=el('details',{id:'instrumentEngineBox'},el('summary',{},'Engine check'),eng);root.append(box);}
}

function refreshControl(){
  if(recording)return;
  if(activeRun())return;
  const ms=pb$('#ctlMethod'); if(ms){ ms.innerHTML='';
    DB.methods.forEach(m=>ms.append(el('option',{value:m.id},`${m.name||'Untitled'}  -  ${(COLUMN_LIBRARY.find(c=>c.id===m.column)||{}).name||''}`)));
    if(!DB.methods.length) ms.append(el('option',{value:''},'No methods - create one in Method Editor'));
  }
  const ss=pb$('#ctlSample'); if(ss){ const was=ss.value; ss.innerHTML='';
    const own=Array.isArray(DB.samples)?DB.samples:[];
    const group=(label,list)=>{ if(!list.length)return;
      const g=el('optgroup',{label}); list.forEach(s=>g.append(el('option',{value:s.id},s.name))); ss.append(g); };
    group('Practice samples',SAMPLE_PRESETS); group('Samples you designed',own);
    if(was&&allSamples().some(s=>s.id===was))ss.value=was;
  }
  const sp=pb$('#ctlSpeed'); if(sp) sp.value=String(DB.settings.speed??60);
  pb$('#sbSystem').textContent='System: '+curSystem().name;
  pb$('#sbColumn').textContent='Column: '+curColumn().name+(curColumn().fouling>1.15?'  (fouled)':'');
  pb$('#whoName').textContent=curUser().name; pb$('#whoRole').textContent=curUser().role;
  if(pb$('#points')&&pb$('#ctlMethod').value)showPreview();
}

function logLine(v,msg,cls,category=/^Manual (?:flow|inlet|% B|collection)|^Advance tube|^UV auto/.test(msg)?'Overrides':cls==='bad'?'Alarms':/^Note:/.test(msg)?'Notes':cls==='warn'?'Advisories':'Run'){
  const time=recording?clockText(recording.elapsed):v==null?'':clockText(RUN.sim?.curves.TM.at(-1)??RUN.minutes);
  RUN.log.push({v,msg,cls,time,category});
  const box=pb$('#ctlLog'); if(!box) return;
  box.append(el('div',{class:cls?'i-'+cls:'','data-kind':category,hidden:!!pb$('#logFilter')?.value&&pb$('#logFilter').value!==category},el('span',{class:'i-t'},time),el('span',{class:'i-t'},v==null?'':v.toFixed(2)+' mL'),el('span',{},msg)));
  if(DB.settings.scroll!==false)box.scrollTop=box.scrollHeight;
}

function updateLegendWave(hostId, nm){
  const lbl = document.querySelector(hostId+' label');
  if(lbl && lbl.lastChild && lbl.lastChild.nodeType===3) lbl.lastChild.data = 'UV '+(+nm||280)+' nm';
}
function drawReadouts(){
  const box=pb$('#ctlRead'); if(!box) return;
  const s=RUN.sim, i=Math.max(0,RUN.i-1), c=s?s.curves:null;
  const curM = DB.methods.find(a=>a.id===pb$('#ctlMethod')?.value);
  const waveNow = s?.uvWave || +(curM?.phases?.[0]?.p?.uvWave) || 280;
  updateLegendWave('#ctlLegend', waveNow);
  const over=s && (s.pendingPressure??c.PR[i])>s.pressureLimit;
  const ro=(k,v,u,alarm)=>el('div',{class:'ro'+(alarm?' alarm':'')},
    el('div',{class:'i-k'},k), el('div',{class:'v'}, v, el('span',{class:'u'},' '+u)));
  const fresh=el('div',{class:'readouts'},
    ro('UV '+waveNow, c?pbFmt(c.UV[i],1):'--','mAU'),
    ro('Cond',   c?pbFmt(c.CO[i],2):'--','mS/cm'),
    ro('Conc B',c?pbFmt(s.pendingB??c.PB[i],1):'--','%'),
    ro('Pressure',c?pbFmt(RUN.state==='pause'||!moving()?0:s.pendingPressure??c.PR[i],3):'--','MPa',over&&RUN.state!=='pause'&&moving()),
    ro('System flow',s?pbFmt(moving()?s.flow:0,2):'0.00','mL/min'),
    ro('Volume', c?pbFmt(c.V[i],2):'--','mL'),
    ro('Run time',clockText(c?c.TM[i]:0),''),
    ro('Fraction', currentFraction()||(s&&activeRun()?'Waste':'--'),''),ro('System state',pb$('#sbState').textContent,''));
  /* Update the cells in place, so a double-click started on one is not lost to the next reading. */
  const old=$$('.readouts.live .ro',box),next=[...fresh.children];
  if(old.length===next.length)old.forEach((cell,i)=>{ cell.classList.toggle('alarm',next[i].classList.contains('alarm'));
    const kEl=cell.querySelector('.i-k'),kNext=next[i].querySelector('.i-k').textContent; if(kEl&&kEl.textContent!==kNext)kEl.textContent=kNext;
    const v=cell.querySelector('.v').firstChild,t=next[i].querySelector('.v').firstChild.data; if(v.data!==t)v.data=t; });
  else { fresh.classList.add('live');box.replaceChildren(fresh); }
  pb$('#pathInfo').textContent=s?s.column.name:'';if(s)pb$('#colTag').textContent=s.column.technique;
  pb$('#points').textContent=s?RUN.i.toLocaleString()+' samples':'Method preview';
  pb$('#progress').value=s?s.position/s.planned:0;
  arrangeReadouts();
}
function currentFraction(){
  const s=RUN.sim; if(!s||!activeRun()) return null; const v=s.curves.V[Math.max(0,RUN.i-1)];
  const f=s.fractions.find(f=>v>=f.v0&&v<f.v1); return f?f.id:null;
}

function startRun(direct=null,prepared=null,info=null){
  RUN.startInfo=info;
  if(!connected)return pbToast('Connect the virtual instrument first.');
  pb$('#logFilter').value='';status('Acquiring simulated data');pb$('#ctlCursor').textContent=''; pb$('#plotTitle').textContent='Chromatogram';
  pb$('#ctlLog').replaceChildren();
  const mid=pb$('#ctlMethod').value,m=direct||prepared||DB.methods.find(x=>x.id===mid);
  if(!m){ pbToast('Create a method first in the Method Editor.'); return; }
  const col=DB.columns.find(c=>c.id===m.column)||curColumn();
  const sys=DB.systems.find(s=>s.id===m.system)||curSystem();
  if(viewOnly||accessFor(sys)!=='Control'||incompatible(m))return pbToast(incompatible(m)||'Control access required.');
  DB.activeColumn=col.id;
  const application=m.phases.find(ph=>ph.type==='sample')?.p;
  const sample=application?{...(sampleById(pb$('#ctlSample').value)||allSamples()[0]),volume:application.sampleVol}:{name:'Blank',volume:0,comps:[]};
  RUN.options=structuredClone({method:m,column:col,system:sys,sample,columnState:col,
    seed:(Date.now()&0xffff)||7,fractionSize:direct?.fractionSize||practiceSize(sys)||DB.settings.fractionSize||undefined,commands:direct&&!direct.collect?[{k:'frac',v:0,value:false}]:[]});
  const sim=simulate(RUN.options);
  if(sim.error || !(sim.flow>0)){ pbToast(sim.error||'Choose a positive flow.'); return; }
  RUN.sim=sim;RUN.i=0;RUN.minutes=0;RUN.alarms=[];RUN.log=[];RUN.result=null;RUN.marks=[];resetZoom();
  pb$('#sbSystem').textContent='System: '+sys.name;pb$('#sbColumn').textContent='Column: '+col.name;
  lastSeg=null; pb$('#ctlLog').innerHTML='';
  RUN.chart.set({ xmin:0, xmax:sim.totalVolume, zoom:null, fractions:[], marks:[],
    shade:sim.segs.map(s=>({v0:s.v0,v1:s.v1,colour:s.colour})),
    series:[
      {key:'UV',colour:'#1b5e96',x:[],y:[],width:1.5},
      {key:'CO',colour:'#b36b00',x:[],y:[],axis:'right',width:1.2},
      {key:'PB',colour:'#2f7d32',x:[],y:[],axis:'right',width:1,dash:'5 3'},
      {key:'PR',colour:'#8e2fa8',x:[],y:[],axis:'right',width:1,on:false}] });
  $$('#ctlLegend input').forEach((cb,i)=>RUN.chart.state.series[i].on=cb.checked);
  styleControls();RUN.manualRun=!!direct;logLine(0,m.name+' started on '+sys.name+'.','ok');
  logLine(0,`Column ${col.name}, ${col.cv} mL CV. Flow ${sim.flow} mL/min. Pressure limit ${+sim.pressureLimit.toFixed(3)} MPa.`);
  const full=sim.faults.find(f=>f.k==='tubes');
  if(full&&sys.collector!==false){logLine(0,'NOTE  '+full.msg,'warn');sim.shortLogged=true}
  audit('Run started',sys.name,RUN.resultName||m.name);if(RUN.note)logLine(0,'Note: '+RUN.note,'warn');setState('run'); tickStart(RUN.manualRun);
}
function setState(st){
  if((st==='idle'||st==='run'&&RUN.i===0)&&pb$('#logFilter'))pb$('#logFilter').value='';
  RUN.state=st; pb$('#logTitle').textContent=st==='idle'?'Method schedule':'Run log';
  const pill={run:['i-run',recording?'Replay':RUN.manualRun?'Manual Run':'Method Run'],hold:['hold','Hold'],pause:['hold','Pause'],idle:['idle','Ready'],done:RUN.result?.endedEarly?['hold',recording?'Replay ended':'Ended early']:['idle',recording?'Replay complete':'Run complete'],err:['i-err','Paused · alarm']}[st];
  pb$('#sbState').innerHTML=`<span class="i-pill ${pill[0]}">${pill[1]}</span>`;
  pb$('#ctlPhase').textContent=pill[1];pb$('#systemState').textContent=recording?'File replay':!connected?'Disconnected':viewOnly?'View only':st==='run'?(RUN.manualRun?'Manual Run':'Method Run'):'';
  pb$('#btnRun').textContent='Run';
  pb$('#btnHold').disabled=st!=='run';
  pb$('#btnPause').disabled=!moving();
  pb$('#btnContinue').disabled=!['hold','pause','err'].includes(st);
  pb$('#btnEnd').disabled=!activeRun();pb$('#btnManual').disabled=viewOnly||!connected;pb$('#btnManual').textContent=activeRun()?'Manual…':'Manual run…';
  pb$('#ctlMethod').disabled=pb$('#ctlSample').disabled=pb$('#connect').disabled=activeRun();
  pb$('#btnRun').disabled=(activeRun()&&RUN.manualRun)||!connected||viewOnly;
  if(activeRun()&&!RUN.manualRun&&!recording)pb$('#btnRun').textContent='Run · Add…';
  pb$('#markRun').disabled=!activeRun()||!!recording;
  pb$('#exportBench').disabled=st!=='done'||!canExportResult(RUN.result);
  pb$('#exportBench').title=st==='done'&&RUN.result&&!canExportResult(RUN.result)?'At least two volume readings are required to export an ÄKTA curve.':'Save this run as a CSV that a Bench project reads as an ÄKTA run.';
  pb$('#btnSwitchUser').disabled=activeRun();
  pb$('#ctlSpeed option[value="0"]').disabled=st==='hold'&&!recording;
  pb$('#ctlPanes').dataset.state=st;
  pb$('#ctlPanes').classList.toggle('alarmStop',st==='err');
  pb$('#alarmStrip').hidden=st!=='err';
  if(st==='err'&&pb$('#logFilter').value){pb$('#logFilter').value='';pb$('#logFilter').onchange()}
  if(st==='err')pb$('#alarmStrip').textContent='Pressure alarm · Pumps stopped. Review the reading and limit in the log. Use Manual to correct the simulation or End to save the partial run.';
  if(st==='err'){
   pb$('#btnContinue').disabled=true;
   pb$('#alarmStrip').append(button('Acknowledge',()=>{
    const alarm=RUN.alarms.at(-1);if(!alarm)return;
    alarm.acknowledged={user:curUser().name,at:nowStamp()};
    logLine(RUN.sim.curves.V.at(-1),'Alarm acknowledged by '+curUser().name,'warn','Alarms');
    audit('Alarm acknowledged',RUN.sim.system.name,curUser().name);pb$('#btnContinue').disabled=false;
    pb$('#alarmStrip').textContent='Acknowledged · Correct the simulated pressure before continuing.'
   }));
   if(recipientOf(RUN.sim.system))pb$('#alarmStrip').append(' · Local preview for '+recipientOf(RUN.sim.system).name)
  }
  if(st==='hold')status(recording?'Playback paused.':'Method held · flow and acquisition continue');
  if(st==='pause')status('Pumps paused · Continue to resume');
  if(st==='err')status('Pressure alarm · check Manual or end the run.');
  if(st==='idle')status(connected?'Ready · Simulated instrument':'Virtual instrument disconnected');
  pb$('#btnRun').hidden=!!recording&&activeRun();
  pb$('#btnHold').hidden=!!recording;
  pb$('#btnContinue').hidden=!!recording;
  pb$('#btnPause').textContent=recording&&st==='hold'?'Continue':'Pause';
  if(recording){
    pb$('#btnRun').disabled=activeRun();pb$('#btnPause').disabled=!activeRun();
    pb$('#btnManual').disabled=true; pb$('#connect').disabled=true;
    if(st==='done')pb$('#btnRun').textContent='Replay';
    if(st==='run')pb$('#ctlPhase').textContent='Replaying';
  }
  connectionState();related();
  for(const box of $$('#ctlScheme [data-instruction]')){
   const k=box.dataset.instruction,off=!activeRun()||!!recording||viewOnly||k==='valve'&&(!RUN.manualRun||box.id==='bx-smp'&&!RUN.sim.system.samplePump)||k==='frac'&&!RUN.sim.system.collector;
   box.ariaDisabled=String(off);box.tabIndex=off?-1:0
  }
}
function stopTimer(){ if(RUN.timer){ clearInterval(RUN.timer); RUN.timer=null; } }
function tickStart(pauseAtStart=false){
  stopTimer();
  const speed=Number(pb$('#ctlSpeed').value);
  let last=performance.now();
  function advance(){
    const now=performance.now(), s=RUN.sim, c=s.curves;
    if(!pauseAtStart)RUN.minutes+=(now-last)*speed/60000;
    last=now;
    const prev=RUN.i;
    while(RUN.i<s.count && (!speed||s.due(RUN.i,RUN.state==='hold')<=RUN.minutes+1e-10)){
      s.acquire(RUN.state==='hold');s.pendingB=s.pendingPressure=null;
      const j=RUN.i++;
      s.tube[j]=currentFraction()||'';checkEvents(j,j+1);
      window.dispatchEvent(new CustomEvent('bench:sample',{detail:{
        index:j,minutes:c.TM[j],volume:c.V[j],uv280:c.UV[j],conductivity:c.CO[j],
        percentB:c.PB[j],pressure:c.PR[j],flow:c.FL[j],fraction:currentFraction()
      }}));
      if(!moving())break;
      if(pauseAtStart){
        pauseRun();
        pb$('#ctlPhase').textContent='Paused · Select Continue';
        status('Review the initial reading and speed, then select Continue.');
        return
      }
      if(s.pauseAt!=null&&c.TM[j]>=s.pauseAt&&RUN.i<s.count){
       s.pauseAt=null;RUN.minutes=c.TM[j];logLine(c.V[j],'Pause timer reached','warn');pauseRun();return
      }
      if(RUN.i>=80000&&RUN.state==='hold'){pauseRun();pbToast('Hold data limit reached. Continue or end this run.');return}
    }
    if(!moving())return;
    if(prev!==RUN.i) paintRun();
    if(RUN.i===s.count){logLine(c.V.at(-1),RUN.manualRun?'Manual stop volume reached.':'Method complete.','ok');finishRun();}
  }
  advance();
  if(speed&&moving()&&RUN.timer==null)RUN.timer=setInterval(advance,50);
}
function paintRun(){
  pushCurves(); drawReadouts();
  const s=RUN.sim, i=Math.max(0,RUN.i-1), seg=segAt(s.segs,s.curves.V[i]);
  pb$('#manualSource').textContent=s.loadedLoop?'Loop loaded · '+s.loadedLoop.volume+' mL':s.sampleName||'Blank';litScheme(pb$('#ctlScheme'),seg,s.pendingB??s.curves.PB[i],!!currentFraction());
  if(RUN.state==='run')pb$('#ctlPhase').textContent=(RUN.manualRun?'Manual control':seg.label)+(s.pauseAt!=null?' · Pause at '+clockText(s.pauseAt):'');
}
let lastSeg=null;
function checkEvents(a,b){
  const s=RUN.sim, c=s.curves;
  for(let i=a;i<b;i++){
    const seg=segAt(s.segs,c.V[i]);
    if(seg!==lastSeg){ lastSeg=seg;
      logLine(c.V[i], `Phase: ${seg.label}`+(seg.gradient?`  (${seg.b0}% to ${seg.b1}% B)`:''), 'ok');
      if(s.bRelease&&seg.phaseId===s.bRelease){logLine(c.V[i],'Method resumed control of B · '+c.PB[i].toFixed(2)+'%','ok','Overrides');s.bRelease=null}

      if(seg.injection) logLine(c.V[i], sampleSummary(seg.application,s.system), 'ok');
      if(seg.cip) logLine(c.V[i], 'CIP solution in line.', 'warn');
    }
    const open=!!s.fractions.find(f=>f.v0<=c.V[i]&&f.v1>c.V[i]);
    if(s.collecting===undefined)s.collecting=false;
    if(open!==s.collecting){
      s.collecting=open;
      logLine(c.V[i],open?(s.collectedOnce?'Fraction collection resumed':'Fraction collection started')
        :(s.fractions.some(f=>f.v0>c.V[i])?'Fraction collection paused · flow to waste':'Fraction collection ended'),'ok');
      if(open)s.collectedOnce=true;
    }
    if(s.collectorShort&&!s.shortLogged){s.shortLogged=true;
      logLine(c.V[i],`The collector is full at ${s.fractions.at(-1).v1.toFixed(1)} mL, before collection ends. Later protein goes to waste.`,'warn','Advisories')}
    if(c.PR[i]>s.pressureLimit&&moving()){
      /* The first reading over a limit is usually only just over, so show enough digits to see it. */
      const dp=Math.min(8,Math.max(4,Math.ceil(-Math.log10(Math.max(c.PR[i]-s.pressureLimit,1e-9)))+1));
      logLine(c.V[i], `ALARM  Pre-column pressure ${c.PR[i].toFixed(dp)} MPa above limit ${s.pressureLimit.toFixed(dp)} MPa. Run paused.`, 'bad');
      audit('Pressure alarm',s.system.name,c.V[i].toFixed(3)+' mL');RUN.alarms.push({pressure:c.PR[i],k:'pressure',sev:'bad',msg:RUN.log.at(-1).msg+' at '+c.V[i].toFixed(3)+' mL.'});
      RUN.i=i+1; RUN.minutes=c.TM[i]; stopTimer(); setState('err'); paintRun();
      pbToast('Pressure alarm. Use Manual to change the simulated conditions or end the run.'); return;
    }
  }
}
function pushCurves(){
  const s=RUN.sim, c=s.curves, n=RUN.i;
  const X=RUN.axisTime?c.TM:c.V;
  const st=RUN.chart.state;
  st.xlabel=RUN.axisTime?'Time (min)':'Volume (mL)';
  st.xmax=RUN.axisTime?Math.max(0.1,c.TM.at(-1)+(s.totalVolume-c.V.at(-1))/s.flow):s.totalVolume;
  st.shade=RUN.axisTime?[]:s.segs.map(x=>({v0:x.v0,v1:x.v1,colour:x.colour}));
  const map={UV:c.UV,CO:c.CO,PB:c.PB,PR:c.PR};
  for(const ser of RUN.chart.state.series){ ser.x=X; ser.y=Array.from(map[ser.key].slice(0,n)); }
  st.fractions=RUN.axisTime?[]:s.fractions.filter(f=>f.v0<c.V.at(-1)).map(f=>({...f,v1:Math.min(f.v1,c.V.at(-1))}));
  const rightEdge=X.at(-1), windowSize=RUN.axisTime?2:Math.min(2,s.totalVolume);
  const from=Math.max(0,rightEdge-windowSize*.94);
  st.zoom=pb$('#follow').checked?[from,from+windowSize]:RUN.zoom||null;
  st.marks=[...(RUN.marks||[]).map(m=>({v:RUN.axisTime?m.t:m.v,label:m.name,colour:'#986010'})),{v:rightEdge,colour:'#057671'}];
  RUN.chart.draw();
}
function holdRun(){
  if(RUN.state!=='run'||recording)return;
  setState('hold');logLine(RUN.sim.curves.V.at(-1),'Hold · method suspended, flow sustained.','warn');paintRun();
}
function pauseRun(){
  if(recording)return pb$('#'+(RUN.state==='hold'?'btnRun':'btnHold')).click();
  if(!moving())return;
  stopTimer();setState('pause');logLine(RUN.sim.curves.V.at(-1),'Pause · simulated pumps stopped.','warn');paintRun();
}
function resumeRun(){
  if((RUN.sim.pendingPressure??RUN.sim.curves.PR[RUN.i-1])>RUN.sim.pressureLimit){
    pbToast('Pressure remains above the limit. Change the simulation settings with Manual or end the run.'); return;
  }
  status('Acquiring simulated data');setState('run');logLine(RUN.sim.curves.V.at(-1),RUN.manualRun?'Manual run continued.':'Method continued.','ok');paintRun();tickStart();
}
function endRun(manual){
  stopTimer(); if(!RUN.sim) return;
  logLine(RUN.sim.curves.V[Math.max(0,RUN.i-1)], manual?'Run ended by operator.':'Method complete.', manual?'warn':'ok');
  finishRun(manual);
}
function finishRun(manual){
  stopTimer(); const s=RUN.sim; if(!s||RUN.result) return;
  s.pendingPressure=s.pendingB=null;setState('done'); pushCurves(); drawReadouts();
  litScheme(pb$('#ctlScheme'), null, 0, false);
  /* column history */
  const col=DB.columns.find(c=>c.id===s.column.id);
  const end=s.curves.V[RUN.i-1], injection=s.segs.find(x=>x.injection);
  const injected=!!injection && end>=injection.v1;
  const halted=!!manual || RUN.i<s.count;
  if(halted){
    const fracApp = !injection || end<=injection.v0 ? 0 : end>=injection.v1 ? 1 : (end-injection.v0)/Math.max(injection.v1-injection.v0,1e-9);
    s.peaks.splice(0, s.peaks.length, ...(injected ? s.peaks.filter(p=>s.apex(p)<=end) : []));
    const nextThrough = [];
    for(const t of s.through){
      const fExit = !injected ? (t.v0!=null && t.v1>t.v0 ? clamp((end-t.v0)/(t.v1-t.v0),0,1) : 0)
        : (t.centerV!=null && t.centerV>end ? 0 : 1);
      if(t.mass*fExit > 1e-9) nextThrough.push({...t, mass:+(t.mass*fExit).toFixed(6)});
    }
    s.through.splice(0, s.through.length, ...nextThrough);
    if(!injected) s.bound.length = 0;
    if(s.parameters?.proteins){
      const nextOnCol = [];
      for(const pr of s.parameters.proteins){
        pr.applied = +(pr.applied*fracApp).toFixed(4);
        const elMass = s.peaks.filter(pk=>pk.src===pr.id).reduce((a,pk)=>a+pk.mass,0);
        const ftMass = s.through.filter(th=>th.id===pr.id).reduce((a,th)=>a+th.mass,0);
        const rem = Math.max(0, pr.applied - elMass - ftMass);
        pr.loaded = +(elMass + rem).toFixed(4);
        if(rem > 1e-6) nextOnCol.push({ name:pr.name, mass:+rem.toFixed(6) });
      }
      s.onColumn.splice(0, s.onColumn.length, ...nextOnCol);
    }
  }
  const faults=[...RUN.alarms,...s.faults.filter(f=>injected||f.k==='flow')];
  const clip=items=>items.filter(x=>x.v0<end).map(x=>({...x,v1:Math.min(x.v1,end)}));
  if(col){ col.runs=(col.runs||0)+1; col.volumeMl=(col.volumeMl||0)+s.curves.V[Math.max(0,RUN.i-1)];
    if(faults.some(f=>f.k==='fouling')) col.fouling=Math.min(3,(col.fouling||1)+0.35);
    if(s.segs.some(x=>x.cip&&bufById(x.inletA).cip)&&RUN.i===s.count&&!manual){col.fouling=Math.max(1,(col.fouling||1)-0.25);col.lastCIP=nowStamp();} }
  for(const f of faults)if(!RUN.alarms.includes(f)&&f.k!=='tubes')logLine(end,(f.sev==='bad'?'FAULT  ':'NOTE  ')+f.msg,f.sev==='bad'?'bad':'warn');
  /* store the result */
  // The %B a phase ended on. The reading at v1 already belongs to the next phase.
  const lastB=x=>{
   let i=Math.min(RUN.i-1,Math.ceil(x.v1/s.step));while(i>0&&s.curves.V[i]>=x.v1)i--;
   return x.v1<end&&!RUN.options.commands?.some(c=>c.k==='pctb')?x.b1:+Math.max(0,s.curves.PB[i]).toFixed(3)
  };
  const stamp=localISO().slice(2,23).replace(/[-:.]/g,'').replace('T','_');
  const res={id:pbUid(),name:RUN.resultName||stamp+'_'+s.methodName,marks:RUN.marks.slice(),
    created:nowStamp(), user:curUser().name, methodName:s.methodName, columnId:s.column.id, columnName:s.column.name,
    systemName:s.system.name, sampleName:s.sampleName, flow:s.flow, step:s.step, uvPath:s.uvPath, uvWave:s.uvWave||280, extinction:1,
    injectionVolume:injection && end>=injection.v0?s.injectionVolume:0,
    injectionMid:injection && end>=injection.v0?s.injectionMid:0,
    totalVolume:end, fracSize:s.fracSize,
    endedEarly:halted,faults,peaks:injected?s.peaks.map(p=>({...p,centerV:s.apex(p)})).filter(p=>p.centerV<=end):[],
    bound:injected?s.bound:[], through:s.through.slice(), log:RUN.log.slice(),
    injectionStarted:!!injection && end>=injection.v0,
    maxPressure:s.curves.PR.reduce((a,b)=>Math.max(a,b),RUN.alarms.reduce((a,b)=>Math.max(a,b.pressure||0),0)),pressureLimit:s.pressureLimit,
    segs:clip(s.segs).map(x=>({...x,b1:lastB(x)})),
    fractions:clip(s.fractions),
    data:{ TM:s.curves.TM.map(t=>+t.toFixed(6)),FL:s.curves.FL.slice(),V:s.curves.V.map(v=>+v.toFixed(4)),
           UV:Array.from(s.curves.UV.slice(0,RUN.i)).map(v=>+v.toFixed(2)),
           CO:Array.from(s.curves.CO.slice(0,RUN.i)).map(v=>+v.toFixed(3)),
           PB:Array.from(s.curves.PB.slice(0,RUN.i)).map(v=>+v.toFixed(2)),
           PR:Array.from(s.curves.PR.slice(0,RUN.i)).map(v=>+v.toFixed(4)) },
    pooled:[] };
  if(MED.pending)syncMethods();res.systemProfile=structuredClone(s.system);
  if(s.parameters)res.parameters=structuredClone(s.parameters);
  if(batch)res.queue={id:batch.id,position:batch.index+1,count:batch.items.length};
  res.startInfo=RUN.startInfo;res.folder=RUN.folder||'Results';res.note=RUN.note||'';res.manual=!!RUN.manualRun;
  if(res.manual){
   res.manualSetup=structuredClone(RUN.options.method);res.tracers=s.pulses||[];res.valveEvents=s.valveEvents||[];
   res.detectorTests=s.detectorTests||[];
   const origin=res.valveEvents.find(x=>['direct','inject'].includes(x.action));
   res.injectionStarted=!!origin;res.injectionVolume=origin?.at??0;
  }
  if(!res.manual){res.methodSnapshot=structuredClone(RUN.options.method);res.sampleId=RUN.options.sample.id}
  res.name=freeName(res.name,res.folder||'Results');   /* another tab may have taken the name since the start dialog */
  audit('Run '+(manual?'ended early':'completed'),s.system.name,res.name);DB.events[0].resultId=res.id;RUN.result=res; DB.results.unshift(res);
  pb$('#exportBench').disabled=!canExportResult(res);
  pb$('#exportBench').title=canExportResult(res)?'Save this run as a CSV that a Bench project reads as an ÄKTA run.':'At least two volume readings are required to export an ÄKTA curve.';
  const saved=saveDB(res);
  pb$('#sbColumn').textContent='Column: '+curColumn().name+(curColumn().fouling>1.15?'  (fouled)':'');
  pb$('#sbSystem').textContent='System: '+s.system.name;
  pb$('#logTitle').textContent=saved?'Run log · saved locally':'Run log · memory only';
  if(batch){
   const next=!manual&&saved&&batch.index+1<batch.items.length;
   if(next){batch.index++;completedResult(res);nextQueued();return}
   const left=batch.items.length-batch.index-1;
   if(!saved&&left&&!manual){
    logLine(end,'Queue stopped. Browser storage is full, so '+left+' waiting run'+(left>1?'s were':' was')+' not started.','bad');res.log=RUN.log.slice();
    setTimeout(()=>pbToast('Queue stopped. Browser storage is full.',8000),0)
   }else if(left){
    logLine(end,'Queue stopped. '+left+' waiting run'+(left>1?'s were':' was')+' not started.','warn');res.log=RUN.log.slice();
    setTimeout(()=>pbToast('Queue stopped. '+left+' waiting run'+(left>1?'s were':' was')+' not started.',8000),0)
   }
   audit(manual||!saved?'Stopped queue':'Completed queue',s.system.name,batch.folder);batch=null;saveDB()
  }
  completedResult(res);
  status('Run finished.');
  introCard();
  if(manual){pb$('#ctlPhase').textContent='Ended early';pb$('#sbState').replaceChildren(el('span',{class:'i-pill hold'},'Ended early'));drawReadouts()}
  pbToast((manual?'Run ended early.':'Run complete.')+(canExportResult(res)?' Export for the Bench to analyse it.':''));
}

/* manual instruction dialog */
function valveForm(host,s){
 const sys=s.system,lines=sampleLines(sys),loaded=s.loadedLoop;
 const mode=el('select',{id:'mv','aria-label':'Injection valve'},...Object.entries(valveModes).filter(([key])=>(!key.endsWith('Waste')||sys[key]!==false)&&(sys.samplePump||!['load','direct','sampleWaste'].includes(key))).map(([value,name])=>el('option',{value},name)));
 const inlet=el('select',{id:'valveLine'},...lines.map(value=>el('option',{value},value)));
 if(lines.includes(s.lastLine))inlet.value=s.lastLine;
 const loop=el('select',{id:'valveLoop'},...sys.loops.map(value=>el('option',{value},value+' mL')));
 const volume=el('input',{id:'valveVol',type:'number',min:0,step:'any',placeholder:'Enter volume'});
 const detail=el('div');
 function draw(){
  const k=mode.value;
  detail.replaceChildren();
  if(k.endsWith('Waste')){detail.append(el('p',{},'Practice position. Collection stops until another position is chosen. Loop contents and the simulated signals stay unchanged.'));return}
  if(k==='inject'){
   detail.append(el('p',{},'Apply the loaded loop. Loading alone does not generate a signal.'));return
  }
  if(k!=='manual')detail.append(field('Sample inlet',inlet));
  if(k!=='direct')detail.append(field('Capillary loop capacity',loop));
  detail.append(field('Sample volume (mL)',volume));
  if(k!=='direct'&&loaded)detail.append(el('p',{},'A new load replaces the loop contents.'))
 }
 mode.onchange=draw;mode.value=loaded?'inject':'manual';
 host.replaceChildren(el('strong',{},loaded?'Loop loaded · '+loaded.volume+' mL / '+loaded.capacity+' mL':'Loop empty'),field('Injection valve',mode),detail,el('p',{class:'i-hint'},'Synthetic tracer only. This models valve selection, not physical delivery.'));
 draw()
}
function valveChoice(){
 const action=pb$('#mv').value;
 if(action==='inject'||action.endsWith('Waste'))return {action};
 return {action,line:pb$('#valveLine')?.value,capacity:Number(pb$('#valveLoop')?.value)||undefined,volume:pb$('#valveVol').valueAsNumber}
}
function valveProblem(sys,x){
 if(!Object.hasOwn(valveModes,x.action))return 'Select a valve position.';
 if(x.action.endsWith('Waste')&&sys[x.action]===false)return 'Position unavailable.';
  if(x.action==='sampleWaste'&&!sys.samplePump)return 'No sample pump installed.';if(x.action==='inject'||x.action.endsWith('Waste'))return '';
 if(x.action!=='manual'&&!sampleLines(sys).includes(x.line))return 'Choose a connected sample inlet.';
 if(!Number.isFinite(x.volume)||x.volume<=0)return 'Enter a positive sample volume.';
 if(x.action!=='direct'&&(!sys.loops.includes(x.capacity)||x.volume>x.capacity))return 'Check the selected loop and its capacity.';
 return ''
}
function valveLabel(x){
 return [valveModes[x.action],x.line,x.volume?x.volume+' mL':'',x.capacity?x.capacity+' mL loop':''].filter(Boolean).join(' · ')
}
function applyValve(s,x,v,i){
 const problem=valveProblem(s.system,x);if(problem)return problem;
 const inject=x.action==='inject',direct=x.action==='direct';
 if(inject&&!s.loadedLoop)return 'Loop empty. Load a virtual loop first.';
 const source=inject?s.loadedLoop:x;
 if(x.line)s.lastLine=x.line;
 if(inject)s.loadedLoop=null;
 if(['manual','load'].includes(x.action))s.loadedLoop=x;
 const waste=x.action.endsWith('Waste');
 if(waste&&currentFraction()){s.override('frac',false);s.tube[i]='';s.wasteHold=true}
 else if(!waste&&s.wasteHold){s.override('frac',true);s.tube[i]=currentFraction()||'';s.wasteHold=false}
 const label=(inject?'Inject · ':'')+valveLabel(source);
 (s.valveEvents??=[]).push({...source,action:x.action,source:source.action,at:v,time:s.curves.TM[i]});
 logLine(v,label,'ok','Overrides');
 if(inject||direct){
   (s.pulses??=[]).push(v);s.sampleName='Synthetic tracer';
   RUN.marks.push({name:(direct?source.line:'Loop')+' · '+source.volume+' mL',v,t:s.curves.TM[i]})
 }
 paintRun();return ''
}
function applyManual(k,raw){
 if(k==='valve'){
  if(!RUN.manualRun||!activeRun()||recording)return 'Manual simulation required.';
  return applyValve(RUN.sim,JSON.parse(raw),RUN.sim.curves.V.at(-1),RUN.i-1)
 }
  const s=RUN.sim, i=RUN.i-1, v=s.curves.V[i], input=raw.trim();
  if(!input) return 'Enter a value.';
  if(k==='note'){ logLine(v,'Note: '+input,'warn'); return ''; }
  if(k==='timer'){
   const delay=Number(input);
   if(!Number.isFinite(delay)||delay<0)return 'Enter positive minutes or zero to cancel.';
   s.pauseAt=delay?s.curves.TM[i]+delay:null;
   logLine(v,delay?'Pause scheduled at '+clockText(s.pauseAt):'Timer cancelled','warn');paintRun();return ''
  }
  if(k==='zero'){
   if(s.zeroIndex!==i){s.uvZero=(s.uvZero||0)+s.curves.UV[i];s.zeroIndex=i}
   logLine(v,'UV auto-zero · subsequent readings only','ok');return ''
  }
  if(k==='pulse'&&RUN.manualRun){
   (s.pulses??=[]).push(v);(s.detectorTests??=[]).push(v);
   RUN.marks.push({name:'Detector test '+s.detectorTests.length,v,t:s.curves.TM[i]});
   logLine(v,'Detector test pulse '+s.detectorTests.length,'ok');paintRun();return ''
  }
  if((k==='frac'||k==='next')&&s.system.collector===false)return 'No collector installed.';
  if((k==='next'||k==='frac'&&/^on$/i.test(input))&&s.valveEvents?.at(-1)?.action.endsWith('Waste'))return 'The injection valve is in a waste position. Choose another position before collecting.';
  if(k==='next'){
   const old=currentFraction();
   if(!old)return 'Start collection before advancing to another tube.';
   if(!s.fractions.some(f=>f.id===old&&f.v0<v))return 'Wait for a reading in this tube before advancing.';
   /* An advance ends the tube at this point. It is not a decision about the whole run. */
   s.override('frac',false,{advance:true});s.override('frac',true,{advance:true});s.tube[i]=currentFraction()||'';
   logLine(v,'Advance tube · '+old+' → '+(currentFraction()||'Waste'),'ok');paintRun();return ''
  }
  if(k==='inletA'||k==='inletB'){
   const buffer=buffers().find(b=>b.id===input);
   if(!buffer||!RUN.manualRun)return 'Choose a simulated inlet.';
   s.override(k,input);logLine(v,'Manual '+k+' · '+buffer.name,'warn')
  }else{
  const value=k==='frac'?input.toLowerCase()==='on':Number(input);
  if(k==='frac'&&!/^(on|off)$/i.test(input)) return 'Enter on or off.';
  if(k==='flow'&&!(value>0 && value<=Math.min(s.column.maxFlow,s.system.maxFlow))) return 'Enter a positive flow up to '+Math.min(s.column.maxFlow,s.system.maxFlow)+' mL/min.';
  if(k==='pctb'&&!(value>=0 && value<=100)) return 'Enter a percentage from 0 to 100.';
  if(k==='frac')s.wasteHold=false;   /* the student has decided; the valve no longer holds collection */
  s.override(k,value);
  if(k==='frac')s.tube[i]=currentFraction()||'';
  if(k==='frac'){s.collecting=value;if(value)s.collectedOnce=true}   /* the hand line below is the log for this change */
  logLine(v,'Manual '+({flow:'flow (mL/min)',pctb:'% B',frac:'collection'})[k]+' = '+input,'warn');
  }
  if(s.pendingPressure>s.pressureLimit&&RUN.state==='pause')
    logLine(v,'These settings would give '+s.pendingPressure.toFixed(3)+' MPa, above the '+(+s.pressureLimit.toFixed(3))+' MPa limit. Change them before Continue.','warn');
  if(s.pendingPressure>s.pressureLimit && moving()){
    stopTimer(); setState('err');
    const msg='ALARM  Pre-column pressure '+s.pendingPressure.toFixed(4)+' MPa above limit '+s.pressureLimit.toFixed(4)+' MPa at '+v.toFixed(2)+' mL. Check the manual setting.';
    audit('Pressure alarm',s.system.name,'Manual setting');RUN.alarms.push({pressure:s.pendingPressure,k:'pressure',sev:'bad',msg});
    logLine(v,msg,'bad');pbToast(msg);
  }
  paintRun();
  return '';
}
let viewOnly=false;
/* Patrick's decision, v1.4.0: an Operator may set the fraction size, and it is a
   setting of the run rather than of the system. It is deliberately not saved to
   the database, so it is not configuration, which is what the access table says
   an Operator cannot change. A size stored by an older build is still honoured
   as the starting value. */
const RUNPREF = { size:{} };
const practiceSize = sys => sys ? (RUNPREF.size[sys.id] ?? sys.practiceSize ?? null) : null;
const practiceConnections=new Map();
const moving=()=>RUN.state==='run'||RUN.state==='hold';
const activeRun=()=>!['idle','done'].includes(RUN.state);
function controlWindow(title,body,action,accept,id){
 const d=el('dialog',{class:'scWindow',id},el('h3',{},title),el('div',{class:'dbody'},...body),
   el('div',{class:'dfoot'},el('button',{class:'i-btn',onclick:()=>d.close()},'Cancel'),
   el('button',{class:'i-btn i-primary',onclick:()=>{if(accept()!==false)d.close()}},action)));
 d.onclose=()=>d.remove();return openDialog(d);
}
function connectionDialog(){
 const mode=el('select',{id:'mode'},...['Control','View only','Disconnected'].map(x=>el('option',{},x)));
 mode.selectedIndex=!connected?2:viewOnly?1:0;
 const system=selectedSystem();
 const pick=el('select',{id:'connectionSystem'},...DB.systems.map(s=>el('option',{value:s.id,selected:s.id===system.id},s.name+' · '+accessFor(s))));
 const err=el('div',{role:'alert'});
 const scenario=el('select',{id:'connectionScenario'},...['Available','Another operator has control','Server unavailable'].map(t=>el('option',{},t)));
 const users=el('p',{id:'connectedProfiles'});
 scenario.onchange=()=>{mode.selectedIndex=0;adjust()};
 function adjust(){
  const chosen=DB.systems.find(s=>s.id===pick.value);
  users.textContent=['Available for local control.','Connected users · Practice operator (Control). View only is available.','Server unavailable · Select Available and reconnect to restore the simulation.'][scenario.selectedIndex];
  mode.options[0].disabled=scenario.selectedIndex>0||accessFor(chosen,true)!=='Control';mode.options[1].disabled=scenario.selectedIndex===2||!['Control','View only'].includes(accessFor(chosen,true));
  if(mode.selectedOptions[0].disabled)mode.selectedIndex=mode.options[1].disabled?2:1
 }
 pick.onchange=()=>{scenario.selectedIndex=practiceConnections.get(pick.value)||0;adjust()};pick.onchange();
 controlWindow('Connect to Systems',[field('Virtual system',pick),field('Practice scenario',scenario),users,field('Access',mode),el('p',{},'A system without a saved method opens in manual mode. Selecting a method also selects its system.'),err],'OK',()=>{
  const chosen=DB.systems.find(s=>s.id===pick.value);
  if(mode.selectedOptions[0].disabled){err.textContent='Choose an available access mode.';return false}
  practiceConnections.set(chosen.id,scenario.selectedIndex);
  if(chosen.id!==system.id){
   const first=DB.methods.find(x=>x.system===chosen.id);
   if(first)pb$('#ctlMethod').value=first.id;else manualSelection(chosen);showPreview()
  }
  audit('Connection',selectedSystem().name,mode.value);saveDB();
  connected=mode.selectedIndex!==2;viewOnly=mode.selectedIndex===1;
  pb$('#connect').textContent=!connected?'○ Connect to Systems':viewOnly?'● View only':'● Connected · Control';
  pb$('#connect').classList.toggle('linked',connected);
  setState(RUN.state);status(connected?mode.value+' · Virtual system':'Disconnected');
 },'connections');
}
const START_PAGES={Variables:'Variables',Questions:'Questions and batch ID',Info:'Method information',Result:'Result name and location'};
/* Methods saved before v1.0.7 used one Review page for method information and the result name. */
function startPagesOf(m){
 const saved=m.startPages||['Result'];
 return Object.keys(START_PAGES).filter(k=>saved.includes(k)||saved.includes('Review')&&(k==='Info'||k==='Result'))
}
function configureStart(){
 const m=MED.draft;if(!m)return pbToast('Open a method first.');
 const fields=Object.keys(START_PAGES),checks=fields.map(k=>el('input',{id:'page'+k,type:'checkbox',checked:startPagesOf(m).includes(k)}));
 const question=el('input',{id:'startQuestion',maxlength:100,value:m.question||'Practice objective'});
 controlWindow('Start Protocol · '+m.name,[el('p',{},'Select the pages for this method and save the method. Clearing all pages starts immediately with an automatic name. If the column logbook is on, column selection still follows.'),...fields.map((k,i)=>el('label',{class:'i-f'},checks[i],' '+START_PAGES[k])),field('Question',question)],'Apply',()=>edit(()=>{m.startPages=fields.filter((_,i)=>checks[i].checked);m.question=question.value.trim()||'Practice objective'}),'configureStart')
}
function columnRegister(){
 if(!isAdmin()||activeRun())return pbToast('An idle administrator profile is required.');
 const enabled=el('input',{id:'bookEnabled',type:'checkbox',checked:!!DB.settings.logbook});
 const rows=DB.columns.map(c=>el('input',{value:(c.register||[]).join(', '),maxlength:200}));
 const err=el('p',{role:'alert'});
 controlWindow('Practice column logbook',[el('label',{},enabled,' Require a registered ID for method runs'),el('p',{},'Enter comma-separated practice IDs per type. History counts saved results by ID. Instrument wear remains shared by type.'),...DB.columns.map((c,i)=>el('div',{},field(c.name,rows[i]),(c.register||[]).map(id=>{const n=DB.results.filter(r=>r.startInfo?.unit===id&&r.columnId===c.id).length;return id+' · '+n+' result'+(n===1?'':'s')}).join(' / '))),err],'Save',()=>{
 const sets=rows.map(x=>x.value.split(',').map(v=>v.trim()).filter(Boolean)),all=sets.flat();
 if(new Set(all.map(x=>x.toLowerCase())).size!==all.length){err.textContent='Use unique IDs.';return false}
 DB.columns.forEach((c,i)=>c.register=sets[i]);DB.settings.logbook=enabled.checked;audit('Edited column logbook','Columns',enabled.checked?'ID required':'ID not required');saveDB()
 },'columnRegister')
}
function startProtocol(){
 const m=DB.methods.find(x=>x.id===pb$('#ctlMethod').value);
 if(!m||activeRun()||recording)return;
 prepareRun(m,pb$('#ctlSample').value,{},entry=>scheduleStart(entry.delay,()=>launchEntry(entry)))
}
function launchEntry(entry){
 const {m,folder,name,note,info,sample}=entry;
 if(!connected||viewOnly||accessFor(DB.systems.find(x=>x.id===m.system))!=='Control'||activeRun()||recording)return pbToast('Control unavailable.');
 pb$('#ctlSample').value=sample;RUN.folder=folder;RUN.resultName=name;RUN.note=note;startRun(null,m,info)
}
function prepareRun(original,sample,context,done){
 const m=structuredClone(original),col=DB.columns.find(c=>c.id===m.column),sys=DB.systems.find(s=>s.id===m.system);
 const problem=checkMethod(m)[0];if(problem||!col||!sys)return pbToast(problem||'Review the system and column.');
 const pages=startPagesOf(m);
 const host=el('div'),error=el('p',{role:'alert'}),input=(id,value='')=>el('input',{id,value,maxlength:120});
 const folder=input('runFolder',context.folder||DB.settings.resultFolder||'Results'),result=input('resultName',context.name||freeName(m.name+' '+stampName(),context.folder||DB.settings.resultFolder||'Results')),comment=input('startNote'),batchID=input('batchID'),answer=input('answer');
 const delay=el('input',{id:'runDelay',type:'number',min:0,max:86400,value:0});
 const vars=[];
 for(const ph of m.phases)for(const [key,label] of PHASE_TYPES[ph.type].fields){
  if(typeof ph.p[key]!=='number'||!['flow','volume','sampleVol','pctB','startB','endB','pressureLimit'].includes(key))continue;
  const x=el('input',{type:'number',step:'any',value:ph.p[key],'data-variable':key});
  vars.push(field(phaseLabel(ph)+' · '+label,x));
  x.oninput=()=>{ const q=ph.p;
   /* The emptying volume follows the sample volume here as it does in the editor, floored at the loop. */
   if(key==='sampleVol'&&q.mode==='loop'&&(q.emptyLoop==null||q.emptyLoop===q.sampleVol||q.emptyLoop===Math.max(q.sampleVol||0,q.loopSize||0)))
    q.emptyLoop=Math.max(x.valueAsNumber||0,q.loopSize||0);
   q[key]=x.valueAsNumber }
 }
 let i=0,d;
 function show(){
  error.textContent='';const page=pages[i],plan=expandMethod(m,col),application=m.phases.find(p=>p.type==='sample')?.p;
  d.querySelector('h3').textContent='Start Protocol · '+(context.title||m.name)+' · '+START_PAGES[page]+' ('+(i+1)+'/'+pages.length+')';
  d.querySelector('.i-primary').textContent=i<pages.length-1?'Next':context.action||'Start';
  d.querySelector('#backPage').hidden=!i;
  host.replaceChildren();
  if(page==='Variables')host.append(el('p',{},'Changes apply to this run only.'),...vars);
  if(page==='Questions')host.append(field(m.question||'Practice objective',answer),field('Batch ID',batchID));
  const unsaved=dirty()&&MED.draft?.id===m.id?el('p',{class:'draftNotice'},'Unsaved changes in Method Editor. This run uses the saved revision.'):null;
  const sampleText=application?sampleById(sample)?.name:'Blank';
  if(unsaved&&!i)host.prepend(unsaved);
  if(page==='Info'){
   const rows=[['System',sys.name],['Operator',curUser().name],['Method',m.name],['Revision',m.revision||'Original'],['Column',col.name],['Sample',sampleText],['Method notes',m.notes||'—'],['Method volume',pbFmt(plan.totalVolume)+' mL'],['Planned time',clockText(plan.totalVolume/plan.flow)],['System flow',plan.flow+' mL/min'],['Pressure limit',Math.min(sys.maxPressure,plan.settings.pressureLimit||col.maxPressure)+' MPa'],['Collector',sys.collector?'Installed':'Absent'],['Playback',pb$('#ctlSpeed').selectedOptions[0].text]];
   if(application)rows.splice(6,0,['Sample application',sampleSummary(application,sys)]);
   host.append(table(['Run settings','Assigned values'],rows),el('details',{id:'protocolOutline'},el('summary',{},'Method outline · '+plan.segs.length+' phases'),table(['Phase','Start (mL)','End (mL)'],plan.segs.map(s=>[s.label,pbFmt(s.v0),pbFmt(s.v1)]))))
  }
  if(page==='Result'){
   host.append(table(['Run information',''],[['Method',m.name],['System',sys.name],['Column',col.name],['Sample',sampleText],['Method volume',pbFmt(plan.totalVolume)+' mL · '+clockText(plan.totalVolume/plan.flow)]]),
    field('Result folder',folder),field('Result name',result),field('Run note (optional)',comment));
   if(!context.entries)host.append(field('Simulator delay (seconds)',delay))
  }
  d.querySelector('.dbody').scrollTop=0
 }
 function advance(){
  const fail=t=>{if(d)error.textContent=t;else pbToast(t);return false};
  const issue=checkMethod(m)[0];if(issue)return fail(issue);
  if(i<pages.length-1){i++;show();return false}
  const name=result.value.trim(),dest=folder.value.trim()||'Results';
  if(!name||badName(name)||badName(dest))return fail(name?NAME_RULE:'Enter a result name.');
  if([...DB.results,...(context.entries||[])].some(r=>(r.folder||'Results').toLowerCase()===dest.toLowerCase()&&r.name.toLowerCase()===name.toLowerCase()))return fail('Result already exists. Choose another name.');
  if(!delay.checkValidity())return fail('Enter 0–86400 whole seconds.');
  const finish=unit=>{
  const entry={m,sample,delay:+delay.value,folder:dest,name,note:comment.value.trim(),info:{unit,batchID:batchID.value.trim(),question:m.question||'Practice objective',answer:answer.value.trim()}};
  done(entry)
  };
  if(!context.folder)DB.settings.resultFolder=dest;
  if(d)d.close();
  if(DB.settings.logbook)selectColumn(col,context.title||m.name,finish);else finish('')
 }
 if(!pages.length)return advance();
 d=controlWindow('Start Protocol',[host,error],'Start',advance,'startProtocol');
 const back=button('Back',()=>{if(i){i--;show()}});back.id='backPage';d.querySelector('.i-primary').before(back);show()
}

/* Column identification follows Start when the column logbook is on. */
function selectColumn(col,title,done){
 const ids=col.register||[],error=el('p',{role:'alert'});
 const list=el('select',{id:'columnID'},el('option',{value:''},ids.length?'Select registered column':'No registered columns'),...ids.map(id=>el('option',{value:id},id)));
 const code=el('input',{id:'columnCode',maxlength:120,oninput:()=>{typed.checked=true}});
 const pick=el('input',{type:'radio',name:'columnWay',id:'pickColumn',checked:true}),typed=el('input',{type:'radio',name:'columnWay',id:'typeColumn'});
 list.onchange=()=>{pick.checked=true};
 const d=controlWindow('Column selection · '+title,[el('p',{},'Identify the '+col.name+' column installed for this run.'),
  el('label',{},pick,' Choose from the list'),field('Registered column',list),el('label',{},typed,' Type the column ID'),field('Column ID',code),
  el('p',{class:'i-hint'},'An administrator registers practice IDs in Administration → Column Logbook. Cancel stops this start.'),error],'OK',()=>{
  const wanted=(typed.checked?code.value:list.value).trim(),id=ids.find(x=>x.toLowerCase()===wanted.toLowerCase());
  if(!ids.length){error.textContent='No IDs are registered for this column type. Switch to Lab administrator and add one in Administration → Column Logbook.';return false}
  if(!id){error.textContent=wanted?'That ID is not registered for this column type.':'Select or type a registered ID for this column type.';return false}
  d.close();done(id)
 },'columnSelect')
}

function manualDialog(first='flow'){
 if(recording||!activeRun())return;
 const opts={flow:'System flow',pctb:'Concentration B',frac:'Fraction collection',note:'Logbook note'};
 if(RUN.manualRun)Object.assign(opts,{inletA:'Inlet A',inletB:'Inlet B',valve:'Injection valve',pulse:'Detector test pulse'});
 Object.assign(opts,{zero:'UV auto-zero',timer:'Pause timer',next:'Next tube'});
 if(!RUN.sim.system.collector){delete opts.frac;delete opts.next;if(first==='frac'||first==='next')return pbToast('No collector installed.')}
 if(!opts[first])return pbToast('Available in a manual run only.')
 const s=RUN.sim,queue=[],picker=el('select',{id:'mi','aria-label':'Instructions',size:15},...Object.entries({'Pumps and valves':['flow','pctb','inletA','inletB','valve'],'Detection':['zero','pulse'],'Collection':['frac','next'],'Run':['timer','note']}).filter(([,keys])=>keys.some(k=>opts[k])).map(([label,keys])=>el('optgroup',{label},...keys.filter(k=>opts[k]).map(k=>el('option',{value:k},opts[k])))));
 const field=el('div'),list=el('select',{id:'execution','aria-label':'Execution list',size:5}),err=el('div',{role:'alert'});
 picker.value=first;
 function reset(){
  const k=picker.value;
  err.textContent='';
  if(k==='valve'){valveForm(field,s);return}
  if(['zero','pulse','next'].includes(k)){
   field.replaceChildren(el('input',{id:'mv',type:'hidden',value:'apply'}),el('p',{},
   {zero:'Use the current UV reading as zero for future points. Earlier data stays intact.',pulse:'Add a synthetic UV peak to practice reading the trace. No physical sample model.',next:'Close the current tube and advance to a fresh position.'}[k]));return
  }
  if(k==='inletA'||k==='inletB'){
   field.replaceChildren(el('select',{id:'mv'},...buffers().map(b=>el('option',{value:b.id,selected:b.id===s.segs[0][k]},b.name))));return
  }
  const input=k==='frac'?el('select',{id:'mv'},el('option',{},'on'),el('option',{},'off')):el('input',{type:k==='note'?'text':'number',id:'mv',step:'any',value:k==='flow'?s.flow:k==='pctb'?pbFmt(s.pendingB??s.curves.PB.at(-1),2):''});
  if(k==='frac')input.value=currentFraction()?'on':'off';
  field.replaceChildren(el('label',{class:'i-f'},el('span',{},({flow:'Flow (mL/min)',pctb:'Concentration (%)',frac:'Collect fractions',note:'Note',timer:'Pause after simulated minutes (0 cancels)'})[k]),input));
  err.textContent='';
 }
 const auto=el('input',{type:'checkbox',id:'autoParams'});let edited=false;
 field.oninput=()=>edited=true;picker.onchange=()=>{edited=false;reset()};reset();
 function insert(){
  const k=picker.value,choice=k==='valve'?valveChoice():null,v=choice?JSON.stringify(choice):pb$('#mv').value.trim(),x=Number(v);
   if(choice){
    const problem=valveProblem(s.system,choice);
    if(problem){err.textContent=problem;return false}
   }
  if(!v||k==='timer'&&!(Number.isFinite(x)&&x>=0)||k==='flow'&&!(x>0&&x<=Math.min(s.column.maxFlow,s.system.maxFlow))||k==='pctb'&&!(x>=0&&x<=100)){
   err.textContent=k==='flow'?'Enter flow above 0 and up to '+Math.min(s.column.maxFlow,s.system.maxFlow)+' mL/min.':'Enter a valid value.';return false
  }
  queue.push([k,v]);list.append(el('option',{},choice?valveLabel(choice):opts[k]+' · '+v));list.selectedIndex=queue.length-1;err.textContent='';return true;
 }
 const d=controlWindow('Manual Instructions',[el('div',{class:'instructions'},
 el('div',{},el('b',{},'Instructions'),picker),el('div',{},el('b',{},'Parameters'),el('label',{},auto,' Auto refresh'),field,el('button',{class:'i-btn',onclick:insert},'Insert →')),
 el('div',{},el('b',{},'Execution list'),list,el('button',{class:'i-btn',onclick:()=>{if(list.selectedIndex>=0){queue.splice(list.selectedIndex,1);list.remove(list.selectedIndex)}}},'Delete'))),
 el('p',{},'Execute applies the list at the current measurement. With an empty list, it applies the selected instruction. A later method instruction can replace a manual flow, concentration or inlet setting. Fraction collection stays as you set it: the method will not switch it back on. Its own stops still apply, so collection pauses over a cleaning or storage phase and ends where the method ends it. Switched on by hand during a cleaning or storage phase, or after collection has ended, it fills tubes with whatever is flowing until you switch it off. The clock only advances during Run or Hold.'),err],'Execute',()=>{
  if(s!==RUN.sim||!activeRun()){err.textContent='Run ended. No changes applied.';return false}
  const single=!queue.length;
  if(single&&!insert())return false;
  let loaded=!!s.loadedLoop;
  for(const [cmd,data] of queue){
   if(cmd!=='valve')continue;
   const action=JSON.parse(data).action;
   if(action==='inject'&&!loaded){
    if(single){queue.pop();list.remove(0)}
    err.textContent='Loop empty. Load a virtual loop first.';return false
   }
   if(!action.endsWith('Waste')&&action!=='direct')loaded=action!=='inject'
  }
  while(queue.length){
   const [k,v]=queue[0],before=RUN.state,problem=applyManual(k,v);
   if(problem){err.textContent=problem;return false}
   queue.shift();list.remove(0);
   if(before!=='err'&&RUN.state==='err'&&queue.length){err.textContent='Alarm. Remaining instructions have not run.';return false}
  }
 },'instructions');
 const timer=setInterval(()=>{if(auto.checked&&!edited&&activeRun()&&RUN.sim===s&&['flow','pctb','frac'].includes(picker.value)&&!field.contains(document.activeElement))reset()},400);
 d.addEventListener('close',()=>clearInterval(timer));
}
function arrangeReadouts(){
 const cells=$$('#ctlRead .ro'),hide=DB.settings.hiddenRead||[];
 const live=!!activeRun()&&!recording;
 cells.forEach((c,i)=>{c.hidden=hide.includes(i);const k=({2:'pctb',4:'flow',7:'frac'})[i];
  if(k){c.title=live?'Double-click for manual instructions':'Manual instructions need a run in progress';
   c.ondblclick=()=>live?manualDialog(k):pbToast('Start a run to use manual instructions.')}});
 pb$('#ctlRead .readouts').style.gridTemplateColumns='repeat('+Math.max(1,cells.length-hide.length)+',1fr)';
}
function styleControls(){
 if(recording)return;
 const state=RUN.chart.state,pref=DB.settings.plot||{};
 $$('#ctlLegend .i-chip').forEach((chip,i)=>{
  const s=state.series[i],colour=pref.colours?.[i];
  if(colour)chip.style.background=colour;
  if(!RUN.sim||!s)return;
  if(colour)s.colour=colour;
  s.axis=i===(pref.axis??0)?'left':'right';s.width=Number(pref.width)||1.5
 });
 state.fixedY=RUN.sim?pref.scale:null;state.yZoom=null;RUN.chart.draw()
}
function customize(){
 const options=['UV 280','Conductivity','Concentration B','Pressure','System flow','Volume','Run time','Fraction','System state'];
 const boxes=options.map((name,i)=>el('input',{type:'checkbox',checked:!(DB.settings.hiddenRead||[]).includes(i)}));
 const scroll=el('input',{type:'checkbox',checked:DB.settings.scroll!==false});
 const curves=$$('#ctlLegend input'),copies=curves.map(c=>el('input',{type:'checkbox',checked:c.checked}));
 const line=(b,t)=>el('label',{},b,' '+t);
 const pref=DB.settings.plot||{},group=el('select',{id:'readGroup'},...['Custom','All','Signals','Operation'].map(n=>el('option',{},n)));
 group.onchange=()=>{if(group.selectedIndex)boxes.forEach((b,i)=>b.checked=group.selectedIndex===1||i===8||(group.selectedIndex===2?i<4:i>=3))};
 boxes.forEach(b=>b.onchange=()=>group.selectedIndex=0);
 const axis=el('select',{id:'activeAxis'},...curves.map(c=>el('option',{},c.parentNode.textContent)));axis.selectedIndex=pref.axis??0;
 const width=el('input',{type:'number',min:1,max:5,step:.5,value:pref.width||1.5});
 const limits=[0,1].map(i=>el('input',{id:'limit'+i,type:'number',step:'any',value:pref.scale?.[i]??'',placeholder:'Auto'}));
 const colours=curves.map((c,i)=>el('input',{type:'color',value:pref.colours?.[i]||['#1b5e96','#b36b00','#2f7d32','#8e2fa8'][i],title:c.parentNode.textContent}));
 const style=el('details',{},el('summary',{},'Curve style and scale'),field('Left axis · remaining curves share the right axis',axis),field('Left axis minimum',limits[0]),field('Left axis maximum',limits[1]),field('Line width (1–5)',width),...colours.map((x,i)=>line(x,curves[i].parentNode.textContent)));
 const error=el('div',{role:'alert'});
 controlWindow('Customize · System Control',[recording?null:field('Readout group',group),recording?null:el('fieldset',{},el('legend',{},'Simulation run data'),el('div',{class:'checkgrid'},...boxes.map((b,i)=>line(b,options[i])))),el('fieldset',{},el('legend',{},'Visible curves'),el('div',{class:'checkgrid'},...copies.map((b,i)=>line(b,curves[i].parentNode.textContent)))),recording?null:style,line(scroll,'Autoscroll run log'),error],'Apply',()=>{
  if(!recording&&!boxes.some(b=>b.checked)||!copies.some(b=>b.checked)){error.textContent='Choose at least one reading and curve.';return false}
  if(!recording){
   const scale=limits.some(x=>x.value||x.validity.badInput)?limits.map(x=>x.valueAsNumber):null;
   if(!width.value||!width.checkValidity()||scale&&!(scale[1]>scale[0])){error.textContent='Check width and enter an increasing range or leave both limits blank.';return false}
   if(!copies[axis.selectedIndex].checked)axis.selectedIndex=copies.findIndex(c=>c.checked);
   DB.settings.plot={axis:axis.selectedIndex,scale,colours:colours.map(c=>c.value),width:+width.value};
   styleControls()
  }
  DB.settings.hiddenRead=options.map((_,i)=>i).filter(i=>!boxes[i].checked);
  DB.settings.scroll=scroll.checked;
  if(!recording)DB.settings.visible=copies.map(c=>c.checked);
  saveDB();if(!recording)arrangeReadouts();
  curves.forEach((c,i)=>{c.checked=copies[i].checked;if(recording||RUN.sim)c.dispatchEvent(new Event('change'))});
 },'customize');
}

function manualStart(){
 const sys=selectedSystem();
 if(!connected||viewOnly||accessFor(sys)!=='Control'||activeRun()||recording)return pbToast('Connect with control access first.');
 const m=DB.methods.find(x=>x.id===pb$('#ctlMethod').value);
 const columns=el('select',{id:'manualColumn'},...DB.columns.map(c=>el('option',{value:c.id},c.name)));
 columns.value=m?.column||curColumn().id;
 const column=()=>DB.columns.find(c=>c.id===columns.value);
 const number=(id,value)=>el('input',{type:'number',id,step:'any',value});
 const rate=number('manualFlow',Math.min(1,column().maxFlow,sys.maxFlow)),limit=number('manualVolume',20),mix=number('manualB',0);
 const pressure=number('manualPressure',Math.min(sys.maxPressure,column().maxPressure));
 const amount=number('manualSize',practiceSize(sys)||DB.settings.fractionSize||1);
 const collect=el('input',{id:'manualCollect',type:'checkbox',disabled:!sys.collector});
 const speed=pb$('#ctlSpeed').cloneNode(true);speed.id='manualSpeed';speed.querySelector('[value="0"]').remove();speed.value=+pb$('#ctlSpeed').value?pb$('#ctlSpeed').value:'60';
 const name=el('input',{id:'manualName',maxlength:90,value:'Manual '+stampName()});
 const note=el('input',{id:'manualNote',maxlength:180});
 const err=el('div',{role:'alert'}),info=el('p',{class:'i-hint'});
 const refresh=()=>{
  const c=column();rate.value=Math.min(+rate.value||1,c.maxFlow,sys.maxFlow);pressure.value=Math.min(sys.maxPressure,c.maxPressure);
  info.textContent='Virtual limits · '+Math.min(sys.maxFlow,c.maxFlow)+' mL/min and '+pressure.value+' MPa'
 };
 columns.onchange=refresh;refresh();
 const buffer=(key)=>el('select',{id:key},...buffers().map(b=>el('option',{value:b.id},b.name)));
 const a=buffer('manualAIn'),b=buffer('manualBIn');
 const initial=m&&expandMethod(m,column()).segs[0];
 if(initial){a.value=initial.inletA;b.value=initial.inletB}
 controlWindow('Manual run · '+sys.name,[
 el('p',{},'This blank run starts paused at the first reading. Review the settings, then select Continue to begin at the chosen speed.'),
 el('div',{class:'inputGrid'},field('Column',columns),field('Playback speed',speed)),info,
 el('div',{class:'inputGrid'},field('System flow (mL/min)',rate),field('Pressure alarm (MPa)',pressure),field('Inlet A',a),field('Inlet B',b),field('Initial B (%)',mix),field('Stop after volume (mL)',limit),
 sys.collector?field('Fraction size (0.01–100 mL)',amount):null,el('label',{},collect,sys.collector?' Collect from start':' Collector unavailable')),
 field('Result name',name),field('Run note',note),err],'Start paused',()=>{
  const col=column(),flow=rate.valueAsNumber,ml=limit.valueAsNumber,p=pressure.valueAsNumber,pct=mix.valueAsNumber;
  const fail=t=>{err.textContent=t;return false};
  if(!(flow>0&&flow<=Math.min(col.maxFlow,sys.maxFlow)&&ml>=0.1&&ml<=1000))return fail('Check the flow limit and choose a stop volume from 0.1 to 1000 mL.');
  if(!(p>0&&p<=Math.min(sys.maxPressure,col.maxPressure)))return fail('Choose a positive pressure alarm within the displayed limit.');
  if(!(pct>=0&&pct<=100))return fail('Enter a percentage from 0 to 100.');
  if(sys.collector&&!(amount.valueAsNumber>=0.01&&amount.valueAsNumber<=100))return fail('Enter a fraction size from 0.01 to 100 mL.');
  if(!name.value.trim()||DB.results.some(r=>r.folder==='Manual runs'&&r.name.toLowerCase()===name.value.trim().toLowerCase()))return fail('Enter a unique result name.');
  if(badName(name.value))return fail(NAME_RULE);
  RUN.folder='Manual runs';RUN.resultName=name.value.trim();RUN.note=note.value.trim();
  pb$('#ctlSpeed').value=speed.value;
  manualSelection(sys);
  startRun({id:pbUid(),manual:true,name:'Manual run',system:sys.id,column:col.id,collect:collect.checked,fractionSize:amount.valueAsNumber,phases:[
   {type:'settings',p:{flow,pressureLimit:p,temp:COND_REF_T}},
   {type:'isocratic',label:'Manual control',p:{volume:ml/col.cv,inletA:a.value,inletB:b.value,pctB:pct}}
  ]});
 },'manualStart')
}
function manualSelection(sys){
 const ms=pb$('#ctlMethod');
 ms.querySelector('[data-manual]')?.remove();
 ms.append(el('option',{'data-manual':sys.id,value:'manual:'+sys.id},'Manual · '+sys.name));ms.selectedIndex=ms.options.length-1
}
function resetZoom(){
 RUN.zoom=null;RUN.stack=[];RUN.chart.set({zoom:null,yZoom:null});
}
/* Stored as a user id. Builds before v1.0.10 stored the display name. */
const recipientOf=sys=>DB.users.find(u=>u.id===sys.recipient)||DB.users.find(u=>u.name===sys.recipient);
function systemPreferences(){
 const sys=selectedSystem(),err=el('p',{role:'alert'}),locked=activeRun()||recording||viewOnly||!connected||accessFor(sys)!=='Control';
 const size=el('input',{id:'sysSize',type:'number',min:0.01,max:100,step:'any',value:practiceSize(sys)??'',placeholder:'Use simulator default',disabled:!!locked||!sys.collector});
 const recipient=el('select',{id:'recipient'},el('option',{value:''},'Off'),...DB.users.filter(u=>u.enabled!==false).map(u=>el('option',{value:u.id},u.name)));
 recipient.value=recipientOf(sys)?.id||'';recipient.disabled=!!locked;
 const tree=(name,...kids)=>el('details',{open:true},el('summary',{},name),...kids);
 controlWindow('System settings · '+sys.name,[
 tree('Instrument limits',el('p',{},'Flow up to '+sys.maxFlow+' mL/min · Pressure up to '+sys.maxPressure+' MPa · Edit profile in Administration.')),
 tree('Collection',field('Fraction size for the next run (0.01–100 mL)',size),el('p',{},locked?'Read only. Connect with control access while idle to edit.':'Blank uses the simulator default. Anyone with control access can set this, including an Operator. It applies to the runs started from this profile and is not saved to the database, so it is not a change to the configuration.')),
 tree('Alarm notifications · local only',field('Preview recipient',recipient),button('Test notification',()=>err.textContent=recipient.value?'Preview for '+recipient.selectedOptions[0].textContent+' · Test alarm. Nothing sent.':'Select a recipient.')),
 button('Restore defaults',()=>{if(!size.disabled)size.value='';if(!locked)recipient.value=''}),err],'Apply',()=>{
 if(!size.disabled&&!size.checkValidity()){err.textContent='Check the fraction size range.';return false}
 if(!size.disabled)RUNPREF.size[sys.id]=size.value?size.valueAsNumber:null;
 if(!locked){sys.recipient=recipient.value;audit('Edited system settings',sys.name,'Fraction size for the next run '+(practiceSize(sys)||'default'));saveDB()}
 },'systemPreferences')
}
function controlViews(bar){
 const pane=pb$('#ctlPanes'),nav=el('aside',{id:'controlNav'}),wrap=el('div',{id:'controlWork'});
 pane.before(wrap);wrap.append(nav,pane);
 const parts=[...pane.querySelectorAll(':scope > .pane')],names=['Run data','Chromatogram','Process picture','Run log'];
 function layout(){
  const [read,plot,scheme,log]=parts,lower=!scheme.hidden||!log.hidden;
  pane.style.setProperty('--read',read.hidden?'0px':'65px');
  pane.style.setProperty('--graph',plot.hidden?'0px':lower?'minmax(205px,1fr)':'1fr');
  pane.style.setProperty('--lower',!lower?'0px':plot.hidden?'1fr':'var(--bottom,clamp(155px,27vh,320px))');
  pane.querySelector('.grip').hidden=!lower||plot.hidden;
  scheme.style.gridColumn=log.hidden?'1/-1':'';log.style.gridColumn=scheme.hidden?'1/-1':''
 }
 function fill(){
  nav.replaceChildren(el('h2',{},'Method Navigator',button('×',()=>{nav.hidden=true;pb$('#controlView')?.focus({preventScroll:true})},'Close Method Navigator')));
  for(const folder of new Set(DB.methods.map(methodFolder))){
   const node=el('details',{open:true},el('summary',{},folder));
   for(const m of DB.methods.filter(x=>methodFolder(x)===folder)){
    const b=button(m.name,()=>{if(!activeRun()&&!recording)syncMethods(m.id)});
    b.disabled=activeRun()||!!recording;b.setAttribute('aria-pressed',String(m.id===pb$('#ctlMethod').value));node.append(b)
   }nav.append(node)
  }
  if(!DB.methods.length)nav.append(el('p',{},'No saved methods.'));
  if(DB.queue.length){
   const q=button('Method queue ('+DB.queue.length+')',()=>queueDialog(true));q.id='navQueue';q.disabled=activeRun()||!!recording;nav.append(q)
  }
 }
 nav.refresh=keepFocus('#controlNav',fill);
 const view=button('View ▾',()=>editorMenu(view,[['Method Navigator',()=>{nav.hidden=!nav.hidden;fill()},!nav.hidden],['Dock navigator '+(wrap.style.flexDirection==='row-reverse'?'left':'right'),()=>{wrap.style.flexDirection=wrap.style.flexDirection==='row-reverse'?'row':'row-reverse';nav.hidden=false;fill()}],...parts.map((p,i)=>[names[i],()=>{if(!p.hidden&&parts.filter(x=>!x.hidden).length===1)return;p.hidden=!p.hidden;layout()},!p.hidden]),['Restore default view',()=>{parts.forEach(p=>p.hidden=false);nav.hidden=false;fill();wrap.style.flexDirection='';pane.style.removeProperty('--bottom');layout()}]]));
 view.id='controlView';bar.append(view,button('System settings…',systemPreferences));
 const filter=el('select',{id:'logFilter','aria-label':'Filter events'},el('option',{value:''},'All events'),...['Run','Overrides','Notes','Advisories','Alarms'].map(k=>el('option',{},k)));
 filter.onchange=()=>$$('#ctlLog [data-kind]').forEach(n=>n.hidden=!!filter.value&&filter.value!==n.dataset.kind);
 pb$('#logTitle').after(filter);layout()
}
function instrumentF1Key(e){
 if(MODE!=='instrument')return;
 if(e.key!=='F1')return;e.preventDefault();if(pb$('#contextHelp[open]'))return;
 const topic=pb$('dialog[open] h3')?.textContent||pb$('#modules [aria-selected=true]')?.textContent;
 const tip=activeRun()?'Hold continues recording while method position stays fixed. Pause stops movement. End saves a partial run and cancels waiting methods.':({method:'Use Method → Start Protocol to choose pages. Save before running.',control:'Select a method in the Method Navigator, then Run. Manual practice starts paused. Right-click a component for available actions.',admin:'Manage practice systems and column IDs here. Connection scenarios are local.',eval:'Select a saved result and open its properties to review run details.'})[pb$('#modules [aria-selected=true]')?.dataset.mod];
 controlWindow('Help · '+topic,[el('p',{},tip)],'Close',()=>{},'contextHelp')
}
function setupControlTools(){
 const bar=pb$('#m-control .toolbar');
 const pause=el('button',{class:'i-btn',id:'btnPause',onclick:pauseRun},'Pause');
 pb$('#btnEnd').before(pause,el('button',{class:'i-btn',id:'btnContinue',onclick:resumeRun},'Continue'));
 const mark=el('button',{class:'i-btn',id:'markRun',onclick:()=>{
   const entry=el('input',{type:'text',id:'markName',maxlength:44,value:'Mark '+(RUN.marks.length+1)});
   const s=RUN.sim;
   const fault=el('div',{role:'alert'});
   controlWindow('Set mark',[field('Mark name',entry),fault],'Set mark',()=>{
    if(!activeRun()||s!==RUN.sim)return pbToast('Run ended.');
    if(!entry.value.trim()){fault.textContent='Enter a name for the mark.';return false}
    const v=s.curves.V.at(-1);RUN.marks.push({name:entry.value.trim(),v,t:s.curves.TM.at(-1)});logLine(v,'Mark · '+entry.value.trim(),'ok');pushCurves();
   },'markDialog');
 }},'Set mark');
 const tools=el('div',{class:'commands'},pb$('#btnRun'),pb$('#btnHold'),pause,pb$('#btnContinue'),pb$('#btnEnd'),el('i'),pb$('#btnManual'),mark,el('i'),el('button',{class:'i-btn',id:'customizeBtn',onclick:customize},'Customize…'),
 el('button',{class:'i-btn',id:'resetZoom',onclick:()=>{pb$('#follow').checked=false;resetZoom()}},'Reset zoom'),
 el('span',{id:'systemState'}),pb$('#ctlPhase'));
 controlViews(bar);bar.after(tools,el('div',{id:'alarmStrip',role:'alert',hidden:true}));
 const svg=pb$('#ctlScheme svg');
 svg.querySelectorAll('text,#bed').forEach(x=>x.style.pointerEvents='none');
 for(const [id,key,title] of [['a','flow','Pump A'],['b','flow','Pump B'],['mix','pctb','Mixer'],['frac','frac','Collector'],['waste','frac','Outlet'],['uv','zero','UV detector'],['inj','valve','Injection valve'],['smp','valve','Sample inlet']]){
  const box=pb$('#bx-'+id); if(!box)continue;
  box.setAttribute('tabindex','0');box.setAttribute('role','button');box.setAttribute('aria-label',title+' manual instructions');
  box.dataset.instruction=key;
  box.onclick=()=>{if(box.ariaDisabled!=='true')manualDialog(key)};
  box.oncontextmenu=e=>{e.preventDefault();if(box.ariaDisabled==='true')return;editorMenu(box,[[title+' instructions',box.onclick],['Component status',()=>pbToast(title+' · '+pb$('#routeStatus').textContent)],['Add mark','markRun']],e)};
  box.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();box.onclick()}};
 }
 const host=pb$('#ctlChart');
 let drag=null;
 function position(e){
  const r=host.getBoundingClientRect(),s=RUN.chart.state;
  const [a,b]=s.zoom||[s.xmin,s.xmax];
  return a+(b-a)*clamp((e.clientX-r.left-52)/(r.width-110),0,1);
 }
 host.onpointerdown=e=>{
  if(e.button!==0)return;
  drag=[position(e),e.clientX,e.clientY];host.setPointerCapture(e.pointerId);
 };
 host.onpointercancel=()=>drag=null;
 host.onpointerup=e=>{
  if(!drag)return;
  const [a,x,y]=drag;drag=null;
  const b=position(e);if(Math.abs(e.clientX-x)<9||a===b)return;
  pb$('#follow').checked=false;const state=RUN.chart.state;(RUN.stack??=[]).push({zoom:state.zoom,yZoom:state.yZoom});
  if(Math.abs(e.clientY-y)>12){
   const top=host.getBoundingClientRect().top+12,height=state.h-12-(state.fractions.length?58:34);
   const bounds=[Math.max(y,e.clientY),Math.min(y,e.clientY)].map(v=>clamp(1-(v-top)/height,0,1));
   if(bounds[1]>bounds[0])state.yZoom=state.displayBounds.map(([lo,hi])=>bounds.map(f=>lo+f*(hi-lo)))
  }
  RUN.zoom=[Math.min(a,b),Math.max(a,b)];RUN.chart.set({zoom:RUN.zoom});
 };
 host.oncontextmenu=e=>{
  e.preventDefault();$$('.plotmenu').forEach(n=>n.remove());
  const menu=el('div',{class:'plotmenu',tabindex:-1,style:'left:'+Math.max(0,Math.min(innerWidth-160,e.clientX))+'px;top:'+Math.min(innerHeight-130,e.clientY)+'px'});
  for(const [title,fn] of [['Undo zoom',()=>{const prev=RUN.stack?.pop();RUN.zoom=prev?.zoom||null;RUN.chart.set({zoom:RUN.zoom,yZoom:prev?.yZoom||null})}],['Reset zoom',()=>pb$('#resetZoom').click()],['Customize…',customize]]){
    menu.append(el('button',{onclick:()=>{menu.remove();fn()}},title));
  }
  pb$('#instrument').append(menu);menu.focus();menu.onfocusout=e=>{if(!menu.contains(e.relatedTarget))menu.remove()};menu.onkeydown=e=>{if(e.key==='Escape')menu.remove()};
 };
 pb$('#scale').addEventListener('change',()=>{resetZoom();if(RUN.sim)pushCurves()});
 pb$('#follow').addEventListener('change',()=>{resetZoom();if(RUN.sim)pushCurves()});
 pb$('#ctlRead').oncontextmenu=pb$('#ctlLog').oncontextmenu=e=>{e.preventDefault();customize()};
 if(DB.settings.visible)$$('#ctlLegend input').forEach((c,i)=>c.checked=DB.settings.visible[i]??c.checked);
}


const badName=text=>/[<>:"/\\|?*]/.test(text),NAME_RULE='Names cannot contain < > : " / \\ | ? or *.';
/* =============================================================== SHELL == */
let batch=null;
function queueLocked(id){return batch?.items.some(m=>m.id===id)}
function queueDialog(review=false){
 const ids=DB.queue.slice(),list=el('div',{id:'qList'}),error=el('div',{role:'alert'});
 const pick=el('select',{id:'qPick','aria-label':'Method to add'},...DB.methods.map(m=>el('option',{value:m.id},(m.folder||'Methods')+' / '+m.name)));
 if(DB.methods.some(m=>m.id===MED.draft?.id))pick.value=MED.draft.id;
 const methods=()=>ids.map(id=>DB.methods.find(m=>m.id===id));
 const samples=ids.map(()=>pb$('#ctlSample').value);
 const sys=m=>DB.systems.find(s=>s.id===m?.system);
 function draw(){
  error.textContent='';
  const rows=methods().map((m,i)=>[i+1,m.name,sys(m)?.name,DB.columns.find(c=>c.id===m.column)?.name,review?(m.phases.some(p=>p.type==='sample')?pb$('#ctlSample').selectedOptions[0].text:'Blank'):'']);
  const grid=table(['#','Method','System','Column',review?'Sample':'Order'],rows);
  if(review)grid.querySelectorAll('tbody tr').forEach((tr,i)=>{
   if(!methods()[i].phases.some(p=>p.type==='sample'))return;
   const select=pb$('#ctlSample').cloneNode(true);select.removeAttribute('id');
   select.setAttribute('aria-label','Sample for run '+(i+1));select.value=samples[i];select.onchange=()=>samples[i]=select.value;
   const m=methods()[i];tr.lastChild.replaceChildren(select,el('div',{class:'i-hint'},sampleSummary(m.phases.find(p=>p.type==='sample').p,sys(m))))
  });
  if(!review)grid.querySelectorAll('tbody tr').forEach((tr,i)=>{
   const shift=j=>{ids.splice(j,0,ids.splice(i,1)[0]);draw()};
   if(i)tr.lastChild.append(button('↑',()=>shift(i-1),'Move up'));
   if(i<ids.length-1)tr.lastChild.append(button('↓',()=>shift(i+1),'Move down'));
   tr.lastChild.append(button('Remove',()=>{ids.splice(i,1);draw()}))
  });
  list.replaceChildren(grid);
  if(!ids.length)list.append(el('p',{},'Add saved methods to the queue.'))
 }
 const folder=el('input',{id:'qFolder',maxlength:60,value:'Queue '+stampName()});
 const when=el('select',{id:'queueWhen'},el('option',{value:'now'},'Immediately'),el('option',{value:'time'},'At time'));
 const clock=el('input',{id:'queueTime',type:'time'}),clockField=field('Start time (next 24 hours)',clock);
 clockField.style.display='none';when.onchange=()=>{clockField.style.display=when.value==='time'?'':'none'};
 const intro=review?[field('Result folder',folder),field('Start',when),clockField,el('p',{},'Review the saved methods and sample for each run. The current speed applies to the queue. End cancels all remaining runs.')]:
 [el('p',{},'Use saved methods for one system. The queue uses the latest saved versions at start.'),el('div',{class:'toolbar'},pick,button('Add',()=>{
  if(!pick.value)return;
  if(ids.length>=12){error.textContent='This simulator supports 12 runs per queue.';return}
  ids.push(pick.value);draw()
 }))];
 draw();
 controlWindow(review?'Start Protocol · Method queue':'Method queue',[...intro,list,error],review?'Review entries':'Save queue',()=>{
  const items=methods(),first=items[0];
  const fail=t=>{error.textContent=t;return false};
  if(items.some(m=>!m||m.system!==first.system))return fail('Choose methods assigned to the same system.');
  if(!review){
   if(!canSave())return fail('An Observer profile cannot save changes to the method queue.');
   DB.queue=ids;audit('Saved queue',sys(first)?.name||'Methods',ids.length+' methods');saveDB();related();pbToast('Queue saved. Review it in System Control.');return
  }
  if(activeRun()||recording||!first||!folder.value.trim())return fail('Return to idle simulation and specify a result folder.');
  if(badName(folder.value))return fail(NAME_RULE);
  if(items.some((m,i)=>DB.results.some(r=>(r.folder||'Results').toLowerCase()===folder.value.trim().toLowerCase()&&r.name.toLowerCase()===(String(i+1).padStart(2,'0')+' '+m.name).toLowerCase())))return fail('This folder already contains a result with the same name. Choose another folder.');
  if(!connected||viewOnly||accessFor(sys(first))!=='Control')return fail('Connect with control access to the assigned system.');
  for(const m of items){
   const plan=expandMethod(m,DB.columns.find(c=>c.id===m.column));
   const problem=checkMethod(m)[0];if(problem||!(plan.totalVolume>0&&plan.flow>0))return fail(m.name+' · '+(problem||'Review the method in Method Editor.'))
  }
  let startAt=0;
  if(when.value==='time'){
   if(!clock.value)return fail('Enter a start time.');
   const [h,min]=clock.value.split(':').map(Number),at=new Date();at.setHours(h,min,0,0);
   if(at<=Date.now())at.setDate(at.getDate()+1);startAt=+at
  }
  const entries=[],dest=folder.value.trim();
  function prepareNext(){
   const i=entries.length;
   if(i===items.length)return scheduleStart(startAt?Math.max(0,Math.ceil((startAt-Date.now())/1000)):0,()=>{
    batch=makeQueue(entries,dest);audit('Started queue',sys(first).name,batch.folder);nextQueued()
   });
   const m=items[i];prepareRun(m,samples[i],{entries,folder:dest,name:String(i+1).padStart(2,'0')+' '+m.name,title:'Run '+(i+1)+' / '+items.length+' · '+m.name,action:i===items.length-1?'Start queue':'Next run'},entry=>{entries.push(entry);prepareNext()})
  }
  prepareNext()
 },'queueWindow')
}
function scheduleStart(seconds,start){
 if(!seconds)return start();
 const until=Date.now()+seconds*1000,display=el('p');
 const d=controlWindow('Delayed start',[display,el('p',{},'Keep this tab open. Cancel discards the prepared start.')],'Start now',()=>{clearInterval(timer);start()},'delayedStart');
 const tick=()=>{if(!d.open)return clearInterval(timer);const left=Math.ceil((until-Date.now())/1000);display.textContent='Starting in '+left+' seconds';if(left<=0){clearInterval(timer);d.close();start()}};
 const timer=setInterval(tick,200);tick()
}
function makeQueue(entries,folder){
 return {entries,get items(){return entries.map(e=>e.m)},index:0,id:pbUid(),folder}
}
function nextQueued(){
 const entry=batch.entries[batch.index];
 syncMethods(entry.m.id);launchEntry(entry);
 if(batch&&!activeRun()){batch=null;related();pbToast('Queue stopped. Check the method.')}
}
function appendRun(){
 const current=RUN.sim,methods=DB.methods.filter(m=>m.system===current.system.id);
 const pick=el('select',{id:'appendMethod'},...methods.map(m=>el('option',{value:m.id},m.name))),sample=pb$('#ctlSample').cloneNode(true);sample.id='appendSample';sample.value=pb$('#ctlSample').value;
 const error=el('p',{role:'alert'});
 const d=controlWindow('Add to running methods',[field('Method',pick),field('Sample',sample),error],'Review',()=>{
  const m=methods.find(x=>x.id===pick.value);
  if(!activeRun()||current!==RUN.sim)return pbToast('Run changed. Reopen the queue.');
  if(!m||checkMethod(m).length||batch?.entries.length>=12){error.textContent='Choose a valid method. Maximum 12 entries.';return false}
  const q=batch||makeQueue([{m:RUN.options.method,sample:pb$('#ctlSample').value,name:RUN.resultName,folder:RUN.folder}],RUN.folder);
  d.close();prepareRun(m,sample.value,{entries:q.entries,folder:q.folder,action:'Add to queue'},entry=>{
   if(current!==RUN.sim||!activeRun())return pbToast('Run changed. Entry discarded.');
   q.entries.push(entry);batch=q;logLine(current.curves.V.at(-1),'Queued · '+entry.name);related()
  })
 },'appendRun')
}
function runningMethods(){
 const q=batch,box=el('div');
 const d=controlWindow('Running methods',[box],'Close',()=>{},'runningMethods');
 d.querySelector('.dfoot button').remove();
 let last='';
 function draw(){
  if(q!==batch)return d.close();
  const stamp=q.index+RUN.state+q.entries.length;if(last===stamp)return;last=stamp;
  const grid=table(['#','Method','Result','Status','Pending runs'],q.entries.map((e,i)=>[i+1,e.m.name,e.folder+' / '+e.name,i<q.index?'Completed':i===q.index?pb$('#sbState').textContent:'Waiting','']));
  grid.querySelectorAll('tbody tr').forEach((row,i)=>{
   if(i<=q.index)return;
   function move(j){
    if(batch!==q||i<=q.index||j!=null&&j<=q.index)return draw();
    const [entry]=q.entries.splice(i,1);if(j!=null)q.entries.splice(j,0,entry);
    logLine(RUN.sim.curves.V.at(-1),(j==null?'Removed pending run · ':'Moved pending run to '+(j+1)+' · ')+entry.name);last='';draw();related()
   }
   if(i>q.index+1)row.lastChild.append(button('Up',()=>move(i-1)));
   if(i<q.entries.length-1)row.lastChild.append(button('Down',()=>move(i+1)));
   row.lastChild.append(button('Remove',()=>move(null)))
  });box.replaceChildren(grid)
 }
 draw();const timer=setInterval(draw,250);d.addEventListener('close',()=>clearInterval(timer))
}
function completedResult(r){
 if(pb$('#m-admin.i-on'))renderAdmin();else related();
}
function systemPage(id){
 ADM.page='sys';ADM.selected=id;switchModule('admin')
}
function editLinked(m){
 if(!m)return;
 if(MED.draft?.id!==m.id){
  if(!canReplace())return;
  openMethod(m)
 }
 switchModule('method')
}
function runDetails(r){
 const m=r.methodSnapshot,sys=r.systemProfile;
 const rows=[['Result',r.name],['Folder',r.folder||'Results'],['Created',r.created],['Profile',r.user||'—'],['Status',r.endedEarly?'Ended early':'Complete']];
 if(r.manualSetup?.phases?.[0]?.p&&r.manualSetup.phases[1]?.p){
  const [settings,phase]=r.manualSetup.phases;
  rows.push(['Initial flow',settings.p.flow+' mL/min'],['Initial B',phase.p.pctB+' %'],['Initial inlet A',bufById(phase.p.inletA).name],['Initial inlet B',bufById(phase.p.inletB).name],['Synthetic UV pulses',r.tracers?.length||0],['Detector tests',r.detectorTests?.length??'Unclassified'])
 }
 if(r.valveEvents?.length)for(const x of r.valveEvents)rows.push([clockText(x.time)+' · Injection valve',valveLabel(x)]);
 for(const f of r.faults||[])if(f.acknowledged)rows.push(['Alarm acknowledged',f.acknowledged.user+' · '+f.acknowledged.at]);
 if(r.startInfo){const a=r.startInfo;if(a.unit)rows.push(['Column ID',a.unit]);if(a.batchID)rows.push(['Batch ID',a.batchID]);if(a.answer)rows.push([a.question,a.answer])}
 if(r.analysisNote)rows.push(['Evaluation notes',r.analysisNote]);
 const application=m?.phases.find(ph=>ph.type==='sample')?.p;if(application)rows.push(['Sample application',sampleSummary(application,sys)]);
 if(m?.revision)rows.push(['Method revision',m.revision]);
 if(r.queue)rows.push(['Queue position',r.queue.position+' / '+r.queue.count]);
 if(r.recorded)rows.push(['Source','Recorded curves'],['Channels',r.traces.map(t=>t.label).join(', ')]);
 else rows.push(['System',r.systemName],['Instrument ID',sys?.serial||'—'],['Column',r.columnName],['Method',r.methodName],['Sample',r.sampleName],['Run note',r.note||'—']);
 const body=[table(['Run information','Value'],rows)];
 if(m)body.push(el('h3',{},'Method at start'),el('p',{},(m.folder||'Methods')+' / '+m.name),table(['Phase','Type'],m.phases.map(p=>[phaseLabel(p),PHASE_TYPES[p.type]?.label||p.type])));
 else body.push(el('p',{},'No saved method snapshot for this result.'));
 if(r.log?.length)body.push(button('Export run log',()=>download('run-log-'+r.id+'.json','application/json',JSON.stringify({
  result:r.name,operator:r.user,system:r.systemName,column:r.columnName,created:r.created,manual:!!r.manual,setup:r.manualSetup,startInfo:r.startInfo,valveEvents:r.valveEvents,detectorTests:r.detectorTests,injectionVolume:r.injectionStarted?r.injectionVolume:null,marks:r.marks,events:r.log,faults:r.faults,endedEarly:r.endedEarly
 },null,2))));
 const d=controlWindow('Result properties',body,'Close',()=>{},'runDetails');d.querySelector('.dfoot button').remove()
}
function copySource(r){
 if(!canReplace())return;
 const m=structuredClone(r.methodSnapshot);
 if(!DB.systems.some(s=>s.id===m.system)){
  if(!confirm('Original system removed. Assign the copy to '+curSystem().name+' and review its settings?'))return;
  m.system=curSystem().id
 }
 m.id=pbUid();m.created=nowStamp();delete m.modified;delete m.revision;delete m.author;
 const base=m.name+' copy';m.name=base;let i=2;
 while(DB.methods.some(x=>x.name===m.name))m.name=base+' '+i++;
 openMethod(m,true);switchModule('method');pbToast('Unsaved copy of the starting method. Review current system settings before use.')
}
function historyLink(add,label,name,match){
 const results=DB.results.filter(match);
 if(!results.length)return;
 add('linkedHistory',label+' ('+results.length+')',()=>{
  const host=el('div');
  let d;
  function afterDelete(){
   if(RUN.result&&!DB.results.some(x=>x===RUN.result||x.id===RUN.result.id))RUN.result=null;
   if(pb$('#exportBench'))pb$('#exportBench').disabled=RUN.state!=='done'||!canExportResult(RUN.result);
   saveDB();introCard();
   if(pb$('#m-admin.i-on'))renderAdmin();else related();
   if(!DB.results.some(match)){d?.close();return}
   draw();
   (host.querySelector('tbody button')||d?.querySelector('button'))?.focus({preventScroll:true})
  }
  function draw(){
   const current=DB.results.filter(match),editable=canSave()&&!activeRun();
   const grid=table(['Created','Folder','Result','Profile',''],current.map(r=>[r.created,r.folder||'Results',r.name,r.user||'—','']));
   grid.querySelectorAll('tbody tr').forEach((tr,i)=>{
    const r=current[i],cell=tr.lastChild;
    if(!r.recorded&&r.data?.V?.length){
     const exp=button('Export for the Bench',()=>exportForBench(r));
     if(!canExportResult(r)){exp.disabled=true;exp.title='At least two volume readings are required to export an ÄKTA curve.'}
     cell.append(exp)
    }
    if(editable)cell.append(button('Delete',()=>{
     DB.results=DB.results.filter(x=>x!==r&&x.id!==r.id);
     audit('Deleted result',r.name,r.folder||'Results');afterDelete()
    }))
   });
   const head=el('div',{class:'toolbar'},el('h3',{style:'margin:0'},name),el('span',{class:'grow'}));
   if(editable&&current.length)head.append(button('Delete all',()=>{
    const list=DB.results.filter(match);
    if(!list.length||!canSave()||activeRun())return;
    if(!confirm('Delete all '+list.length+' listed result'+(list.length===1?'':'s')+' from this browser?'))return;
    const drop=new Set(list.map(x=>x.id));
    DB.results=DB.results.filter(x=>!list.includes(x)&&!drop.has(x.id));
    if(!DB.results.length)evictedResults=0;
    audit('Deleted results',name,list.length+' results');afterDelete()
   }));
   const note=evictedResults>0?el('p',{class:'i-hint',role:'status'},
    'Oldest '+evictedResults+' result'+(evictedResults===1?' was':'s were')+' removed from saved history to stay within the local browser storage limit (newest '+MAX_SAVED_RESULTS+' results, max '+(MAX_DB_BYTES/1e6).toFixed(1)+' MB).'):null;
   host.replaceChildren(...(note?[head,note,grid]:[head,grid]))
  }
  draw();
  d=controlWindow(label,[host],'Close',()=>{},'linkedResults');
  d.querySelector('.dfoot button').remove();
  (host.querySelector('tbody button')||d.querySelector('button'))?.focus({preventScroll:true})
 })
}
function related(){
 const links=pb$('#links');links.replaceChildren();
 const page=pb$('#modules [aria-selected=true]')?.dataset.mod;
 const add=(id,label,fn,primary=false)=>{
  const b=button(label,fn);b.id=id;if(primary)b.classList.add('go');links.append(b)
 };
 if(activeRun()){
  const name=batch?'Queue '+(batch.index+1)+' / '+batch.items.length:recording?'Replay':'Run';
  add('monitorRun',name+' · '+pb$('#sbState').textContent,()=>switchModule('control'),true)
 }
 if(page==='control'&&batch)add('queueStatus','Running methods…',runningMethods);
 if(page==='method'&&!batch)add('editQueue','Method queue ('+DB.queue.length+')',()=>queueDialog());
 if(page==='control'&&!activeRun()&&!recording&&DB.queue.length)add('runQueue','Run queue ('+DB.queue.length+')',()=>queueDialog(true));
 if(page==='admin'){
  const sys=DB.systems.find(s=>s.id===ADM.selected);
  if(ADM.page==='sys'&&sys)historyLink(add,'System results',sys.name,r=>r.systemProfile?.id===sys.id);
  if(ADM.page==='sys'&&sys?.enabled)add('newOnSystem','New method…',()=>{
   newMethodDialog();const d=pb$('#newMethod[open]');
   if(d)pb$('#nmSys',d).value=sys.id
  },true)
 }
 if(page==='method'&&MED.draft){
  historyLink(add,'Method results',MED.draft.name,r=>r.methodSnapshot?.id===MED.draft.id);
  add('methodSystem','System properties',()=>systemPage(MED.draft.system))
 }
 if(page==='control'&&!recording){
  historyLink(add,'Saved results','Saved practice results',()=>true);
  const m=DB.methods.find(x=>x.id===pb$('#ctlMethod')?.value);
  add('controlSystem','System properties',()=>systemPage(selectedSystem().id));
  if(m)add('editSelected','Edit method',()=>editLinked(m))
 }
}
/* The first thing a student sees, and only then: it goes once there is a result
   to look at, or once it is hidden. The flag is this browser's, not the
   database's, so it is not carried into anyone else's backup. */
const INTRO_KEY = DB_KEY+'.intro';
function introDone(){ try{ return localStorage.getItem(INTRO_KEY)==='1' }catch(e){ return false } }
function introCard(){
  const root=pb$('#m-control'); if(!root)return;
  pb$('#introCard')?.remove();
  if(introDone()||DB.results.length||activeRun())return;
  const card=el('div',{id:'introCard',role:'note'},
    el('button',{class:'i-btn sm hide',onclick:()=>{ try{localStorage.setItem(INTRO_KEY,'1')}catch(e){} card.remove() }},'Hide this'),
    el('h2',{},'New here? A first run, in three steps'),
    el('ol',{},
      el('li',{},'This is System Control, where a run happens. IMAC capture is selected. Choose a Speed of 60× or Instant, press Run, give the result a name and start it.'),
      el('li',{},'Watch the three traces: ultraviolet absorbance is how much protein is passing the detector, conductivity is how salty the liquid is, and %B is how much of the second buffer the pumps are mixing in. Your tagged protein comes off when the imidazole reaches the strength it needs.'),
      el('li',{},'Open Method Editor, shorten the gradient from 20 CV to 5, Save As under a new name, and run that. A steeper gradient is quicker and separates less.')),
    el('p',{class:'i-hint'},'Everything here is simulated. Nothing you do can harm an instrument or a column.'));
  root.prepend(card);
}
