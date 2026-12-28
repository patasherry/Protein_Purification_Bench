/* ---------- instrument: shell ---------- */

function switchModule(id){
  $$('#modules [data-mod]').forEach(b=>b.setAttribute('aria-selected', b.dataset.mod===id?'true':'false'));
  $$('section.module').forEach(s=>s.classList.toggle('i-on', s.id==='m-'+id));
}

function boot(rebuild){
  if(!DB) loadDB();
  $$('.tabs,#edTabs').forEach(t=>{t.setAttribute('role','tablist');$$('button',t).forEach(b=>b.setAttribute('role','tab'))});
  if(!rebuild){
    $$('#modules [data-mod]').forEach(b=>b.onclick=()=>switchModule(b.dataset.mod));
  }
  status('Independent simulator · Not affiliated with Cytiva · No hardware link');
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
