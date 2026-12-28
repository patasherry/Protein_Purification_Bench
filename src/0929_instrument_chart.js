/* ---------- instrument: chart ---------- */

/* ================================================================= CHART == */
/* Small multi-axis chromatogram renderer. Pure SVG so it exports cleanly. */
function Chart(host){
  const clipId='plot-'+pbUid();
  const NS='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(NS,'svg'); svg.setAttribute('preserveAspectRatio','none');
  host.append(svg);
  const state={ w:900,h:400, xmin:0,xmax:1, series:[], marks:[], fractions:[], shade:[],
                xlabel:'Volume (mL)', cursor:null, zoom:null };
  const mk=(t,a)=>{const n=document.createElementNS(NS,t); for(const k in a) n.setAttribute(k,a[k]); return n;};
  function resize(){ const r=host.getBoundingClientRect();
    state.w=Math.max(320,r.width|0); state.h=Math.max(160,r.height|0);
    svg.setAttribute('viewBox',`0 0 ${state.w} ${state.h}`); draw(); }
  const observer=new ResizeObserver(resize); observer.observe(host);

  function draw(){
    const {w,h}=state, L=52,R=58,T=12,B=state.fractions.length?58:34;
    const pw=w-L-R, ph=h-T-B;
    while(svg.firstChild) svg.removeChild(svg.firstChild);
    svg.setAttribute('role','img');
    svg.setAttribute('aria-label','Chart of '+([...new Set(state.series.filter(s=>s.on!==false&&s.y?.length&&channels[s.key]).map(s=>channels[s.key][0]))].join(', ')||'no curves')+' against '+state.xlabel+(state.marks.some(m=>m.label)?'. Marks: '+state.marks.filter(m=>m.label).map(m=>m.label+' at '+m.v.toFixed(2)).join(', '):''));
    svg.append(mk('rect',{x:0,y:0,width:w,height:h,fill:'#fff'}));
    const vis=state.series.filter(s=>s.on!==false && s.y && s.y.length);
    const x0=state.zoom?state.zoom[0]:state.xmin, x1=state.zoom?state.zoom[1]:state.xmax;
    const sx=v=>L+((v-x0)/Math.max(1e-9,(x1-x0)))*pw;
    const left=vis.filter(s=>s.axis!=='right'), right=vis.filter(s=>s.axis==='right');
    const bounds=arr=>{ let lo=Infinity,hi=-Infinity;
      for(const s of arr) for(let i=0;i<s.y.length;i++){ const vv=s.x[i]; if(vv<x0||vv>x1)continue;
        const y=s.y[i]; if(y<lo)lo=y; if(y>hi)hi=y; }
      for(const s of arr)for(const e of [x0,x1])if(s.y.length&&s.x[0]<=e&&s.x[s.y.length-1]>=e){const y=readingAt(s,e);if(y<lo)lo=y;if(y>hi)hi=y}
      if(!isFinite(lo)){lo=0;hi=1;} if(hi-lo<1e-6){hi=lo+1;} const pad=(hi-lo)*0.08; return [lo-pad,hi+pad]; };
    const [l0,l1]=state.yZoom?.[0]||state.fixedY||bounds(left), [r0,r1]=state.yZoom?.[1]||bounds(right);
    state.displayBounds=[[l0,l1],[r0,r1]];
    const syL=y=>T+ph-((y-l0)/(l1-l0))*ph, syR=y=>T+ph-((y-r0)/(r1-r0))*ph;

    /* phase shading */
    for(const sh of state.shade){
      if(sh.v1<x0||sh.v0>x1) continue;
      svg.append(mk('rect',{x:sx(Math.max(sh.v0,x0)),y:T,width:Math.max(0,sx(Math.min(sh.v1,x1))-sx(Math.max(sh.v0,x0))),
        height:ph,fill:sh.colour,opacity:sh.opacity??0.055}));
    }
    /* grid + axes */
    const ticks=(lo,hi,want=5)=>{ const raw=(hi-lo)/want, mag=Math.pow(10,Math.floor(Math.log10(raw)));
      const nrm=raw/mag, stp=(nrm<1.5?1:nrm<3?2:nrm<7?5:10)*mag, out=[];
      if(!Number.isFinite(stp)||stp<=0)return out; const start=Math.ceil(lo/stp);for(let j=0;j<32;j++){const t=(start+j)*stp;if(t>hi+stp*1e-8)break;out.push(+t.toPrecision(12))} return out; };
    const txt=(a,s)=>{ const n=mk('text',a); n.textContent=s; svg.append(n); return n; };
    /* one unit names an axis, several share the scale of the numbers beside it */
    const units=arr=>[...new Set(arr.map(s=>channels[s.key]?.[1]||'mAU'))];
    if(left.length) for(const t of ticks(l0,l1)){ const y=syL(t);
      svg.append(mk('line',{x1:L,y1:y,x2:L+pw,y2:y,stroke:'#eef1f4'}));
      txt({x:L-6,y:y+3.5,'text-anchor':'end','font-size':10,fill:'#55616d'},
        String(t)); }
    const mine=units(right).length===1?right[0].colour:'#55616d';
    if(right.length) for(const t of ticks(r0,r1)){ const y=syR(t);
      txt({x:L+pw+6,y:y+3.5,'font-size':10,fill:mine}, String(t)); }
    if(left.length)txt({x:L-6,y:9,'text-anchor':'end','font-size':10,'font-weight':600,fill:'#55616d'},units(left).join(', '));
    if(right.length)txt({x:w-3,y:9,'text-anchor':'end','font-size':10,'font-weight':600,fill:mine},units(right).join(', '));
    for(const t of ticks(x0,x1,clamp(Math.floor(pw/60),3,8))){ const x=sx(t); if(x<L-1||x>L+pw+1) continue;
      svg.append(mk('line',{x1:x,y1:T,x2:x,y2:T+ph,stroke:'#f3f5f7'}));
      txt({x,y:T+ph+13,'text-anchor':'middle','font-size':10,fill:'#55616d'}, String(t)); }
    svg.append(mk('line',{x1:L,y1:T+ph,x2:L+pw,y2:T+ph,stroke:'#b9c2cb'}));
    svg.append(mk('line',{x1:L,y1:T,x2:L,y2:T+ph,stroke:'#b9c2cb'}));
    txt({x:L+pw/2,y:h-(state.fractions.length?14:8),'text-anchor':'middle','font-size':10.5,fill:'#55616d'}, state.xlabel);

    /* series */
    const clip=mk('clipPath',{id:clipId,clipPathUnits:'userSpaceOnUse'});
    clip.append(mk('rect',{x:L,y:T,width:pw,height:ph}));svg.append(clip);
    for(const s of vis){
      const f=s.axis==='right'?syR:syL; let d='',pen=false;
      // Retain vertical extrema per screen pixel for long acquisitions.
      const dense=s.y.length>pw*6;
      const points=[];
      if(dense){
        let lead=0; while(lead<s.x.length&&s.x[lead]<x0)lead++;
        if(lead>0&&lead<s.x.length)points.push(lead-1);   /* the sample before the window */
        for(let i=0;i<s.x.length;){
          if(s.x[i]<x0){i++;continue}
          if(s.x[i]>x1){points.push(i);break}             /* and the one after it */
          let min=i,max=i,first=i;const px=Math.floor(sx(s.x[i++]));
          while(i<s.x.length&&Math.floor(sx(s.x[i]))===px){
            if(s.y[i]<s.y[min])min=i;if(s.y[i]>s.y[max])max=i;i++;
          }
          points.push(first,Math.min(min,max),Math.max(min,max),i-1);
        }
      }
      if(s.x.length===1)svg.append(mk('circle',{cx:sx(s.x[0]),cy:f(s.y[0]),r:2,fill:s.colour}));
      for(let ix=0;ix<(dense?points.length:s.y.length);ix++){const i=dense?points[ix]:ix; const vx=s.x[i]; if(vx<x0&&!(s.x[i+1]>=x0)||vx>x1&&!(s.x[i-1]<=x1)){pen=false;continue;}
        const X=sx(vx), Y=f(s.y[i]); d += (pen?'L':'M')+X.toFixed(1)+' '+Y.toFixed(1)+' '; pen=true; }
      if(d) svg.append(mk('path',{d,'clip-path':'url(#'+clipId+')',fill:'none',stroke:s.colour,'stroke-width':s.width||1.4,
        'stroke-linejoin':'round','stroke-dasharray':s.dash||''}));
    }
    /* marks */
    const rows=[];
    for(const m of [...state.marks].sort((a,b)=>a.v-b.v)){ if(m.v<x0||m.v>x1) continue; const x=sx(m.v);
      svg.append(mk('line',{x1:x,y1:T,x2:x,y2:T+ph,stroke:m.colour||'#b32d2d','stroke-width':1,'stroke-dasharray':'4 3'}));
      if(m.label){ let row=0;while(rows[row]>x)row++;rows[row]=x+9+m.label.length*5.6;
        const g=mk('text',{x:x+5,y:T+11+row*13,'font-size':10,fill:m.colour||'#b32d2d'}); g.textContent=m.label; svg.append(g); } }
    /* movable limits of the selected peak */
    for(const grip of state.grips||[]){
      if(grip.v<x0||grip.v>x1)continue;
      const x=sx(grip.v),g=mk('g',{class:'grip'});
      g.append(mk('line',{x1:x,y1:T,x2:x,y2:T+ph,stroke:'#0b7568','stroke-width':1.6}),
        mk('circle',{cx:x,cy:T+ph/2,r:6,fill:'#0b7568',stroke:'#fff','stroke-width':1.5}),
        mk('rect',{x:x-8,y:T,width:16,height:ph,fill:'transparent'}));
      g.lastChild.dataset.limit=grip.side;
      const tip=mk('title',{});tip.textContent=grip.side?'Drag to move the peak end':'Drag to move the peak start';g.lastChild.append(tip);
      svg.append(g);
    }
    /* fraction ruler */
    if(state.fractions.length){
      const y=T+ph+19;
      for(const fr of state.fractions){ if(fr.v1<x0||fr.v0>x1) continue;
        const a=sx(Math.max(fr.v0,x0)), b=sx(Math.min(fr.v1,x1));
        const rect=mk('rect',{x:a,y,width:Math.max(0.7,b-a),height:9,fill:fr.pooled?'#1b5e96':'#dfe5ea',stroke:'#c6ced6','stroke-width':0.4});
        if(host.id==='evChart'){rect.dataset.tube=fr.id;rect.style.cursor='pointer';const tip=mk('title',{});tip.textContent='Toggle '+fr.id;rect.append(tip)}
        svg.append(rect);
        if(b-a>18) { const t=mk('text',{'pointer-events':'none',x:(a+b)/2,y:y+7.2,'text-anchor':'middle','font-size':8,
          fill:fr.pooled?'#fff':'#55616d'}); t.textContent=fr.id.split('.').pop(); svg.append(t); } }
    }
    /* cursor readout */
    if(state.cursor!=null && state.cursor>=x0 && state.cursor<=x1){
      const x=sx(state.cursor);
      svg.append(mk('line',{x1:x,y1:T,x2:x,y2:T+ph,stroke:'#55616d','stroke-width':0.8}));
    }
  }
  svg.addEventListener('mousemove',e=>{ const r=svg.getBoundingClientRect(), L=52,R=58;
    const pw=state.w-L-R, x0=state.zoom?state.zoom[0]:state.xmin, x1=state.zoom?state.zoom[1]:state.xmax;
    const v=x0+((e.clientX-r.left)*(state.w/r.width)-L)/pw*(x1-x0);
    state.cursor=v;if(host.dataset.readout)host.dispatchEvent(new CustomEvent('cursor',{detail:v}));
    svg.querySelector('.hairline')?.remove();
    if(v>=x0&&v<=x1){
      const x=(e.clientX-r.left)*state.w/r.width;
      svg.append(mk('line',{class:'hairline',x1:x,y1:12,x2:x,y2:state.h-(state.fractions.length?58:34),stroke:'#55616d','stroke-width':.8,'pointer-events':'none'}));
    }
  });
  svg.addEventListener('mouseleave',()=>{state.cursor=null;svg.querySelector('.hairline')?.remove()});

  return { set(o){ Object.assign(state,o); draw(); }, draw, state, svg, observer, host,
           toSVG(){ const copy=svg.cloneNode(true);copy.querySelectorAll('.grip').forEach(g=>g.remove());return new XMLSerializer().serializeToString(copy); } };
}

/* ========================================================= FLOW SCHEME ==
   Original schematic drawn for this trainer. Boxes light up as the run
   moves through the method so a student can see the flow path.
   ======================================================================= */
function flowScheme(){
  return `<svg role="group" aria-label="Process picture. The selected route is described below it." viewBox="-15 -5 500 185" xmlns="http://www.w3.org/2000/svg" font-family="Segoe UI,Arial" font-size="9">
  <defs><marker id="ar" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto">
    <path class="i-tip" d="M0,0 L7,3.5 L0,7 z" fill="#8795a1"/></marker></defs>
  <g stroke="#8795a1" stroke-width="1.6" fill="none" marker-end="url(#ar)">
    <path id="fp-divert" d="M208 88 V116 L250 148" visibility="hidden"/><path id="fp-a" d="M58 48 H88 L111 61"/><path id="fp-b" d="M58 96 H88 L111 83"/>
    <path id="fp-mix" d="M148 72 H188"/><path id="fp-inj" d="M228 72 H268"/>
    <path id="fp-col" d="M308 72 H344"/><path id="fp-uv" d="M384 72 H414"/>
    <path id="fp-out" style="marker-end:none" d="M454 72 H465 V113 H330"/><path id="fp-frac" d="M330 113 H180 V131"/><path id="fp-waste" d="M330 113 V150 H303"/>
  </g>
  <g fill="#f3f6f9" stroke="#8795a1" stroke-width="1.1">
    <rect id="bx-a" x="14" y="34" width="44" height="28" rx="3"/>
    <rect id="bx-b" x="14" y="82" width="44" height="28" rx="3"/>
    <circle id="bx-mix" cx="128" cy="72" r="19"/>
    <rect id="bx-inj" x="188" y="56" width="40" height="32" rx="3"/>
    <rect id="bx-col" x="268" y="44" width="40" height="56" rx="4"/>
    <rect id="bx-uv"  x="344" y="56" width="40" height="32" rx="3"/>
    <rect id="bx-cond" x="414" y="56" width="40" height="32" rx="3"/>
    <rect id="bx-frac" x="150" y="132" width="60" height="36" rx="3"/>
    <rect id="bx-waste" x="250" y="132" width="52" height="36" rx="3"/>
    <rect id="bx-smp" x="188" y="2" width="40" height="24" rx="3"/>
  </g>
  <g fill="#1b5e96" opacity=".18"><rect x="270" y="46" width="36" height="52" rx="3" id="bed"/></g>
  <g fill="#1f2933" text-anchor="middle">
    <text x="36" y="51">Pump A</text><text x="36" y="99">Pump B</text>
    <text x="128" y="75">Mixer</text><text x="208" y="69">Inject</text><text x="208" y="81">valve</text>
    <text x="288" y="68" font-size="8.5">Column</text><text x="288" y="80" font-size="8" id="colTag">--</text>
    <text x="364" y="69">UV</text><text x="364" y="81" font-size="8" class="uvWaveTag">280 nm</text>
    <text x="434" y="69">Cond</text><text x="434" y="81" font-size="8">mS/cm</text>
    <text x="180" y="153">Fraction</text><text x="180" y="163">collector</text>
    <text x="276" y="154">Waste</text><text id="sampleTag" x="208" y="17">Sample</text>
  </g>
  <g text-anchor="middle" font-size="8.5" fill="#55616d">
    <text x="36" y="72" id="lbl-a">--</text><text x="36" y="120" id="lbl-b">--</text>
  </g>
  <path id="fp-smp" d="M208 26 V52" stroke="#8795a1" stroke-width="1.6" fill="none" marker-end="url(#ar)" opacity=".35"/>
  </svg>`;
}
function litScheme(root, seg, pctB, toFrac){
  const live=root.id==='ctlScheme',on=live?'#13824b':'#1b5e96',off='#8795a1';
  const sim=live&&seg&&RUN.manualRun?RUN.sim:null,last=sim?.valveEvents?.at(-1),divert=!!last?.action.endsWith('Waste');
  const line=seg?.application&&usesLine(seg.application)?seg.application.sampleLine:'';
  const branch=last?['direct','load','sampleWaste'].includes(last.action):!!seg?.sample&&usesLine(seg.application||{});
  if(live){
    root.classList.toggle('still',!moving());
    root.querySelector('#sampleTag').textContent=(last?.line||line||'Sample').slice(0,7);
    root.querySelector('#fp-divert').setAttribute('visibility',divert?'visible':'hidden');
    pb$('#routeStatus').textContent=seg?[RUN.state==='hold'?'Held · flow continues':moving()?'Running':'Paused · no flow', last?valveModes[last.action]:seg.sample?(seg.application?.mode==='pump'?'Sample application · sample pump supplies the flow':'Sample application'):'',last?.line||line,sim?(sim.loadedLoop?'Loop loaded · '+(sim.loadedLoop.line||'Manual')+' · '+sim.loadedLoop.volume+' mL':'Loop empty'):''].filter(Boolean).join(' · '):'Green selected · Gray closed';
  }
  const set=(id,active,colour)=>{ const n=root.querySelector('#'+id); if(!n) return;
    if(n.tagName==='path'){ n.setAttribute('stroke',active?(colour||on):off); n.setAttribute('opacity',active?1:.35); }
    else { n.setAttribute('stroke',active?(colour||on):'#8795a1'); n.setAttribute('fill',active?'#e8f1f9':'#f3f6f9'); } };
  const flowing = !!seg&&!divert;
  set('fp-divert',divert);
  ['bx-mix','bx-inj','bx-col','bx-uv','bx-cond'].forEach(i=>set(i,flowing));
  ['fp-mix','fp-inj','fp-col','fp-uv','fp-out'].forEach(i=>set(i,flowing));
  set('bx-a',flowing && pctB<100); set('fp-a',flowing && pctB<100);
  set('bx-b',flowing && pctB>0);  set('fp-b',flowing && pctB>0);
  const pumped=!sim&&seg?.application?.mode==='pump';
  if(pumped)for(const id of ['bx-a','fp-a','bx-b','fp-b','bx-mix','fp-mix'])set(id,false);
  set('bx-smp',branch,live?on:'#b36b00'); set('fp-smp',branch,live?on:'#b36b00');
  if(divert){set('bx-inj',true);set('bx-waste',true);for(const id of ['bx-mix','fp-mix','bx-a','fp-a','bx-b','fp-b'])set(id,id.endsWith('mix')||(id.endsWith('a')?pctB<100:pctB>0))}
  set('bx-frac',flowing&&toFrac,'#2f7d32'); set('fp-frac',flowing&&toFrac,'#2f7d32');
  set('bx-waste',divert||flowing&&!toFrac);set('fp-waste',flowing&&!toFrac);
  const t=root.querySelector('#colTag'); if(t)t.textContent=(RUN.sim?.column||curColumn()).technique;
  const uwt=root.querySelector('.uvWaveTag');
  if(uwt){
    const w = root.id==='ctlScheme'
      ? (RUN.sim?.uvWave || +(DB.methods.find(x=>x.id===pb$('#ctlMethod')?.value)?.phases?.[0]?.p?.uvWave) || 280)
      : (+(MED.draft?.phases?.[0]?.p?.uvWave) || 280);
    uwt.textContent = w+' nm';
  }
  const la=root.querySelector('#lbl-a'), lb=root.querySelector('#lbl-b');
  if(la) la.textContent = seg? bufById(seg.inletA).name.split('(')[0].trim().slice(0,14) : '--';
  if(lb) lb.textContent = seg? bufById(seg.inletB).name.split('(')[0].trim().slice(0,14) : '--';
}
function readingAt({x,y},v){
 let i=0,end=x.length;
 while(i<end){const m=(i+end)>>1;if(x[m]>=v)end=m;else i=m+1}
 if(i===x.length)return y.at(-1);
 if(!i)return y[0];
 return x[i]===x[i-1]?y[i]:y[i-1]+(y[i]-y[i-1])*(v-x[i-1])/(x[i]-x[i-1])
}
