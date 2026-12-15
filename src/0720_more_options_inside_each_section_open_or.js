/* ---------- More options inside each section (open or closed remembered), and the settings search ---------- */
/* rarely changed settings: moved, never removed, so every id and label stays. A setting changed from its default opens its More options. */
const ADV = {'sub:rwin': ['o-fracEvery', 'o-runPad'], 'sub:rgel': ['o-gelAlign', 'o-gelGap', 'o-gelSide', 'o-linkFrom', 'o-laneMark', 'o-laneAlpha', 'gelSizeReset', 'gelOffReset'], 'sub:rpool': ['o-poolColor'],
  'Peak integration': ['o-intProm', 'o-path', 'o-eps', 'o-intFill'], 'Processing': ['o-baseline', 'o-smooth'], 'Peak labels': ['o-peakRot', 'o-peakDec', 'o-prom', 'o-peakColor', 'o-peakMax'],
  'Window': ['o-zoomInsetPos', 'o-zoomInsetSize'], 'Axes': ['o-ticksOut', 'o-y2grad', 'o-y2cond', 'o-sbValue', 'o-sbUnit'], 'Figure style': ['o-lw', 'o-font', 'o-bg', 'o-dashTraces'], 'Layout': ['o-stack'],
  'sub:gcrop': ['o-gelAutoCrop', 'o-gelFrame'], 'sub:gbands': ['o-targetArrow', 'o-tagShow', 'o-purRow', 'o-tagCounts', 'o-bandLabels', 'o-purBase', 'o-tagTol', 'o-bandSens', 'recoveryMatrix'], 'sub:gknown': ['o-knownTol', 'o-knownMin', 'o-knownCount']};
const moreBoxes = [];
Object.entries(ADV).forEach(([key, ids]) => {
  const host = key.startsWith('sub:') ? document.querySelector(`#panel details.sub[data-sub="${key.slice(4)}"]`) : [...document.querySelectorAll('#panel > .grp')].find(g => { const h = g.querySelector(':scope > h2'); return h && h.firstChild && h.firstChild.textContent.trim() === key; });
  if (!host) return;
  const d = document.createElement('details'), body = document.createElement('div'); d.className = 'more'; d.dataset.more = key; body.className = 'morebody';
  const sm = document.createElement('summary'); sm.textContent = 'More options'; d.append(sm, body);
  ids.forEach(id => { const e = document.getElementById(id), w = e && (e.tagName === 'BUTTON' ? e : e.closest('label') || e); if (w && host.contains(w)) { const p = w.parentElement; body.appendChild(w); if (p && p !== host && !p.id && p.matches('.row, .checks') && !p.children.length) p.remove(); } });
  if (!body.children.length) return;
  host.appendChild(d); moreBoxes.push(d);
  try { if (localStorage.getItem('hfb-more-' + key) === '1') d.open = true; } catch (e) {}
  d.addEventListener('toggle', () => { if (document.body.classList.contains('searching')) return; try { localStorage.setItem('hfb-more-' + key, d.open ? '1' : '0'); } catch (e) {} }); });
{ const gcSub = document.querySelector('details.sub[data-sub="gcrop"]'), ps = $('#panelSearch'), sm = gcSub && gcSub.querySelector(':scope > summary');
  if (sm) sm.addEventListener('click', e => { if (!e.defaultPrevented && !document.body.classList.contains('searching')) gcSub._usr = 1; });
  if (gcSub && ps) queueMicrotask(() => ps.addEventListener('input', () => { gcSub._usr = 0; if (!ps.value.trim()) { let sv = null; try { sv = localStorage.getItem('hfb-sub-gcrop'); } catch (e) {} const g = curGel(); if (MODE === 'proj' && g) { gcSub._projAuto = 1; gcSub.open = (!g.invert && gelRawMedian(g) < 64) ? true : (opt.gelAutoCrop && g.autoCropped && !g.trimTouched) ? sv === '1' : sv !== '0'; } else if (MODE !== 'proj' && gcSub._projAuto) { gcSub._projAuto = 0; gcSub.open = sv !== '0'; } } })); }
/* a setting changed from its default is never hidden: its More options opens (once, so closing it by hand sticks) */
let searchSync = null;
function moreSync(){
  moreBoxes.forEach(d => { const nd = [...d.querySelectorAll('[data-opt]')].some(e => { const k = e.dataset.opt; return k in DEF && JSON.stringify(opt[k]) !== JSON.stringify(DEF[k]); });
    if (nd && !d._nd) { d.open = true; if (searchSync) searchSync(d); } d._nd = nd; });
  if (searchSync) searchSync(); }
{ const inp = $('#panelSearch'), emp = $('#searchEmpty'); let saved = null, unhid = [];
  const matchEl = (el, q, card) => { let t = card ? (el.title || '') : el.textContent + ' ' + (el.title || '');
    if (card) { const w = document.createTreeWalker(el, 4); for (let n; (n = w.nextNode()); ) if (!n.parentElement || n.parentElement.tagName !== 'OPTION') t += ' ' + n.nodeValue; }
    el.querySelectorAll('input, select, textarea, [title]').forEach(x => { if (x.title) t += ' ' + x.title;
      if (x.tagName === 'SELECT') { if (x.selectedOptions) [...x.selectedOptions].forEach(o => { t += ' ' + o.textContent + ' ' + o.value; }); }
      else if (x.value && x.type !== 'checkbox' && x.type !== 'radio' && x.type !== 'color') t += ' ' + x.value; });
    return t.toLowerCase().includes(q); };
  const run = () => { if (!inp) return; const q = inp.value.trim().toLowerCase(), pn = $('#panel');
    unhid.forEach(g => { g.hidden = true; }); unhid = [];
    if (!q) { if (saved) { saved.forEach(([el, st]) => { if (el.matches('.grp')) { el.classList.toggle('collapsed', st); const h = el.querySelector(':scope > h2'); if (h) h.setAttribute('aria-expanded', String(!st)); } else el.open = st; }); saved = null; }
      document.body.classList.remove('searching'); pn.querySelectorAll('.srchmiss').forEach(x => x.classList.remove('srchmiss')); if (emp) emp.hidden = true; return; }
    if (!saved) saved = [...pn.querySelectorAll(':scope > .grp'), ...pn.querySelectorAll('details.sub, details.more')].map(el => [el, el.matches('.grp') ? el.classList.contains('collapsed') : el.open]);
    document.body.classList.add('searching');
    pn.querySelectorAll('.srchmiss').forEach(x => x.classList.remove('srchmiss'));
    const labs = [...pn.querySelectorAll('label')].filter(l => !l.closest('#stepsPanel, #stepSheet, #projTitleCard, .psearch, #list .trace, #ndList .ndr'));
    labs.forEach(l => { if (!matchEl(l, q, false)) l.classList.add('srchmiss'); });
    const cards = [...pn.querySelectorAll('#list .trace, #ndList .ndr')];
    cards.forEach(c => { if (!matchEl(c, q, true)) c.classList.add('srchmiss'); else { c.querySelectorAll('details').forEach(d => { if (matchEl(d, q, true)) d.open = true; });
      const g = c.closest('#dataPanel, #ndPanel'); if (g && g.hidden) { unhid.push(g); g.hidden = false; } } });
    pn.querySelectorAll('#ndList .ndg').forEach(g => { if (!g.querySelector('.ndr:not(.srchmiss)')) g.classList.add('srchmiss'); });
    const hits = [...labs.filter(l => !l.classList.contains('srchmiss') && !l.closest('[hidden]')), ...cards.filter(c => !c.classList.contains('srchmiss') && !c.closest('[hidden]'))];
    hits.forEach(l => { for (let a = l.parentElement; a && a !== pn; a = a.parentElement) { if (a.matches('details')) a.open = true; if (a.matches('.grp')) { a.classList.remove('collapsed'); const h = a.querySelector(':scope > h2'); if (h) h.setAttribute('aria-expanded', 'true'); } } });
    pn.querySelectorAll('details.more, details.sub, #wfLayoutMore').forEach(d => { if (!d.closest('#list .trace, #ndList .ndr') && !hits.some(x => d.contains(x))) d.classList.add('srchmiss'); });
    pn.querySelectorAll(':scope > .grp').forEach(g => { if (!g.closest('#stepsPanel, #stepSheet, #projTitleCard') && !hits.some(x => g.contains(x))) g.classList.add('srchmiss'); });
    if (emp) emp.hidden = hits.length > 0; };
  searchSync = d => { if (d) { const s = saved && saved.find(x => x[0] === d); if (s) s[1] = true; return; } unhid = []; if (inp && inp.value.trim()) run(); };
  if (inp) inp.addEventListener('input', run); }
function grpStatus(){
  const set = (name, t) => { document.querySelectorAll('#panel > .grp > h2').forEach(h => { if (h.firstChild.textContent.trim() === name) { const st = h.querySelector('.st'); if (st) st.textContent = t; } }); };
  set('Processing', [opt.baseline === 'none' ? 'as recorded' : opt.baseline === 'min' ? 'zeroed' : 'drift removed', +opt.smooth ? `smoothed ${opt.smooth} pt` : 'no smoothing'].join(', '));
  set('Axes', [opt.frame ? 'full frame' : 'open axes', opt.ticksOut ? 'ticks out' : 'ticks in'].join(', '));
  set('Figure style', `${numOr(opt.w, 3.5)} × ${numOr(opt.h, 2.6)} in, ${numOr(opt.fs, 8)} pt ${opt.font}`);
  set('Peak integration', opt.intMethod === 'gauss' ? 'Gaussian fit' : opt.intMethod === 'tail' ? 'tailing fit' : 'trapezoid');
  set('Window', 'auto unless set');
  set('Peak labels', opt.showPeaks ? 'shown' : 'hidden');
  { const F = protForms(); set('Protein', F.length ? `${fmt(F[0].mass/1000, 1)} kDa, pI ${fmt(F[0].pi, 1)}${struct ? ', ' + struct.code : ''}` : struct ? struct.code : 'no sequence yet'); }
  set('NanoDrop', ndSamples.length ? `${ndSamples.length} reading${ndSamples.length === 1 ? '' : 's'}, ${new Set(ndSamples.filter(s => s.runId).map(s => s.runId)).size} steps` : 'none yet');
}
