/* ---------- trainer: mode and shell ---------- */
let practiceToken = 0, practicePending = false;
function cancelPractice(){
  if (!practicePending) return;
  practiceToken++;
  practicePending = false;
}
async function showPractice(){
  if (practicePending) return;
  const my = ++practiceToken;
  practicePending = true;
  try {
    await leaveWorkspace();
    if (my !== practiceToken || MODE !== 'home') return;
    MODE = 'trainer';
    document.title = 'Practice — Protein Purification Bench';
    $('#home').hidden = true;
    $('#tutorial').hidden = true;
    $('.app').hidden = true;
    $('#trainer').hidden = false;
    if (location.hash !== '#trainer') history.replaceState(history.state, '', '#trainer');
    resumePractice();
    $('#practiceHome').focus();
  } finally {
    if (my === practiceToken) practicePending = false;
  }
}
const PRACTICE_CANCEL = '#homeQuick,#homeExample,#homeTutorial,#homeTutResume,#homeImport,#projTutorial,#homeBtn,#practiceHome';
document.addEventListener('click', e => {
  if (!practicePending) return;
  const t = e.target && e.target.closest ? e.target : null;
  if (!t) return;
  if (t.closest(PRACTICE_CANCEL)) { cancelPractice(); return; }
  const card = t.closest('#projList [data-pid]');
  if (card && !e.ctrlKey && !e.metaKey && !t.closest('button,a,input,select,textarea,[data-pdel]')) cancelPractice();
}, true);
document.addEventListener('keydown', e => {
  if (!practicePending || (e.key !== 'Enter' && e.key !== ' ')) return;
  const t = e.target;
  if (t && t.matches && t.matches('#projList [data-pid]')) cancelPractice();
}, true);
document.addEventListener('submit', e => {
  if (practicePending && e.target && e.target.id === 'newProj') cancelPractice();
}, true);
$('#practice').addEventListener('click', showPractice);
$('#practiceHome').addEventListener('click', () => {
  cancelPractice();
  showHome();
  $('#practice').focus();
});

function renderPractice(){
  renderPracticeHistory();
  renderPracticeInventory();
  renderPracticeSample();
  renderPracticePalette();
  renderPracticePrediction();
  renderPracticeOutputs();
  renderPracticeGel();
  renderPracticeNotes();
  const s = practiceSession;
  const demo = s.scenario === 'demo';
  $('#practiceDemoActions').hidden = !demo;
  $('#practiceTitle').textContent = demo ? 'Practice demo' : standinCase.name + ' · Guided';
  $('#practiceGoal').textContent = demo ? 'Try a step, then revisit it.' :
    standinCase.goal + ' Starting budget · ' + standinCase.minutes + ' simulated minutes';
  $('#practiceIdentity').textContent = 'Session ' + s.id + ' · Seed ' + s.seed + ' · ' + s.scenario;
  renderPracticeRef(demo);
}
function renderPracticeRef(demo){
  const ref = $('#practiceRef');
  ref.hidden = demo;
  if (demo) return;
  const body = $('#practiceRefBody');
  if (body.childElementCount) return;
  const meta = document.createElement('p');
  meta.textContent = 'Expression host: ' + standinCase.host + ' · Cleavage site: ' + standinCase.site;
  const table = document.createElement('table');
  const hr = table.createTHead().insertRow();
  for (const label of ['Known component', 'Expected mass', 'Affinity tag']) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = label;
    hr.append(th);
  }
  const tbody = table.createTBody();
  for (const r of standinCase.reference) {
    const tr = tbody.insertRow();
    tr.insertCell().textContent = r.name;
    tr.insertCell().textContent = standinCase.masses[r.part].toFixed(r.decimals) + ' kDa';
    tr.insertCell().textContent = r.tag;
  }
  body.replaceChildren(meta, table);
}
function savePractice(s){
  practiceIndex = s.scenario === 'standin' && s.selectedDecisionId !== undefined ?
    s.nodes.findIndex(n => n.decisionId === s.selectedDecisionId) : s.nodes.length - 1;
  practiceSession = s;
  persistPractice();
  renderPractice();
}
function persistPractice(){
  $('#practiceNotice').textContent = '';
  try {
    localStorage.setItem(PRACTICE_KEY, JSON.stringify(practiceSession));
    $('#practiceStorage').textContent = 'Saved locally';
  } catch {
    $('#practiceStorage').textContent = 'Storage unavailable · Download to save';
  }
}
function resumePractice(){
  if (practiceSession) return renderPractice();
  let raw;
  try { raw = localStorage.getItem(PRACTICE_KEY); } catch {}
  if (!raw) { clearPracticeForecast(); return savePractice(freshPractice()); }
  try {
    const loaded = parsePractice(raw);
    clearPracticeForecast();
    savePractice(loaded);
  }
  catch {
    practiceSession = freshPractice();
    clearPracticeForecast();
    renderPractice();
    $('#practiceNotice').textContent = 'Previous session could not be loaded. The next action will replace the unreadable local copy.';
    $('#practiceStorage').textContent = 'Unsaved';
  }
}
$('#practiceNew').onclick = () => { clearPracticeForecast(); savePractice(freshPractice()); };
$('#practiceSave').onclick = () => saveFile('practice-' + practiceSession.id + '.json', JSON.stringify(practiceSession));
$('#practiceOpen').onclick = () => $('#practiceFile').click();
$('#practiceFile').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const before = practiceSession;
  try {
    const session = parsePractice(await file.text());
    if (practiceSession === before && MODE === 'trainer') {
      clearPracticeForecast();
      savePractice(session);
    }
  } catch (err) {
    const detail = err && err.message && err.name !== 'SyntaxError' ? ' (' + err.message + ')' : '';
    $('#practiceNotice').textContent = 'Cannot open this file. Choose a supported trainer session.' + detail;
  }
};
$('#practiceDemo').onclick = () => { clearPracticeForecast(); savePractice(freshPractice('demo')); };
