/* ---------- construct and expression panel ---------- */
function useOrf(m, quiet){ if (!m || !m.tagSeq) { if (m) { opt.protSeq = m.protSeq; opt.tagSeq = ''; opt.tagPreset = ''; opt.protSrc = prep.gb ? prep.gb.name : ''; applyProt(quiet); } return; }
  const names = m.tagParts.join(' ');
  opt.protSeq = m.protSeq; opt.tagSeq = m.tagSeq; opt.tagPos = m.cterm ? 'C' : 'N'; opt.protSrc = prep.gb ? prep.gb.name : '';
  opt.tagPreset = m.cut && m.cut.k === 'sumo' ? 'sumo' : /GST/.test(names) ? (/His/.test(names) ? 'hisgst' : 'gst') : /MBP/.test(names) ? (/His/.test(names) ? 'hismbp' : 'mbp') : /Trx/.test(names) ? 'trx' : /GFP/.test(names) ? 'gfp' : /^His\d+$/.test(names) ? (m.cut && m.cut.k === 'tev' ? 'histev' : m.cut && m.cut.k === '3c' ? 'his3c' : 'his') : 'custom';
  applyProt(quiet); }
async function loadGenBank(f){
  if (/\.dna$/i.test(f.name)) { toast(`${f.name} is a SnapGene file. In SnapGene choose Export, then GenBank (.gb), and drop that file here.`); return; }
  loadGenBankText(await f.text(), f.name);
}
/* a file and pasted text take the same path; a bad input leaves the construct untouched */
function loadGenBankText(text, fname){
  if (/^\s*>/.test(text)) { toast(`${fname} looks like FASTA, not GenBank. In Benchling choose Export, then GenBank (.gb), or paste the GenBank text.`); return; }
  try { const gb = parseGenBank(text); if (!gb.feats.length) throw new Error('no features');
    const prev = cleanSeq(opt.protSeq) ? {protSeq: opt.protSeq, tagSeq: opt.tagSeq, tagPreset: opt.tagPreset, tagPos: opt.tagPos, protSrc: opt.protSrc} : null;
    if (opt.protSrc && (!struct || opt.protSrc !== struct.code)) { opt.protSeq = ''; opt.tagSeq = ''; opt.tagPreset = ''; }
    prep.gb = gb; prep.on = true; prep.construct = true; const m = constructModel();
    /* the plasmid is what was expressed: its ORF becomes the Protein section's sequence, with a way back */
    if (!m || m.src !== 'gb') { if (prev && !cleanSeq(opt.protSeq)) Object.assign(opt, prev); prep.prevProt = null; }
    else if (!prev) { prep.prevProt = null; useOrf(m, true); }
    else if (prev.protSrc || (m.match && !m.match.ok) || (m.tagSeq && m.tagSeq !== (cleanSeq(prev.tagSeq) || tagPresetSeq(prev.tagPreset, prev.tagPos)))) {
      const diff = m.protSeq !== cleanSeq(prev.protSeq) || (m.tagSeq || '') !== (cleanSeq(prev.tagSeq) || tagPresetSeq(prev.tagPreset, prev.tagPos));
      prep.prevProt = diff ? prev : null; useOrf(m, true);
    } else prep.prevProt = null;
    if (!cur || cur === 'overlay') { if (runs.filter(r => r.inWf).length >= 2) cur = 'workflow'; }
    const nCds = gb.feats.filter(f => f.type === 'CDS').length, badTbl = [...new Set(gb.feats.filter(f => f.type === 'CDS' && !f.tx && f.translTable && f.translTable !== 1 && f.translTable !== 11).map(f => f.translTable))];
    render(); toast((m && m.src === 'gb' ? `Loaded ${gb.name}: ORF of ${m.tx.length} residues${nCds > 1 ? ` (selected from ${nCds} CDS features)` : ''}${m.cut ? `, cut by ${m.cut.name}` : ''}.${prep.prevProt ? ' The Protein section now uses this ORF.' : ''}` : `Loaded ${gb.name}, but found no ORF to draw.`) + (badTbl.length ? ` Skipped CDS with unsupported /transl_table=${badTbl.join(', ')} (only tables 1 and 11 are translated without an explicit /translation).` : '') + (gb.recs > 1 ? ` Only the first of ${gb.recs} records was read.` : '') + (gb.lenBad ? ` Warning: the sequence has ${gb.seq.length} bases but LOCUS says ${gb.len}.` : '')); }
  catch (e) { toast(e.message === 'protein record' ? `${fname} is a protein GenBank record. The Construct section needs a DNA record (plasmid).` : `Could not read ${fname} as GenBank. Export it from SnapGene or Benchling as GenBank (.gb).`); }
}
function renderPrep(){
  const pn = $('#prepPanel'); if (!pn) return;
  syncPrepChargeWarnings();
  document.querySelectorAll('#panel [data-prep]').forEach(el => { if (el === document.activeElement) return; const k = el.dataset.prep; let v = prep[k]; if (el.type === 'checkbox') el.checked = !!v; else { if (Array.isArray(v)) v = v.join(', '); const s = v == null ? '' : String(v); if (el.value !== s) el.value = s; } });
  pn.querySelectorAll('details.sub').forEach(el => el.classList.toggle('off', el.dataset.sub === 'pclv' ? !prep.cleave : !prep.on));
  { const sel = $('#pr-cMethod'); if (sel) {
      if (sel !== document.activeElement) sel.value = prep.cMethod || 'plasmid';
      pn.querySelectorAll('[data-cmethod]').forEach(el => { el.hidden = el.dataset.cmethod !== (prep.cMethod || 'plasmid'); el.style.display = el.hidden ? 'none' : 'flex'; });
  } }
  { const t = $('#pr-trPlasmid'); if (t) t.placeholder = String(prep.name || '').trim() || (prep.gb && prep.gb.name) || 'e.g. pET28-SUMO-NADK'; }
  { const box = $('#prClones'), L = prep.clones || [], sid = (selClone() || {}).id || null;
    const h = (L.length ? `<label class="check"><input type="radio" name="prCloneSel" data-cl="none"${sid ? '' : ' checked'}>No clone selected for expression</label>` : '') + L.map(c => `<div class="row" data-clone="${esc(c.id)}"><label class="f">Clone<input type="text" data-cl="name" placeholder="e.g. colony 3" spellcheck="false"></label><label class="f">Status<select data-cl="status">${Object.entries(CLONE_STATUS).map(([k, t]) => `<option value="${esc(k)}"${k === c.status ? ' selected' : ''}>${t}</option>`).join('')}</select></label><label class="f">Glycerol stock<input type="text" data-cl="stock" placeholder="e.g. box 3, A4"></label><label class="check"${c.status === 'failed' ? ' title="A failed clone cannot be selected. Change its status first."' : ''}><input type="radio" name="prCloneSel" data-cl="sel"${c.id === sid ? ' checked' : ''}${c.status === 'failed' ? ' disabled' : ''}>Used for expression</label><button type="button" class="linkbtn" data-cl="rm">Remove</button></div>`).join('');
    if (box._h !== h) { box._h = h; box.innerHTML = h; }
    box.querySelectorAll('[data-clone]').forEach(row => { const c = L.find(x => x.id === row.dataset.clone); if (!c) return; row.querySelectorAll('input[type=text]').forEach(el => { if (el !== document.activeElement && el.value !== c[el.dataset.cl]) el.value = c[el.dataset.cl]; }); });
    box.querySelectorAll('input[type=radio]').forEach(el => { el.checked = el.dataset.cl === 'none' ? !sid : el.closest('[data-clone]').dataset.clone === sid; }); }
  { const d = protAdded(), sel = $('#pr-protBy'), tot = $('#prProtTot'); if (sel !== document.activeElement) sel.value = d.mode;
    pn.querySelectorAll('[data-protby]').forEach(el => { el.hidden = el.dataset.protby !== d.mode; });
    tot.hidden = !d.tot; tot.textContent = d.tot ? `${d.tot} of protease added` : ''; }
  $('#prSeqOnly').hidden = !!prep.gb; $('#prIndAmt').hidden = prep.indKind === 'auto';
  { const sel = $('#pr-cleaveAfter'), wf = runs.filter(r => r.inWf), cid = cleaveRunId(), h = wf.map((r, k) => `<option value="${esc(r.id)}"${r.id === cid ? ' selected' : ''}>${k + 1}. ${esc(stepTitle(r))}</option>`).join('') || '<option value="">No runs yet</option>';
    if (sel._h !== h) { sel._h = h; sel.innerHTML = h; } if (sel !== document.activeElement) sel.value = cid; $('#pr-protease').placeholder = !String(prep.protease || '').trim() && cleaveProtease() ? `${cleaveProtease()} (construct)` : 'e.g. Ulp1'; } $('#gbClear').hidden = !prep.gb; $('#gbPick').textContent = prep.gb ? 'Load another GenBank file' : 'Load GenBank file';
  const m = prep.gb || cleanSeq(opt.protSeq) ? constructModel() : null, st = $('#gbStatus'); let h = '';
  if (prep.gb) { const badTbl = [...new Set((prep.gb.feats || []).filter(f => f.type === 'CDS' && !f.tx && f.translTable && f.translTable !== 1 && f.translTable !== 11).map(f => f.translTable))];
    if (!m || m.src !== 'gb') h = `No ORF found in ${esc(prep.gb.name)}.` + (badTbl.length ? ` <span class="warnc">Skipped CDS with /transl_table=${esc(badTbl.join(', '))} (only genetic codes 1 and 11 are translated automatically).</span>` : '');
    else { const nCds = (prep.gb.feats || []).filter(f => f.type === 'CDS').length;
      h = `${esc(prep.gb.name)}, ${numOr(prep.gb.len, 0).toLocaleString('en-US')} bp. ORF ${m.tx.length} residues${nCds > 1 ? ` (selected from ${nCds} CDS features)` : ''}, ${fmt(m.mTag, 1)} kDa${m.cut ? `, ${esc(m.cut.name)} site after residue ${m.cterm ? m.segs.find(x => x.kind === 'prot').b : m.segs.find(x => x.kind === 'prot').a - 1}` : ''}${m.prom ? `, ${esc(m.prom)} promoter` : ''}.`;
      const th = m.tx.indexOf('LVPRGS'); if (th >= 0 && !(m.cut && m.cut.k === 'thrombin')) h += ` Also has a thrombin site (LVPRGS, residues ${th + 1} to ${th + 6}).`;
      const mt = m.match, ps = cleanSeq(opt.protSeq);
      if (!ps) h += ' <button type="button" class="linkbtn" id="gbUse">Use this ORF for the Protein section</button>';
      else if (mt && mt.ok && prep.prevProt) h += ` The Protein section now uses this ORF, since it differed from ${esc(prep.prevProt.protSrc || 'your sequence')}. <button type="button" class="linkbtn" id="gbBack">Switch back</button>`;
      else if (mt && mt.ok && m.tagSeq && m.tagSeq !== (cleanSeq(opt.tagSeq) || tagPresetSeq(opt.tagPreset, opt.tagPos))) h += ` <span class="warnc">Its tag differs from the Protein section's.</span> <button type="button" class="linkbtn" id="gbUse">Use the ORF instead</button>`;
      else if (mt && mt.ok && !mt.extra) h += ' Matches the Protein section.';
      else if (mt && mt.ok) h += ` Contains the Protein section's sequence, with ${Math.abs(mt.extra)} residue${Math.abs(mt.extra) === 1 ? '' : 's'} ${mt.extra > 0 ? 'more' : 'fewer'} after the cut.`;
      else if (mt && mt.mm && mt.mm.length) h += ` <span class="warnc">Differs from the Protein section at ${mt.mm.length} position${mt.mm.length === 1 ? '' : 's'} (${esc(mt.mm.slice(0, 4).join(', '))}${mt.mm.length > 4 ? ', …' : ''}).</span> <button type="button" class="linkbtn" id="gbUse">Use the ORF instead</button>`;
      else if (mt) h += ` <span class="warnc">Does not contain the Protein section's sequence.</span> <button type="button" class="linkbtn" id="gbUse">Use the ORF instead</button>`; } }
  else if (m) h = `Drawn from the Protein section${m.tagParts.length ? ` with the ${esc(m.tagParts.join('-'))} tag` : ''}. Load the plasmid's GenBank file to draw its own parts.`;
  else h = '<button type="button" class="linkbtn" id="gbGoProt">Enter protein sequence</button>, or load a GenBank file.';
  if (st._h !== h) { st._h = h; st.innerHTML = h; }
  renderGrowth();
  { const cp = $('#clonePanel'); if (cp) cp.classList.toggle('cl-after', !!(PROJ && curStep === 'transform' && !prep.includeCloning));
    const rst = pn._prep !== prep || pn._proj !== PROJ, srch = !!($('#panelSearch') && $('#panelSearch').value.trim()); pn._prep = prep; pn._proj = PROJ;
    const fold = (id, nd, k, b) => { const d = $('#' + id); if (!d) return; if (rst || d._k !== k || d._b !== b) { d._prep = prep; d._proj = PROJ; d._k = k; d._b = b; d._nd = nd; if (!srch) d.open = nd; } else { if (nd && !d._nd) d.open = true; d._nd = nd; } };
    fold('expMore', hasTxt(prep.od) || hasTxt(prep.exStarter) || hasTxt(prep.exHarvest) || hasTxt(prep.exStore) || prep.expr === false, '');
    fold('lysMore', hasTxt(prep.lysAdd) || hasTxt(prep.lysSet) || hasTxt(prep.clarify) || !!prep.lysLanes || prep.lysis === false, '');
    fold('clvMore', hasTxt(prep.mwco) || hasTxt(prep.dialVol) || hasTxt(prep.dialChanges), prep.cleave ? '1' : '0');
    const mid = curStep.startsWith('man:') ? curStep.slice(4) : '', mm = (prep.manual || []).find(x => x.id === mid);
    fold('manMore', !!(mm && (hasTxt(mm.note) || hasTxt(mm.arrow))), mid, mm);
    fold('finQcMore', hasTxt(prep.qcPurity) || hasTxt(prep.qcMass) || hasTxt(prep.qcActivity) || !!prep.finPanel, '');
    if (!curStep.startsWith('btw:')) ['btwMore', 'btwSplitBox'].forEach(id => { const d = $('#' + id); if (d && (rst || d._k !== '')) { d._prep = prep; d._proj = PROJ; d._k = ''; d._b = null; d._nd = false; if (!srch) d.open = false; } }); }
}
let prepT = 0;
function onPrepInput(e){ const el = e.target, k = el.dataset.prep; if (!k) return;
  if (el.type === 'number' && el.value !== '') { const v = +el.value; if (!isFinite(v) || v < 0 || v > 1e5) { el.setCustomValidity('Enter a positive number'); return; } el.setCustomValidity(''); }
  if (k === 'derivedConstructIds') prep[k] = el.value.split(',').map(s => s.trim()).filter(Boolean);
  else if (k === 'parentConstructId') prep[k] = el.value.trim() || null;
  else prep[k] = el.type === 'checkbox' ? el.checked : el.value;
  /* a ratio being cleared stays on screen */
  if (k === 'ratio') prep.protBy = 'ratio';
  prep.cDetails = prep.cDetails || { digest: {}, overlap: {}, recomb: {} };
  if (k === 'cEnz') { prep.cDetails.digest = prep.cDetails.digest || {}; prep.cDetails.digest.enzymes = el.value; }
  else if (k === 'cOverlap') { prep.cDetails.overlap = prep.cDetails.overlap || {}; prep.cDetails.overlap.overlapBp = el.value; }
  else if (k === 'cRecomb') { prep.cDetails.recomb = prep.cDetails.recomb || {}; prep.cDetails.recomb.sites = el.value; }
  /* typing in a text field redraws once the typing pauses */
  if (['lysBuffer', 'dialBuffer', 'finBuffer'].includes(k)) syncPrepChargeWarnings();
  if (el.type === 'text') { clearTimeout(prepT); prepT = setTimeout(render, 260); return; } if (['on', 'lysLanes', 'lysis', 'cleave'].includes(k)) gels.forEach(g => { g._prepA = null; }); render(); }
$('#panel').addEventListener('input', onPrepInput);
$('#panel').addEventListener('change', onPrepInput);
/* clones: selecting one is explicit, a failed clone cannot be selected, and only a selection fills the glycerol stock field */
function onCloneInput(e){ const el = e.target.closest('[data-cl]'); if (!el || !el.closest('#prClones')) return; const k = el.dataset.cl, row = el.closest('[data-clone]'), c = row && (prep.clones || []).find(x => x.id === row.dataset.clone);
  if (k === 'none') { if (e.type === 'change' && el.checked) { prep.selectedCloneId = null; render(); } return; }
  if (!c) return;
  if (k === 'name' || k === 'stock') { c[k] = el.value; if (k === 'stock' && prep.selectedCloneId === c.id) { prep.trStock = el.value; const ts = $('#pr-trStock'); if (ts && ts !== document.activeElement) ts.value = el.value; } clearTimeout(prepT); prepT = setTimeout(render, 260); return; }
  if (e.type !== 'change') return;
  if (k === 'status') { c.status = cloneSt(el.value); if (c.status === 'failed' && prep.selectedCloneId === c.id) { prep.selectedCloneId = null; toast(`${c.name.trim() || 'That clone'} failed, so no clone is selected for expression now.`); } render(); return; }
  if (k === 'sel' && el.checked) { if (c.status === 'failed') { toast('A failed clone cannot be selected. Change its status first.'); render(); return; }
    prep.selectedCloneId = c.id; if (c.stock.trim()) prep.trStock = c.stock; render(); } }
$('#prepPanel').addEventListener('input', onCloneInput);
$('#prepPanel').addEventListener('change', onCloneInput);
$('#prepPanel').addEventListener('click', e => { const b = e.target.closest('#prCloneAdd, #prClones [data-cl=rm]'); if (!b) return;
  if (b.id === 'prCloneAdd') { prep.clones = (prep.clones || []).concat({id: nextUid('cl'), name: '', status: 'pending', stock: ''}); render(); const L = $('#prClones').querySelectorAll('[data-cl=name]'); if (L.length) L[L.length - 1].focus(); return; }
  const id = b.closest('[data-clone]').dataset.clone; prep.clones = (prep.clones || []).filter(c => c.id !== id); if (prep.selectedCloneId === id) prep.selectedCloneId = null; render(); });
{ let ps = null; const si = $('#panelSearch'); if (si) si.addEventListener('input', () => { const q = si.value.trim(), pn = $('#prepPanel');
  if (q) { if (!ps) ps = {prep, proj: PROJ, list: [...document.querySelectorAll('#prepPanel details.cardtext')].map(d => [d, d.open, !!d._nd, d._k, d._b])};
    else ps.list.forEach(([d, st, nd0, k0, b0]) => { d.open = (ps.prep === prep && ps.proj === PROJ && d._k === k0 && d._b === b0) ? (st || (!!d._nd && !nd0)) : !!d._nd; }); }
  else if (ps) { if (pn && (ps.prep !== prep || ps.proj !== PROJ)) pn._prep = null;
    ps.list.forEach(([d, st, nd0, k0, b0]) => { if (ps.prep === prep && ps.proj === PROJ && d._k === k0 && d._b === b0) { d.open = st; d._nd = nd0; } else { d._prep = null; d._k = null; d._b = undefined; } });
    ps = null; renderPrep(); if (curStep.startsWith('btw:')) btwCarry(); } }); if (si) queueMicrotask(() => si.addEventListener('input', () => { if (PROJ && !si.value.trim()) { const pn = $('#prepPanel'); if (pn) pn.classList.remove('collapsed'); document.querySelectorAll('#prepPanel details.sub:not([hidden])').forEach(d => { d.open = true; }); } })); }
$('#gbPick').addEventListener('click', () => $('#gbFile').click());
$('#gbFile').addEventListener('change', e => { const f = e.target.files[0]; e.target.value = ''; if (f) loadGenBank(f); });
$('#gbPaste').addEventListener('click', () => { const b = $('#gbPasteBox'); b.hidden = !b.hidden; if (!b.hidden) $('#gbText').focus(); });
$('#gbPasteGo').addEventListener('click', () => { const t = $('#gbText').value; if (!t.trim()) { toast('Paste the GenBank text first.'); return; } loadGenBankText(t, 'Pasted text'); });
$('#gbClear').addEventListener('click', () => { prep.gb = null; prep.prevProt = null; render(); });
$('#gbStatus').addEventListener('click', e => { if (e.target.id === 'gbUse') { prep.prevProt = null; useOrf(constructModel()); }
  else if (e.target.id === 'gbBack' && prep.prevProt) { Object.assign(opt, prep.prevProt); prep.prevProt = null; applyProt(); }
  else if (e.target.id === 'gbGoProt') { if (typeof selectStep === 'function' && PROJ && curStep !== 'construct') selectStep('construct'); const p = $('#protPanel'), el = $('#protSeq'); if (p) { p.hidden = false; const d = p.closest('details'); if (d) d.open = true; } if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); } } });
/* OD600 growth monitoring: preserves raw and corrected (raw * dilution) readings, links to expression culture and harvest, never smooths or extrapolates */
let odSeq = 1, odRenderT = 0;
const nextOdId = () => 'gr' + Date.now().toString(36) + '_' + (odSeq++);
const defCultureLabel = () => String(prep.strain || '').trim() ? `${String(prep.strain).trim()} culture` : 'Culture 1';
function syncPrepOdFromGrowth(){
  const ind = (prep.growth || []).find(r => r && r.marker === 'induction' && r.correctedOd != null && isFinite(+r.correctedOd));
  if (!ind) return;
  prep.od = String(+((+ind.correctedOd).toFixed(3)));
  const inp = $('#pr-od');
  if (inp && inp !== document.activeElement) inp.value = prep.od;
}
function renderGrowthSummary(){
  const el = $('#odLinkSummary'); if (!el) return;
  const list = Array.isArray(prep.growth) ? prep.growth : [];
  const sc = selClone(), st = String(prep.strain || '').trim(), md = String(prep.medium || '').trim(), vol = numOr(prep.cultureL, 0), pel = numOr(prep.pellet, 0), hv = String(prep.exHarvest || '').trim();
  const cultDesc = [st ? `E. coli ${st.replace(/^e\.? ?coli\s*/i, '')}` : 'Expression culture', sc && sc.name ? `clone ${sc.name.trim()}` : '', vol > 0 ? `${fmtAuto(vol)} L${md ? ' ' + md : ''}` : md].filter(Boolean).join(', ');
  const harvDesc = [pel > 0 ? `${fmtAuto(pel)} g wet cells` : '', hv].filter(Boolean).join(', ');
  const indPts = list.filter(r => r && r.marker === 'induction' && r.correctedOd != null && isFinite(+r.correctedOd));
  const harvPts = list.filter(r => r && r.marker === 'harvest' && r.correctedOd != null && isFinite(+r.correctedOd));
  const parts = [`Culture: ${cultDesc}`];
  if (harvDesc) parts.push(`Harvest sample: ${harvDesc}`);
  if (indPts.length) parts.push(`Induction OD600 ${(+indPts[indPts.length - 1].correctedOd).toFixed(2)}`);
  if (harvPts.length) parts.push(`Harvest OD600 ${(+harvPts[harvPts.length - 1].correctedOd).toFixed(2)}`);
  el.textContent = parts.join(' · ');
}
function renderGrowthPlots(){
  const gBox = $('#odGrowthPlot'), sBox = $('#odSpecPlot'), figBtn = $('#odFigBtn');
  const list = Array.isArray(prep.growth) ? prep.growth : [], valid = growthValidReadings();
  if (figBtn) figBtn.hidden = !valid.length;
  if (gBox) {
    if (!valid.length) gBox.innerHTML = list.length ? '<p class="hint">Enter elapsed time and raw OD600 to plot the growth curve.</p>' : '<p class="hint">No OD600 readings recorded yet.</p>';
    else gBox.innerHTML = buildGrowthCurveSVG({W: 360, H: 205, fs: 10.5, aw: 1, readings: list});
  }
  if (sBox) {
    const spSvg = buildGrowthSpecSVG({W: 360, H: 165, fs: 10.5, aw: 1, readings: list});
    sBox.hidden = !spSvg;
    sBox.innerHTML = spSvg;
  }
}
function growthCorrDiffPct(r, subBlank){
  if (!r || r.fileCorrectedOd == null || !isFinite(+r.fileCorrectedOd) || (subBlank && odBlankNum(r.blank) != null) || r.rawOd == null || !isFinite(+r.rawOd)) return null;
  const fc = +r.fileCorrectedOd, rc = calcGrowthOd(r.rawOd, r.dilution, r.blank, false);
  if (rc == null) return null;
  const diff = Math.abs(fc - rc);
  if (diff <= 1e-6) return 0;
  if (Math.abs(rc) > 1e-9) return diff > Math.abs(rc) * 0.05 + 1e-9 ? (diff / Math.abs(rc)) * 100 : 0;
  return 100;
}
function renderGrowthWarnings(){
  const el = $('#odWarn'); if (!el) return;
  const list = Array.isArray(prep.growth) ? prep.growth : [], sub = !!prep.growthSubBlank;
  const hi = list.filter(r => r && r.rawOd != null && isFinite(+r.rawOd) && +r.rawOd > 1);
  const disc = list.map(r => ({r, pct: growthCorrDiffPct(r, sub)})).filter(x => x.pct && x.pct > 5);
  const fmtOdHi = v => { const n = +v; if (n > 1 && n < 1.000001) return String(n); const s = n.toFixed(6).replace(/0+$/, '').replace(/\.$/, ''), d = s.includes('.') ? s.length - s.indexOf('.') - 1 : 0; return d < 2 && Math.abs(n) < 10 ? n.toFixed(2) : s; };
  const fmtPct = p => p < 5.005 ? String(+p.toFixed(6)) : p < 5.05 ? p.toFixed(2) : p < 9.95 ? p.toFixed(1) : String(Math.round(p));
  const msgs = [];
  if (hi.length) {
    const vals = hi.slice(0, 3).map(r => fmtOdHi(r.rawOd)).join(', ') + (hi.length > 3 ? ', …' : '');
    msgs.push(`Raw OD600 above 1.0 (${vals}) is outside the typical spectrophotometer linear range, check dilution.`);
  }
  if (disc.length) {
    const x0 = disc[0], fcNum = +x0.r.fileCorrectedOd, rcNum = calcGrowthOd(x0.r.rawOd, x0.r.dilution, x0.r.blank, false);
    let dec = 3; while (dec < 6 && fcNum.toFixed(dec) === rcNum.toFixed(dec)) dec++;
    const fc = fcNum.toFixed(dec), rc = rcNum.toFixed(dec);
    msgs.push(disc.length === 1
      ? `Imported Corrected OD600 (${fc}) differs by more than 5% (${fmtPct(x0.pct)}%) from raw × dilution (${rc}), keeping file value.`
      : `${disc.length} imported Corrected OD600 values differ by more than 5% from raw × dilution (e.g. ${fc} vs ${rc}), keeping file values.`);
  }
  el.textContent = msgs.join(' ');
  el.hidden = !msgs.length;
  document.querySelectorAll('#odTableBody tr').forEach(tr => {
    const r = list.find(x => x.id === tr.dataset.odId); if (!r) return;
    const rawHi = r.rawOd != null && isFinite(+r.rawOd) && +r.rawOd > 1;
    const dp = growthCorrDiffPct(r, sub), hasDisc = !!(dp && dp > 5);
    const inp = tr.querySelector('[data-od="rawOd"]'), cell = tr.querySelector('.od-corr');
    if (inp) { inp.style.borderColor = rawHi ? 'var(--warn)' : ''; inp.title = rawHi ? 'Raw OD600 above 1.0 (outside typical linear range)' : ''; }
    if (cell) { cell.style.color = hasDisc ? 'var(--warn)' : ''; cell.title = hasDisc ? `Imported Corrected (${(+r.fileCorrectedOd).toFixed(3)}) differs by ${fmtPct(dp)}% from raw × dilution` : ''; }
  });
}
function renderGrowth(forceTable){
  if (!Array.isArray(prep.growth)) prep.growth = [];
  const sb = $('#odSubBlank'); if (sb && sb.checked !== !!prep.growthSubBlank) sb.checked = !!prep.growthSubBlank;
  const list = prep.growth, wrap = $('#odTableWrap'), body = $('#odTableBody'), dl = $('#dl-od-cultures');
  if (wrap) wrap.hidden = !list.length;
  if (dl) {
    const names = [...new Set([defCultureLabel(), ...list.map(r => String(r.cultureId || '').trim()).filter(Boolean)])];
    const dh = names.map(n => `<option value="${esc(n)}">`).join('');
    if (dl._h !== dh) { dl._h = dh; dl.innerHTML = dh; }
  }
  if (body) {
    const activeRow = !forceTable && document.activeElement && document.activeElement.closest('#odTableBody tr');
    if (activeRow) {
      const r = list.find(x => x.id === activeRow.dataset.odId);
      const cell = activeRow.querySelector('.od-corr');
      if (r && cell) cell.textContent = r.correctedOd != null && isFinite(+r.correctedOd) ? (+r.correctedOd).toFixed(3) : '—';
    } else {
      const html = list.map(r => `<tr data-od-id="${esc(r.id)}">` +
        `<td><input type="text" data-od="timestamp" value="${esc(r.timestamp || '')}" placeholder="YYYY-MM-DD HH:MM" aria-label="Timestamp"></td>` +
        `<td><input type="number" step="any" min="0" data-od="elapsed" value="${esc(r.elapsed ?? '')}" placeholder="0" aria-label="Elapsed hours"></td>` +
        `<td><input type="text" data-od="cultureId" list="dl-od-cultures" value="${esc(r.cultureId || '')}" placeholder="${esc(defCultureLabel())}" aria-label="Culture ID"></td>` +
        `<td><input type="number" step="any" min="0" data-od="rawOd" value="${esc(r.rawOd ?? '')}" placeholder="0.00" aria-label="Raw OD600"></td>` +
        `<td><input type="number" step="any" min="0.0001" data-od="dilution" value="${esc(r.dilution ?? 1)}" placeholder="1" aria-label="Dilution factor"></td>` +
        `<td class="od-corr">${r.correctedOd != null && isFinite(+r.correctedOd) ? (+r.correctedOd).toFixed(3) : '—'}</td>` +
        `<td><input type="text" data-od="blank" value="${esc(r.blank ?? '')}" placeholder="0.00" aria-label="Blank"></td>` +
        `<td><input type="text" data-od="instrument" value="${esc(r.instrument || '')}" placeholder="Spectrophotometer" aria-label="Instrument"></td>` +
        `<td><input type="text" data-od="operator" value="${esc(r.operator || '')}" placeholder="Initials" aria-label="Operator"></td>` +
        `<td><select data-od="marker" aria-label="Marker"><option value="">—</option>${OD_MARKERS.map(([k, lbl]) => `<option value="${esc(k)}"${r.marker === k ? ' selected' : ''}>${lbl}</option>`).join('')}</select></td>` +
        `<td><input type="text" data-od="notes" value="${esc(r.notes || '')}" placeholder="Notes" aria-label="Notes"></td>` +
        `<td><button type="button" class="xbtn" data-od-del="${esc(r.id)}" title="Remove reading" aria-label="Remove reading">×</button></td>` +
        `</tr>`).join('');
      if (body._h !== html) { body._h = html; body.innerHTML = html; }
    }
  }
  renderGrowthWarnings();
  renderGrowthSummary();
  renderGrowthPlots();
}
function parseOdClockHours(s){
  const str = String(s || '').trim(); if (!str) return null;
  const d = Date.parse(str); if (isFinite(d)) return d / 3600000;
  const m = str.match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  return m ? (+m[1]) + (+m[2])/60 + (+(m[3] || 0))/3600 : null;
}
function parseGrowthCSV(text){
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim() && !l.trim().startsWith('#'));
  if (lines.length < 2) return [];
  const l0 = lines[0], d = (l0.match(/\t/g) || []).length >= 1 && (l0.match(/\t/g) || []).length >= (l0.match(/,/g) || []).length ? '\t' : (l0.match(/;/g) || []).length > (l0.match(/,/g) || []).length ? ';' : ',';
  const heads = splitRow(l0, d).map(h => h.trim()), low = heads.map(h => h.toLowerCase().replace(/\s+/g, ' '));
  const col = re => low.findIndex(h => re.test(h));
  const cTs = col(/^(timestamp|date ?time|time|date)$/);
  const cEl = col(/^(elapsed|elapsed time|elapsed \(h\)|elapsed time \(h\)|time \(h\)|hours|hr|t \(h\))$/);
  const cElMin = col(/^(elapsed \(min\)|time \(min\)|minutes|mins?)$/);
  const cCult = col(/^(culture|culture id|flask|condition|sample|sample name|strain)$/);
  const cRaw = col(/^(raw|raw od|raw od600|od600 raw|raw a600|a600 raw)$/);
  const cCorr = col(/^(corrected|corrected od|corrected od600|corr\.? od600|od600 corrected)$/);
  const cOd = col(/^(od600|od 600|od|a600|600 ?nm|absorbance)$/);
  const cDil = col(/^(dilution|dilution factor|dil|df)$/);
  const cBlank = col(/^(blank|blank od|blank od600|ref)$/);
  const cInst = col(/^(instrument|spectrophotometer|device|reader)$/);
  const cOp = col(/^(operator|analyst|user|by)$/);
  const cMark = col(/^(marker|event|milestone|stage)$/);
  const cNotes = col(/^(notes?|comments?|remarks?)$/);
  const wlCols = [];
  heads.forEach((h, idx) => {
    const m = h.trim().match(/^(\d{3}(?:\.\d+)?)\s*(?:nm)?$/i);
    if (m && +m[1] >= 190 && +m[1] <= 900) wlCols.push({idx, w: +m[1]});
  });
  const hasSpecCols = wlCols.length >= 5 && wlCols.some(q => Math.abs(q.w - 600) <= 2);
  if (cRaw < 0 && cCorr < 0 && cOd < 0 && !hasSpecCols) return [];
  const pNum = v => { const s = String(v ?? '').trim(); if (!s) return null; const n = +s.replace(',', '.'); return isFinite(n) ? n : null; };
  const t0ByCult = new Map(), out = [];
  for (let i = 1; i < lines.length; i++) {
    const row = splitRow(lines[i], d);
    if (!row.length || row.every(c => !String(c || '').trim())) continue;
    const cell = idx => idx >= 0 ? String(row[idx] ?? '').trim() : '';
    const cult = cell(cCult) || defCultureLabel();
    const ts = cell(cTs);
    let el = cEl >= 0 ? pNum(cell(cEl)) : null;
    if (el == null && cElMin >= 0) { const em = pNum(cell(cElMin)); if (em != null) el = +(em / 60).toFixed(4); }
    if (el == null && ts) {
      const hVal = parseOdClockHours(ts);
      if (hVal != null) {
        if (!t0ByCult.has(cult)) t0ByCult.set(cult, hVal);
        el = +((hVal - t0ByCult.get(cult))).toFixed(4);
      }
    }
    if (el == null) el = out.filter(x => x.cultureId === cult).length;
    const dilVal = cDil >= 0 ? pNum(cell(cDil)) : null;
    const dilution = dilVal != null && dilVal > 0 ? dilVal : 1;
    let spec = null, spec600 = null;
    if (hasSpecCols) {
      const wl = [], ab = [];
      wlCols.forEach(q => { const v = pNum(row[q.idx]); if (v != null) { wl.push(q.w); ab.push(v); } });
      if (wl.length >= 5) {
        spec = {wl, ab};
        let bi = -1, bd = 99;
        wl.forEach((w, k) => { const df = Math.abs(w - 600); if (df < bd) { bd = df; bi = k; } });
        if (bi >= 0 && bd <= 2) spec600 = ab[bi];
      }
    }
    let rawOd = cRaw >= 0 ? pNum(cell(cRaw)) : null;
    const corrCell = cCorr >= 0 ? pNum(cell(cCorr)) : null;
    if (rawOd == null && cOd >= 0) rawOd = pNum(cell(cOd));
    if (rawOd == null && spec600 != null) rawOd = spec600;
    if (rawOd == null && corrCell == null) continue;
    out.push(normalizeGrowthRow({
      id: nextOdId(), timestamp: ts, elapsed: el, cultureId: cult,
      rawOd, dilution, correctedOd: corrCell, fileCorrectedOd: corrCell,
      blank: cell(cBlank), instrument: cell(cInst), operator: cell(cOp),
      marker: cell(cMark), notes: cell(cNotes), spec
    }, out.length, !!prep.growthSubBlank));
  }
  return out;
}
function specAt600(wl, ab){
  if (!Array.isArray(wl) || !Array.isArray(ab) || !wl.length) return null;
  let bi = -1, bd = Infinity;
  wl.forEach((w, i) => { const df = Math.abs(w - 600); if (df < bd) { bd = df; bi = i; } });
  if (bi >= 0 && bd <= 0.6) return ab[bi];
  for (let i = 0; i < wl.length - 1; i++) {
    const w0 = wl[i], w1 = wl[i + 1];
    if ((w0 <= 600 && w1 >= 600) || (w1 <= 600 && w0 >= 600)) {
      const f = w1 === w0 ? 0 : (600 - w0) / (w1 - w0);
      return +(ab[i] + f * (ab[i + 1] - ab[i])).toFixed(6);
    }
  }
  return bi >= 0 && bd <= 2 ? ab[bi] : null;
}
function parseGrowthNanoDrop(text){
  const lines = String(text || '').replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim());
  if (!lines.length) return [];
  const hs = lines.reduce((a, l, i) => (/^wavelength/i.test(l.trim()) && /absorbance/i.test(l) && a.push(i), a), []);
  if (hs.length) {
    const isMeta = l => { const c = l.split(/\t|,/)[0].trim(); return c && !c.startsWith('//') && isNaN(parseFloat(c)); };
    const starts = hs.map((h, k) => { const lo = k ? hs[k - 1] + 1 : 0; let st = h; while (st > lo && h - st < 3 && isMeta(lines[st - 1])) st--; return k ? st : 0; });
    const out = [], baseLen = (prep.growth || []).length;
    hs.forEach((h, k) => {
      const blk = lines.slice(starts[k], k + 1 < hs.length ? starts[k + 1] : lines.length);
      const hi = blk.findIndex(l => /^wavelength/i.test(l.trim()) && /absorbance/i.test(l));
      if (hi < 0) return;
      const nm = hi > 0 ? blk[0].trim() : '', when = hi > 1 ? blk[1].trim() : '';
      const wl = [], ab = [];
      blk.slice(hi + 1).forEach(l => {
        const c = l.split(/\t|,/).map(x => x.trim());
        if (!c[0] || c[0].startsWith('//')) return;
        const w = ndNum(c[0]), v = ndNum(c[1]);
        if (w != null && v != null && w >= 190 && w <= 900) { wl.push(w); ab.push(v); }
      });
      const rawOd = specAt600(wl, ab);
      if (rawOd == null) return;
      out.push(normalizeGrowthRow({
        id: nextOdId(), timestamp: when, elapsed: baseLen + out.length,
        cultureId: defCultureLabel(), rawOd, dilution: 1, correctedOd: rawOd,
        blank: '', instrument: 'NanoDrop', operator: '',
        marker: normOdMarker(nm), notes: nm,
        spec: wl.length >= 2 ? {wl, ab} : null
      }, out.length, !!prep.growthSubBlank));
    });
    if (out.length) return out;
  }
  const csvRows = parseGrowthCSV(text);
  if (csvRows.length) return csvRows.map(r => Object.assign(r, {instrument: r.instrument || 'NanoDrop'}));
  return [];
}
function exportGrowthCSV(){
  const list = Array.isArray(prep.growth) ? prep.growth : [];
  if (!list.length) { toast('No OD600 readings to export'); return; }
  const rows = [['Timestamp', 'Elapsed time (h)', 'Culture ID', 'Raw OD600', 'Dilution factor', 'Corrected OD600', 'Blank', 'Instrument', 'Operator', 'Marker', 'Notes']];
  list.forEach(r => rows.push([
    r.timestamp || '', r.elapsed ?? '', r.cultureId || '',
    r.rawOd ?? '', r.dilution ?? 1, r.correctedOd ?? '',
    r.blank ?? '', r.instrument || '', r.operator || '', r.marker || '', r.notes || ''
  ]));
  const csv = rows.map(r => r.map(v => csvQuote(v ?? '')).join(',')).join('\r\n');
  saveFile(`${safe(prep.name || prep.strain || (PROJ && PROJ.name) || 'expression')}_OD600_growth.csv`, csv);
}
function onGrowthEdit(e){
  const el = e.target;
  if (el && el.id === 'odSubBlank') {
    const on = !!el.checked;
    if (!!prep.growthSubBlank === on) return;
    prep.growthSubBlank = on;
    (prep.growth = Array.isArray(prep.growth) ? prep.growth : []).forEach(r => { if (r) r.correctedOd = rowCorrectedOd(r, on); });
    syncPrepOdFromGrowth();
    renderGrowth(true);
    render();
    queueSave();
    return;
  }
  const row = el && el.closest && el.closest('#odTableBody tr');
  if (!row || !el.dataset || !el.dataset.od) return;
  const list = prep.growth = Array.isArray(prep.growth) ? prep.growth : [];
  const r = list.find(x => x.id === row.dataset.odId); if (!r) return;
  const k = el.dataset.od, val = el.value, sub = !!prep.growthSubBlank;
  if (k === 'rawOd') {
    r.rawOd = val === '' || !isFinite(+val) ? null : +val;
    r.fileCorrectedOd = null;
    r.correctedOd = rowCorrectedOd(r, sub);
  } else if (k === 'dilution') {
    const dv = val === '' || !isFinite(+val) || +val <= 0 ? 1 : +val;
    r.dilution = dv;
    if (r.rawOd != null) r.fileCorrectedOd = null;
    r.correctedOd = rowCorrectedOd(r, sub);
  } else if (k === 'blank') {
    r.blank = val;
    if (sub && r.rawOd != null) r.fileCorrectedOd = null;
    r.correctedOd = rowCorrectedOd(r, sub);
  } else if (k === 'elapsed') {
    r.elapsed = val === '' || !isFinite(+val) ? null : +val;
  } else if (k === 'marker') {
    r.marker = normOdMarker(val);
    r.harvestLink = r.marker === 'harvest';
  } else if (k === 'timestamp') {
    r.timestamp = val;
    if (r.elapsed == null && val.trim()) {
      const hNow = parseOdClockHours(val), first = list.find(x => x !== r && (x.cultureId || '') === (r.cultureId || '') && parseOdClockHours(x.timestamp) != null);
      if (hNow != null && first) {
        const elNew = +((hNow - parseOdClockHours(first.timestamp)) + (numOr(first.elapsed, 0))).toFixed(2);
        if (elNew >= 0) { r.elapsed = elNew; const ei = row.querySelector('[data-od="elapsed"]'); if (ei && ei !== document.activeElement) ei.value = String(elNew); }
      }
    }
  } else {
    r[k] = val;
  }
  const cell = row.querySelector('.od-corr');
  if (cell) cell.textContent = r.correctedOd != null && isFinite(+r.correctedOd) ? (+r.correctedOd).toFixed(3) : '—';
  renderGrowthWarnings();
  if (k === 'rawOd' || k === 'dilution' || k === 'blank' || k === 'marker') syncPrepOdFromGrowth();
  clearTimeout(odRenderT);
  odRenderT = setTimeout(() => {
    renderGrowthSummary();
    renderGrowthPlots();
    refreshPaperFig();
    queueSave();
  }, 80);
}
$('#prepPanel').addEventListener('input', onGrowthEdit);
$('#prepPanel').addEventListener('change', onGrowthEdit);
$('#prepPanel').addEventListener('click', e => {
  const del = e.target.closest('[data-od-del]');
  if (del) {
    prep.growth = (prep.growth || []).filter(r => r.id !== del.dataset.odDel);
    renderGrowth(true);
    if (cur === 'growth' && !growthValidReadings().length) cur = PROJ ? 'step:expr' : 'overlay';
    render(); queueSave(); return;
  }
  if (e.target.closest('#odAddBtn')) {
    const list = prep.growth = Array.isArray(prep.growth) ? prep.growth : [], last = list[list.length - 1];
    const nextEl = last && last.elapsed != null && isFinite(+last.elapsed) ? +(+last.elapsed + 1).toFixed(2) : 0;
    list.push(normalizeGrowthRow({
      id: nextOdId(), timestamp: '', elapsed: nextEl,
      cultureId: (last && last.cultureId) || defCultureLabel(),
      rawOd: null, dilution: 1, correctedOd: null,
      blank: last ? last.blank : '', instrument: last ? last.instrument : '', operator: last ? last.operator : '',
      marker: '', notes: '', spec: null
    }, list.length, !!prep.growthSubBlank));
    renderGrowth(true);
    const rows = document.querySelectorAll('#odTableBody tr');
    if (rows.length) { const inp = rows[rows.length - 1].querySelector('[data-od="rawOd"]'); if (inp) inp.focus(); }
    queueSave(); return;
  }
  if (e.target.closest('#odCsvBtn')) { $('#odCsvFile').click(); return; }
  if (e.target.closest('#odNdBtn')) { $('#odNdFile').click(); return; }
  if (e.target.closest('#odExportCsvBtn')) { exportGrowthCSV(); return; }
  if (e.target.closest('#odFigBtn')) { if (growthValidReadings().length) { cur = 'growth'; render(); } return; }
});
$('#odCsvFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const rows = parseGrowthCSV(decode(await f.arrayBuffer()));
  if (!rows.length) { toast(`No OD600 readings found in ${f.name}`); return; }
  prep.growth = (prep.growth || []).concat(rows);
  syncPrepOdFromGrowth();
  renderGrowth(true); render(); queueSave();
  toast(`Imported ${rows.length} OD600 reading${rows.length === 1 ? '' : 's'} from ${f.name}`);
});
$('#odNdFile').addEventListener('change', async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  const rows = parseGrowthNanoDrop(decode(await f.arrayBuffer()));
  if (!rows.length) { toast(`No 600 nm OD reading found in ${f.name}`); return; }
  prep.growth = (prep.growth || []).concat(rows);
  syncPrepOdFromGrowth();
  renderGrowth(true); render(); queueSave();
  toast(`Attached ${rows.length} NanoDrop reading${rows.length === 1 ? '' : 's'} from ${f.name}`);
});
/* structure figure: Cα trace of the asymmetric unit, turned so its longest axis runs across, colored by chain, with a 10 Å bar */
function eig3(A){ const a = A.map(r => r.slice()), V = [[1,0,0],[0,1,0],[0,0,1]];
  for (let it = 0; it < 50; it++) { let p = 0, q = 1; if (Math.abs(a[0][2]) > Math.abs(a[p][q])) { p = 0; q = 2; } if (Math.abs(a[1][2]) > Math.abs(a[p][q])) { p = 1; q = 2; } if (Math.abs(a[p][q]) < 1e-9) break;
    const th = 0.5*Math.atan2(2*a[p][q], a[q][q] - a[p][p]), c = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k < 3; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c*x - s*y; a[k][q] = s*x + c*y; }
    for (let k = 0; k < 3; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c*x - s*y; a[q][k] = s*x + c*y; }
    for (let k = 0; k < 3; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c*x - s*y; V[k][q] = s*x + c*y; } }
  return [0, 1, 2].map(i => ({val: a[i][i], vec: [V[0][i], V[1][i], V[2][i]]})).sort((u, v) => v.val - u.val); }
const STRUCT_COLS = ['#0072B2', '#D55E00', '#009E73', '#CC79A7', '#E69F00', '#56B4E9', '#8C564B', '#1a1a1a'];
function projectStruct(st){
  if (!st || !Array.isArray(st.chains) || !st.chains.length) return null;
  if (st._proj) return st._proj;
  const all = st.chains.flatMap(c => c.ca); if (!all.length) return null;
  const mu = [0, 1, 2].map(k => all.reduce((t, p) => t + p[k], 0)/all.length), C = [[0,0,0],[0,0,0],[0,0,0]];
  all.forEach(p => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += (p[i] - mu[i])*(p[j] - mu[j]); });
  const E = eig3(C), pr = p => E.map(e => (p[0] - mu[0])*e.vec[0] + (p[1] - mu[1])*e.vec[1] + (p[2] - mu[2])*e.vec[2]);
  const P = st.chains.map(c => c.ca.map(pr));
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  P.forEach(ch => ch.forEach(q => { if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; if (q[2] < z0) z0 = q[2]; if (q[2] > z1) z1 = q[2]; }));
  /* back to front, far segments paler and thinner */
  const segs = []; st.chains.forEach((c, ci) => { const q = P[ci]; for (let i = 1; i < q.length; i++) { const d = Math.hypot(...[0, 1, 2].map(j => c.ca[i][j] - c.ca[i-1][j])); if (d > 4.6) continue; segs.push({a: q[i-1], b: q[i], z: (q[i-1][2] + q[i][2])/2, c, ci}); } });
  segs.sort((u, v) => u.z - v.z);
  const out = {P, x0, x1, y0, y1, z0, z1, segs, totalPts: all.length};
  Object.defineProperty(st, '_proj', {value: out, configurable: true});
  return out;
}
function structThumbMeta(st){
  const pr = projectStruct(st); if (!pr || !pr.segs.length) return null;
  const W = 64, H = 44, pad = 3.5, dx = Math.max(1, pr.x1 - pr.x0), dy = Math.max(1, pr.y1 - pr.y0);
  const kk = Math.min((W - 2*pad)/dx, (H - 2*pad)/dy), ox = (W - dx*kk)/2, oy = (H - dy*kk)/2, dz = (pr.z1 - pr.z0) || 1;
  const stride = Math.max(1, Math.ceil(pr.totalPts / 120)), maxD = 4.6*stride + (stride > 1 ? 2.2 : 0), raw = [];
  st.chains.forEach((c, ci) => { const q = pr.P[ci]; for (let i = stride; i < q.length; i += stride) {
    const p0 = i - stride, d = Math.hypot(...[0, 1, 2].map(j => c.ca[i][j] - c.ca[p0][j])); if (d > maxD) continue;
    raw.push({a: q[p0], b: q[i], z: (q[p0][2] + q[i][2])/2, ci}); } });
  raw.sort((u, v) => u.z - v.z);
  const segs = raw.map(g => [+(ox + (g.a[0] - pr.x0)*kk).toFixed(1), +(oy + (pr.y1 - g.a[1])*kk).toFixed(1), +(ox + (g.b[0] - pr.x0)*kk).toFixed(1), +(oy + (pr.y1 - g.b[1])*kk).toFixed(1), g.ci, +((pr.z1 - g.z)/dz).toFixed(2)]);
  return {code: st.code || '', kda: +(auMass(st).all/1000).toFixed(1), chains: st.chains.length, res: st.res || '', segs};
}
function buildStructThumb(src, w, h){
  const tm = src && Array.isArray(src.chains) ? structThumbMeta(src) : src;
  if (!tm || !Array.isArray(tm.segs) || !tm.segs.length) return '';
  const cols = opt.palette === 'gray' ? PAL.gray : STRUCT_COLS;
  return `<svg class="struct-thumb-svg" width="${w || 48}" height="${h || 34}" viewBox="0 0 64 44" aria-hidden="true"><g stroke-linecap="round" fill="none">${tm.segs.map(g => { const c = cols[(g[4] || 0) % cols.length], t = g[5] || 0; return `<line x1="${g[0]}" y1="${g[1]}" x2="${g[2]}" y2="${g[3]}" stroke="${lerpHex(c, '#ffffff', 0.48*t)}" stroke-width="${r2(1.45 - 0.5*t)}"/>`; }).join('')}</g></svg>`;
}
function buildStructSVG(st){
  const pr = projectStruct(st); if (!pr) return {svg: null, geo: null};
  const S = style({}), {W, fs} = S, {x0, x1, y0, y1, z0, z1, segs} = pr;
  const cols = opt.palette === 'gray' ? PAL.gray : STRUCT_COLS;
  const estW = (str, f, bold) => {
    const t = String(str == null ? '' : str); let u = 0;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (c === 'W' || c === 'M' || c === '%' || c === '@') u += 0.96;
      else if ('GOQmw—≈±'.includes(c)) u += 0.82;
      else if (c >= 'A' && c <= 'Z' && c !== 'I' && c !== 'J') u += 0.74;
      else if ('il1.,:;|!\'` \u00a0'.includes(c)) u += 0.32;
      else if ('IJftj()[]/-–'.includes(c)) u += 0.42;
      else u += 0.60;
    }
    return u * f * (bold ? 1.10 : 1.04);
  };
  const splitToks = (raw, maxW, f, bold) => {
    const pcs = [];
    String(raw == null ? '' : raw).trim().split(/\s+/).filter(Boolean).forEach((w, wi) => {
      if (estW(w, f, bold) <= maxW) { pcs.push({s: w, sp: wi ? ' ' : ''}); return; }
      (w.match(/[^_\-/.:;,]+[_\-/.:;,]*/g) || [w]).forEach((seg, si) => {
        let rest = seg, first = true;
        while (rest) {
          const sp = wi && !si && first ? ' ' : '';
          if (estW(rest, f, bold) <= maxW) { pcs.push({s: rest, sp}); break; }
          let k = 1; while (k < rest.length && estW(rest.slice(0, k + 1), f, bold) <= maxW) k++;
          pcs.push({s: rest.slice(0, k), sp}); rest = rest.slice(k); first = false;
        }
      });
    });
    return pcs;
  };
  const wrapFit = (raw, maxW, f, maxL, bold) => {
    const pcs = splitToks(raw, maxW, f, bold), out = []; let cur = '';
    pcs.forEach(p => {
      const cand = cur ? cur + p.sp + p.s : p.s;
      if (!cur || estW(cand, f, bold) <= maxW) cur = cand;
      else { out.push(cur); cur = p.s; }
    });
    if (cur || !out.length) out.push(cur);
    if (maxL && out.length > maxL) {
      let last = out[maxL - 1];
      while (last.length > 1 && estW(last + '…', f, bold) > maxW) last = last.slice(0, -1).trimEnd();
      return out.slice(0, maxL - 1).concat(last + '…');
    }
    return out;
  };
  const ents = st.ents.filter(e => st.chains.some(c => c.ent === e.id)), pad = fs*0.8, innerW = Math.max(fs*2, W - 2*pad), lf = fs*0.9, lh = lf*1.3, sw = fs*0.8, th = fs*1.25;
  const m = auMass(st), codeTxt = String(st.code || ''), metaTxt = ` asymmetric unit, ${st.chains.length} chain${st.chains.length === 1 ? '' : 's'}, ${fmt(m.all/1000, 1)} kDa`;
  let tLines;
  if (estW(codeTxt, fs, true) + estW(metaTxt, fs, false) <= innerW) tLines = [{b: codeTxt, r: metaTxt}];
  else {
    tLines = wrapFit(codeTxt, innerW, fs, 0, true).map(b => ({b, r: ''}));
    splitToks(metaTxt.trim(), innerW, fs, false).forEach(p => {
      const cur = tLines[tLines.length - 1], sep = cur.r ? p.sp : (cur.b ? ' ' : ''), candR = cur.r + sep + p.s;
      if ((cur.b || cur.r) && estW(cur.b, fs, true) + estW(candR, fs, false) > innerW) tLines.push({b: '', r: p.s});
      else cur.r = candR;
    });
    if (tLines.length > 3) {
      tLines = tLines.slice(0, 3); const last = tLines[2];
      while ((last.r.length + last.b.length) > 1 && estW(last.b, fs, true) + estW(last.r, fs, false) + estW('…', fs, !last.r) > innerW) {
        if (last.r) last.r = last.r.slice(0, -1).trimEnd(); else last.b = last.b.slice(0, -1).trimEnd();
      }
      if (last.r) last.r += '…'; else last.b += '…';
    }
  }
  const titleH = fs*1.9 + (tLines.length - 1)*th;
  /* legend: one entry per entity, swatches for its chains, then its name and mass wrapped to the figure width */
  const leg = ents.map(e => { const cs = st.chains.filter(c => c.ent === e.id), nSw = Math.min(cs.length, 8);
    const txt = `${cs.length > 1 ? 'Chains' : 'Chain'} ${cs.map(c => c.id).join(', ')}: ${e.desc || 'entity ' + e.id}${e.fw ? `, ${e.n > 1 ? e.n + ' × ' : ''}${fmt(e.fw/1000, 1)} kDa` : ''}`;
    const legW = Math.max(lf*2, W - pad - (pad + nSw*fs*1.0 + fs*0.2));
    return {e, cs, lines: wrapFit(txt, legW, lf, 3, false)}; });
  const barH = fs*1.9, legH = leg.reduce((t, g) => t + g.lines.length*lh + lf*0.35, 0);
  const k = innerW/((x1 - x0) || 1), plotH = Math.min((y1 - y0)*k, W*1.1), kk = Math.min(k, plotH/((y1 - y0) || 1)), H = titleH + plotH + barH + legH + pad;
  const ox = (W - (x1 - x0)*kk)/2, X = q => ox + (q[0] - x0)*kk, Y = q => titleH + (y1 - q[1])*kk;
  const lw = Math.max(0.6, Math.min(1.6, kk*1.1)), col = c => cols[st.chains.indexOf(c) % cols.length];
  const s = [svgHead(W, H)]; if (opt.bg) s.push(`<rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>`);
  tLines.forEach((ln, i) => s.push(`<text x="${r2(pad)}" y="${r2(fs*1.2 + i*th)}">${ln.b ? `<tspan font-weight="bold">${esc(ln.b)}</tspan>` : ''}${esc(ln.r)}</text>`));
  s.push(`<g stroke-linecap="round" fill="none">`);
  segs.forEach(g => { const t = (z1 - g.z)/((z1 - z0) || 1); s.push(`<line x1="${r2(X(g.a))}" y1="${r2(Y(g.a))}" x2="${r2(X(g.b))}" y2="${r2(Y(g.b))}" stroke="${lerpHex(col(g.c), '#ffffff', 0.55*t)}" stroke-width="${r2(lw*(1.15 - 0.45*t))}"/>`); });
  s.push('</g>');
  const by = titleH + plotH + fs*0.7, barA = [10, 5, 2, 1].find(a => a*kk <= innerW*0.6) || 1, bl = Math.min(innerW, barA*kk), bf = fs*0.85, bTxt = `${barA} Å`, bHalf = estW(bTxt, bf, false)/2 + 1, bx = Math.min(W - bHalf, Math.max(bHalf, W - pad - bl/2));
  s.push(`<line x1="${r2(W - pad - bl)}" y1="${r2(by)}" x2="${r2(W - pad)}" y2="${r2(by)}" stroke="#000000" stroke-width="${r2(S.aw*1.4)}"/><text x="${r2(bx)}" y="${r2(by + fs*1.0)}" text-anchor="middle" font-size="${r2(bf)}">${bTxt}</text>`);
  let yy = titleH + plotH + barH + lf;
  leg.forEach(g => { let xx = pad; g.cs.slice(0, 8).forEach(c => { s.push(`<rect x="${r2(xx)}" y="${r2(yy - sw*0.9)}" width="${r2(sw)}" height="${r2(sw)}" rx="${r2(sw*0.2)}" fill="${col(c)}"/>`); xx += fs*1.0; });
    g.lines.forEach((l, j) => s.push(`<text x="${r2(xx + fs*0.2)}" y="${r2(yy + j*lh)}" font-size="${r2(lf)}">${esc(l)}</text>`)); yy += g.lines.length*lh + lf*0.35; });
  s.push('</svg>');
  return {svg: s.join(''), geo: {W, H, struct: true}};
}

