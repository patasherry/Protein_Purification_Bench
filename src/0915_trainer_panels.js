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

function readPracticeForecast(){
  const choice = $('#practiceExpectation').value;
  const raw = $('#practiceReason').value;
  const reason = raw.trim() ? raw : '';
  if (!choice && !reason) return null;
  return {choice: Object.hasOwn(PRACTICE_PREDICTIONS, choice) ? choice : 'unsure', reason};
}
function clearPracticeForecast(){
  $('#practiceExpectation').value = '';
  $('#practiceReason').value = '';
}
function renderPracticePrediction(){
  const box = $('#practicePrediction');
  box.replaceChildren();
  const node = practiceSession.nodes[practiceIndex];
  const show = practiceSession.scenario === 'standin' && node &&
    (Boolean(node.prediction) || node.op === 'column' || node.op === 'cleave');
  box.hidden = !show;
  if (!show) return;
  const line = document.createElement('p');
  const label = document.createElement('b');
  label.textContent = 'Prediction · ';
  line.append(label, node.prediction ? PRACTICE_PREDICTIONS[node.prediction.choice] : 'No prediction recorded');
  box.append(line);
  if (node.prediction?.reason) {
    const why = document.createElement('p');
    const whyLabel = document.createElement('b');
    whyLabel.textContent = 'Reasoning · ';
    why.append(whyLabel, node.prediction.reason);
    box.append(why);
  }
}
function renderPracticePalette(){
  const palette = $('#practicePalette');
  palette.hidden = practiceSession.scenario === 'demo';
  if (palette.hidden) return;
  const ops = $('#practiceOps');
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
  const prediction = readPracticeForecast();
  const input = sample.sampleId;
  const id = crypto.randomUUID();
  const summary = op === 'column' ? 'Nickel column · four collections' : 'Cleavage step completed. Inspect the mixture.';
  const output = op === 'column' ? id + '-0' : id;
  if (recordPractice(op, summary, output, {input,id}, prediction)) clearPracticeForecast();
}
let practiceResultView = null;
function practiceSampleOrigin(sampleId, path){
  if (sampleId === standinCase.start.sampleId) {
    return {node: null, step: 0, label: 'Start', colIndex: -1};
  }
  for (let i = 0; i < path.length; i++) {
    const n = path[i];
    if (n.op === 'column') {
      const colIndex = practiceSession.nodes.indexOf(n);
      if (colIndex >= 0 && practiceInventory(practiceSession, colIndex).outputs.some(o => o.sampleId === sampleId)) {
        return {node: n, step: i + 1, label: 'Step ' + (i + 1) + ' · Nickel column', colIndex};
      }
    } else if (n.op === 'cleave' && n.output === sampleId) {
      return {node: n, step: i + 1, label: 'Step ' + (i + 1) + ' · Cleavage', colIndex: -1};
    }
  }
  return {node: null, step: 0, label: 'Step', colIndex: -1};
}
function renderPracticeOutputs(colNode = practiceSession.nodes[practiceIndex], colIndex = practiceIndex, opts = {}){
  if (colNode?.op !== 'column' || colIndex < 0) return;
  const {outputs} = practiceInventory(practiceSession, colIndex);
  const trace = practiceTrace(outputs);
  const max = Math.max(1,...trace.map(point => point.y));
  const points = trace.map(point => (34+point.x*26).toFixed(1) + ',' + (160-point.y*130/max).toFixed(1));
  const description = outputs.map(o => o.name + ' ' + practiceSignal(o).toFixed(1)).join(', ');
  const back = opts.showBack
    ? '<p><button type="button" class="btn" data-result-view="evidence">Back to sample evidence</button></p>'
    : '';
  const status = opts.statusText ? '<p>' + esc(opts.statusText) + '</p>' : '';
  $('#practiceResult').insertAdjacentHTML('beforeend',
    '<svg viewBox="0 0 360 200" role="img" aria-label="Simulated UV chromatogram" width="100%">' +
    '<path d="M30 25 V160 H350" fill="none" stroke="currentColor"/>' +
    '<polyline fill="none" stroke="var(--accent)" stroke-width="2" points="' + points.join(' ') + '"/>' +
    '<g fill="currentColor" font-size="12"><text x="5" y="15">UV (mAU)</text><text x="27" y="175">0</text>' +
    '<text x="327" y="175">12</text><text x="136" y="191">Volume (mL)</text></g></svg>' +
    '<p>Peak height (mAU) · ' + esc(description) + '</p>' +
    outputs.map(o => '<button class="btn" data-output="' + esc(o.sampleId) + '">' + esc(o.name) + '</button>').join('') +
    status + back);
}
function renderPracticeResult(){
  if (practiceSession.scenario === 'demo') return;
  const box = $('#practiceResult');
  const path = practicePath(practiceSession, practiceIndex);
  const node = practiceSession.nodes[practiceIndex];
  const sample = selectedPracticeSample();
  box.replaceChildren();
  if (!sample) {
    box.removeAttribute('data-sample-id');
    box.textContent = node?.summary || 'Choose an action to begin.';
    return;
  }
  const origin = practiceSampleOrigin(sample.sampleId, path);
  const sampleLabel = sample.name + ' (' + origin.label + ')';
  const parentCol = origin.colIndex >= 0 ? origin : null;
  box.dataset.sampleId = sample.sampleId;

  const appendChromatogramButton = () => {
    if (!parentCol) return;
    box.insertAdjacentHTML('beforeend',
      '<p><button type="button" class="btn" data-result-view="chromatogram">View chromatogram (' + esc(parentCol.label) + ')</button></p>');
  };

  if (practiceResultView === 'chromatogram' && parentCol) {
    const header = document.createElement('p');
    header.textContent = parentCol.label + ' · Viewing fractions for ' + sampleLabel;
    box.append(header);
    renderPracticeOutputs(parentCol.node, parentCol.colIndex, {showBack: true});
    return;
  }

  if (node?.op === 'column' && origin.node === node) {
    const header = document.createElement('p');
    header.textContent = node.summary;
    box.append(header);
    renderPracticeOutputs(node, practiceIndex, {
      statusText: 'No measurements recorded for ' + sampleLabel + ' yet.'
    });
    return;
  }

  const evidence = practiceSampleEvidence(sample, path);
  if (!evidence.length) {
    const p = document.createElement('p');
    p.dataset.sourceSampleId = sample.sampleId;
    if (node?.op === 'cleave' && node.output === sample.sampleId) {
      p.textContent = node.summary + ' No measurements recorded for ' + sampleLabel + ' yet.';
    } else if (!node) {
      p.textContent = 'No measurements recorded for ' + sampleLabel + ' yet. Choose an action to begin.';
    } else {
      p.textContent = 'No measurements recorded for ' + sampleLabel + ' yet.';
    }
    box.append(p);
    appendChromatogramButton();
    return;
  }

  const focused = node && standinCase.measurements[node.op] && node.conditions?.input === sample.sampleId
    ? evidence.find(r => r.kind === node.op)
    : null;
  if (focused) {
    if (focused.kind === 'gel') {
      renderPracticeGel(focused.sampleBefore, sampleLabel);
    } else {
      const p = document.createElement('p');
      p.dataset.sourceSampleId = sample.sampleId;
      p.textContent = focused.validated
        ? sampleLabel + ' · ' + focused.summary
        : sampleLabel + ' · ' + focused.label + ' · ' + focused.summary;
      box.append(p);
    }
    appendChromatogramButton();
    return;
  }

  for (const item of evidence) {
    if (item.kind === 'gel') {
      renderPracticeGel(item.sampleBefore, sampleLabel + ' · Step ' + item.step);
    } else {
      const p = document.createElement('p');
      p.dataset.sourceSampleId = sample.sampleId;
      p.textContent = sampleLabel + ' · Step ' + item.step + ' · ' + item.label + ' · ' + item.summary;
      box.append(p);
    }
  }
  appendChromatogramButton();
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
  practiceResultView = null;
  renderPracticeSample();
  renderPracticePalette();
  renderPracticeResult();
};
$('#practiceResult').onclick = e => {
  const viewBtn = e.target.closest && e.target.closest('[data-result-view]');
  if (viewBtn) {
    practiceResultView = viewBtn.dataset.resultView === 'chromatogram' ? 'chromatogram' : 'evidence';
    renderPracticeResult();
    return;
  }
  const outBtn = e.target.closest && e.target.closest('[data-output]');
  if (!outBtn) return;
  $('#practiceInput').value = outBtn.dataset.output;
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
