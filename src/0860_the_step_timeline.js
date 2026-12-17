/* ---------- the step timeline ---------- */
function prepObjFor(k){
  if (k === 'cleave') { if (!prep.cleave) prep.cleave = true; return cleaveStep(); }
  const s = prepSteps().find(o => o.id === k); if (s) return s;
  const o = prepObj[k] || (prepObj[k] = {id: k, prep: k, gelOff: {}, fracs: [], integ: []}); prep.offs = prep.offs || {}; o.gelOff = prep.offs[k] || (prep.offs[k] = {});
  const tt = hasTxt((prep.titles || {})[k]) ? prep.titles[k].trim() : PREP_NAME[k];
  return Object.assign(o, {name: tt, stepName: tt, inWf: true, shade: '', note: '', wfW: 1, gelZ: 1});
}
const stepMeta = k => (prep.stepMeta = prep.stepMeta || {})[k] || {};
/* what a run still needs for the methods text */
function bufMismatch(r, c){ if (!c.mBufA || !c.mBufB || isSec(r)) return '';
  const parse = t => { const o = {}; String(t).replace(/(\d+(?:\.\d+)?)\s*(mM|M|%)\s+([A-Za-z][\w-]*)/g, (_, v, u, n) => { o[n.toLowerCase()] = (+v)*(u === 'M' ? 1000 : 1); }); return o; };
  const a = parse(c.mBufA), b = parse(c.mBufB), st = guessStep(r) || '', elu = /exchange/i.test(st) ? ['nacl', 'kcl'] : ['imidazole'];
  const bad = Object.keys(a).filter(k => k in b && !elu.includes(k) && Math.abs(a[k] - b[k]) > 1e-9 && k !== 'glycerol');
  return bad.length ? bad.map(k => `${k === 'nacl' ? 'NaCl' : k === 'kcl' ? 'KCl' : k} (A ${a[k]}, B ${b[k]} mM)`).join(', ') : ''; }
function runNeeds(r){ const c = runCond(r), n = [], pr = poolRows(r); if (!hasTxt(r.path) && !(pr && pr.measured)) n.push('UV path for mg'); if (!c.mCol) n.push('column'); if (!c.mBufA) n.push('buffer'); if (!c.mFlow) n.push('flow rate'); if (!isSec(r) && !c.mGrad && !c.mBufB) n.push('elution'); { const bm = bufMismatch(r, c); if (bm) n.push(`buffer B check: ${bm}`); } return n; }
let gapMemo = {k: '', n: 0};
function methodGaps(){ const t = methodsText(); if (gapMemo.k !== t) gapMemo = {k: t, n: (t.match(/\[[^\]]*(not entered|check)[^\]]*\]/g) || []).length}; return gapMemo.n; }
/* each gap named by what is missing, or by its paragraph when the bracket only says "not entered" */
function methodGapNames(t){ return [...new Set(t.split(/\n\n/).flatMap(par => (par.match(/\[[^\]]*(not entered|check)[^\]]*\]/g) || []).map(g => { const w = g.slice(1, -1).replace(/\s*not entered\s*/i, '').trim(); if (/^assumed,\s*check$/i.test(w)) return 'UV path'; return w || (par.match(/^([^:(]+)/) || ['', 'a step'])[1].trim(); })))]; }
function stepList(){
  const v = k => hasTxt(prep[k]), m = k => stepMeta(k), L = [];
  const cm = cleanSeq(opt.protSeq) || prep.gb ? constructModel() : null;
  clSteps().forEach(x => L.push(x));
  L.push({k: 'construct', g: 'Upstream', t: 'Construct', done: !!cm, s: cm ? `${cm.tn}, ${fmt(cm.mTag, 1)} kDa` : 'Protein sequence or GenBank file'});
  const trDone = ['trPlasmid', 'trMethod', 'trSel', 'trCol', 'trStock'].some(v) || !!m('transform').date;
  const trSt = prep.includeCloning ? CL().stages.find(x => x.kind === 'transfer' && !x.skip) : null, trFl = trSt ? clFlags(trSt)[0] || '' : '';
  L.push({k: 'transform', t: /glycerol/i.test(prep.trMethod || '') ? 'Glycerol stock' : 'Transformation', done: trDone && !trFl, warn: trFl, s: trFl || [prep.strain, prep.trSel].map(x => String(x || '').trim()).filter(Boolean).join(', ') || 'Strain and selection, or a glycerol stock'});
  const ex = EXPR_KEYS.some(v) || gels.some(g => lanesFor(g, 'expr').length), el = prepLines('expr').map(x => typeof x === 'string' ? x : x.t);
  /* with cloning on, the clone that went into expression has to be named (#1433): a selected clone at Transformation, or a completed Transfer to expression */
  const exNeed = ex && prep.includeCloning && !selClone() && !CL().stages.some(st => st.kind === 'transfer' && !st.skip && st.at.some(a => CL_OK(a.st))) ? 'Connect the clone used for expression: select it at Transformation, or mark the transfer to expression done there' : '';
  L.push({k: 'expr', t: 'Expression', done: ex && !exNeed, warn: exNeed, s: exNeed || (ex ? el.slice(0, 2).join(', ').replace(/ /g, ' ') : 'Starter, induction, harvest, expression gel')});
  const ly = LYS_KEYS.some(v) || gels.some(g => lanesFor(g, 'lysis').length);
  L.push({k: 'lysis', t: 'Lysis', done: ly, s: ly ? [prep.lysMethod, numOr(prep.lysVol, 0) > 0 ? `${fmtAuto(+prep.lysVol)} mL lysate` : ''].filter(Boolean).join(', ') : 'Method, buffer, additives, clarification'});
  const wf = wfList(), rows = runs.length ? sumRows() : [], odd = r => { const x = rows.find(q => q.r === r); return x && (x.yld > 100 || x.stepY > 105) ? fmt(Math.max(x.yld > 100 ? x.yld : 0, x.stepY || 0), 0) : ''; };
  let first = true;
  wf.forEach(r => { if (r.prep === 'manual') { const mm = r.man, a = manMg(mm), any = ['resin', 'buffer', 'wash', 'elution', 'vol', 'conc', 'note'].some(q => String(mm[q] || '').trim());
      const need = (mm.kind === 'column' || mm.kind === 'batch') && !String(mm.resin || '').trim() && any ? 'Needs the column or resin' : '';
      L.push({k: 'man:' + mm.id, g: first ? 'Purification' : '', t: r.name, done: any && !need, warn: need, s: need || [String(mm.resin || '').trim(), a != null ? `${sig2(a)} mg` : ''].filter(Boolean).join(', ') || MAN_KINDS[mm.kind] || 'Details'}); first = false; return; }
    if (r.prep === 'cleave') { const q = cleaveQuant(), pr = cleaveProtease(); L.push({k: 'cleave', g: first ? 'Purification' : '', t: stepTitle(r), done: !!(hasTxt(prep.protease) || hasTxt(prep.dialBuffer) || q || m('cleave').date), s: [pr, q ? `≈${fmt(q.pct, 0)}% cleaved` : ''].filter(Boolean).join(', ') || 'Protease, dialysis, cleavage gel'}); first = false; return; }
    const p = poolRows(r), pl = poolLabel(r), mg = p && p.mg > 0 ? `${sig2(p.mg)} mg` : '', pooled = !!String(r.shade || '').trim(), nd = pooled ? runNeeds(r) : [], o = odd(r);
    const warn = !pooled ? '' : [o ? `Step yield ${o}%, check the UV path` : '', nd.length ? `${o ? 'needs' : 'Needs'} ${nd.join(', ')}` : ''].filter(Boolean).join(', ');
    L.push({k: 'run:' + r.id, g: first ? 'Purification' : '', t: stepTitle(r), done: pooled, warn, s: warn || (pl ? [pl, mg].filter(Boolean).join(', ') : 'Set the pooled fractions'), run: r}); first = false;
    const b = btwOf(r); if (b) { const kp = btwMg(r); L.push({k: 'btw:' + r.id, t: ncObj(r).name, done: !!kp,
      s: (ms => [ms.c != null && (ms.src === 'btw' || ms.nd) ? `Conc. ${fmt(ms.c, 2)} mg/mL` : '', numOr(b.vOut, null) != null ? `Vol. ${fmtAuto(+b.vOut)} ${runVolUnit(r)}` : '', kp ? `Total ${sig2(kp.mg)} mg` : ''].filter(Boolean).join(', '))(poolMeas(r)) || 'NanoDrop export and volume'}); } });
  L.push({k: 'add', g: first ? 'Purification' : '', add: true, t: '', s: ''});
  /* activity assays are a branch of their own after the purification, not part of a column's step */
  { const as = assays.filter(Boolean); as.forEach((a, i) => { const lr = (a.mode === 'fractions' || a.mode === 'steps') && a.runId ? runs.find(r => r.id === a.runId) : null, md = a.mode || 'steps';
      L.push({k: 'assay:' + a.id, g: i ? '' : 'Enzyme activity', t: a.name || 'Activity assay', done: !!(a.entries && a.entries.length), s: md === 'standard' ? 'Standard curve' : `${md[0].toUpperCase() + md.slice(1)} plot${lr ? `, ${stepTitle(lr)}` : ''}`}); });
    if (!as.length) L.push({k: 'addassay', g: 'Enzyme activity', add: 'assay', t: '', s: ''}); }
  const ys = finalYields(), y = ys[0] || finalYield(), fin = FIN_KEYS.some(v) || ndSamples.some(n => n.stage === 'final') || !!m('final').date;
  const fw = !fin || !y ? '' : y.meas && y.loaded && y.mg != null && y.mg > y.loaded.mg*1.05 ? `${sig2(y.mg)} mg is more than was loaded, check` : y.purTyped ? 'Purity typed, add a gel of the last pool' : '';
  { let anaFirst = true; const anaG = () => anaFirst ? (anaFirst = false, 'Analysis') : '';
    const nt = traces.filter(t => !t.ex).length; if (nt) L.push({k: 'hplc', g: anaG(), t: 'HPLC traces', done: true, s: `${nt} trace${nt === 1 ? '' : 's'}, drawn as an overlay`});
    secCals().forEach(c => { const ft = secFit(c); if (ft && ft.mw) L.push({k: 'cal:' + c.id, g: anaG(), t: 'SEC calibration: ' + c.name, done: true, s: `${ft.n} standards, R² = ${fmt(ft.r2, 4)}`}); }); }
  L.push({k: 'final', g: 'Results', t: 'Final sample', done: fin, warn: fw, s: fw ? fw : fin && y ? `${y.mg !== null ? sig2(y.mg) + ' mg' : 'unknown yield'}${y.perL != null ? `, ${sig2(y.perL)} mg per L` : ''}${y.meas ? '' : ', from the last pool'}` : ys.length > 1 ? `Latest pools: ${ys.map(q => `${q.poolMg != null ? sig2(q.poolMg) + ' mg' : 'unknown yield'} (${stepTitle(q.fin.r)})`).join(', ')}` : y ? `Latest pool: ${y.poolMg != null ? sig2(y.poolMg) + ' mg' : 'unknown yield'} after ${stepTitle(y.fin.r)}` : 'Concentration, storage, quality checks'});
  const hasWf = figures().some(f => f.kind === 'workflow'), gaps = hasWf ? methodGaps() : 0, gn = gaps ? methodGapNames(gapMemo.k) : [], trc = hasWf ? wfTruncTitles() : [];
  const trWarn = trc.length ? `${trc.length} panel title${trc.length === 1 ? '' : 's'} cut off` : '';
  /* name what is missing, at most four on the row so it stays short; the full list is in the tooltip */
  L.push({k: 'figure', t: 'Figure and methods', done: hasWf && !gaps && !trWarn, warn: trWarn, gn: gn.length ? `Missing: ${gn.length > 4 ? `${gn.slice(0, 3).join(', ')} and ${gn.length - 3} more` : gn.join(', ')}` : '', gt: [trWarn, gn.length ? `Still to fill in: ${gn.join(', ')}` : ''].filter(Boolean).join(' · '), s: gaps ? `${gaps} detail${gaps === 1 ? '' : 's'} still needed for Methods text${trWarn ? ` (${trWarn})` : ''}` : trWarn || (hasWf ? 'Workflow figure, summary, methods text' : 'Builds after you add a purification step.')});
  L.forEach(x => { if (SKIPPABLE.includes(x.k) && skipped(x.k)) Object.assign(x, {done: false, warn: '', skip: true, s: 'Skipped, left out of the figure and methods'}); });
  return L;
}
const STEP_LANE = k => k === 'expr' || k === 'lysis' || k === 'cleave' ? k : k.startsWith('run:') || k.startsWith('man:') ? k.slice(4) : null;
const STEP_WHAT = {construct: 'Paste the protein sequence, or load the plasmid\'s GenBank file to draw the construct.',
  clone: 'Record each attempt as you go. A failed attempt stays in the record, and a stage can be skipped or repeated.',
  transform: 'Plasmid, strain and selection, or the glycerol stock you started from.',
  expr: 'Starter culture, induction and harvest. An expression gel (U, I, S, P) is optional.',
  lysis: 'Lysis method, buffer, additives and clarification.',
  cleave: 'Protease and dialysis. A gel with −Ulp1 and +Ulp1 lanes gives the share cleaved.',
  run: 'Pool the fractions, then check Run conditions.',
  man: 'A step with no chromatogram, such as a gravity column, a precipitation or a dialysis.',
  btw: 'Load the NanoDrop export and enter the volume after concentrating.',
  hplc: 'Plain time and signal files, such as an analytical HPLC export, drawn together as an overlay. They are not purification runs, so they have no fractions or pools.',
  cal: 'Standard elution volumes, V₀/Vₜ and linear log(MW) calibration fit.',
  assay: 'Activity, kinetics or a condition profile of the enzyme. To compare the fractions of one column, pick Fractions and that run.',
  final: 'Concentration, volume, storage and quality checks.',
  figure: 'The workflow figure, summary table and methods text.'};
let tlHtml = '';
const stepsPick = $('#stepsPick');
/* Folding the cloning stages (#1436). Folded, the Cloning group shows its workflow row, the stage being worked on, the next
   stage not yet done, any stage with a flag, and one row standing for the finished and skipped ones. clAll shows every stage.
   Both are view state for this visit only: nothing is saved, and the step list (stepList) itself is never changed. */
let clAll = false, clDoneOpen = false;
function clFoldPlan(L, key){ const subs = L.filter(s => s.sub && s.k.startsWith('clone:')); if (subs.length <= 3) return null;
  const c = CL(), st = k => c.stages.find(x => 'clone:' + x.id === k), fin = s => s.done || !!(st(s.k) || {}).skip;
  const ci = subs.findIndex(s => s.k === key), next = subs.find((s, i) => i > ci && !fin(s)) || (ci >= 0 ? null : subs.find(s => !fin(s)));
  const done = subs.filter(fin), show = new Set([key, next && next.k, ...subs.filter(s => s.warn).map(s => s.k), ...(clDoneOpen ? done.map(s => s.k) : [])]);
  return {all: subs.length, done: done.length, last: subs[subs.length - 1].k, hide: clAll ? new Set() : new Set(subs.filter(s => !show.has(s.k)).map(s => s.k))}; }
let addOpen = false;
const ADD_OPTS = () => [['run', 'Column run with a chromatogram', 'Load an ÄKTA or HPLC export'], ['man:column', 'Column without a chromatogram', 'A gravity or spin column, or a run with no export'],
  ['man:batch', 'Batch binding', 'Resin mixed with the sample, then washed and eluted'], prep.cleave ? null : ['cleave', 'Dialysis and protease cleavage', 'Ulp1, TEV, 3C and others'],
  ['conc', 'Concentrate and NanoDrop', 'Spin concentrator, then the NanoDrop reading'], ['man:precip', 'Precipitation', 'For example an ammonium sulfate cut'],
  ['man:dialysis', 'Dialysis or buffer exchange', 'Without a protease'], ['man:other', 'Other step', 'Anything else, described in words']].filter(Boolean);
function addRowHtml(){ /* ADD_OPTS() starts with ['run', 'Column run with a chromatogram'] plus bench purification steps */
  const btn = `<div class="tl-add"><button type="button" class="btn${addOpen ? ' quiet' : wfList().length ? '' : ' primary'}" data-addmenu="1" aria-expanded="${addOpen}">${addOpen ? 'Cancel' : 'Add run'}</button></div>`;
  return btn + (addOpen ? `<div class="tl-menu" role="group" aria-label="Kind of step"><p class="tl-tip">Tip: you can also drag and drop ÄKTA, HPLC, NanoDrop or gel files anywhere on the page.</p>${ADD_OPTS().map(([k, t, d]) => `<button type="button" data-addstep="${k}"><b>${esc(t)}</b><span>${esc(d)}</span></button>`).join('')}</div>` : ''); }
/* a new step without a chromatogram goes after the last step */
function pushMan(kind){ const L = wfList(), last = L[L.length - 1], id = nextUid('m');
  prep.manual = (prep.manual || []).concat([{id, kind, name: '', after: last ? last.id : ''}]); gels.forEach(g => { g._prepA = null; }); return id; }
function addMan(kind){ selectStep('man:' + pushMan(kind)); }
function renderSteps(){
  if (!PROJ) return; const L = stepList(), key = curStep, fp = clFoldPlan(L, key), act = L.filter(s => !s.add), sp = $('#stepsProg');
  const nSkip = SKIPPABLE.filter(skipped).length, pkOpen = !stepsPick.hidden;
  stepsPick.querySelectorAll('[data-pickstep]').forEach(b => { const off = skipped(b.dataset.pickstep); b.checked = !off; b.parentElement.querySelector('.sp-st').textContent = off ? 'Skipped' : 'Included'; });
  if (sp) sp.textContent = `${act.filter(s => s.done && !s.warn).length} of ${act.length} steps done`;
  const fold = s => !fp ? '' : s.k === 'clone:setup' && !clAll && fp.done ? `<li class="tl-fold"><button type="button" data-cldone="1" aria-expanded="${clDoneOpen}">${clDoneOpen ? 'Hide' : 'Show'} ${fp.done} done</button></li>`
    : s.k === fp.last ? `<li class="tl-fold"><button type="button" data-clall="${clAll ? 0 : 1}">${clAll ? 'Fold stages' : `Show all stages (${fp.all})`}</button></li>` : '';
  const h = L.map(s => fp && fp.hide.has(s.k) ? fold(s) : (s.g ? `<li class="tl-head"><p class="tl-h"><span>${esc(s.g)}</span>${s.g === 'Upstream' ? `<button type="button" class="linkbtn steps-pick-btn" id="stepsPickBtn" aria-controls="stepsPick" aria-expanded="${pkOpen}" title="Choose which upstream steps are in the figure and methods">Choose steps${nSkip ? ` (${nSkip} skipped)` : ''}</button>` : ''}${s.g === 'Upstream' || s.g === 'Cloning' ? `<button type="button" class="tl-stage-add" data-addstage="1" title="Add a biological stage" aria-label="Add a biological stage">+</button>` : ''}${s.g === 'Enzyme activity' ? '<button type="button" class="linkbtn steps-pick-btn" data-addassay="1">Add activity assay</button><button type="button" class="linkbtn steps-pick-btn" data-impassay="1" title="Import plate-reader or cuvette activity CSV/TSV" aria-label="Import activity CSV/TSV">Import</button>' : ''}</p>${s.g === 'Upstream' ? '<div data-pickslot></div>' : ''}</li>` : '') + (s.add ? (s.add === 'assay' ? '' : `<li class="tl-addrow">${addRowHtml()}</li>`) : `<li class="${s.done ? 'done' : ''}${s.warn ? ' warn' : ''}${s.sub ? ' sub' : ''}${s.skip ? ' skip' : ''}${s.k === key ? ' cur' : ''}"><button type="button" class="tl-i" data-step="${esc(s.k)}"${s.k === key ? ' aria-current="step"' : ''}${s.gt || s.s ? ` title="${esc(s.gt || s.s)}"` : ''}>
    <span class="mk" aria-hidden="true">${s.warn ? '!' : s.done ? '✓' : ''}</span><span class="tt">${esc(s.t)}</span><span class="td">${esc(stepMeta(s.k).date ? fmtWhen(new Date(stepMeta(s.k).date + 'T12:00').getTime()) : '')}</span><span class="ts">${esc(s.s || '')}</span>${s.gn ? `<span class="tg">${esc(s.gn)}</span>` : ''}</button></li>`) + fold(s)).join('');
  /* the menu is one lasting element, put back under the Upstream heading after each redraw with its focus kept */
  if (h !== tlHtml) { const a = document.activeElement, f = a && (stepsPick.contains(a) || a.id === 'stepsPickBtn') ? a : null; tlHtml = h; $('#tl').innerHTML = h;
    const slot = $('#tl [data-pickslot]'); if (slot) slot.append(stepsPick); if (f) { const t = f.id === 'stepsPickBtn' ? $('#stepsPickBtn') : f; if (t) t.focus({preventScroll: true}); } }
  renderStepSheet(L);
}
function renderStepSheet(L){
  const k = curStep, s = (L || stepList()).find(x => x.k === k) || {t: ''}, kind = k.includes(':') ? k.split(':')[0] : k, f = curFig(), onGel = f && f.kind === 'gel';
  const clStg = kind === 'clone' && k.startsWith('clone:') ? CL().stages.find(x => 'clone:' + x.id === k) : null;
  $('#ssTitle').textContent = onGel ? `Gel: ${f.gel.name}` : s.t;
  $('#ssWhat').textContent = onGel ? 'Select lane labels in the sidebar and check the ladder. The lanes appear under their step in the figure.' : (clStg && CL_KIND[clStg.kind].what) || (STEP_WHAT[kind] || '') + '';
  const di = $('#ssDate'), ni = $('#ssNotes'), mm = stepMeta(k); di.parentNode.hidden = k === 'figure' || kind === 'cal' || kind === 'assay' || onGel; ni.parentNode.hidden = k === 'figure' || kind === 'cal' || kind === 'assay' || onGel;
  if (di !== document.activeElement) di.value = mm.date || ''; if (ni !== document.activeElement) ni.value = mm.notes || '';
  const lane = STEP_LANE(k), gl = lane ? gels.filter(g => lanesFor(g, lane).length) : [], rid = kind === 'run' ? k.slice(4) : '', rr = rid && runs.find(r => r.id === rid);
  const gh = onGel ? `<button type="button" class="btn" data-back="1">Back to ${esc(s.t)}</button>` : (lane ? gl.map(g => `<button type="button" class="gchip" data-gelopen="${g.id}" title="Edit lanes and ladder">${esc(g.name)}</button>`).join('') + `<button type="button" class="btn${gl.length ? ' quiet' : ''}" data-gelfor="${esc(lane)}">${gl.length ? 'Add another gel' : 'Add gel image'}</button>` : '')
    + (rr && String(rr.shade || '').trim() && runNeeds(rr).length ? `<button type="button" class="btn" data-fillcond="${esc(rid)}">Fill run conditions</button>` : '')
    + '';
  const ge = $('#ssGels'); if (ge._h !== gh) { ge._h = gh; ge.innerHTML = gh; } ge.hidden = !gh;
  /* move, remove or skip the step */
  const L2 = wfList(), it = kind === 'run' ? rr : kind === 'man' ? L2.find(x => x.id === k.slice(4)) : null, wi = it ? L2.indexOf(it) : -1;
  const wcol = runs.filter(r => r.inWf), bi = kind === 'btw' ? wcol.findIndex(r => r.id === k.slice(4)) : -1;
  const canMove = (it && (kind === 'man' || !it.prep)) || bi >= 0, up = kind === 'btw' ? bi > 0 : canMove && (kind === 'man' ? wi > 0 : wcol.indexOf(rr) > 0), dn = kind === 'btw' ? bi >= 0 && bi < wcol.length - 1 : canMove && (kind === 'man' ? wi < L2.length - 1 : wcol.indexOf(rr) < wcol.length - 1);
  const rmT = {run: 'Remove this column', man: 'Remove this step', cleave: 'Remove cleavage', btw: 'Remove this step'}[kind];
  const ah = onGel ? '' : (canMove ? `<button type="button" class="btn" data-move="-1"${up ? '' : ' disabled'}>Move up</button><button type="button" class="btn" data-move="1"${dn ? '' : ' disabled'}>Move down</button>` : '')
    + (SKIPPABLE.includes(kind) ? `<span class="sp"></span><button type="button" class="btn quiet" data-skip="1">${skipped(kind) ? 'Include this step' : 'Skip this step'}</button>` : '')
    + (rmT ? `<span class="sp"></span><button type="button" class="btn danger${rmArm === k ? ' armed' : ''}" data-remove="1">${rmArm === k ? 'Remove? Click again' : rmT}</button>` : '');
  const ae = $('#ssActs'); if (ae._h !== ah) { ae._h = ah; ae.innerHTML = ah; } ae.hidden = !ah;
  renderQuick(onGel || (clStg && clStg.skip) ? '' : kind);
  syncFrom(onGel ? '' : k);
  renderClone();
  placeFoot();
}
/* Comes from: a step can follow any earlier step, so a fraction can go to one next step and another fraction to a second (a branch) */
const wfStepObj = k => { const kind = k.split(':')[0], id = k.slice(kind.length + 1); return kind === 'run' ? runs.find(r => r.id === id) : kind === 'man' ? (prep.manual || []).find(m => m.id === id) : kind === 'btw' ? (prep.btw || {})[id] : null; };
const wfStepId = k => k.startsWith('btw:') ? 'nc:' + k.slice(4) : k.slice(k.indexOf(':') + 1);
/* true when candId already comes (directly or through the steps before it) from selfId */
function wfFromCycle(selfId, candId){ if (!candId) return false; const L = wfFigListRaw(), seen = new Set(); let cur = candId;
  while (cur && !seen.has(cur)) { if (cur === selfId) return true; seen.add(cur); const i = L.findIndex(x => x.id === cur); if (i < 0) break; const f = wfFromOf(L[i]); cur = f && L.some(x => x.id === f) ? f : i > 0 ? L[i - 1].id : ''; }
  return false; }
function syncFrom(k){ const box = $('#ssFromBox'), o = k && ['run', 'man', 'btw'].includes(k.split(':')[0]) ? wfStepObj(k) : null; if (!o) { box.hidden = true; return; }
  const id = wfStepId(k), raw = wfFigListRaw(), i = raw.findIndex(x => x.id === id); box.hidden = i < 1; if (box.hidden) return;
  const sel = $('#ssFrom'), oh = '<option value="">Previous step</option>' + raw.slice(0, i).map(x => `<option value="${esc(x.id)}">${esc(stepTitle(x))}</option>`).join('');
  if (sel._h !== oh) { sel._h = oh; sel.innerHTML = oh; }
  const cur = wfFromOf(raw[i]); sel.value = raw.slice(0, i).some(x => x.id === cur) ? cur : '';
  const ni = $('#ssFromNote'); if (ni !== document.activeElement) ni.value = o.wfFromNote || ''; }
$('#ssFrom').addEventListener('change', e => { const k = curStep, o = wfStepObj(k); if (!o) return; const v = e.target.value;
  if (wfFromCycle(wfStepId(k), v)) { toast('A step cannot come from itself or from a step that comes from it'); syncFrom(k); return; }
  if (v) o.wfFrom = v; else delete o.wfFrom; gels.forEach(g => { g._prepA = null; }); render(); });
$('#ssFromNote').addEventListener('input', e => { const o = wfStepObj(curStep); if (!o) return; const v = e.target.value; if (v.trim()) o.wfFromNote = v; else delete o.wfFromNote; render(); });
/* a removed step hands its branches on to the step it came from */
let wfUnlinked = null;
function wfUnlink(id){ const s = String(id || ''), L = wfFigListRaw(), par = wfParents(L), i = L.findIndex(x => String(x.id) === s);
  let p = i >= 0 ? par[i] : -1, up = p >= 0 ? String(L[p].id || '') : (i < 0 ? wfFromOf(runs.find(x => String(x.id) === s)) : '');
  if (wfUnlinked && s === 'nc:' + wfUnlinked.id && up === wfUnlinked.id) up = wfUnlinked.up;
  if (up) { p = L.findIndex(x => String(x.id) === up); if (p < 0) up = ''; } else p = -1;
  wfUnlinked = {id: s, up}; queueMicrotask(() => { wfUnlinked = null; });
  const fix = (o, self) => { if (o && String(o.wfFrom || '') === s) { const si = L.findIndex(x => String(x.id) === self); if (up && up !== self && (si < 0 || p < si)) o.wfFrom = up; else delete o.wfFrom; } };
  runs.forEach(r => fix(r, String(r.id))); (prep.manual || []).forEach(m => fix(m, String(m.id))); Object.keys(prep.btw || {}).forEach(q => fix(prep.btw[q], 'nc:' + q)); }
/* notes and the move and remove buttons close the step: they sit after the step's own fields */
function placeFoot(){ const foot = $('#stepFoot'); if (!PROJ) { foot.hidden = true; return; }
  foot.hidden = $('#ssNotes').parentNode.hidden && $('#ssActs').hidden; if (foot.hidden) return;
  let best = null, bo = -1e9; document.querySelectorAll('#panel > section[data-step]').forEach(el => { if (el.hidden) return; const o = +getComputedStyle(el).order || 0; if (o >= bo) { bo = o; best = el; } });
  if (best && best.nextElementSibling !== foot) best.after(foot); foot.style.order = best ? String(bo) : ''; }
let rmArm = '', rmAt = 0;
