/* ---------- cloning workflow: tracker figure, attempt forms, methods text and the agarose gel editor ---------- */
function buildCloneTrackerSVG(k){
  const c = CL(), fs = fontSize(), lw = Math.max(0.1, numOr(opt.lw, 0.75)), aw = Math.max(0.5, Math.min(lw, 1.5 * fs / 8)), okabe = PAL.okabe;
  const nStages = c.stages.length, pad = Math.max(14, fs * 2.1), lf = fs * 0.72, markR = Math.max(3.5, fs * 0.52);
  const slotW = Math.max(fs * 3.1, 24);
  const tplTitle = c.tpl && CL_TPL[c.tpl] ? CL_TPL[c.tpl].t : (PROJ ? PROJ.name + ' — Cloning' : 'Cloning');
  const nDone = c.stages.filter(stg => !stg.skip && stg.at.some(a => CL_OK(a.st))).length;
  const nLive = c.stages.filter(stg => !stg.skip).length;
  const sumTxt = nStages ? `${nDone} of ${nLive} done` : 'No workflow chosen';
  const headMinW = pad * 2 + (tplTitle.length + sumTxt.length + 3) * fs * 0.58;
  const stripMinW = pad * 2 + Math.max(1, nStages) * slotW;
  const W = Math.max(numOr(opt.w, 3.5) * 72, headMinW, stripMinW);
  const headH = fs * 2.2, aboveH = nStages > 1 ? lf * 1.8 : fs * 0.5, stripH = markR * 2 + fs * 0.9, belowH = nStages ? lf * 1.9 : fs * 1.6;
  const H = pad * 0.7 + headH + aboveH + stripH + belowH + pad * 0.5;
  const s = [svgHead(W, H)];
  if (opt.bg) s.push(`<rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>`);

  const yTop = pad * 0.7, headY = yTop + fs * 1.1, yRule = yTop + headH - fs * 0.4;
  s.push(`<text x="${r2(pad)}" y="${r2(headY)}" font-size="${r2(fs)}" font-weight="bold" fill="#000000">${esc(tplTitle)}</text>`);
  s.push(`<text x="${r2(W - pad)}" y="${r2(headY)}" text-anchor="end" font-size="${r2(fs * 0.85)}" fill="#555555">${esc(sumTxt)}</text>`);
  s.push(`<line x1="${r2(pad)}" y1="${r2(yRule)}" x2="${r2(W - pad)}" y2="${r2(yRule)}" stroke="#d8dce6" stroke-width="${r2(Math.max(0.6, aw * 0.8))}"/>`);

  if (!nStages) {
    s.push(`<text x="${r2(pad)}" y="${r2(yRule + fs * 1.6)}" font-size="${r2(fs * 0.9)}" fill="#888888">Choose a cloning workflow</text>`);
  } else {
    const x0 = pad + slotW / 2, xSpan = W - pad * 2 - slotW, stepX = nStages > 1 ? xSpan / (nStages - 1) : 0;
    const cxOf = i => nStages > 1 ? x0 + i * stepX : W / 2;
    const cy = yTop + headH + aboveH + stripH / 2;
    if (nStages > 1) s.push(`<line x1="${r2(cxOf(0))}" y1="${r2(cy)}" x2="${r2(cxOf(nStages - 1))}" y2="${r2(cy)}" stroke="#c8cdd8" stroke-width="${r2(Math.max(0.8, aw))}"/>`);
    c.stages.forEach((stg, i) => {
      const cx = cxOf(i), last = stg.at.length ? stg.at[stg.at.length - 1] : null;
      const state = stg.skip ? 'skip' : (last && last.st === 'fail') ? 'fail' : stg.at.some(a => CL_OK(a.st)) ? 'done' : 'todo';
      const isCur = ('clone:' + stg.id) === curStep || ('clone:' + stg.id) === k;
      if (isCur) {
        s.push(`<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(markR + fs * 0.4)}" fill="${lerpHex(okabe[2], '#ffffff', 0.86)}" stroke="${okabe[2]}" stroke-width="${r2(Math.max(0.7, aw))}"/>`);
      }
      s.push(`<g data-stage="${esc(stg.id)}" data-state="${state}">`);
      if (state === 'done') {
        s.push(`<circle data-mark="done" cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(markR)}" fill="${okabe[3]}" stroke="${okabe[3]}" stroke-width="${r2(aw)}"/>`);
      } else if (state === 'fail') {
        s.push(`<circle data-mark="fail" cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(markR)}" fill="#ffffff" stroke="#c93b2b" stroke-width="${r2(Math.max(1.2, aw * 1.6))}"/>`);
      } else if (state === 'skip') {
        const cr = markR * 0.52;
        s.push(`<circle data-mark="skip" cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(markR)}" fill="#ffffff" stroke="#8f96a8" stroke-width="${r2(aw)}"/>`);
        s.push(`<path d="M${r2(cx - cr)} ${r2(cy - cr)}L${r2(cx + cr)} ${r2(cy + cr)}M${r2(cx + cr)} ${r2(cy - cr)}L${r2(cx - cr)} ${r2(cy + cr)}" stroke="#8f96a8" stroke-width="${r2(aw)}" stroke-linecap="round"/>`);
      } else {
        s.push(`<circle data-mark="todo" cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(markR)}" fill="#ffffff" stroke="#5a6177" stroke-width="${r2(aw)}"/>`);
      }
      s.push('</g>');
      const up = i % 2 === 1, ly = up ? cy - markR - fs * 0.65 : cy + markR + fs * 0.65 + lf * 0.85;
      s.push(`<text x="${r2(cx)}" y="${r2(ly)}" text-anchor="middle" font-size="${r2(lf)}"${isCur ? ' font-weight="bold" fill="#000000"' : ' fill="#444444"'}>${esc(clShortLabel(stg))}</text>`);
    });
  }

  s.push('</svg>');
  const geo = {W, H, L: pad, R: W - pad, T: pad * 0.7, B: H - pad * 0.5, step: k};
  return {svg: s.join(''), geo};
}
let clOpen = '', clArm = '', clHtml = '', clPickTpl = false;
function clField(a, fd){ const v = a.f[fd.k] == null ? '' : a.f[fd.k], at = `data-cf="${esc(fd.k)}" data-at="${esc(a.id)}"`, lab = esc(fd.l) + (fd.ty === 'n' && fd.x ? ` (${esc(fd.x)})` : '');
  if (fd.ty === 'c') return `<label class="check cl-wide"><input type="checkbox" ${at}${v ? ' checked' : ''}> ${lab}</label>`;
  if (fd.ty === 'a' || fd.ty === 'q') return `<label class="f cl-wide">${lab}<textarea rows="2" ${at}${fd.ty === 'q' ? ' class="cl-seq" spellcheck="false"' : ''}>${esc(v)}</textarea></label>`;
  if (fd.ty === 's' || fd.ty === 'g') { const stg = (clAt(a.id) || {}).s, os = fd.ty === 'g' ? gels.map(g => g.name) : fd.x.includes('|') ? fd.x.split('|') : fd.x.split('/');
    if (fd.ty === 'g' && stg && stg.gel && stg.gel.name && !os.includes(stg.gel.name)) os.unshift(stg.gel.name);
    const all = os.includes(v) || !hasTxt(v) ? os : os.concat([v]);
    return `<label class="f">${lab}<select ${at}><option value="">${fd.ty === 'g' ? ((gels.length || (stg && stg.gel && stg.gel.name)) ? 'No gel linked' : 'No gel image in this project yet') : 'Not recorded'}</option>${all.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select></label>`; }
  if (fd.ty === 'b') { const bs = CL().stages.filter(s => s.kind === 'cc_batch').flatMap(s => s.at).map(x => x.f.id).filter(hasTxt);
    return `<label class="f cl-wide">${lab}<input type="text" list="clBatches" ${at} value="${esc(v)}" placeholder="${bs.length ? 'Choose a batch made in this project, or type one' : 'Batch ID and aliquot'}"><datalist id="clBatches">${bs.map(b => `<option value="${esc(b)}">`).join('')}</datalist></label>`; }
  return `<label class="f">${lab}<input type="${fd.ty === 'd' ? 'date' : 'text'}"${fd.ty === 'n' ? ' inputmode="decimal"' : ''} ${at} value="${esc(v)}"></label>`; }
function clAttemptHtml(s, a, i, hide){ const d = CL_KIND[s.kind], src = clSources(d), open = clOpen === a.id || (!s.at.some(x => x.id === clOpen) && i === s.at.length - 1);
  return `<details class="cl-at" data-atbox="${esc(a.id)}"${open ? ' open' : ''}><summary><b>Attempt ${i + 1}</b><span class="cl-badge cl-${a.st}">${esc(CL_ST[a.st])}</span></summary><div class="cl-grid">
    <label class="f">Status<select data-cst="${esc(a.id)}">${Object.keys(CL_ST).map(k => `<option value="${esc(k)}"${k === a.st ? ' selected' : ''}>${esc(CL_ST[k])}</option>`).join('')}</select></label>
    ${clField(a, {k: '_d', l: 'Date', ty: 'd'})}${clField(a, {k: '_op', l: 'Operator', ty: 't'})}
    ${d.from ? `<label class="f cl-wide">Comes from<select data-cfrom="${esc(a.id)}"><option value="">${src.length ? 'Not linked' : 'Nothing to link to yet'}</option>${src.map(x => `<option value="${esc(x.a.id)}"${x.a.id === a.from ? ' selected' : ''}>${esc(x.lab)}</option>`).join('')}</select></label>` : ''}
    ${(d.ck || []).length ? `<div class="cl-wide cl-ck">${d.ck.map((t, j) => `<label class="check"><input type="checkbox" data-cck="${j}" data-at="${esc(a.id)}"${a.ck[j] ? ' checked' : ''}> ${esc(t)}</label>`).join('')}</div>` : ''}
    ${clFields(d).filter(fd => !(hide && hide[fd.k])).map(fd => clField(a, fd)).join('')}${clField(a, {k: '_dev', l: 'Deviations', ty: 'a'})}${clField(a, {k: '_n', l: 'Result and notes', ty: 'a'})}
    <div class="cl-wide cl-acts"><button type="button" class="btn quiet" data-cl="dup" data-v="${esc(a.id)}">Duplicate this attempt</button>${s.at.length > 1 ? `<button type="button" class="btn danger${clArm === 'at:' + a.id ? ' armed' : ''}" data-cl="rmat" data-v="${esc(a.id)}">${clArm === 'at:' + a.id ? 'Remove? Click again' : 'Remove attempt'}</button>` : ''}</div></div></details>`; }
function clMethodsText(){
  const c = CL(); if (!c) return '';
  const cm = cleanSeq(opt.protSeq) || prep.gb ? constructModel() : null;
  const lc = t => !t ? t : /^[A-Z][A-Z0-9]|^[A-Z][a-z]+[A-Z]/.test(t) ? t : t.replace(/^./, x => x.toLowerCase());
  const art = t => /^[aeiouäÄ]/i.test(t) || /^[FHLMNRSX][A-Z0-9]/.test(t) ? 'an' : 'a';
  if (c.type === 'expression') {
    if (!c.ext || (!hasTxt(c.ext.src) && !(c.ext.ver === 'yes' && hasTxt(c.ext.note)))) return '';
    const src = hasTxt(c.ext.src) ? c.ext.src.trim().replace(/\.$/, '') : '';
    const ver = c.ext.ver === 'yes' && hasTxt(c.ext.note);
    const pl = (hasTxt(prep.name) ? prep.name.trim() : (cm && cm.name) || (hasTxt(prep.trPlasmid) ? prep.trPlasmid.trim() : '')) || '';
    const pIntro = pl ? `Plasmid ${pl}` : 'The plasmid';
    if (src) return `${pIntro} was obtained from ${src}${ver ? `, and was sequence verified (${c.ext.note.trim().replace(/\.$/, '')})` : ''}.`;
    return `${pIntro} was sequence verified (${c.ext.note.trim().replace(/\.$/, '')}).`;
  }
  if (c.type !== 'cloning') return '';
  const okAttempts = s => (s && !s.skip && Array.isArray(s.at) ? s.at.filter(a => CL_OK(a.st)) : []);
  const lastOkAt = kind => {
    const stgs = c.stages.filter(s => s.kind === kind && !s.skip);
    for (let i = stgs.length - 1; i >= 0; i--) {
      const at = stgs[i].at.slice().reverse().find(a => CL_OK(a.st));
      if (at) return at;
    }
    return null;
  };
  const ts = c.stages.find(s => s.kind === 'transfer');
  const ta = ts && !ts.skip ? ts.at.slice().reverse().find(a => CL_OK(a.st)) : null;
  if (c.stages.some(s => s.kind === 'transfer') && !ta) return '';
  if (!c.stages.some(s => okAttempts(s).length)) return '';

  const wfName = c.tpl && CL_TPL[c.tpl] ? CL_TPL[c.tpl].t : '';
  const pl = (ta && hasTxt(ta.f.plasmid) ? ta.f.plasmid.trim() : '') ||
             (lastOkAt('select') && hasTxt(lastOkAt('select').f.plasmid) ? lastOkAt('select').f.plasmid.trim() : '') ||
             (lastOkAt('design_mut') && hasTxt(lastOkAt('design_mut').f.parent) ? lastOkAt('design_mut').f.parent.trim() : '') ||
             (lastOkAt('design') && hasTxt(lastOkAt('design').f.construct) ? lastOkAt('design').f.construct.trim() : '') ||
             (hasTxt(prep.name) ? prep.name.trim() : '') ||
             (hasTxt(prep.trPlasmid) ? prep.trPlasmid.trim() : '');

  const dma = lastOkAt('design_mut');
  let mutStr = '';
  if (dma) {
    const parts = [];
    if (hasTxt(dma.f.mutType)) parts.push(`${art(dma.f.mutType)} ${dma.f.mutType.toLowerCase()}`);
    if (hasTxt(dma.f.pos)) parts.push(`at position ${dma.f.pos.trim()}`);
    if (hasTxt(dma.f.codonFrom) && hasTxt(dma.f.codonTo)) parts.push(`(${dma.f.codonFrom.trim()} to ${dma.f.codonTo.trim()})`);
    else if (hasTxt(dma.f.codonTo)) parts.push(`(to ${dma.f.codonTo.trim()})`);
    if (hasTxt(dma.f.expLen)) parts.push(`(${dma.f.expLen.trim()} bp)`);
    mutStr = parts.join(' ');
  }
  const da = lastOkAt('design');
  let constrStr = '';
  if (da) {
    const parts = [];
    if (hasTxt(da.f.insert)) parts.push(`insert ${da.f.insert.trim()}`);
    if (hasTxt(da.f.vector)) parts.push(`vector ${da.f.vector.trim()}`);
    if (hasTxt(da.f.target)) parts.push(`for ${da.f.target.trim()}`);
    if (hasTxt(da.f.method)) parts.push(`by ${da.f.method.trim()}`);
    if (hasTxt(da.f.expLen)) parts.push(`(${da.f.expLen.trim()} bp)`);
    constrStr = parts.join(' ');
  }
  const dha = lastOkAt('design_hifi');
  let hifiStr = '';
  if (dha) {
    const parts = [];
    if (hasTxt(dha.f.gblock)) parts.push(`gBlock ${dha.f.gblock.trim()}`);
    if (hasTxt(dha.f.vector)) parts.push(`vector ${dha.f.vector.trim()}`);
    if (hasTxt(dha.f.finalLen)) parts.push(`(${dha.f.finalLen.trim()} bp)`);
    hifiStr = parts.join(' ');
  }

  let intro = '';
  if (pl) {
    intro = `Plasmid ${pl} was generated${wfName ? ` by ${wfName}` : ''}`;
    if (dma && hasTxt(dma.f.parent)) intro += ` from ${dma.f.parent.trim()}`;
    if (mutStr) intro += `, introducing ${mutStr}`;
    else if (constrStr) intro += ` (${constrStr})`;
    else if (hifiStr) intro += ` (${hifiStr})`;
    intro += '.';
  } else if (wfName) {
    intro = `${wfName} was performed`;
    if (dma && hasTxt(dma.f.parent)) intro += ` on ${dma.f.parent.trim()}`;
    if (mutStr) intro += ` to introduce ${mutStr}`;
    else if (constrStr) intro += ` (${constrStr})`;
    else if (hifiStr) intro += ` (${hifiStr})`;
    intro += '.';
  } else if (mutStr || constrStr || hifiStr) {
    intro = `Cloning was performed${mutStr ? ` to introduce ${mutStr}` : constrStr ? ` (${constrStr})` : ` (${hifiStr})`}.`;
  }

  const pcrAt = lastOkAt('pcr_setup');
  let pcrSent = '';
  if (pcrAt && hasTxt(pcrAt.f.pol)) {
    pcrSent = `PCR amplification was performed with ${pcrAt.f.pol.trim()}${hasTxt(pcrAt.f.expSize) ? ` (expected amplicon ${pcrAt.f.expSize.trim()} bp)` : ''}.`;
  }

  const kldAt = lastOkAt('kld'), hifiAt = lastOkAt('hifi'), asmAt = lastOkAt('assembly');
  let asmSent = '';
  if (kldAt) {
    asmSent = `PCR products were treated by KLD treatment${hasTxt(kldAt.f.inc) ? ` (${kldAt.f.inc.trim()})` : ''}.`;
  } else if (hifiAt) {
    asmSent = `HiFi assembly was performed${hasTxt(hifiAt.f.mix) ? ` with ${hifiAt.f.mix.trim()}` : ''}${hasTxt(hifiAt.f.inc) ? ` (${hifiAt.f.inc.trim()})` : ''}.`;
  } else if (asmAt) {
    asmSent = `Assembly was performed by ${hasTxt(asmAt.f.method) ? asmAt.f.method.trim() : 'DNA assembly'}${hasTxt(asmAt.f.kit) ? ` using ${asmAt.f.kit.trim()}` : ''}.`;
  }

  const trAt = lastOkAt('transform');
  const trHost = trAt && hasTxt(trAt.f.host) ? trAt.f.host.trim() : '';
  const tfHost = ta && hasTxt(ta.f.host) ? ta.f.host.trim() : '';
  let hostSent = '';
  if (trHost && tfHost) {
    hostSent = `Reaction products were transformed into ${trHost}${trAt && hasTxt(trAt.f.method) ? ` by ${lc(trAt.f.method.trim())}` : ''}, and transferred to ${tfHost} for expression.`;
  } else if (trHost) {
    hostSent = `Reaction products were transformed into ${trHost}${trAt && hasTxt(trAt.f.method) ? ` by ${lc(trAt.f.method.trim())}` : ''}.`;
  } else if (tfHost) {
    hostSent = `The construct was transferred to ${tfHost} for expression.`;
  }

  const seqAt = lastOkAt('seq'), selAt = lastOkAt('select');
  const prov = seqAt && hasTxt(seqAt.f.provider) ? seqAt.f.provider.trim() : '';
  const seqM = seqAt && hasTxt(seqAt.f.method) ? seqAt.f.method.trim() : '';
  const verified = c.stages.some(s => s.kind === 'select' && !s.skip && s.at.some(a => CL_OK(a.st) && a.f.ver === 'Sequence verified'));
  const bypassed = !!(ta && ta.f.bypass), seqScope = /sanger/i.test(seqM) ? 'the insert and cloning junctions' : /whole-plasmid|nanopore|\bont\b/i.test(seqM) ? 'the whole-plasmid sequence' : 'the sequence';
  let seqSent = '';
  if (prov) {
    if (bypassed) {
      seqSent = `Sequencing was performed by ${prov}${seqM ? ` (${seqM})` : ''}; verification was not recorded (bypassed).`;
    } else if (verified) {
      seqSent = `Sequencing by ${prov}${seqM ? ` (${seqM})` : ''} confirmed ${seqScope}.`;
    } else if (selAt && selAt.f.ver === 'Failed verification') {
      seqSent = `Sequencing by ${prov}${seqM ? ` (${seqM})` : ''} failed verification.`;
    } else {
      seqSent = `Sequencing was performed by ${prov}${seqM ? ` (${seqM})` : ''}.`;
    }
  } else {
    if (bypassed) {
      seqSent = `Sequence verification was not recorded (bypassed).`;
    } else if (verified) {
      seqSent = seqM ? `${seqM} confirmed ${seqScope}.` : `A sequence-verified clone was confirmed.`;
    }
  }

  const sents = [intro, pcrSent, asmSent, hostSent, seqSent].filter(Boolean);
  return sents.join(' ');
}
const clTypeSel = () => `<div class="cl-type"><button type="button" class="tgl" role="switch" data-ctype="1" aria-checked="${prep.includeCloning ? 'true' : 'false'}"><span class="tgl-t" aria-hidden="true"></span>Cloning</button></div>`;
function agEvenLanes(L){ const n = Math.max(1, L.length), gap = Math.min(.02, .45 / n); L.forEach((l, i) => { l.x = i / n + gap / 2; l.w = 1 / n - gap; }); }
function agNormalizeLanes(g){ const L = g.lanes || (g.lanes = []); if (!L.length) return L;
  if (!L.every(l => isFinite(+l.x) && isFinite(+l.w) && +l.w > 0)) { agEvenLanes(L); return L; }
  L.forEach(l => { l.x = Math.max(0, Math.min(.98, +l.x)); l.w = Math.max(.025, Math.min(1 - l.x, +l.w)); });
  L.sort((a, b) => a.x - b.x); return L;
}
function agLaneStyle(l){ return `left:${r2(100 * l.x)}%;width:${r2(100 * l.w)}%`; }
function agPaintLanes(g){ agNormalizeLanes(g); document.querySelectorAll('#ag-lane-editor [data-ag-lane]').forEach(el => { const l = g.lanes[+el.dataset.agLane]; if (l) el.style.cssText = agLaneStyle(l); }); }
async function agAutoDetectLanes(s){ const g = s.gel = s.gel || {}, old = (g.lanes || []).length || 3; let n = old;
  if (g.image) try { const im = await new Promise((res, rej) => { const x = new Image(); x.onload = () => res(x); x.onerror = rej; x.src = g.image; });
    const c = document.createElement('canvas'), W = Math.min(900, im.naturalWidth), H = Math.max(1, Math.round(im.naturalHeight * W / im.naturalWidth)); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(im, 0, 0, W, H); const d = x.getImageData(0, 0, W, H).data, a = [];
    for (let ix = 0; ix < W; ix++) { let v = 0; for (let iy = Math.floor(H*.08); iy < Math.ceil(H*.94); iy += Math.max(1, Math.floor(H/160))) { const j = 4 * (iy * W + ix); v += Math.abs((d[j] + d[j+1] + d[j+2]) / 3 - 128); } a.push(v); }
    const lo = Math.min(...a), hi = Math.max(...a), cut = lo + (hi - lo) * .35; let groups = 0, inRun = false;
    a.forEach(v => { if (v > cut && !inRun) { groups++; inRun = true; } else if (v <= cut) inRun = false; }); if (groups) n = groups;
  } catch(e) {}
  n = Math.max(3, Math.min(12, n)); g.lanes = Array.from({length:n}, () => ({label:'', type:'', expected:''})); agEvenLanes(g.lanes); return g.lanes;
}
function clAgaroseHtml(s){
  if (!s || s.kind !== 'gel') return '';
  const noGel = !s.gel, g = s.gel = s.gel || {};
  const hasImg = !!(g && g.image);
  const canRestore = !!(g && g.origImage && (g.image !== g.origImage || g.name !== g.origName || g.replaced));
  const a0 = s.at && s.at[0] ? s.at[0] : null;
  const f0 = a0 ? a0.f : {};
  if (noGel && hasTxt(f0.expSize)) Object.defineProperty(g, '_legacyExp', {value: String(f0.expSize), configurable: true});

  if (!g.lanes || !g.lanes.length) {
    g.lanes = [
      {label: 'M', type: 'DNA ladder', expected: ''},
      {label: 'PCR-1', type: 'Sample', expected: f0.expSize || '1200 bp'},
      {label: 'NTC', type: 'No-template control', expected: ''}
    ];
  }
  const pct = hasTxt(g.pct) ? String(g.pct) : (hasTxt(f0.pct) ? String(f0.pct) : '1');
  const buffer = hasTxt(g.buffer) ? String(g.buffer) : 'TAE 1x';
  const stain = hasTxt(g.stain) ? String(g.stain) : 'SYBR Safe';
  const voltage = hasTxt(g.voltage) ? String(g.voltage) : '100 V';
  const duration = hasTxt(g.duration) ? String(g.duration) : '45 min';
  const ladderProd = hasTxt(g.ladderProduct) ? String(g.ladderProduct) : (hasTxt(f0.ladder) ? String(f0.ladder) : '1 kb ladder');
  const ladderCat = g.ladderCat !== undefined ? String(g.ladderCat) : 'N3232S';
  const ladderSizes = hasTxt(g.ladderSizes) ? String(g.ladderSizes) : '100, 200, 300, 400, 500, 600, 700, 800, 900, 1000';
  const date = hasTxt(g.date) ? String(g.date) : (f0._d || '');
  const operator = hasTxt(g.operator) ? String(g.operator) : (f0._op || '');
  const exp = hasTxt(g.experiment) ? String(g.experiment) : (g.runName || '');
  const orient = g.orientation || (g.bottomToTop ? 'bottom-to-top' : '');
  const imager = g.instrument || g.imager || '';
  const exposure = g.exposure != null ? String(g.exposure) : '';
  const brightness = g.brightness || (g.adjustments && g.adjustments.brightness) || '';
  const hasBrightnessAdj = g.adjBrightnessContrast != null ? !!g.adjBrightnessContrast : !!((g.adjustments && ((g.adjustments.brightness != null && g.adjustments.brightness !== '100' && g.adjustments.brightness !== '') || (g.adjustments.contrast != null && g.adjustments.contrast !== '100' && g.adjustments.contrast !== ''))) || (g.brightness && g.brightness !== '100' && g.brightness !== '0'));
  const lanesAdj = !!g.lanesCroppedRearranged;
  const notes = hasTxt(g.notes) ? String(g.notes) : (g.deviations || f0._n || f0._dev || '');

  return `<div class="cl-wide cl-gel-box">
    <div class="cl-gel-upload${hasImg ? ' has-img' : ''}" data-cl-drop="gel" data-stg="${esc(s.id)}" tabindex="0" role="region" aria-label="Agarose gel image upload">
      <input type="file" class="cl-gel-file" data-cl-file="${esc(s.id)}" accept="image/png,image/jpeg,image/tiff,.png,.jpg,.jpeg,.tif,.tiff" hidden>
      ${hasImg ? ((adj => `
        <div class="cl-ag-tools" role="toolbar" aria-label="Gel image adjustments">
          <button type="button" class="btn quiet${agCropMode ? ' on' : ''}" id="ag-crop" data-cl="ag-crop" aria-pressed="${agCropMode ? 'true' : 'false'}" title="Drag a rectangle on the image">${agCropMode ? 'Cancel crop' : 'Crop'}</button>
          ${adj.crop ? `<button type="button" class="btn quiet" data-cl="ag-uncrop">Clear crop</button>` : ''}
          <label>Rotation<input type="range" id="ag-rot" data-ag-tool="rot" min="-180" max="180" step="0.5" value="${esc(adj.rot)}"></label>
          <button type="button" class="btn quiet" id="ag-rot-dn" data-cl="ag-rot-dn" title="Rotate 1° anticlockwise" aria-label="Rotate minus 1 degree">−1°</button>
          <input type="number" id="ag-rot-n" data-ag-tool="rotN" min="-180" max="180" step="0.1" value="${esc(adj.rot)}" aria-label="Rotation in degrees">
          <button type="button" class="btn quiet" id="ag-rot-up" data-cl="ag-rot-up" title="Rotate 1° clockwise" aria-label="Rotate plus 1 degree">+1°</button>
          <label>Brightness<input type="range" id="ag-bright" data-ag-tool="bright" min="0" max="200" step="1" value="${esc(adj.bright)}"><span id="ag-bright-v">${adj.bright}%</span></label>
          <label>Contrast<input type="range" id="ag-contrast" data-ag-tool="contrast" min="0" max="200" step="1" value="${esc(adj.contrast)}"><span id="ag-contrast-v">${adj.contrast}%</span></label>
          <button type="button" class="btn quiet" id="ag-reset" data-cl="ag-reset">Reset adjustments</button>
        </div>
        <div class="cl-gel-preview">
          <canvas class="cl-gel-canvas${agCropMode ? ' cropping' : ''}" id="ag-canvas" role="img" aria-label="${esc(g.name || 'Agarose gel')}, adjusted view"></canvas>
          <img class="cl-gel-img" src="${esc(g.image)}" alt="${esc(g.name || 'Agarose gel')}" hidden>
          <div class="cl-gel-info"><span class="cl-gel-name">${esc(g.name || 'Gel image')}</span></div>
        </div>`)(agAdj(g))) + `
        <div class="cl-gel-acts">
          <button type="button" class="btn quiet" data-cl="gel-pick" data-stg="${esc(s.id)}">Replace image</button>
          ${canRestore ? `<button type="button" class="btn quiet" data-cl="gel-restore" data-stg="${esc(s.id)}">Restore original</button>` : ''}
        </div>
      ` : `
        <div class="cl-gel-empty">
          <p class="hint">Drop agarose gel image here (PNG, JPEG, TIFF), or choose a file</p>
          <button type="button" class="btn" data-cl="gel-pick" data-stg="${esc(s.id)}">Choose gel image</button>
        </div>
      `}
    </div>

    <div class="cl-ag-section cl-ag-meta">
      <div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin-bottom:8px">
        <h4 style="margin:0;font-size:13px;font-weight:600">Gel Metadata &amp; Publication Figure</h4>
        <button type="button" class="btn primary" id="cl-gen-ag-fig" data-cl="gen-ag-fig">Generate figure</button>
      </div>

      ${(agNormalizeLanes(g), hasImg ? `<div class="ag-lane-editor${g.publicationView ? ' pub' : ''}" id="ag-lane-editor" aria-label="Agarose gel lane editor">
        <img src="${esc(g.image)}" alt="${esc(g.name || 'Agarose gel')} lane editor image">
        <div class="ag-lane-overlay">
          ${g.lanes.map((l, idx) => `<div class="ag-lane-shade" data-ag-lane="${idx}" style="${agLaneStyle(l)}"></div>`).join('')}
          ${g.lanes.map((l, idx) => `<div class="ag-lane-zone" data-ag-lane="${idx}" style="${agLaneStyle(l)}" aria-label="Lane ${idx + 1}; drag to move or drag an edge to resize"></div>`).join('')}
          ${g.lanes.map((l, idx) => `<div class="ag-lane-label" data-ag-lane="${idx}" style="${agLaneStyle(l)}">${esc(l.label || (l.type === 'DNA ladder' ? 'M' : 'Lane ' + (idx + 1)))}</div>`).join('')}
        </div>
      </div>
      <div class="cl-gel-acts"><button type="button" class="btn" id="ag-auto-lanes" data-cl="ag-auto-lanes">Auto-detect lanes</button><button type="button" class="btn quiet" id="ag-publication-view" data-cl="ag-publication" aria-pressed="${g.publicationView ? 'true' : 'false'}">${g.publicationView ? 'Edit lane overlays' : 'Publication view'}</button></div>
      <p class="ag-lane-help">Drag inside a lane to move it; drag either edge to resize. Alternating shade and boundaries are editing aids only and are hidden in publication view.</p>` : '')}
      <h4 style="margin:12px 0 6px;font-size:13px;font-weight:600">Lanes Setup</h4>
      <div class="cl-ag-lanes" id="ag-lane-list" style="display:grid;gap:6px">
        ${g.lanes.map((l, idx) => `
          <div class="row" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center" data-lane-row="${idx}">
            <span style="font-size:12px;font-weight:600;min-width:24px">#${idx + 1}</span>
            <input type="text" id="ag-lane-label-${idx}" class="ag-lane-label" data-lane-idx="${idx}" data-lane-k="label" value="${esc(l.label)}" placeholder="Label (e.g. M, PCR-1, NTC)" style="flex:1;min-width:72px" aria-label="Lane ${idx + 1} label">
            <select id="ag-lane-type-${idx}" class="ag-lane-type" data-lane-idx="${idx}" data-lane-k="type" style="flex:1.4;min-width:110px" aria-label="Lane ${idx + 1} type">
              <option value=""${!l.type ? ' selected' : ''}>Unassigned</option>
              <option value="DNA ladder"${l.type === 'DNA ladder' ? ' selected' : ''}>DNA ladder</option>
              <option value="Sample"${l.type === 'Sample' ? ' selected' : ''}>Sample</option>
              <option value="Positive control"${l.type === 'Positive control' ? ' selected' : ''}>Positive control</option>
              <option value="Negative control"${l.type === 'Negative control' ? ' selected' : ''}>Negative control</option>
              <option value="No-template control"${l.type === 'No-template control' ? ' selected' : ''}>No-template control</option>
              <option value="Empty"${l.type === 'Empty' ? ' selected' : ''}>Empty</option>
            </select>
            <input type="text" id="ag-lane-exp-${idx}" class="ag-lane-exp" data-lane-idx="${idx}" data-lane-k="expected" value="${esc(l.expected || '')}" placeholder="Expected size (e.g. 1200 bp)" style="flex:1.2;min-width:96px" aria-label="Lane ${idx + 1} expected size">
            <button type="button" class="mini" id="ag-add-band-${idx}" data-cl="add-ag-band" data-lane-idx="${idx}" title="Add band to lane ${idx + 1}">+ Band</button>
            <button type="button" class="mini" data-cl="split-ag-lane" data-lane-idx="${idx}" title="Split lane ${idx + 1}">Split</button>
            ${idx < g.lanes.length - 1 ? `<button type="button" class="mini" data-cl="merge-ag-lane" data-lane-idx="${idx}" title="Merge lane ${idx + 1} with lane ${idx + 2}">Merge</button>` : ''}
            <button type="button" class="icon" data-cl="rm-ag-lane" data-lane-idx="${idx}" title="Remove lane" aria-label="Remove lane ${idx + 1}">✕</button>
          </div>
        `).join('')}
      </div>
      <div style="margin-top:6px">
        <button type="button" class="btn quiet" id="ag-add-lane" data-cl="add-ag-lane">+ Add lane</button>
      </div>

      <div class="cl-grid cl-ag-section">
        <label class="f cl-wide">Saved ladder<select id="ag-ladder-preset" data-ag="ladderPreset">${Object.entries(AG_LADDERS).map(([k, v]) => `<option value="${esc(k)}"${g.ladderPreset === k ? ' selected' : ''}>${esc(v.name)}</option>`).join('')}</select></label>
        <label class="f cl-wide">Selected ladder fragment sizes (bp or kb)<input type="text" id="ag-ladder-sizes" data-ag="ladderSizes" value="${esc(ladderSizes)}" placeholder="e.g. 100 bp, 0.2 kb, 300 bp"></label>
        ${agCalibrationHtml(s)}
      </div>

      ${agBandsHtml(s)}

      <div class="cl-grid cl-ag-section">
        <p class="cl-ag-subhead">Electrophoresis conditions</p>
        <label class="f">Agarose %<input type="text" inputmode="decimal" id="ag-pct" data-ag="pct" value="${esc(pct)}" placeholder="e.g. 1.5"></label>
        <label class="f">Running buffer &amp; conc.<input type="text" id="ag-buffer" data-ag="buffer" value="${esc(buffer)}" placeholder="e.g. TAE 1x"></label>
        <label class="f">DNA stain<input type="text" id="ag-stain" data-ag="stain" value="${esc(stain)}" placeholder="e.g. SYBR Safe"></label>
        <label class="f">Voltage<input type="text" id="ag-voltage" data-ag="voltage" value="${esc(voltage)}" placeholder="e.g. 120 V"></label>
        <label class="f">Run duration<input type="text" id="ag-duration" data-ag="duration" value="${esc(duration)}" placeholder="e.g. 45 min"></label>
        <label class="f">Gel orientation<select id="ag-orientation" data-ag="orientation">
          <option value="">Not specified</option>
          <option value="top-to-bottom"${orient === 'top-to-bottom' ? ' selected' : ''}>Top-to-bottom (standard)</option>
          <option value="bottom-to-top"${orient === 'bottom-to-top' ? ' selected' : ''}>Bottom-to-top</option>
          <option value="horizontal-left"${orient === 'horizontal-left' ? ' selected' : ''}>Horizontal (left to right)</option>
          <option value="horizontal-right"${orient === 'horizontal-right' ? ' selected' : ''}>Horizontal (right to left)</option>
        </select></label>
        <p class="cl-ag-subhead">Provenance &amp; ladder catalog</p>
        <label class="f">Gel date<input type="date" id="ag-date" data-ag="date" value="${esc(date)}"></label>
        <label class="f">Operator<input type="text" id="ag-operator" data-ag="operator" value="${esc(operator)}" placeholder="Operator name or initials"></label>
        <label class="f cl-wide">Experiment or PCR run<input type="text" id="ag-experiment" data-ag="experiment" value="${esc(exp)}" placeholder="Experiment or PCR run name"></label>
        <label class="f">Ladder product<input type="text" id="ag-ladder-product" data-ag="ladderProduct" value="${esc(ladderProd)}" placeholder="e.g. 1 kb DNA ladder"></label>
        <label class="f">Manufacturer<input type="text" id="ag-ladder-manufacturer" data-ag="ladderManufacturer" value="${esc(hasTxt(g.ladderManufacturer) ? String(g.ladderManufacturer) : '')}" placeholder="e.g. New England Biolabs"></label>
        <label class="f">Ladder catalog #<input type="text" id="ag-ladder-cat" data-ag="ladderCat" value="${esc(ladderCat)}" placeholder="e.g. N3232S"></label>
        <p class="cl-ag-subhead">Imaging &amp; figure disclosures</p>
        <label class="f">Imaging instrument<input type="text" id="ag-instrument" data-ag="instrument" value="${esc(imager)}" placeholder="e.g. GelDoc, transilluminator"></label>
        <label class="f">Exposure / acquisition<input type="text" id="ag-exposure" data-ag="exposure" value="${esc(exposure)}" placeholder="e.g. 500 ms, auto"></label>
        <label class="f">Brightness adjustment<input type="number" id="ag-brightness" data-ag="brightness" data-ag-adj="brightness" value="${esc(brightness)}" placeholder="e.g. 100 or 120"></label>
        <label class="check cl-wide"><input type="checkbox" id="ag-bottom-to-top" data-ag="bottomToTop"${g.bottomToTop ? ' checked' : ''}> Run bottom-to-top (shows migration-direction arrow)</label>
        <label class="check cl-wide"><input type="checkbox" id="ag-show-migration" data-ag="showMigration"${g.showMigration ? ' checked' : ''}> Show migration-direction arrow</label>
        <label class="check cl-wide"><input type="checkbox" id="ag-adj-brightness" data-ag="adjBrightnessContrast"${hasBrightnessAdj ? ' checked' : ''}> Brightness or contrast adjusted</label>
        <label class="check cl-wide"><input type="checkbox" id="ag-lanes-adjusted" data-ag="lanesCroppedRearranged"${lanesAdj ? ' checked' : ''}> Lanes cropped or rearranged</label>
        <label class="f cl-wide">Notes and deviations<textarea id="ag-notes" data-ag="notes" rows="2" placeholder="Notes, deviations or observations (e.g. slight smearing in lane 3)">${esc(notes)}</textarea></label>
      </div>
    </div>
  </div>`;
}
/* agarose gel image adjustments (#1482): crop, rotation, brightness and contrast are kept as parameters in gel.adj and
   applied only when the view is drawn, so the stored image is never changed and Reset brings back the original pixels.
   Order: rotate the whole image, crop a rectangle of the rotated image (fractions), then brightness and contrast (CSS filter math). */
let agCropMode = false, agDrag = null, agImgC = null;
function agAdj(g){ const a = g && g.adj && typeof g.adj === 'object' ? g.adj : {}, n = (v, d, lo, hi) => { v = Number(v); return isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  const c = a.crop && typeof a.crop === 'object' ? a.crop : null, x = c ? n(c.x, 0, 0, 1) : 0, y = c ? n(c.y, 0, 0, 1) : 0, w = c ? Math.min(n(c.w, 1, 0, 1), 1 - x) : 0, h = c ? Math.min(n(c.h, 1, 0, 1), 1 - y) : 0;
  return {rot: n(a.rot, 0, -180, 180), bright: n(a.bright, 100, 0, 200), contrast: n(a.contrast, 100, 0, 200), crop: c && w > 0.01 && h > 0.01 ? {x, y, w, h} : null}; }
const agStage = () => CL().stages.find(x => 'clone:' + x.id === curStep && x.kind === 'gel');
function agPaint(){ const cv = $('#ag-canvas'); if (!cv) return; const s = agStage(), g = s && s.gel; if (!g || !g.image) return;
  if (!agImgC || agImgC.src !== g.image) { const img = new Image(), c = agImgC = {src: g.image, img, ok: false}; img.onload = () => { c.ok = true; if (agImgC === c) agPaint(); }; img.src = g.image; return; }
  if (!agImgC.ok) return;
  const img = agImgC.img, a = agAdj(g), W = img.naturalWidth, H = img.naturalHeight; let src = img, SW = W, SH = H;
  if (a.rot) { const r = a.rot * Math.PI / 180, cs = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r)), rc = document.createElement('canvas'); SW = rc.width = Math.max(1, Math.round(W * cs + H * sn)); SH = rc.height = Math.max(1, Math.round(W * sn + H * cs));
    const rx = rc.getContext('2d'); rx.translate(SW / 2, SH / 2); rx.rotate(r); rx.drawImage(img, -W / 2, -H / 2); src = rc; }
  const cr = !agCropMode && a.crop ? a.crop : null, sx = cr ? Math.round(cr.x * SW) : 0, sy = cr ? Math.round(cr.y * SH) : 0, sw = cr ? Math.max(1, Math.min(SW - sx, Math.round(cr.w * SW))) : SW, sh = cr ? Math.max(1, Math.min(SH - sy, Math.round(cr.h * SH))) : SH;
  cv.width = sw; cv.height = sh; const x = cv.getContext('2d'); x.clearRect(0, 0, sw, sh); x.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
  if (a.bright !== 100 || a.contrast !== 100) { const d = x.getImageData(0, 0, sw, sh), p = d.data, b = a.bright / 100, k = a.contrast / 100, lut = new Uint8ClampedArray(256);
    for (let v = 0; v < 256; v++) lut[v] = Math.round((v * b - 127.5) * k + 127.5);
    for (let i = 0; i < p.length; i += 4) { p[i] = lut[p[i]]; p[i + 1] = lut[p[i + 1]]; p[i + 2] = lut[p[i + 2]]; }
    x.putImageData(d, 0, 0); }
  if (!agCropMode) { const hasEdits = !!(a.rot || a.crop || a.bright !== 100 || a.contrast !== 100); try { g.adjImage = hasEdits ? cv.toDataURL('image/png') : null; } catch (e) {} }
  if (agCropMode) { const q = agDrag || a.crop; if (q) { const rx = q.x * sw, ry = q.y * sh, rw = q.w * sw, rh = q.h * sh, lw = Math.max(1, sw / 200);
    x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, 0, sw, ry); x.fillRect(0, ry + rh, sw, sh - ry - rh); x.fillRect(0, ry, rx, rh); x.fillRect(rx + rw, ry, sw - rx - rw, rh);
    x.strokeStyle = '#fff'; x.lineWidth = lw; x.setLineDash([4 * lw, 3 * lw]); x.strokeRect(rx, ry, rw, rh); } } }
async function agEnsureAdjImage(target){
  const stages = target ? (target.kind === 'gel' ? [target] : (target.gel ? [{gel: target.gel}] : [{gel: target}])) : ((prep && prep.cloning && prep.cloning.stages) || []);
  for (const s of stages) {
    const g = s && s.gel; if (!g || !g.image) continue;
    const a = agAdj(g), hasEdits = !!(a.rot || a.crop || a.bright !== 100 || a.contrast !== 100);
    if (!hasEdits) { g.adjImage = null; continue; }
    if (g.adjImage) continue;
    try {
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = g.image; });
      const W = img.naturalWidth, H = img.naturalHeight; let src = img, SW = W, SH = H;
      if (a.rot) { const r = a.rot * Math.PI / 180, cs = Math.abs(Math.cos(r)), sn = Math.abs(Math.sin(r)), rc = document.createElement('canvas'); SW = rc.width = Math.max(1, Math.round(W * cs + H * sn)); SH = rc.height = Math.max(1, Math.round(W * sn + H * cs));
        const rx = rc.getContext('2d'); rx.translate(SW / 2, SH / 2); rx.rotate(r); rx.drawImage(img, -W / 2, -H / 2); src = rc; }
      const cr = a.crop ? a.crop : null, sx = cr ? Math.round(cr.x * SW) : 0, sy = cr ? Math.round(cr.y * SH) : 0, sw = cr ? Math.max(1, Math.min(SW - sx, Math.round(cr.w * SW))) : SW, sh = cr ? Math.max(1, Math.min(SH - sy, Math.round(cr.h * SH))) : SH;
      const cv = document.createElement('canvas'); cv.width = sw; cv.height = sh; const x = cv.getContext('2d'); x.clearRect(0, 0, sw, sh); x.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
      if (a.bright !== 100 || a.contrast !== 100) { const d = x.getImageData(0, 0, sw, sh), p = d.data, b = a.bright / 100, k = a.contrast / 100, lut = new Uint8ClampedArray(256);
        for (let v = 0; v < 256; v++) lut[v] = Math.round((v * b - 127.5) * k + 127.5);
        for (let i = 0; i < p.length; i += 4) { p[i] = lut[p[i]]; p[i + 1] = lut[p[i + 1]]; p[i + 2] = lut[p[i + 2]]; }
        x.putImageData(d, 0, 0); }
      g.adjImage = cv.toDataURL('image/png');
    } catch (e) {}
  }
}
function agSetAdj(s, k, v){ const a = agAdj(s.gel); if (k === 'crop') a.crop = v; else a[k] = Number(v); s.gel.adj = agAdj({adj: a}); if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1; }
const agFrac = (cv, e) => { const r = cv.getBoundingClientRect(); return {x: Math.min(1, Math.max(0, (e.clientX - r.left) / (r.width || 1))), y: Math.min(1, Math.max(0, (e.clientY - r.top) / (r.height || 1)))}; };
async function handleAgaroseGelUpload(file, s){
  if (!file || !s) return;
  try {
    const canvas = await imageToCanvas(file);
    const dataUrl = canvas.toDataURL('image/png');
    keepRaw([file]);
    const rf = rawFiles.find(r => r.name === file.name && r.size === file.size);
    const rawId = rf ? rf.id : '';
    const prevName = s.gel ? s.gel.name : '';
    if (!s.gel || !s.gel.origImage) {
      s.gel = Object.assign({}, s.gel, {
        name: file.name,
        image: dataUrl,
        imageId: '',
        origName: file.name,
        origImage: dataUrl,
        origImageId: '',
        rawId,
        origRawId: rawId,
        replaced: false,
        annotations: (s.gel && s.gel.annotations) || [],
        lanes: (s.gel && s.gel.lanes) || [],
        bands: (s.gel && s.gel.bands) || [],
        results: (s.gel && s.gel.results) || {}
      });
    } else {
      s.gel.image = dataUrl;
      s.gel.imageId = '';
      s.gel.name = file.name;
      s.gel.rawId = rawId;
      s.gel.replaced = true;
    }
    s.gel.adj = null; agCropMode = false; agDrag = null;
    if (s.at && s.at.length) {
      s.at.forEach(a => { if (a.f && (!a.f.gel || a.f.gel === prevName || a.f.gel === s.gel.origName)) a.f.gel = s.gel.name; });
    }
    if (PROJ) PROJ.editSeq = (PROJ.editSeq || 0) + 1;
    clChanged(true);
    toast(s.gel.replaced ? `Replaced gel image with "${file.name}"` : `Uploaded gel image "${file.name}"`);
  } catch (err) {
    toast(err && err.lzwOffline ? `Could not open LZW-compressed TIFF ${file.name} while offline. Connect to the internet once or re-save as uncompressed TIFF or PNG.` : `Could not open ${file.name}. Try exporting the gel as PNG or JPEG.`);
  }
}
