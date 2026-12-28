/* ---------- trainer: session and state ---------- */
const PRACTICE_KEY = 'ppb-trainer-session';
const PRACTICE_SEED_MAX = 4294967295;
const PRACTICE_ASSIGNMENT_MAX = 80;
let practiceSession;
function normalizePracticeAssignmentId(raw){
  return String(raw ?? '').trim().slice(0, PRACTICE_ASSIGNMENT_MAX).trim();
}
function practiceAssignmentSlug(raw){
  return normalizePracticeAssignmentId(raw)
    .replace(/<[^>]*>/g, ' ')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
function practiceDownloadName(s){
  const id = String(s?.id ?? '');
  const slug = practiceAssignmentSlug(s?.assignmentId);
  if (!slug) return 'practice-' + id + '.json';
  const shortId = id.replace(/[^a-z0-9]/gi, '').slice(0, 8).toLowerCase() || 'session';
  return 'practice-' + slug + '-' + shortId + '.json';
}
function validPracticeSeed(seed){
  return Number.isInteger(seed) && seed >= 0 && seed <= PRACTICE_SEED_MAX && !Object.is(seed, -0);
}
function parsePracticeSeedInput(raw, allowBlank = true, allowTrim = true){
  const text = allowTrim ? String(raw ?? '').trim() : String(raw ?? '');
  if (text === '') return allowBlank ? {ok: true, seed: undefined} : {ok: false};
  if (!/^\d+$/.test(text)) return {ok: false};
  const seed = Number(text);
  return validPracticeSeed(seed) ? {ok: true, seed} : {ok: false};
}
function freshPractice(scenario = 'standin', seed){
  if (seed !== undefined && !validPracticeSeed(seed)) throw new Error('Invalid seed');
  return {
    kind: PRACTICE_KEY, schemaVersion: 1, modelVersion: '1', scenarioVersion: '1',
    appVersion: APP_VERSION, id: crypto.randomUUID(),
    seed: seed === undefined ? crypto.getRandomValues(new Uint32Array(1))[0] : seed,
    scenario, assignmentId: '', nodes: []
  };
}
function parsePractice(text){
  const s = JSON.parse(text);
  if (s?.kind !== PRACTICE_KEY || s.schemaVersion !== 1 || typeof s.id !== 'string' ||
      !/^[a-z0-9-]{1,64}$/i.test(s.id) || !validPracticeSeed(s.seed) ||
      !['standin','demo'].includes(s.scenario) || s.modelVersion !== '1' || s.scenarioVersion !== '1' ||
      typeof s.appVersion !== 'string' || !Array.isArray(s.nodes) || s.nodes.length > 2000) {
    throw new Error('Unsupported session');
  }
  if (s.assignmentId === undefined || s.assignmentId === null) s.assignmentId = '';
  else if (typeof s.assignmentId !== 'string') throw new Error('Invalid assignment ID');
  else s.assignmentId = normalizePracticeAssignmentId(s.assignmentId);
  const uuidRe = /^[a-f0-9-]{36}$/;
  s.nodes.forEach((node, i) => {
    if (!node || typeof node !== 'object' || !Number.isInteger(node.parent) || node.parent < -1 || node.parent >= i ||
        typeof node.summary !== 'string' || typeof node.output !== 'string' ||
        !(s.scenario === 'demo' ? ['step','observe'] : ['preview','column','A280','gel','cleave','activity']).includes(node.op)) throw new Error('Invalid history');
  });
  if (s.scenario === 'standin') {
    const ids = new Set(), measurementIds = new Set();
    s.nodes.forEach((node,i) => {
      if (node.op === 'preview') return;
      if (!node.conditions || typeof node.conditions !== 'object' || Array.isArray(node.conditions))
        throw new Error('Invalid action');
      const id = node.conditions.id;
      if (typeof id !== 'string' || !uuidRe.test(id) || ids.has(id)) throw new Error('Invalid action');
      ids.add(id);
      const after = practiceInventory(s,i);
      if (standinCase.measurements[node.op]) {
        const {input, measurementId, ordinal} = node.conditions;
        if (node.output !== input) throw new Error('Invalid output');
        const priorPath = practicePath(s, node.parent);
        const expectedOrdinal = 1 + priorPath.filter(n => n.op === node.op && n.conditions?.input === input).length;
        if (typeof measurementId !== 'string' || !uuidRe.test(measurementId) || measurementIds.has(measurementId) ||
            !Number.isInteger(ordinal) || ordinal !== expectedOrdinal)
          throw new Error('Invalid measurement');
        measurementIds.add(measurementId);
        const before = practiceInventory(s, node.parent);
        const sample = before.samples.get(input);
        const expected = practiceMeasurementSummary(s, sample, node.op, ordinal);
        if (!practiceSummaryMatches(node.op, node.summary, expected))
          throw new Error('Invalid measurement summary');
      } else if (node.op === 'column') {
        if (!after.outputs.some(o => o.sampleId === node.output)) throw new Error('Invalid output');
      } else if (node.op === 'cleave') {
        if (node.output !== id) throw new Error('Invalid output');
      }
    });
  } else {
    const measurementIds = new Set();
    s.nodes.forEach(node => {
      if (node.op !== 'observe') return;
      if (!node.conditions || typeof node.conditions !== 'object' || Array.isArray(node.conditions))
        throw new Error('Invalid action');
      const {sampleId, comparisonKey, ordinal, measurementId} = node.conditions;
      const expectedSampleId = s.id + '-root';
      const priorPath = practicePath(s, node.parent);
      const expectedOrdinal = 1 + priorPath.filter(n => n.op === 'observe').length;
      if (node.output !== expectedSampleId || sampleId !== expectedSampleId || comparisonKey !== 'demo' ||
          !Number.isInteger(ordinal) || ordinal !== expectedOrdinal ||
          typeof measurementId !== 'string' || !uuidRe.test(measurementId) || measurementIds.has(measurementId))
        throw new Error('Invalid measurement');
      measurementIds.add(measurementId);
      const value = 10 * practiceDraw(s, 'scenario') + practiceReading(s, {sampleId, comparisonKey}, 'demo', ordinal);
      const m = node.summary.match(/^Observation (\d+) · (\d+(?:\.\d+)?)$/);
      if (!m || Number(m[1]) !== ordinal || Math.abs(Number(m[2]) - Number(value.toFixed(2))) > 0.01 + 1e-9)
        throw new Error('Invalid measurement summary');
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
const PRACTICE_PREDICTIONS = {
  improvement:'Expect an improvement',
  loss:'Expect a loss',
  little:'Expect little change',
  unsure:'Unsure'
};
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
    if (node.notes === undefined) node.notes = [];
    if (!Array.isArray(node.notes) || node.notes.some(note =>
      !note || !['observation','interpretation','confidence'].every(k => typeof note[k] === 'string')))
      throw new Error('Invalid notebook entry');
    if (node.prediction === undefined) node.prediction = null;
    const pred = node.prediction;
    if (pred !== null && (!pred || typeof pred !== 'object' || Array.isArray(pred) ||
        !Object.hasOwn(PRACTICE_PREDICTIONS, pred.choice) || typeof pred.reason !== 'string'))
      throw new Error('Invalid prediction');
  }
  if (s.selectedDecisionId !== undefined && s.selectedDecisionId !== null && !decisions.has(s.selectedDecisionId))
    throw new Error('Invalid selected decision');
}
