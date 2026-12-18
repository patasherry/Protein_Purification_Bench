/* ---------- trainer: session and state ---------- */
const PRACTICE_KEY = 'ppb-trainer-session';
let practiceSession;
function freshPractice(){
  return {
    kind: PRACTICE_KEY, schemaVersion: 1, modelVersion: '1', scenarioVersion: '1',
    appVersion: APP_VERSION, id: crypto.randomUUID(), seed: crypto.getRandomValues(new Uint32Array(1))[0],
    scenario: 'demo', nodes: []
  };
}
function parsePractice(text){
  const s = JSON.parse(text);
  if (s?.kind !== PRACTICE_KEY || s.schemaVersion !== 1 || typeof s.id !== 'string' ||
      !/^[a-z0-9-]{1,64}$/i.test(s.id) || !Number.isInteger(s.seed) ||
      s.scenario !== 'demo' || s.modelVersion !== '1' || s.scenarioVersion !== '1' ||
      typeof s.appVersion !== 'string' || !Array.isArray(s.nodes) || s.nodes.length > 2000) {
    throw new Error('Unsupported session');
  }
  s.nodes.forEach((node, i) => {
    if (!Number.isInteger(node.parent) || node.parent < -1 || node.parent >= i ||
        typeof node.summary !== 'string' || typeof node.output !== 'string' ||
        !['step'].includes(node.op)) throw new Error('Invalid history');
  });
  return s;
}
