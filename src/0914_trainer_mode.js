/* ---------- trainer: mode and shell ---------- */
let practiceToken = 0, practicePending = false, practiceConfirmTarget = 'standin';
function hidePracticeConfirm(){
  const box = $('#practiceConfirm');
  if (box) box.hidden = true;
  const btn = $('#practiceNew');
  if (btn) btn.removeAttribute('aria-expanded');
}
function practiceHasWork(){
  if (practiceSession && practiceSession.nodes.length > 0) return true;
  const exp = $('#practiceExpectation'), reason = $('#practiceReason'), form = $('#practiceNoteForm');
  if ((exp && exp.value !== '') || (reason && reason.value.trim() !== '')) return true;
  return !!(form && Array.from(form.elements).some(el => el.name && el.value.trim() !== ''));
}
function resetPracticeSession(scenario = 'standin'){
  hidePracticeConfirm();
  if (scenario !== 'demo' && location.hash === '#trainer-demo') {
    history.replaceState(history.state, '', '#trainer');
  }
  savePractice(freshPractice(scenario));
}
function requestPracticeReset(scenario = 'standin'){
  if (!practiceHasWork()) {
    resetPracticeSession(scenario);
    return;
  }
  practiceConfirmTarget = scenario;
  $('#practiceConfirm').hidden = false;
  $('#practiceNew').setAttribute('aria-expanded', 'true');
  $('#practiceConfirmNo').focus();
}
function cancelPractice(){
  if (!practicePending) return;
  practiceToken++;
  practicePending = false;
}
async function showPractice(want){
  const wantScenario = want === 'demo' ? 'demo' : want === 'standin' ? 'standin' : '';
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
    const targetHash = wantScenario === 'demo' ? '#trainer-demo' : '#trainer';
    if (location.hash !== targetHash) history.replaceState(history.state, '', targetHash);
    resumePractice(wantScenario);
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
window.addEventListener('hashchange', e => {
  if (location.hash === '#trainer-demo') showPractice('demo');
  else if (location.hash === '#trainer') {
    const fromDemo = e && typeof e.oldURL === 'string' && e.oldURL.endsWith('#trainer-demo');
    showPractice(fromDemo && (!practiceSession || !practiceHasWork()) ? 'standin' : '');
  }
});
$('#practice').addEventListener('click', () => showPractice());
$('#practiceHome').addEventListener('click', () => {
  cancelPractice();
  showHome();
  $('#practice').focus();
});

function renderPractice(){
  practiceView = 'node';
  hidePracticeConfirm();
  renderPracticeHistory();
  renderPracticeInventory();
  renderPracticeSample();
  renderPracticePalette();
  renderPracticeResult();
  renderPracticeNotes();
  const s = practiceSession;
  const demo = s.scenario === 'demo';
  $('#practiceDemo').hidden = true;
  $('#practiceDemoBadge').hidden = !demo;
  $('#practiceDemoActions').hidden = !demo;
  const construct = $('#practiceConstruct');
  construct.hidden = demo;
  if (demo) {
    $('#practiceConstructMeta').textContent = '';
    $('#practiceConstructRows').replaceChildren();
  } else {
    $('#practiceConstructMeta').textContent = 'Recombinant target construct (' + standinCase.name +
      ') · Expression host: ' + standinCase.host + ' · Cleavage site: ' + standinCase.site;
    $('#practiceConstructRows').replaceChildren(...standinCase.components.map(c => {
      const tr = document.createElement('tr');
      for (const v of [c.label, standinCase.masses[c.part].toFixed(c.decimals) + ' kDa', c.tag]) {
        const td = document.createElement('td');
        td.textContent = v;
        tr.append(td);
      }
      return tr;
    }));
  }
  $('#practiceTitle').textContent = demo ? 'Practice demo' : standinCase.name + ' · Guided';
  $('#practiceGoal').textContent = demo ? 'Try a step, then revisit it.' :
    standinCase.goal + ' Starting budget · ' + standinCase.minutes + ' simulated minutes';
  $('#practiceIdentity').textContent = 'Session ' + s.id + ' · Seed ' + s.seed + ' · ' + s.scenario;
}
function savePractice(s){
  if (!practiceSession || s.id !== practiceSession.id) clearPracticePrediction();
  practiceIndex = s.scenario !== 'standin' || s.selectedDecisionId === undefined ? s.nodes.length - 1 :
    s.selectedDecisionId === null ? -1 : s.nodes.findIndex(n => n.decisionId === s.selectedDecisionId);
  practiceSession = s;
  persistPractice();
  renderPractice();
}
function persistPractice(){
  hidePracticeConfirm();
  $('#practiceNotice').textContent = '';
  try {
    localStorage.setItem(PRACTICE_KEY, JSON.stringify(practiceSession));
    $('#practiceStorage').textContent = 'Saved locally';
  } catch {
    $('#practiceStorage').textContent = 'Storage unavailable · Download to save';
  }
}
function resumePractice(wantScenario = ''){
  hidePracticeConfirm();
  if (practiceSession) {
    if (wantScenario && practiceSession.scenario !== wantScenario) return savePractice(freshPractice(wantScenario));
    return renderPractice();
  }
  let raw;
  try { raw = localStorage.getItem(PRACTICE_KEY); } catch {}
  if (!raw) return savePractice(freshPractice(wantScenario || 'standin'));
  try {
    const parsed = parsePractice(raw);
    savePractice(wantScenario && parsed.scenario !== wantScenario ? freshPractice(wantScenario) : parsed);
  } catch {
    clearPracticePrediction();
    practiceSession = freshPractice(wantScenario || 'standin');
    renderPractice();
    $('#practiceNotice').textContent = 'Previous session could not be loaded. The next action will replace the unreadable local copy.';
    $('#practiceStorage').textContent = 'Unsaved';
  }
}
$('#practiceNew').onclick = () => requestPracticeReset('standin');
$('#practiceConfirmYes').onclick = () => {
  resetPracticeSession(practiceConfirmTarget);
  $('#practiceNew').focus();
};
$('#practiceConfirmNo').onclick = () => {
  hidePracticeConfirm();
  $('#practiceNew').focus();
};
$('#practiceConfirm').addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    e.preventDefault();
    hidePracticeConfirm();
    $('#practiceNew').focus();
  }
});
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
      clearPracticePrediction();
      savePractice(session);
    }
  } catch {
    $('#practiceNotice').textContent = 'Cannot open this file. Choose a supported trainer session.';
  }
};
$('#practiceDemo').onclick = () => requestPracticeReset('demo');
