/* ---------- trainer: panels ---------- */
function practiceFields(rows){
  const icons = {Known:'✓', Measured:'●', Estimated:'≈', Unmeasured:'?', Unavailable:'–'};
  return '<dl>' + rows.map(([name, status, value]) => {
    const visible = status === 'Unavailable' || status === 'Unmeasured' ? '' : esc(value);
    return '<dt>' + esc(name) + '</dt><dd>' + visible + ' <small data-status="' + status + '">' +
      icons[status] + ' ' + status + '</small></dd>';
  }).join('') + '</dl>';
}
function renderPracticeSample(){
  const demo = practiceSession.scenario === 'demo';
  const path = practicePath(practiceSession, practiceIndex);
  const sample = demo ? null : selectedPracticeSample();
  const rows = demo ? [
    ['Exercise','Known','Demo'], ['Steps','Known',path.length],
    ['Time per step','Estimated','1 minute'], ['Concentration','Unmeasured'],
    ['Structure','Unavailable']
  ] : [
    ['Volume','Known',sample.volume + ' µL'], ['Buffer','Known',sample.buffer],
    ['Elapsed','Known',(standinCase.minutes - practiceState.minutes) + ' min'],
    ['Remaining','Known',practiceState.minutes + ' min'], ...practiceMeasurements(sample,path)
  ];
  const observation = path.findLast(n => n.op === 'observe');
  if (demo && observation) rows.push(['Reading','Measured',observation.summary]);
  $('#practiceSample').innerHTML = '<h3>' + (demo ? 'Demo sample' : esc(sample.name)) +
    '</h3>' + practiceFields(rows);
}

function readPracticePrediction(){
  const choice = $('#practiceExpectation').value;
  return choice ? {choice, reason:$('#practiceReason').value} : null;
}
function clearPracticePrediction(){
  $('#practiceExpectation').value = '';
  $('#practiceReason').value = '';
}
function renderPracticePrediction(){
  const demo = practiceSession.scenario === 'demo';
  const choices = $('#practiceExpectation');
  const result = $('#practicePrediction');
  const node = practiceSession.nodes[practiceIndex];
  const isMeasure = Boolean(node && standinCase.measurements[node.op]);
  $('#practiceForecast').hidden = demo;
  result.hidden = demo || !node || (isMeasure && !node.prediction);
  result.textContent = '';
  if (result.hidden) return;
  if (!node.prediction) {
    result.textContent = 'No prediction recorded';
    return;
  }
  const {choice, reason} = node.prediction;
  const option = Array.from(choices.options).find(o => o.value === choice);
  result.textContent = 'Prediction · ' + option.text + (reason ? '\n' + reason : '');
}
function renderPracticePalette(){
  renderPracticePrediction();
  const demo = practiceSession.scenario === 'demo';
  const palette = $('#practicePalette');
  const ops = $('#practiceOps');
  palette.hidden = demo;
  if (demo) {
    ops.replaceChildren();
    return;
  }
  ops.innerHTML = '<button class="btn" id="practiceColumn" aria-describedby="practiceHint">Run nickel column</button>' +
    '<p id="practiceHint">Affinity depends on the tag. Which output will you inspect?</p>' +
    '<small>Guided default · Collect all four outputs for comparison. ' + standinCase.costs.column.minutes + ' simulated minutes.</small>' +
    '<button class="btn" id="practiceCleave">Cleave tag · ' + standinCase.costs.cleave.minutes + ' min</button>' +
    '<small>Guided default · Use the scenario’s fixed cleavage model. Check whether the sample still contains tagged material.</small>';
  renderPracticeMeasures(ops);
  $('#practiceColumn').onclick = () => processPractice('column');
  $('#practiceCleave').onclick = () => processPractice('cleave');
}
function processPractice(op){
  const sample = selectedPracticeSample();
  if (!sample.volume || practiceState.minutes < standinCase.costs[op].minutes) {
    $('#practiceNotice').textContent = 'Insufficient time or material. Revisit an earlier step.';
    return;
  }
  if (op === 'cleave' && !(sample.parts.fusion > 0)) {
    $('#practiceNotice').textContent = 'No fusion substrate remains in this sample for the protease to cut.';
    return;
  }
  const input = sample.sampleId;
  const id = crypto.randomUUID();
  if (op === 'column') recordPractice(op, 'Nickel column · four collections', id + '-0', {input,id});
  else recordPractice(op, 'Cleavage step completed. Inspect the mixture.', id, {input,id});
}
function renderPracticeOutputs(){
  if (practiceSession.nodes[practiceIndex]?.op !== 'column') return;
  const {outputs} = practiceInventory(practiceSession,practiceIndex);
  const trace = practiceTrace(outputs);
  const max = Math.max(1,...trace.map(point => point.y));
  const points = trace.map(point => (34+point.x*26).toFixed(1) + ',' + (160-point.y*130/max).toFixed(1));
  const description = outputs.map(o => o.name + ' ' + practiceSignal(o).toFixed(1)).join(', ');
  $('#practiceResult').insertAdjacentHTML('beforeend',
    '<svg viewBox="0 0 360 200" role="img" aria-label="Simulated UV chromatogram" width="100%">' +
    '<path d="M30 25 V160 H350" fill="none" stroke="currentColor"/>' +
    '<polyline fill="none" stroke="var(--accent)" stroke-width="2" points="' + points.join(' ') + '"/>' +
    '<g fill="currentColor" font-size="12"><text x="5" y="15">UV (mAU)</text><text x="27" y="175">0</text>' +
    '<text x="327" y="175">12</text><text x="136" y="191">Volume (mL)</text></g></svg>' +
    '<p>Peak height (mAU) · ' + esc(description) + '</p>' +
    outputs.map(o => '<button class="btn" data-output="' + esc(o.sampleId) + '">' + esc(o.name) + '</button>').join(''));
}

let practiceState;
function selectedPracticeSample(){
  return practiceState.samples.get($('#practiceInput').value);
}
function renderPracticeInventory(){
  const demo = practiceSession.scenario === 'demo';
  $('#practicePick').hidden = demo;
  if (demo) return;
  practiceState = practiceInventory(practiceSession,practiceIndex);
  const select = $('#practiceInput');
  select.replaceChildren();
  for (const sample of practiceState.samples.values()) {
    select.add(new Option(sample.name + ' · ' + sample.sampleId.slice(0,6), sample.sampleId));
  }
  const output = practiceSession.nodes[practiceIndex]?.output;
  if (practiceState.samples.has(output)) select.value = output;
}
$('#practiceInput').onchange = () => {
  renderPracticeSample();
  renderPracticePalette();
};
$('#practiceResult').onclick = e => {
  if (!e.target.dataset.output) return;
  $('#practiceInput').value = e.target.dataset.output;
  $('#practiceInput').onchange();
};

function renderPracticeNotes(){
  const node = practiceSession.nodes[practiceIndex];
  const panel = $('#practiceNotebook');
  panel.hidden = !node || practiceSession.scenario !== 'standin';
  const entries = $('#practiceEntries');
  entries.replaceChildren();
  $('#practiceNoteStatus').textContent = '';
  $('#practiceNoteForm').reset();
  if (panel.hidden) return;
  const path = practicePath(practiceSession,practiceIndex);
  $('#practiceNoteContext').textContent = 'Adding to step ' + path.length + ' · ' + node.summary;
  path.forEach((decision,i) => {
    for (const note of decision.notes) {
      const article = document.createElement('article');
      const heading = document.createElement('strong');
      heading.textContent = 'Step ' + (i+1) + ' · ' + decision.summary;
      article.append(heading);
      for (const field of ['Observation','Interpretation','Confidence']) {
        const line = document.createElement('p');
        const label = document.createElement('b');
        label.textContent = field + ' · ';
        line.append(label, note[field.toLowerCase()]);
        article.append(line);
      }
      entries.append(article);
    }
  });
}
$('#practiceNoteForm').onsubmit = e => {
  e.preventDefault();
  const note = Object.fromEntries(new FormData(e.currentTarget));
  if (Object.values(note).some(value => !value.trim())) {
    $('#practiceNoteStatus').textContent = 'Complete all three fields before saving.';
    return;
  }
  appendPracticeNote(note);
  $('#practiceNoteStatus').textContent = 'Entry added to this step. ' + $('#practiceStorage').textContent;
};
