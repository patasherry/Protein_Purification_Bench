/* ---------- trainer: session and state ---------- */
const PRACTICE_KEY = 'ppb-trainer-session';
let practiceSession;
function freshPractice(scenario = 'standin'){
  return {
    kind: PRACTICE_KEY, schemaVersion: 1, modelVersion: '1', scenarioVersion: '1',
    appVersion: APP_VERSION, id: crypto.randomUUID(), seed: crypto.getRandomValues(new Uint32Array(1))[0],
    scenario, nodes: []
  };
}
function parsePractice(text){
  const s = JSON.parse(text);
  if (s?.kind !== PRACTICE_KEY || s.schemaVersion !== 1 || typeof s.id !== 'string' ||
      !/^[a-z0-9-]{1,64}$/i.test(s.id) || !Number.isInteger(s.seed) ||
      !['standin','demo'].includes(s.scenario) || s.modelVersion !== '1' || s.scenarioVersion !== '1' ||
      typeof s.appVersion !== 'string' || !Array.isArray(s.nodes) || s.nodes.length > 2000) {
    throw new Error('Unsupported session');
  }
  s.nodes.forEach((node, i) => {
    if (!Number.isInteger(node.parent) || node.parent < -1 || node.parent >= i ||
        typeof node.summary !== 'string' || typeof node.output !== 'string' ||
        !(s.scenario === 'demo' ? ['step','observe'] : ['preview','column','A280','gel','cleave','activity']).includes(node.op)) throw new Error('Invalid history');
  });
  if (s.scenario === 'standin') {
    const ids = new Set();
    s.nodes.forEach((node,i) => {
      if (node.op === 'preview') return;
      const id = node.conditions.id;
      if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id) || ids.has(id)) throw new Error('Invalid action');
      ids.add(id);
      practiceInventory(s,i);
    });
  }
  if (s.scenario === 'standin') restorePracticeDecisions(s);
  return s;
}

// Independent, keyed draws keep UI redraws and branch depth out of observations.
function practiceDraw(s, stream, ...keys){
  let hash = 2166136261;
  for (const c of JSON.stringify([s.seed,s.scenario,s.scenarioVersion,stream,...keys])) {
    hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  }
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}
function practiceReading(s, sample, kind, ordinal){
  const key = sample.comparisonKey || sample.sampleId;
  return practiceDraw(s, 'measurement', key, kind, ordinal);
}

// Decision metadata is nested, so a shared ancestor owns just one set of notes.
// Batch 1 operations already carry a persistent action UUID. Preview nodes
// predate those IDs and get one on first import, then retain it on export.
function restorePracticeDecisions(s){
  const decisions = new Set(), attempts = new Set(), continued = new Set();
  for (const node of s.nodes) {
    const parent = s.nodes[node.parent];
    const newBranch = !parent || continued.has(parent);
    continued.add(parent);
    if (node.decisionId === undefined) node.decisionId = 'decision-' +
      (node.op === 'preview' ? crypto.randomUUID() : node.conditions.id);
    if (node.attemptId === undefined) node.attemptId = newBranch ?
      'attempt-' + node.decisionId : parent.attemptId;
    const valid = id => typeof id === 'string' && /^[a-z0-9-]{1,100}$/i.test(id);
    if (!valid(node.decisionId) || !valid(node.attemptId) ||
        decisions.has(node.decisionId) || decisions.has(node.attemptId) ||
        attempts.has(node.decisionId) || node.decisionId === node.attemptId ||
        (newBranch ? attempts.has(node.attemptId) : node.attemptId !== parent.attemptId))
      throw new Error('Invalid decision or attempt');
    decisions.add(node.decisionId);
    attempts.add(node.attemptId);
    if (node.prediction === undefined) node.prediction = null;
    if (node.prediction !== null &&
        (!['improvement','loss','little','unsure'].includes(node.prediction.choice) ||
         typeof node.prediction.reason !== 'string')) throw new Error('Invalid prediction');
    if (node.notes === undefined) node.notes = [];
    if (!Array.isArray(node.notes) || node.notes.some(note =>
      !note || !['observation','interpretation','confidence'].every(k => typeof note[k] === 'string')))
      throw new Error('Invalid notebook entry');
  }
  if (s.selectedDecisionId !== undefined && s.selectedDecisionId !== null &&
      (typeof s.selectedDecisionId !== 'string' || !decisions.has(s.selectedDecisionId)))
    throw new Error('Invalid selected decision');
}
