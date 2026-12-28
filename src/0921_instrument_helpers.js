/* ---------- instrument: helpers ---------- */
/* Class convention: the 21 PB class names that also exist in Bench CSS are prefixed with i-
   (i-bad i-btn i-chip i-empty i-err i-f i-g i-hint i-k i-ok i-on i-over i-pill i-primary
   i-run i-sel i-sw i-t i-tip i-toast i-warn) in PB CSS, markup and instrument JS. */

/* ---------------------------------------------------------------- helpers */
const pb$  = (s,r=document)=>r.querySelector(s);
const $$ = (s,r=document)=>[...r.querySelectorAll(s)];
const el = (t,a={},...kids)=>{const n=document.createElement(t);
  for(const k in a){ if(k==='class')n.className=a[k]; else if(k==='html')n.innerHTML=a[k];
    else if(k.startsWith('on'))n.addEventListener(k.slice(2),a[k]); else if(a[k]!==null&&a[k]!==false)n.setAttribute(k,a[k]); }
  const kk=kids.flat().filter(c=>c!=null);

  kk.forEach(c=>n.append(c.nodeType?c:document.createTextNode(c))); return n;};
const pbFmt=(v,d=2)=>!isFinite(v)?'--':v.toFixed(d);
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const pbUid=()=>Math.random().toString(36).slice(2,9);
/* Local clock time, in the same layout as an ISO date. The System Log alone keeps UTC, and says so. */
const localISO=(d=new Date())=>new Date(d-d.getTimezoneOffset()*60000).toISOString().slice(0,23);
const nowStamp=()=>localISO().slice(0,16).replace('T',' ');
const stampName=()=>localISO().slice(0,19).replace('T',' ').replace(/:/g,'-');
function pbToast(msg,ms=2600){ $$('.i-toast').forEach(t=>t.remove());
  const t=el('div',{class:'i-toast'},msg); pb$('#instrument').append(t); setTimeout(()=>t.remove(),ms);
  const say=pb$('#say'); if(say){ say.textContent=''; setTimeout(()=>say.textContent=msg,50); } }
/* One window per id. A second request replaces the first, so its fields never share an id. */
function openDialog(d){
  const old=d.id&&document.getElementById(d.id);
  if(old){ if(old.open)old.close(); old.remove(); }
  const head=pb$('h3',d); if(head&&!d.hasAttribute('aria-label')){ head.id||='dlg-'+pbUid(); d.setAttribute('aria-labelledby',head.id); }
  pb$('#instrument').append(d); d.showModal(); return d;
}
function status(msg){ pb$('#sbMsg').textContent=msg||''; }
/* seeded RNG so a student can repeat a run exactly */
function rng(seed){ let s=seed>>>0||1; return ()=>{ s^=s<<13;s>>>=0;s^=s>>17;s^=s<<5;s>>>=0; return s/4294967296; }; }
function gauss(rand){ let u=0,v=0; while(!u)u=rand(); while(!v)v=rand();
  return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); }

