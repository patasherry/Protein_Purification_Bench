/* ---------- trainer: mode and shell ---------- */
const PRACTICE_STANDIN_STASH = 'ppb-trainer-standin';
let practiceToken = 0, practicePending = false, practiceDemoRoute = false, practiceStandinStash = null;
function clearStandinStash(){
  practiceStandinStash = null;
  try { sessionStorage.removeItem(PRACTICE_STANDIN_STASH); } catch {}
}
function stashStandinForDemo(){
  let raw = null;
  if (practiceSession && practiceSession.scenario === 'standin') {
    raw = JSON.stringify(practiceSession);
  } else {
    try {
      const saved = localStorage.getItem(PRACTICE_KEY);
      if (saved && parsePractice(saved).scenario === 'standin') raw = saved;
    } catch {}
  }
  if (!raw) return;
  practiceStandinStash = raw;
  try { sessionStorage.setItem(PRACTICE_STANDIN_STASH, raw); } catch {}
}
function takeStashedStandin(){
  let raw = practiceStandinStash;
  if (!raw) {
    try { raw = sessionStorage.getItem(PRACTICE_STANDIN_STASH); } catch {}
  }
  clearStandinStash();
  if (!raw) return null;
  try {
    const parsed = parsePractice(raw);
    return parsed.scenario === 'standin' ? parsed : null;
  } catch {
    return null;
  }
}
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
    setSaveState('');
    $('#home').hidden = true;
    $('#tutorial').hidden = true;
    $('.app').hidden = true;
    $('#trainer').hidden = false;
    applyProjUI();
    window.scrollTo(0, 0);
    const demoRoute = location.hash === '#trainer-demo';
    practiceDemoRoute = demoRoute;
    const hashQuery = !demoRoute && location.hash.startsWith('#trainer?') ? location.hash.slice('#trainer?'.length) : null;
    if (!demoRoute && !/^#trainer(?:\?|$)/.test(location.hash)) history.replaceState(history.state, '', '#trainer');
    resumePractice(demoRoute ? 'demo' : undefined, hashQuery);
    if (!$('#practiceNewConfirm').hidden) $('#practiceNewCancel').focus();
    else $('#practiceHome').focus();
  } finally {
    if (my === practiceToken) practicePending = false;
  }
}
const PRACTICE_CANCEL = '#homeQuick,#homeExample,#homeTutorial,#homeTutResume,#homeImport,#homeInstrument,#projTutorial,#homeBtn,#practiceHome,[data-tut-app]';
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
  hidePracticeNewConfirm(false, false);
  practiceDemoRoute = false;
  if (practiceSession && practiceSession.scenario === 'demo') {
    clearPracticeForecast();
    const restored = takeStashedStandin();
    if (restored) {
      savePractice(restored);
    } else {
      practiceSession = undefined;
      practiceIndex = -1;
      try {
        const saved = localStorage.getItem(PRACTICE_KEY);
        if (saved && parsePractice(saved).scenario === 'demo') localStorage.removeItem(PRACTICE_KEY);
      } catch {}
    }
  }
  if (/^#trainer(?:[?-]|$)/.test(location.hash)) history.replaceState(history.state, '', location.href.split('#')[0]);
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
  $('#practiceDemo').hidden = !demo;
  $('#practiceDemoBadge').hidden = !demo;
  $('#practiceTitle').textContent = demo ? 'Practice demo' : standinCase.name + ' · Guided';
  $('#practiceGoal').textContent = demo ? 'Try a step, then revisit it.' :
    standinCase.goal + ' Starting budget · ' + standinCase.minutes + ' simulated minutes';
  const assignEl = $('#practiceAssignmentId');
  if (assignEl) assignEl.value = s.assignmentId || '';
  renderPracticeIdentity(s);
  renderPracticeRef(demo);
}
function renderPracticeIdentity(s = practiceSession){
  if (!s) return;
  $('#practiceIdentity').textContent = 'Session ' + s.id + ' · Seed ' + s.seed + ' · ' + s.scenario +
    (s.assignmentId ? ' · Assignment ID ' + s.assignmentId : '');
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
  if (s && s.scenario === 'standin') clearStandinStash();
  hidePracticeNewConfirm();
  practiceIndex = s.scenario === 'standin' && s.selectedDecisionId !== undefined ?
    (s.selectedDecisionId === null ? -1 : s.nodes.findIndex(n => n.decisionId === s.selectedDecisionId)) : s.nodes.length - 1;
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
const PRACTICE_SEED_NOTICE = 'Invalid seed. Enter a whole number from 0 to 4294967295, or leave blank for a random seed.';
let pendingPracticeNew = null;
function stripPracticeHashQuery(){
  if (location.hash.startsWith('#trainer?')) history.replaceState(history.state, '', '#trainer');
}
function parsePracticeHashSeed(hashQuery){
  if (hashQuery === null || hashQuery === undefined) return {hasSeed: false};
  const params = new URLSearchParams(hashQuery);
  if (!params.has('seed')) return {hasSeed: false};
  const all = params.getAll('seed');
  if (all.length !== 1 || /(?:^|&)seed=[^&]*\+/.test(hashQuery)) return {hasSeed: true, ok: false};
  const parsed = parsePracticeSeedInput(all[0], false, false);
  return {hasSeed: true, ok: parsed.ok, seed: parsed.seed};
}
function practiceSessionHasContent(s){
  return Boolean(s && ((Array.isArray(s.nodes) && s.nodes.length > 0) || (Array.isArray(s.notes) && s.notes.length > 0) || s.assignmentId));
}
function applyPracticeHashQuery(hashQuery, protectExisting = false){
  const req = parsePracticeHashSeed(hashQuery);
  if (!req.hasSeed) {
    stripPracticeHashQuery();
    return;
  }
  if (!req.ok) {
    hidePracticeNewConfirm(false);
    stripPracticeHashQuery();
    $('#practiceNotice').textContent = PRACTICE_SEED_NOTICE;
    return;
  }
  if (protectExisting || practiceSessionHasContent(practiceSession) || practiceHasPendingWork()) {
    openPracticeNewConfirm(req.seed, true);
    return;
  }
  hidePracticeNewConfirm(false, false);
  $('#practiceSeed').value = '';
  clearPracticeForecast();
  savePractice(freshPractice('standin', req.seed));
  stripPracticeHashQuery();
}
function resumePractice(scenario, hashQuery = null){
  const hasQuery = hashQuery !== null;
  if (practiceSession) {
    if (scenario === 'demo' && practiceSession.scenario !== 'demo') {
      stashStandinForDemo();
      clearPracticeForecast();
      return savePractice(freshPractice('demo'));
    }
    if (scenario !== 'demo' && practiceSession.scenario === 'demo') {
      hidePracticeNewConfirm(false, false);
      clearPracticeForecast();
      const restored = takeStashedStandin() || freshPractice('standin');
      if (hasQuery) {
        const keep = practiceSessionHasContent(restored);
        const req = parsePracticeHashSeed(hashQuery);
        if (req.hasSeed && req.ok && !keep) {
          $('#practiceSeed').value = '';
          savePractice(freshPractice('standin', req.seed));
          stripPracticeHashQuery();
          return;
        }
        savePractice(restored);
        applyPracticeHashQuery(hashQuery, keep);
        return;
      }
      return savePractice(restored);
    }
    if (hasQuery) {
      const keep = practiceSessionHasContent(practiceSession) || practiceHasPendingWork();
      const req = parsePracticeHashSeed(hashQuery);
      if (req.hasSeed && req.ok && !keep) {
        $('#practiceSeed').value = '';
        clearPracticeForecast();
        savePractice(freshPractice('standin', req.seed));
        stripPracticeHashQuery();
        return;
      }
      renderPractice();
      applyPracticeHashQuery(hashQuery, keep);
      return;
    }
    return renderPractice();
  }
  let raw;
  try { raw = localStorage.getItem(PRACTICE_KEY); } catch {}
  if (!raw) {
    clearPracticeForecast();
    if (hasQuery) {
      const req = parsePracticeHashSeed(hashQuery);
      if (req.hasSeed && req.ok) {
        $('#practiceSeed').value = '';
        savePractice(freshPractice(scenario, req.seed));
        stripPracticeHashQuery();
        return;
      }
      savePractice(freshPractice(scenario));
      applyPracticeHashQuery(hashQuery);
      return;
    }
    return savePractice(freshPractice(scenario));
  }
  try {
    const loaded = parsePractice(raw);
    if (scenario === 'demo' && loaded.scenario !== 'demo') {
      stashStandinForDemo();
      clearPracticeForecast();
      return savePractice(freshPractice('demo'));
    }
    const target = scenario !== 'demo' && loaded.scenario === 'demo'
      ? (takeStashedStandin() || freshPractice('standin'))
      : loaded;
    clearPracticeForecast();
    if (hasQuery) {
      const keep = practiceSessionHasContent(target);
      const req = parsePracticeHashSeed(hashQuery);
      if (req.hasSeed && req.ok && !keep) {
        $('#practiceSeed').value = '';
        savePractice(freshPractice('standin', req.seed));
        stripPracticeHashQuery();
        return;
      }
      savePractice(target);
      applyPracticeHashQuery(hashQuery, keep);
      return;
    }
    savePractice(target);
  }
  catch {
    const req = hasQuery ? parsePracticeHashSeed(hashQuery) : {hasSeed: false};
    practiceSession = freshPractice(scenario, req.hasSeed && req.ok ? req.seed : undefined);
    clearPracticeForecast();
    renderPractice();
    stripPracticeHashQuery();
    $('#practiceNotice').textContent = req.hasSeed && !req.ok
      ? PRACTICE_SEED_NOTICE
      : 'Previous session could not be loaded. The next action will replace the unreadable local copy.';
    $('#practiceStorage').textContent = 'Unsaved';
  }
}
function practiceHasPendingWork(){
  if (practiceSession && (practiceSession.nodes.length > 0 || practiceSession.assignmentId)) return true;
  if ($('#practiceExpectation').value !== '' || $('#practiceReason').value !== '') return true;
  const form = $('#practiceNoteForm');
  if (form) {
    for (const name of ['observation', 'interpretation', 'confidence']) {
      const field = form.elements[name];
      if (field && field.value !== '') return true;
    }
  }
  return false;
}
function openPracticeNewConfirm(seed, fromHash){
  pendingPracticeNew = {seed, fromHash: Boolean(fromHash)};
  const seeded = seed !== undefined;
  $('#practiceNewConfirmMsg').textContent = fromHash
    ? 'An active session is already in progress. Start a new session with seed ' + seed + ', or download your current work first?'
    : seeded
      ? 'Start a new session with seed ' + seed + '? This replaces the current session and any unsaved form input.'
      : 'Start a new session? This replaces the current session and any unsaved form input.';
  $('#practiceNewSaveBtn').hidden = !practiceSessionHasContent(practiceSession);
  const box = $('#practiceNewConfirm');
  box.hidden = false;
  $('#practiceNewCancel').focus();
}
function hidePracticeNewConfirm(restoreFocus, clearHash = true){
  const wasFromHash = Boolean(pendingPracticeNew?.fromHash);
  pendingPracticeNew = null;
  const box = $('#practiceNewConfirm');
  if (wasFromHash && clearHash) stripPracticeHashQuery();
  if (!box || box.hidden) return;
  box.hidden = true;
  if (restoreFocus) $('#practiceNew').focus();
}
function resetPracticeSession(seed){
  hidePracticeNewConfirm(false, true);
  practiceDemoRoute = false;
  if (/^#trainer(?:\?|-demo$)/.test(location.hash)) history.replaceState(history.state, '', location.pathname + location.search + '#trainer');
  $('#practiceSeed').value = '';
  clearPracticeForecast();
  savePractice(freshPractice('standin', seed));
}
function syncPracticeAssignmentInput(trimField){
  if (!practiceSession) return;
  const el = $('#practiceAssignmentId');
  const next = normalizePracticeAssignmentId(el.value);
  if (trimField && el.value !== next) el.value = next;
  if (practiceSession.assignmentId === next) return;
  practiceSession = {...practiceSession, assignmentId: next};
  persistPractice();
  renderPracticeIdentity(practiceSession);
}
$('#practiceAssignmentId').addEventListener('input', () => syncPracticeAssignmentInput(false));
$('#practiceAssignmentId').addEventListener('change', () => syncPracticeAssignmentInput(true));
$('#practiceAssignmentId').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    syncPracticeAssignmentInput(true);
  }
});
$('#practiceNew').onclick = () => {
  const parsed = parsePracticeSeedInput($('#practiceSeed').value, true, true);
  if (!parsed.ok) {
    hidePracticeNewConfirm(false);
    $('#practiceNotice').textContent = PRACTICE_SEED_NOTICE;
    return;
  }
  $('#practiceNotice').textContent = '';
  if (!practiceHasPendingWork()) return resetPracticeSession(parsed.seed);
  openPracticeNewConfirm(parsed.seed, false);
};
$('#practiceSeed').addEventListener('keydown', e => {
  if (e.key === 'Enter') {
    e.preventDefault();
    $('#practiceNew').click();
  }
});
$('#practiceNewSaveBtn').onclick = () => {
  syncPracticeAssignmentInput(true);
  if (practiceSession) saveFile(practiceDownloadName(practiceSession), JSON.stringify(practiceSession));
};
$('#practiceNewConfirmBtn').onclick = () => {
  const seed = pendingPracticeNew ? pendingPracticeNew.seed : undefined;
  resetPracticeSession(seed);
  $('#practiceNew').focus();
};
$('#practiceNewCancel').onclick = () => hidePracticeNewConfirm(true);
$('#practiceNewConfirm').addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    e.preventDefault();
    hidePracticeNewConfirm(true);
  }
});
$('#practiceSave').onclick = () => {
  syncPracticeAssignmentInput(true);
  saveFile(practiceDownloadName(practiceSession), JSON.stringify(practiceSession));
};
$('#practiceOpen').onclick = () => $('#practiceFile').click();
$('#practiceFile').onchange = async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  const before = practiceSession;
  try {
    const session = parsePractice(await file.text());
    if (practiceSession === before && MODE === 'trainer') {
      if (session.scenario !== 'demo') {
        practiceDemoRoute = false;
        if (/^#trainer(?:\?|-demo$)/.test(location.hash)) history.replaceState(history.state, '', location.pathname + location.search + '#trainer');
      }
      clearPracticeForecast();
      savePractice(session);
    }
  } catch (err) {
    const detail = err && err.message && err.name !== 'SyntaxError' ? ' (' + err.message + ')' : '';
    $('#practiceNotice').textContent = 'Cannot open this file. Choose a supported trainer session.' + detail;
  }
};
$('#practiceDemo').onclick = () => { clearPracticeForecast(); savePractice(freshPractice('demo')); };
window.addEventListener('hashchange', () => {
  if (location.hash === '#trainer-demo') {
    practiceDemoRoute = true;
    if (MODE === 'trainer') {
      hidePracticeNewConfirm();
      if (!practiceSession || practiceSession.scenario !== 'demo') {
        stashStandinForDemo();
        clearPracticeForecast();
        savePractice(freshPractice('demo'));
      }
    } else {
      showPractice();
    }
  } else if (/^#trainer(?:\?|$)/.test(location.hash)) {
    if (MODE !== 'trainer') {
      showPractice();
    } else if (location.hash.startsWith('#trainer?')) {
      const wasDemo = practiceDemoRoute;
      practiceDemoRoute = false;
      const hashQuery = location.hash.slice('#trainer?'.length);
      if (wasDemo && practiceSession && practiceSession.scenario === 'demo') {
        resumePractice(undefined, hashQuery);
      } else {
        applyPracticeHashQuery(hashQuery);
      }
    } else {
      const wasDemo = practiceDemoRoute;
      practiceDemoRoute = false;
      if (pendingPracticeNew?.fromHash) hidePracticeNewConfirm(false, false);
      if (wasDemo && practiceSession && practiceSession.scenario === 'demo') {
        resumePractice();
      }
    }
  }
});
