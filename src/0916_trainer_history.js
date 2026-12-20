/* ---------- trainer: history ---------- */
let practiceIndex = -1;
function practicePath(s, index){
  const path = [];
  while (index >= 0) {
    const node = s.nodes[index];
    path.push(node);
    index = node.parent;
  }
  return path.reverse();
}
function recordPractice(op, summary, output = 'start', conditions = {}){
  if (practiceSession.nodes.length >= 2000) {
    $('#practiceNotice').textContent = 'Session full. Download it before starting a new session.';
    return;
  }
  const node = {parent:practiceIndex, op, summary, output, conditions};
  const session = {...practiceSession, nodes:[...practiceSession.nodes, node]};
  if (session.scenario === 'standin') {
    const parent = practiceSession.nodes[practiceIndex];
    const fork = practiceSession.nodes.some(n => n.parent === practiceIndex);
    const isOp = op === 'column' || op === 'cleave';
    node.decisionId = crypto.randomUUID();
    node.attemptId = parent && !fork ? parent.attemptId : crypto.randomUUID();
    node.notes = [];
    node.prediction = isOp ? readPracticePrediction() : null;
    if (isOp) clearPracticePrediction();
    session.selectedDecisionId = node.decisionId;
  }
  savePractice(session);
}
function renderPracticeHistory(){
  const {nodes} = practiceSession;
  const tree = $('#practiceTree');
  tree.replaceChildren();
  const parents = new Map();
  function add(index, label, parent){
    const button = document.createElement('button');
    button.textContent = label;
    if (index >= 0) {
      const hue = Math.floor(practiceDraw(practiceSession, 'cosmetic', index) * 360);
      button.style.borderLeft = '3px solid hsl(' + hue + ',45%,55%)';
    }
    button.dataset.index = index;
    button.setAttribute('aria-current', String(index === practiceIndex));
    const children = document.createElement('ul');
    parents.set(index, children);
    parent.append(button, children);
  }
  add(-1, 'Start', tree);
  const visited = new Set();
  const attempts = new Map([[-1,1]]);
  let count = 1;
  nodes.forEach((node, i) => {
    const item = document.createElement('li');
    parents.get(node.parent).append(item);
    const attempt = visited.has(node.parent) ? ++count : attempts.get(node.parent);
    visited.add(node.parent);
    attempts.set(i,attempt);
    const parallel = node.conditions?.input && node.conditions.input !== nodes[node.parent]?.output && node.parent >= 0;
    const label = parallel ? ' ∥ ' : ' → ';
    add(i, 'Attempt ' + attempt + label + node.op, item);
  });
  const legend = document.createElement('small');
  legend.textContent = '∥ Shared inventory and clock · Revisit a step and act again to fork a new attempt.';
  tree.append(legend);
  $('#practiceResult').textContent = nodes[practiceIndex]?.summary || 'Choose an action to begin.';
}
$('#practiceTree').onclick = e => {
  const button = e.target.closest('button');
  if (!button) return;
  clearPracticePrediction();
  practiceIndex = Number(button.dataset.index);
  if (practiceSession.scenario === 'standin') {
    practiceSession = {...practiceSession, selectedDecisionId:practiceIndex < 0 ? null : practiceSession.nodes[practiceIndex].decisionId};
    persistPractice();
  }
  renderPractice();
  $('#practiceTree [aria-current=true]').focus();
};
$('#practiceStep').onclick = () => {
  const depth = practicePath(practiceSession, practiceIndex).length + 1;
  recordPractice('step', 'Practice step ' + depth);
};

$('#practiceObserve').onclick = () => {
  const s = practiceSession;
  const sample = {sampleId:s.id + '-root', comparisonKey:'demo'};
  const ordinal = practicePath(s, practiceIndex).filter(n => n.op === 'observe').length + 1;
  const value = 10 * practiceDraw(s, 'scenario') + practiceReading(s, sample, 'demo', ordinal);
  recordPractice('observe', 'Observation ' + ordinal + ' · ' + value.toFixed(2), sample.sampleId,
    {...sample, ordinal, measurementId:crypto.randomUUID()});
};

function appendPracticeNote(note){
  const current = practiceSession.nodes[practiceIndex];
  if (practiceSession.scenario !== 'standin' || !current) return;
  const nodes = practiceSession.nodes.slice();
  nodes[practiceIndex] = {...current, notes:[...current.notes, note]};
  practiceSession = {...practiceSession, nodes, selectedDecisionId:current.decisionId};
  persistPractice();
  // Preserve the current decision, inspected output and any other in-progress controls.
  renderPracticeNotes();
}
