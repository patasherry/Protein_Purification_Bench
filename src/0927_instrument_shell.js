/* ---------- instrument: shell ---------- */

function switchModule(id){
  $$('#modules [data-mod]').forEach(b=>b.setAttribute('aria-selected', b.dataset.mod===id?'true':'false'));
  $$('section.module').forEach(s=>s.classList.toggle('i-on', s.id==='m-'+id));
  if(id==='admin'){ renderAdmin(); }
  if(id==='control'){introCard();if(!activeRun()&&!recording&&(MED.pending||pb$('#ctlMethod').querySelectorAll('option:not([data-manual])').length!==DB.methods.length))syncMethods();RUN.chart&&RUN.chart.draw()}
  if(id==='method')gradient();related();
}
function switchUserDialog(){
  const d=el('dialog',{}, el('h3',{},'Switch user'),
    el('div',{class:'dbody'},
      el('label',{class:'i-f'},el('span',{},'Practice profile'),
      el('select',{id:'suU'},...DB.users.filter(u=>u.enabled!==false).map(u=>el('option',{value:u.id,selected:u.id===DB.currentUser||null},u.name+' · '+u.role)))),field('Open module',el('select',{id:'suModule'},...$$('#modules [data-mod]').map(b=>el('option',{value:b.dataset.mod,selected:b.ariaSelected==='true'},b.textContent))))),
    el('div',{class:'dfoot'},
      el('button',{class:'i-btn',onclick:()=>d.close()},'Cancel'),
    el('button',{class:'i-btn i-primary',onclick:()=>{
      DB.currentUser=pb$('#suU',d).value;viewOnly=false;audit('Profile selected',curUser().name);saveDB();
      pb$('#whoName').textContent=curUser().name;pb$('#whoRole').textContent=curUser().role;
      setState(RUN.state);renderAdmin();paneLayout();switchModule(pb$('#suModule').value);d.close()
    }},'Log in')));
  openDialog(d); d.addEventListener('close',()=>d.remove());
}

function boot(rebuild){
  if(rebuild){practiceConnections.clear();recording=null;pb$('#m-control').classList.remove('playingFile');stopTimer();batch=null;RUN.options=null;RUN.note='';RUN.folder='';RUN.resultName='';RUN.sim=null;RUN.i=0;RUN.result=null;}
  if(!DB) loadDB();
  const build=()=>{ buildAdmin(); buildMethod(); buildControl(); showPreview(); };
  try{ build(); }
  catch(e){
    /* Saved data that passes the checks but cannot be shown is set aside like any other unreadable data. */
    const raw=rebuild?null:localStorage.getItem(DB_KEY); if(!raw)throw e;
    setAside(raw);unreadNotice();freshDB();build();
  }
  $$('.tabs,#edTabs').forEach(t=>{t.setAttribute('role','tablist');$$('button',t).forEach(b=>b.setAttribute('role','tab'))});
  if(!rebuild){
    $$('#modules [data-mod]').forEach(b=>b.onclick=()=>switchModule(b.dataset.mod));
    pb$('#btnSwitchUser').onclick=switchUserDialog;
  }
  switchModule(rebuild? ($$('#modules [data-mod]').find(b=>b.getAttribute('aria-selected')==='true')?.dataset.mod||'control') : 'control');
  setState('idle');
  showPreview();status('Independent simulator · Not affiliated with Cytiva · No hardware link');
  if(!rebuild){
    renderMethod=keepFocus('#m-method',renderMethod);
    renderAdmin=keepFocus('#m-admin',renderAdmin);
    related=keepFocus('#links',related);
  }
}
function registerInstrumentListeners(){
  window.addEventListener('keydown', instrumentF1Key);
  window.addEventListener('beforeunload', instrumentBeforeUnload);
  window.addEventListener('keydown', instrumentMethodKeys);
}
function instrumentTeardown(){
  if(!instrumentBooted)return;
  if(moving())pauseRun();
  $$('#instrument dialog[open]').forEach(d=>d.close());
  MED.observer?.disconnect();
  RUN.chart?.observer?.disconnect();
}
function instrumentResume(){
  const mc=pb$('#mChart');if(MED.observer&&mc)MED.observer.observe(mc);
  if(RUN.chart?.observer&&RUN.chart.host)RUN.chart.observer.observe(RUN.chart.host);
}
/* Panels redraw by replacing their contents. Put the keyboard focus back on the same control. */
function keepFocus(host,draw){
 return (...args)=>{
  const box=pb$(host),a=document.activeElement;
  if(!box||!box.contains(a))return draw(...args);
  const all=()=>$$('button,input,select,textarea,summary,[tabindex]',box),name=n=>n.tagName+'|'+(n.id||'')+'|'+(n.getAttribute('aria-label')||n.textContent).slice(0,120);
  const at=all().indexOf(a),wanted=name(a),id=a.id,out=draw(...args);
  const usable=n=>n&&!n.disabled&&n.offsetParent!==null;
  if(box.contains(document.activeElement)||document.activeElement!==document.body)return out;
  const now=all(),same=now.map((n,i)=>[n,Math.abs(i-at)]).filter(([n])=>name(n)===wanted).sort((x,y)=>x[1]-y[1])[0]?.[0];
  [id&&document.getElementById(id),same,now[Math.min(at,now.length-1)],...now].find(usable)?.focus({preventScroll:true});
  return out
 }
}
