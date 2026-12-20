/* ---------- trainer: panels ---------- */
let practiceState, practiceView = 'node';
function practiceSampleLabel(sample){
  return sample.name + ' · ' + sample.sampleId.slice(0,6);
}
function practicePathEntries(s, index){
  const entries = [];
  while (index >= 0) {
    const node = s.nodes[index];
    entries.push({node, index});
    index = node.parent;
  }
  return entries.reverse().map((entry, i) => ({...entry, step:i + 1}));
}
function practiceParentColumn(s, entries, sample){
  if (!sample) return null;
  return entries.find(e => e.node.op === 'column' &&
    practiceInventory(s, e.index).outputs.some(o => o.sampleId === sample.sampleId)) || null;
}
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
  $('#practiceSample').innerHTML = '<h3>' + (demo ? 'Demo sample' : esc(practiceSampleLabel(sample))) +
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
  result.hidden = demo || practiceView !== 'node' || !node || (isMeasure && !node.prediction);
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
function renderPracticeOutputs(colEntry, toggleSample = null){
  const {outputs} = practiceInventory(practiceSession, colEntry.index);
  const trace = practiceTrace(outputs);
  const max = Math.max(1,...trace.map(point => point.y));
  const points = trace.map(point => (34+point.x*26).toFixed(1) + ',' + (160-point.y*130/max).toFixed(1));
  const description = outputs.map(o => o.name + ' ' + practiceSignal(o).toFixed(1)).join(', ');
  const head = '<p>' + esc('Step ' + colEntry.step + ' · ' + colEntry.node.summary) + '</p>' +
    (toggleSample ? '<button type="button" class="btn" id="practiceTraceToggle" data-trace-view="sample">Show sample evidence · ' +
      esc(practiceSampleLabel(toggleSample)) + '</button>' : '');
  $('#practiceResult').innerHTML = head +
    '<svg viewBox="0 0 360 200" role="img" aria-label="Simulated UV chromatogram" width="100%">' +
    '<path d="M30 25 V160 H350" fill="none" stroke="currentColor"/>' +
    '<polyline fill="none" stroke="var(--accent)" stroke-width="2" points="' + points.join(' ') + '"/>' +
    '<g fill="currentColor" font-size="12"><text x="5" y="15">UV (mAU)</text><text x="27" y="175">0</text>' +
    '<text x="327" y="175">12</text><text x="136" y="191">Volume (mL)</text></g></svg>' +
    '<p>Peak height (mAU) · ' + esc(description) + '</p>' +
    outputs.map(o => '<button type="button" class="btn" data-output="' + esc(o.sampleId) + '"' +
      (practiceState.samples.has(o.sampleId) ? '' : ' disabled') + '>' + esc(o.name) + '</button>').join('');
}
function renderPracticeResult(){
  if (practiceSession.scenario === 'demo') return;
  const box = $('#practiceResult');
  const entries = practicePathEntries(practiceSession, practiceIndex);
  const current = entries[entries.length - 1] || null;
  const sample = selectedPracticeSample();
  const parentCol = practiceParentColumn(practiceSession, entries, sample);
  if (practiceView === 'trace' && parentCol) {
    renderPracticeOutputs(parentCol, sample);
    return;
  }
  if (practiceView === 'node') {
    if (!current) {
      box.textContent = 'Choose an action to begin.';
      return;
    }
    if (current.node.op === 'column') {
      renderPracticeOutputs(current);
      return;
    }
    if (current.node.op === 'cleave') {
      const out = practiceState.samples.get(current.node.output) || sample;
      box.innerHTML = '<p>' + esc((out ? practiceSampleLabel(out) + ' · ' : '') +
        'Step ' + current.step + ' · ' + current.node.summary) + '</p>';
      return;
    }
    if (standinCase.measurements[current.node.op]) {
      const target = practiceState.samples.get(current.node.conditions?.input) || sample;
      const col = practiceParentColumn(practiceSession, entries, target);
      const toggle = col ? '<button type="button" class="btn" id="practiceTraceToggle" data-trace-view="trace">Show column chromatogram · Step ' +
        col.step + '</button>' : '';
      if (current.node.op === 'gel') {
        box.innerHTML = toggle;
        renderPracticeGel(target, current.step);
        return;
      }
      const kindLabel = standinCase.measurements[current.node.op];
      box.innerHTML = '<p>' + esc(practiceSampleLabel(target) + ' · Step ' + current.step + ' · ' + kindLabel) + '</p>' +
        toggle + '<p>' + esc(current.node.summary) + '</p>';
      return;
    }
    box.textContent = current.node.summary;
    return;
  }
  const label = practiceSampleLabel(sample);
  const toggle = parentCol ? '<button type="button" class="btn" id="practiceTraceToggle" data-trace-view="trace">Show column chromatogram · Step ' +
    parentCol.step + '</button>' : '';
  const evidence = entries.filter(e => standinCase.measurements[e.node.op] && e.node.conditions?.input === sample.sampleId);
  if (!evidence.length) {
    box.innerHTML = '<p>' + esc('Sample evidence · ' + label) + '</p>' + toggle +
      '<p>' + esc('No measurements recorded yet for ' + label + '.') + '</p>';
    return;
  }
  const latestGel = evidence.findLast(e => e.node.op === 'gel');
  const readings = evidence.filter(e => e.node.op !== 'gel').map(e =>
    '<p>' + esc(label + ' · Step ' + e.step + ' · ' + standinCase.measurements[e.node.op] + ' · ' + e.node.summary) + '</p>'
  ).join('');
  box.innerHTML = '<p>' + esc('Sample evidence · ' + label) + '</p>' + toggle + readings;
  if (latestGel) {
    const gelSample = practiceInventory(practiceSession, latestGel.index).samples.get(sample.sampleId) || sample;
    renderPracticeGel(gelSample, latestGel.step);
  }
}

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
    select.add(new Option(practiceSampleLabel(sample), sample.sampleId));
  }
  const output = practiceSession.nodes[practiceIndex]?.output;
  if (practiceState.samples.has(output)) select.value = output;
}
$('#practiceInput').onchange = () => {
  practiceView = 'sample';
  renderPracticeSample();
  renderPracticePalette();
  renderPracticeResult();
};
$('#practiceResult').onclick = e => {
  const toggle = e.target.closest('[data-trace-view]');
  if (toggle) {
    practiceView = toggle.dataset.traceView;
    renderPracticePrediction();
    renderPracticeResult();
    return;
  }
  const btn = e.target.closest('[data-output]');
  if (!btn || !practiceState.samples.has(btn.dataset.output)) return;
  $('#practiceInput').value = btn.dataset.output;
  renderPracticeSample();
  renderPracticePalette();
  if (practiceView === 'trace') renderPracticeResult();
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
