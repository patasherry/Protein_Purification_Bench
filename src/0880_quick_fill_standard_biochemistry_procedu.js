/* ---------- quick fill: standard biochemistry procedures, one click per step; every field stays editable ---------- */
const STD_TRIS = '50 mM Tris-HCl pH 8.0, 300 mM NaCl, 0.5 mM TCEP';
const STD_NI_A = '50 mM Tris-HCl pH 8.0, 300 mM NaCl, 20 mM imidazole, 0.5 mM TCEP', STD_NI_B = '50 mM Tris-HCl pH 8.0, 300 mM NaCl, 500 mM imidazole, 0.5 mM TCEP';
const STD_SEC = '20 mM HEPES pH 7.5, 150 mM NaCl, 0.5 mM TCEP';
const LABQ = {
  transform: [
    {n: 'Heat shock, BL21(DE3), kanamycin', set: {strain: 'BL21(DE3)', trMethod: 'heat shock (42 °C for 10 s, 5 min on ice, 950 µL SOC, 1 h at 37 °C)', trSel: '50 µg/mL kanamycin'}},
    {n: 'Heat shock, BL21(DE3), carbenicillin', set: {strain: 'BL21(DE3)', trMethod: 'heat shock (42 °C for 10 s, 5 min on ice, 950 µL SOC, 1 h at 37 °C)', trSel: '100 µg/mL carbenicillin'}},
    {n: 'From a glycerol stock', set: {strain: 'BL21(DE3)', trMethod: 'from a −80 °C glycerol stock'}}],
  expr: [
    {n: 'LB, 0.5 mM IPTG, 18 °C overnight', set: {strain: 'BL21(DE3)', medium: 'LB with kanamycin', cultureL: '2', indKind: 'IPTG', inducer: '0.5', od: '0.6 to 0.8', temp: '18', time: '16', exStarter: 'overnight LB starter culture (1:100 inoculation)', exHarvest: '4,000 × g, 20 min, 4 °C', exStore: 'flash-frozen at −80 °C'}},
    {n: 'TB, 0.5 mM IPTG, 16 °C overnight', set: {strain: 'BL21(DE3)', medium: 'TB with kanamycin', cultureL: '2', indKind: 'IPTG', inducer: '0.5', od: '0.6 to 0.8', temp: '16', time: '16', exStarter: 'overnight LB starter culture (1:100 inoculation)', exHarvest: '4,000 × g, 20 min, 4 °C', exStore: 'flash-frozen at −80 °C'}},
    {n: 'LB, 0.5 mM IPTG, 37 °C 3 h', set: {strain: 'BL21(DE3)', medium: 'LB with kanamycin', cultureL: '1', indKind: 'IPTG', inducer: '0.5', od: '0.6', temp: '37', time: '3', exStarter: 'overnight LB starter culture (1:100 inoculation)', exHarvest: '4,000 × g, 20 min, 4 °C', exStore: 'stored at −80 °C'}},
    {n: 'ZYM-5052 auto-induction, 20 °C overnight', set: {strain: 'BL21(DE3)', medium: 'ZYM-5052 auto-induction medium', cultureL: '2', indKind: 'auto', inducer: '', od: '', temp: '20', time: '18', exStarter: 'overnight non-inducing starter culture', exHarvest: '4,000 × g, 20 min, 4 °C', exStore: 'stored at −80 °C'}}],
  lysis: [
    {n: 'Sonication, Tris/NaCl lysis', set: {lysMethod: 'Sonication', lysBuffer: STD_NI_A, lysAdd: 'EDTA-free protease inhibitor tablet, 1 mg/mL lysozyme and benzonase', lysSet: '50% amplitude, 10 s on, 20 s off, 3 min total, on ice', clarify: '18,000 × g, 30 min, 4 °C'}},
    {n: 'High-pressure homogenization, HEPES/NaCl', set: {lysMethod: 'High-pressure homogenizer', lysBuffer: '50 mM HEPES pH 7.5, 300 mM NaCl, 20 mM imidazole, 0.5 mM TCEP', lysAdd: 'EDTA-free protease inhibitor tablet and benzonase', lysSet: '2 passes at 15,000 psi, 4 °C', clarify: '30,000 × g, 30 min, 4 °C'}}],
  cleave: [
    {n: 'Ulp1 overnight dialysis', set: {protease: 'Ulp1', ratio: '1:100 (w/w)', dialBuffer: STD_TRIS, clvTemp: '4', clvTime: '16'}},
    {n: 'TEV 1:50, 4 °C overnight dialysis', set: {protease: 'TEV', ratio: '1:50 (w/w)', dialBuffer: '50 mM Tris-HCl pH 8.0, 150 mM NaCl, 0.5 mM TCEP', clvTemp: '4', clvTime: '16'}},
    {n: 'HRV 3C 1:100, 4 °C overnight', set: {protease: 'HRV 3C', ratio: '1:100 (w/w)', dialBuffer: '50 mM Tris-HCl pH 7.5, 150 mM NaCl, 1 mM DTT', clvTemp: '4', clvTime: '16'}}],
  run: [
    {n: 'HisTrap FF 1 mL, standard IMAC', set: {mCol: 'HisTrap FF 1 mL', mCV: '1', mFlow: '1', mFrac: '1', mBufA: STD_NI_A, mBufB: STD_NI_B, mWash: '10 CV of buffer A, then 5 CV of 8% B', mGrad: 'linear gradient 8–100% B over 15 CV'}},
    {n: 'HisTrap FF 5 mL, standard IMAC', set: {mCol: 'HisTrap FF 5 mL', mCV: '5', mFlow: '5', mFrac: '2', mBufA: STD_NI_A, mBufB: STD_NI_B, mWash: '10 CV of buffer A, then 5 CV of 8% B', mGrad: 'step or linear gradient to 100% B'}},
    {n: 'Reverse IMAC, HisTrap FF 1 mL, flow-through', set: {mCol: 'HisTrap FF 1 mL', mCV: '1', mFlow: '1', mFrac: '1', mBufA: STD_NI_A, mBufB: STD_NI_B, mOther: 'the cleaved protein was collected in the flow-through'}},
    {n: 'HiTrap Q HP 5 mL, NaCl gradient (IEX)', set: {mCol: 'HiTrap Q HP 5 mL', mCV: '5', mFlow: '3', mFrac: '2', mBufA: '20 mM Tris-HCl pH 8.0, 50 mM NaCl, 0.5 mM TCEP', mBufB: '20 mM Tris-HCl pH 8.0, 1 M NaCl, 0.5 mM TCEP', mGrad: '5–50% B over 20 CV'}},
    {n: 'HiTrap SP HP 5 mL, NaCl gradient (IEX)', set: {mCol: 'HiTrap SP HP 5 mL', mCV: '5', mFlow: '5', mFrac: '2', mBufA: '20 mM MES pH 6.0, 50 mM NaCl, 0.5 mM TCEP', mBufB: '20 mM MES pH 6.0, 1 M NaCl, 0.5 mM TCEP', mGrad: '0–50% B over 20 CV'}},
    {n: 'HiPrep 26/10 desalting', set: {mCol: 'HiPrep 26/10 Desalting', mCV: '53', mFlow: '5', mBufA: STD_SEC}},
    {n: 'Superdex 200 Increase 10/300 GL, HEPES/NaCl', sec: true, set: {mCol: 'Superdex 200 Increase 10/300 GL', mCV: '24', mFlow: '0.5', mFrac: '0.5', mBufA: STD_SEC, mLoad: 'the 0.22 µm spin-filtered pool (≤ 500 µL)'}},
    {n: 'Superose 6 Increase 10/300 GL, HEPES/NaCl', sec: true, set: {mCol: 'Superose 6 Increase 10/300 GL', mCV: '24', mFlow: '0.5', mFrac: '0.5', mBufA: STD_SEC, mLoad: 'the 0.22 µm spin-filtered pool (≤ 500 µL)'}}],
  man: [
    {n: 'Ni-NTA batch / gravity elution', set: {kind: 'batch', name: 'Ni-NTA batch', resin: '2 mL of 50% Ni-NTA agarose slurry, 1 h rotating at 4 °C', buffer: STD_NI_A, wash: '3 × 10 CV of wash buffer', elution: '5 × 1 CV of 300 mM imidazole elution buffer'}},
    {n: 'Overnight dialysis at 4 °C', set: {kind: 'dialysis', name: 'Dialysis', resin: '10 kDa MWCO dialysis cassette or tubing', buffer: STD_SEC, elution: 'overnight at 4 °C against ≥ 100× buffer volume'}},
    {n: 'Concentrate, Amicon 10 kDa', set: {kind: 'conc', name: 'Concentration', resin: 'Amicon Ultra, 10 kDa MWCO', elution: '4,000 × g at 4 °C'}},
    {n: 'Concentrate, Amicon 30 kDa', set: {kind: 'conc', name: 'Concentration', resin: 'Amicon Ultra, 30 kDa MWCO', elution: '4,000 × g at 4 °C'}},
    {n: 'Spin filter, 0.22 µm', set: {kind: 'other', name: 'Spin filter', resin: '0.22 µm spin filter', elution: 'spun at maximum speed for 30 s just before injection'}},
    {n: 'Ni-NTA gravity column', set: {kind: 'column', name: 'Ni-NTA gravity', resin: '2 mL Ni-NTA agarose gravity column', buffer: STD_NI_A, wash: '10 CV of wash buffer (40 mM imidazole)', elution: '5 × 1 CV of 300 mM imidazole elution buffer'}},
    {n: 'Ammonium sulfate precipitation', set: {kind: 'precip', name: 'Ammonium sulfate', resin: 'solid ammonium sulfate to 60% saturation', buffer: STD_TRIS, elution: 'stirred 1 h at 4 °C, centrifuged at 15,000 × g for 30 min at 4 °C'}}],
  btw: [
    {n: 'Amicon 10 kDa', set: {how: 'conc', device: 'Amicon Ultra', mwco: '10'}},
    {n: 'Amicon 30 kDa', set: {how: 'conc', device: 'Amicon Ultra', mwco: '30'}},
    {n: 'HiPrep 26/10 desalting', set: {how: 'exch', device: 'HiPrep 26/10 Desalting', note: 'into ' + STD_SEC}},
    {n: '0.22 µm spin filter', set: {how: 'filt', device: '0.22 µm spin filter', note: 'spun at maximum speed for 30 s'}},
    {n: 'Dilute pool (low salt)', more: true, set: {how: 'dil', note: 'with low-salt buffer A before loading'}},
    {n: 'Hold overnight at 4 °C', more: true, set: {how: 'hold', note: 'at 4 °C overnight'}}],
  final: [
    {n: 'Standard HEPES/NaCl SEC & storage', set: {finBuffer: STD_SEC, store: 'aliquoted, flash-frozen in liquid nitrogen, stored at −80 °C'}},
    {n: 'Flash-frozen aliquots at −80 °C', set: {store: '50–100 µL aliquots flash-frozen in liquid nitrogen, stored at −80 °C'}},
    {n: 'Add 10% glycerol, flash-freeze at −80 °C', set: {finBuffer: STD_SEC + ', 10% (v/v) glycerol', store: 'flash-frozen in liquid nitrogen, stored at −80 °C'}}]};
/* where a step's fields live */
function clStageFor(k){ return k && k.startsWith('clone:') && k !== 'clone:setup' ? CL().stages.find(x => 'clone:' + x.id === k) || null : null; }
function quickTarget(kind){
  const id = curStep.includes(':') ? curStep.slice(curStep.indexOf(':') + 1) : '';
  if (kind === 'clone') { const s = clStageFor(curStep); if (!s || !s.at.length) return null; return ((s.at.length > 1 && s.at.find(x => x.id === clOpen)) || s.at[s.at.length - 1]).f; }
  if (kind === 'run') return runs.find(r => r.id === id) || null;
  if (kind === 'man') return (prep.manual || []).find(m => m.id === id) || null;
  if (kind === 'btw') { prep.btw = prep.btw || {}; return prep.btw[id] || (prep.btw[id] = {how: 'conc'}); }
  return ['construct', 'transform', 'expr', 'lysis', 'cleave', 'final'].includes(kind) ? prep : null; }
const QUICK_KEYS = {construct: ['name', 'backbone', 'promoter', 'resist', 'cMethod', 'cEnz', 'cOverlap', 'cRecomb'], transform: ['strain', 'trMethod', 'trSel', 'trPlasmid', 'trStock'], expr: ['strain', 'medium', 'cultureL', 'indKind', 'inducer', 'od', 'temp', 'time', 'exStarter', 'exHarvest', 'exStore'], lysis: ['lysMethod', 'lysBuffer', 'lysAdd', 'lysSet', 'clarify'],
  cleave: ['protease', 'protBy', 'ratio', 'protVol', 'protVolU', 'protConc', 'protConcU', 'protAmt', 'protAmtU', 'dialBuffer', 'clvTemp', 'clvTime', 'mwco'], run: ['mCol', 'mCV', 'mFlow', 'mTemp', 'mBufA', 'mBufB', 'mPh', 'mWash', 'mGrad', 'mLoad', 'mFrac', 'mInst', 'mOther'],
  man: ['kind', 'name', 'resin', 'buffer', 'wash', 'elution', 'note'], btw: ['how', 'device', 'mwco', 'note'], final: ['finBuffer', 'store', 'qcPurity']};
const QUICK_LABEL = {strain: 'Strain', trMethod: 'Method', trSel: 'Selection', trPlasmid: 'Plasmid', trStock: 'Stock', medium: 'Medium', cultureL: 'Volume', indKind: 'Induction', inducer: 'Inducer', od: 'OD600', temp: 'Temp', time: 'Time', exStarter: 'Starter', exHarvest: 'Harvest', exStore: 'Storage',
  lysMethod: 'Method', lysBuffer: 'Lysis buffer', lysAdd: 'Additives', lysSet: 'Settings', clarify: 'Clarification', protease: 'Protease', protBy: 'Protease added as', ratio: 'Ratio', protVol: 'Protease volume', protConc: 'Protease stock', protAmt: 'Protease amount', dialBuffer: 'Buffer', clvTemp: 'Temp', clvTime: 'Time', mwco: 'MWCO',
  mCol: 'Column', mCV: 'CV', mFlow: 'Flow', mTemp: 'Temp', mBufA: 'Buffer A', mBufB: 'Buffer B', mPh: 'pH', mWash: 'Wash', mGrad: 'Elution', mLoad: 'Sample load', mFrac: 'Fraction size', mInst: 'Instrument', mOther: 'Notes',
  kind: 'Step type', name: 'Step name', resin: 'Resin/device', buffer: 'Buffer', wash: 'Wash', elution: 'Conditions', note: 'Notes', how: 'Action', device: 'Device', finBuffer: 'Final buffer', store: 'Storage', qcPurity: 'Purity'};
function quickTip(q, cs){
  const cmap = cs ? Object.fromEntries(clFields(CL_KIND[cs.kind]).map(fd => [fd.k, fd.l])) : null;
  const names = Object.keys(q.set || {}).filter(k => String(q.set[k] ?? '').trim() !== '').map(k => (cmap && cmap[k]) || QUICK_LABEL[k] || k);
  return `Fills ${names.length ? names.join(', ') : Object.keys(q.set || {}).length + ' fields'} — editable after click`;
}
/* your own quick fills, kept with the settings in this browser and in the project */
const myQuick = kind => (Array.isArray(opt.myQuick) ? opt.myQuick : []).filter(q => q.k === kind);
let quickUndo = null;
function renderQuick(kind){
  const el = $('#ssQuick'), cs = kind === 'clone' ? clStageFor(curStep) : null, qk = cs ? 'clone:' + cs.kind : kind;
  const tgt = PROJ && (cs ? !cs.skip : LABQ[kind]) ? quickTarget(kind) : null;
  const list0 = cs ? (CL_KIND[cs.kind].q || []) : (LABQ[kind] || []), mine = myQuick(qk), u = quickUndo && quickUndo.k === curStep;
  if (!tgt || (cs && !list0.length && !mine.length && !u)) { el.hidden = true; el._h = ''; el.innerHTML = ''; return; }
  const sec = kind === 'run' && isSec(tgt), colNow = kind === 'run' ? String(runCond(tgt).mCol || '').toLowerCase() : '';
  const volOf = t => (String(t).match(/(\d+(?:\.\d+)?)\s*ml/i) || [])[1] || '', fits = q => kind !== 'run' || !!q.sec === sec;
  const match = q => { if (!colNow || !q.set.mCol) return false; const pc = q.set.mCol.toLowerCase(); return colNow.split(/\s+/)[0] === pc.split(/\s+/)[0] && (!volOf(colNow) || !volOf(pc) || volOf(colNow) === volOf(pc)); };
  const list = list0.filter(fits).sort((a, b) => match(b) - match(a));
  /* a column with matching presets shows only those, the rest wait behind More */
  const nm = list.filter(match).length, show = nm > 0 ? match : list.some(q => q.more) ? q => !q.more : () => true, ns = list.filter(show).length, few = ns > 0 && ns < list.length && !el._all;
  const h = `<span class="ql">Quick fill</span>${list.map((q, i) => few && !show(q) ? '' : `<button type="button" class="qchip${match(q) ? ' match' : ''}" data-q="${i}" title="${esc(quickTip(q, cs))}">${esc(q.n)}</button>`).join('')}${few ? `<button type="button" class="btn quiet" data-qall="1">${list.length - ns} more</button>` : ''}`
    + mine.map(q => `<span class="qmine"><button type="button" class="qchip mine" data-qm="${esc(q.id)}" title="Your saved quick fill">${esc(q.n)}</button><button type="button" class="qx" data-qdel="${esc(q.id)}" aria-label="Delete ${esc(q.n)}" title="Delete this quick fill">×</button></span>`).join('')
    + `<button type="button" class="btn quiet" data-qsave="1" title="Keep the values on this step as a quick fill for next time">Save as quick fill</button>`
    + (u ? `<button type="button" class="btn quiet" data-qundo="1">Undo ${esc(quickUndo.n)}</button>` : '');
  if (el._h !== h || el._sec !== sec) { el._h = h; el._sec = sec; el._list = list; el.innerHTML = h; } el.hidden = false; }
function applyQuick(kind, q){
  const tgt = quickTarget(kind); if (!tgt) return; const prev = {}; let kept = '';
  /* a cleavage preset that gives an amount also picks the way it is entered, and resets the units it leaves at their defaults */
  if (kind === 'cleave') { const s = q.set, by = s.protBy || (hasTxt(s.ratio) ? 'ratio' : hasTxt(s.protVol) || hasTxt(s.protConc) ? 'vol' : hasTxt(s.protAmt) ? 'amt' : '');
    if (by) q = Object.assign({}, q, {set: Object.assign({protBy: by}, by === 'vol' ? {protVolU: '', protConcU: ''} : by === 'amt' ? {protAmtU: ''} : {}, s)}); }
  const auto = kind === 'run' ? (runCond(tgt).auto || {}) : {};
  Object.keys(q.set).forEach(k => { if (kind === 'run' && k === 'mCol' && auto.mCol && !String(tgt.mCol || '').trim() && auto.mCol.toLowerCase().split(/\s+/)[0] !== q.set.mCol.toLowerCase().split(/\s+/)[0]) { kept = auto.mCol; return; }
    prev[k] = tgt[k] === undefined ? '' : tgt[k]; tgt[k] = q.set[k]; });
  if (kept) setTimeout(() => toast(`Kept the column read from the run file (${kept}). Type a column on the card if the preset's is right.`), 0);
  quickUndo = {k: curStep, kind, n: q.n, prev}; if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
  gels.forEach(g => { g._prepA = null; }); if (kind === 'run') renderList(); if (kind === 'clone') clChanged(true); else render(); }
$('#ssQuick').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const kind = curStep.includes(':') ? curStep.split(':')[0] : curStep, cs = kind === 'clone' ? clStageFor(curStep) : null, qk = cs ? 'clone:' + cs.kind : kind, el = $('#ssQuick');
  if (b.dataset.qall) { el._all = true; renderQuick(kind); return; }
  if (b.dataset.q != null) { const q = (el._list || [])[+b.dataset.q]; if (q) applyQuick(kind, q); return; }
  if (b.dataset.qm) { const q = myQuick(qk).find(x => x.id === b.dataset.qm); if (q) applyQuick(kind, q); return; }
  if (b.dataset.qundo && quickUndo) { const tgt = quickTarget(quickUndo.kind); if (tgt) Object.assign(tgt, quickUndo.prev); quickUndo = null; if (kind === 'run') renderList(); if (kind === 'clone') clChanged(true); else render(); toast('Quick fill undone'); return; }
  if (b.dataset.qdel) { opt.myQuick = (opt.myQuick || []).filter(x => x.id !== b.dataset.qdel); opt.myQuickDel = (Array.isArray(opt.myQuickDel) ? opt.myQuickDel : []).concat([b.dataset.qdel]); saveOpt(); if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1; render(); return; }
  if (b.dataset.qsave) { const tgt = quickTarget(kind); if (!tgt) return; const set = {}; (cs ? clFields(CL_KIND[cs.kind]).map(fd => fd.k) : (QUICK_KEYS[kind] || [])).forEach(k => { if (String(tgt[k] ?? '').trim()) set[k] = tgt[k]; });
    if (!Object.keys(set).length) { toast('Fill in some fields first, then save them as a quick fill'); return; }
    const nm = (kind === 'construct' ? [set.cMethod ? set.cMethod + ' record' : 'Construct record'] : kind === 'expr' ? [set.medium, set.temp ? set.temp + ' °C' : ''] : kind === 'run' ? [set.mCol, set.mFlow ? set.mFlow + ' mL/min' : ''] : kind === 'man' ? [set.name || (set.kind && manDefName(set))] : kind === 'lysis' ? [set.lysMethod, set.lysBuffer] : [Object.values(set)[0]])
      .filter(Boolean).join(', ').slice(0, 48) || 'My quick fill';
    opt.myQuick = (Array.isArray(opt.myQuick) ? opt.myQuick : []).concat([{id: 'q' + Date.now().toString(36), k: qk, n: nm, set}]); saveOpt(); render(); toast(`Saved "${nm}" as a quick fill`); } });
/* a step that others follow hands them on to the step before it */
function relinkAfter(id){ const L = wfList(), i = L.findIndex(x => x.id === id), prev = i > 0 ? L[i - 1].id : ''; (prep.manual || []).forEach(m => { if (m.after === id) m.after = prev; }); return prev; }
function removeStep(k){ const kind = k.split(':')[0], id = k.slice(kind.length + 1); if (['man', 'btw'].includes(kind)) wfUnlink(kind === 'btw' ? 'nc:' + id : id);
  /* the card's own Remove relinks the steps around a run, after it has kept what Undo needs */
  if (kind === 'run') { const L = wfList(), i = L.findIndex(x => x.id === id), prev = i > 0 ? L[i - 1].id : '', b = document.querySelector(`.trace.run[data-id="${id}"] [data-act="del"]`); if (b) b.click(); selectStep(prev ? (runs.some(r => r.id === prev) ? 'run:' + prev : isManId(prev) ? 'man:' + prev : prev === 'cleave' && prep.cleave ? 'cleave' : 'lysis') : 'lysis'); return; }
  if (kind === 'man') { const prev = relinkAfter(id); prep.manual = (prep.manual || []).filter(m => m.id !== id); if (prep.offs) delete prep.offs[id]; delete prepObj[id]; gels.forEach(g => { if (g.assign) g.assign = g.assign.map(a => a === id ? '' : a); if (g.runId === id) g.runId = ''; g._prepA = null; });
    if (prep.stepMeta) delete prep.stepMeta[k]; selectStep(prev ? (runs.some(r => r.id === prev) ? 'run:' + prev : isManId(prev) ? 'man:' + prev : prev === 'cleave' ? 'cleave' : 'lysis') : 'lysis'); return; }
  if (kind === 'cleave') { relinkAfter('cleave'); prep.cleave = false; gels.forEach(g => { g._prepA = null; }); const r = runs.find(x => x.id === cleaveRunId()); selectStep(r ? 'run:' + r.id : 'lysis'); return; }
  if (kind === 'btw') { if (prep.btw) delete prep.btw[id]; delete prepObj['nc:' + id]; if (prep.stepMeta) delete prep.stepMeta[k]; ndSamples = ndSamples.filter(x => !(x.stage === 'conc' && x.runId === id)); if ($('#ndList')) $('#ndList')._n = -1; renderND(); renderList(); selectStep('run:' + id); } }
function moveStep(k, d){ const kind = k.split(':')[0], id = k.slice(4);
  /* a Concentrated step moves to after the column before or after its own; one already there swaps places with it */
  if (kind === 'btw') { const wf = runs.filter(r => r.inWf), i = wf.findIndex(r => r.id === id), t = wf[i + d]; if (i < 0 || !t) return; prep.btw = prep.btw || {};
    const a = prep.btw[id], b = prep.btw[t.id]; if (b) prep.btw[id] = b; else delete prep.btw[id]; prep.btw[t.id] = a;
    ndSamples.forEach(x => { if (x.stage !== 'conc') return; if (x.runId === id) x.runId = t.id; else if (b && x.runId === t.id) x.runId = id; });
    const sm = prep.stepMeta || {}, ma = sm['btw:' + id], mb = sm['btw:' + t.id]; if (mb) sm['btw:' + id] = mb; else delete sm['btw:' + id]; if (ma) sm['btw:' + t.id] = ma; else delete sm['btw:' + t.id];
    $('#ndList')._n = -1; renderND(); renderList(); selectStep('btw:' + t.id); toast(`Moved to after ${stepTitle(t)}`); return; }
  if (kind === 'run') { const wf = runs.filter(r => r.inWf), i = wf.findIndex(r => r.id === id), j = i + d; if (i < 0 || j < 0 || j >= wf.length) return;
    const a = runs.indexOf(wf[i]), b = runs.indexOf(wf[j]); [runs[a], runs[b]] = [runs[b], runs[a]]; renderList(); render(); return; }
  if (kind === 'man') { const m = (prep.manual || []).find(x => x.id === id); if (!m) return; const L = wfList(), i = L.findIndex(x => x.id === id); if (i < 0) return;
    /* take the step out, hand its followers on, then put it one place up or down */
    relinkAfter(id); const keep = prep.manual; prep.manual = keep.filter(x => x !== m); const Lx = wfList(); prep.manual = keep;
    const ni = Math.max(0, Math.min(Lx.length, i + d)); m.after = ni > 0 ? Lx[ni - 1].id : ''; if (!m.after) prep.manual = [m].concat(prep.manual.filter(x => x !== m)); render(); } }
/* skip or include an upstream step: the step sheet's button and Choose steps (#2129) both come here */
function setSkip(k, on){ if (!SKIPPABLE.includes(k)) return; prep.skip = Object.assign({}, prep.skip, {[k]: !!on}); gels.forEach(g => { g._prepA = null; }); render(); }
function showStepsPick(on){ stepsPick.hidden = !on; renderSteps(); const b = $('#stepsPickBtn'); if (b) b.focus({preventScroll: true}); }
stepsPick.addEventListener('change', e => { const b = e.target.closest('[data-pickstep]'); if (b) setSkip(b.dataset.pickstep, !b.checked); });
$('#ssActs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b || b.disabled) return; const k = curStep;
  if (b.dataset.move) { moveStep(k, +b.dataset.move); return; }
  if (b.dataset.skip) { setSkip(k, !skipped(k)); return; }
  if (b.dataset.remove) { if (rmArm !== k || Date.now() - rmAt < 600) { if (rmArm !== k) { rmArm = k; rmAt = Date.now(); setTimeout(() => { if (rmArm === k) { rmArm = ''; render(); } }, 4000); } render(); return; }
    rmArm = ''; removeStep(k); } });
/* the fields of a step without a chromatogram */
function syncMan(){ const id = curStep.startsWith('man:') ? curStep.slice(4) : '', m = (prep.manual || []).find(x => x.id === id); if (!m) return;
  const L = wfList().filter(x => x.id !== id), sel = $('#man-after'), oh = `<option value="">Before the first column</option>` + L.map(x => `<option value="${esc(x.id)}">After ${esc(stepTitle(x))}</option>`).join('');
  if (sel._h !== oh) { sel._h = oh; sel.innerHTML = oh; }
  const lab = {column: ['Column or resin', 'Binding and equilibration buffer', 'Elution buffer and volume'], batch: ['Resin', 'Binding buffer', 'Elution buffer and volume'], precip: ['Precipitant', 'Resuspended in', 'Conditions'], dialysis: ['Membrane or device', 'Buffer', 'Conditions'], conc: ['Device', 'Buffer', 'Conditions'], other: ['Material', 'Buffer', 'What was done']}[m.kind] || ['Column or resin', 'Buffer', 'Elution'];
  $('#manWashL').hidden = !(m.kind === 'column' || m.kind === 'batch'); $('#manResinT').textContent = lab[0]; $('#manBufT').textContent = lab[1]; $('#manElT').textContent = lab[2]; $('#man-name').placeholder = manDefName(m);
  document.querySelectorAll('#prepPanel [data-man]').forEach(el => { if (el === document.activeElement) return; const v = m[el.dataset.man] ?? (el.dataset.man === 'kind' ? 'column' : ''); if (el.value !== String(v)) el.value = v; }); }
const manEdit = e => { const el = e.target.closest('[data-man]'); if (!el || !curStep.startsWith('man:')) return; const m = (prep.manual || []).find(x => x.id === curStep.slice(4)); if (!m) return;
  m[el.dataset.man] = el.value; if (el.dataset.man === 'after' && el.value === m.id) m.after = ''; render(); };
$('#prepPanel').addEventListener('input', manEdit); $('#prepPanel').addEventListener('change', manEdit);
let gelTarget = null;
function addBtw(rid){ prep.btw = prep.btw || {}; if (!prep.btw[rid]) prep.btw[rid] = {how: 'conc'}; selectStep('btw:' + rid); }
$('#ssGels').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.back) { selectStep(curStep); return; }
  if (b.dataset.btwadd) { addBtw(b.dataset.btwadd); return; }
  if (b.dataset.fillcond) { const card = document.querySelector(`.trace.run[data-id="${b.dataset.fillcond}"]`), d = card && card.querySelector('details.runcond'); if (!d) return; d.open = true;
    const r = runs.find(x => x.id === b.dataset.fillcond), c = r ? runCond(r) : {}, order = ['mBufA', 'mFlow', 'mCol', 'mGrad', 'mBufB'], k = order.find(q => !c[q] || (q === 'mCol' && c.mColAuto));
    const el = (k ? d.querySelector(`[data-k="${k}"]`) : r && !hasTxt(r.path) ? card.querySelector('[data-k="path"]') : null) || d.querySelector('input'); if (el) { el.scrollIntoView({behavior: smooth(), block: 'center'}); setTimeout(() => el.focus(), 250); } return; }
  if (b.dataset.gelopen) { cur = b.dataset.gelopen; syncControls(); render(); return; }
  if (b.dataset.gelfor) { gelTarget = b.dataset.gelfor; $('#gelFile').click(); } });
$('#tl').addEventListener('click', e => { const fo = e.target.closest('[data-cldone], [data-clall]');
  if (fo) { if (fo.dataset.cldone) clDoneOpen = !clDoneOpen; else { clAll = fo.dataset.clall === '1'; clDoneOpen = false; } tlHtml = ''; renderSteps(); return; }
  if (e.target.closest('#stepsPickBtn, #stepsPickDone')) { showStepsPick(stepsPick.hidden); return; }
  if (e.target.closest('[data-addassay]')) { openNewAssay(); return; }
  if (e.target.closest('[data-impassay]')) { $('#assayFile').click(); return; }
  const stg = e.target.closest('[data-addstage]');
  if (stg) { if (!prep.includeCloning) setCloning(true); else selectStep('clone:setup');
    const sel = document.querySelector('[data-cadd]'); if (sel) { sel.scrollIntoView({behavior: smooth(), block: 'center'}); setTimeout(() => sel.focus(), 50); } return; }
  const ad = e.target.closest('[data-addstep]');
  if (e.target.closest('[data-addmenu]')) { addOpen = !addOpen; tlHtml = ''; renderSteps(); if (addOpen) { const f = document.querySelector('.tl-menu button'); if (f) f.focus(); } return; }
  if (ad) { const w = ad.dataset.addstep; addOpen = false; tlHtml = '';
    if (w === 'run') $('#file').click();
    else if (w === 'cleave') { prep.cleave = true; const L = wfList().filter(x => !x.prep), lr = L[L.length - 1]; if (lr && !prep.cleaveAfter) prep.cleaveAfter = lr.id; gels.forEach(g => { g._prepA = null; }); selectStep('cleave'); }
    else if (w === 'conc') { /* after the column you are on, else after the last one */ const L = wfList(), on = curStep.startsWith('run:') ? runs.find(r => r.id === curStep.slice(4)) : null, last = L[L.length - 1], cols = runs.filter(r => r.inWf && !btwOf(r));
      const tgt = on && !btwOf(on) ? on : last && !last.prep && !btwOf(last) ? last : cols[cols.length - 1]; if (tgt) addBtw(tgt.id); else addMan('conc'); }
    else if (w.startsWith('man:')) addMan(w.slice(4));
    else if (w.startsWith('btw:')) addBtw(w.slice(4));
    renderSteps(); return; }
  const b = e.target.closest('[data-step]'); if (b) selectStep(b.dataset.step); });
$('#tl').addEventListener('keydown', e => {
  const curBtn = e.target && e.target.closest && e.target.closest('.tl-i[data-step]');
  if (!curBtn) return;
  const delta = {ArrowDown: 1, ArrowUp: -1, Home: -1e9, End: 1e9}[e.key];
  if (!delta) return;
  const btns = [...$('#tl').querySelectorAll('.tl-i[data-step]')].filter(b => !b.hidden && b.getClientRects().length > 0 && getComputedStyle(b).display !== 'none');
  if (!btns.length) return;
  e.preventDefault(); e.stopPropagation();
  const curIdx = Math.max(0, btns.indexOf(curBtn));
  const nextIdx = delta < -1 ? 0 : delta > 1 ? btns.length - 1 : Math.max(0, Math.min(btns.length - 1, curIdx + delta));
  const nextKey = btns[nextIdx].dataset.step;
  selectStep(nextKey);
  const nb = [...$('#tl').querySelectorAll('.tl-i[data-step]')].find(b => b.dataset.step === nextKey);
  if (nb) nb.focus();
});
$('#undoBtn').addEventListener('click', doUndo); $('#redoBtn').addEventListener('click', doRedo);
window.addEventListener('keydown', e => {
  if (MODE === 'instrument' || MODE === 'trainer' || MODE === 'tutorial') return;
  /* a menu, tick box or slider has no undo of its own, so Ctrl+Z there is the app's; in a text or number box it stays the browser's */
  const ae = document.activeElement, inForm = isFormFocus(ae);
  if (inForm && !ae.matches('select, input[type=checkbox], input[type=radio], input[type=range], input[type=color]')) return;
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 'z' || e.key === 'Z')) {
    if (!undoStack.length) return;
    e.preventDefault();
    doUndo();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && !e.altKey && (/^z$/i.test(e.key) ? e.shiftKey : /^y$/i.test(e.key) && !e.shiftKey)) {
    if (!redoStack.length) return;
    e.preventDefault();
    doRedo();
    return;
  }
  if (inForm) return;
  if (PROJ && wfSel && !e.ctrlKey && !e.metaKey && !e.altKey) {
    if (ae && ae.closest && ae.closest('#tl, #figtabs, #bandTable, #projList, #homeTree, dialog[open]')) return;
    const f = curFig(); if (!f || f.kind !== 'workflow') return;
    const step = e.shiftKey ? 5 : 1, d = {ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step]}[e.key];
    if (!d) return;
    const it = wfItem(wfSel); if (!it) return;
    e.preventDefault();
    const id = wfSel, ox = it.ox, oy = it.oy;
    pushUndo({label: 'panel nudge', now: wfOffNow(id), key: 'nudge:' + id, fn: () => { const curIt = wfItem(id) || it; wfSet(curIt, 'off', {dx: ox, dy: oy}); }});
    wfSet(it, 'off', {dx: ox + d[0], dy: oy + d[1]});
  }
});
/* the between-columns fields edit the pool the current step follows */
function syncBtw(){ const rid = curStep.startsWith('btw:') ? curStep.slice(4) : '', b = (prep.btw || {})[rid] || {}, r = runs.find(x => x.id === rid), u = runVolUnit(r);
  { const p = r ? poolRows(r) : null; $('#btw-vIn').placeholder = p && xUnit(r) !== 'min' && p.vol > 0 ? `auto: ${fmt(p.vol, 1)}` : ''; }
  [['btw-vOut', 'Volume after concentrating'], ['btw-vLoad', 'Loaded on the next step'], ['btw-vKeep', 'Kept back'], ['btw-vIn', 'Volume in']].forEach(([id, t]) => { const q = $('#' + id), l = q && q.closest('label'); if (l && l.firstChild) l.firstChild.textContent = `${t} (${u})`; });
  $('#btw-vOut').placeholder = u === 'µL' ? 'e.g. 50' : 'e.g. 0.25';
  document.querySelectorAll('#prepPanel [data-btw]').forEach(el => { if (el === document.activeElement) return; const v = b[el.dataset.btw] ?? (el.dataset.btw === 'how' ? 'conc' : ''); if (el.value !== String(v)) el.value = v; }); btwCarry(); }
/* what the reading does to the column run before it */
function btwCarry(){ const el = $('#btwCarry'), rid = curStep.startsWith('btw:') ? curStep.slice(4) : '', r = runs.find(x => x.id === rid), p = r ? poolRows(r) : null, u = runVolUnit(r); if (!el) return;
  const nm = r ? shortRunName(r) : 'the run', F = r ? ndFinalOf(r) : [], ms = r ? poolMeas(r) : {}, rawB = (prep.btw || {})[rid], b = rawB || {}, card = r && numOr(r.poolConc, 0) > 0;
  /* the readings loaded for this step, each with its own concentration, and the mean that is used */
  const li = $('#btwNdList'), lh = !F.length ? '' : `<div class="btwnd-r"><b>${ms.nd ? `${fmt(ms.nd.m, 2)}${ms.nd.sd != null ? ` ± ${fmt(ms.nd.sd, 2)}` : ''} mg/mL` : ''}</b><span class="muted">${ms.nd ? (ms.nd.n > 1 ? `mean of ${ms.nd.n} readings` : '1 reading') : (F.length > 1 ? `${F.length} readings` : '1 reading')}</span></div>`
    + F.map(s => (c => `<div class="btwnd-r"><span>${esc(s.name || 'Reading')}</span><span class="muted">${c.v != null ? `${fmt(c.v, 2)} mg/mL` : ''}${s.r280 != null ? `, 260/280 ${fmt(s.r280, 2)}` : ''}</span><button type="button" class="btwnd-x" data-btwndx="${esc(s.id)}" aria-label="Remove ${esc(s.name || 'reading')}" title="Remove this reading">×</button></div>`)(ndConc(s))).join('');
  if (li._h !== lh) { li._h = lh; li.innerHTML = lh; }
  $('#btwNdAdd').textContent = F.length ? 'Load another NanoDrop export' : 'Load NanoDrop export'; $('#btwNdAdd').classList.toggle('primary', !F.length);
  const tb = $('#btwTypeBox'), srch = !!($('#panelSearch') && $('#panelSearch').value.trim()); tb.hidden = F.length > 0;
  { const bm = $('#btwMore'), nd = (hasTxt(b.how) && b.how !== 'conc') || hasTxt(b.device) || hasTxt(b.mwco) || hasTxt(b.vIn) || hasTxt(b.note);
    if (bm) { if (bm._prep !== prep || bm._proj !== PROJ || bm._k !== rid || bm._b !== rawB) { bm._prep = prep; bm._proj = PROJ; bm._k = rid; bm._b = rawB; bm._nd = nd; if (!srch) bm.open = nd; } else { if (nd && !bm._nd) bm.open = true; bm._nd = nd; } } }
  el.textContent = !r ? '' : card ? `${stepTitle(r)} has a reading typed on its run card, which is used instead.`
    : !p ? `Pool the fractions on ${stepTitle(r)} first.`
    : p.measured && p.src === 'btw' ? `${sig2(p.mg)} mg (${fmt(p.conc, 2)} mg/mL × ${fmtAuto(numOr(b.vOut, p.measVol))} ${u})${p.mgArea > 0 ? `. The UV area of ${stepTitle(r)} estimated ${sig2(p.mgArea)} mg` : ''}.`
    : ms.c > 0 ? `Enter the volume after concentrating to get the mg (the pool was ${fmt(p.vol, 1)} ${xUnit(r)}).` : `After ${stepTitle(r)}.`;
  /* the split between the next step and what was kept back */
  const sp = btwSplit(b), se = $('#btwSplit'), sm = r ? (btwMg(r) || {}).mg : null;
  se.textContent = sp.bad === 'over' ? `Loaded plus kept back is ${fmtAuto((sp.vl || 0) + (sp.vk || 0))} ${u}, more than the ${fmtAuto(sp.vo)} ${u} after concentrating. Until that is fixed, all of it counts as loaded on the next step.`
    : sp.bad === 'novol' ? 'Enter the volume after concentrating too. Until then, all of it counts as loaded on the next step.' : sp.bad === 'zero' ? `A load of 0 ${u} leaves no amount to count the next step’s yield from. Until that is fixed, all of it counts as loaded on the next step.` : sp.bad === 'neg' ? 'A volume can’t be below 0. Until that is fixed, all of it counts as loaded on the next step.'
    : sp.set && sm > 0 ? `${sig2(sm*sp.f)} mg (${fmtAuto(sp.vl)} of ${fmtAuto(sp.vo)} ${u}) went on to the next step${sp.vk > 0 ? `, ${fmtAuto(sp.vk)} ${u} kept back` : ''}.` : '';
  { const sb = $('#btwSplitBox'), snd = numOr(b.vLoad, null) != null || numOr(b.vKeep, null) != null || hasTxt(b.keepAs);
    if (sb) { if (sb._prep !== prep || sb._proj !== PROJ || sb._k !== rid || sb._b !== rawB) { sb._prep = prep; sb._proj = PROJ; sb._k = rid; sb._b = rawB; sb._nd = snd; if (!srch) sb.open = snd; } else { if (snd && !sb._nd) sb.open = true; sb._nd = snd; } } }
  se.hidden = !se.textContent; se.classList.toggle('warnc', !!sp.bad); }
/* a NanoDrop export loaded on the Concentrated step: every protein reading in it is the concentrated sample of the column before */
$('#btwNdAdd').addEventListener('click', () => $('#btwNdFile').click());
$('#btwNdFile').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f || !curStep.startsWith('btw:')) return; const rid = curStep.slice(4), r = runs.find(x => x.id === rid);
  if (/^image\/|\.pdf$/i.test(f.type || '') || /\.(png|jpe?g|gif|tiff?|bmp|heic|pdf)$/i.test(f.name)) { toast('That is a picture of the readings. On the NanoDrop, export the measurements as a .csv or .tsv file and load that'); return; }
  const list = parseNanoDrop(decode(await f.arrayBuffer()), f.name); if (!list.some(s => s.kind !== 'nucleic')) { toast(list.length ? `${f.name} has only nucleic acid readings` : `No readings found in ${f.name}`); return; }
  prep.btw = prep.btw || {}; { const ob = prep.btw[rid] || (prep.btw[rid] = {how: 'conc'}); if (ob.how === undefined) ob.how = 'conc'; delete ob.conc; }
  if (r) { if (numOr(r.poolFinalVol, 0) > 0 && !(numOr(prep.btw[rid].vOut, 0) > 0)) prep.btw[rid].vOut = xUnit(r) === 'µL' ? String(+(numOr(r.poolFinalVol, 0)*1000).toPrecision(12)) : r.poolFinalVol; delete r.poolConc; delete r.poolFinalVol; }
  addNanoDrop(list, f.name, rid); syncBtw(); renderList(); render(); if (!(numOr(prep.btw[rid].vOut, 0) > 0)) $('#btw-vOut').focus(); });
$('#btwNdList').addEventListener('click', e => { const b = e.target.closest('[data-btwndx]'); if (!b) return; ndSamples = ndSamples.filter(x => x.id !== b.dataset.btwndx); $('#ndList')._n = -1; renderND(); btwCarry(); renderList(); render(); });
const btwEdit = e => { const el = e.target.closest('[data-btw]'); if (!el || !curStep.startsWith('btw:')) return; const rid = curStep.slice(4); prep.btw = prep.btw || {};
  { const ob = prep.btw[rid] || (prep.btw[rid] = {how: 'conc'}); if (ob.how === undefined) ob.how = 'conc'; ob[el.dataset.btw] = el.value; } const r = runs.find(x => x.id === rid);
  /* one reading per pool: a value typed here replaces one left on the run card */
  if (r && ['conc', 'vOut'].includes(el.dataset.btw) && (r.poolConc != null || r.poolFinalVol != null)) { if (r.poolConc != null && prep.btw[rid].conc === '' && el.dataset.btw !== 'conc') prep.btw[rid].conc = r.poolConc; delete r.poolConc; delete r.poolFinalVol; }
  btwCarry(); render(); if (e.type === 'change' && ['conc', 'vOut', 'vLoad', 'vKeep'].includes(el.dataset.btw)) setTimeout(() => { renderList(); render(); }, 0); };
$('#prepPanel').addEventListener('input', btwEdit); $('#prepPanel').addEventListener('change', btwEdit);
const metaSet = (k, f, v) => { const all = prep.stepMeta = prep.stepMeta || {}; all[k] = Object.assign({}, all[k], {[f]: v}); };
$('#ssDate').addEventListener('change', e => { metaSet(curStep, 'date', e.target.value); render(); });
$('#ssNotes').addEventListener('input', e => { metaSet(curStep, 'notes', e.target.value); queueSave(); });
function selectStep(k){
  if (k === 'cleave' && !prep.cleave) { prep.cleave = true; gels.forEach(g => { g._prepA = null; }); }
  if (k !== curStep) rmArm = '';
  if (k !== curStep) clPickTpl = false;
  if (k !== curStep) $('#ssQuick')._all = false;
  if (k.startsWith('cal:')) { const pn = $('#secPanel'); if (pn) { pn.classList.remove('collapsed'); const h = pn.querySelector(':scope > h2'); if (h) h.setAttribute('aria-expanded', 'true'); } }
  curStep = k; prep.on = true; if (k.startsWith('assay:')) activeAssayId = k.slice(6);
  cur = k === 'hplc' ? 'overlay' : (k.startsWith('cal:') || k.startsWith('assay:')) ? k : k.startsWith('btw:') ? 'conc:' + k.slice(4) : k.startsWith('run:') ? k.slice(4) : k.startsWith('man:') ? 'step:' + k.slice(4) : k === 'final' || k === 'figure' ? (k === 'figure' && opt.qcPassport && runs.some(r => r && r.inWf && !r.isStd) ? 'passport' : 'workflow') : 'step:' + k;
  if (!figures().some(f => f.id === cur)) cur = k.startsWith('run:') || k.startsWith('btw:') ? k.slice(4) : k === 'final' && figures().some(f => f.id === 'step:final') ? 'step:final' : 'step:construct';
  marking = null; tagMode = ''; syncControls(); renderList(); render();
  const p = $('#panel'); if (p && p.scrollTo) p.scrollTo({top: 0, behavior: smooth()});
  const li = document.querySelector('#tl li.cur'); if (li && li.scrollIntoView) li.scrollIntoView({block: 'nearest'});
}
/* a step's own figure: its panel and gel */
function buildStepFig(k){
  if (k.startsWith('clone:') || k === 'clone') {
    const id = k.startsWith('clone:') ? k.slice(6) : '';
    const stg = CL().stages.find(x => x.id === id);
    if (stg && stg.kind === 'gel' && stg.gel && stg.gel.figGenerated) return buildAgaroseGelSVG(stg);
    return buildCloneTrackerSVG(k);
  }
  const fs = fontSize(), W = Math.max(numOr(opt.w, 3.5), 3.4)*72, base = {layout: 'row', W, chromH: numOr(opt.wfH, 2.2)*72, titles: true, letters: false, showGels: true, connectors: opt.connectors, arrows: true, gelMaxH: numOr(opt.wfGelH, 1.8)*72, bandH: fs*5};
  if (isManId(k)) { const m = manSteps().find(x => x.id === k); return composeRuns([manObj(m)], base); }
  return composeRuns([prepObjFor(k)], base);
}
function buildQcPassportFooterSVG(data, cfg){
  const uNd = (data && Array.isArray(data.unlinkedNd)) ? data.unlinkedNd : [];
  const uGel = (data && Array.isArray(data.unlinkedGelLanes)) ? data.unlinkedGelLanes : [];
  if (!uNd.length && !uGel.length) return null;
  const {x, y, w, fs, aw, isGray, wrapTxt} = cfg, ff = fs*0.74, lh = ff*1.38, lines = [];
  if (uNd.length) {
    const ndTxt = 'Unlinked NanoDrop: ' + uNd.map(s => (s.name || s.id) + (s.a280 != null ? ` (A280 ${fmt(s.a280, 2)})` : s.conc != null ? ` (${fmt(s.conc, 2)} ${s.unit || 'mg/mL'})` : '')).join(', ');
    wrapTxt(ndTxt, w - 16, ff).forEach(ln => lines.push(ln));
  }
  if (uGel.length) {
    const gelTxt = 'Unlinked gel lanes: ' + uGel.map(l => (l.gelName ? l.gelName + ' ' : '') + 'lane ' + (l.label || ('#' + (l.laneIndex + 1)))).join(', ');
    wrapTxt(gelTxt, w - 16, ff).forEach(ln => lines.push(ln));
  }
  const footH = fs*2.35 + Math.max(0, lines.length - 1)*lh + fs*0.72;
  const fill = isGray ? '#f3f3f3' : '#fffbeb', stroke = isGray ? '#737373' : '#d97706', hdrCol = isGray ? '#222222' : '#92400e';
  const out = [`<g id="qcPassportUnlinkedFooter" class="passport-unlinked-footer">`];
  out.push(`<rect class="passport-footer-bg" x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(footH)}" rx="4" fill="${fill}" stroke="${stroke}" stroke-dasharray="4 2" stroke-width="${r2(Math.max(0.6, aw))}"/>`);
  out.push(`<text x="${r2(x + 8)}" y="${r2(y + fs*1.18)}" font-size="${r2(fs*0.82)}" font-weight="bold" fill="${hdrCol}">Unlinked evidence (${uNd.length + uGel.length})</text>`);
  lines.forEach((ln, idx) => { out.push(`<text x="${r2(x + 8)}" y="${r2(y + fs*2.3 + idx*lh)}" font-size="${r2(ff)}" fill="#334155">${esc(ln)}</text>`); });
  out.push(`</g>`);
  return {svg: out.join(''), h: footH};
}

$('#optReset').addEventListener('click', () => { const keep = {known: opt.known, secCals: opt.secCals, ovSecCal: opt.ovSecCal};
  if (Array.isArray(opt.myQuick)) keep.myQuick = opt.myQuick; if (Array.isArray(opt.myQuickDel)) keep.myQuickDel = opt.myQuickDel;
  /* the protein and its tag are data, not settings: they survive a reset */
  ['pdbCode', 'protSeq', 'protSrc', 'tagSeq', 'tagPos', 'tagPreset', 'protKda', 'tagKda', 'eps', 'extinction', 'epsMode', 'cysOx', 'secMono', 'targetName', 'taggedName', 'uiTheme', 'tidy13', 'tidy14', 'tidy15', 'tidy16'].forEach(k => { keep[k] = opt[k]; }); Object.keys(opt).forEach(k => delete opt[k]); Object.assign(opt, JSON.parse(JSON.stringify(DEF)), keep);
  applyUiTheme(); saveOpt(); syncControls(); renderKnown(); render(); toast('Settings restored to the defaults'); });

