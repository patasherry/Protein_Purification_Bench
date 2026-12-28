/* ---------- editing the workflow figure in place: click a panel for its title, arrow note, width and gel size ---------- */
function wfItem(id){ if (!id) return null; const r = runs.find(x => x.id === id); if (r) return {kind: 'run', r, step: 'run:' + id, title: r.stepName || '', auto: guessStep(r) || r.name, arrow: r.note || '', w: numOr(r.wfW, 1), gz: numOr(r.gelZ, 1), gel: gelsFor(r).length > 0, obj: r, ox: numOr(r.wfDx, 0), oy: numOr(r.wfDy, 0), zoom: !!r.wfZoom, zs: r.wfZoomStyle === 'panel' ? 'panel' : 'inset'};
  if (String(id).startsWith('nc:')) { const rid = id.slice(3), b = (prep.btw || {})[rid]; if (!b) return null; return {kind: 'nc', b, step: 'btw:' + rid, title: b.title || '', auto: 'Concentrated', arrow: b.arrow || '', w: numOr(b.wfW, 0.85), gel: false, ox: numOr(b.wfDx, 0), oy: numOr(b.wfDy, 0)}; }
  if (String(id).startsWith('assay:')) { const aid = id.slice(6), a = assays.find(x => x && String(x.id) === aid); if (!a) return null; return {kind: 'assay', a, step: id, title: a.name || '', auto: 'Activity assay', w: numOr(a.wfW, 1), gel: false, noArrow: true, ox: numOr(a.wfDx, 0), oy: numOr(a.wfDy, 0)}; }
  const m = manSteps().find(x => x.id === id); if (m) { const o = manObj(m); return {kind: 'man', m, step: 'man:' + id, title: m.name || '', auto: manDefName(m), arrow: m.arrow || '', w: numOr(m.wfW, 1), gz: numOr(m.gelZ, 1), gel: gelsFor(o).length > 0, obj: o, ox: numOr(m.wfDx, 0), oy: numOr(m.wfDy, 0)}; }
  if (id === 'wfstruct') return {kind: 'prep', k: 'struct', step: 'construct', title: (prep.titles || {}).struct || '', auto: PREP_NAME.struct, gel: false, noArrow: true, noW: false, w: numOr(prep.structWfW, 1), ox: wfPos('struct').wfDx, oy: wfPos('struct').wfDy};
  if (['construct', 'transform', 'expr', 'lysis', 'cleave', 'final'].includes(id)) { const defW = id === 'cleave' ? 1.2 : id === 'construct' ? 1.1 : id === 'expr' ? 1 : id === 'final' ? 0.9 : 0.85, defT = id === 'cleave' ? ((p => p ? `${p} cleavage` : 'Protease cleavage')(cleaveProtease())) : (PREP_NAME[id] || id);
    return {kind: 'prep', k: id, step: id, title: (prep.titles || {})[id] || '', auto: defT, w: numOr((prep.wfW || {})[id], defW), gel: false, noArrow: true, ox: wfPos(id).wfDx, oy: wfPos(id).wfDy}; }
  return null; }
function wfSet(it, f, v){ if (f === 'off') { const dx = Math.round(v.dx*100)/100, dy = Math.round(v.dy*100)/100, o = it.kind === 'nc' ? it.b : it.kind === 'man' ? it.m : it.kind === 'run' ? it.r : it.kind === 'assay' ? it.a : null;
    if (!o) { prep.wfOff = Object.assign({}, prep.wfOff); if (dx || dy) prep.wfOff[it.k] = {dx, dy}; else delete prep.wfOff[it.k]; } else if (dx || dy) { o.wfDx = dx; o.wfDy = dy; } else { delete o.wfDx; delete o.wfDy; } }
  else if (it.kind === 'run') { const r = it.r; if (f === 'title') r.stepName = v; else if (f === 'arrow') r.note = v; else if (f === 'w') r.wfW = v; else if (f === 'gz') r.gelZ = v; else if (f === 'zoom') r.wfZoom = v; else if (f === 'zs') { if (v === 'panel') r.wfZoomStyle = 'panel'; else delete r.wfZoomStyle; } }
  else if (it.kind === 'nc') { const b = it.b; if (f === 'title') b.title = v; else if (f === 'arrow') b.arrow = v; else if (f === 'w') b.wfW = v; }
  else if (it.kind === 'man') { const m = it.m; if (f === 'title') m.name = v; else if (f === 'arrow') m.arrow = v; else if (f === 'w') m.wfW = v; else if (f === 'gz') m.gelZ = v; }
  else if (it.kind === 'assay') { if (f === 'title') it.a.name = v; else if (f === 'w') it.a.wfW = v; }
  else if (it.kind === 'prep') { if (f === 'title') prep.titles = Object.assign({}, prep.titles, {[it.k]: v}); else if (f === 'w') { if (it.k === 'struct') prep.structWfW = v; else prep.wfW = Object.assign({}, prep.wfW, {[it.k]: v}); } }
  gels.forEach(g => { g._prepA = null; }); render(); if (it.kind === 'run') { const sn = document.getElementById('sn' + it.r.id); if (sn && f === 'title' && sn !== document.activeElement) sn.value = v; } }
/* where a panel is now, for redo */
const wfOffNow = id => () => { const a = wfItem(id); if (!a) return null; const dx = a.ox, dy = a.oy; return () => { const b = wfItem(id); if (b) wfSet(b, 'off', {dx, dy}); }; };
function renderWfTool(){
  const tool = $('#wfTool'), box = $('#wfSelBox'), f = curFig(), svg = paper.querySelector('svg'), q = G && G.pos && wfSel ? G.pos.find(x => x.id === wfSel) : null, it = q ? wfItem(wfSel) : null;
  if (!PROJ || !f || f.kind !== 'workflow' || !svg || !q || !it) { tool.hidden = box.hidden = true; if (!q) wfSelKey = ''; return; }
  const wrap = $('#paperwrap'), m = svg.getScreenCTM(), wr = wrap.getBoundingClientRect(); if (!m) return;
  const a = new DOMPoint(q.x, q.y).matrixTransform(m), b = new DOMPoint(q.x + q.w, q.y + q.h).matrixTransform(m);
  Object.assign(box.style, {left: (a.x - wr.left - 4) + 'px', top: (a.y - wr.top - 4) + 'px', width: (b.x - a.x + 8) + 'px', height: (b.y - a.y + 8) + 'px'}); box.hidden = false;
  /* the toolbar is built once per panel so typing in it keeps focus; it only moves on later renders */
  const L = wfFigList(), last = L[L.length - 1] && L[L.length - 1].id === wfSel, row = opt.wfLayout === 'row' || !!(G && G.band && ['wfstruct', 'construct', 'transform', 'expr', 'lysis'].includes(wfSel));
  if (wfSelKey !== wfSel) { wfSelKey = wfSel;
    tool.innerHTML = `<label class="wfl" for="wfT">Title</label><input type="text" id="wfT" value="${esc(it.title)}" placeholder="${esc(it.auto)}">`
      + (!it.noArrow && !last ? `<label class="wfl" for="wfA">Arrow note</label><input type="text" id="wfA" value="${esc(it.arrow)}" placeholder="e.g. SUMO protease, 4 °C overnight">` : '')
      + (!it.noW && row ? `<span class="wfg"><span class="wfl">Width</span><button type="button" class="mini" data-wf="w:-1" aria-label="Narrower">−</button><button type="button" class="mini" data-wf="w:1" aria-label="Wider">+</button></span>` : '')
      + (it.gel ? `<span class="wfg"><span class="wfl">Gel</span><button type="button" class="mini" data-wf="gz:-1" aria-label="Smaller gel">−</button><button type="button" class="mini" data-wf="gz:1" aria-label="Larger gel">+</button></span>` : '')
      + (it.kind === 'run' ? `<label class="check" style="margin-right:12px; margin-left:6px;"><input type="checkbox" data-wfz="1" ${it.zoom ? 'checked' : ''}> Show Inset View</label><span class="wfg" id="wfZsG"${it.zoom ? '' : ' style="display:none"'}><label class="wfl" for="wfZs">As</label><select id="wfZs" data-wfzs="1" ${it.zoom ? '' : 'disabled'} title="Inset: a small magnified view inside the chromatogram. Large panel: the magnified section as its own full-height panel beside the chromatogram."><option value="inset"${it.zs === 'panel' ? '' : ' selected'}>Inset</option><option value="panel"${it.zs === 'panel' ? ' selected' : ''}>Large panel</option></select></span>` : '')
      + `<span class="wfwarn" id="wfTWarn" hidden></span><button type="button" class="mini" data-wf="reset">Reset position</button><button type="button" class="mini" data-wf="edit">Edit step</button><button type="button" class="mini" data-wf="close" aria-label="Close">Done</button><span class="wfhint">Drag to move, Reset position to undo</span>`; }
  const rb = tool.querySelector('[data-wf=reset]'); if (rb) rb.disabled = !(it.ox || it.oy);
  const trHit = G && G.truncTitles && G.truncTitles.find(x => x.id === wfSel), wfTi = tool.querySelector('#wfT'), wfTw = tool.querySelector('#wfTWarn');
  if (wfTi) { wfTi.placeholder = it.auto; wfTi.classList.toggle('condmissing', !!trHit); }
  if (wfTw) { wfTw.hidden = !trHit; wfTw.textContent = trHit ? `Title is cut off in the figure ("${trHit.shown}") — shorten it${!it.noW && row ? ' or click Width +' : ' or widen the figure'}` : ''; }
  tool.hidden = false; const th = tool.offsetHeight, tw = tool.offsetWidth, ww = wrap.clientWidth, wh = wrap.clientHeight;
  let top = a.y - wr.top - th - 8; if (top < 4) top = b.y - wr.top + 8; if (top + th > wh - 4) top = Math.max(4, wh - th - 4);
  let left = Math.min(Math.max(4, a.x - wr.left - 4), Math.max(4, ww - tw - 4));
  Object.assign(tool.style, {left: left + 'px', top: top + 'px'}); }
$('#wfTool').addEventListener('input', e => { const it = wfItem(wfSel); if (!it) return; if (e.target.id === 'wfT') wfSet(it, 'title', e.target.value); else if (e.target.id === 'wfA') wfSet(it, 'arrow', e.target.value); else if (e.target.dataset.wfz) { wfSet(it, 'zoom', e.target.checked); const zs = $('#wfZs'), zg = $('#wfZsG'); if (zs) zs.disabled = !e.target.checked; if (zg) zg.style.display = e.target.checked ? '' : 'none'; } else if (e.target.dataset.wfzs) wfSet(it, 'zs', e.target.value); });
$('#wfTool').addEventListener('keydown', e => { if (e.key === 'Escape' || (e.key === 'Enter' && e.target.tagName === 'INPUT')) { wfSel = null; renderWfTool(); } });
$('#wfTool').addEventListener('click', e => { const b = e.target.closest('[data-wf]'); if (!b) return; const it = wfItem(wfSel); if (!it) return; const [f, d] = b.dataset.wf.split(':');
  if (f === 'close') { wfSel = null; renderWfTool(); return; }
  if (f === 'reset') { if (it.ox || it.oy) { const id = wfSel, ox = it.ox, oy = it.oy; pushUndo({label: 'panel reset', now: wfOffNow(id), fn: () => { const curIt = wfItem(id) || it; wfSet(curIt, 'off', {dx: ox, dy: oy}); }}); } wfSet(it, 'off', {dx: 0, dy: 0}); return; }
  if (f === 'edit') { const k = it.step; wfSel = null; renderWfTool(); selectStep(k); return; }
  const cur0 = f === 'w' ? it.w : it.gz; wfSet(it, f, Math.round(Math.min(f === 'w' ? 3 : 3, Math.max(f === 'w' ? 0.4 : 0.3, cur0 + 0.15*(+d)))*100)/100); });
paper.addEventListener('click', e => { if (!PROJ || !G || !G.pos || Date.now() - gelMovedAt < 350) return; const f = curFig(); if (!f || f.kind !== 'workflow') return;
  const p = svgPoint(e); if (!p) return; const q = G.pos.slice().reverse().find(x => p.x >= x.x && p.x <= x.x + x.w && p.y >= x.y && p.y <= x.y + x.h);
  wfSel = q && wfItem(q.id) ? q.id : null; renderWfTool(); if (wfSel && isFormFocus(document.activeElement)) document.activeElement.blur(); });
addEventListener('resize', () => { if (wfSel) renderWfTool(); });
/* drag across a run chromatogram to add an integration region */
const dragBox = $('#dragBox'), wrap = $('#paperwrap'); let drag = null;
let gelDrag = null, gelRaf2 = 0;
let insetDrag = null, insetRaf = 0;
function insetHit(p, zi){
  if (!p || !zi) return null;
  const hitTol = 14;
  if (Math.hypot(p.x - (zi.x + zi.w), p.y - (zi.y + zi.h)) <= hitTol) return 'se';
  if (Math.hypot(p.x - zi.x, p.y - (zi.y + zi.h)) <= hitTol) return 'sw';
  if (Math.hypot(p.x - (zi.x + zi.w), p.y - zi.y) <= hitTol) return 'ne';
  if (Math.hypot(p.x - zi.x, p.y - zi.y) <= hitTol) return 'nw';
  if (p.x >= zi.x && p.x <= zi.x + zi.w && p.y >= zi.y && p.y <= zi.y + zi.h) return 'move';
  return null;
}
paper.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !G) return;
  const action = e.target && e.target.dataset && e.target.dataset.handle;
  if (!action) return;
  const p0 = svgPoint(e), zs = allInsets(); if (!p0 || !zs.length) return;
  const wfp = e.target.closest && e.target.closest('[data-wfp]');
  const zi = (wfp && zs.find(q => q.panelId === wfp.dataset.wfp)) || zs.find(q => insetHit({x: p0.x - (q.ox || 0), y: p0.y - (q.oy || 0)}, q)) || zs[0];
  if (!zi) return;
  e.preventDefault(); e.stopImmediatePropagation();
  if (paper.setPointerCapture) paper.setPointerCapture(e.pointerId);
  const insetEl = e.target.closest && e.target.closest('.zoom-inset'), insetRect = insetEl && insetEl.getBoundingClientRect();
  const snapL = zi.zObj.zoomInsetLayout ? JSON.parse(JSON.stringify(zi.zObj.zoomInsetLayout)) : null;
  const snapVals = {X: zi.zObj.zoomInsetX, Y: zi.zObj.zoomInsetY, W: zi.zObj.zoomInsetW, H: zi.zObj.zoomInsetH};
  insetDrag = {
    action, p0, x0: zi.x, y0: zi.y, w0: zi.w, h0: zi.h,
    aspect: insetRect && insetRect.width > 0 && insetRect.height > 0 ? insetRect.width/insetRect.height : zi.w/zi.h, figW: zi.figW, figH: zi.figH, zObj: zi.zObj, pointerId: e.pointerId, snapL, snapVals, moved: false
  };
}, true);
window.addEventListener('pointermove', e => {
  if (!insetDrag) {
    if (allInsets().length && e.target && e.target.dataset) {
      const act = e.target.dataset.handle;
      if (act === 'se' || act === 'nw') paper.style.cursor = 'nwse-resize';
      else if (act === 'sw' || act === 'ne') paper.style.cursor = 'nesw-resize';
      else if (act === 'move') paper.style.cursor = 'move';
    }
    return;
  }
  const d = insetDrag; if (e.pointerId !== d.pointerId) return; const p = svgPoint(e); if (!p) return;
  const dx = p.x - d.p0.x, dy = p.y - d.p0.y, shift = e.shiftKey;
  if (!d.moved && Math.hypot(dx, dy) > 0.5) {
    d.moved = true;
    const zObj = d.zObj, snapL = d.snapL, snapVals = d.snapVals, lab = d.action === 'move' ? 'zoom inset move' : 'zoom inset resize';
    pushUndo({label: lab, now: () => { const l = zObj.zoomInsetLayout && JSON.stringify(zObj.zoomInsetLayout), v = {X: zObj.zoomInsetX, Y: zObj.zoomInsetY, W: zObj.zoomInsetW, H: zObj.zoomInsetH};
      return () => { if (l) zObj.zoomInsetLayout = JSON.parse(l); else delete zObj.zoomInsetLayout; ['X', 'Y', 'W', 'H'].forEach(k => { zObj['zoomInset' + k] = v[k]; }); render(); saveOpt(); }; }, fn: () => {
      if (snapL) zObj.zoomInsetLayout = JSON.parse(JSON.stringify(snapL)); else delete zObj.zoomInsetLayout;
      ['X', 'Y', 'W', 'H'].forEach(k => { zObj['zoomInset' + k] = snapVals[k]; });
      render(); saveOpt();
    }});
  }
  if (d.action === 'move') {
    let newX = Math.max(0, Math.min(d.figW - d.w0, d.x0 + dx));
    let newY = Math.max(0, Math.min(d.figH - d.h0, d.y0 + dy));
    insetRemember(d.zObj, {x:r2(newX), y:r2(newY), w:d.w0, h:d.h0});
  } else {
    let newW = d.w0, newH = d.h0, newX = d.x0, newY = d.y0;
    const minW = 30, minH = 20;
    if (d.action === 'se') {
      const rawW = Math.max(minW, d.w0 + dx), rawH = Math.max(minH, d.h0 + dy);
      if (!shift) {
        if (Math.abs(dx) >= Math.abs(dy * d.aspect)) { newW = rawW; newH = newW / d.aspect; }
        else { newH = rawH; newW = newH * d.aspect; }
        const maxW = d.figW - d.x0, maxH = d.figH - d.y0;
        if (newW > maxW) { newW = maxW; newH = newW / d.aspect; }
        if (newH > maxH) { newH = maxH; newW = newH * d.aspect; }
        if (newW > maxW) { newW = maxW; newH = newW / d.aspect; }
      } else {
        newW = Math.max(minW, Math.min(d.figW - d.x0, rawW));
        newH = Math.max(minH, Math.min(d.figH - d.y0, rawH));
      }
    } else if (d.action === 'sw') {
      const rawW = Math.max(minW, d.w0 - dx), rawH = Math.max(minH, d.h0 + dy);
      const rightX = d.x0 + d.w0;
      if (!shift) {
        if (Math.abs(dx) >= Math.abs(dy * d.aspect)) { newW = rawW; newH = newW / d.aspect; }
        else { newH = rawH; newW = newH * d.aspect; }
        const maxW = rightX, maxH = d.figH - d.y0;
        if (newW > maxW) { newW = maxW; newH = newW / d.aspect; }
        if (newH > maxH) { newH = maxH; newW = newH * d.aspect; }
        if (newW > maxW) { newW = maxW; newH = newW / d.aspect; }
      } else {
        newW = Math.max(minW, Math.min(rightX, rawW));
        newH = Math.max(minH, Math.min(d.figH - d.y0, rawH));
      }
      newX = rightX - newW;
    } else if (d.action === 'ne') {
      const rawW = Math.max(minW, d.w0 + dx), rawH = Math.max(minH, d.h0 - dy);
      const bottomY = d.y0 + d.h0;
      if (!shift) {
        if (Math.abs(dx) >= Math.abs(dy * d.aspect)) { newW = rawW; newH = newW / d.aspect; }
        else { newH = rawH; newW = newH * d.aspect; }
        const maxW = d.figW - d.x0, maxH = bottomY;
        if (newW > maxW) { newW = maxW; newH = newW / d.aspect; }
        if (newH > maxH) { newH = maxH; newW = newH * d.aspect; }
        if (newW > maxW) { newW = maxW; newH = newW / d.aspect; }
      } else {
        newW = Math.max(minW, Math.min(d.figW - d.x0, rawW));
        newH = Math.max(minH, Math.min(bottomY, rawH));
      }
      newY = bottomY - newH;
    } else if (d.action === 'nw') {
      const rawW = Math.max(minW, d.w0 - dx), rawH = Math.max(minH, d.h0 - dy);
      const rightX = d.x0 + d.w0, bottomY = d.y0 + d.h0;
      if (!shift) {
        if (Math.abs(dx) >= Math.abs(dy * d.aspect)) { newW = rawW; newH = newW / d.aspect; }
        else { newH = rawH; newW = newH * d.aspect; }
        const maxW = rightX, maxH = bottomY;
        if (newW > maxW) { newW = maxW; newH = newW / d.aspect; }
        if (newH > maxH) { newH = maxH; newW = newH * d.aspect; }
        if (newW > maxW) { newW = maxW; newH = newW / d.aspect; }
      } else {
        newW = Math.max(minW, Math.min(rightX, rawW));
        newH = Math.max(minH, Math.min(bottomY, rawH));
      }
      newX = rightX - newW; newY = bottomY - newH;
    }
    newX = Math.max(0, Math.min(d.figW - newW, newX));
    newY = Math.max(0, Math.min(d.figH - newH, newY));
    insetRemember(d.zObj, {x:r2(newX), y:r2(newY), w:r2(newW), h:r2(newH)});
  }
  cancelAnimationFrame(insetRaf);
  insetRaf = requestAnimationFrame(render);
});
['pointerup', 'pointercancel'].forEach(ev => window.addEventListener(ev, e => {
  if (insetDrag && e.pointerId === insetDrag.pointerId) {
    if (paper.hasPointerCapture && paper.hasPointerCapture(insetDrag.pointerId)) paper.releasePointerCapture(insetDrag.pointerId);
    insetDrag = null;
    gelMovedAt = Date.now();
    paper.style.cursor = '';
    render();
    saveOpt();
  }
}));
function gelBoxAt(p){ return G && G.gelBoxes ? G.gelBoxes.slice().reverse().find(b => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) : null; }
paper.addEventListener('pointerdown', e => {
  if (e.button !== 0) return; const p0 = svgPoint(e); const gb = p0 && gelBoxAt(p0); if (!gb) return;
  e.preventDefault(); e.stopImmediatePropagation(); const o = (gb.run.gelOff = gb.run.gelOff || {})[gb.gid] || {dx: 0, dy: 0};
  gelDrag = {run: gb.run, gid: gb.gid, x0: p0.x, y0: p0.y, dx0: o.dx, dy0: o.dy};
}, true);
window.addEventListener('pointermove', e => {
  if (!gelDrag) { const p = svgPoint(e); paper.style.cursor = p && gelBoxAt(p) ? 'move' : ''; return; }
  const p = svgPoint(e); if (!p) return; const d = gelDrag;
  d.run.gelOff[d.gid] = {dx: d.dx0 + (p.x - d.x0), dy: d.dy0 + (p.y - d.y0)}; if (Math.abs(p.x - d.x0) + Math.abs(p.y - d.y0) > 2) gelMovedAt = Date.now();
  cancelAnimationFrame(gelRaf2); gelRaf2 = requestAnimationFrame(render);
});
['pointerup', 'pointercancel'].forEach(ev => window.addEventListener(ev, () => { if (gelDrag) { gelDrag = null; render(); } }));
/* drag the selected workflow panel (inside its selection box) to move it; under 4 px it stays a click */
let wfDrag = null, wfRaf = 0;
function wfDragCursor(e){
  if (wfDrag) { paper.style.cursor = wfDrag.on ? 'grabbing' : 'grab'; return; }
  if (e && e.target && e.target.closest && e.target.closest('.zoom-inset')) return;
  const f = curFig(), p = svgPoint(e), q = p && G && G.pos && wfSel && G.pos.find(x => x.id === wfSel);
  if (!PROJ || !f || f.kind !== 'workflow' || !q || !p) { paper.style.cursor = ''; return; }
  if (gelBoxAt(p)) return;
  paper.style.cursor = p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h ? 'grab' : '';
}
paper.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !wfSel || !PROJ || !G || !G.pos) return;
  if (e.target && e.target.closest && e.target.closest('.zoom-inset')) return;
  const f = curFig(), svg = paper.querySelector('svg'); if (!f || f.kind !== 'workflow' || !svg) return;
  const p = svgPoint(e), q = p && G.pos.find(x => x.id === wfSel), it = q && wfItem(wfSel), m = svg.getScreenCTM(); if (!it || !m || !(p.x >= q.x && p.x <= q.x + q.w && p.y >= q.y && p.y <= q.y + q.h)) return;
  wfDrag = {it, id: wfSel, cx: e.clientX, cy: e.clientY, k: 1/m.a, ox: it.ox, oy: it.oy, minX: it.ox - q.x, minY: it.oy - q.y, on: false};
  wfDragCursor(e);
}, true);
window.addEventListener('pointermove', e => {
  const d = wfDrag; if (!d) { wfDragCursor(e); return; }
  if (!d.on) {
    if (Math.hypot(e.clientX - d.cx, e.clientY - d.cy) < 4) { wfDragCursor(e); return; }
    d.on = true;
    const id = d.id, ox = d.ox, oy = d.oy, it0 = d.it;
    pushUndo({label: 'panel move', now: wfOffNow(id), fn: () => { const curIt = wfItem(id) || it0; wfSet(curIt, 'off', {dx: ox, dy: oy}); }});
  }
  wfDragCursor(e);
  const o = {dx: Math.max(d.minX, d.ox + (e.clientX - d.cx)*d.k), dy: Math.max(d.minY, d.oy + (e.clientY - d.cy)*d.k)}; gelMovedAt = Date.now();
  cancelAnimationFrame(wfRaf); wfRaf = requestAnimationFrame(() => { const it = wfItem(wfSel); if (it) wfSet(it, 'off', o); });
});
['pointerup', 'pointercancel'].forEach(ev => window.addEventListener(ev, e => { if (wfDrag && wfDrag.on) gelMovedAt = Date.now(); wfDrag = null; wfDragCursor(e); }));
$('#gelOffReset').addEventListener('click', () => { runs.forEach(r => { r.gelOff = {}; }); prep.offs = {}; render(); });
paper.addEventListener('pointerdown', e => {
  if (e.target.closest && e.target.closest('.zoom-inset')) return;
  const c = chartAt(); if (!c || (!c.run && !opt.zoomMode && !e.shiftKey) || e.button !== 0) return;
  const p = svgPoint(e); if (!p) return; const lx = p.x - c.ox, ly = p.y - c.oy, g = c.g;
  if (lx < g.L || lx > g.R || ly < g.T || ly > g.B) return;
  e.preventDefault(); drag = {c, x0: lx, zoom: opt.zoomMode || e.shiftKey};
});
window.addEventListener('pointermove', e => {
  if (!drag) return; const p = svgPoint(e), svg = paper.querySelector('svg'); if (!p || !svg) return;
  const {c} = drag, g = c.g; drag.x1 = Math.max(g.L, Math.min(g.R, p.x - c.ox));
  const m = svg.getScreenCTM(), wr = wrap.getBoundingClientRect();
  const a = new DOMPoint(c.ox + Math.min(drag.x0, drag.x1), c.oy + g.T).matrixTransform(m), b = new DOMPoint(c.ox + Math.max(drag.x0, drag.x1), c.oy + g.B).matrixTransform(m);
  Object.assign(dragBox.style, {left: (a.x - wr.left) + 'px', top: (a.y - wr.top) + 'px', width: Math.max(1, b.x - a.x) + 'px', height: (b.y - a.y) + 'px'}); dragBox.hidden = false;
});
window.addEventListener('pointercancel', () => { drag = null; dragBox.hidden = true; });
window.addEventListener('pointerup', () => {
  if (!drag) return; const d = drag; drag = null; dragBox.hidden = true;
  if (d.x1 === undefined || Math.abs(d.x1 - d.x0) < 3) return;
  const g = d.c.g, inv = X => g.xlo + (X - g.L)/(g.R - g.L)*(g.xhi - g.xlo);
  const a = inv(Math.min(d.x0, d.x1)), b = inv(Math.max(d.x0, d.x1));
  if (d.zoom) {
    const ro = d.c.run || opt, prevA = ro.zoomWinA, prevB = ro.zoomWinB;
    pushUndo({label: 'zoom window', now: () => { const za = ro.zoomWinA, zb = ro.zoomWinB; return () => { ro.zoomWinA = za; ro.zoomWinB = zb; syncControls(); render(); }; }, fn: () => { ro.zoomWinA = prevA; ro.zoomWinB = prevB; syncControls(); render(); }});
    ro.zoomWinA = a; ro.zoomWinB = b; syncControls();
  } else if (d.c.run) {
    snapRunInteg(d.c.run, 'add peak region');
    d.c.run.integ = (d.c.run.integ || []).concat([{a, b}]);
  }
  render();
});

/* purification summary: one row per workflow step with its pool */
function sumRows(){
  const out = [];
  runs.filter(r => r.inWf).forEach(r => { let p = poolRows(r) || {label: '', area: null, mg: null, vol: null, none: true}; if (p.measured && p.src === 'btw') p = Object.assign({}, p, {mg: p.mgArea, measured: false, viaConc: true}); if (massWhy(r)) p = Object.assign({}, p, {area: null}); else if (xUnit(r) === 'min' && p.area != null) p = Object.assign({}, p, {area: p.area*uvFlow(r)}); else if (xUnit(r) === 'µL' && p.area != null) p = Object.assign({}, p, {area: volMl(p.area, r)}); const vol = p.volMl != null ? p.volMl : xUnit(r) !== 'min' && p.vol != null ? volMl(p.vol, r) : null /* a minutes-axis pool has a volume once the flow is known (#2018) */, pl = String(p.label || '').toUpperCase().replace(/–/g, '-');
    let pur = null, purEst = false, purRem = 0; const satL = []; gels.forEach(g => gelLabels(g).forEach((l, i) => { const L = String(l).trim().toUpperCase().replace(/–/g, '-'); if (pur != null || laneAssign(g, i) !== r.id || !(/POOL/.test(L) || (pl && L === pl))) return; if (gelSaturated(g).includes(laneShow(l))) { satL.push(laneShow(l)); return; } const ln = gelBands(g)[i], pu = ln && lanePurity(g, ln); if (pu && pu.purity != null) { pur = pu.purity; purEst = pu.est; purRem = ((g.edits && g.edits.removed) || []).filter(q => q.lane === i).length; } }));
    /* no lane named for the pool: use the lane whose fractions overlap the pool most (at least half of the lane inside it) */
    if (pur == null) { const sset = shadeSet(r); let best = null;
      gels.forEach(g => gelLabels(g).forEach((l, i) => { if (laneAssign(g, i) !== r.id) return; const parts = String(l).trim().split(RANGE_SPLIT_RE); let a = fracIdx(r, parts[0], null, sset), b = parts[1] ? fracIdx(r, parts[1], a) : a; if (a < 0 || b < 0) return; if (a > b) [a, b] = [b, a];
        let inP = 0, n = 0; for (let k = a; k <= b; k++) { if (/WASTE/i.test((r.fracs[k] || {}).label || '')) continue; n++; if (sset.has(k)) inP++; } if (!n || inP/n < 0.5) return;
        if (gelSaturated(g).includes(laneShow(l))) { satL.push(laneShow(l)); return; }
        const ln = gelBands(g)[i], pu = ln && lanePurity(g, ln); if (!pu || pu.purity == null) return;
        /* weight each lane by the A280 of its fractions inside the pool */
        const uv = uvOf(r), seg = fracSegments(r, uv.xs[uv.xs.length - 1]); let w = 0; for (let k = a; k <= b; k++) { if (!sset.has(k)) continue; const sg = seg.find(q => q.i === k) || seg[k]; if (!sg) continue; for (let t = 1; t < uv.xs.length; t++) if (uv.xs[t] > sg.a && uv.xs[t] <= sg.b) w += Math.max(0, uv.ys[t])*(uv.xs[t] - uv.xs[t - 1]); }
        (best = best || []).push({w: w || inP, v: pu.purity, lab: laneShow(l), est: pu.est, rem: ((g.edits && g.edits.removed) || []).filter(q => q.lane === i).length}); }));
      if (best && best.length) { const W = best.reduce((m, q) => m + q.w, 0); best = {v: best.reduce((m, q) => m + q.v*q.w, 0)/W, lab: best.length > 1 ? `${best.length} lanes (${best.map(q => q.lab).join(', ')}), weighted by A280` : best[0].lab, est: best.some(q => q.est), rem: best.reduce((m, q) => m + q.rem, 0)}; }
      if (best) { pur = best.v; purEst = best.est; purRem = best.rem; out.purLane = out.purLane || {}; out.purLane[r.id] = best.lab; } }
    /* the size SEC gives the main pooled peak, for the table's notes */
    let secMw = null; if (isSec(r)) { const fit = secFit(secCalFor(r)); if (fit && fit.mw) { const bl = poolBlocks(r), rows = integRows(r).filter(w => bl.some(b => w.apex >= b.a && w.apex <= b.b) && w.sec && w.sec.mw); const top = rows.sort((u, v) => v.area - u.area)[0]; if (top) secMw = {mw: top.sec.mw, ve: top.apex, extrap: !!top.sec.extrap}; } }
    out.push({r, p, vol, pur, purEst, purRem, satL: [...new Set(satL)], secMw, purLab: out.purLane && out.purLane[r.id], nd: ndForRun(r)}); });
  /* one basis for every row: NanoDrop amounts when every step has them (in µmol when each step's mass is known), else mg from the A280 area, else area */
  let basis = out.length && out.every(x => x.nd && x.nd.umol != null) ? 'umol' : out.length && out.every(x => x.nd && x.nd.mg != null) ? 'nd' : out.length && out[0].p.mg > 0 ? 'mg' : 'area'; /* mg whenever the base step has mg: a later step without mg gets a blank yield, not a switch of every step to UV area (#97) */
  /* across a tag cleavage, mass drops by the tag even with every molecule recovered: count molecules instead */
  const kd = x => { const E = ndEpsFor(x.r.id); return E && E.kda > 0 ? E.kda : null; }, forms = new Set(out.map(x => ndForm(x.r)));
  if ((basis === 'mg' || basis === 'nd') && forms.size > 1 && out.every(x => kd(x))) basis = basis === 'mg' ? 'mgmol' : 'ndmol';
  if (out.some(x => x.p.none) && ['mg', 'mgmol', 'area'].includes(basis)) out.forEach(x => { if (x.p.none) x.p.area = null; });
  const amt = x => basis === 'umol' ? x.nd.umol : basis === 'ndmol' ? x.nd.mg/kd(x) : basis === 'mgmol' ? x.p.mg/kd(x) : basis === 'nd' ? x.nd.mg : basis === 'mg' ? x.p.mg : x.p.area;
  out.mgOf = x => basis === 'umol' || basis === 'nd' || basis === 'ndmol' ? (x.nd ? x.nd.mg : null) : basis === 'mg' || basis === 'mgmol' ? x.p.mg : null;
  const first = out.length ? amt(out[0]) : null; let prev = null, prevKept = false;
  /* a measured step without a chromatogram before the first column is what that column was loaded with */
  if (out.length && prep.on) { const wf = wfList(), i = wf.indexOf(out[0].r); let mg = null; for (let j = 0; j < i; j++) if (wf[j].prep === 'manual') { const a = manMg(wf[j].man); if (a !== null) mg = a; }
    if (mg > 0) { const x = out[0], v = ['mg', 'nd'].includes(basis) ? mg : (basis === 'umol' || ['mgmol', 'ndmol'].includes(basis)) && kd(x) ? mg/kd(x) : null; if (v > 0) { prev = v; prevKept = true; } } }
  /* yield counts from the first measured amount in the workflow, which can be a step without a chromatogram */
  out.toAmt = (mg, x) => !(mg > 0) || !x ? null : ['mg', 'nd'].includes(basis) ? mg : (basis === 'umol' || ['mgmol', 'ndmol'].includes(basis)) && kd(x) ? mg/kd(x) : null;
  let base = first; out.baseMan = null;
  if (out.length && prep.on) { const wf = wfList(), i = wf.indexOf(out[0].r); for (let j = 0; j < i; j++) if (wf[j].prep === 'manual') { const v = out.toAmt(manMg(wf[j].man), out[0]); if (v > 0) { base = v; out.baseMan = wf[j]; break; } } }
  out.base = base; out.amtOf = amt; out.kept = x => kept(x);
  /* a measured concentration or exchange between columns is what the next column was loaded with */
  const kept = x => { const k = prep.on ? loadedAfter(x.r) : null; if (!(k > 0)) return null; return ['mg', 'nd'].includes(basis) ? k : (basis === 'umol' || ['mgmol', 'ndmol'].includes(basis)) && kd(x) ? k/kd(x) : null; };
  const stepSplitF = r => { if (!prep.on || !r || !prep.btw || !prep.btw[r.id]) return 1; const sp = btwSplit(btwOf(r)); return sp.set && sp.f > 0 && sp.f < 1 ? sp.f : 1; };
  const wf = prep.on ? wfList() : runs.filter(r => r.inWf), hasBranches = wf.some(x => x.wfFrom);
  if (!hasBranches) {
    let cumSplit = 1, prevSplitF = 1;
    /* 100*(a/base), not 100*a/base: the second can round to just over 100 for the step that is the base, and call it unverified (#2186) */
    out.forEach(x => { const a = amt(x); x.cumSplit = cumSplit; x.prevSplitF = prevSplitF; x.yld = base > 0 && a > 0 ? 100*(a/base) : null; x.stepY = prev > 0 && a > 0 ? 100*a/prev : null; x.fromKept = !!x.stepY && prevKept; x.loadedAmt = prevKept ? prev : null; const sf = stepSplitF(x.r); if (a > 0) { const k = kept(x); prev = k > 0 ? k : a; prevKept = k > 0; prevSplitF = prevKept ? 1 : sf; } cumSplit *= sf; });
  } else {
    const par = wfParents(wf), prevMap = new Map();
    const splitAlong = wi => { let f = 1, cur = wi > 0 ? par[wi] : -1; const seen = new Set(); while (cur >= 0 && !seen.has(cur)) { seen.add(cur); if (!wf[cur].prep) f *= stepSplitF(wf[cur]); cur = par[cur]; } return f; };
    if (prev > 0) prevMap.set('start', {amt: prev, kept: prevKept, splitF: 1});
    out.forEach(x => {
      const a = amt(x); x.yld = base > 0 && a > 0 ? 100*(a/base) : null;
      const wi = wf.indexOf(x.r), pi = wi > 0 ? par[wi] : -1;
      x.cumSplit = splitAlong(wi);
      let pInfo = null;
      if (pi >= 0) { let cur = pi; while (cur >= 0 && !prevMap.has(wf[cur])) cur = par[cur]; if (cur >= 0) pInfo = prevMap.get(wf[cur]); }
      if (!pInfo && prevMap.has('start')) pInfo = prevMap.get('start');
      const pAmt = pInfo ? pInfo.amt : null, pKept = pInfo ? pInfo.kept : false;
      x.prevSplitF = pInfo ? (pInfo.splitF || 1) : 1;
      x.stepY = pAmt > 0 && a > 0 ? 100*a/pAmt : null; x.fromKept = !!x.stepY && pKept;
      x.loadedAmt = pKept ? pAmt : null;
      if (a > 0) { const k = kept(x); prevMap.set(x.r, {amt: k > 0 ? k : a, kept: k > 0, splitF: k > 0 ? 1 : stepSplitF(x.r)}); }
    });
    /* each branch end against the amount where its branch split off (what was kept there, as for the step yield), not only against step 1 */
    const kids = wf.map(() => 0); par.forEach(q => { if (q >= 0) kids[q]++; });
    out.forEach(x => { const wi = wf.indexOf(x.r), a = amt(x); x.brY = null; if (wi < 0 || kids[wi] || !(a > 0)) return;
      let d = par[wi]; while (d >= 0 && kids[d] < 2) d = par[d]; if (d < 0) return;
      const o = wf[d], dv = o.prep === 'manual' ? out.toAmt(manMg(o.man), x) : (prevMap.get(o) || {}).amt;
      if (dv > 0) { x.brY = 100*a/dv; x.brFrom = o; } });
  }
  /* flag direct non-auxiliary children of a parent that splits into parallel branches (#2322): each child's Step yield (%) compares against the same shared parent amount rather than a per-branch loaded amount */
  {
    const aux = o => !!(o && (o.prep === 'assay' || o.prep === 'struct'));
    const par = wfParents(wf), kids = wf.map(() => []);
    par.forEach((q, i) => { if (q >= 0 && !aux(wf[i])) kids[q].push(i); });
    const parSplit = new Map();
    kids.forEach((ch, p) => { if (ch.length > 1) ch.forEach(ci => parSplit.set(wf[ci].id, wf[p])); });
    out.parSplit = parSplit;
    out.forEach(x => { x.parFrom = parSplit.get(x.r.id) || null; });
  }
  out.basis = basis;
  return out;
}
function sumDisplay(rows){
  const wf = wfList(), par = wfParents(wf), amtAt = new Array(wf.length).fill(null), list = [], runRow = r => rows.find(x => x.r === r);
  const prevAmt = i => { let c = par[i]; const seen = new Set(); while (c >= 0 && !seen.has(c) && !(amtAt[c] > 0)) { seen.add(c); c = par[c]; } return c >= 0 ? amtAt[c] : null; };
  const refRun = i => rows.find(x => { let c = wf.indexOf(x.r); const seen = new Set(); while (c > i && !seen.has(c)) { seen.add(c); c = par[c]; } return c === i; }) || (() => { let c = par[i]; const seen = new Set(); while (c >= 0 && !seen.has(c) && wf[c].prep) { seen.add(c); c = par[c]; } return c >= 0 ? runRow(wf[c]) : null; })() || rows[rows.length - 1];
  wf.forEach((o, i) => {
    if (o.prep === 'manual') { const mg = manMg(o.man), v = rows.toAmt ? rows.toAmt(mg, refRun(i)) : null, last = prevAmt(i);
      list.push({man: o, mg, vol: numOr(o.man.vol, 0) || null, conc: numOr(o.man.conc, 0) || null, yld: v > 0 && rows.base > 0 ? 100*(v/rows.base) : null, stepY: v > 0 && last > 0 ? 100*v/last : null, parFrom: rows.parSplit ? (rows.parSplit.get(o.id) || null) : null}); if (v > 0) amtAt[i] = v; return; }
    if (o.prep) return; const x = runRow(o); if (!x) return; list.push({run: x, k: rows.indexOf(x)});
    const a = rows.amtOf ? rows.amtOf(x) : null, bw = prep.on ? btwMg(x.r) : null, kp = bw && rows.toAmt ? rows.toAmt(bw.mg, x) : null;
    if (prep.on && btwOf(x.r)) { const b = prep.btw[x.r.id] || {}, ms = poolMeas(x.r); list.push({conc: x, name: ncObj(x.r).name, mg: bw ? bw.mg : null, vol: volMl(numOr(b.vOut, 0), x.r) || (ms.poolFallback ? ms.vMl : null), mgml: ms.c || null, sd: ms.nd ? ms.nd.sd : null, n: ms.nd ? ms.nd.n : null, yld: kp > 0 && rows.base > 0 ? 100*(kp/rows.base) : null, stepY: kp > 0 && a > 0 ? 100*kp/a : null}); }
    if (kp > 0) amtAt[i] = kp; else if (a > 0) amtAt[i] = a; });
  return list; }
function enrichAssayStepsWithWorkflow(a){
  if (!a || typeof a !== 'object') return [];
  const rawList = Array.isArray(a.entries) && a.entries.length ? a.entries : [];
  if (!rawList.length) return assayStepSummary(a).map(s => Object.assign({}, s, {protSrc: assayStepProt(s.stepRef).src || ''}));
  const wfRuns = runs.filter(r => r.inWf), allRuns = wfRuns.concat(runs.filter(r => !r.inWf)), mans = manSteps(), usedRefs = new Set();
  const norm = s => String(s || '').trim().toLowerCase();
  rawList.forEach(e => { const rf = String(e && (e.stepRef || e.stepId || e.runId) || '').trim(); if (rf) usedRefs.add(runs.some(r => r.id === rf) ? 'run:' + rf : rf); });
  const inferRef = e => {
    const rf = String(e && (e.stepRef || e.stepId || e.runId) || '').trim();
    if (rf) return runs.some(r => r.id === rf) ? 'run:' + rf : mans.some(m => m.id === rf) ? 'man:' + rf : rf;
    const nm = norm(e && (e.name || e.stepName || e.label)); if (!nm) return '';
    if (!usedRefs.has('lysis') && /^(?:clarified\s+|crude\s+)?(?:lysate|cell\s+extract|homogenate|supernatant|soluble\s+fraction)$/i.test(nm)) { usedRefs.add('lysis'); return 'lysis'; }
    if (!usedRefs.has('final') && /^final(?:\s+(?:sample|pool|prep|protein))?$/i.test(nm)) { usedRefs.add('final'); return 'final'; }
    for (const r of allRuns) {
      const k = 'run:' + r.id; if (usedRefs.has(k)) continue;
      const cand = [r.name, stepTitle(r), shortRunName(r), String(r.stepName || '').trim() || guessStep(r)].map(norm);
      if (cand.includes(nm)) { usedRefs.add(k); return k; }
      if (prep.on && btwOf(r) && !usedRefs.has('btw:' + r.id) && norm(ncObj(r).name) === nm) { usedRefs.add('btw:' + r.id); return 'btw:' + r.id; }
    }
    for (const m of mans) { const k = 'man:' + m.id; if (!usedRefs.has(k) && norm(m.name) === nm) { usedRefs.add(k); return k; } }
    return '';
  };
  const clonedEntries = rawList.map(e => { if (!e || typeof e !== 'object') return e; const ref = inferRef(e); return ref && ref !== e.stepRef ? Object.assign({}, e, {stepRef: ref}) : e; });
  return assayStepSummary(Object.assign({}, a, {entries: clonedEntries})).map((s, i) => {
    const e = clonedEntries[i] || {};
    const pSrc = assayNum(e.protMgMl) != null || assayNum(e.protTotalMg) != null ? 'assay entry' : ((e.protSource || 'auto') !== 'none' ? (assayStepProt(s.stepRef).src || '') : '');
    return Object.assign({}, s, {protSrc: pSrc});
  });
}
function assaySummaryInfo(rows, disp){
  if (!assays.length) return null;
  const byDispIdx = new Map(), preRows = [], postRows = [], ordered = [];
  const matchDisp = ref => {
    if (!ref) return -1;
    for (let i = 0; i < disp.length; i++) {
      const d = disp[i];
      if (d.run && (ref === 'run:' + d.run.r.id || ref === d.run.r.id)) return i;
      if (d.man && (ref === 'man:' + d.man.id || ref === d.man.id)) return i;
      if (!d.man && d.conc && d.conc.r && (ref === 'btw:' + d.conc.r.id || ref === 'nc:' + d.conc.r.id)) return i;
    }
    return -1;
  };
  assays.filter(a => a && (!a.mode || a.mode === 'steps')).forEach(a => {
    enrichAssayStepsWithWorkflow(a).forEach(s => {
      if (s.unassayed || (s.totalU == null && s.sa == null && s.uPerMl == null)) return;
      const di = matchDisp(s.stepRef);
      if (di >= 0 && !byDispIdx.has(di)) byDispIdx.set(di, s);
      else if (di < 0) (byDispIdx.size === 0 ? preRows : postRows).push(s);
      ordered.push(s);
    });
  });
  const fracSynth = [];
  disp.forEach((d, di) => {
    if (!d.run || byDispIdx.has(di)) return;
    const r = d.run.r, fa = assays.find(a => a && a.mode === 'fractions' && a.runId === r.id);
    if (!fa) return;
    const bl = poolBlocks(r); if (!bl.length) return;
    const hits = (fa.entries || []).filter(e => e && !e.excluded).map(e => ({e, fm: assayFracMatch(r, e), rc: assayRate(e, fa)}))
      .filter(h => h.rc && h.rc.uPerMl != null && h.fm.matched && h.fm.x != null && bl.some(b => h.fm.x >= b.a - 1e-6 && h.fm.x <= b.b + 1e-6));
    if (!hits.length) return;
    const uv = uvOf(r), segs = Array.isArray(r.fracs) && r.fracs.length ? fracSegments(r, uv.xs.length ? uv.xs[uv.xs.length - 1] : 0) : [];
    const fracVol = h => {
      const ev = assayNum(h.e.volMl);
      if (ev > 0) return ev;
      if (h.fm.idx >= 0 && segs.length) {
        const sg = segs.find(s => s.i === h.fm.idx) || segs[h.fm.idx];
        if (sg && sg.b > sg.a) {
          const dv = sg.b - sg.a, v = xUnit(r) === 'min' ? (uvFlow(r) > 0 ? dv*uvFlow(r) : null) : volMl(dv, r);
          if (v > 0) return v;
        }
      }
      return null;
    };
    const vols = hits.map(fracVol), ws = vols.every(v => v > 0) ? vols : hits.map(() => 1), wSum = ws.reduce((t, w) => t + w, 0);
    const meanU = hits.reduce((t, h, i) => t + ws[i]*h.rc.uPerMl, 0)/wSum;
    const sdPool = hits.some(h => h.rc.sdUPerMl != null) ? Math.sqrt(hits.reduce((t, h, i) => t + (ws[i]*(h.rc.sdUPerMl || 0))**2, 0))/wSum : null;
    fracSynth.push({di, entry: {stepRef: 'run:' + r.id, name: stepTitle(r), rawVals: [meanU], rawSd: sdPool, rawUnit: 'U/mL'}, prot: fa.protocol});
  });
  if (fracSynth.length) {
    const baseSynth = ordered.length ? ordered.map(s => ({stepRef: s.stepRef, name: s.label, rawVals: s.uPerMl != null ? [s.uPerMl] : s.totalU != null ? [s.totalU] : [s.sa], rawSd: s.uPerMl != null ? s.sdUPerMl : s.totalU != null ? s.sdTotalU : s.sdSa, rawUnit: s.uPerMl != null ? 'U/mL' : s.totalU != null ? 'U' : 'U/mg', volMl: s.volMl, volSd: s.volSd, protMgMl: s.protMgMl, protSd: s.protSd, protTotalMg: s.protMg})) : [];
    const comb = assayStepSummary({mode: 'steps', protocol: fracSynth[0].prot || {}, entries: baseSynth.concat(fracSynth.map(x => x.entry))});
    fracSynth.forEach((x, k) => {
      const s = Object.assign({}, comb[baseSynth.length + k], {protSrc: assayStepProt(x.entry.stepRef).src || ''});
      byDispIdx.set(x.di, s); ordered.push(s);
    });
  }
  if (!ordered.length) return null;
  const hasKcat = ordered.some(s => s.kcat != null);
  const baseRow = ordered.find(s => s.isBaseline) || ordered[0] || null;
  const srcName = k => ({nd: 'NanoDrop mg', measured: 'NanoDrop mg', btw: 'NanoDrop mg', area: 'A280 area', 'assay entry': 'assay protein entries', manual: 'step protein mg', final: 'final sample mg', standard: 'standard curve mg/mL'})[k] || '';
  const srcs = [...new Set(ordered.map(s => srcName(s.protSrc)).filter(Boolean))];
  const splitApplied = ordered.some(s => s.splitFactor != null && s.splitFactor < 1 - 1e-9);
  return {byDispIdx, preRows, postRows, hasKcat, baseLabel: baseRow ? baseRow.label : 'step 1', protSrcLabel: srcs.join(' / '), splitApplied};
}
function hasAssaySummaryData(){
  if (!assays.length) return false;
  const rows = sumRows();
  return !!assaySummaryInfo(rows, sumDisplay(rows));
}
function hasFracYieldData(){ return runs.some(r => r.inWf && runFractionYields(r).length); }
/* Form and nmol for a summary row: the CSV and the table use the same figures (#2023) */
function sumMolCells(o, mg){ if (o && o.prep === 'manual') { const clv = isCleavedStep(o), F = protForms(), fm = opt.epsMode === 'untagged' ? 'untagged' : opt.epsMode === 'tagged' ? 'tagged' : (clv ? 'untagged' : 'tagged'), noTag = fm === 'tagged' && F.length === 1 && opt.tagPreset && opt.tagPreset !== 'custom' && TAG_PRESETS[opt.tagPreset], f = F.length && !noTag ? (fm === 'tagged' && F[1] ? F[1] : F[0]) : null, man = manEps(), kda = man > 100 ? null : man > 0 ? (numOr(opt.protKda, 0) || null) : (f && f.a280 ? f.mass/1000 : null); return [kda > 0 ? (clv ? 'cleaved' : 'tagged') : '', kda > 0 && mg > 0 ? sig2(1000*mg/kda) : '']; } const E = o && ndEpsFor(o.id); return [E && E.kda > 0 ? (ndForm(o) === 'tagged' ? 'tagged' : 'cleaved') : '', E && E.kda > 0 && mg > 0 ? sig2(1000*mg/E.kda) : '']; }
function renderSumTable(){
  syncWfLayoutMore();
  const rows = sumRows(), molB = ['mgmol', 'ndmol'].includes(rows.basis), mg = rows.some(x => x.p.mg != null), nd = rows.some(x => x.nd), cL = prep.on ? numOr(prep.cultureL, 0) : 0, cG = prep.on ? numOr(prep.pellet, 0) : 0, perL = cL > 0 && rows.some(x => rows.mgOf(x) > 0), perG = cG > 0 && rows.some(x => rows.mgOf(x) > 0);
  const disp = sumDisplay(rows), actInfo = assaySummaryInfo(rows, disp), mans = disp.filter(d => d.man || d.conc), mgAny = mg || mans.some(d => d.mg > 0) || (actInfo ? actInfo.preRows.concat(actInfo.postRows).some(s => s.protMg > 0) : false), anyMeas = rows.some(x => x.p.measured) || mans.some(d => d.mg > 0), protSplitApplied = rows.some(x => x.cumSplit > 0 && x.cumSplit < 1 - 1e-9);
  const protBasis = !rows.length ? '' : `Yield relative to ${rows.baseMan ? `the ${rows.baseMan.name} step` : 'step 1'}, by ${({umol: 'NanoDrop amount in µmol', ndmol: 'NanoDrop amount in moles', nd: 'NanoDrop mg', mgmol: 'protein in moles from the A280 area', mg: 'protein from the A280 area', area: 'A280 area'})[rows.basis]}.${['area', 'mg', 'mgmol'].includes(rows.basis) && anyMeas ? ' ≈ marks an estimate from the UV area.' : ''}${!actInfo && protSplitApplied ? ' Yield (%) shows the loaded route; hover a cell for split-adjusted recovery accounting for kept-back split volumes.' : ''}`;
  const actBasis = actInfo ? `${protBasis ? ' ' : ''}Activity fold and yield relative to ${actInfo.baseLabel} (1.00×, 100%)${actInfo.protSrcLabel ? `; specific activity uses ${actInfo.protSrcLabel}` : ''}${actInfo.splitApplied || protSplitApplied ? '; protein Yield (%) shows the loaded route while Activity yield (%) is split-adjusted for kept-back split volumes' : ''}.` : '';
  const fyBench = (perL || perG) ? finalYield() : null, benchParts = fyBench ? [perL && fyBench.perL != null ? `${sig2(fyBench.perL)} mg/L culture` : '', perG && fyBench.perG != null ? `${sig2(fyBench.perG)} mg/g cells` : ''].filter(Boolean) : [];
  const benchBasis = benchParts.length ? `${protBasis || actBasis ? ' ' : ''}Final bench yield: ${benchParts.join(', ')}.` : '';
  $('#sumBasis').textContent = protBasis + actBasis + benchBasis;
  const actHead = actInfo ? `<th>Total activity (U)</th><th>Specific activity (U/mg)</th><th>Purification fold</th><th>Activity yield (%)</th>${actInfo.hasKcat ? '<th>Apparent kcat (s⁻¹)</th>' : ''}` : '';
  const actCells = s => {
    if (!actInfo) return '';
    if (!s || s.unassayed) return `<td></td><td></td><td></td><td></td>${actInfo.hasKcat ? '<td></td>' : ''}`;
    const uTip = [s.sdTotalU != null ? `${fmt(s.totalU, 2)} ± ${fmt(s.sdTotalU, 2)} U` : '', s.uPerMl != null ? `${fmt(s.uPerMl, 2)}${s.sdUPerMl != null ? ` ± ${fmt(s.sdUPerMl, 2)}` : ''} U/mL (${fmt(s.nkatPerMl, 2)} nkat/mL)` : ''].filter(Boolean).join('; ');
    const saTip = s.sdSa != null ? `${fmt(s.sa, 2)} ± ${fmt(s.sdSa, 2)} U/mg` : '';
    const fTip = s.sdFold != null ? `${fmt(s.fold, 2)} ± ${fmt(s.sdFold, 2)}×` : '';
    const yTip = [s.sdYieldPct != null ? `${fmt(s.yieldPct, 1)} ± ${fmt(s.sdYieldPct, 1)}%` : '', s.rawYieldPct != null && s.yieldPct != null && Math.abs(s.yieldPct - s.rawYieldPct) > 0.05 ? `Split-adjusted from ${fmt(s.rawYieldPct, 1)}% unadjusted` : ''].filter(Boolean).join('; ');
    return `<td${uTip ? ` title="${esc(uTip)}"` : ''}>${s.totalU != null ? fmt(s.totalU, 2) : ''}</td><td${saTip ? ` title="${esc(saTip)}"` : ''}>${s.sa != null ? fmt(s.sa, 2) : ''}</td><td${fTip ? ` title="${esc(fTip)}"` : ''}>${s.fold != null ? fmt(s.fold, 2) + '×' : 'n.d.'}</td><td${s.yieldPct > 105 ? ' class="warnc"' : ''}${yTip ? ` title="${esc(yTip)}"` : ''}>${s.yieldPct != null ? fmt(s.yieldPct, 1) : 'n.d.'}</td>${actInfo.hasKcat ? `<td>${s.kcat != null ? fmt(s.kcat, 2) : ''}</td>` : ''}`;
  };
  const ndCell = (m, sd, n) => m == null ? '<td class="ndc"></td>' : n > 1 && Number.isFinite(sd) ? `<td class="ndc" title="Mean ± SD (n = ${n})">${fmt(m, 2)} ± ${fmt(sd, 2)}</td>` : `<td class="ndc">${fmt(m, 2)}</td>`;
  const parRef = o => { const j = rows.findIndex(y => y.r === o); return j >= 0 ? `step ${j + 1} (${stepTitle(o) !== o.name ? stepTitle(o) : shortRunName(o)})` : `the ${o.name} step`; };
  const parTip = (o, kept) => `Unverified parallel-branch step yield: compares against ${kept ? 'the shared loaded amount from' : 'the full shared parent amount of'} ${parRef(o)}; true branch recovery needs per-branch loaded amounts`;
  const standaloneActRow = s => `<tr class="manrow"><td>${esc(s.label)}</td><td><span class="muted">assay</span></td><td>${s.volMl != null ? fmtAuto(s.volMl) : ''}</td><td></td>${mgAny ? `<td>${s.protMg > 0 ? fmt(s.protMg, 2) : ''}</td>` : ''}${nd ? '<td class="ndc"></td><td></td>' : ''}${molB ? '<td></td><td></td>' : ''}<td></td><td></td>${perL ? `<td>${s.protMg > 0 ? sig2(s.protMg/cL) : ''}</td>` : ''}${perG ? `<td>${s.protMg > 0 ? sig2(s.protMg/cG) : ''}</td>` : ''}<td></td>${actCells(s)}</tr>`;
  $('#sumTable').innerHTML = `<tr><th>Step</th><th>Pool</th><th>Volume (mL)</th><th>A₂₈₀ area (mAU·mL)</th>${mgAny ? '<th>Protein (mg)</th>' : ''}${nd ? '<th class="ndc" title="Mean of the NanoDrop readings for this step (final stage when there is one)">NanoDrop mg/mL</th><th title="Mean concentration times the pool or final volume">NanoDrop mg</th>' : ''}${molB ? '<th title="Which form of the protein is in this step: tagged before the tag is cut, cleaved after">Form</th><th title="Protein in moles, so steps before and after the tag is cut compare directly">Protein (nmol)</th>' : ''}<th>Yield (%)</th><th title="Protein in this step's pool as a share of the step before">Step yield (%)</th>${perL ? `<th title="Protein in this step's pool per liter of the ${fmtAuto(cL)} L culture">mg per L</th>` : ''}${perG ? `<th title="Protein in this step's pool per gram of the ${fmtAuto(cG)} g of wet cells">mg per g cells</th>` : ''}<th>Purity (%)</th>${actHead}</tr>` +
    (actInfo ? actInfo.preRows.map(standaloneActRow).join('') : '') +
    disp.map((d, di) => { const ac = actInfo ? actCells(actInfo.byDispIdx.get(di)) : '';
      return !d.man && d.conc ? `<tr class="manrow"><td>${esc(d.name)}</td><td><span class="muted">NanoDrop</span></td><td>${d.vol ? fmtAuto(d.vol) : ''}</td><td></td>${mgAny ? `<td title="${d.mgml ? `${fmt(d.mgml, 2)}${d.sd != null ? ` ± ${fmt(d.sd, 2)}` : ''} mg/mL by NanoDrop` : ''}">${d.mg > 0 ? fmt(d.mg, 2) : ''}</td>` : ''}${nd ? `${ndCell(d.mgml || null, d.sd, d.n)}<td>${d.mg > 0 ? fmt(d.mg, 2) : ''}</td>` : ''}${molB ? (q => `<td>${q[0]}</td><td>${q[1]}</td>`)(sumMolCells(d.conc.r, d.mg)) : ''}<td${d.yld > 100 ? ' class="warnc"' : ''}>${d.yld == null ? '' : fmt(d.yld, 0)}</td><td${d.stepY > 105 ? ' class="warnc"' : ''}>${d.stepY == null ? '' : fmt(d.stepY, 0)}</td>${perL ? `<td>${d.mg > 0 ? sig2(d.mg/cL) : ''}</td>` : ''}${perG ? `<td>${d.mg > 0 ? sig2(d.mg/cG) : ''}</td>` : ''}<td></td>${ac}</tr>` : d.man ? (m => `<tr class="manrow"><td><span title="A step without a chromatogram">${esc(m.name)}</span></td><td><span class="muted">no chromatogram</span></td><td>${d.vol ? fmt(d.vol, 1) : ''}</td><td></td>${mgAny ? `<td>${d.mg > 0 ? fmt(d.mg, 2) : ''}</td>` : ''}${nd ? '<td class="ndc"></td><td></td>' : ''}${molB ? '<td></td><td></td>' : ''}<td${d.yld > 100 ? ' class="warnc"' : ''}>${d.yld == null ? '' : fmt(d.yld, 0)}</td><td${d.stepY > 105 || (d.parFrom && d.stepY != null) ? ' class="warnc"' : ''}${d.parFrom && d.stepY != null ? ` title="${esc(parTip(d.parFrom, false))}"` : ''}>${d.stepY == null ? '' : fmt(d.stepY, 0)}</td>${perL ? `<td>${d.mg > 0 ? sig2(d.mg/cL) : ''}</td>` : ''}${perG ? `<td>${d.mg > 0 ? sig2(d.mg/cG) : ''}</td>` : ''}<td></td>${ac}</tr>`)(d.man) : (x => (k => `<tr><td><span title="${esc(x.r.name)}">${k + 1}. ${esc(stepTitle(x.r) !== x.r.name ? stepTitle(x.r) : shortRunName(x.r))}</span>${(bi => bi && bi.active ? ` <span class="muted">(blank: ${esc(bi.blank.name)})</span>` : '')(blankInfo(x.r))}</td><td>${esc(x.p.label)}</td><td>${x.vol == null ? '' : fmt(x.vol, 1)}</td><td>${x.p.none ? '<span class="muted">no pool</span>' : x.p.area == null ? '' : x.p.area > 0 ? fmtAuto(x.p.area) : '<span title="The pool sits below the baseline drawn across it">below baseline</span>'}</td>${mgAny ? `<td${x.p.measured ? ` title="Measured: ${fmt(x.p.conc, 2)} mg/mL in ${fmt(x.p.measVol, 1)} mL"` : ' title="Estimated from the UV area of the pool"'}>${x.p.mg == null || !(x.p.mg > 0) ? '' : (!x.p.measured && anyMeas ? '≈' : '') + fmt(x.p.mg, 2)}</td>` : ''}${nd ? ((st => ndCell(x.nd ? x.nd.mgml : null, st && st.sd, st && st.n))(x.nd && (x.nd.fmg != null ? x.nd.F : x.nd.P || x.nd.F))) : ''}${nd ? `<td${x.nd && x.nd.mg > 0 && x.p.mg > 0 && Math.max(x.nd.mg/x.p.mg, x.p.mg/x.nd.mg) > 2 ? ` class="warnc" title="NanoDrop and the A280 area disagree more than 2-fold (${fmt(x.p.mg, 2)} mg from the area). Check the pool volume, the dilution, or the extinction coefficient"` : ''}>${x.nd && x.nd.mg != null ? fmt(x.nd.mg, 2) : ''}</td>` : ''}${molB ? (E => `<td>${ndForm(x.r) === 'tagged' ? 'tagged' : 'cleaved'}</td><td>${E && E.kda > 0 && rows.mgOf(x) > 0 ? sig2(1000*rows.mgOf(x)/E.kda) : ''}</td>`)(ndEpsFor(x.r.id)) : ''}${(() => { const effStepY = x.stepY != null ? x.stepY/(x.prevSplitF || 1) : null, up = x.stepY > 105, low = effStepY != null && Math.round(effStepY) < 20, parWarn = !!(x.parFrom && x.stepY != null), syTip = [parWarn && parTip(x.parFrom, x.fromKept), low && !parWarn && 'Most protein was lost at this step'].filter(Boolean).join('. '), hi = x.yld > 100, splitRef = rows.baseMan ? `the ${rows.baseMan.name} step` : 'step 1', splitTip = x.yld != null && x.cumSplit > 0 && x.cumSplit < 1 - 1e-9 ? `${fmt(x.yld, 0)}% of ${splitRef} along this route (${fmt(x.yld/x.cumSplit, 0)}% split-adjusted accounting for kept-back aliquots)` : '', t = [splitTip, x.stepY != null && `${fmt(x.stepY, 0)}% of the step before`, hi && 'Above 100%. Check each run\'s UV path (mm) on its card first, then the basis and volumes', !hi && up && 'More protein than the step before. Check each run\'s UV path (mm) on its card first, then the pool volume and dilution'].filter(Boolean).join('. ');
      return `<td${hi ? ' class="warnc"' : ''}${t ? ` title="${esc(t)}"` : ''}>${x.yld == null ? '' : fmt(x.yld, 0)}</td><td${up || low || parWarn ? ' class="warnc"' : ''}${syTip ? ` title="${esc(syTip)}"` : ''}>${x.stepY == null ? '' : fmt(x.stepY, 0)}</td>${perL ? `<td>${rows.mgOf(x) > 0 ? sig2(rows.mgOf(x)/cL) : ''}</td>` : ''}${perG ? `<td>${rows.mgOf(x) > 0 ? sig2(rows.mgOf(x)/cG) : ''}</td>` : ''}`; })()}<td title="${esc([x.purLab && `From gel lane ${x.purLab}`, x.pur != null && opt.purBase === 'tagged' && 'Purity of marked bands only (unmarked lane stain excluded)', x.pur != null && x.purRem > 0 && `${x.purRem} detected ${x.purRem === 1 ? 'band' : 'bands'} manually excluded`, x.purEst && 'Estimated: bands within 8% of the expected tagged and cleaved sizes, as a share of the lane. Mark the target band on the gel to confirm'].filter(Boolean).join('. '))}">${x.pur == null ? `<span class="muted">n.d.${x.satL.length ? '*' : ''}</span>` : x.purEst && x.pur < 15 ? '<span class="muted" title="Too little signal at the expected size to estimate purity">unclear</span>' : (x.purEst ? '≈' : '') + fmt(x.pur, 0)}</td>${ac}</tr>`)(d.k))(d.run); }).join('') +
    (actInfo ? actInfo.postRows.map(standaloneActRow).join('') : '');
  /* the reason for every flag, printed under the table so it travels with a screenshot */
  const notes = [], assumptions = [], pathSteps = [];
  {
    { const wf = runs.filter(r => r.inWf), c = cutAfterIndex(), pNote = s => PROT_NOTE.test(s) && !PROT_NOT.test(s); if (c >= 0 && !prep.cleave && !wf.some(r => pNote(String(r.note || '')) || pNote(wfFromNoteOf(r)))) assumptions.push(!wf.some(x => wfFromOf(x)) ? `The tag is assumed to be cut before step ${c + 2} (${stepTitle(wf[c + 1])}), so steps up to ${c + 1} use the tagged form. Add a cleavage step to set where it happens.` : 'The tag is assumed to be cut at Reverse IMAC, so only Reverse IMAC and steps downstream of it use the cleaved form. Add a cleavage step to set where it happens.'); wf.forEach(r => { if ((String(r.stepName || '').trim() || guessStep(r)) === 'Reverse IMAC' && c >= 0 && !isCleavedStep(r)) notes.push(`Step ${rows.findIndex(x => x.r === r) + 1} (Reverse IMAC) comes before the tag is cut, so the tagged protein would bind. Move the cleavage step before it.`); }); }
    const q = prep.on ? exprQuant() : {}; if (q.level || q.sol) assumptions.push(`Expression gel: ${q.level ? `the tagged protein is ≈${fmt(q.level.pct, 0)}% of the stain in lane ${q.level.lane}` : ''}${q.level && q.sol ? ', and ' : ''}${q.sol ? `≈${fmt(q.sol.pct, 0)}% of it is soluble (${q.sol.s} against ${q.sol.p}, assuming both were loaded from equal culture volumes)` : ''}. Bands within 8% of the tagged size are counted, so a co-migrating host protein adds to it.`); }
  rows.forEach((x, k) => { const nm = `Step ${k + 1} (${stepTitle(x.r) !== x.r.name ? stepTitle(x.r) : shortRunName(x.r)})`;
    { const bi = blankInfo(x.r); if (bi && bi.active) assumptions.push(`${nm}: blank run ${bi.blank.name} subtracted by ${xUnit(x.r) === 'min' ? 'time' : 'volume'}${bi.partial ? ` over ${fmt(bi.ovLo, 2)}–${fmt(bi.ovHi, 2)} ${bi.unit} (points outside left unsubtracted)` : ''}.`); }
    if (!x.p.none && !x.p.measured && massWhy(x.r)) notes.push(`${nm}: no protein mg or area yield from the UV area, because ${massWhy(x.r)}. A NanoDrop concentration with a measured volume can still give mg.`);
    else if (!x.p.none && !x.p.measured && pathAssumed(x.r) && x.p.mg > 0) pathSteps.push(nm);
    if (x.yld > 100) notes.push(`${nm}: above 100% of ${rows.baseMan ? `the ${rows.baseMan.name} step` : 'step 1'}. Check each run's UV path (mm), then the yield basis and volumes.`);
    else if (x.stepY > 105) notes.push(`${nm}: ${fmt(x.stepY, 0)}% of ${x.fromKept ? 'the amount measured before it was loaded' : 'the step before'}, which can't be a real gain. Check its UV path (mm) on the run card (HPLC cells are often 10 mm), then whether the pool was concentrated before loading.`);
    else if (x.stepY != null && Math.round(x.stepY/(x.prevSplitF || 1)) < 20) notes.push(`${nm}: only ${fmt(x.stepY, 0)}% of the step before was recovered, so most protein was lost here. Check the unpooled peaks and the flow-through.`);
    if (x.brY != null) { const o = x.brFrom, j = rows.findIndex(y => y.r === o); notes.push(`${nm}: ${fmt(x.brY, 0)}% of ${j >= 0 ? `step ${j + 1} (${stepTitle(o) !== o.name ? stepTitle(o) : shortRunName(o)})` : `the ${o.name} step`}, where its branch splits off (branch yield).`); }
    if (x.nd && x.nd.mg > 0 && x.p.mg > 0 && Math.max(x.nd.mg/x.p.mg, x.p.mg/x.nd.mg) > 2) notes.push(`${nm}: NanoDrop (${fmt(x.nd.mg, 2)} mg) and the A280 area (${fmt(x.p.mg, 2)} mg) disagree more than 2-fold; the yield uses ${['umol', 'nd', 'ndmol'].includes(rows.basis) ? 'NanoDrop' : 'the A280 area'}.${x.nd.r280 > 0.8 ? ` A260/A280 ${fmt(x.nd.r280, 2)} points to nucleic acid in the sample.` : ''}`);
    if (x.secMw) { const mono = secMonoFor(x.r); (x.secMw.extrap ? notes : assumptions).push(`${nm}: main pooled peak at ${fmt(x.secMw.ve, 2)} ${xUnit(x.r)}, apparent ${x.secMw.extrap ? '~' : ''}${kdaRound(x.secMw.mw)} kDa${mono > 0 ? ` (${fmt(x.secMw.mw/mono, 1)}× the ${kdaRound(mono)} kDa monomer)` : ''}.${x.secMw.extrap ? ' It elutes outside the range of the standards, so this size is extrapolated from the calibration.' : ''} Apparent size from SEC depends on shape; confirm the oligomer state by SEC-MALS or AUC.`); }
    /* part of the measured output kept back (#1023): Protein (mg) on the Concentrated row is all of it, the next step's yield counts from the share loaded, and Yield counts the route shown, so the kept share is named here, not read as a loss */
    if (prep.on && btwOf(x.r)) { const bRaw = prep.btw[x.r.id] || {}, sp = btwSplit(btwOf(x.r) || {}), sm = (btwMg(x.r) || {}).mg, ld = loadedAfter(x.r), u = runVolUnit(x.r);
      const kvol = sp.set && sp.vk > 0 ? sp.vk : 0; /* only a volume said to be kept back; a load alone leaves the rest unaccounted, not kept */
      if (sp.set && sm > 0 && sp.f < 1 && kvol > 0 && ld > 0 && Math.abs(ld - sm*sp.f) <= 1e-9*sm) { const km = sm*kvol/sp.vo, kv = rows.toAmt(km, x), ka = String(bRaw.keepAs || '').trim(), ref = rows.baseMan ? `the ${rows.baseMan.name} step` : 'step 1';
        notes.push(`${ncObj(x.r).name} after ${nm}: ${fmt(sm, 2)} mg in all; ${fmt(ld, 2)} mg (${fmtAuto(sp.vl)} of ${fmtAuto(sp.vo)} ${u}) was loaded on the next step and ${fmt(km, 2)} mg (${fmtAuto(kvol)} ${u}${ka ? `, ${ka}` : ''}) kept back${kv > 0 && rows.base > 0 ? `, ${fmt(100*kv/rows.base, 0)}% of ${ref}` : ''}. Kept back is not lost: the next step's step yield counts from the ${fmt(ld, 2)} mg loaded, and Yield after this point counts only the loaded share.`); }
      const bvR = numOr(bRaw.vOut, null), pvR = x.nd && x.nd.pv;
      if ((bRaw.how || 'conc') === 'conc' && bvR > 0 && pvR > 0 && volMl(bvR, x.r) < 0.95*pvR && !ndFinalOf(x.r).length && numOr(bRaw.conc, null) === null && x.nd && x.nd.P) notes.push(`${ncObj(x.r).name} after ${nm}: volume was reduced from ${fmt(pvR, 1)} to ${fmtAuto(volMl(bvR, x.r))} mL without a post-concentration reading, so pre-concentration pool mg/mL was not carried forward.`); }
    if (x.pur == null && x.satL.length) notes.push(`${nm}: purity n.d. * Lane ${x.satL.join(', ')} is saturated, so it can't be measured. Load less or use a shorter exposure.`); });
  if (pathSteps.length) assumptions.push(`${pathSteps.length > 1 ? pathSteps.slice(0, -1).join(', ') + ' and ' + pathSteps[pathSteps.length - 1] : pathSteps[0]}: the UV path is not in the file, so ${fmtAuto(effPathMm())} mm is assumed. Enter it on ${pathSteps.length > 1 ? 'each' : 'the'} run card if it differs (HPLC cells are often 10 mm).`);
  { const nog = rows.filter(x => x.pur == null && !x.satL.length).map(x => stepTitle(x.r) !== x.r.name ? stepTitle(x.r) : shortRunName(x.r)); if (nog.length) assumptions.push(`No purity gel for ${nog.length > 1 ? nog.slice(0, -1).join(', ') + ' or ' + nog[nog.length - 1] : nog[0]}.`); }
  if (rows.some(x => x.purEst && x.pur != null)) assumptions.push('≈ Purity is estimated from bands within 8% of the expected size (the tagged form counts only before the tag is removed), weighted over the pool\'s lanes; "unclear" means too little signal at that size. Mark the target band on a gel to measure it.');
  if (gels.length > 0) {
    if (opt.purBase === 'tagged') assumptions.push('Gel purity uses marked bands only (target + marked contaminants; unmarked lane stain excluded).');
    const remN = rows.reduce((m, x) => m + (x.purRem || 0), 0) || gels.reduce((m, g) => m + ((g.edits && g.edits.removed) || []).filter(q => { const ln = gelBands(g)[q.lane], pu = ln && lanePurity(g, ln); return pu && pu.purity != null; }).length, 0);
    if (remN > 0) assumptions.push(`${remN} detected gel ${remN === 1 ? 'band was' : 'bands were'} manually excluded from lane densitometry and purity.`);
    const wfAll = prepSteps().concat(wfFigList()), wfGelsUsed = opt.wfGels !== false ? wfAll.flatMap(r => gelsFor(r).map(g => ({r, g, idx: lanesFor(g, 'marker').concat(lanesFor(g, r.id)).sort((a, b) => a - b)}))) : [];
    if (wfGelsUsed.some(it => it.idx.some((li, k) => k > 0 && li > it.idx[k - 1] + 1))) assumptions.push('Non-adjacent gel lanes from the same gel are spliced and separated by a vertical dividing line.');
    if (opt.wfGels !== false && opt.gelView === 'focus' && !opt.wfGelFull && (wfGelsUsed.length || gels.some(g => g.out))) assumptions.push('Workflow gel panels show a focused vertical mass window around the target band; densitometry uses the full trimmed lane.');
    const gUsed = wfGelsUsed.length ? [...new Set(wfGelsUsed.map(x => x.g))] : gels;
    const hasConAdj = gUsed.some(g => (+g.black || 0) > 0 || (g.white != null && +g.white < 255)), hasInvAdj = gUsed.some(g => !!g.invert), hasRotAdj = gUsed.some(g => ((+g.rot || 0) % 360) !== 0 || Math.abs(+g.fine || 0) > 1e-6);
    if (hasConAdj || hasInvAdj || hasRotAdj) { const adj = [hasConAdj && 'linear display contrast adjusted', hasInvAdj && 'display inverted', hasRotAdj && 'image rotated'].filter(Boolean); assumptions.push(`Gel image display: ${adj.join(', ')}; densitometry read from raw optical density.`); }
  }
  { const mt = $('#methodsText'); if (mt && $('#methodsBox').open) { const t = methodsText(); if (mt.value !== t) mt.value = t;
    const gp = methodGapNames(t), ge = $('#methodsGaps'); ge.hidden = !gp.length; ge.innerHTML = gp.length ? `Still to fill in: ${gp.map(w => `<button type="button" class="linkbtn gap-btn" data-gap="${esc(w)}">${esc(w)}</button>`).join(', ')}. Each is marked in [brackets] below.` : ''; } }
  /* the core columns show; the rest wait behind More columns (the CSV keeps them all) */
  { const tb = $('#sumTable'), hd = [...(tb.rows[0] || {cells: []}).cells].map(c => c.textContent), allNd = rows.every(x => x.pur == null);
    const extra = hd.map(t => /A₂₈₀ area|NanoDrop|^Form|nmol|mg per|^Purity/.test(t) && !(/^Purity/.test(t) && !allNd));
    [...tb.rows].forEach(r => [...r.cells].forEach((c, i) => c.classList.toggle('xc', !!extra[i])));
    const mb = $('#sumMore'); mb.hidden = !extra.some(Boolean); mb.textContent = tb.classList.contains('all') ? 'Fewer columns' : `${extra.filter(Boolean).length} more columns`; }
  /* a Concentrated row gets the same "above 100%" and "can't be a real gain" notes as a column row (#2052) */
  disp.forEach(d => { if (d.man || !d.conc) return; const o = d.conc.r, on = o && runs.includes(o) ? (stepTitle(o) !== o.name ? stepTitle(o) : shortRunName(o)) : '', nm = d.name || 'Concentrated';
    if (d.yld > 100) notes.push(`${nm}: ${fmt(d.yld, 0)}%, above 100% of ${rows.baseMan ? `the ${rows.baseMan.name} step` : 'step 1'}, which can't be a real gain. Check the UV path (mm)${on ? ` of ${on}` : ''} on its run card, then the NanoDrop reading and the volume.`);
    else if (d.stepY > 105) notes.push(`${nm}: ${fmt(d.stepY, 0)}% of the step before, which can't be a real gain. Check the UV path (mm)${on ? ` of ${on}` : ''} on its run card (an assumed 2 mm path is often wrong), then the NanoDrop reading and the volume.`); });
  /* explain unallocated parallel-branch Step yield (%) comparisons in #sumNotes (#2322) */
  { const byPar = new Map();
    disp.forEach(d => {
      if (d.run && d.run.parFrom && d.run.stepY != null) {
        const x = d.run, nm = `Step ${d.k + 1} (${stepTitle(x.r) !== x.r.name ? stepTitle(x.r) : shortRunName(x.r)})`;
        (byPar.get(x.parFrom) || (byPar.set(x.parFrom, []), byPar.get(x.parFrom))).push({nm, kept: !!x.fromKept});
      } else if (d.man && d.parFrom && d.stepY != null) {
        (byPar.get(d.parFrom) || (byPar.set(d.parFrom, []), byPar.get(d.parFrom))).push({nm: d.man.name, kept: false});
      }
    });
    byPar.forEach((items, parent) => {
      const names = items.map(q => q.nm), listTxt = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0];
      const anyKept = items.some(q => q.kept);
      notes.push(`Parallel branches from ${parRef(parent)}: ${listTxt} Step yield (%) ${names.length > 1 ? 'values are' : 'is'} unverified because ${names.length > 1 ? 'each compares' : 'it compares'} against ${anyKept ? 'the same shared loaded amount from' : 'the full shared parent amount of'} ${parRef(parent)} rather than per-branch loaded amounts.`);
    }); }
  const nEl = $('#sumNotes'); if (nEl) { nEl.innerHTML = notes.map(t => `<li>${esc(t)}</li>`).join(''); nEl.hidden = !notes.length; }
  const aBox = $('#sumAssumptions'), aSum = $('#sumAssumptionsSum'), aList = $('#sumAssumptionsList'); if (aBox && aSum && aList) { const pk = wfCtx(); if (aBox._proj !== pk || !assumptions.length) { aBox._proj = pk; aBox.open = false; } aSum.textContent = `Assumptions and notes (${assumptions.length})`; aList.innerHTML = assumptions.map(t => `<li>${esc(t)}</li>`).join(''); aBox.hidden = !assumptions.length; }
  const fyBox = $('#fracYieldBox'), fyTbl = $('#fracYieldTable');
  if (fyBox && fyTbl) {
    const wfFy = [];
    runs.filter(r => r.inWf).forEach(r => { const list = runFractionYields(r); if (list.length) wfFy.push({r, list}); });
    if (!wfFy.length) { fyBox.hidden = true; fyTbl.innerHTML = ''; }
    else {
      fyBox.hidden = false;
      const multi = wfFy.length > 1, hasMl = wfFy.every(({list}) => list.every(fy => fy.areaMl != null));
      fyTbl.innerHTML = `<tr>${multi ? '<th>Step</th>' : ''}<th>Fraction</th><th>${hasMl ? 'UV area (mAU·mL)' : 'UV area'}</th><th>Gel purity (%)</th><th>Mass (mg)</th></tr>` +
        wfFy.flatMap(({r, list}) => {
          const sName = stepTitle(r) !== r.name ? stepTitle(r) : shortRunName(r);
          return list.map(fy => `<tr>${multi ? `<td>${esc(sName)}</td>` : ''}<td${multi ? ' style="text-align:left"' : ''}>${esc(fy.frac)}</td><td>${fy.areaMl != null ? fmtAuto(fy.areaMl) : fy.area != null ? fmtAuto(fy.area) : ''}</td><td>${fy.purity != null ? fmt(fy.purity, 1) : ''}</td><td>${fy.mg != null ? fmt(fy.mg, 2) : ''}</td></tr>`);
        }).join('');
    }
  }
}
function wfCtx(){ try { return PROJ ? PROJ.id + ':' + ((PROJ.directory && PROJ.directory.activePrepId) || '') : MODE; } catch (e) { return ''; } }
function wfLayoutNonDef(){ return numOr(opt.wfH, DEF.wfH) !== DEF.wfH || (opt.wfTitle || DEF.wfTitle) !== DEF.wfTitle || String(opt.wfPad == null ? '' : opt.wfPad).trim() !== '' || opt.wfLetters === false || opt.wfArrows === false || !!opt.noGelSlot || opt.wfFit === false; }
function wfLayoutSig(){ return [numOr(opt.wfH, DEF.wfH), opt.wfTitle || DEF.wfTitle, String(opt.wfPad == null ? '' : opt.wfPad).trim(), opt.wfLetters !== false, opt.wfArrows !== false, !!opt.noGelSlot, opt.wfFit !== false].join('|'); }
function syncWfLayoutMore(){ const d = $('#wfLayoutMore'); if (!d) return; const pk = wfCtx(), nd = wfLayoutNonDef(), sig = wfLayoutSig(), srch = document.body.classList.contains('searching'); if (d._proj !== pk) { d._proj = pk; d._sig = sig; if (!srch) d.open = nd; return; } if (nd && d._sig !== sig && !srch) d.open = true; d._sig = sig; }
{ syncWfLayoutMore(); let wfSrch = null; const ps = $('#panelSearch'), rstWfCtx = () => { const d = $('#wfLayoutMore'), a = $('#sumAssumptions'); if (d) d._proj = Symbol(); if (a) a._proj = Symbol(); if (wfSrch) wfSrch.proj = Symbol(); };
  if (ps) ps.addEventListener('input', e => { const d = $('#wfLayoutMore'); if (d && e.target.value.trim() && !wfSrch) { syncWfLayoutMore(); wfSrch = {open: d.open, sig: wfLayoutSig(), proj: wfCtx()}; } });
  const pf = $('#projFile'); if (pf) pf.addEventListener('change', rstWfCtx, true);
  const hasJson = fs => [...(fs || [])].some(f => f && /\.json$/i.test(f.name));
  const fl = $('#file'); if (fl) fl.addEventListener('change', e => { if (hasJson(e.target.files)) rstWfCtx(); }, true);
  document.addEventListener('drop', e => { if (inInstrument(e)) return; if (e.dataTransfer && hasJson(e.dataTransfer.files)) rstWfCtx(); }, true);
  const hb = $('#homeBtn'); if (hb) hb.addEventListener('click', rstWfCtx, true);
  const ng = $('#nextGo'); if (ng) ng.addEventListener('click', () => { if ($('#nextBar') && $('#nextBar').dataset.k === 'undoOpen') rstWfCtx(); }, true);
  queueMicrotask(() => { syncWfLayoutMore(); if (ps) ps.addEventListener('input', e => { const d = $('#wfLayoutMore'); if (!d) return; if (e.target.value.trim()) d.classList.toggle('srchmiss', !d.querySelector('label:not(.srchmiss)')); else { if (wfSrch) { const pk = wfCtx(), nd = wfLayoutNonDef(), sig = wfLayoutSig(); d._proj = pk; d._sig = sig; d.open = wfSrch.proj !== pk ? nd : (wfSrch.open || (nd && sig !== wfSrch.sig)); wfSrch = null; } d.classList.remove('srchmiss'); } });
    const orst = $('#optReset'); if (orst) orst.addEventListener('click', () => { const d = $('#wfLayoutMore'); if (!d) return; const nd = wfLayoutNonDef(), sig = wfLayoutSig(); d._sig = sig; if (wfSrch) { wfSrch.open = nd; wfSrch.sig = sig; } if (!document.body.classList.contains('searching')) d.open = nd; });
    const chkCtx = () => { const pk = wfCtx(), d = $('#wfLayoutMore'), a = $('#sumAssumptions'); if (d && typeof d._proj === 'string' && d._proj !== pk) d._proj = Symbol(); if (a && typeof a._proj === 'string' && a._proj !== pk) a._proj = Symbol(); if (wfSrch && typeof wfSrch.proj === 'string' && wfSrch.proj !== pk) wfSrch.proj = Symbol(); };
    ['#projDirCrumbs', '#paper'].forEach(s => { const el = $(s); if (el) new MutationObserver(chkCtx).observe(el, {childList: true}); }); }); }
/* #1824: on a narrow screen the figure keeps its printed size and scrolls sideways; say so, since touch screens show no scrollbar
   and a cut-off legend reads as a cropped figure */
{ const pp = $('#paper'), hint = $('#paperScrollHint');
  const chk = () => { if (!pp || !hint) return; const over = pp.scrollWidth > pp.clientWidth + 2; if (hint.hidden === over) hint.hidden = !over; };
  if (pp && hint) { new MutationObserver(() => requestAnimationFrame(chk)).observe(pp, {childList: true, subtree: true}); window.addEventListener('resize', chk); if (window.ResizeObserver) new ResizeObserver(chk).observe(pp); chk(); } }
$('#methodsBox').addEventListener('toggle', () => { if ($('#methodsBox').open) { const t = methodsText(); $('#methodsText').value = t; const gp = methodGapNames(t), ge = $('#methodsGaps'); if (ge) { ge.hidden = !gp.length; ge.innerHTML = gp.length ? `Still to fill in: ${gp.map(w => `<button type="button" class="linkbtn gap-btn" data-gap="${esc(w)}">${esc(w)}</button>`).join(', ')}. Each is marked in [brackets] below.` : ''; } } });
$('#methodsGaps').addEventListener('click', e => { const b = e.target.closest('.gap-btn'); if (!b) return; const w = b.dataset.gap; if (!w) return; if (/^substrate$|^assay\b|reaction volume|wavelength|extinction coefficient/i.test(w)) { if (PROJ && assays.length) selectStep('assay:' + assays[0].id); const pn = $('#assayPanel'); if (pn) { pn.hidden = false; const dt = pn.querySelector('details.assay-proto'); if (dt) dt.open = true; const k = /substrate/i.test(w) ? 'substrate' : /buffer/i.test(w) ? 'buffer' : /\bph\b/i.test(w) ? 'pH' : /temp/i.test(w) ? 'tempC' : /reaction/i.test(w) ? 'rxnVolMl' : /wavelength/i.test(w) ? 'wavelengthNm' : 'eps_mM'; const el = pn.querySelector(`[data-ap="${k}"]`); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); } } } else if (/transform/i.test(w)) { if (typeof selectStep === 'function') selectStep('transform'); const el = $('#pr-trPlasmid') || $('#pr-strain2'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); } } else if (/expression/i.test(w)) { if (typeof selectStep === 'function') selectStep('expr'); const el = $('#pr-medium') || $('#pr-inducer'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); } } else if (/lysis/i.test(w)) { if (typeof selectStep === 'function') selectStep('lysis'); const el = $('#pr-lysMethod') || $('#pr-lysBuffer'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); } } else if (/cleav|dialysis|protease/i.test(w)) { if (typeof selectStep === 'function') selectStep('cleave'); const el = $('#pr-protease') || $('#pr-dialBuffer'); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); } } else { const wf = runs.filter(r => r.inWf); let targetRun = null, targetField = null; if (/^uv\s*path$/i.test(w)) { const rp = wf.slice().reverse().find(r => !hasTxt(r.path) && !(poolRows(r) && poolRows(r).measured)) || wf.find(r => !hasTxt(r.path)); if (rp) { targetRun = rp; targetField = '#up' + rp.id; } } else { for (const r of wf) { const c = runCond(r); if (/col/i.test(w) && !c.mCol) { targetRun = r; targetField = '#mCol' + r.id; break; } if (/flow/i.test(w) && !c.mFlow) { targetRun = r; targetField = '#mFlow' + r.id; break; } if (/buf/i.test(w) && !c.mBufA) { targetRun = r; targetField = '#mBufA' + r.id; break; } if (/elut/i.test(w) && !c.mGrad && !c.mBufB) { targetRun = r; targetField = '#mGrad' + r.id; break; } } } if (!targetRun && wf.length) targetRun = wf[0]; if (targetRun) { if (typeof selectStep === 'function') selectStep('run:' + targetRun.id); if (targetField) { const el = document.querySelector(targetField); if (el) { let rc = el.closest('details'); while (rc) { rc.open = true; rc = rc.parentElement && rc.parentElement.closest('details'); } el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); } } } } });
$('#methodsCopy').addEventListener('click', () => { const ta = $('#methodsText'); ta.value = methodsText();
  const fb = () => { ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (e) {} toast(ok ? 'Methods copied' : 'Select the text and copy it'); };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(() => { toast('Methods copied'); const b = $('#methodsCopy'); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy methods'; }, 1500); }, fb); else fb(); });
$('#sumMore').addEventListener('click', () => { $('#sumTable').classList.toggle('all'); renderSumTable(); });
function buildSumCsvString(){
  const q = csvQuote, rows = sumRows(), disp = sumDisplay(rows), actInfo = assaySummaryInfo(rows, disp); if (!rows.length && !actInfo) return '';
  const fn = sumMolCells;
  const actCsv = s => !actInfo ? [] : !s || s.unassayed ? ['', '', '', '', '', '', ...(actInfo.hasKcat ? [''] : []), ''] : [s.totalU != null ? s.totalU.toFixed(3) : '', s.uPerMl != null ? s.uPerMl.toFixed(3) : '', s.nkatPerMl != null ? s.nkatPerMl.toFixed(2) : '', s.sa != null ? s.sa.toFixed(3) : '', s.fold != null ? s.fold.toFixed(2) : '', s.yieldPct != null ? s.yieldPct.toFixed(1) : '', ...(actInfo.hasKcat ? [s.kcat != null ? s.kcat.toFixed(2) : ''] : []), s.rawYieldPct != null ? s.rawYieldPct.toFixed(1) : ''];
  const standCsv = s => ['', q(s.label), q('assay'), s.volMl != null ? s.volMl.toFixed(2) : '', '', s.protMg > 0 ? s.protMg.toFixed(3) : '', '', '', '', '', '', '', '', '', rows.basis || '', '', '', '', '', '', '', '', '', '', '', '', '', '', ...actCsv(s)].join(',');
  const hdr = 'Step,Run,Pool,Pool volume from fractions (mL),A280 area (mAU*mL),Protein from area (mg),NanoDrop mg/mL,NanoDrop SD,NanoDrop n,NanoDrop volume used (mL),NanoDrop mg,A280 of 1 mg/mL used,Yield (%),Step yield (%),Yield basis,Purity (%),mg per L culture,mg per g cells,Column,Buffer A,Buffer B,Flow (mL/min),Temperature (C),Gradient,Sample loaded,Extinction basis,Form,Protein (nmol)' + (actInfo ? ',Total activity (U),Activity (U/mL),Activity (nkat/mL),Specific activity (U/mg),Purification fold,Activity yield (%)' + (actInfo.hasKcat ? ',Apparent kcat (s^-1)' : '') + ',Activity yield unadjusted (%)' : '');
  const body = (actInfo ? actInfo.preRows.map(standCsv) : []).concat(disp.map((d, di) => { const ac = actInfo ? actCsv(actInfo.byDispIdx.get(di)) : []; if (!d.man && d.conc) { const cL = prep.on ? numOr(prep.cultureL, 0) : 0, cG = prep.on ? numOr(prep.pellet, 0) : 0, E = ndEpsFor(d.conc.r.id); return ['', q(d.name), q('NanoDrop'), '', '', '', d.mgml ? d.mgml.toFixed(3) : '', d.sd != null ? d.sd.toFixed(3) : '', d.n || '', d.vol ? d.vol.toFixed(2) : '', d.mg > 0 ? d.mg.toFixed(3) : '', E ? E.e.toFixed(3) : '', d.yld == null ? '' : d.yld.toFixed(1), d.stepY == null ? '' : d.stepY.toFixed(1), rows.basis, '', cL > 0 && d.mg > 0 ? (d.mg/cL).toFixed(2) : '', cG > 0 && d.mg > 0 ? (d.mg/cG).toFixed(3) : '', '', '', '', '', '', '', '', E && cysNote(E.cys) ? q(cysNote(E.cys)) : '', ...fn(d.conc.r, d.mg), ...ac].join(','); } if (d.man) { const m = d.man.man, cL = prep.on ? numOr(prep.cultureL, 0) : 0, cG = prep.on ? numOr(prep.pellet, 0) : 0;
      return ['', q(d.man.name), q('no chromatogram'), d.vol ? d.vol.toFixed(2) : '', '', d.mg > 0 ? d.mg.toFixed(3) : '', '', '', '', '', '', '', d.yld == null ? '' : d.yld.toFixed(1), d.stepY == null ? '' : d.stepY.toFixed(1), rows.basis, '', cL > 0 && d.mg > 0 ? (d.mg/cL).toFixed(2) : '', cG > 0 && d.mg > 0 ? (d.mg/cG).toFixed(3) : '', q(m.resin || ''), q(m.buffer || ''), '', '', '', q(m.elution || ''), '', '', ...fn(d.man, d.mg), ...ac].join(','); }
    const x = d.run, k = d.k, n = x.nd, st = n && (n.F || n.P), E = ndEpsFor(x.r.id);
    return [k + 1, q(x.r.name), q(x.p.label), x.vol == null ? '' : x.vol.toFixed(2), x.p.area == null ? '' : x.p.area.toFixed(2), x.p.mg == null ? '' : x.p.mg.toFixed(3), st ? st.m.toFixed(3) : '', st && st.sd != null ? st.sd.toFixed(3) : '', st ? st.n : '', st ? ((n.F ? n.fv : n.pv) || '') : '', n && n.mg != null ? n.mg.toFixed(3) : '', E ? E.e.toFixed(3) : '', x.yld == null ? '' : x.yld.toFixed(1), x.stepY == null ? '' : x.stepY.toFixed(1), rows.basis, x.pur == null ? '' : x.pur.toFixed(1), (cL => cL > 0 && rows.mgOf(x) > 0 ? (rows.mgOf(x)/cL).toFixed(2) : '')(prep.on ? numOr(prep.cultureL, 0) : 0), (cG => cG > 0 && rows.mgOf(x) > 0 ? (rows.mgOf(x)/cG).toFixed(3) : '')(prep.on ? numOr(prep.pellet, 0) : 0), ...(c => [c.mCol, c.mBufA, c.mBufB, c.mFlow, c.mTemp, c.mGrad, c.mLoad].map(q))(runCond(x.r)), E && cysNote(E.cys) ? q(cysNote(E.cys)) : '', ...fn(x.r, rows.mgOf(x)), ...ac].join(','); }), actInfo ? actInfo.postRows.map(standCsv) : []);
  return body.length ? [hdr].concat(body).join('\r\n') : '';
}
$('#sumCsv').addEventListener('click', () => { const csv = buildSumCsvString(); if (!csv) return toast('Set pooled fractions first'); saveFile('purification_summary.csv', csv); });
/* Copy table (#2175): the table as it is on screen, as tab-separated text for Excel and as a table for Word. Notes that span the
   table, hidden columns, buttons and the unnamed column of remove buttons are left out */
function tableCells(tb){ const n = tb.rows[0] ? tb.rows[0].cells.length : 0, on = c => getComputedStyle(c).display !== 'none', named = i => !!tb.rows[0].cells[i].textContent.trim();
  const txt = c => { const f = c.querySelector('input, select'); if (f) return f.tagName === 'SELECT' ? ((f.selectedOptions[0] || {}).textContent || '').trim() : f.value.trim();
    const k = c.cloneNode(true); k.querySelectorAll('button, .bx').forEach(x => x.remove()); const ch = [...k.querySelectorAll('.bchip')]; return (ch.length ? ch.map(x => x.textContent.trim()).join(', ') : k.textContent).replace(/\s+/g, ' ').trim(); };
  return [...tb.rows].filter(r => on(r) && r.cells.length === n).map(r => [...r.cells].filter((c, i) => named(i) && on(c)).map(txt)); }
document.querySelectorAll('[data-copytable]').forEach(b => b.addEventListener('click', async () => {
  const rows = tableCells($('#' + b.dataset.copytable)); if (rows.length < 2) return toast('Nothing to copy yet');
  const tsv = rows.map(r => r.join('\t')).join('\n'), html = '<table>' + rows.map((r, i) => '<tr>' + r.map(v => i ? `<td>${esc(v)}</td>` : `<th>${esc(v)}</th>`).join('') + '</tr>').join('') + '</table>';
  const ok = () => toast('Table copied');
  try { await navigator.clipboard.write([new ClipboardItem({'text/plain': new Blob([tsv], {type: 'text/plain'}), 'text/html': new Blob([html], {type: 'text/html'})})]); return ok(); } catch (e) {}
  const ta = document.createElement('textarea'); ta.value = tsv; document.body.appendChild(ta); ta.select(); let done = false; try { done = document.execCommand('copy'); } catch (e) {} ta.remove();
  if (done) ok(); else toast('Not copied: the browser blocked it. Use Save table (CSV).'); }));
/* integration table */
function dualUvCurves(run){
  if (!run || !Array.isArray(run.uvs)) return null;
  const c280 = run.uvs.find(u => uvWl(u) === '280' || /280/.test(u.name)), c260 = run.uvs.find(u => uvWl(u) === '260' || /260/.test(u.name));
  return c280 && c260 && c280 !== c260 ? {c280, c260} : null;
}
function peakRatio260(dual, r){
  if (!dual) return '';
  const baseAt = (c, x, a, b) => { if (opt.intBase === 'zero') return 0; const ia = nearestIdx(c.xs, a), ib = nearestIdx(c.xs, b), xa = c.xs[ia], xb = c.xs[ib]; return c.ys[ia] + (c.ys[ib] - c.ys[ia]) * (x - xa) / ((xb - xa) || 1); };
  const x = r.apex, a = dual.c260.ys[nearestIdx(dual.c260.xs, x)] - baseAt(dual.c260, x, r.a, r.b), b = dual.c280.ys[nearestIdx(dual.c280.xs, x)] - baseAt(dual.c280, x, r.a, r.b);
  return b > 5 ? fmt(a/b, 2) : '';
}
function overlayPeakRows(){
  const dec = numOr(opt.peakDec, 2), out = [];
  traces.filter(t => t.visible && t.peaks && t.peaks.length).forEach(t => {
    /* peaks are integrated on the whole trace as measured (x shift kept), not on the display: Y scale, normalization and the x range do not change Height, Area or % Area.
       The x range only decides which peaks are listed (#2038), as procFull does for runs */
    const pt = (() => { const sh = +t.xshift || 0, rx = [], ry = []; for (const r of t.rows) { const x = r[t.xc], y = r[t.yc]; if (x != null && y != null && isFinite(x) && isFinite(y)) { rx.push(x + sh); ry.push(y); } } const c = cleanXY(rx, ry); return processXY(c.xs, c.ys, -Infinity, Infinity, false, 1); })(); if (pt.xs.length < 2) return;
    const wLo = numOr(opt.xmin, -Infinity), wHi = numOr(opt.xmax, Infinity), inWin = x => x >= wLo && x <= wHi;
    const sh = +t.xshift || 0, pks = t.peaks.slice().sort((a, b) => a.x - b.x).map((pk, idx) => ({pk, xx: pk.x + sh, idx})).filter(q => q.xx >= pt.xs[0] && q.xx <= pt.xs[pt.xs.length - 1]);
    if (!pks.length) return;
    const items = pks.map(q => Object.assign(q, {im: peakApex(pt.xs, pt.ys, q.xx)}));
    const bound = (im, dir, stop) => { let j = im, m = im; for (;;) { const nj = j + dir; if (nj < 0 || nj >= pt.xs.length || (stop !== undefined && (dir < 0 ? nj <= stop : nj >= stop))) break; j = nj; if (pt.ys[j] <= pt.ys[m]) m = j; else if (pt.ys[im] - pt.ys[m] > 0 && pt.ys[j] - pt.ys[m] > 0.03 * (pt.ys[im] - pt.ys[m])) break; } return m; };
    const tSpan = items.map((it, k) => {
      let l = bound(it.im, -1, k > 0 ? items[k - 1].im : undefined), r = bound(it.im, 1, k < items.length - 1 ? items[k + 1].im : undefined);
      if (k > 0) { let v = items[k - 1].im; for (let j = items[k - 1].im; j <= it.im; j++) if (pt.ys[j] < pt.ys[v]) v = j; if (l < v) l = v; }
      if (k < items.length - 1) { let v = it.im; for (let j = it.im; j <= items[k + 1].im; j++) if (pt.ys[j] < pt.ys[v]) v = j; if (r > v) r = v; }
      return {l, r};
    });
    /* peaks that overlap (the valley between them stays above 10% of the smaller one) share one baseline under both, with a drop line at the valley: a line
       drawn up to the valley would cut away most of both areas. Peaks that come back down to the baseline keep their own */
    const line = (l, r) => x => pt.ys[l] + (pt.ys[r] - pt.ys[l])*(x - pt.xs[l])/((pt.xs[r] - pt.xs[l]) || 1), above = (i, f) => pt.ys[i] - f(pt.xs[i]);
    const groups = []; tSpan.forEach((s, k) => { const g = groups[groups.length - 1], q = k > 0 ? tSpan[k - 1] : null, f = g && q.r === s.l ? line(g.l, s.r) : null;
      if (f && above(s.l, f) > 0.1*Math.min(above(items[k - 1].im, f), above(items[k].im, f))) { g.r = s.r; g.n++; } else groups.push({l: s.l, r: s.r, n: 1}); s.g = groups[groups.length - 1]; });
    const tRows = items.map((it, k) => {
      const {l, r, g} = tSpan[k]; let reg = r > l ? integrateRegion(pt.xs, pt.ys, pt.xs[l], pt.xs[r], opt.ovIntBase === 'zero' ? 'zero' : 'line') : null;
      if (reg && g.n > 1 && opt.ovIntBase === 'drop') { const f = line(g.l, g.r), q = clipXY(pt.xs, pt.ys, pt.xs[l], pt.xs[r]); reg = {area: trapArea(q.xs, q.ys, f), height: above(it.im, f)}; }
      const area = reg && reg.area >= 0 ? reg.area : null /* below its baseline: no number, not 0 */, height = reg ? reg.height : pt.ys[it.im];
      return {trace: t, peak: it.pk.label || ('P' + (k + 1)), rt: fmt(pt.xs[it.im], dec), height, area, show: inWin(it.xx)};
    });
    const tot = tRows.reduce((s, q) => s + (q.area || 0), 0);
    tRows.forEach(q => { q.pct = tot > 0 && q.area != null ? 100 * q.area / tot : null; const show = q.show; delete q.show; if (show) out.push(q); });
  });
  return out;
}
function renderOverlayPeakTable(){
  const rows = overlayPeakRows(), tb = $('#intTable'), mb = $('#intMore'), cl = $('#intClear');
  tb.classList.remove('all'); mb.hidden = true; if (cl) cl.textContent = 'Clear peaks';
  const head = '<tr><th>Trace</th><th>Peak</th><th>RT</th><th>Height</th><th>Area</th><th>% Area</th></tr>';
  const body = rows.map(r => `<tr><td><span class="sw" style="background:${esc(r.trace.color)}"></span>${esc(r.trace.name)}</td><td>${esc(r.peak)}</td><td>${r.rt}</td><td>${fmtAuto(r.height)}</td><td>${r.area == null ? '<span title="The trace lies below this peak\'s baseline. Try another Peak table baseline under Peak labels">—</span>' : fmtAuto(r.area)}</td><td>${r.pct == null ? '—' : fmt(r.pct, 1)}</td></tr>`).join('');
  tb.innerHTML = head + (body || '<tr><td colspan="6" class="empty-row">No peaks in the visible window.</td></tr>');
}
/* a flat-topped peak (#1815): the UV detector clipped, so the area and the mass from it are lower bounds. The top counts as flat when
   the points within 0.3% of the maximum around the apex number 5 or more and span at least a quarter of the width at half height;
   a clean peak's top is under a tenth of it, however finely sampled */
function uvFlatTop(xs, ys, a, b){
  if (!xs || !ys) return false; const lo = Math.min(a, b), hi = Math.max(a, b); let i0 = -1, i1 = -1, im = -1;
  for (let i = 0; i < xs.length; i++) { if (!(xs[i] >= lo && xs[i] <= hi)) continue; if (i0 < 0) i0 = i; i1 = i; if (im < 0 || ys[i] > ys[im]) im = i; }
  if (im < 0 || i1 - i0 < 10) return false;
  let mn = Infinity; for (let i = i0; i <= i1; i++) mn = Math.min(mn, ys[i]);
  const mx = ys[im], amp = mx - mn; if (!(amp > 0)) return false;
  /* the tolerance is a share of the peak's own height above its baseline, not of the absolute signal (a 2000 mAU baseline made a 35 mAU bump
     look flat), with a floor of half the data's smallest step so that rounding to whole mAU is not read as a plateau (#2068) */
  let q = Infinity; for (let i = i0 + 1; i <= i1; i++) { const d = Math.abs(ys[i] - ys[i - 1]); if (d > 0 && d < q) q = d; }
  const tol = Math.max(amp * 0.003, isFinite(q) ? q/2 : 0); let p0 = im, p1 = im;
  while (p0 > i0 && mx - ys[p0 - 1] <= tol) p0--; while (p1 < i1 && mx - ys[p1 + 1] <= tol) p1++;
  const half = mn + amp / 2; let h0 = im, h1 = im; while (h0 > i0 && ys[h0 - 1] >= half) h0--; while (h1 < i1 && ys[h1 + 1] >= half) h1++;
  const pw = xs[p1] - xs[p0], hw = xs[h1] - xs[h0];
  return p1 - p0 + 1 >= 5 && hw > 0 && pw / hw >= 0.25;
}
/* UNICORN's own areas beside the app's, over the same volumes (#2197). Display only: nothing else reads them */
function renderUcCheck(run){
  const box = $('#ucCheck'); if (!box) return; const uv = run && uvOf(run), L = run && Array.isArray(run.ucPeaks) ? run.ucPeaks.filter(q => q && q.uv === uv.name && q.b > q.a && q.area > 0) : [];
  const rows = L.map((q, i) => { const g = integrateRegion(uv.xs, uv.ys, q.a, q.b, opt.intBase); return g ? {n: q.name || 'Peak ' + (i + 1), a: q.a, b: q.b, uc: q.area, app: g.area, d: 100*(g.area - q.area)/q.area} : null; }).filter(Boolean);
  box.hidden = !rows.length; if (!rows.length) { box.innerHTML = ''; return; }
  const bad = rows.filter(x => Math.abs(x.d) > 5);
  box.innerHTML = `<div class="tablewrap"><table class="itab mono" id="ucTable"><tr><th>UNICORN peak</th><th>Start (mL)</th><th>End (mL)</th><th>UNICORN area (mAU·mL)</th><th>Area here</th><th>Difference</th></tr>${rows.map(x => `<tr><td>${esc(x.n)}</td><td>${fmt(x.a, 2)}</td><td>${fmt(x.b, 2)}</td><td>${fmtAuto(x.uc)}</td><td>${fmtAuto(x.app)}</td><td${Math.abs(x.d) > 5 ? ' class="warnc"' : ''}>${x.d > 0 ? '+' : x.d < 0 ? '−' : ''}${fmt(Math.abs(x.d), 1)}%</td></tr>`).join('')}</table></div><p class="hint">${bad.length ? `${bad.length === 1 ? 'One area differs' : `${bad.length} areas differ`} from UNICORN by more than 5%. ` : 'These areas agree with UNICORN to within 5%. '}Both cover the volumes UNICORN used, as the trace above a baseline. UNICORN may draw its baseline differently.</p>`;
}
function renderIntTable(run){
  renderUcCheck(run);
  const cl = $('#intClear'); if (cl) cl.textContent = 'Clear regions';
  const rows = integRows(run), pool = poolRows(run), man = manEps(), E = ndEpsFor(run.id), hasEps = (man > 0 && man <= 100) || (!(man > 100) && !!(E && E.e > 0)), hasMg = (!massWhy(run) && hasEps) || !!(pool && pool.measured), gs = opt.intMethod === 'gauss' || opt.intMethod === 'tail', tailed = opt.intMethod === 'tail', u = xUnit(run);
  const clean = typeof cleanSeq === 'function' ? cleanSeq : s => String(s || '').replace(/^>.*$/gm, '').toUpperCase().replace(/[^A-Z]/g, '');
  const hasSeq = !!(clean(opt.protSeq) || clean(opt.tagSeq)), hasTheo = !massWhy(run) && hasSeq && !!theoFormFor(run) && (u !== 'min' || uvFlow(run) > 0);
  const sec = isSec(run), fit = sec ? secFit(secCalFor(run)) : null, hasKav = !!(fit && fit.useKav), hasMw = !!(fit && fit.mw), hasOl = hasMw && secMonoFor(run) > 0;
  /* A260/A280 at each peak when the run recorded both wavelengths */
  const dual = dualUvCurves(run), rat = !!dual;
  const ratAt = r => peakRatio260(dual, r);
  const cols = 13 + (rat ? 1 : 0) + (hasMg ? 1 : 0) + (hasTheo ? 1 : 0) + (gs ? 1 : 0) + (hasKav ? 1 : 0) + (hasMw ? 1 : 0) + (hasOl ? 1 : 0);
  const head = `<tr><th>Region</th><th>Start (${u})</th><th>End (${u})</th><th>${sec ? (u === 'min' ? 'Elution time' : 'Ve') : gs && !tailed ? 'Center' : 'Apex'} (${u})</th>${hasKav ? '<th title="(Ve − V0)/(Vt − V0)">Kav</th>' : ''}${hasMw ? '<th>Apparent mass (kDa)</th>' : ''}${hasOl ? '<th title="Apparent MW divided by the monomer mass. SEC sizes are typically good to 10 to 20%, and shape shifts them, so treat this as a guide to the oligomer state">× monomer</th>' : ''}<th>Height (mAU)</th><th>FWHM (${u})</th><th>Area (mAU·${u})</th><th>% of regions</th>${hasMg ? '<th>Protein (mg)</th>' : ''}${hasTheo ? '<th title="Theoretical mass from Beer-Lambert: flow × area × MW / (ε × path)">Theo. mass</th>' : ''}${rat ? '<th title="Ratio of absorbance at 260 and 280 nm at the peak. Around 0.57 for pure protein, higher when nucleic acid or bound nucleotide is present">A₂₆₀/A₂₈₀</th>' : ''}<th title="Cytiva UNICORN peak asymmetry at 10% height (As = b₀.₁₀ / a₀.₁₀)">As</th><th title="USP &lt;621&gt; / Ph. Eur. 2.2.46 tailing factor at 5% height (Tf = (a₀.₀₅ + b₀.₀₅) / 2a₀.₀₅)">Tf</th><th title="Half-height theoretical plates (N = 5.545 × (tR / FWHM)²)">Plates</th><th title="Half-height resolution from previous peak (Rs = 1.177 × ΔtR / (FWHM₁ + FWHM₂))">Rs</th>${gs ? '<th>Fit R²</th>' : ''}<th></th></tr>`;
  const uvF = uvOf(run), flats = [];
  const body = rows.map((r, k) => { const ri = run.integ.indexOf(r.reg), si = r.sec || {}, flat = !!uvF && uvFlatTop(uvF.xs, uvF.ys, r.a, r.b); if (flat) flats.push(r.name);
    const bp = si.byproduct, bpPct = bp ? Math.round((bp.exp - bp.kda)/bp.kda*100) : 0;
    const bpTag = bp ? ` <span class="badge sec-bp bp-${bp.kind}" title="${esc(`${bp.detail}: apparent ${fmt(bp.exp, 1)} kDa vs theoretical ${fmt(bp.kda, 1)} kDa (${bpPct >= 0 ? '+' : '−'}${Math.abs(bpPct)}%, within ±15%)`)}">${esc(bp.label)} · theo. ${esc(kdaText(bp.kda))} kDa</span>` : '';
    const mwCell = si.void ? (si.nearVoid ? '≈V₀ (excluded)' : 'void') : si.mw == null ? '' : `${si.extrap ? '~' : ''}${kdaRound(si.mw)}${bpTag}`, olCell = si.void || si.ratio == null ? '' : si.olig ? `${fmt(si.ratio, 1)}×` : `${fmt(si.ratio, 1)}× (below monomer)`;
    const tiny = r.gauss && rows.reduce((t, q) => t + Math.max(0, q.area || 0), 0)*0.01 > (r.area || 0);
    const lowR2 = gs && !(r.gauss && r.gauss.shape) && r.r2 != null && r.r2 < 0.96;
    return `<tr${tiny ? ' class="xrow" title="A fitted component with under 1% of the area"' : si.extrap ? ' title="Outside the range of your standards, so the size is an extrapolation"' : ''}><td><span class="sw" style="background:${esc(run.color)};opacity:.45"></span>${r.name}</td>
      <td><input type="number" step="0.01" id="ia${k}" data-ri="${ri}" data-rk="a" value="${esc(fmt(r.a, 2))}" aria-label="${r.name} start"></td>
      <td><input type="number" step="0.01" id="ib${k}" data-ri="${ri}" data-rk="b" value="${esc(fmt(r.b, 2))}" aria-label="${r.name} end"></td>
      <td${lowR2 ? ` class="warnc" title="Fit R² = ${fmt(r.r2, 3)} (< 0.96): symmetric Gaussian center (${fmt(r.apex, 2)} ${u}) shifts from empirical apex (${fmt(r.empApex ?? r.apex, 2)} ${u})"` : ''}>${fmt(r.apex, 2)}</td>${hasKav ? `<td>${si.kav == null ? '' : fmt(si.kav, 3)}</td>` : ''}${hasMw ? `<td>${mwCell}</td>` : ''}${hasOl ? `<td>${olCell}</td>` : ''}<td>${fmtAuto(r.height)}</td><td>${r.fwhm == null ? '—' : fmt(r.fwhm, 2)}</td><td>${fmtAuto(r.area)}</td><td>${r.pct == null ? '' : fmt(r.pct, 1)}</td>
      ${hasMg ? `<td${flat && r.mg != null ? ' class="warnc" title="The peak top is flat, so the UV detector was probably saturated: this mass is a lower bound. Dilute the load or use a shorter path length"' : r.scaled && r.mg != null ? ' title="Peak mass rescaled using the pool NanoDrop mass (concentration × measured volume)"' : ''}>${r.mg == null ? '' : (flat ? '≥' : r.scaled ? '≈' : '') + fmt(r.mg, 2)}</td>` : ''}${hasTheo ? `<td>${theoCell(r.theoMass, r.ndMass)}</td>` : ''}${rat ? `<td>${ratAt(r)}</td>` : ''}<td>${r.as == null ? '—' : fmt(r.as, 2)}</td><td>${r.tf == null ? '—' : fmt(r.tf, 2)}</td><td>${r.plates == null ? '—' : r.plates}</td><td>${r.rs == null ? '—' : fmt(r.rs, 2)}</td>${gs ? `<td${r.r2 != null && r.r2 < 0.98 ? ' class="warnc" title="Below 0.98, so one Gaussian may not describe this peak. Split it, or use trapezoid areas"' : ''}>${r.r2 == null ? '' : fmt(r.r2, 3)}</td>` : ''}<td><button type="button" class="xbtn" data-rdel="${ri}" aria-label="Remove ${r.name}">×</button></td></tr>`; }).join('');
  const blank = n => '<td></td>'.repeat(n);
  const poolTheo = pool ? theoPeakMass(pool.area, run) : null, poolNdUg = pool && pool.measured && pool.mg != null ? pool.mg * 1000 : null;
  const pr = pool ? `<tr class="pool" title="UV area across the pooled fractions, same baseline as the regions"><td><span class="sw" style="background:${esc(opt.poolColor)}"></span>Pool ${esc(pool.label)}</td><td>${fmt(pool.a, 2)}</td><td>${fmt(pool.b, 2)}</td>${blank(1 + (hasKav ? 1 : 0) + (hasMw ? 1 : 0) + (hasOl ? 1 : 0) + 2)}<td>${fmtAuto(pool.area)}</td><td></td>${hasMg ? `<td>${pool.mg == null ? '' : fmt(pool.mg, 2)}</td>` : ''}${hasTheo ? `<td>${theoCell(poolTheo, poolNdUg)}</td>` : ''}${rat ? '<td></td>' : ''}${blank(4 + (gs ? 1 : 0) + 1)}</tr>` : '';
  const note = sec && !hasMw && opt.secStds ? `<tr><td colspan="${cols}" class="empty-row">Add a column calibration under Size exclusion (SEC) to see apparent molecular weights and oligomer states.</td></tr>` : '';
  const mgWhy = (hasEps || man > 100) && !hasMg ? massWhy(run) : '', mgNote = mgWhy ? `<tr><td colspan="${cols}" class="empty-row">No protein mg: ${esc(mgWhy)}.</td></tr>` : hasEps && !massWhy(run) && pathAssumed(run) ? `<tr><td colspan="${cols}" class="empty-row">Protein mg use an assumed UV path of ${esc(fmtAuto(effPathMm()))} mm. Enter the real path on the run card.</td></tr>` : '';
  const scaleNote = hasMg && rows.some(r => r.scaled && r.mg != null) ? `<tr><td colspan="${cols}" class="empty-row">≈ Peak masses overlapping the pool are rescaled using the pool NanoDrop mass (concentration × measured volume), including any loss during concentration.</td></tr>` : '';
  const bpNote = hasMw && rows.some(r => r.sec && r.sec.byproduct) ? `<tr><td colspan="${cols}" class="empty-row">Post-cleavage SEC peaks within ±15% of expected cleavage byproducts (cleaved tag, protease, or uncut precursor) are annotated alongside their theoretical mass.</td></tr>` : '';
  const tailNote = tailed && rows.some(r => r.gauss && !r.gauss.shape) ? `<tr><td colspan="${cols}" class="empty-row">${esc(rows.filter(r => r.gauss && !r.gauss.shape).map(r => r.name).join(', '))}: the tailing fit was no better or did not settle, so this is the Gaussian fit.</td></tr>` : '';
  const skewNote = gs && !tailed && rows.some(r => r.r2 != null && r.r2 < 0.96) ? `<tr><td colspan="${cols}" class="empty-row warnc">Gaussian fit R² &lt; 0.96: fitted peak center shifts from the empirical apex on skewed or tailed peaks; switch Peak areas from to trapezoid for empirical apex values.</td></tr>` : '';
  const bi = blankInfo(run), blankNote = bi && bi.active ? `<tr><td colspan="${cols}" class="empty-row">Blank run subtracted: ${esc(bi.blank.name)}${bi.partial ? ` (${esc(fmt(bi.ovLo, 2))}–${esc(fmt(bi.ovHi, 2))} ${esc(bi.unit)}; outside left unsubtracted)` : ''}.</td></tr>` : '';
  $('#intTable').innerHTML = head + (body + pr || `<tr><td colspan="${cols}" class="empty-row">No regions yet. Drag across the chromatogram, or click Detect peaks.</td></tr>`) + note + mgNote + scaleNote + bpNote + tailNote + skewNote + blankNote + (flats.length ? `<tr><td colspan="${cols}" class="hint flatnote">${esc(flats.join(', '))}: flat top, so the UV detector was probably saturated. Area and mass are lower bounds (shown with ≥).</td></tr>` : '');
  /* FWHM, suitability metrics and fit quality wait behind More columns; A260/A280 stays visible */
  { const tb = $('#intTable'), hd = [...(tb.rows[0] || {cells: []}).cells].map(c => c.textContent), extra = hd.map(t => /^(FWHM\b|Fit R|Height\b|As$|Tf$|Plates$|Rs$)/.test(t));
    [...tb.rows].forEach(r => { if (r.cells.length !== hd.length) return; [...r.cells].forEach((c, i) => c.classList.toggle('xc', !!extra[i])); });
    const mb = $('#intMore'); mb.hidden = !extra.some(Boolean) && !tb.querySelector('.xrow'); mb.textContent = tb.classList.contains('all') ? 'Fewer columns' : `${extra.filter(Boolean).length} more columns`; }
}
$('#intMore').addEventListener('click', () => { $('#intTable').classList.toggle('all'); render(); });
/* the regions or peaks as they are now, for redo */
const integNow = r => () => { const s = JSON.stringify(r.integ || []); return () => { r.integ = JSON.parse(s); render(); }; };
const peaksNow = L => () => { const s = L.map(t => JSON.stringify(t.peaks || [])); return () => { L.forEach((t, i) => { t.peaks = JSON.parse(s[i]); }); renderList(); render(); }; };
function snapRunInteg(r, label){
  if (!r) return;
  const prev = JSON.parse(JSON.stringify(r.integ || []));
  pushUndo({label, now: integNow(r), fn: () => { r.integ = JSON.parse(JSON.stringify(prev)); render(); }});
}
$('#intTable').addEventListener('change', e => { const el = e.target; if (el.dataset.ri === undefined) return; const r = curRun(); if (!r) return;
  const reg = r.integ[+el.dataset.ri]; if (reg && isFinite(+el.value)) { snapRunInteg(r, 'peak region edit'); reg[el.dataset.rk] = +el.value; reg.auto = false; } render(); });
$('#intTable').addEventListener('click', e => { const b = e.target.closest('[data-rdel]'); if (!b) return; const r = curRun(); if (!r) return; snapRunInteg(r, 'remove peak region'); r.integ.splice(+b.dataset.rdel, 1); render(); });
$('#intAuto').addEventListener('click', () => { const r = curRun(); if (!r) { if (cur === 'overlay') { const prev = traces.map(t => ({t, peaks: JSON.parse(JSON.stringify(t.peaks || []))})); traces.filter(t => t.visible).forEach(detectPeaks); pushUndo({label: 'peak detection', now: peaksNow(prev.map(x => x.t)), fn: () => { prev.forEach(x => { x.t.peaks = JSON.parse(JSON.stringify(x.peaks)); }); renderList(); render(); }}); renderList(); render(); } return; } const prev = JSON.parse(JSON.stringify(r.integ || [])); const n = autoIntegrate(r); if (JSON.stringify(r.integ || []) !== JSON.stringify(prev)) pushUndo({label: 'peak detection', now: integNow(r), fn: () => { r.integ = JSON.parse(JSON.stringify(prev)); render(); }}); render(); toast(n ? `Found ${n} peak${n > 1 ? 's' : ''}. Adjust start and end in the table if needed.` : 'No peaks above the detection prominence'); });
$('#intClear').addEventListener('click', () => { const r = curRun(); if (!r) { if (cur === 'overlay') { const vis = traces.filter(t => t.visible && t.peaks && t.peaks.length); if (vis.length) { const prev = vis.map(t => ({t, peaks: JSON.parse(JSON.stringify(t.peaks))})); pushUndo({label: 'clear peaks', now: peaksNow(vis), fn: () => { prev.forEach(x => { x.t.peaks = JSON.parse(JSON.stringify(x.peaks)); }); renderList(); render(); }}); } traces.filter(t => t.visible).forEach(t => { t.peaks = []; }); renderList(); render(); } return; } if ((r.integ || []).length) snapRunInteg(r, 'clear regions'); r.integ = []; render(); });
function buildIntCsvString(){
  const clean = typeof cleanSeq === 'function' ? cleanSeq : s => String(s || '').replace(/^>.*$/gm, '').toUpperCase().replace(/[^A-Z]/g, '');
  const hasSeq = !!(clean(opt.protSeq) || clean(opt.tagSeq)), man = manEps();
  const hasTheoRun = r => !massWhy(r) && hasSeq && !!theoFormFor(r) && (xUnit(r) !== 'min' || uvFlow(r) > 0), anyTheo = runs.some(hasTheoRun);
  const anyBp = runs.some(r => isSec(r) && integRows(r).some(x => x.sec && x.sec.byproduct));
  const q = csvQuote, cols = ['Run','Region','Start','End','Apex or center','X unit','Height (mAU)','Area (mAU*x unit)','% of regions','Protein (mg)','Baseline','Method','FWHM','Fit R2','SEC calibration','Kav','Apparent MW (kDa)','Oligomer (MW / monomer)','Scale'];
  if (anyTheo) cols.push('theo_mass_ug');
  if (anyBp) cols.push('SEC annotation');
  cols.push('A260/A280', 'As (10%)', 'Tf (5%)', 'Plates', 'Rs');
  const lines = [cols.join(',')];
  runs.forEach(r => { const u = xUnit(r), cal = isSec(r) ? secCalFor(r) : null, p = poolRows(r), E = ndEpsFor(r.id), hasEps = (man > 0 && man <= 100) || (!(man > 100) && !!(E && E.e > 0)), hasMg = (!massWhy(r) && hasEps) || !!(p && p.measured), hasTheo = hasTheoRun(r), dual = dualUvCurves(r);
    integRows(r).forEach(x => { const si = x.sec || {}, mg = hasMg ? x.mg : null, tm = hasTheo ? x.theoMass : null, bp = si.byproduct;
      const row = [q(r.name), x.name, x.a.toFixed(3), x.b.toFixed(3), x.apex.toFixed(3), u, x.height.toFixed(2), x.area.toFixed(3), x.pct == null ? '' : x.pct.toFixed(2), mg == null ? '' : mg.toFixed(4), opt.intBase === 'zero' ? 'zero' : 'valley to valley', x.gauss ? (x.gauss.shape ? 'Tailing fit' : 'Gaussian fit') : 'trapezoid', x.fwhm == null ? '' : x.fwhm.toFixed(3), x.r2 == null ? '' : x.r2.toFixed(4),
        cal ? q(cal.name) : '', si.kav == null ? '' : si.kav.toFixed(4), si.void ? (si.nearVoid ? 'near void (excluded)' : 'void') : si.mw == null ? '' : (si.extrap ? '~' : '') + si.mw.toFixed(1), si.ratio == null ? '' : si.ratio.toFixed(2), mg == null ? '' : x.scaled ? 'NanoDrop-scaled' : 'Beer-Lambert'];
      if (anyTheo) row.push(tm == null ? '' : fmt(tm, 1));
      if (anyBp) row.push(bp ? q(`${bp.label} (theo. ${kdaText(bp.kda)} kDa)`) : '');
      row.push(peakRatio260(dual, x), x.as == null ? '' : x.as.toFixed(3), x.tf == null ? '' : x.tf.toFixed(3), x.plates == null ? '' : String(x.plates), x.rs == null ? '' : x.rs.toFixed(3));
      lines.push(row.join(',')); });
    if (p) {
      const pMg = hasMg ? p.mg : null, pTheo = hasTheo ? theoPeakMass(p.area, r) : null;
      const row = [q(r.name), q('Pool ' + p.label), p.a.toFixed(3), p.b.toFixed(3), '', u, '', p.area.toFixed(3), '', pMg == null ? '' : pMg.toFixed(4), opt.intBase === 'zero' ? 'zero' : 'line across pool', 'trapezoid', '', '', '', '', '', '', pMg == null ? '' : p.measured ? 'NanoDrop' : 'Beer-Lambert'];
      if (anyTheo) row.push(pTheo == null ? '' : fmt(pTheo, 1));
      if (anyBp) row.push('');
      row.push('', '', '', '', '');
      lines.push(row.join(','));
    }
  });
  return lines.length < 2 ? '' : lines.join('\r\n');
}
$('#intCsv').addEventListener('click', () => {
  if (cur === 'overlay') {
    const q = csvQuote, ovRows = overlayPeakRows();
    if (!ovRows.length) return toast('No peaks in the visible window');
    const csv = ['Trace,Peak,RT,Height,Area,% Area'].concat(ovRows.map(r => [q(r.trace.name), q(r.peak), r.rt, r.height.toFixed(2), r.area == null ? '' : r.area.toFixed(3), r.pct == null ? '' : r.pct.toFixed(2)].join(','))).join('\r\n');
    return saveFile('peak_integration.csv', csv);
  }
  const csv = buildIntCsvString();
  if (!csv) return toast('No integrated regions or pools yet');
  saveFile('peak_integration.csv', csv);
});
/* the peak table and the run chart point at each other (#2174): a row outlines its range on the chart, a range on the chart marks its row.
   The outline lies over the preview like the drag box, so it is never part of a saved figure */
const peakHi = document.createElement('div'); peakHi.className = 'peakhi'; peakHi.id = 'peakHi'; peakHi.hidden = true; wrap.appendChild(peakHi);
function rowRange(tr){ const r = tr && curRun(); if (!r) return null; if (tr.classList.contains('pool')) { const p = poolRows(r); return p ? {a: p.a, b: p.b} : null; }
  const el = tr.querySelector('[data-ri]'), g = el && (r.integ || [])[+el.dataset.ri]; return g ? {a: Math.min(g.a, g.b), b: Math.max(g.a, g.b)} : null; }
function peakMark(tr, q){ document.querySelectorAll('#intTable tr.pk-on').forEach(x => x.classList.remove('pk-on')); peakHi.hidden = true;
  const svg = paper.querySelector('svg'), c = chartAt(); if (!tr || !q || !svg || !c || !c.run) return;
  tr.classList.add('pk-on'); const g = c.g, X = v => g.L + (Math.max(g.xlo, Math.min(g.xhi, v)) - g.xlo)/(g.xhi - g.xlo)*(g.R - g.L);
  if (q.b <= g.xlo || q.a >= g.xhi) return;
  const m = svg.getScreenCTM(), wr = wrap.getBoundingClientRect(), a = new DOMPoint(c.ox + X(q.a), c.oy + g.T).matrixTransform(m), b = new DOMPoint(c.ox + X(q.b), c.oy + g.B).matrixTransform(m);
  Object.assign(peakHi.style, {left: (a.x - wr.left) + 'px', top: (a.y - wr.top) + 'px', width: Math.max(2, b.x - a.x) + 'px', height: (b.y - a.y) + 'px'}); peakHi.hidden = false; }
const peakOff = () => peakMark(null);
['mouseover', 'focusin'].forEach(ev => $('#intTable').addEventListener(ev, e => { const tr = e.target.closest('tr'); peakMark(tr, rowRange(tr)); }));
['mouseleave', 'focusout'].forEach(ev => $('#intTable').addEventListener(ev, peakOff));
paper.addEventListener('mousemove', e => { const c = chartAt(), p = c && c.run && !drag && svgPoint(e); if (!p) return peakOff();
  const g = c.g, lx = p.x - c.ox, ly = p.y - c.oy; if (lx < g.L || lx > g.R || ly < g.T || ly > g.B || (e.target.closest && e.target.closest('.zoom-inset'))) return peakOff();
  const x = g.xlo + (lx - g.L)/(g.R - g.L)*(g.xhi - g.xlo); let best = null, bq = null;
  document.querySelectorAll('#intTable tr').forEach(tr => { const q = tr.classList.contains('pool') ? null : rowRange(tr); if (q && x >= q.a && x <= q.b && (!bq || q.b - q.a < bq.b - bq.a)) { best = tr; bq = q; } });
  if (best !== document.querySelector('#intTable tr.pk-on')) peakMark(best, bq); });
paper.addEventListener('mouseleave', peakOff); new MutationObserver(peakOff).observe(paper, {childList: true});
paper.addEventListener('mouseleave', () => { $('#readout').textContent = ''; });
paper.addEventListener('click', e => {
  if (e.target.id === 'paperPick') { $('#file').click(); return; }
  if (!G) return;
  if (G.gel) {
    if ((!marking || marking.gelId !== G.gel.id) && tagMode) {
      const p = svgPoint(e), P = G.p, g = G.gel; if (!p || p.y < P.imgTop || p.y > P.imgTop + P.ih || !g.pix) return;
      const i = Math.floor((p.x - P.ix)/P.laneW); if (i < 0 || i >= gelLabels(g).length) return;
      const ln = gelBands(g)[i]; if (!ln || ln.marker) { toast('That is the ladder lane. Click a band in a sample lane.'); return; }
      const yR = g.crop.t + (p.y - P.imgTop)/P.ih*(g.crop.b - g.crop.t), tol = numOr(opt.tagTol, 2)/100*(g.crop.b - g.crop.t);
      const ed = g.edits || (g.edits = {added: [], removed: []});
      let b = null; ln.bands.forEach(x => { const d = Math.abs(x.yRot - yR); if (d <= tol*2 && (!b || d < Math.abs(b.yRot - yR))) b = x; });
      if (tagMode === 'add') {
        const tolE = 0.006*(g.crop.b - g.crop.t); if (b && Math.abs(b.yRot - yR) <= tolE*2) { toast('There is already a band there.'); return; }
        bandSnap(g); ed.removed = ed.removed.filter(x => !(x.lane === i && Math.abs(x.y - yR) <= Math.max(tolE*2, x.half || 0))); ed.added.push({lane: i, y: yR});
        g.tags = (g.tags || []).filter(t => !(t.lane === i && t.kind === 'none' && Math.abs(t.y - yR) <= tolE*2)); render(); return;
      }
      if (tagMode === 'remove') {
        if (!b) { toast('No band there to remove.'); return; }
        bandSnap(g); removeBand(g, i, b); render(); return;
      }
      if (!b) { toast('No band detected there. Use "Add band" to add it by hand, or lower the detection threshold.'); return; }
      bandSnap(g); g.tags = g.tags || []; const ex = tagOf(g, i, b);
      if (ex && (ex.lane == null) === !e.shiftKey) { if (ex.kind === tagMode) g.tags.splice(g.tags.indexOf(ex), 1); else ex.kind = tagMode; }
      else g.tags.push({kind: tagMode, y: b.yRot, lane: e.shiftKey ? i : null});
      render(); return;
    }
    if (!marking || marking.gelId !== G.gel.id) return;
    const p = svgPoint(e), P = G.p; if (!p || p.y < P.imgTop || p.y > P.imgTop + P.ih) return;
    const g = G.gel, c = g.crop, vals = ladderVals(g);
    g.marks.push({kda: vals[marking.idx], y: c.t + (p.y - P.imgTop)/P.ih*(c.b - c.t), idx: marking.idx}); g._bands = null; marking.idx++;
    if (marking.idx >= vals.length) { marking = null; toast('Ladder marked. The kDa labels now appear with every run that uses this gel.'); }
    render(); return;
  }
  if (G.run || G.comp || G.L === undefined || (e.target.closest && e.target.closest('.zoom-inset'))) return;
  const p = svgPoint(e), oyM = G.oyMain || 0; if (!p || p.x < G.L - 4 || p.x > G.R + 4) return;
  const dx = invx(p.x); let best = null;
  G.P.forEach(q => { const i = nearestIdx(q.xs, dx); const d = Math.abs(G.py(q.yp[i]) + oyM - p.y); if (!best || d < best.d) best = {q, d}; });
  if (!best || best.d > 24) { toast('Click closer to a trace to label a peak'); return; }
  const {q} = best, span = 8*(G.xhi - G.xlo)/(G.R - G.L);
  let a = lowerBound(q.xs, dx - span), bI = lowerBound(q.xs, dx + span), m = a;
  for (let i=a;i<Math.min(bI, q.xs.length);i++) if (q.yp[i] > q.yp[m]) m = i;
  const t = q.t, sh = +t.xshift || 0, x = q.xs[m] - sh;
  const hit = t.peaks.findIndex(pk => Math.abs(G.px(pk.x + sh) - G.px(q.xs[m])) < 6);
  if (hit >= 0) t.peaks.splice(hit, 1); else { t.peaks.push({x, label: ''}); t.peaks.sort((u,v)=>u.x-v.x); }
  if (!opt.showPeaks) { opt.showPeaks = true; syncControls(); }
  renderList(); render();
});

