/* ---------- UI: gel buttons, band table, lane profiles and figure clicks ---------- */
/* gel buttons */
function renderBandTable(g){
  const lanes = gelBands(g), cal = calib(g), el = $('#bandTable');
  $('#g-bandUndo').disabled = !(g && g.bandHist && g.bandHist.length);
  if (!g.pix) { el.innerHTML = ''; renderRecoveryMatrix(g); return; }
  const LLt = laneLinks(), anyT = (g.tags || []).some(t => isProt(t.kind)), anyG = (g.tags || []).some(t => t.kind === 'tagged') || !!cleavePlan(g), anyC = (g.tags || []).some(t => t.kind === 'contam'), fys = lanes.map(ln => ln.marker ? null : laneFracYield(g, ln.i)), anyFY = fys.some(Boolean);
  const head = `<tr><th>Lane</th><th>Label</th><th>Goes with</th><th>Target (kDa)</th>${anyG ? '<th>Tagged (kDa)</th><th>Cleaved</th>' : ''}<th>Purity</th>${anyFY ? '<th>Fraction (mg)</th><th title="Estimated pure target in this fraction divided by total loaded/chromatogram protein (not whole-step recovery)">Fraction yield (% of load)</th>' : ''}<th>Bands, strongest first: apparent MW (kDa) and % of lane</th></tr>`;
  const rows = lanes.map((ln, idx) => { const a = laneAssign(g, ln.i), r = runs.find(x => x.id === a), m = !r && manSteps().find(x => x.id === a), sn = !r ? (PREP_LANE.includes(a) ? PREP_NAME[a] : m ? manObj(m).name : '') : '', fy = fys[idx];
    const who = a === 'marker' ? 'Ladder' : r ? `<span title="${esc(r.name)}">${esc(shortRunName(r))}</span>` : sn ? esc(sn) : '';
    if (ln.marker) { const mk = g.marks.slice().sort((p, q) => p.y - q.y).map(m => m.kda).join(', '); return `<tr><td>${ln.i + 1}</td><td>${esc(ln.label)}</td><td>${who}</td><td></td>${anyG ? '<td></td><td></td>' : ''}<td></td>${anyFY ? '<td></td><td></td>' : ''}<td style="text-align:left">${mk ? 'marked: ' + mk : 'not marked yet'}</td></tr>`; }
    const pu = lanePurity(g, ln);
    const bs = ln.bands.slice().sort((p, q) => q.area - p.area).map(b => { const t = tagOf(g, ln.i, b), txt = `${esc(mwText(g, b.mw))} (${fmt(b.pct, 0)}%${b.sat ? ', saturated' : ''})`;
      const kn = t ? [] : knownShown(g, ln.i, b);
      const cls = (t ? (t.kind === 'target' ? ' t' : t.kind === 'tagged' ? ' g' : ' c') : kn.length ? ({contam: ' k', freetag: ' k', cleaved: ' kc', uncleaved: ' ku'})[kn[0].kind] || ' kl' : '') + (b.manual ? ' m' : '') + (b.sat ? ' sat' : '');
      const kt = kn.length ? ` <em class="kn">${kn[0].kind === 'label' ? '' : '≈ '}${esc(kn.slice(0, 2).map(k => k.name).join(' or '))}</em>` : '';
      return `<span class="bchip${cls}" role="button" tabindex="0" data-bl="${ln.i}" data-by="${b.yRot}" title="${b.sat ? 'Saturated: stain reached pixel minimum, intensity reading is low. ' : ''}${kn.length ? esc('Size matches ' + kn.map(k => k.name + ' (' + k.kda + ' kDa' + (k.app ? ', runs near ' + k.app : '') + ', ' + (k.src || 'your list') + ')').join(' or ') + ` within ±${fmt(kn.tol, 0)}%. A size match is not an identification. `) : ''}Click to cycle: unmarked, untagged target, tagged form, contaminant${b.manual ? ' (added by hand)' : ''}">${txt}${kt}<span class="bx" data-bdel="1" role="button" aria-label="Remove this band">×</span></span>`; }).join('');
    return `<tr><td>${ln.i + 1}</td><td>${esc(ln.label)}</td><td>${who}</td><td>${pu && pu.mws.length ? pu.mws.map(m => esc(mwText(g, m))).join(', ') : ''}</td>${anyG ? `<td>${pu && pu.tmws.length ? pu.tmws.map(m => esc(mwText(g, m))).join(', ') : ''}</td><td${pu && pu.cleavedEst ? ' title="Estimated from bands matching the expected cleaved and uncleaved sizes"' : ''}>${pu && pu.cleaved != null ? (pu.cleavedEst ? '~' : '') + fmt(pu.cleaved, 0) + '%' : ''}</td>` : ''}<td><strong${LLt.get(g.id + ':' + ln.i) ? ` style="color:${lerpHex(LLt.get(g.id + ':' + ln.i).color, '#000000', 0.2)}"` : ''}>${pu && pu.purity != null ? fmt(pu.purity, 1) + '%' : ''}</strong>${pu && pu.needCon && anyC ? '<span title="No contaminant is marked for this lane">–</span>' : ''}</td>${anyFY ? `<td>${fy && fy.mg != null ? fmt(fy.mg, 2) : ''}</td><td>${fy && fy.yield != null ? fmt(fy.yield, 1) + '%' : ''}</td>` : ''}<td style="text-align:left;white-space:normal">${bs || 'none detected'}</td></tr>`; }).join('');
  const hint = `<tr><td colspan="6" class="empty-row">Click a band chip to cycle it through unmarked, untagged target, tagged form and contaminant for that lane only. × (or Delete) removes the band. Dashed chips were added by hand.</td></tr>`;
  const cols = (anyG ? 8 : 6) + (anyFY ? 2 : 0);
  const anySat = lanes.some(ln => !ln.marker && ln.bands.some(b => b.sat));
  const isDark = !!(g && !g.invert && gelRawMedian(g) < 64);
  const darkHint = isDark ? 'Dark background: check Invert (#g-invert) under Crop and contrast. ' : '';
  const note = darkHint + (anySat ? 'Saturated bands read low, so a shorter exposure gives truer percentages. ' : '') + (!cal ? (g.marks.length >= 2 ? 'Check the ladder: ' + (calibBad(g).length ? 'marks ' + calibBad(g).join(', ') + ' kDa are at the same position or out of order. ' : '') + 'Each band must have a distinct position, with sizes decreasing from top to bottom.' : 'Find or mark the ladder to get sizes in kDa.') : !anyT ? 'Mark the target band to estimate purity.' : !anyC && opt.purBase === 'tagged' ? 'Mark one contaminant band to calculate purity.' : '');
  const r2 = ladderRSquared(g), fit = r2 == null ? '' : `<tr><td colspan="${cols}" class="empty-row">Ladder calibration linear fit R&sup2;: ${fmt(r2, 3)}</td></tr>`;
  const loadWarns = gelLoadWarnings(g), warnRow = loadWarns.length ? `<tr><td colspan="${cols}" class="empty-row warnc">${esc(loadWarns.join(' · '))}</td></tr>` : '';
  el.innerHTML = head + rows + fit + warnRow + (note ? `<tr><td colspan="${cols}" class="empty-row">${note}</td></tr>` : '');
  const bdh = $('#bandDarkHint'); if (bdh) bdh.hidden = !isDark;
  renderLaneProfiles(g);
  renderRecoveryMatrix(g);
}
/* lane profiles (#2187): the curve behind each lane's band percentages. One lane shows the stain measured, the background taken off and the bands;
   several overlay what is left after their backgrounds. Display only: it reads laneProfile and gelBands and changes neither */
const lpName = l => String(l.label || '').trim() || String(l.i + 1), lpPick = new WeakMap(), lpDash = ['', '6 3', '2 2', '8 3 2 3'];
function laneProfileSvg(g, pick, W){
  const P = g.pix, all = gelBands(g), L = 46, R = W - 12, leg = pick.length > 1 ? pick.map(i => ({i, w: 34 + lpName(all[i]).length*7})) : []; let lx = L, ly = 14; leg.forEach(q => { if (lx + q.w > R && lx > L) { lx = L; ly += 16; } q.x = lx; q.y = ly; lx += q.w + 8; });
  const T = leg.length ? ly + 34 : 34, H = T + 226, Bt = H - 40, one = pick.length === 1, n = P.h, X = y => r2(L + (R - L)*(y + 0.5)/n), pal = growthPalette();
  const D = pick.map((i, k) => ({i, k, ln: all[i], q: laneProfile(g, i, true), col: pal[k % pal.length], dash: lpDash[Math.floor(k/pal.length) % lpDash.length]}));
  const mx = Math.max(1e-6, ...D.map(d => arrMax(one ? d.q.sm : d.q.sig)))*1.06, Y = v => r2(Bt - (Bt - T)*v/mx), path = a => Array.from(a, (v, y) => (y ? 'L' : 'M') + X(y) + ' ' + Y(v)).join('');
  const t = (x, y, s, o) => `<text x="${r2(x)}" y="${r2(y)}" font-size="11" fill="#1a1a1a" ${o || 'text-anchor="middle"'}>${esc(s)}</text>`, s = [], c = g.crop;
  s.push(`<rect width="${W}" height="${H}" fill="#ffffff"/>`);
  if (calib(g)) { let last = -99; g.marks.filter(m => m.kda > 0).sort((a, b) => a.y - b.y).forEach(m => { const x = X((m.y - c.t)/(c.b - c.t)*n - 0.5); if (x < L || x > R) return; s.push(`<line x1="${x}" x2="${x}" y1="${T}" y2="${Bt}" stroke="#d0d0d0" stroke-width="0.7"/>`); if (x - last > 24 && x > L + 22) { s.push(t(x, T - 6, fmtAuto(m.kda))); last = x; } }); s.push(t(L - 4, T - 6, 'kDa', 'text-anchor="start"')); }
  leg.forEach((q, k) => { const d = D[k]; s.push(`<line x1="${r2(q.x)}" x2="${r2(q.x + 22)}" y1="${q.y - 4}" y2="${q.y - 4}" stroke="${d.col}" stroke-width="2"${d.dash ? ` stroke-dasharray="${d.dash}"` : ''}/>`, t(q.x + 27, q.y, lpName(d.ln), 'class="lp-leg" text-anchor="start"')); });
  D.forEach(d => { if (one) { s.push(`<path d="${path(d.q.sm)}${Array.from(d.q.bg, (v, y) => [y, v]).reverse().map(([y, v]) => 'L' + X(y) + ' ' + Y(v)).join('')}Z" fill="${d.col}" fill-opacity="0.15"/>`, `<path class="lp-bg" d="${path(d.q.bg)}" fill="none" stroke="#8C564B" stroke-width="1.2" stroke-dasharray="4 3"/>`); }
    s.push(`<path class="lp-curve" data-lane="${d.i}" d="${path(one ? d.q.sm : d.q.sig)}" fill="none" stroke="${d.col}" stroke-width="1.5"${d.dash ? ` stroke-dasharray="${d.dash}"` : ''}/>`);
    if (one) { let last = -99; d.ln.bands.slice().sort((a, b) => a.row - b.row).forEach(b => { const x = X(b.row), y = Y(d.q.sm[b.row]); s.push(`<path class="lp-band" data-row="${b.row}" d="M${r2(x - 4)} ${r2(y - 9)}h8L${x} ${r2(y - 2)}Z" fill="#1a1a1a"/>`); if (x - last > 19) { s.push(t(Math.min(R - 12, x), y - 12 < T + 4 ? y + 14 : y - 12, fmt(b.pct, 0) + '%', y - 12 < T + 4 ? 'text-anchor="start" dx="8"' : 'text-anchor="middle"')); last = x; } }); } });
  s.push(`<path d="M${L} ${T}V${Bt}H${R}" fill="none" stroke="#1a1a1a" stroke-width="1.2"/>`, t(L, Bt + 15, 'top of gel', 'text-anchor="start"'), t(R, Bt + 15, 'bottom', 'text-anchor="end"'), t((L + R)/2, H - 8, 'Distance run'));
  s.push(`<text transform="translate(16 ${(T + Bt)/2}) rotate(-90)" text-anchor="middle" font-size="11" fill="#1a1a1a">Stain (arbitrary units)</text>`);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial, Helvetica, sans-serif" role="img" aria-label="${esc('Stain along ' + D.map(d => 'lane ' + (d.i + 1)).join(', '))}">${s.join('')}</svg>`;
}
function lpLanesOf(g){ const all = gelBands(g); let p = lpPick.get(g); if (!p) { const f = all.find(l => l.bands.length) || all.find(l => !l.marker) || all[0]; lpPick.set(g, p = new Set(f ? [f.i] : [])); } return all.map(l => l.i).filter(i => p.has(i)); }
function renderLaneProfiles(g){
  const box = $('#laneProf'); box.hidden = !(g && g.pix); if (box.hidden || !box.open) return;
  const pick = lpLanesOf(g), pal = growthPalette(), had = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.lp : null;
  $('#lpLanes').innerHTML = gelBands(g).map(l => { const k = pick.indexOf(l.i); return `<label><input type="checkbox" data-lp="${l.i}"${k < 0 ? '' : ' checked'}>${k < 0 ? '' : `<svg width="22" height="8" aria-hidden="true"><line x2="22" y1="4" y2="4" stroke="${pal[k % pal.length]}" stroke-width="2.5" stroke-dasharray="${lpDash[Math.floor(k/pal.length) % lpDash.length] || 'none'}"/></svg>`}${esc(lpName(l))}</label>`; }).join('');
  if (had != null) { const f = $(`#lpLanes [data-lp="${had}"]`); if (f) f.focus(); }
  $('#lpPlot').innerHTML = pick.length ? laneProfileSvg(g, pick, Math.max(300, Math.round(box.clientWidth) || 640)) : '';
  $('#lpSave').disabled = !pick.length;
  $('#lpNote').textContent = !pick.length ? 'Select a lane to plot.' : pick.length > 1 ? 'Background taken off each lane.' : 'Solid: stain measured. Dashed: background taken off. Triangles: bands, with % of lane.';
}
$('#laneProf').addEventListener('toggle', () => renderLaneProfiles(curGel()));
$('#lpLanes').addEventListener('change', e => { const g = curGel(), i = e.target.dataset.lp; if (!g || i == null) return; lpLanesOf(g); const p = lpPick.get(g); if (e.target.checked) p.add(+i); else p.delete(+i); renderLaneProfiles(g); });
$('#lpSave').addEventListener('click', () => { const g = curGel(), pick = g ? lpLanesOf(g) : []; if (pick.length) saveFile('lane_profiles.svg', laneProfileSvg(g, pick, 640)); });
window.addEventListener('resize', () => { if ($('#laneProf').open && !$('#bandPanel').hidden) renderLaneProfiles(curGel()); });
document.querySelectorAll('[data-tagmode]').forEach(b => b.addEventListener('click', () => { tagMode = b.dataset.tagmode; if (tagMode) marking = null; render(); }));
function chipAct(e){
  const ch = e.target.closest('.bchip'); if (!ch) return; const g = curGel(); if (!g) return;
  const i = +ch.dataset.bl, y = +ch.dataset.by, ln = gelBands(g)[i], b = ln && ln.bands.find(x => Math.abs(x.yRot - y) < 1e-9); if (!b) return;
  const ed = g.edits || (g.edits = {added: [], removed: []});
  if (e.target.closest('[data-bdel]')) { bandSnap(g); removeBand(g, i, b); render(); return; }
  bandSnap(g);
  const cyc = ['none', 'target', 'tagged', 'contam'], curK = (tagOf(g, i, b) || {}).kind || 'none', next = cyc[(cyc.indexOf(curK) + 1) % cyc.length];
  const tol = numOr(opt.tagTol, 2)/100*(g.crop.b - g.crop.t);
  g.tags = (g.tags || []).filter(t => !(t.lane === i && Math.abs(t.y - b.yRot) <= tol));
  g.tags.push({kind: next, y: b.yRot, lane: i}); render();
}
$('#bandTable').addEventListener('click', chipAct);
$('#bandTable').addEventListener('keydown', e => { const ch = e.target.closest('.bchip'); if (!ch) return;
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); chipAct(e); }
  else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); const bx = ch.querySelector('[data-bdel]'); if (bx) chipAct({target: bx}); } });
$('#cleaveApply').addEventListener('click', () => {
  const g = curGel(); if (!g) return; const cp = cleavePlan(g); if (!cp) { toast('Enter the protein size, or mark its band as the target first.'); return; }
  const med = a => { const q = a.slice().sort((u, v) => u - v), k = q.length >> 1; return q.length % 2 ? q[k] : (q[k-1] + q[k])/2; };
  const hits = {cleaved: [], uncleaved: []};
  gelBands(g).forEach(ln => { if (!ln.marker) ln.bands.forEach(b => { if (b.pct < numOr(opt.knownMin, 5)) return; const k = knownFor(g, ln.i, b).find(x => hits[x.kind]); if (k) hits[k.kind].push(b.yRot); }); });
  g.tags = g.tags || []; let n = 0;
  if (hits.uncleaved.length && !String(opt.taggedName || '').trim()) { opt.taggedName = `${cp.tagName}-${String(opt.targetName || '').trim() || 'protein'}`; syncControls(); }
  bandSnap(g);
  if (hits.cleaved.length && !g.tags.some(t => t.kind === 'target' && t.lane == null)) { g.tags.push({kind: 'target', y: med(hits.cleaved), lane: null}); n++; }
  if (hits.uncleaved.length && !g.tags.some(t => t.kind === 'tagged' && t.lane == null)) { g.tags.push({kind: 'tagged', y: med(hits.uncleaved), lane: null}); n++; }
  render(); toast(n ? 'Marked the suggested bands. Check them on the gel and adjust with the band chips.' : 'No new strong matches to mark.');
});
$('#knownList').addEventListener('click', e => { const b = e.target.closest('[data-kdel]'); if (!b) return; opt.known.splice(+b.dataset.kdel, 1); renderKnown(); render(); });
$('#knownAdd').addEventListener('click', () => { opt.known.unshift({name: 'New protein', kda: 50, kind: 'label', on: true, src: 'added by you'}); renderKnown(); render(); const f = $('#kn-nm0'); if (f) { f.focus(); f.select(); } });
$('#knownReset').addEventListener('click', () => { opt.known = KNOWN_DEFAULT.map(k => Object.assign({}, k)); renderKnown(); render(); });
$('#g-editReset').addEventListener('click', () => { const g = curGel(); if (!g) return; bandSnap(g); g.edits = {added: [], removed: []}; g.tags = (g.tags || []).filter(t => t.kind !== 'none'); render(); });
$('#g-tagClear').addEventListener('click', () => { const g = curGel(); if (!g) return; bandSnap(g); g.tags = []; render(); });
$('#g-bandReset').addEventListener('click', () => { const g = curGel(); if (!g) return; bandSnap(g); g.edits = {added: [], removed: []}; g.tags = []; g._bands = null; tagMode = ''; render(); toast('Bands reset to what detection found. Undo brings your edits back.'); });
$('#g-bandUndo').addEventListener('click', () => { const g = curGel(); if (!g) return; if (bandUndo(g)) render(); else toast('Nothing to undo.'); });
$('#g-autoLadder').addEventListener('click', () => {
  const g = curGel(); if (!g) return; marking = null; g.marksManual = false; g._ladKey = null;
  const r = autoLadder(g); g._ladKey = null; if (r.err) { g.ladderMsg = r.err; toast(r.err); render(); return; }
  render(); toast(`Matched ${r.n} of ${r.of} ladder sizes to ${r.found} detected bands. Check the kDa marks against the gel.`);
});
function buildBandCsvString(g){
  if (!g) return '';
  const q = csvQuote, bl = gelBands(g), fys = bl.map(ln => ln.marker ? null : laneFracYield(g, ln.i)), anyFY = fys.some(Boolean), sigM = effGelSigMode(g);
  const lines = [['Gel','Lane','Label','Goes with','Band','Estimated size (kDa)','% of lane','Saturated','Marked as','Possible identity (size match)','Lane purity (%)','Purity basis','Cleaved in lane (%)','Position (fraction of trimmed height)'].concat(anyFY ? ['Fraction protein (mg)','Fraction yield (%)'] : []).concat(['v_eff_uL','c_buf_final_X','v_frac_mL','frac_loaded_pct','area_per_uL','area_total_frac','est_load_ug','signal_mode']).join(',')];
  bl.forEach((ln, idx) => { if (ln.marker) return; const a = laneAssign(g, ln.i), r = runs.find(x => x.id === a), m = !r && manSteps().find(x => x.id === a), sn = r ? r.name : PREP_LANE.includes(a) ? PREP_NAME[a] : m ? manObj(m).name : '', fy = fys[idx], ld = ln.load || laneLoadInfo(g, ln.i);
    const pu = lanePurity(g, ln), basis = opt.purBase === 'tagged' ? 'target + marked contaminants' : 'all stain in lane';
    ln.bands.forEach((b, k) => { const t = tagOf(g, ln.i, b);
      lines.push([q(g.name), ln.i + 1, q(ln.label), q(sn), k + 1, b.mw == null ? '' : mwText(g, b.mw), b.pct.toFixed(2), b.sat ? 'yes' : '', t ? ({target: 'target (untagged)', tagged: 'tagged form', contam: 'contaminant'})[t.kind] : '', q(t ? '' : knownFor(g, ln.i, b).map(k => k.name).join(' / ')), pu && pu.purity != null ? pu.purity.toFixed(1) : '', pu && pu.purity != null ? q(basis) : '', pu && pu.cleaved != null ? pu.cleaved.toFixed(1) : '', ((b.yRot - g.crop.t)/(g.crop.b - g.crop.t)).toFixed(4)].concat(anyFY ? [fy && fy.mg != null ? fy.mg.toFixed(4) : '', fy && fy.yield != null ? fy.yield.toFixed(2) : ''] : []).concat([ld.vEff != null && isFinite(ld.vEff) ? ld.vEff.toFixed(3) : '', ld.cBufFinal != null && isFinite(ld.cBufFinal) ? ld.cBufFinal.toFixed(2) : '', ld.vFracMl != null && isFinite(ld.vFracMl) ? ld.vFracMl.toFixed(3) : '', ld.fracLoadedPct != null && isFinite(ld.fracLoadedPct) ? ld.fracLoadedPct.toFixed(4) : '', b.areaConc != null && isFinite(b.areaConc) ? b.areaConc.toFixed(2) : '', b.areaPool != null && isFinite(b.areaPool) ? b.areaPool.toFixed(1) : '', b.estUg != null && isFinite(b.estUg) ? b.estUg.toFixed(3) : '', sigM]).join(',')); }); });
  return lines.length < 2 ? '' : lines.join('\r\n');
}
$('#bandCsv').addEventListener('click', () => {
  const g = curGel(); if (!g) return;
  const csv = buildBandCsvString(g);
  if (!csv) return toast('No bands detected yet');
  saveFile(`bands_${safe(g.name)}.csv`, csv);
});
$('#g-autoCrop').addEventListener('click', () => { const g = curGel(); if (!g) return; const r = applyAutoCrop(g); if (!r.err) { $('#g-cropUndo').hidden = false; g.autoCropped = true; g.trimTouched = false; } syncControls(); render(); });
$('#g-cropUndo').addEventListener('click', () => { const g = curGel(); if (!g || !g.cropPrev) return; Object.assign(g, g.cropPrev); g.cropPrev = null; processGel(g); if (g.autoLv) { autoContrast(g); processGel(g); } $('#g-cropUndo').hidden = true; syncControls(); render(); });
$('#g-auto').addEventListener('click', () => { const g = curGel(); if (!g) return; g.autoLv = true; autoContrast(g); processGel(g); syncControls(); render(); });
$('#g-match').addEventListener('click', () => { const g = curGel(); if (!g) return; g.assign = []; g._auto = null; renderLaneTable(); renderList(); render();
  const n = gelLabels(g).filter((_, i) => { const a = laneAssign(g, i); return a && a !== 'marker'; }).length, na = Object.keys((g._auto && g._auto.amb) || {}).length;
  toast((n ? `Matched ${n} lane${n === 1 ? '' : 's'} to runs from their labels.` : 'No lane labels match a fraction name.') + (na ? ` ${na} lane${na === 1 ? ' names a fraction' : 's name fractions'} found in more than one run, so pick ${na === 1 ? 'its run' : 'their runs'} in the lane list or set each run's pooled fractions.` : n ? '' : ' Pick runs in the lane list.')); });
$('#g-fill').addEventListener('click', () => {
  const g = curGel(); if (!g) return; const labs = gelLabels(g); let used = 0, short = 0;
  runs.forEach(r => { const idx = lanesFor(g, r.id); if (!idx.length) return; used++;
    const set = shadeSet(r); let fr;
    if (set.size) fr = [...set].sort((a,b)=>a-b).map(i => fracName(r, i));
    else { const a = runAuto(r), lo = numOr(r.xmin, a.lo), hi = numOr(r.xmax, a.hi); fr = fracSegments(r, uvOf(r).xs[uvOf(r).xs.length-1]).filter(s => !s.waste && s.b > lo && s.a < hi).map(s => fracName(r, s.i)); }
    const tgt = idx.filter(li => !labs[li] || /^\d+$/.test(labs[li])); tgt.forEach((li, k) => { if (fr[k]) labs[li] = fr[k]; }); if (fr.length > tgt.length) short++; });
  if (!used) { toast('Assign lanes to runs in the lane list first'); return; }
  lanesFor(g, 'marker').forEach(i => { if (!labs[i]) labs[i] = 'M'; });
  g.labels = labs.join(', '); syncControls(); renderList(); render();
  toast(short ? 'Filled the blank and numbered lanes. Some runs have more pooled fractions than lanes, so check the labels.' : 'Filled the blank and numbered lanes from each run. Named lanes like Lysate were kept.');
});
function updatePrompt(){
  const el = $('#markPrompt'), g = marking && gels.find(x => x.id === marking.gelId);
  $('#g-skip').hidden = !g; $('#g-mark').textContent = g ? 'Stop marking' : 'Mark ladder bands';
  document.querySelectorAll('[data-tagmode]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tagmode === tagMode)));
  if (!g && (tagMode === 'add' || tagMode === 'remove') && curGel()) { el.hidden = false; el.textContent = tagMode === 'add'
    ? 'Click in a lane where a band is missing to add it. It snaps to the darkest point nearby.'
    : 'Click a band to remove it from the table, labels and purity.'; $('#toast').classList.toggle('overlap', !el.hidden); return; }
  if (!g && tagMode === 'tagged' && curGel()) { el.hidden = false; el.textContent = 'Click a band to mark it as the tagged form of your protein (purple). It is marked at that position in every lane. Shift-click marks one lane only. Click again to unmark.'; $('#toast').classList.toggle('overlap', !el.hidden); return; }
  if (!g && tagMode && curGel()) { el.hidden = false; el.textContent = tagMode === 'target'
    ? 'Click a band to mark it as your untagged protein (green). It is marked at that position in every lane. Shift-click marks one lane only. Click again to unmark.'
    : 'Click a band to mark it as a contaminant (red). It is marked at that position in every lane. Shift-click marks one lane only. Click again to unmark.'; $('#toast').classList.toggle('overlap', !el.hidden); return; }
  if (!g || cur !== g.id) { el.hidden = true; $('#toast').classList.remove('overlap'); return; }
  const vals = ladderVals(g);
  if (marking.idx >= vals.length) { marking = null; el.hidden = true; $('#g-skip').hidden = true; $('#g-mark').textContent = 'Mark ladder bands'; toast('Ladder marked'); $('#toast').classList.remove('overlap'); return; }
  el.hidden = false; el.textContent = `Click the ${vals[marking.idx]} kDa band in the marker lane (${marking.idx + 1} of ${vals.length})`;
  $('#toast').classList.toggle('overlap', !el.hidden);
}
$('#g-mark').addEventListener('click', () => {
  const g = curGel(); if (!g) return;
  if (marking) { if (g.marks.length < 2 && marking.prev && marking.prev.length) { g.marks = marking.prev; g.marksManual = marking.prevMan; g.ladderMsg = marking.prevMsg; } g._bands = null; marking = null; render(); return; }
  if (!ladderVals(g).length) { toast('Enter the ladder band sizes first'); return; }
  marking = {gelId: g.id, idx: 0, prev: g.marks.slice(), prevMan: g.marksManual, prevMsg: g.ladderMsg}; g.marks = []; g.marksManual = true; g._bands = null; g.ladderMsg = 'Marked by hand. Auto-detect ladder switches back to automatic.'; tagMode = ''; render();
});
$('#g-skip').addEventListener('click', () => { if (marking) { marking.idx++; render(); } });
$('#g-undo').addEventListener('click', () => { const g = curGel(); if (!g) return; if (marking && marking.gelId === g.id) { if (!marking.idx) return; marking.idx--; if (g.marks.length && g.marks[g.marks.length - 1].idx === marking.idx) { g.marks.pop(); g._bands = null; } render(); return; } if (!g.marks.length) return; g.marksManual = true; g.marks.pop(); g._bands = null; render(); });
$('#g-clear').addEventListener('click', () => { const g = curGel(); if (!g) return; g.marksManual = true; g.ladderMsg = 'Marks cleared. Auto-detect ladder switches back to automatic.'; g.marks = []; if (marking) marking.idx = 0; render(); });

/* figure clicks: peak labels, ladder marking, hover readout */
/* what the run recorded at x (#2178): UV as recorded (before any baseline or smoothing of the picture), the fraction, and %B.
   Interpolated between points, and left out past the end of a curve */
function runReadout(run, x){
  const at = cv => { if (!cv || !cv.xs || cv.xs.length < 2) return null; const X = cv.xs, k = lowerBound(X, x); if (x < X[0] || k >= X.length) return null; if (X[k] === x || k === 0) return cv.ys[k]; const f = (x - X[k-1])/((X[k] - X[k-1]) || 1); return cv.ys[k-1] + (cv.ys[k] - cv.ys[k-1])*f; };
  const uv = run.uvs && run.uvs.length ? uvOf(run) : null, u = at(uv), b = at(run.grad), s = uv && (run.fracs || []).length ? fracSegments(run, uv.xs[uv.xs.length - 1]).find(q => x >= q.a && x < q.b) : null;
  return [`${x.toFixed(2)} ${xUnit(run)}`, u != null && isFinite(u) ? `UV ${fmtAuto(u)} mAU` : '', s ? s.label : '', b != null && isFinite(b) ? `${fmt(b, 0)} %B` : ''].filter(Boolean).join('   '); }
function svgPoint(e){ const svg = paper.querySelector('svg'); if (!svg || !G) return null; const m = svg.getScreenCTM(); if (!m) return null; return new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); }
function chartAt(){ if (!G || G.cal) return null; if (G.run && G.L !== undefined) return {g: G, ox: 0, oy: G.oyMain || 0, run: curRun()}; if (G.chart) return G.chart; if (G.L !== undefined) return {g: G, ox: 0, oy: G.oyMain || 0, run: null}; return null; }
const invx = X => G.xlo + (X - G.L)/(G.R - G.L)*(G.xhi - G.xlo);
function allInsets(){ return !G ? [] : G.zoomInsets && G.zoomInsets.length ? G.zoomInsets : G.zoomInset ? [Object.assign({ox: 0, oy: 0}, G.zoomInset)] : []; }
paper.addEventListener('mousemove', e => {
  const ro = $('#readout'), zs = allInsets();
  if (zs.length) {
    const p = svgPoint(e);
    for (let i = 0; p && i < zs.length; i++) {
      const zi = zs[i], act = insetHit({x: p.x - (zi.ox || 0), y: p.y - (zi.oy || 0)}, zi);
      if (act && act !== 'move') { ro.textContent = 'drag to resize inset (Shift to unlock aspect ratio)'; return; }
      if (act === 'move') { ro.textContent = 'drag inset to position'; return; }
    }
  }
  const c = chartAt(); if (!c) { ro.textContent = ''; return; }
  const p = svgPoint(e); if (!p) return; const g = c.g, lx = p.x - c.ox, ly = p.y - c.oy;
  if (lx < g.L || lx > g.R || ly < g.T || ly > g.B) { ro.textContent = ''; return; }
  const xv = g.xlo + (lx - g.L)/(g.R - g.L)*(g.xhi - g.xlo), yv = g.y0 + (g.B - ly)/(g.B - g.T)*(g.y1 - g.y0);
  if (c.run) { ro.textContent = runReadout(c.run, xv) + (drag ? '' : '   drag to integrate'); return; }
  ro.textContent = `x ${xv.toFixed(g.run ? 2 : 3)}` + (g.run || opt.mode === 'overlay' ? `   y ${fmtAuto(yv)}` : '') + (c.run ? '   drag to integrate' : '');
});
