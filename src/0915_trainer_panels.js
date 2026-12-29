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
let practiceResultView = 'evidence';
function practiceParentColumn(path, sampleId){
  if (!sampleId) return null;
  let colNum = 0;
  let match = null;
  for (let i = 0; i < path.length; i++) {
    const node = path[i];
    if (node.op !== 'column') continue;
    colNum++;
    const idx = practiceSession.nodes.indexOf(node);
    if (idx < 0) continue;
    const {outputs} = practiceInventory(practiceSession, idx);
    if (outputs.some(o => o.sampleId === sampleId)) {
      match = {node, index: idx, step: i + 1, colNum, outputs};
    }
  }
  return match;
}
function practiceSampleContext(path, sample){
  if (!sample) return '';
  if (sample.sampleId === standinCase.start.sampleId) return sample.name;
  const parent = practiceParentColumn(path, sample.sampleId);
  return parent ? sample.name + ' (column ' + parent.colNum + ')' : sample.name;
}
function renderPracticeOutputs(colInfo){
  if (!colInfo) {
    if (practiceSession.nodes[practiceIndex]?.op !== 'column') return;
    const {outputs} = practiceInventory(practiceSession,practiceIndex);
    colInfo = {outputs, colNum: practicePath(practiceSession, practiceIndex).filter(n => n.op === 'column').length};
  }
  const {outputs, colNum} = colInfo;
  const trace = practiceTrace(outputs);
  const max = Math.max(1,...trace.map(point => point.y));
  const points = trace.map(point => (34+point.x*26).toFixed(1) + ',' + (160-point.y*130/max).toFixed(1));
  const description = outputs.map(o => o.name + ' ' + practiceSignal(o).toFixed(1)).join(', ');
  $('#practiceResult').insertAdjacentHTML('beforeend',
    '<p><strong>Column ' + colNum + '</strong> · Nickel column chromatogram</p>' +
    '<svg viewBox="0 0 360 200" role="img" aria-label="Simulated UV chromatogram" width="100%">' +
    '<path d="M30 25 V160 H350" fill="none" stroke="currentColor"/>' +
    '<polyline fill="none" stroke="var(--accent)" stroke-width="2" points="' + points.join(' ') + '"/>' +
    '<g fill="currentColor" font-size="12"><text x="5" y="15">UV (mAU)</text><text x="27" y="175">0</text>' +
    '<text x="327" y="175">12</text><text x="136" y="191">Volume (mL)</text></g></svg>' +
    '<p>Peak height (mAU) · ' + esc(description) + '</p>' +
    outputs.map(o => '<button class="btn" data-output="' + esc(o.sampleId) + '">' + esc(o.name) + '</button>').join(''));
}
function renderPracticeResult(){
  const box = $('#practiceResult');
  box.replaceChildren();
  const node = practiceSession.nodes[practiceIndex];
  if (practiceSession.scenario === 'demo') {
    box.removeAttribute('data-sample-id');
    box.textContent = node?.summary || 'Choose an action to begin.';
    return;
  }
  const path = practicePath(practiceSession, practiceIndex);
  const sample = selectedPracticeSample();
  if (!sample) {
    box.removeAttribute('data-sample-id');
    box.textContent = 'Choose an action to begin.';
    return;
  }
  box.dataset.sampleId = sample.sampleId;
  const label = practiceSampleContext(path, sample);
  const parentCol = practiceParentColumn(path, sample.sampleId);
  const isCurrentCol = node?.op === 'column';
  const showChrom = parentCol && (practiceResultView === 'chromatogram' || isCurrentCol);
  if (showChrom) {
    renderPracticeOutputs(parentCol);
    if (!isCurrentCol) {
      box.insertAdjacentHTML('beforeend',
        ' <button class="btn" type="button" data-result-view="evidence">View evidence for ' + esc(label) + '</button>');
      return;
    }
  }
  const records = [];
  path.forEach((n, i) => {
    if (standinCase.measurements[n.op] && n.conditions?.input === sample.sampleId) {
      records.push({node: n, step: i + 1});
    }
  });
  if (!records.length) {
    if (!isCurrentCol && node?.op === 'cleave' && node.output === sample.sampleId) {
      box.insertAdjacentHTML('beforeend', '<p><strong>' + esc(label) + '</strong> · ' + esc(node.summary) + '</p>');
    } else {
      box.insertAdjacentHTML('beforeend',
        '<p><strong>' + esc(label) + '</strong> · No measurements have been recorded for this sample yet.</p>');
    }
  } else {
    const activeIdx = records.findIndex(r => r.node === node);
    const ordered = activeIdx >= 0
      ? [...records.slice(0, activeIdx), ...records.slice(activeIdx + 1), records[activeIdx]]
      : records;
    for (const {node: mNode, step} of ordered) {
      const mLabel = standinCase.measurements[mNode.op] || mNode.op;
      const before = practiceInventory(practiceSession, mNode.parent).samples.get(sample.sampleId);
      const valid = before && Number.isInteger(mNode.conditions?.ordinal);
      if (mNode.op === 'gel') {
        renderPracticeGel(valid ? before : null, label, step, mLabel, valid);
      } else {
        const value = valid
          ? practiceMeasurementSummary(practiceSession, before, mNode.op, mNode.conditions.ordinal)
          : 'Unavailable (cannot re-derive)';
        box.insertAdjacentHTML('beforeend',
          '<p><strong>' + esc(label) + '</strong> · Step ' + step + ' · ' + esc(mLabel) + '</p>' +
          '<p>' + esc(value) + '</p>');
      }
    }
  }
  if (parentCol && !showChrom) {
    box.insertAdjacentHTML('beforeend',
      '<p><button class="btn" type="button" data-result-view="chromatogram">View column ' + parentCol.colNum + ' chromatogram</button></p>');
  }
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
  renderPracticeResult();
};
$('#practiceResult').onclick = e => {
  const viewBtn = e.target.closest('[data-result-view]');
  if (viewBtn) {
    practiceResultView = viewBtn.dataset.resultView;
    renderPracticeResult();
    return;
  }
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
