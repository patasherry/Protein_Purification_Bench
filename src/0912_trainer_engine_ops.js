/* ---------- trainer: operations ---------- */
function practiceColumn(sample, id){
  const {fractions,volumeFactors,profiles} = standinCase;
  const parentKey = sample.comparisonKey || sample.sampleId;
  return fractions.map((name,i) => {
    const parts = {};
    for (const [part, amount] of Object.entries(sample.parts)) {
      const profile = part === 'background' ? profiles.background : part === 'target' ? profiles.free : profiles.bound;
      parts[part] = amount * profile[i];
    }
    return {sampleId:id + '-' + i, comparisonKey:parentKey + '/column/' + i, name, buffer:'Collection buffer', volume:Math.floor(sample.volume * volumeFactors[i]), parts};
  });
}
function practiceSignal(sample){
  return Object.values(sample.parts).reduce((sum, amount) => sum + amount, 0);
}
function practiceTrace(outputs){
  // Four synthetic peaks, 3 mL each at 0.05 mL intervals.
  return outputs.flatMap((sample,i) => {
    const height = practiceSignal(sample);
    return Array.from({length:60}, (_,j) => ({
      x:i*3+j/20, y:height*Math.exp(-0.5*((j-30)/9)**2)
    }));
  });
}
function practiceInventory(s, index){
  const root = standinCase.start;
  const samples = new Map([[root.sampleId,root]]);
  let minutes = standinCase.minutes;
  let outputs = [];
  for (const node of practicePath(s,index)) {
    if (node.op === 'preview') continue;
    const {input,id} = node.conditions;
    const sample = samples.get(input);
    const cost = standinCase.costs[node.op];
    if (!sample?.volume || !cost || minutes < cost.minutes || sample.volume < cost.volume)
      throw new Error('Insufficient time or material.');
    minutes -= cost.minutes;
    if (standinCase.measurements[node.op]) {
      const volume = sample.volume - cost.volume;
      const parts = {};
      for (const [key,amount] of Object.entries(sample.parts)) parts[key] = amount * volume / sample.volume;
      samples.set(input, {...sample,volume,parts});
      continue;
    }
    samples.delete(input);
    outputs = node.op === 'cleave' ? [practiceCleavage(sample,id)] : practiceColumn(sample,id);
    for (const output of outputs) samples.set(output.sampleId,output);
  }
  return {samples,minutes,outputs};
}

// Toy conversion on the tutorial's normalized target-equivalent scale.
function practiceCleavage(sample,id){
  const parentKey = sample.comparisonKey || sample.sampleId;
  const parts = {...sample.parts};
  const fusion = parts.fusion || 0;
  if (fusion > 0) {
    const converted = fusion * 0.9;
    parts.fusion = fusion - converted;
    parts.target = (parts.target || 0) + converted;
    parts.tag = (parts.tag || 0) + converted;
    parts.enzyme = Math.min(5, (parts.enzyme || 0) + 5);
  }
  return {...sample, sampleId:id, comparisonKey:parentKey + '/cleave', name:'Cleavage mixture', parts};
}
function practiceRecovery(sample){
  const {fusion,target} = sample.parts;
  return 100 * ((fusion || 0) + (target || 0)) / standinCase.start.parts.fusion;
}
