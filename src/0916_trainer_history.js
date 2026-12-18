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
  savePractice({...practiceSession, nodes:[...practiceSession.nodes, node]});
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
  nodes.forEach((node, i) => {
    const item = document.createElement('li');
    parents.get(node.parent).append(item);
    add(i, (i+1) + ' · ' + node.op, item);
  });
  $('#practiceResult').textContent = nodes[practiceIndex]?.summary || 'Choose an action to begin.';
}
$('#practiceTree').onclick = e => {
  const button = e.target.closest('button');
  if (!button) return;
  practiceIndex = Number(button.dataset.index);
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
