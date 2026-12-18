/* ---------- trainer: measurements ---------- */
function practiceMeasurements(sample,path){
  return Object.entries(standinCase.measurements).map(([kind,name]) => {
    const last = path.findLast(n => n.op === kind && n.conditions.input === sample.sampleId);
    return last ? [name,'Measured',last.summary] : [name,'Unmeasured'];
  });
}
function renderPracticeMeasures(palette){
  const title = document.createElement('h3');
  title.textContent = 'Measure';
  palette.append(title);
  for (const [kind,label] of Object.entries(standinCase.measurements)) {
    const cost = standinCase.costs[kind];
    const button = document.createElement('button');
    button.className = 'btn';
    button.dataset.measure = kind;
    button.textContent = label + ' · ' + cost.volume + ' µL · ' + cost.minutes + ' min';
    button.onclick = () => measurePractice(kind);
    palette.append(button);
  }
}
function measurePractice(kind){
  const sample = selectedPracticeSample();
  const cost = standinCase.costs[kind];
  if (sample.volume < cost.volume || practiceState.minutes < cost.minutes) {
    $('#practiceNotice').textContent = 'Insufficient time or material.';
    return;
  }
  const input = sample.sampleId;
  const path = practicePath(practiceSession,practiceIndex);
  const ordinal = 1 + path.filter(n => n.op === kind && n.conditions.input === input).length;
  const id = crypto.randomUUID();
  const conditions = {input, id, measurementId:id, ordinal};
  const noise = practiceReading(practiceSession,sample,kind,ordinal);
  const value = practiceSignal(sample) * 60 / sample.volume * (0.99 + 0.02*noise);
  recordPractice(kind, value.toFixed(3) + ' AU', input, conditions);
}
