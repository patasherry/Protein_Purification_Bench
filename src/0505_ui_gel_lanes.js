/* ---------- UI: gel lanes, panel layout and gel controls ---------- */
function onLane(el){
  const g = curGel(); if (!g) return; const i = +el.dataset.lane;
  if (el.dataset.lk === 'label') { const labs = gelLabels(g); labs[i] = el.value.replace(/,/g, ' '); g.labels = labs.join(', '); $('#g-labels').value = g.labels; }
  else { g.assign = g.assign || []; g.assign[i] = el.value; }
  laneRowsSync(g); renderLanePrepTable(); renderList(); render();
}
/* every lane row in place, without rebuilding the table (focus stays where it is): the dropdown, the ambiguous flag, and the match state (#2678) */
function laneRowsSync(g){
  const laTitle = v => { const r = runs.find(x => x.id === v); if (r) return r.name; const m = isManId(v) ? manSteps().find(x => x.id === v) : null; return PREP_NAME[v] || (m ? m.name || MAN_NAME[m.kind] || 'Other step' : (v === 'marker' ? 'Ladder' : 'Not shown with a run')); };
  autoAssign(g);
  gelLabels(g).forEach((l, j) => { const a = laneAssign(g, j), sel = document.getElementById('la' + j), row = sel && sel.closest('.lrow'), am = !(g.assign || [])[j] && a === '' && g._auto && g._auto.amb && g._auto.amb[j];
    if (sel) { if (sel.value !== a) sel.value = a; sel.title = laTitle(a); }
    if (row) { row.classList.toggle('amb', !!am); if (am) row.title = `${l} is a fraction in ${am.length} runs. Pick the run it came from, or set the runs' pooled fractions.`; else row.removeAttribute('title');
      const lm = laneMatchHtml(g, j), b = document.getElementById('lm' + j); row.classList.toggle('sug', lm.st === 'suggested'); if (b) b.outerHTML = lm.html; else row.insertAdjacentHTML('beforeend', lm.html); } });
}
/* Confirm on a suggested lane stores the run it already shows, since picking that run in the dropdown fires no change event */
$('#laneTable').addEventListener('click', e => { const b = e.target.closest('[data-lconf]'); if (!b) return; const g = curGel(); if (!g) return; const i = +b.dataset.lconf, a = laneAssign(g, i); if (!a || a === 'marker') return;
  g.assign = g.assign || []; g.assign[i] = a; laneRowsSync(g); renderLanePrepTable(); renderList(); render(); const s = document.getElementById('la' + i); if (s) s.focus(); });
const runFolds = new WeakMap(), traceFolds = new WeakMap(), MORE_COND_KEYS = ['mCV', 'mFrac', 'mPh', 'mTemp', 'mLoad', 'mWash', 'mInst', 'mOther'], hasMoreCond = r => MORE_COND_KEYS.some(k => (k !== 'mWash' || !isSec(r)) && hasTxt(r[k])) || (r.mPh == null && hasTxt(r.mPH)); function renderList(){
  if (!document.body.classList.contains('searching')) {
    list.querySelectorAll('.trace.run').forEach(card => { const r = runs.find(x => x.id === card.dataset.id), st = r && runFolds.get(r); if (st && st.proj === !!PROJ) card.querySelectorAll('details[data-fold]').forEach(d => { st.open[d.dataset.fold] = d.open; }); });
    list.querySelectorAll('.trace[data-kind="trace"]').forEach(card => { const t = traces.find(x => x.id === +card.dataset.id), d = t && card.querySelector('details[data-fold="sliders"]'); if (d) traceFolds.set(t, d.open); });
  }
  const runCards = runs.map((r, idx) => {
    const segs = fracSegments(r, uvOf(r).xs[uvOf(r).xs.length-1]).filter(s => !s.waste);
    const curves = ['UV', r.cond ? 'conductivity' : '', r.grad ? '%B' : ''].filter(Boolean).join(', ');
    const uvSel = r.uvs.length > 1 ? `<label class="f">UV curve<select data-k="uvi" id="uvi${r.id}">${r.uvs.map((u,i)=>`<option value="${esc(i)}" ${r.uvi===i?'selected':''}>${esc(u.name)}</option>`).join('')}</select></label>` : '';
    const hasDual260 = !!dualUvCurves(r);
    const secAxField = `<label class="f">Right axis<select id="sa${r.id}" data-k="secAxis" title="Right axis for this run alone. Auto follows the figure-wide Right axis setting"><option value=""${!r.secAxis ? ' selected' : ''}>Auto</option><option value="grad"${r.secAxis === 'grad' ? ' selected' : ''}>Buffer B (%)</option><option value="cond"${r.secAxis === 'cond' ? ' selected' : ''}>Conductivity</option><option value="none"${r.secAxis === 'none' ? ' selected' : ''}>None</option></select></label>`;
    const nGel = gels.filter(g => lanesFor(g, r.id).length).length;
    const wfOpt = `<label class="eye"><input type="checkbox" id="wf${r.id}" data-k="inWf" ${r.inWf ? 'checked' : ''}>In workflow</label>`, secOpt = `<label class="eye" title="Treat this run as size exclusion: peaks are found and labelled by elution volume"><input type="checkbox" id="sec${r.id}" data-k="secOn" ${isSec(r) ? 'checked' : ''}>Size exclusion</label>`;
    const bi = blankInfo(r), c = runCond(r), filled = COND_KEYS.some(k => hasTxt(r[k])) || (r.mPh == null && hasTxt(r.mPH)) || !!r.blankId, moreFilled = hasMoreCond(r), miss = runNeeds(r).filter(n => !/UV path/.test(n));
    const autoFolds = {runcond: (PROJ ? !!(miss.length || moreFilled) : filled) || !!r.blankId, more: moreFilled, figtext: !!(r.poolCap || r.note), layout: false};
    const prev = runFolds.get(r), keep = prev && prev.proj === !!PROJ, openMap = {}, foldOpen = k => { const a = !!autoFolds[k], v = keep && k in prev.open ? ((!prev.auto[k] && a) ? true : prev.open[k]) : a; openMap[k] = v; return v ? ' open' : ''; };
    const html = `<div class="trace run" data-id="${r.id}" data-kind="run">
      <div class="thead r">
        <input type="color" id="c${r.id}" data-k="color" value="${esc(r.color)}" aria-label="UV trace color">
        <input type="text" id="n${r.id}" data-k="name" value="${esc(r.name)}" aria-label="Run name" title="${esc(r.name)}">
      </div>
      <div class="meta"><span class="mk">${r.inWf ? `Step ${runs.filter(x => x.inWf).indexOf(r) + 1}` : r.isStd ? 'Standards' : 'Not in workflow'}</span>${r.timeStr ? `<span>${esc(r.timeStr)}</span>` : ''}<br>${segs.length ? `${segs.length} fractions, ${esc(segs[0].label)} to ${esc(segs[segs.length-1].label)}` : 'No fractions collected'}${r.shift || r.injShift ? `, ${xUnit(r) === 'min' ? 'times' : 'volumes'} from injection` : ''}${nGel ? `, ${nGel} gel${nGel > 1 ? 's' : ''}` : ''}${fracRepeats(r) ? `<br>Tube names repeat after a full rack, so write T5#2 for the second T5.` : ''}${fracNotes(r)}</div>
      ${renderSourceDiag(getSourceDiag(r.source) || getSourceDiag(r.file) || getSourceDiag(r.name))}
      ${segs.length ? '' : '<!--'}<label class="f">Pooled fractions<span class="joined"><input type="text" id="sh${r.id}" data-k="shade" value="${esc(r.shade)}" placeholder="${isPlate(r) ? 'e.g. E6-F9, plate 2: #2A1' : 'e.g. T3-T6'}"${isPlate(r) ? ' title="Plate 1 wells by name (E6-F9). Another plate with # and its number: #2A1-#2A6"' : ''}><button type="button" class="btn" data-act="suggest" title="Pick the fractions under the main peak. You can edit the result.">Suggest fractions</button></span></label>${segs.length ? '' : '-->'}
      ${segs.length && r.inWf ? (pr0 => (ms => ms.src !== 'card' ? (pr0 && pr0.measured ? `<p class="hint">${sig2(pr0.mg)} mg after concentrating (${fmt(pr0.conc, 2)} mg/mL × ${fmtAuto(pr0.measVol)} mL, from ${fmt(pr0.vol, 1)} ${xUnit(r)}; edit on Concentrated step).</p>` : '') : `<div class="row"><label class="f" title="Your NanoDrop reading. If you concentrated the pool first, this is the reading of the concentrated protein">NanoDrop (mg/mL)<input type="number" step="any" min="0" id="pc${r.id}" data-k="poolConc" value="${esc(ms.src === 'card' || (ms.src === 'btw' && !ms.nd) ? ms.c : '')}" placeholder="${ms.nd ? `${fmt(ms.nd.m, 2)}, from NanoDrop file` : 'mg/mL'}"></label><label class="f" title="The volume the reading was taken in. After concentrating, the volume left in the concentrator. Empty means the pool volume from the fractions">Volume after concentrating (mL)<input type="number" step="any" min="0" id="pv${r.id}" data-k="poolFinalVol" value="${esc((ms.src === 'card' || ms.src === 'btw') && ms.v > 0 ? ms.v : '')}" placeholder="${pr0 && xUnit(r) === 'mL' && pr0.vol > 0 ? `not concentrated: ${fmt(pr0.vol, 1)}` : 'pool volume'}"></label></div>${pr0 && pr0.measured ? `<p class="hint">Measured ${sig2(pr0.mg)} mg (${fmtAuto(pr0.conc)} mg/mL × ${fmtAuto(pr0.measVol)} mL${pr0.concentrated ? `, from ${fmt(pr0.vol, 1)} ${xUnit(r)}` : ''})${pr0.mgArea > 0 ? `, ${fmt(100*pr0.mg/pr0.mgArea, 0)}% of ${sig2(pr0.mgArea)} mg UV area` : ''} — pooled peaks scaled to match.${pr0.src === 'nd' ? ' (Final NanoDrop)' : ''}</p>` : ''}`)(poolMeas(r)))(poolRows(r)) : ''}
      ${uvSel}
      ${segs.length > 12 ? `<div class="row"><label class="f">Show<select id="cr${r.id}" data-k="crop" title="Crop the chromatogram to the fractions that matter. A window dragged on the plot still wins"><option value="">All fractions</option><option value="peaks"${r.crop === 'peaks' ? ' selected' : ''}>Near peaks</option><option value="pool"${r.crop === 'pool' ? ' selected' : ''}>Near pool</option></select></label>${secAxField}</div>` : secAxField}
      <div class="cardopts">
        ${PROJ ? '' : wfOpt}${secOpt}${hasDual260 ? `<label class="eye" title="Draw the 260 nm curve as a 0.65 pt dashed secondary trace while keeping the primary UV curve on 280 nm for Beer–Lambert mass"><input type="checkbox" id="s260${r.id}" data-k="show260" ${r.show260 ? 'checked' : ''}>Overlay 260 nm</label>` : ''}
        <label class="eye" title="UV flow cell path of the instrument this run was on (ÄKTA usually 2 mm, HPLC often 10 mm). Used for mg from the A280 area">UV path (mm)<input type="number" step="any" min="0.1" id="up${r.id}" data-k="path" value="${esc(r.path ?? '')}" placeholder="assumed: ${esc(String(effPathMm()))}" class="tiny autoval" title="Not in the file. ÄKTA monitors are usually 2 mm, HPLC flow cells often 10 mm"></label>
        ${isSec(r) ? `<button type="button" class="btn quiet" data-open-sec="1">SEC calibration &amp; sizing…</button>` : ''}
        <button type="button" class="mini" data-act="copyTrace" title="Copy this run's UV curve into HPLC traces for overlay comparison across preparations">Copy as overlay trace</button>
      </div>
      ${r.inWf && !(poolRows(r) || {}).measured ? (massWhy(r) ? `<p class="hint uvhint">No mg from the UV area: ${esc(massWhy(r))}.</p>` : !hasTxt(r.path) ? `<p class="hint uvhint">UV path assumed ${esc(fmtAuto(effPathMm()))} mm (not in the file); set above for UV area mg.</p>` : '') : ''}
      ${(() => { const imacWarn = imacCondWarnings(r), f = (k, lab, ph, extra) => { const warn = imacWarn[k] || '', wid = `cw-${k}${r.id}`, val = r[k] == null ? (k === 'mPh' && r.mPH != null ? r.mPH : (k === 'mBufA' && r.bufA != null ? r.bufA : (k === 'mBufB' && r.bufB != null ? r.bufB : (k === 'mCol' && r.col != null ? r.col : '')))) : r[k]; const isBuf = k === 'mBufA' || k === 'mBufB', badge = isBuf ? chargeBadgeHtml(r, k) : ''; return `<label class="f${warn ? ' condmissing' : ''}"><span class="flab">${lab}${badge}</span><input type="${extra && extra.num ? 'number' : 'text'}"${extra && extra.num ? ' step="any" min="0"' : ''} id="${k}${r.id}" data-k="${k}" value="${esc(val)}" placeholder="${esc(c.auto[k] ? 'auto: ' + c.auto[k] : ph)}"${c.auto[k] ? ` class="autoval" title="Read from the run: ${esc(c.auto[k])}. This is what the figure and methods use until you type your own."` : ''}${imacWarn && Object.prototype.hasOwnProperty.call(imacWarn, k) ? ` aria-describedby="${wid}" aria-invalid="true"` : ''}>${guessStep(r) === 'IMAC' ? `<span class="condwarn" id="${wid}" data-condwarn="${k}" aria-live="polite"${warn ? '' : ' hidden'}>${esc(warn)}</span>` : ''}</label>`; };
        const sumT = [c.mCol, c.mFlow ? `${c.mFlow} mL/min` : ''].filter(Boolean).join(', ');
        const defP = effPathMm(), cellV = uvCellKey(r);
        return `<details class="cardtext runcond" data-fold="runcond"${foldOpen('runcond')}><summary>Run conditions${PROJ && sumT ? `<span class="muted">: ${esc(sumT)}${miss.length ? `, needs ${esc(miss.join(', '))}` : ''}</span>` : ''}</summary>
        ${f('mCol', 'Column', 'e.g. HisTrap FF 5 mL')}
        ${isSec(r) ? f('mBufA', 'Running buffer', 'e.g. 20 mM HEPES pH 7.5, 150 mM NaCl, 1 mM TCEP') : f('mBufA', 'Buffer A', 'e.g. 50 mM Tris pH 8.0, 300 mM NaCl, 20 mM imidazole') + f('mBufB', 'Buffer B', 'e.g. buffer A with 500 mM imidazole')}
        ${f('mFlow', 'Flow (mL/min)', isSec(r) ? 'e.g. 0.5' : 'e.g. 1')}
        ${f('mGrad', isSec(r) ? 'Elution' : 'Gradient or elution', isSec(r) ? 'e.g. isocratic, 1.2 CV' : 'e.g. linear 0 to 100% B over 20 CV')}
        <label class="f">UV optical cell<select id="uc${r.id}" data-k="pathCell" title="Choose the UV flow cell optical path length (standard ÄKTA U9-M / U9-L is 2 mm / 0.2 cm). Sets this run's UV path"><option value=""${cellV === '' ? ' selected' : ''}>Default (${esc(fmtAuto(defP))} mm / ${esc(fmtAuto(defP/10))} cm, assumed)</option>${UV_CELLS.map(o => `<option value="${esc(o.mm)}"${cellV === String(o.mm) ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}${cellV === 'custom' ? `<option value="custom" selected>Custom (${esc(fmtAuto(numOr(r.path, 0)))} mm / ${esc(fmtAuto(numOr(r.path, 0)/10))} cm)</option>` : ''}</select></label>
        <label class="f">Subtract blank run<select id="blk${r.id}" data-k="blankId" title="Subtract another run's UV curve by volume or time before integrating peaks, pools and protein mass"><option value=""${!r.blankId ? ' selected' : ''}>None</option>${runs.filter(x => x.id !== r.id).map(x => `<option value="${esc(x.id)}"${r.blankId === x.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}</select>${bi && bi.warn ? `<span class="condwarn blank-warn">${esc(bi.warn)}</span>` : ''}</label>
        <details class="cardtext runcond-more" data-fold="more"${foldOpen('more')}><summary>More protocol details (optional)</summary>
        <div class="row">${f('mCV', 'Column volume (mL)', 'e.g. 5', {num: 1})}${f('mFrac', 'Fraction size (mL)', 'e.g. 1')}</div>
        ${f('mPh', 'Measured buffer pH', 'e.g. 7.5')}
        ${f('mTemp', 'Temperature (°C)', 'e.g. 4')}
        ${f('mLoad', 'Sample loaded', steps0(r) ? 'e.g. 80 mL clarified lysate' : isSec(r) ? 'e.g. 0.5 mL at 10 mg/mL' : 'e.g. the dialyzed pool, 30 mL')}
        ${isSec(r) ? '' : f('mWash', 'Wash', 'e.g. 10 CV buffer A with 40 mM imidazole')}
        ${f('mInst', 'Instrument', 'e.g. ÄKTA pure 25')}
        ${f('mOther', 'Other details', 'e.g. 0.22 µm filtered')}</details></details>`; })()}
      ${r.inWf ? `<details class="cardtext" data-fold="figtext"${foldOpen('figtext')}><summary>Figure text</summary><label class="f">Title in figure<input type="text" id="sn${r.id}" data-k="stepName" value="${esc(r.stepName || '')}" placeholder="${esc(opt.wfTitle === 'name' ? r.name : guessStep(r) || r.name)}"></label>${r.grad && r.grad.xs && r.grad.xs.length ? `<label class="f">Right axis as concentration<input type="text" id="bb${r.id}" data-k="bufB" value="${esc(r.bufB || '')}" placeholder="${esc((a => a ? `auto: ${fmtAuto(a.a)} to ${fmtAuto(a.c)} ${a.u} ${a.name}` : 'e.g. 500 mM imidazole')(axisConc(Object.assign({}, r, {bufB: ''}))))}" title="Buffer B's strength, e.g. 500 mM imidazole. Left empty, it is read from the buffers under Run conditions"></label>` : ''}<label class="f">Pool caption<input type="text" id="pcap${r.id}" data-k="poolCap" value="${esc(r.poolCap || '')}" placeholder="${esc(poolCaption(Object.assign({}, r, {poolCap: ''})) || 'none')}" title="Printed over the pooled fractions. Leave empty for the automatic one, type - for none"></label>${runs.filter(x => x.inWf).slice(-1)[0] !== r ? `<label class="f">Note on the arrow to the next step<input type="text" id="nt${r.id}" data-k="note" value="${esc(r.note || '')}" placeholder="e.g. SUMO protease, 4 °C overnight"></label>` : ''}</details>` : ''}
      ${PROJ ? `<details class="cardtext" data-fold="layout"${foldOpen('layout')}><summary>Layout</summary><div class="cardopts">${wfOpt}</div>${r.inWf ? `<div class="cardopts wfsize"><label class="eye" title="Width of this run's panel in the workflow figure, relative to the others">Width in figure ×<input type="number" step="0.1" min="0.2" id="pw${r.id}" data-k="wfW" value="${esc(numOr(r.wfW, 1))}" class="tiny"></label>${gelsFor(r).length ? `<label class="eye" title="Size of this run's gel in the workflow figure. It keeps the photo's proportions, and widens the panel if it needs room">Gel scale ×<input type="number" step="0.1" min="0.3" max="3" id="gz${r.id}" data-k="gelZ" value="${esc(numOr(r.gelZ, 1))}" class="tiny"></label>` : ''}</div>` : ''}</details>` : r.inWf ? `<div class="cardopts wfsize"><label class="eye" title="Width of this run's panel in the workflow figure, relative to the others">Width in figure ×<input type="number" step="0.1" min="0.2" id="pw${r.id}" data-k="wfW" value="${esc(numOr(r.wfW, 1))}" class="tiny"></label>${gelsFor(r).length ? `<label class="eye" title="Size of this run's gel in the workflow figure. It keeps the photo's proportions, and widens the panel if it needs room">Gel scale ×<input type="number" step="0.1" min="0.3" max="3" id="gz${r.id}" data-k="gelZ" value="${esc(numOr(r.gelZ, 1))}" class="tiny"></label>` : ''}</div>` : ''}
      ${opt.secStds && isSec(r) && secCals().length > 1 ? `<label class="f">Column calibration<select id="scal${r.id}" data-k="secCal">${secCals().map(c => `<option value="${esc(c.id)}" ${secCalFor(r).id === c.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.unit)})</option>`).join('')}</select></label>` : ''}
      <div class="cardopts runacts"${PROJ ? ' hidden' : ''}><button type="button" class="mini" data-act="up" title="Move this run earlier in the workflow"${idx === 0 ? ' disabled' : ''}>Move earlier</button><button type="button" class="mini danger" data-act="del">Remove run</button></div>
    </div>`;
    runFolds.set(r, {proj: !!PROJ, auto: autoFolds, open: openMap});
    return html;
  }).join('');
  const gelCards = gels.map(g => `<div class="trace gelc" data-id="${g.id}" data-kind="gel">
      <div class="thead g">
        <img class="thumb" src="${g.thumb}" alt="">
        <input type="text" id="n${g.id}" data-k="name" value="${esc(g.name)}" aria-label="Gel name" title="${esc(g.name)}">
        <button type="button" class="icon" data-act="del" title="Remove gel" aria-label="Remove gel">✕</button>
      </div>
      ${gelCardBody(g)}
    </div>`).join('');
  const traceBulk = traces.length >= 3 ? `<div class="btns trace-bulk"><button type="button" class="mini" data-bulk="showAll">Show all</button><button type="button" class="mini" data-bulk="hideAll">Hide all</button><span class="hint">${traces.filter(t => t.visible).length} of ${traces.length} shown</span></div>` : '';
  const traceCards = traces.map((t, idx) => {
    const colSel = k => `<select data-k="${k}" id="${k}${t.id}">${t.cols.map((c,i)=>`<option value="${esc(i)}" ${t[k]===i?'selected':''}>${esc(c)}</option>`).join('')}</select>`;
    const sh = +t.xshift || 0;
    const chips = t.peaks.map((p,i) => `<span class="chip"><input id="pk${t.id}-${i}" data-k="plabel" data-p="${i}" value="${esc(p.label)}" placeholder="${fmt(p.x+sh, numOr(opt.peakDec,2))}" aria-label="Label for peak at ${fmt(p.x+sh,2)}"><button type="button" data-act="pdel" data-p="${i}" aria-label="Remove label">×</button></span>`).join('');
    const peakStr = (t.peaks || []).map(p => fmt(p.x+sh, numOr(opt.peakDec,2))).join(', ');
    const slRow = `<div class="row3">
        <label class="f">Y offset<input type="number" step="any" id="off${t.id}" data-k="offset" value="${esc(t.offset)}"></label>
        <label class="f">Y scale ×<input type="number" step="any" id="sc${t.id}" data-k="scale" value="${esc(t.scale)}"></label>
        <label class="f">X shift<input type="number" step="any" id="xs${t.id}" data-k="xshift" value="${esc(t.xshift)}"></label>
      </div>`;
    const slAuto = numOr(t.offset, 0) !== 0 || numOr(t.scale, 1) !== 1 || numOr(t.xshift, 0) !== 0, slPrev = traceFolds.get(t), slOpen = slPrev !== undefined ? slPrev : slAuto;
    if (traces.length > 4) traceFolds.set(t, slOpen);
    return `<div class="trace" data-id="${t.id}" data-kind="trace">
      <div class="thead">
        <input type="color" id="c${t.id}" data-k="color" value="${esc(t.color)}" aria-label="Trace color">
        <input type="text" id="n${t.id}" data-k="name" value="${esc(t.name)}" aria-label="Trace name" title="${esc(t.name)}">
        <label class="eye"><input type="checkbox" id="v${t.id}" data-k="visible" ${t.visible?'checked':''}>Show</label>
        <button type="button" class="icon" data-act="up" title="Move up" aria-label="Move up" ${idx === 0 ? 'disabled' : ''}>↑</button>
        <button type="button" class="icon" data-act="down" title="Move down" aria-label="Move down" ${idx === traces.length - 1 ? 'disabled' : ''}>↓</button>
        <button type="button" class="icon" data-act="del" title="Remove trace" aria-label="Remove trace">✕</button>
      </div>
      ${renderSourceDiag(getSourceDiag(t.source) || getSourceDiag(t.name) || getSourceDiag(t.file))}
      ${t.cols.length > 2 ? `<div class="row"><label class="f">X column${colSel('xc')}</label><label class="f">Y column${colSel('yc')}</label></div>` : ''}
      ${traces.length > 4 ? `<details class="cardtext" data-fold="sliders"${slOpen ? ' open' : ''}><summary>Offset, scale &amp; shift</summary>${slRow}</details>` : slRow}
      <div class="peaks"><span class="plabel">Peaks</span>
        <input type="text" id="pkf${t.id}" data-k="peaks" class="pkin" placeholder="e.g. 5.2, 8.4" value="${esc(peakStr)}" aria-label="Peaks" title="Peak positions separated by commas (e.g. 5.2, 8.4)">
        ${chips}
        <button type="button" class="mini" data-act="detect">Detect peaks</button>
        <button type="button" class="mini" data-act="clear">Clear</button></div>
    </div>`;
  }).join('');
  list.innerHTML = runCards + gelCards + traceBulk + traceCards;
}
const itemOf = el => { const c = el.closest('.trace'); if (!c) return null; const k = c.dataset.kind;
  return k === 'run' ? runs.find(r => r.id === c.dataset.id) : k === 'gel' ? gels.find(g => g.id === c.dataset.id) : traces.find(t => t.id === +c.dataset.id); };
list.addEventListener('input', e => {
  const el = e.target, t = itemOf(el), k = el.dataset.k; if (!t || !k) return;
  const was = runs.includes(t) && ['shade', 'path', 'pathCell', 'blankId'].includes(k) ? pickOf(t, RUN_UNDO) : null;
  if (k === 'plabel') t.peaks[+el.dataset.p].label = el.value;
  else if (k === 'peaks') { const sh = +t.xshift || 0; t.peaks = parsePeaks(el.value).map(p => ({x: p.x - sh, label: p.label})); if (!opt.showPeaks && t.peaks.length) { opt.showPeaks = true; syncControls(); } }
  else if (k === 'visible' || k === 'inWf') t[k] = el.checked;
  else if (k === 'show260') { t.show260 = el.checked; if (el.checked && t.uvs) { const i280 = t.uvs.findIndex(u => uvWl(u) === '280' || /280/.test(u.name)); if (i280 >= 0 && t.uvi !== i280) { t.uvi = i280; renderList(); } } }
  else if (k === 'secOn') { t.secMode = el.checked ? 'on' : 'off'; applyInjShift(t); if (el.checked && !t.integ.length) autoIntegrate(t); renderList(); renderSec(); if (document.body.classList.contains('searching') && $('#panelSearch')) $('#panelSearch').dispatchEvent(new Event('input')); }
  else if (k === 'secCal') { t.secCal = el.value; renderSec(); }
  else if (k === 'xc' || k === 'yc' || k === 'uvi') t[k] = +el.value;
  else if (k === 'offset' || k === 'xshift') t[k] = numOr(el.value, 0);
  else if (k === 'wfW') t[k] = Math.min(10, Math.max(0.2, numOr(el.value, 1)));
  else if (k === 'gelZ') t[k] = Math.min(3, Math.max(0.3, numOr(el.value, 1)));
  else if (k === 'scale') t[k] = numOr(el.value, 1);
  else if (k === 'runId' && t.src) { const asg = gelLabels(t).map((_, i) => laneAssign(t, i)); t.runId = el.value; t.assign = asg.map(a => a === 'marker' ? 'marker' : el.value); if (curGel() === t) renderLaneTable(); }
  else if (k === 'pathCell') { if (el.value === 'custom') return; t.path = el.value; delete t.pathFromFile; const pi = el.closest('.trace') && el.closest('.trace').querySelector('[data-k="path"]'); if (pi) pi.value = t.path; }
  else if (k === 'blankId') { t.blankId = el.value; if (t.integ && t.integ.length && t.integ.every(g => g.auto)) autoIntegrate(t); }
  else { t[k] = el.value; if (k === 'mPh') delete t.mPH; if (!document.body.classList.contains('searching') && MORE_COND_KEYS.includes(k)) { const st = runFolds.get(t); if (st) { st.auto.more = hasMoreCond(t); if (PROJ && st.auto.more) st.auto.runcond = true; } } if (k === 'path') { delete t.pathFromFile; const cs = el.closest('.trace') && el.closest('.trace').querySelector('[data-k="pathCell"]'); if (cs) { const ck = uvCellKey(t); if (ck !== 'custom') cs.value = ck; } } }
  if (runs.includes(t) && (k === 'name' || COND_KEYS.includes(k))) { syncImacCondWarnings(t, el.closest('.trace')); syncChargeWarnings(t, el.closest('.trace')); }
  if (k === 'crop') { t.xmin = t.xmax = ''; }
  if (k === 'name') { const tb = $('#figtabs'); tb._h = null; const sn = runs.includes(t) && document.getElementById('sn' + t.id); if (sn) sn.placeholder = opt.wfTitle === 'name' ? t.name : guessStep(t) || t.name; }
  if (k === 'runId' || k === 'inWf' || k === 'blankId') { const af = k === 'blankId' && document.activeElement === el ? el.id : ''; renderList(); if (document.body.classList.contains('searching') && $('#panelSearch')) $('#panelSearch').dispatchEvent(new Event('input')); if (af) { const nf = document.getElementById(af); if (nf) nf.focus(); } }
  if (was) recordSet(t, was, 'run:' + k + ':' + t.id, k === 'shade' ? 'pooled fractions' : k === 'blankId' ? 'blank run' : 'UV path');
  render();
});
list.addEventListener('change', e => {
  if (e.target.dataset.k === 'peaks') { const t = itemOf(e.target); if (t) { const sh = +t.xshift || 0; t.peaks = parsePeaks(e.target.value).map(p => ({x: p.x - sh, label: p.label})); renderList(); render(); return; } }
  if (['poolConc', 'poolFinalVol'].includes(e.target.dataset.k)) { const t = itemOf(e.target); if (t) measToStep(t); }
  if (e.target.dataset.k === 'pathCell') { const t = itemOf(e.target); if (t && e.target.value !== 'custom') { t.path = e.target.value; delete t.pathFromFile; } setTimeout(() => { const f = document.activeElement && document.activeElement.id, ps = $('#panelSearch'); renderList(); render(); if (ps && ps.value.trim()) ps.dispatchEvent(new Event('input')); const n = f && document.getElementById(f); if (n && n !== document.activeElement) n.focus(); }, 0); return; }
  if (['poolConc', 'poolFinalVol', 'path'].includes(e.target.dataset.k)) { setTimeout(() => { const f = document.activeElement && document.activeElement.id, ps = $('#panelSearch'); renderList(); render(); if (ps && ps.value.trim()) ps.dispatchEvent(new Event('input')); const n = f && document.getElementById(f); if (n && n !== document.activeElement) n.focus(); }, 0); return; } if (e.target.dataset.k === 'xc' || e.target.dataset.k === 'yc') { const t = itemOf(e.target); if (t) { t.peaks = []; renderList(); render(); } } });
{ const ps = $('#panelSearch'); let sf = null; if (ps) ps.addEventListener('input', () => { const q = ps.value.trim();
  if (sf) { sf.forEach(x => { const d = x.el.isConnected ? x.el : list.querySelector(`.trace[data-id="${x.id}"] details[data-fold="${x.fold}"]`), o = x.open || !!(x.r && (x.fold === 'more' || (x.fold === 'runcond' && PROJ)) && !x.hadMore && hasMoreCond(x.r)), st = x.r && runFolds.get(x.r); if (d) d.open = o; if (st) { st.open[x.fold] = o; if (!q && x.fold === 'more' && o) { st.auto.more = hasMoreCond(x.r); if (PROJ && st.auto.more) st.auto.runcond = true; } } });
    if (q) list.querySelectorAll('.trace details[data-fold]').forEach(d => { const c = d.closest('.trace'); if (!sf.some(x => x.id === c.dataset.id && x.fold === d.dataset.fold)) { const r = runs.find(x => x.id === c.dataset.id); sf.push({el: d, id: c.dataset.id, r, fold: d.dataset.fold, open: d.open, hadMore: !!(r && hasMoreCond(r))}); } }); }
  if (!q) { sf = null; return; }
  if (!sf) sf = [...list.querySelectorAll('.trace details[data-fold]')].map(d => { const c = d.closest('.trace'), r = runs.find(x => x.id === c.dataset.id), st = r && runFolds.get(r); if (st) st.open[d.dataset.fold] = d.open; return {el: d, id: c.dataset.id, r, fold: d.dataset.fold, open: d.open, hadMore: !!(r && hasMoreCond(r))}; }); }); }
list.addEventListener('click', e => {
  const bulk = e.target.closest('[data-bulk]');
  if (bulk) { const on = bulk.dataset.bulk === 'showAll'; traces.forEach(t => { t.visible = on; }); renderList(); render(); return; }
  const c = e.target.closest('.trace'); if (!c) return;
  const openSec = e.target.closest('[data-open-sec]');
  if (openSec) { const r = itemOf(openSec); if (r) openSecSettings(r.id); return; }
  const b = e.target.closest('[data-act]');
  if (!b) { if (!e.target.closest('input,select,label')) selectFig(c.dataset.kind === 'trace' ? 'overlay' : c.dataset.id); return; }
  const t = itemOf(b); if (!t) return; const a = b.dataset.act, kind = c.dataset.kind;
  if (kind === 'run') { const i = runs.indexOf(t);
    if (a === 'del') {
      const savedIdx = i, savedRun = t;
      const savedBtw = prep.btw ? JSON.parse(JSON.stringify(prep.btw)) : null;
      const savedNdSamples = ndSamples.map(x => Object.assign({}, x));
      const savedCleaveAfter = prep.cleaveAfter;
      const savedGels = gels.map(g => ({g, runId: g.runId, assign: g.assign ? g.assign.slice() : null, _auto: g._auto, _prepA: g._prepA}));
      const savedSrcDiag = Object.assign({}, srcDiag);
      const savedManualAfter = (prep.manual || []).map(m => ({m, after: m.after, wfFrom: m.wfFrom}));
      const savedWfFrom = runs.map(r => ({r, wfFrom: r.wfFrom})), savedBlanks = runs.map(r => ({r, blankId: r.blankId}));
      const savedStepMeta = prep.stepMeta ? JSON.parse(JSON.stringify(prep.stepMeta)) : null;
      const savedCurStep = (typeof curStep !== 'undefined') ? curStep : null;
      const savedCur = cur;
      wfUnlink(t.id); relinkAfter(t.id);
      /* a Concentrated step after this column moves to the column before it, with its readings; with nowhere to go it is removed with them */
      if (prep.btw && prep.btw[t.id]) { const wf = runs.filter(r => r.inWf), k = wf.indexOf(t), to = wf.slice(0, Math.max(0, k)).reverse().find(r => !prep.btw[r.id]);
        if (to) { prep.btw[to.id] = prep.btw[t.id]; ndSamples.forEach(x => { if (x.stage === 'conc' && x.runId === t.id) x.runId = to.id; }); const mv = o => { if (o && o.wfFrom === 'nc:' + t.id) o.wfFrom = 'nc:' + to.id; }; runs.forEach(mv); (prep.manual || []).forEach(mv); Object.keys(prep.btw).forEach(q => mv(prep.btw[q])); }
        else { wfUnlink('nc:' + t.id); ndSamples = ndSamples.filter(x => !(x.stage === 'conc' && x.runId === t.id)); } }
      runs.splice(i, 1); runs.forEach(r => { if (r.blankId === t.id) r.blankId = ''; }); const srcK = t.source || t.file; if (srcK && !runs.some(r => (r.source || r.file) === srcK)) clearSourceDiag(srcK); gels.forEach(g => { if (g.runId === t.id) g.runId = ''; if (g.assign) g.assign = g.assign.map(a => a === t.id ? '' : a); g._auto = g._prepA = null; }); ndSamples.forEach(x => { if (x.runId === t.id) x.runId = ''; }); if ($('#ndList')) $('#ndList')._n = -1; if (prep.btw) delete prep.btw[t.id]; delete prepObj['nc:' + t.id]; if (prep.cleaveAfter === t.id) prep.cleaveAfter = ''; if (prep.stepMeta) { delete prep.stepMeta['run:' + t.id]; delete prep.stepMeta['btw:' + t.id]; } if (PROJ && (curStep === 'run:' + t.id || curStep === 'btw:' + t.id)) curStep = 'figure';
      toast(`Removed ${t.name}`, {label: 'Undo', fn: () => {
        const insIdx = Math.min(runs.length, Math.max(0, savedIdx));
        runs.splice(insIdx, 0, savedRun);
        if (savedBtw) prep.btw = JSON.parse(JSON.stringify(savedBtw));
        else if (prep.btw) delete prep.btw[t.id];
        ndSamples = savedNdSamples.map(x => Object.assign({}, x));
        if ($('#ndList')) $('#ndList')._n = -1;
        prep.cleaveAfter = savedCleaveAfter;
        savedGels.forEach(({g, runId, assign, _auto, _prepA}) => {
          g.runId = runId;
          if (assign) g.assign = assign.slice(); else delete g.assign;
          g._auto = _auto; g._prepA = _prepA;
        });
        for (const k of Object.keys(srcDiag)) delete srcDiag[k];
        Object.assign(srcDiag, savedSrcDiag);
        savedManualAfter.forEach(({m, after, wfFrom}) => {
          m.after = after;
          if (wfFrom != null) m.wfFrom = wfFrom; else delete m.wfFrom;
        });
        savedWfFrom.forEach(({r, wfFrom}) => {
          if (wfFrom != null) r.wfFrom = wfFrom; else delete r.wfFrom;
        });
        savedBlanks.forEach(({r, blankId}) => {
          if (blankId != null) r.blankId = blankId; else delete r.blankId;
        });
        if (savedStepMeta) prep.stepMeta = JSON.parse(JSON.stringify(savedStepMeta));
        if (PROJ && savedCurStep) curStep = savedCurStep;
        if (savedCur) cur = savedCur;
        renderList(); syncControls(); render();
      }}); }
    else if (a === 'up' && i > 0) { runs.splice(i, 1); runs.splice(i-1, 0, t); }
    else if (a === 'suggest') { let sg = suggestPool(t); if (!sg) { toast('No clear peak in the collected fractions'); return; } if (isPlate(t)) sg = sg.split(/\s*([,;–-])\s*/).map(x => /^[,;–-]$/.test(x) ? x : plateShort(x)).join(''); const was = pickOf(t, RUN_UNDO); t.shade = sg; recordSet(t, was, 'run:suggest:' + t.id, 'pooled fractions'); toast(`Pooled ${sg} (suggested)`); }
    else if (a === 'copyTrace') {
      const uv = uvOf(t); if (!uv || !uv.xs || !uv.xs.length) { toast('No UV trace to copy'); return; }
      const sh = isSec(t) && t.injX && !t.injShift ? +t.injX : 0, xu = xUnit(t), yu = uv.yu || 'mAU';
      const cols = [`${xu === 'min' ? 'Time' : 'Volume'} (${xu})`, `${uv.name || 'UV'} (${yu})`], rows = Array.from(uv.xs, (x, idx) => [x - sh, uv.ys[idx]]);
      traces = traces.filter(tr => !tr.ex);
      const pName = PROJ && PROJ.directory ? ((PROJ.directory.preparations.find(p => p.id === PROJ.directory.activePrepId) || {}).name || '') : '';
      const baseNm = pName && !t.name.includes(pName) ? `${t.name} (${pName})` : t.name;
      let nm = baseNm, n = 2; while (traces.some(tr => tr.name === nm)) nm = `${baseNm} #${n++}`;
      const tr = makeTrace(nm, {rows, cols, xc: 0, yc: 1, uvWl: uvWl(uv) || undefined, source: t.source || t.file || null});
      tr.overlayShared = true; traces.push(tr); detectPeaks(tr);
      toast(`Copied "${tr.name}" to HPLC traces`, PROJ ? {label: 'View overlay', fn: () => selectStep('hplc')} : undefined);
    } }
  else if (kind === 'gel') {
    if (a === 'del') {
      const savedIdx = gels.indexOf(t), savedGel = t;
      const savedMarking = (marking && marking.gelId === t.id) ? marking : null;
      const savedSrcDiag = Object.assign({}, srcDiag);
      const savedCur = cur;
      gels.splice(savedIdx, 1);
      if (marking && marking.gelId === t.id) marking = null;
      toast(`Removed ${t.name}`, {label: 'Undo', fn: () => {
        const insIdx = Math.min(gels.length, Math.max(0, savedIdx));
        gels.splice(insIdx, 0, savedGel);
        if (savedMarking) marking = savedMarking;
        for (const k of Object.keys(srcDiag)) delete srcDiag[k];
        Object.assign(srcDiag, savedSrcDiag);
        if (savedCur) cur = savedCur;
        renderList(); syncControls(); render();
      }}); } }
  else {
    const i = traces.indexOf(t);
    if (a === 'del') {
      const savedIdx = i, savedTrace = t;
      const savedSrcDiag = Object.assign({}, srcDiag);
      const savedCur = cur;
      const savedCurStep = (typeof curStep !== 'undefined') ? curStep : null;
      traces.splice(i, 1);
      if (t.overlayShared && PROJ && PROJ.directory) PROJ.directory.preparations.forEach(p => { if (p.data && Array.isArray(p.data.traces)) p.data.traces = p.data.traces.filter(tr => tr.id !== t.id); });
      const srcK = t.source || t.file;
      if (srcK && !traces.some(tr => (tr.source || tr.file) === srcK)) clearSourceDiag(srcK);
      toast(`Removed ${t.name}`, {label: 'Undo', fn: () => {
        const insIdx = Math.min(traces.length, Math.max(0, savedIdx));
        traces.splice(insIdx, 0, savedTrace);
        for (const k of Object.keys(srcDiag)) delete srcDiag[k];
        Object.assign(srcDiag, savedSrcDiag);
        if (savedCur) cur = savedCur;
        if (PROJ && savedCurStep) curStep = savedCurStep;
        renderList(); syncControls(); render();
      }}); }
    else if (a === 'up' && i > 0) { traces.splice(i, 1); traces.splice(i-1, 0, t); }
    else if (a === 'down' && i >= 0 && i < traces.length - 1) { traces.splice(i, 1); traces.splice(i+1, 0, t); }
    else if (a === 'detect') detectPeaks(t);
    else if (a === 'clear') t.peaks = [];
    else if (a === 'pdel') t.peaks.splice(+b.dataset.p, 1);
    if (a !== 'del' && a !== 'up') cur = 'overlay';
  }
  renderList(); syncControls(); render();
});

function clampPanelW(w){ return Math.max(260, Math.min(520, Math.round(numOr(w, 368)))); }
function applyPanelLayout(){
  const app = document.querySelector('.app'), pn = $('#panel'), tog = $('#panelToggle'), rz = $('#panelResize');
  if (!app || !pn) return;
  const w = clampPanelW(opt.panelW), hid = !!opt.panelHidden;
  opt.panelW = w; opt.panelHidden = hid;
  app.style.setProperty('--panel-w', w + 'px');
  app.classList.toggle('panel-collapsed', hid);
  pn.classList.toggle('is-collapsed', hid);
  if (tog) { tog.setAttribute('aria-expanded', String(!hid)); const lbl = hid ? 'Expand side menu' : 'Collapse side menu'; tog.setAttribute('aria-label', lbl); tog.title = lbl; }
  if (rz) rz.setAttribute('aria-valuenow', String(w));
}
{ const tog = $('#panelToggle'), rz = $('#panelResize'); let pDrag = null;
  if (tog) tog.addEventListener('click', () => { opt.panelHidden = !opt.panelHidden; applyPanelLayout(); saveOpt(); if (wfSel) renderWfTool(); });
  if (rz) {
    rz.addEventListener('pointerdown', e => {
      if (e.button !== 0 || opt.panelHidden) return;
      e.preventDefault();
      const pn = $('#panel'), w0 = pn ? Math.round(pn.getBoundingClientRect().width) : clampPanelW(opt.panelW);
      pDrag = {id: e.pointerId, x0: e.clientX, w0: clampPanelW(w0)};
      rz.classList.add('dragging');
      if (rz.setPointerCapture) try { rz.setPointerCapture(e.pointerId); } catch (_) {}
    });
    const endDrag = e => { if (!pDrag || e.pointerId !== pDrag.id) return; rz.classList.remove('dragging'); pDrag = null; saveOpt(); if (wfSel) renderWfTool(); };
    addEventListener('pointermove', e => { if (!pDrag || e.pointerId !== pDrag.id) return; opt.panelW = clampPanelW(pDrag.w0 + e.clientX - pDrag.x0); applyPanelLayout(); saveOpt(); if (wfSel) renderWfTool(); });
    addEventListener('pointerup', endDrag);
    addEventListener('pointercancel', endDrag);
    rz.addEventListener('keydown', e => {
      const step = e.shiftKey ? 40 : 16;
      const next = e.key === 'ArrowLeft' ? opt.panelW - step : e.key === 'ArrowRight' ? opt.panelW + step : e.key === 'Home' ? 260 : e.key === 'End' ? 520 : null;
      if (next === null) return;
      e.preventDefault(); opt.panelW = clampPanelW(next); applyPanelLayout(); saveOpt(); if (wfSel) renderWfTool();
    });
  }
  applyPanelLayout(); }
function syncControls(){
  applyUiTheme();
  applyPanelLayout();
  setTimeout(rangeVals);
  const ro = rangeObj(), g = curGel();
  document.querySelectorAll('[data-opt]').forEach(el => {
    const k = el.dataset.opt, v = RANGE.includes(k) ? ro[k] : opt[k];
    if (el.type === 'checkbox') el.checked = !!v;
    else if (el.type === 'radio') el.checked = el.value === String(v);
    else el.value = v;
  });
  renderKnown();
  if (g) {
    document.querySelectorAll('[data-gel]').forEach(el => { const k = el.dataset.gel, v = k === 'stain' ? (g.stain || 'other') : k === 'sigMode' ? (g.sigMode || '') : g[k]; if (el.type === 'checkbox') el.checked = !!v; else el.value = v != null ? v : ''; });
    const pd = g.prepDef || {}; document.querySelectorAll('[data-gprep]').forEach(el => { const v = pd[el.dataset.gprep]; el.value = v != null ? v : ''; });
    renderLaneTable();
  } else {
    document.querySelectorAll('[data-gprep]').forEach(el => { el.value = ''; });
    renderLanePrepTable();
  }
}
let gelRaf = 0;
function onGel(el){
  const g = curGel(); if (!g) return; const k = el.dataset.gel;
  let v = el.type === 'checkbox' ? el.checked : el.dataset.type === 'num' ? +el.value : el.value;
  if (el.type === 'number') { if (el.value === '') return; v = saneNum(el, +el.value, k); if (v === null) return; if (k === 'nLanes') v = Math.round(v); }
  if (k === 'rot' && g.marks.length) { g.marks = []; toast('Ladder marks cleared because the gel was rotated'); }
  g[k] = v;
  if (k === 'preset') { if (LADDERS[v] && LADDERS[v].v) { g.ladder = LADDERS[v].v; $('#g-ladder').value = g.ladder; } opt.ladder = v; }
  if (k === 'black' && g.white <= v) { g.white = Math.min(255, v + 1); $('#g-white').value = g.white; }
  if (k === 'white' && g.black >= v) { g.black = Math.max(0, v - 1); $('#g-black').value = g.black; }
  if (k === 'black' || k === 'white') g.autoLv = false;
  if (k === 'labels' || k === 'nLanes') { renderLaneTable(); renderList(); }
  if (['rot','fine','cl','cr','ct','cb'].includes(k)) g.trimTouched = true;
  /* after an auto crop, typing one label per lane re-fits the crop to that many lanes (until the trims are moved by hand) */
  if (k === 'labels' && g.autoCropped && !g.trimTouched) { clearTimeout(g._recrop); g._recrop = setTimeout(() => {
    const n = String(g.labels || '').split(',').map(t => t.trim()).filter(Boolean).length; if (n < 2 || n === +g.nLanes) return;
    if (!applyAutoCrop(g, true).err) { ['cl','cr','ct','cb','nLanes'].forEach(q => { const f = document.querySelector(`[data-gel="${q}"]`); if (f) f.value = g[q]; }); renderLaneTable(); renderList(); render(); toast(`Crop refitted to ${g.nLanes} lanes.`); } }, 700); }
  if (k === 'srgbLin') { processGel(g); render(); }
  else if (k === 'stain' || k === 'sigMode') { g._bands = null; render(); }
  else if (['rot','fine','cl','cr','ct','cb','black','white','invert','color'].includes(k)) {
    const geom = ['rot','fine','cl','cr','ct','cb'].includes(k);
    /* while a slider moves, redraw the image only and keep the last bands and ladder; the full analysis runs once it stops */
    g._live = true; cancelAnimationFrame(gelRaf); gelRaf = requestAnimationFrame(() => { processGel(g); render(); });
    clearTimeout(g._settle); g._settle = setTimeout(() => { g._live = false; if (geom && g.autoLv) { autoContrast(g); processGel(g); syncControls(); } render(); }, 240);
  } else render();
}
