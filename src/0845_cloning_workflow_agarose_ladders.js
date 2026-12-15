/* ---------- cloning workflow: agarose ladders, band sizes and the gel figure ---------- */
/* Agarose ladder sizes are stored in bp, including values typed in kb. Sources: NEB 100 bp DNA Ladder N3231S, NEB 1 kb Plus DNA Ladder N3200S (19 bands), NEB 1 kb DNA Ladder N3232S (10 bands), and Thermo Scientific GeneRuler 1 kb Plus DNA Ladder SM1331 (MAN0013047 Rev. D.00, 15 bands). */
const AG_LADDERS = {
  neb100:{name:'NEB 100 bp DNA Ladder', manufacturer:'New England Biolabs', catalog:'N3231S', sizes:'100 bp, 200 bp, 300 bp, 400 bp, 500 bp, 517 bp, 600 bp, 700 bp, 800 bp, 900 bp, 1000 bp, 1200 bp, 1517 bp'},
  neb1kbplus:{name:'NEB 1 kb Plus DNA Ladder', manufacturer:'New England Biolabs', catalog:'N3200S', sizes:'100 bp, 200 bp, 300 bp, 400 bp, 500 bp, 600 bp, 700 bp, 800 bp, 900 bp, 1000 bp, 1200 bp, 1500 bp, 2000 bp, 3000 bp, 4000 bp, 5000 bp, 6000 bp, 8000 bp, 10000 bp'},
  neb1kb:{name:'NEB 1 kb DNA Ladder', manufacturer:'New England Biolabs', catalog:'N3232S', sizes:'500 bp, 1000 bp, 1500 bp, 2000 bp, 3000 bp, 4000 bp, 5000 bp, 6000 bp, 8000 bp, 10000 bp'},
  thermo1kbplus:{name:'Thermo Scientific GeneRuler 1 kb Plus DNA Ladder', manufacturer:'Thermo Scientific', catalog:'SM1331', sizes:'75 bp, 200 bp, 300 bp, 400 bp, 500 bp, 700 bp, 1000 bp, 1500 bp, 2000 bp, 3000 bp, 4000 bp, 5000 bp, 7000 bp, 10000 bp, 20000 bp'},
  custom:{name:'Custom ladder', manufacturer:'', catalog:'', sizes:''}
};
function agSizes(v){ const out = []; String(v || '').replace(/(\d+(?:\.\d+)?)\s*(kb|bp)?/gi, (_, n, u) => { const z = +n*(String(u || 'bp').toLowerCase() === 'kb' ? 1000 : 1); if (isFinite(z) && z > 0 && !out.some(x => Math.abs(x - z) < 1e-6)) out.push(z); return _; }); return out.sort((a, b) => b - a); }
function agLadderKnown(g){ return !!(g && hasTxt(g.ladderProduct) && agSizes(g.ladderSizes).length); }
function agCalibration(g){ const p = (g && Array.isArray(g.calPoints) ? g.calPoints : []).filter(q => q && hasTxt(q.y) && hasTxt(q.bp)).map(q => ({y:+q.y, bp:+q.bp})).filter(q => isFinite(q.y) && q.y >= 0 && isFinite(q.bp) && q.bp > 0); if (p.length < 2) return null;
  const xm = p.reduce((s, q) => s + Math.log10(q.bp), 0)/p.length, ym = p.reduce((s, q) => s + q.y, 0)/p.length;
  let xx = 0, xy = 0; p.forEach(q => { const x = Math.log10(q.bp) - xm, y = q.y - ym; xx += x*x; xy += x*y; }); if (!(xx > 0)) return null;
  const slope = xy/xx; if (!isFinite(slope) || Math.abs(slope) < 1e-12) return null; return {slope, intercept: ym - slope*xm, n:p.length};
}
function agEstimate(fit, y){ const bp = Math.pow(10, ((+y) - fit.intercept)/fit.slope); return isFinite(bp) && bp > 0 ? bp : null; }
function agBpText(bp){ return `${Math.round(bp)} bp`; }
function agCalibrationHtml(s){ const g = s.gel || {}, lanes = g.lanes || [], ladder = lanes.find(l => l.type === 'DNA ladder'); if (!ladder) return '';
  const sizes = agSizes(g.ladderSizes), points = Array.isArray(g.calPoints) ? g.calPoints : [], known = agLadderKnown(g), fit = known ? agCalibration(g) : null;
  const status = !known ? 'Band sizes cannot be estimated: identify the ladder and enter its fragment sizes.' : !fit ? 'Band sizes cannot be estimated: match at least two ladder bands.' : `Migration = ${fmt(fit.slope, 3)} × log10(bp) + ${fmt(fit.intercept, 3)} (${fit.n} matched bands).`;
  return `<div class="cl-wide cl-ag-section" id="ag-calibration"><h4 style="margin:6px 0;font-size:13px;font-weight:600">Ladder calibration</h4>
    <p class="hint">Click a visible ladder band, then enter its migration distance from the well and confirm or correct its known size. Use one distance unit consistently (mm or image pixels).</p>
    <div class="btns" id="ag-visible-bands">${sizes.map(bp => `<button type="button" class="btn quiet" data-cl="ag-pick-band" data-size="${bp}">${esc(agBpText(bp))}</button>`).join('') || '<span class="hint">Enter fragment sizes to match visible bands.</span>'}</div>
    <div id="ag-cal-points">${points.map((q, i) => `<div class="row" style="display:flex;gap:6px;align-items:center;margin-top:5px"><label class="f" style="flex:1">Migration distance<input type="number" id="ag-cal-y-${i}" data-ag-cal="y" data-cal-idx="${i}" value="${esc(q.y == null ? '' : q.y)}" min="0" step="any"></label><label class="f" style="flex:1">Known size<select id="ag-cal-size-${i}" data-ag-cal="bp" data-cal-idx="${i}">${sizes.map(bp => `<option value="${esc(bp)}"${+q.bp === bp ? ' selected' : ''}>${esc(agBpText(bp))}</option>`).join('')}</select></label><button type="button" class="icon" data-cl="ag-remove-cal" data-cal-idx="${i}" aria-label="Remove matched ladder band">✕</button></div>`).join('')}</div>
    <button type="button" class="btn quiet" id="ag-add-cal-point" data-cl="ag-add-cal">+ Match ladder band</button>
    <p class="hint" id="ag-cal-status">${esc(status)}</p>
    <div id="ag-sample-migrations" style="display:grid;gap:6px;margin-top:6px">${lanes.map((l, idx) => l.type === 'DNA ladder' ? '' : `<div class="row" style="display:flex;gap:8px;align-items:center"><span style="font-size:12px;font-weight:600;min-width:64px">${esc(l.label || ('Lane ' + (idx + 1)))}</span><label class="f" style="flex:1">Migration<input type="number" id="ag-lane-migration-${idx}" data-lane-idx="${idx}" data-lane-k="migration" value="${esc(l.migration || '')}" min="0" step="any" aria-label="Lane ${idx + 1} observed band migration"></label><span class="hint" id="ag-estimate-${idx}" style="min-width:92px">${fit && hasTxt(l.migration) && agEstimate(fit, +l.migration) ? `Estimated: ${esc(agBpText(agEstimate(fit, +l.migration)))}` : ''}</span></div>`).join('')}</div>
  </div>`;
}
function agSyncLaneBands(g){
  if (!g) return;
  g.bands = Array.isArray(g.bands) ? g.bands : [];
  if (!g.bands.length && Array.isArray(g.lanes) && g.lanes.some(l => l && Array.isArray(l.bands) && l.bands.length)) {
    g.bands = g.lanes.flatMap((l, idx) => (l && Array.isArray(l.bands) ? l.bands : []).map(b => canonAgBand(Object.assign({}, b, {lane: idx, laneIdx: idx}))).filter(Boolean));
  }
  if (Array.isArray(g.lanes)) {
    g.lanes.forEach((l, idx) => {
      l.bands = g.bands.filter(b => (+b.lane === idx || +b.laneIdx === idx));
    });
  }
}
function agSyncBandSizes(g){
  if (!g || !Array.isArray(g.bands)) return;
  const known = agLadderKnown(g), fit = known ? agCalibration(g) : null;
  const byLane = {};
  g.bands.forEach(b => {
    const l = b.lane != null ? +b.lane : (b.laneIdx != null ? +b.laneIdx : 0);
    (byLane[l] = byLane[l] || []).push(b);
  });
  Object.entries(byLane).forEach(([lKey, laneBands]) => {
    const lane = Array.isArray(g.lanes) ? g.lanes[+lKey] : null;
    const plasmidBands = laneBands.filter(b => AG_PLASMID_CATEGORIES.includes(b.category));
    const multiplePlasmid = plasmidBands.length > 1;
    laneBands.forEach(b => {
      const isPlasmid = AG_PLASMID_CATEGORIES.includes(b.category);
      const mig = hasTxt(b.migration) ? b.migration : (lane && hasTxt(lane.migration) ? lane.migration : '');
      if (!b._userSetObs) {
        const est = !(multiplePlasmid && isPlasmid) && fit && hasTxt(mig) ? agEstimate(fit, +mig) : null;
        b.observed = est != null ? agBpText(est) : '';
      }
      b.diff = agDiffBp(b.observed, b.expected);
    });
  });
}
function agBandsHtml(s){
  const g = s.gel = s.gel || {};
  agSyncLaneBands(g);
  agSyncBandSizes(g);
  const bands = Array.isArray(g.bands) ? g.bands : [];
  const lanes = Array.isArray(g.lanes) ? g.lanes : [];
  const defLane = Math.max(0, lanes.findIndex(l => l && l.type !== 'DNA ladder'));
  return `<div class="cl-wide cl-ag-section" id="ag-bands-section">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:8px">
      <h4 style="margin:0;font-size:13px;font-weight:600">Band Records &amp; Results</h4>
      <button type="button" class="btn quiet" id="ag-add-band" data-cl="add-ag-band" data-lane-idx="${defLane}">+ Add band</button>
    </div>
    <p class="hint">Record observed and expected band sizes, plasmid topology, extraction targets, and review status.</p>
    <div id="ag-band-list" style="display:grid;gap:8px">
      ${bands.map((b, i) => `
        <div class="ag-band-row" data-band-idx="${i}" style="border:1px solid var(--line);border-radius:var(--r-s);padding:8px;background:var(--field-bg, rgba(0,0,0,.02))">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <span style="font-size:12px;font-weight:600;min-width:54px">Band #${i + 1}</span>
            <label class="f" style="flex:1;min-width:110px">Lane
              <select id="ag-band-lane-${i}" class="ag-band-lane" data-band-idx="${i}" data-band-k="lane" aria-label="Band ${i + 1} lane">
                ${lanes.map((l, lIdx) => `<option value="${esc(lIdx)}"${(+b.lane === lIdx || +b.laneIdx === lIdx) ? ' selected' : ''}>#${lIdx + 1}: ${esc(l.label || l.type || ('Lane ' + (lIdx + 1)))}</option>`).join('')}
              </select>
            </label>
            <label class="f" style="flex:1.2;min-width:120px">Sample / Reaction ID
              <input type="text" id="ag-band-sample-${i}" class="ag-band-sample" data-band-idx="${i}" data-band-k="sampleId" value="${esc(b.sampleId || '')}" placeholder="e.g. PCR-1" aria-label="Band ${i + 1} sample ID">
            </label>
            <label class="f" style="flex:1.5;min-width:150px">Category
              <select id="ag-band-cat-${i}" class="ag-band-cat" data-band-idx="${i}" data-band-k="category" aria-label="Band ${i + 1} category">
                ${AG_BAND_CATEGORIES.map(cat => `<option value="${esc(cat)}"${b.category === cat ? ' selected' : ''}>${esc(cat)}</option>`).join('')}
              </select>
            </label>
            <label class="f" style="flex:1;min-width:100px">Expected size
              <input type="text" id="ag-band-exp-${i}" class="ag-band-exp" data-band-idx="${i}" data-band-k="expected" value="${esc(b.expected || '')}" placeholder="e.g. 5000 bp" aria-label="Band ${i + 1} expected size">
            </label>
            <label class="f" style="flex:1;min-width:100px">Observed size
              <input type="text" id="ag-band-obs-${i}" class="ag-band-obs" data-band-idx="${i}" data-band-k="observed" value="${esc(b.observed || '')}" placeholder="e.g. 4800 bp" aria-label="Band ${i + 1} observed size">
            </label>
            <div class="f" style="min-width:85px;display:flex;flex-direction:column;justify-content:center">
              <span style="font-size:11px;color:var(--muted);margin-bottom:2px">Difference</span>
              <span id="ag-band-diff-${i}" class="ag-band-diff" style="font-size:12.5px;font-weight:600;min-height:20px;display:inline-block">${esc(b.diff || agDiffBp(b.observed, b.expected) || '—')}</span>
            </div>
            <button type="button" class="icon" data-cl="rm-ag-band" data-band-idx="${i}" aria-label="Remove band ${i + 1}" title="Remove band">✕</button>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px">
            <label class="f" style="flex:1;min-width:90px">Intensity
              <input type="text" id="ag-band-intensity-${i}" class="ag-band-intensity" data-band-idx="${i}" data-band-k="intensity" value="${esc(b.intensity || '')}" placeholder="e.g. 1500" aria-label="Band ${i + 1} intensity">
            </label>
            <label class="f" style="flex:1.2;min-width:120px">Confidence / status
              <select id="ag-band-status-${i}" class="ag-band-status" data-band-idx="${i}" data-band-k="confidence" aria-label="Band ${i + 1} confidence or status">
                <option value="Confirmed"${b.confidence === 'Confirmed' ? ' selected' : ''}>Confirmed</option>
                <option value="Tentative"${b.confidence === 'Tentative' ? ' selected' : ''}>Tentative</option>
                <option value="Needs review"${b.confidence === 'Needs review' ? ' selected' : ''}>Needs review</option>
                <option value="Uncertain"${b.confidence === 'Uncertain' ? ' selected' : ''}>Uncertain</option>
              </select>
            </label>
            <label class="f" style="flex:2;min-width:180px">Notes
              <input type="text" id="ag-band-notes-${i}" class="ag-band-notes" data-band-idx="${i}" data-band-k="notes" value="${esc(b.notes || '')}" placeholder="User notes..." aria-label="Band ${i + 1} notes">
            </label>
            <label class="check" style="margin-left:4px;margin-top:14px;white-space:nowrap">
              <input type="checkbox" id="ag-band-extract-${i}" class="ag-band-extract" data-band-idx="${i}" data-band-k="selected"${b.selected ? ' checked' : ''} aria-label="Band ${i + 1} selected for extraction"> Selected for extraction
            </label>
          </div>
        </div>
      `).join('')}
      ${(!bands.length) ? '<p class="hint" id="ag-no-bands">No bands recorded yet. Click "+ Add band" to record a band.</p>' : ''}
    </div>
  </div>`;
}
function buildAgaroseGelSVG(stg){
  const g = stg.gel = stg.gel || {};
  const a0 = stg.at && stg.at[0] ? stg.at[0] : null;
  const f0 = a0 ? a0.f : {};
  const fs = fontSize(), okabe = PAL.okabe;
  const pad = Math.max(16, fs * 1.5);

  const lanes = (g.lanes && g.lanes.length) ? g.lanes : [
    {label: 'M', type: 'DNA ladder', expected: ''},
    {label: 'PCR-1', type: 'Sample', expected: f0.expSize || '1200 bp'},
    {label: 'NTC', type: 'No-template control', expected: ''}
  ];
  const nLanes = Math.max(1, lanes.length);

  const pct = hasTxt(g.pct) ? String(g.pct) : (hasTxt(f0.pct) ? String(f0.pct) : '1');
  const buffer = hasTxt(g.buffer) ? String(g.buffer) : 'TAE 1x';
  const stain = hasTxt(g.stain) ? String(g.stain) : 'SYBR Safe';
  const voltage = hasTxt(g.voltage) ? String(g.voltage) : '100 V';
  const duration = hasTxt(g.duration) ? String(g.duration) : '45 min';
  const ladderProd = hasTxt(g.ladderProduct) ? String(g.ladderProduct) : (hasTxt(f0.ladder) ? String(f0.ladder) : '1 kb ladder');
  const ladderCat = g.ladderCat !== undefined ? String(g.ladderCat) : 'N3232S';
  const ladderSizesStr = hasTxt(g.ladderSizes) ? String(g.ladderSizes) : '100, 200, 300, 400, 500, 600, 700, 800, 900, 1000';
  const ladderSizes = agSizes(ladderSizesStr);
  if (!ladderSizes.length) {
    ladderSizes.push(100, 200, 300, 400, 500, 600, 700, 800, 900, 1000);
  }
  ladderSizes.sort((a, b) => b - a);

  const laneDetails = lanes.map((l, idx) => `Lane ${idx + 1}: ${l.label || (l.type === 'DNA ladder' ? 'M' : 'Unassigned')} (${l.type || 'Unassigned'}${l.expected ? `, expected: ${l.expected}` : ''})`).join('; ');
  const ladderDesc = `${ladderProd}${ladderCat ? ` (Cat. #${ladderCat})` : ''}; fragments: ${ladderSizes.join(', ')} bp`;
  const condDesc = `${pct.replace(/%$/, '')}% agarose, ${buffer}, ${stain}, ${voltage}, ${duration}`;

  const a = agAdj(g);
  const disclosures = [];
  const brightAdj = !!(g.adjBrightnessContrast || (a && (a.bright !== 100 || a.contrast !== 100)) || (g.adjustments && ((g.adjustments.brightness != null && g.adjustments.brightness !== '100' && g.adjustments.brightness !== '') || (g.adjustments.contrast != null && g.adjustments.contrast !== '100' && g.adjustments.contrast !== ''))) || (g.brightness && g.brightness !== '100' && g.brightness !== '0'));
  const lanesAdj = !!(g.lanesCroppedRearranged || (a && a.crop));
  if (brightAdj) disclosures.push('Brightness or contrast adjusted');
  if (lanesAdj) disclosures.push('Lanes cropped or rearranged');
  if (a && a.rot && !disclosures.length) disclosures.push('Image rotated');
  const discDesc = disclosures.join('; ');

  const tw = (str, f, bold) => {
    const t = String(str == null ? '' : str).replace(/\d/g, '0');
    return Math.max(textW(t, f), t.length * f * 0.52) * (bold ? 1.14 : 1.08);
  };
  let ladderLaneIdx = lanes.findIndex(l => /ladder|marker|^m$/i.test(l.type) || /^m$/i.test(l.label));
  if (ladderLaneIdx < 0) ladderLaneIdx = 0;
  const agFit = agLadderKnown(g) ? agCalibration(g) : null;
  const rawCallouts = [];
  lanes.forEach((l, i) => {
    if (i === ladderLaneIdx) return;
    const expStr = l.expected ? String(l.expected).trim() : '';
    let bpVal = agFit && hasTxt(l.migration) ? agEstimate(agFit, +l.migration) : 0;
    const m = expStr.match(/(\d+(?:\.\d+)?)/);
    if (!bpVal && m) {
      const v = parseFloat(m[1]);
      bpVal = /kb/i.test(expStr) ? Math.round(v * 1000) : Math.round(v);
    }
    if (!(bpVal > 0)) return;
    let szLabel = `${Math.round(bpVal)} bp`;
    if (!agFit && bpVal >= 1000) {
      const kb = (bpVal / 1000).toFixed(1);
      szLabel = `${kb} kb`;
    }
    const fullArrowLabel = agFit && hasTxt(l.migration) ? `Estimated size: ${szLabel}` : `Expected product: ${szLabel}`;
    rawCallouts.push({i, bpVal, fullArrowLabel});
  });

  const ladTick = Math.max(8, fs), ladElbow = Math.max(4, fs * 0.5), ladGap = Math.max(10, fs * 1.25);
  const maxLadW = Math.max(tw('bp', fs * 0.75, true), ...ladderSizes.map(sz => tw(sz, fs * 0.82, false)));
  const ladderW = Math.max(48, Math.ceil(maxLadW + ladGap + 2));
  const gelX = pad + ladderW;
  const gelW = Math.max(160, nLanes * Math.max(52, fs * 3));
  const laneW = gelW / nLanes;
  const hasMig = !!(g.bottomToTop || g.showMigration);
  const cK = Math.max(1, 0.5 + fs / 16), c1 = 3 * cK, cElbow = 10 * cK, cText = 16 * cK;
  const migIn = Math.max(14, fs * 1.75), migGap = Math.max(10, fs * 0.75);
  const maxCalloutW = rawCallouts.reduce((m, it) => Math.max(m, tw(it.fullArrowLabel, fs * 0.86, true)), 0);
  const rightSpace = Math.max(150, Math.ceil(cText + maxCalloutW + 6)) + (hasMig ? Math.max(36, Math.ceil(migIn + migGap + 5)) : 0);
  const W = Math.max(numOr(opt.w, 3.5) * 72, gelX + gelW + rightSpace + pad);

  const laneLabelH = fs * 2;
  const gelTop = pad + laneLabelH + 6;
  const gelH = Math.max(180, ladderSizes.length * fs * 1.45 + 32, hasMig ? fs * 5.5 : 0);
  const wellH = 8;

  const minSize = Math.min(100, ...ladderSizes);
  const maxSize = Math.max(1500, ...ladderSizes);
  const logMin = Math.log10(minSize);
  const logMax = Math.log10(maxSize * 1.1);

  const bandY = bp => {
    const l = Math.log10(Math.max(minSize * 0.9, Math.min(maxSize * 1.1, bp)));
    const frac = (logMax - l) / (logMax - logMin);
    return gelTop + wellH + 14 + frac * (gelH - wellH - 26);
  };

  const s = [];
  s.push(svgHead(W, 300).replace('<svg ', '<svg data-dpi="600" '));
  s.push('<defs>');
  s.push(`<marker id="ag-arr" viewBox="0 0 10 10" refX="7" refY="3.5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><polygon points="0 0, 10 3.5, 0 7" fill="${okabe[0]}"/></marker>`);
  s.push(`<marker id="ag-arr-mig" viewBox="0 0 10 10" refX="7" refY="3.5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><polygon points="0 0, 10 3.5, 0 7" fill="${okabe[3]}"/></marker>`);
  s.push('</defs>');
  if (opt.bg) s.push(`<rect width="${r2(W)}" height="100%" fill="#ffffff"/>`);

  const gelImgHref = g.adjImage || g.image;
  if (gelImgHref) {
    s.push(`<image href="${esc(gelImgHref)}" x="${r2(gelX)}" y="${r2(gelTop)}" width="${r2(gelW)}" height="${r2(gelH)}" preserveAspectRatio="none"/>`);
    s.push(`<rect x="${r2(gelX)}" y="${r2(gelTop)}" width="${r2(gelW)}" height="${r2(gelH)}" fill="none" stroke="#222222" stroke-width="0.75"/>`);
  } else {
    s.push(`<rect x="${r2(gelX)}" y="${r2(gelTop)}" width="${r2(gelW)}" height="${r2(gelH)}" fill="#16181e" rx="3" stroke="#222222" stroke-width="0.75"/>`);
  }

  lanes.forEach((_, i) => {
    const lx = gelX + i * laneW;
    const wx = lx + laneW * 0.2;
    const ww = laneW * 0.6;
    s.push(`<rect x="${r2(wx)}" y="${r2(gelTop + 2)}" width="${r2(ww)}" height="${r2(wellH)}" fill="#0c0d11" stroke="#333745" stroke-width="0.6" rx="1"/>`);
  });

  lanes.forEach((l, i) => {
    const cx = gelX + (i + 0.5) * laneW;
    const lbl = l.label || (l.type === 'DNA ladder' ? 'M' : 'Lane ' + (i + 1));
    const lfs = Math.max(fs * 0.72, Math.min(fs * 1.05, (laneW - 5) / Math.max(1, lbl.length * 0.62)));
    s.push(`<text x="${r2(cx)}" y="${r2(gelTop - 6)}" text-anchor="middle" font-size="${r2(lfs)}" font-weight="bold" fill="#000000">${esc(lbl)}</text>`);
  });

  const lLaneX = gelX + ladderLaneIdx * laneW;
  const minDy = fs * 1.18;
  let prevLy = -Infinity;
  s.push(`<text x="${r2(gelX - ladGap)}" y="${r2(gelTop + 4)}" text-anchor="end" font-size="${r2(fs * 0.75)}" font-weight="bold" fill="#555555">bp</text>`);
  prevLy = gelTop + 4;
  ladderSizes.forEach(sz => {
    const y = bandY(sz);
    const ly = Math.max(y, prevLy + minDy);
    prevLy = ly;
    if (!g.image) {
      const bx = lLaneX + laneW * 0.15;
      const bw = laneW * 0.7;
      const intens = (sz === 1000 || sz === 500) ? 0.95 : 0.65;
      s.push(`<rect x="${r2(bx)}" y="${r2(y - 1.2)}" width="${r2(bw)}" height="2.4" fill="#e4ebf5" opacity="${intens}" rx="1"/>`);
    }
    s.push(`<polyline points="${r2(gelX - ladTick)},${r2(ly)} ${r2(gelX - ladElbow)},${r2(y)} ${r2(gelX - 1)},${r2(y)}" fill="none" stroke="#666666" stroke-width="0.75"/>`);
    s.push(`<text x="${r2(gelX - ladGap)}" y="${r2(ly + fs * 0.3125)}" text-anchor="end" font-size="${r2(fs * 0.82)}" fill="#333333">${sz}</text>`);
  });

  const calloutMap = new Map(), callouts = [];
  rawCallouts.forEach(({i, bpVal, fullArrowLabel}) => {
    const y = bandY(bpVal);
    const lx = gelX + i * laneW;

    if (!g.image) {
      const bx = lx + laneW * 0.15;
      const bw = laneW * 0.7;
      s.push(`<rect x="${r2(bx)}" y="${r2(y - 1.5)}" width="${r2(bw)}" height="3" fill="#ffffff" rx="1"/>`);
    }

    const arrowTipX = lx + laneW * 0.85;
    const key = `${fullArrowLabel}\0${Math.round(y)}`;
    const prev = calloutMap.get(key);
    if (prev) {
      prev.tipX = Math.max(prev.tipX, arrowTipX);
    } else {
      const item = {fullArrowLabel, y, ly: y, tipX: arrowTipX, bpVal};
      calloutMap.set(key, item);
      callouts.push(item);
    }
  });

  callouts.sort((a, b) => (a.y - b.y) || (b.bpVal - a.bpVal));
  const dMin = fs * 1.2, cyLo = gelTop + fs * 0.8, cyHi = Math.max(gelTop + gelH - 2, cyLo + Math.max(0, callouts.length - 1) * dMin);
  callouts.forEach(it => { it.ly = Math.max(cyLo, Math.min(cyHi, it.y)); });
  for (let pass = 0; pass < 2; pass++) {
    for (let i = 1; i < callouts.length; i++) {
      if (callouts[i].ly < callouts[i - 1].ly + dMin) callouts[i].ly = callouts[i - 1].ly + dMin;
    }
    if (callouts.length && callouts[callouts.length - 1].ly > cyHi) callouts[callouts.length - 1].ly = cyHi;
    for (let i = callouts.length - 2; i >= 0; i--) {
      if (callouts[i].ly > callouts[i + 1].ly - dMin) callouts[i].ly = callouts[i + 1].ly - dMin;
    }
    if (callouts.length && callouts[0].ly < cyLo) callouts[0].ly = cyLo;
  }
  let maxCalloutLy = -Infinity;
  const x1 = gelX + gelW + c1, xElbow = gelX + gelW + cElbow, xText = gelX + gelW + cText;
  callouts.forEach(it => {
    if (it.ly > maxCalloutLy) maxCalloutLy = it.ly;
    if (Math.abs(it.ly - it.y) <= 0.5) {
      s.push(`<line x1="${r2(xText - c1)}" y1="${r2(it.y)}" x2="${r2(it.tipX)}" y2="${r2(it.y)}" stroke="${okabe[0]}" stroke-width="1.1" marker-end="url(#ag-arr)"/>`);
    } else {
      s.push(`<polyline points="${r2(xText - c1)},${r2(it.ly)} ${r2(xElbow)},${r2(it.ly)} ${r2(x1)},${r2(it.y)} ${r2(it.tipX)},${r2(it.y)}" fill="none" stroke="${okabe[0]}" stroke-width="0.95" stroke-linejoin="round" marker-end="url(#ag-arr)"/>`);
    }
    s.push(`<text x="${r2(xText)}" y="${r2(it.ly + fs * 0.3)}" font-size="${r2(fs * 0.86)}" font-weight="bold" fill="${okabe[0]}">${esc(it.fullArrowLabel)}</text>`);
  });

  if (hasMig) {
    const ax = W - pad - migIn;
    const migTx = ax + (g.bottomToTop ? Math.max(9, fs * 1.125) : Math.max(9, fs * 0.65));
    const topY = gelTop + 14;
    const botY = gelTop + gelH - 14;
    const midY = (topY + botY) / 2 + 3;
    if (g.bottomToTop) {
      s.push(`<line x1="${r2(ax)}" y1="${r2(botY)}" x2="${r2(ax)}" y2="${r2(topY)}" stroke="${okabe[3]}" stroke-width="1.5" marker-end="url(#ag-arr-mig)"/>`);
      s.push(`<text x="${r2(migTx)}" y="${r2(midY)}" font-size="${r2(fs * 0.75)}" font-weight="bold" fill="${okabe[3]}" transform="rotate(-90 ${r2(migTx)} ${r2(midY)})" text-anchor="middle">Migration</text>`);
    } else {
      s.push(`<line x1="${r2(ax)}" y1="${r2(topY)}" x2="${r2(ax)}" y2="${r2(botY)}" stroke="${okabe[3]}" stroke-width="1.5" marker-end="url(#ag-arr-mig)"/>`);
      s.push(`<text x="${r2(migTx)}" y="${r2(midY)}" font-size="${r2(fs * 0.75)}" font-weight="bold" fill="${okabe[3]}" transform="rotate(90 ${r2(migTx)} ${r2(midY)})" text-anchor="middle">Migration</text>`);
    }
  }

  const legY0 = Math.max(gelTop + gelH, prevLy + Math.max(6, fs * 0.75), maxCalloutLy + Math.max(6, fs * 0.75)) + Math.max(16, fs * 0.8);
  const legX = pad;
  const legW = W - pad * 2;
  const legFs = fs * 0.86;
  const maxChars = fs <= 8 ? Math.max(28, Math.floor(legW / (legFs * 0.58))) : Math.max(18, Math.floor(legW / (legFs * 0.62)));
  s.push(`<line x1="${r2(legX)}" y1="${r2(legY0)}" x2="${r2(legX + legW)}" y2="${r2(legY0)}" stroke="#d8dce6" stroke-width="0.8"/>`);

  const legTitleY = legY0 + fs * 1.5;
  s.push(`<text x="${r2(legX)}" y="${r2(legTitleY)}" font-size="${r2(fs * 1.05)}" font-weight="bold" fill="#000000">Figure Legend</text>`);

  let lastY = legTitleY + fs * 1.45 - fs * 1.28;
  const emitBlock = (head, body, gap) => {
    const full = `${head}${body}`, lines = wrapWords(full, maxChars);
    lines.forEach((ln, idx) => {
      lastY += idx === 0 ? gap : fs * 1.28;
      if (idx === 0 && ln.startsWith(head)) {
        s.push(`<text x="${r2(legX)}" y="${r2(lastY)}" font-size="${r2(legFs)}" fill="#222222"><tspan font-weight="bold">${esc(head)}</tspan>${esc(ln.slice(head.length))}</text>`);
      } else {
        s.push(`<text x="${r2(legX)}" y="${r2(lastY)}" font-size="${r2(legFs)}" fill="#222222">${esc(ln)}</text>`);
      }
    });
  };
  emitBlock('Lane contents: ', laneDetails, fs * 1.28);
  const combLC = `Ladder: ${ladderDesc} · Conditions: ${condDesc}`;
  if (combLC.length <= maxChars) {
    lastY += fs * 1.38;
    s.push(`<text x="${r2(legX)}" y="${r2(lastY)}" font-size="${r2(legFs)}" fill="#222222"><tspan font-weight="bold">Ladder: </tspan>${esc(ladderDesc)} · <tspan font-weight="bold">Conditions: </tspan>${esc(condDesc)}</text>`);
  } else {
    emitBlock('Ladder: ', ladderDesc, fs * 1.38);
    emitBlock('Conditions: ', condDesc, fs * 1.28);
  }
  if (disclosures.length) emitBlock('Disclosures: ', discDesc, fs * 1.38);

  const H = lastY + pad + 8;
  s[0] = svgHead(W, H).replace('<svg ', '<svg data-dpi="600" ');
  s.push('</svg>');

  return {svg: s.join(''), geo: {W, H, dpi: 600, font: 'Arial'}};
}
