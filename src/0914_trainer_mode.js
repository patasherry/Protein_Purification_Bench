/* ---------- trainer: mode and shell ---------- */
function showPractice(){
  leaveWorkspace();
  MODE = 'trainer';
  document.title = 'Practice — Protein Purification Bench';
  $('#home').hidden = true;
  $('#tutorial').hidden = true;
  $('.app').hidden = true;
  $('#trainer').hidden = false;
  if (location.hash !== '#trainer') history.replaceState(history.state, '', '#trainer');
  resumePractice();
  $('#practiceHome').focus();
}
$('#practice').addEventListener('click', showPractice);
$('#practiceHome').addEventListener('click', () => {
  showHome();
  $('#practice').focus();
});

function renderPractice(){
  renderPracticeHistory();
  renderPracticeInventory();
  renderPracticeSample();
  renderPracticePalette();
  renderPracticeOutputs();
  renderPracticeGel();
  const s = practiceSession;
  const demo = s.scenario === 'demo';
  $('#practiceDemoActions').hidden = !demo;
  $('#practiceTitle').textContent = demo ? 'Practice demo' : standinCase.name + ' · Guided';
  $('#practiceGoal').textContent = demo ? 'Try a step, then revisit it.' :
    standinCase.goal + ' Starting budget · ' + standinCase.minutes + ' simulated minutes';
  $('#practiceIdentity').textContent = 'Session ' + s.id + ' · Seed ' + s.seed + ' · ' + s.scenario;
}
function savePractice(s){
  practiceIndex = s.nodes.length - 1;
  practiceSession = s;
  $('#practiceNotice').textContent = '';
  try {
    localStorage.setItem(PRACTICE_KEY, JSON.stringify(s));
    $('#practiceStorage').textContent = 'Saved locally';
  } catch {
    $('#practiceStorage').textContent = 'Storage unavailable · Download to save';
  }
  renderPractice();
}
function resumePractice(){
  if (practiceSession) return renderPractice();
  let raw;
  try { raw = localStorage.getItem(PRACTICE_KEY); } catch {}
  if (!raw) return savePractice(freshPractice());
  try { savePractice(parsePractice(raw)); }
  catch {
    practiceSession = freshPractice();
    renderPractice();
    $('#practiceNotice').textContent = 'Previous session could not be loaded. The next action will replace the unreadable local copy.';
    $('#practiceStorage').textContent = 'Unsaved';
  }
}
$('#practiceNew').onclick = () => savePractice(freshPractice());
$('#practiceSave').onclick = () => saveFile('practice-' + practiceSession.id + '.json', JSON.stringify(practiceSession));
$('#practiceOpen').onclick = () => $('#practiceFile').click();
$('#practiceFile').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const before = practiceSession;
  try {
    const session = parsePractice(await file.text());
    if (practiceSession === before && MODE === 'trainer') savePractice(session);
  } catch {
    $('#practiceNotice').textContent = 'Cannot open this file. Choose a supported trainer session.';
  }
};
$('#practiceDemo').onclick = () => savePractice(freshPractice('demo'));
