/* ---------- instrument: export ---------- */

/* Chromatogram export as tab-separated text: a volume and a reading column for each curve, then the
   run details. A leading = + - or @ in a name would run as a formula in a spreadsheet, so it is quoted. */
function quotedField(value){return '"'+String(value??'').replace(/^(?=\s*[=+\-@])/,"'").replace(/[\r\n\t]/g,' ').replaceAll('"','""')+'"'}
function exportForBench(r){
  if(!r)return;
  const cur=[
    ['UV '+(r.uvWave||280)+' nm','mAU','UV'],
    ['Conductivity','mS/cm','CO'],
    ['Conc B','%','PB'],
    ['Pre-column pressure','MPa','PR'],
    ['System flow','ml/min','FL']
  ];
  const col=DB.columns.find(c=>c.id===r.columnId)||COLUMN_LIBRARY.find(c=>c.id===r.columnId)||{};
  const runLog=[[0,`Method Run ${r.created||''} Method: ${r.methodName||''} Result: ${r.name||''}`]];
  if(col.cv!=null&&col.cv!=='') runLog.push([0,`Base CV, ${col.cv} {ml}, ${String(r.columnName||'').replace(/,/g,' ')}, ${col.cv} ml`]);
  const seenPhase=new Set();
  for(const s of r.segs||[]){
    const k=s.phaseId!=null?s.phaseId:s.label;
    if(seenPhase.has(k))continue;
    seenPhase.add(k);
    runLog.push([s.v0,'Phase '+s.label]);
  }
  const fracs=(r.fractions||[]).map(f=>[f.v0,f.id]);
  const inj=[];
  if(r.injectionStarted!==false){
    const injSeg=(r.segs||[]).find(s=>s.injection);
    if(injSeg) inj.push([injSeg.v0,'Injection']);
  }
  const evs=[['Run Log',runLog],['Fraction',fracs],['Injection',inj]];
  const L=[];
  L.push(cur.map(()=>quotedField(r.name)+'\t'+quotedField(r.name)).concat(evs.map(()=>quotedField(r.name)+'\t'+quotedField(r.name))).join('\t'));
  L.push(cur.map(c=>quotedField(c[0])+'\t'+quotedField(c[0])).concat(evs.map(e=>quotedField(e[0])+'\t'+quotedField(e[0]))).join('\t'));
  L.push(cur.map(c=>`"ml"\t"${c[1]}"`).concat(evs.map(()=>`"ml"\t""`)).join('\t'));
  const n=Math.min(r.data.V.length,...cur.map(c=>(r.data[c[2]]||[]).length));
  const rows=Math.max(n,...evs.map(e=>e[1].length));
  for(let i=0;i<rows;i++){
    const cCells=i<n?cur.map(c=>`${r.data.V[i].toFixed(4)}\t${r.data[c[2]][i]}`):cur.map(()=>'\t');
    const eCells=evs.map(e=>i<e[1].length?`${e[1][i][0].toFixed(4)}\t${quotedField(e[1][i][1])}`:'\t');
    L.push(cCells.concat(eCells).join('\t'));
  }
  L.push('');
  L.push('"Run Log"\t'+quotedField(r.name));
  L.push('"Column"\t'+quotedField(r.columnName));
  L.push(`"Column volume"\t"${col.cv||''} ml"`);
  L.push('"System"\t'+quotedField(r.systemName));
  L.push('"Method"\t'+quotedField(r.methodName||''));
  L.push(`"Flow rate"\t"${r.flow} ml/min"`);
  L.push(`"UV cell path length"\t"${r.uvPath} mm"`);
  if(r.injectionStarted!==false) L.push('"Injection volume"\t"'+r.injectionVolume.toFixed(2)+' ml"');
  L.push(`"Fraction size"\t"${r.fracSize} ml"`);
  L.push('"Sample"\t'+quotedField(r.sampleName||''));
  L.push('"Operator"\t'+quotedField(r.user));
  L.push('"Date"\t'+quotedField(r.created));
  L.push(`"Simulated"\t"Chromatography Practice Bench - training data, not a real run"`);
  L.push('');
  L.push('"Fraction"\t"Start ml"\t"End ml"\t"Pooled"');
  (r.fractions||[]).forEach(f=>L.push(`"${f.id}"\t${f.v0.toFixed(3)}\t${f.v1.toFixed(3)}\t"${(r.pooled||[]).includes(f.id)?'yes':'no'}"`));
  download(r.name+'.csv','text/csv',L.join('\r\n'));
  pbToast('CSV saved. Add it to a Bench project as an ÄKTA run.');
}
