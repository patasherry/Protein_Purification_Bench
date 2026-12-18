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
  $('#practiceHome').focus();
}
$('#practice').addEventListener('click', showPractice);
$('#practiceHome').addEventListener('click', () => {
  showHome();
  $('#practice').focus();
});
