/* ---------- trainer: panels ---------- */
function practiceFields(rows){
  const icons = {Known:'✓', Measured:'●', Estimated:'≈', Unmeasured:'?', Unavailable:'–'};
  return '<dl>' + rows.map(([name, status, value]) => {
    const visible = status === 'Unavailable' || status === 'Unmeasured' ? '' : esc(value);
    return '<dt>' + esc(name) + '</dt><dd>' + visible + ' <small data-status="' + status + '">' +
      icons[status] + ' ' + status + '</small></dd>';
  }).join('') + '</dl>';
}
function renderPracticeSample(){
  const demo = practiceSession.scenario === 'demo';
  const path = practicePath(practiceSession, practiceIndex);
  const sample = standinCase.start;
  const rows = demo ? [
    ['Exercise','Known','Demo'], ['Steps','Known',path.length],
    ['Time per step','Estimated','1 minute'], ['Concentration','Unmeasured'],
    ['Structure','Unavailable']
  ] : [
    ['Volume','Known',sample.volume + ' µL'], ['Buffer','Known',sample.buffer],
    ['Elapsed','Known','0 min'], ['Concentration','Unmeasured'],
    ['Gel','Unmeasured'], ['Activity','Unmeasured']
  ];
  const observation = path.findLast(n => n.op === 'observe');
  if (demo && observation) rows.push(['Reading','Measured',observation.summary]);
  $('#practiceSample').innerHTML = '<h3>' + (demo ? 'Demo sample' : esc(sample.name)) +
    '</h3>' + practiceFields(rows);
}
