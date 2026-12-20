/* ---------- trainer: measurements ---------- */
function practiceMeasurements(sample,path){
  return Object.entries(standinCase.measurements).map(([kind,name]) => {
    const last = path.findLast(n => n.op === kind && n.conditions?.input === sample.sampleId);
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
  const ordinal = 1 + path.filter(n => n.op === kind && n.conditions?.input === input).length;
  const id = crypto.randomUUID();
  const conditions = {input, id, measurementId:id, ordinal};
  if (kind === 'gel') {
    const lane = practiceLane(sample);
    if (!lane) {
      $('#practiceNotice').textContent = 'No teaching panel available for this sample.';
      return;
    }
    recordPractice(kind, 'SDS-PAGE · ' + sample.name, input, conditions);
    return;
  }
  const noise = practiceReading(practiceSession,sample,kind,ordinal);
  if (kind === 'activity') {
    const units = practiceRecovery(sample) * (0.99 + 0.02*noise);
    recordPractice(kind, units.toFixed(1) + ' U', input, conditions);
    return;
  }
  const value = practiceSignal(sample) * 60 / sample.volume * (0.99 + 0.02*noise);
  recordPractice(kind, value.toFixed(3) + ' AU', input, conditions);
}

function renderPracticeGel(sample, step){
  if (!sample) return;
  const label = practiceSampleLabel(sample);
  const lanes = tutorialGelLanes();
  const laneName = practiceLane(sample);
  const extraLanes = {enzyme:[[27,0.3]], target_enzyme:[[50.4,0.9],[27,0.3]]};
  const bands = lanes.find(l => l.nm === laneName)?.bands || extraLanes[laneName] || [];
  const base = standinCase.start.parts.fusion;
  const partByMass = new Map(Object.entries(standinCase.masses).map(([part,mass]) => [mass,part]));
  function bandOpacity(mass,fallback){
    const part = partByMass.get(mass);
    if (!part) return fallback;
    const ratio = Math.max(0, sample.parts[part] || 0) / base;
    return Math.min(0.95, 0.1 + 0.85 * Math.min(1, ratio));
  }
  function drawLane(list,x,scale){
    return list.map(([mass,opacity]) => {
      const y = 30 + Math.log(250/mass) * 51;
      const alpha = scale ? scale(mass,opacity) : opacity;
      return '<rect x="' + x + '" y="' + y + '" width="65" height="5" fill="#173d89" opacity="' + Number(alpha).toFixed(3) + '"/>';
    }).join('');
  }
  const description = bands.length ? 'Visible bands (kDa) · ' + bands.map(b => b[0]).join(', ') : 'No visible bands';
  $('#practiceResult').insertAdjacentHTML('beforeend',
    '<p>' + esc(label + ' · Step ' + step + ' · SDS-PAGE') + '</p>' +
    '<p>Authored teaching material · SDS-PAGE · ' + esc(label) + '</p>' +
    '<svg role="img" aria-label="Teaching gel" width="100%" viewBox="0 0 265 215">' +
    '<rect width="265" height="215" fill="#e1ebfc"/>' +
    '<text x="80" y="20" text-anchor="middle" font-size="11">Ladder</text>' +
    '<text x="188" y="20" text-anchor="middle" font-size="11">' + esc(label) + '</text>' +
    drawLane(lanes[0].bands,48) + drawLane(bands,155,bandOpacity) + '</svg><p>' + esc(description) + '</p>');
}
