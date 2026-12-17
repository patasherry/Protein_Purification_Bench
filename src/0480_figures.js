/* ---------- figures ---------- */
function buildQcPassportSVG(){
  const data = assembleQcPassport();
  if (!data || !Array.isArray(data.rows) || !data.rows.length) return {svg: null, geo: null};
  const wPt = Math.max(numOr(opt.wfW, 7.2), 6.4)*72, S = style({wPt, hPt: 200}), {fs, lw, aw} = S, W = wPt, isGray = opt.palette === 'gray';
  const tw = (t, f) => typeof textW === 'function' ? textW(t, f) : String(t || '').length*f*0.62;
  const fitTxt = (t, maxW, f) => { let q = String(t == null ? '' : t).trim(); if (tw(q, f) <= maxW) return q; while (q.length > 3 && tw(q + '…', f) > maxW) q = q.slice(0, -1).trim(); return q + '…'; };
  const wrapTxt = (t, maxW, f) => { const words = String(t || '').split(/\s+/).filter(Boolean), out = []; let ln = ''; words.forEach(w => { const cand = ln ? ln + ' ' + w : w; if (ln && tw(cand, f) > maxW) { out.push(fitTxt(ln, maxW, f)); ln = w; } else ln = cand; }); if (ln) out.push(fitTxt(ln, maxW, f)); return out; };
  const pad = Math.max(10, fs*1.4), cardW = W - pad*2, innerPad = Math.max(8, fs*0.95);
  const cardH = Math.max(96, fs*12.2), rowGap = Math.max(8, fs*1.0), connW = Math.max(22, fs*2.9);
  const defsMap = new Map(), body = [];
  body.push(`<text x="${r2(pad)}" y="${r2(pad + fs*0.9)}" font-size="${r2(fs*1.08)}" font-weight="bold" fill="#000000">Purification QC Passport</text>`);
  body.push(`<text x="${r2(W - pad)}" y="${r2(pad + fs*0.9)}" font-size="${r2(fs*0.82)}" fill="#475569" text-anchor="end">${data.rows.length} workflow step${data.rows.length === 1 ? '' : 's'}</text>`);
  let curY = pad + fs*1.75;
  const capParts = [], passportTrunc = [];
  data.rows.forEach((row, idx) => {
    const ry = curY; curY += cardH + rowGap;
    const stepLbl = (idx + 1) + '. ' + (row.stepTitle || row.runName || row.runId);
    const det = row.detector || {}, detWl = det.wavelengthNm ? 'UV ' + det.wavelengthNm + ' nm' : (det.curveName || 'UV');
    const detStr = `${detWl} · Path ${fmtAuto(det.effPathMm || 2)} mm (${det.pathAssumed ? 'assumed' : det.pathFromFile ? 'from file' : 'entered'})`;
    body.push(`<g class="passport-row" data-run="${esc(row.runId)}">`);
    body.push(`<rect class="passport-row-card" x="${r2(pad)}" y="${r2(ry)}" width="${r2(cardW)}" height="${r2(cardH)}" rx="4" fill="${isGray ? '#fafafa' : '#f8fafc'}" stroke="#cbd5e1" stroke-width="${r2(Math.max(0.6, aw))}"/>`);
    const hy = ry + fs*1.32, detTxt = fitTxt(detStr, cardW*0.46, fs*0.76), stepMaxW = Math.max(cardW*0.5, cardW - innerPad*2 - tw(detTxt, fs*0.76) - fs*0.9), stepTxt = fitTxt(stepLbl, stepMaxW, fs*0.94);
    if (stepTxt !== stepLbl) passportTrunc.push({id: row.runId, letter: String(idx + 1), full: row.stepTitle || row.runName || row.runId, shown: stepTxt});
    body.push(`<text x="${r2(pad + innerPad)}" y="${r2(hy)}" font-size="${r2(fs*0.94)}" font-weight="bold" fill="#000000">${esc(stepTxt)}</text>`);
    body.push(`<text x="${r2(pad + cardW - innerPad)}" y="${r2(hy)}" font-size="${r2(fs*0.76)}" fill="#334155" text-anchor="end">${esc(detTxt)}</text>`);
    const secTop = ry + fs*2.0, secH = cardH - fs*2.6, usableW = cardW - innerPad*2 - connW*2;
    const w1 = Math.round(usableW*0.35), w2 = Math.round(usableW*0.35), w3 = usableW - w1 - w2;
    const x1 = pad + innerPad, x2 = x1 + w1 + connW, x3 = x2 + w2 + connW, midY = secTop + secH*0.54;
    const drawArrow = (xa, xb, lbl) => {
      const col = isGray ? '#555555' : '#475569', ah = Math.max(3, fs*0.42);
      body.push(`<g class="passport-lineage"><line x1="${r2(xa)}" y1="${r2(midY)}" x2="${r2(xb - ah*0.6)}" y2="${r2(midY)}" stroke="${col}" stroke-width="${r2(Math.max(0.7, aw))}"/><polygon points="${r2(xb)},${r2(midY)} ${r2(xb - ah*1.35)},${r2(midY - ah*0.75)} ${r2(xb - ah*1.35)},${r2(midY + ah*0.75)}" fill="${col}"/><text x="${r2((xa + xb)/2)}" y="${r2(midY - ah - 2)}" font-size="${r2(fs*0.64)}" fill="${col}" text-anchor="middle">${esc(lbl)}</text></g>`);
    };
    drawArrow(x1 + w1 + 3, x2 - 3, 'pool');
    drawArrow(x2 + w2 + 3, x3 - 3, 'sample');
    /* Section 1: Chromatogram thumbnail */
    const ch = row.chromatogram || {}, hasCh = !!(ch.hasData && Array.isArray(ch.points) && ch.points.length >= 2);
    body.push(`<g class="passport-chrom"><rect x="${r2(x1)}" y="${r2(secTop)}" width="${r2(w1)}" height="${r2(secH)}" rx="3" fill="#ffffff" stroke="${hasCh ? '#cbd5e1' : '#94a3b8'}"${hasCh ? '' : ' stroke-dasharray="3 2"'} stroke-width="0.6"/>`);
    const chHdr = ch.source === 'shade' && ch.pool ? 'Pool ' + (ch.pool.label || ch.shade) : ch.source === 'integ' && ch.integ && ch.integ.length ? `Integrated (${ch.integ.length} pk)` : 'Chromatogram';
    body.push(`<text x="${r2(x1 + 5)}" y="${r2(secTop + fs*0.95)}" font-size="${r2(fs*0.74)}" font-weight="bold" fill="#0f172a">${esc(fitTxt(chHdr, w1 - 10, fs*0.74))}</text>`);
    if (hasCh) {
      const px0 = x1 + 6, py0 = secTop + fs*1.35, pw0 = w1 - 12, ph0 = secH - fs*2.35;
      const xs = ch.points.map(p => p[0]), ys = ch.points.map(p => p[1]);
      const xMin = Math.min(...xs), xMax = Math.max(...xs), xSpan = Math.max(1e-6, xMax - xMin);
      const yMin = Math.min(0, ...ys), yMax = Math.max(yMin + 1e-6, Math.max(...ys)*1.08), ySpan = Math.max(1e-6, yMax - yMin);
      const px = v => px0 + (v - xMin)/xSpan*pw0, py = v => py0 + ph0 - (v - yMin)/ySpan*ph0;
      if (ch.window && ch.source !== 'trace') {
        const wa = Math.max(xMin, Math.min(xMax, ch.window[0])), wb = Math.max(wa, Math.min(xMax, ch.window[1]));
        body.push(`<rect class="passport-pool-shade" x="${r2(px(wa))}" y="${r2(py0)}" width="${r2(Math.max(1.2, px(wb) - px(wa)))}" height="${r2(ph0)}" fill="${isGray ? '#d4d4d4' : '#fde68a'}" fill-opacity="0.6"/>`);
      }
      const d = ch.points.map((pt, k) => (k ? 'L' : 'M') + r2(px(pt[0])) + ' ' + r2(py(pt[1]))).join('');
      body.push(`<line x1="${r2(px0)}" y1="${r2(py0 + ph0)}" x2="${r2(px0 + pw0)}" y2="${r2(py0 + ph0)}" stroke="#64748b" stroke-width="0.5"/>`);
      body.push(`<path class="passport-chrom-curve" d="${d}" fill="none" stroke="${isGray ? '#222222' : '#0072B2'}" stroke-width="${r2(Math.max(0.75, lw))}" stroke-linejoin="round"/>`);
      const subCh = `${fmt(xMin, 1)}–${fmt(xMax, 1)} ${ch.unit || 'mL'}` + (ch.pool && ch.pool.mg != null ? ` · ${sig2(ch.pool.mg)} mg` : '');
      body.push(`<text x="${r2(x1 + 5)}" y="${r2(secTop + secH - fs*0.3)}" font-size="${r2(fs*0.66)}" fill="#475569">${esc(fitTxt(subCh, w1 - 10, fs*0.66))}</text>`);
    } else {
      body.push(`<text class="passport-empty" x="${r2(x1 + w1/2)}" y="${r2(secTop + secH*0.58)}" font-size="${r2(fs*0.78)}" fill="#64748b" text-anchor="middle">No data</text>`);
    }
    body.push(`</g>`);
    /* Section 2: Linked NanoDrop mini-plot and A280/A260 ratio */
    const nd = row.nanodrop, allS = nd && Array.isArray(nd.samples) ? nd.samples : [], runObj = runs.find(q => q && q.id === row.runId);
    const rawAct = runObj ? (u => u.length ? u : ndSamples.filter(s => s && s.runId === runObj.id && s.stage !== 'conc' && s.kind !== 'nucleic' && !ndCrude(s, runObj) && !s.unitWarn))(typeof ndUsedOf === 'function' ? ndUsedOf(runObj) : []) : [];
    const actIds = new Set(rawAct.map(q => q.id)), actS = actIds.size ? allS.filter(q => actIds.has(q.id)) : [], useS = actS.length ? actS : allS, s0 = useS.length ? useS[0] : null;
    const meanOf = arr => arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null;
    const meanA280 = meanOf(useS.map(q => q.a280).filter(v => v != null && isFinite(v)));
    const meanR260 = meanOf(useS.map(q => q.r260_280).filter(v => v != null && isFinite(v)));
    const meanR280 = meanOf(useS.map(q => q.r280_260).filter(v => v != null && isFinite(v)));
    const meanConcRaw = meanOf(useS.map(q => q.conc).filter(v => v != null && isFinite(v)));
    const hasSum = !!(actS.length && nd && nd.summary);
    const r260_280 = s0 ? ((hasSum && nd.summary.r260_280 != null) ? nd.summary.r260_280 : (meanR260 != null ? meanR260 : (nd && nd.summary && nd.summary.r260_280))) : null;
    const r280_260 = s0 ? ((hasSum && nd.summary.r280_260 != null) ? nd.summary.r280_260 : (r260_280 > 0 ? +(1 / r260_280).toFixed(4) : (meanR280 != null ? meanR280 : (nd && nd.summary && nd.summary.r280_260)))) : null;
    const meanConc = s0 ? ((hasSum && nd.summary.mgml != null) ? nd.summary.mgml : meanConcRaw) : null;
    const ndUnit = (hasSum && nd.summary.mgml != null) ? 'mg/mL' : (s0 && s0.unit ? s0.unit : 'mg/mL');
    body.push(`<g class="passport-nd"><rect x="${r2(x2)}" y="${r2(secTop)}" width="${r2(w2)}" height="${r2(secH)}" rx="3" fill="#ffffff" stroke="${s0 ? '#cbd5e1' : '#94a3b8'}"${s0 ? '' : ' stroke-dasharray="3 2"'} stroke-width="0.6"/>`);
    body.push(`<text x="${r2(x2 + 5)}" y="${r2(secTop + fs*0.95)}" font-size="${r2(fs*0.74)}" font-weight="bold" fill="#0f172a">${esc(s0 ? fitTxt('NanoDrop: ' + (s0.name || 'Pool'), w2 - 10, fs*0.74) : 'NanoDrop')}</text>`);
    if (s0) {
      const nx0 = x2 + 6, ny0 = secTop + fs*1.38, nw0 = Math.max(28, Math.round(w2*0.42)), nh0 = secH - fs*2.38;
      let usePts = null;
      for (const q of useS) {
        const rawS = ndSamples.find(x => x && x.id === q.id);
        if (rawS && rawS.spec && Array.isArray(rawS.spec.wl) && rawS.spec.wl.length >= 2 && Array.isArray(rawS.spec.ab)) {
          const pts = rawS.spec.wl.map((w, i) => [w, rawS.spec.ab[i]]).filter(p => isFinite(p[0]) && p[0] >= 240 && p[0] <= 340 && isFinite(p[1]));
          const cand = pts.length >= 2 ? pts : rawS.spec.wl.map((w, i) => [w, rawS.spec.ab[i]]).filter(p => isFinite(p[0]) && isFinite(p[1]));
          if (cand.length >= 2) { usePts = cand; break; }
        }
      }
      if (usePts && usePts.length >= 2) {
        const wl0 = Math.min(...usePts.map(p => p[0])), wl1 = Math.max(wl0 + 1, Math.max(...usePts.map(p => p[0])));
        const ab0 = Math.min(0, ...usePts.map(p => p[1])), ab1 = Math.max(ab0 + 0.05, Math.max(...usePts.map(p => p[1]))*1.08);
        const npx = w => nx0 + (w - wl0)/(wl1 - wl0)*nw0, npy = a => ny0 + nh0 - (a - ab0)/(ab1 - ab0)*nh0;
        [260, 280].forEach(wl => { if (wl >= wl0 && wl <= wl1) body.push(`<line x1="${r2(npx(wl))}" y1="${r2(ny0)}" x2="${r2(npx(wl))}" y2="${r2(ny0 + nh0)}" stroke="#cbd5e1" stroke-width="0.5" stroke-dasharray="2 1.5"/>`); });
        body.push(`<line x1="${r2(nx0)}" y1="${r2(ny0 + nh0)}" x2="${r2(nx0 + nw0)}" y2="${r2(ny0 + nh0)}" stroke="#64748b" stroke-width="0.5"/>`);
        body.push(`<path class="passport-nd-plot" d="${usePts.map((p, k) => (k ? 'L' : 'M') + r2(npx(p[0])) + ' ' + r2(npy(p[1]))).join('')}" fill="none" stroke="${isGray ? '#222222' : '#009E73'}" stroke-width="${r2(Math.max(0.75, lw))}" stroke-linejoin="round"/>`);
      } else {
        const v280 = Math.max(0, +(meanA280 ?? meanConc ?? 0)), v260 = meanA280 != null && r260_280 != null ? Math.max(0, meanA280*r260_280) : 0, vMax = Math.max(0.1, v280, v260)*1.15;
        const bw = Math.max(6, Math.min(14, Math.floor(nw0*0.28))), bx1 = nx0 + Math.round(nw0*0.26) - Math.floor(bw/2), bx2 = nx0 + Math.round(nw0*0.72) - Math.floor(bw/2);
        const h260 = Math.max(1.5, (v260/vMax)*nh0), h280 = Math.max(1.5, (v280/vMax)*nh0);
        body.push(`<g class="passport-nd-plot"><line x1="${r2(nx0)}" y1="${r2(ny0 + nh0)}" x2="${r2(nx0 + nw0)}" y2="${r2(ny0 + nh0)}" stroke="#64748b" stroke-width="0.5"/><rect x="${r2(bx1)}" y="${r2(ny0 + nh0 - h260)}" width="${r2(bw)}" height="${r2(h260)}" fill="${isGray ? '#737373' : '#56B4E9'}"/><rect x="${r2(bx2)}" y="${r2(ny0 + nh0 - h280)}" width="${r2(bw)}" height="${r2(h280)}" fill="${isGray ? '#222222' : '#0072B2'}"/></g>`);
      }
      body.push(`<text x="${r2(nx0 + nw0/2)}" y="${r2(secTop + secH - fs*0.3)}" font-size="${r2(fs*0.62)}" fill="#475569" text-anchor="middle">260 / 280 nm</text>`);
      const mx = nx0 + nw0 + 6, mwMax = Math.max(24, x2 + w2 - mx - 4), mf = fs*0.72;
      const m1 = meanA280 != null ? `A280: ${fmt(meanA280, 2)}` : (meanConc != null ? `${fmt(meanConc, 2)} ${ndUnit}` : 'A280: n/a');
      /* one ratio convention, A260/A280 as NanoDrop reports it (#2066) */
      const m2 = r260_280 != null ? `A260/A280: ${fmt(r260_280, 2)}` : 'A260/A280: n/a';
      const m3 = meanConc != null && meanA280 != null ? `${fmt(meanConc, 2)} ${ndUnit}` : '';
      body.push(`<text x="${r2(mx)}" y="${r2(ny0 + fs*0.85)}" font-size="${r2(mf)}" fill="#0f172a">${esc(fitTxt(m1, mwMax, mf))}</text>`);
      body.push(`<text x="${r2(mx)}" y="${r2(ny0 + fs*2.05)}" font-size="${r2(mf)}" fill="#0f172a">${esc(fitTxt(m2, mwMax, mf))}</text>`);
      if (m3 && ny0 + fs*3.25 <= secTop + secH - fs*0.4) body.push(`<text x="${r2(mx)}" y="${r2(ny0 + fs*3.25)}" font-size="${r2(mf)}" fill="#475569">${esc(fitTxt(m3, mwMax, mf))}</text>`);
    } else {
      body.push(`<text class="passport-empty" x="${r2(x2 + w2/2)}" y="${r2(secTop + secH*0.58)}" font-size="${r2(fs*0.78)}" fill="#64748b" text-anchor="middle">No data</text>`);
    }
    body.push(`</g>`);
    /* Section 3: Cropped SDS-PAGE gel lanes and purity basis */
    const hasGel = Array.isArray(row.gelLanes) && row.gelLanes.length > 0;
    body.push(`<g class="passport-gel"><rect x="${r2(x3)}" y="${r2(secTop)}" width="${r2(w3)}" height="${r2(secH)}" rx="3" fill="#ffffff" stroke="${hasGel ? '#cbd5e1' : '#94a3b8'}"${hasGel ? '' : ' stroke-dasharray="3 2"'} stroke-width="0.6"/>`);
    body.push(`<text x="${r2(x3 + 5)}" y="${r2(secTop + fs*0.95)}" font-size="${r2(fs*0.74)}" font-weight="bold" fill="#0f172a">${esc(hasGel ? fitTxt(`SDS-PAGE (${row.gelLanes.length} lane${row.gelLanes.length > 1 ? 's' : ''})`, w3 - 10, fs*0.74) : 'SDS-PAGE')}</text>`);
    if (hasGel) {
      const gx0 = x3 + 6, gy0 = secTop + fs*1.38, gh0 = secH - fs*1.85;
      const shown = row.gelLanes.slice(0, 2), stripW = Math.min(18, Math.max(11, Math.floor((w3*0.34)/shown.length)));
      shown.forEach((gl, li) => {
        const sxBox = gx0 + li*(stripW + 3), gObj = gels.find(q => q && q.id === gl.gelId);
        if (gObj && gObj.out && gObj.out.url) {
          if (!defsMap.has(gObj)) { const gid0 = 'pp-gi-' + defsMap.size, u = esc(gObj.out.url); defsMap.set(gObj, `<image id="${gid0}" width="${r2(gObj.out.w)}" height="${r2(gObj.out.h)}" preserveAspectRatio="none" href="${u}" xlink:href="${u}"/>`); }
          const gid = 'pp-gi-' + [...defsMap.keys()].indexOf(gObj);
          const nL = Math.max(1, gelLabels(gObj).length), gt = gObj.pix && gObj.pix.w === gObj.out.w && opt.laneSnap !== false ? gridTrack(gObj) : null;
          const k0 = gt ? gt.k(gObj.out.h*0.5) : 1, d0 = gt ? gt.d(gObj.out.h*0.5) : 0, srcW = gObj.out.w/nL*k0;
          const lx = gObj.out.w/2 + ((gl.laneIndex + 0.5)*gObj.out.w/nL - gObj.out.w/2)*k0 + d0, sx = Math.max(0, Math.min(gObj.out.w - srcW, lx - srcW/2));
          body.push(`<svg class="passport-gel-crop" x="${r2(sxBox)}" y="${r2(gy0)}" width="${r2(stripW)}" height="${r2(gh0)}" viewBox="${r2(sx)} 0 ${r2(srcW)} ${r2(gObj.out.h)}" preserveAspectRatio="none"><use href="#${gid}" xlink:href="#${gid}"/></svg>`);
        }
        body.push(`<rect x="${r2(sxBox)}" y="${r2(gy0)}" width="${r2(stripW)}" height="${r2(gh0)}" fill="${gObj && gObj.out ? 'none' : '#f1f5f9'}" stroke="#475569" stroke-width="0.5"/>`);
      });
      const tx = gx0 + shown.length*(stripW + 3) + 4, twMax = Math.max(24, x3 + w3 - tx - 4), gf = fs*0.72;
      const pWith = row.gelLanes.find(l => l.purity != null);
      const lNames = row.gelLanes.map(l => l.label || ('#' + (l.laneIndex + 1))).join(', ');
      const basisTxt = row.gelLanes[0].purityBasis === 'tagged' ? 'tagged bands' : 'lane stain';
      body.push(`<text x="${r2(tx)}" y="${r2(gy0 + fs*0.85)}" font-size="${r2(gf)}" fill="#0f172a">${esc(fitTxt('Lane: ' + lNames, twMax, gf))}</text>`);
      body.push(`<text x="${r2(tx)}" y="${r2(gy0 + fs*2.05)}" font-size="${r2(gf)}" fill="#0f172a">${esc(fitTxt(pWith ? `Purity: ${fmt(pWith.purity, 1)}%` : 'Purity: unmeasured', twMax, gf))}</text>`);
      if (gy0 + fs*3.25 <= secTop + secH - fs*0.35) body.push(`<text x="${r2(tx)}" y="${r2(gy0 + fs*3.25)}" font-size="${r2(gf)}" fill="#475569">${esc(fitTxt('Basis: ' + basisTxt, twMax, gf))}</text>`);
    } else {
      body.push(`<text class="passport-empty" x="${r2(x3 + w3/2)}" y="${r2(secTop + secH*0.58)}" font-size="${r2(fs*0.78)}" fill="#64748b" text-anchor="middle">No data</text>`);
    }
    body.push(`</g></g>`);
    /* Row summary for measured-vs-absent caption */
    const cCh = hasCh ? (ch.source === 'shade' ? 'chromatogram pool measured' : ch.source === 'integ' ? 'chromatogram peak integration measured' : 'chromatogram trace present') + ` (path ${fmtAuto(det.effPathMm || 2)} mm ${det.pathAssumed ? 'assumed' : det.pathFromFile ? 'from file' : 'entered'})` : 'chromatogram absent (No data)';
    const cNd = s0 ? (r280_260 != null ? `NanoDrop A280 and A260 measured; A280/A260 ${fmt(r280_260, 2)} computed from them` : (meanA280 != null || meanConc != null ? 'NanoDrop concentration measured (A280/A260 absent)' : 'NanoDrop linked (values absent)')) : 'NanoDrop A280/A260 absent (No data)';
    const pLane = hasGel ? row.gelLanes.find(l => l.purity != null) : null;
    const cGel = hasGel ? (pLane ? `SDS-PAGE lane ${row.gelLanes.map(l => l.label || ('#' + (l.laneIndex + 1))).join('/')} purity measured (${fmt(pLane.purity, 1)}%, ${row.gelLanes[0].purityBasis === 'tagged' ? 'tagged' : 'lane stain'} basis)` : `SDS-PAGE lane ${row.gelLanes.map(l => l.label || ('#' + (l.laneIndex + 1))).join('/')} present (purity unmeasured)`) : 'SDS-PAGE gel lane absent (No data)';
    capParts.push(`Step ${idx + 1} (${row.stepTitle || row.runName || row.runId}): ${cCh}; ${cNd}; ${cGel}.`);
  });
  curY -= rowGap * 0.35;
  const foot = typeof buildQcPassportFooterSVG === 'function' ? buildQcPassportFooterSVG(data, {x: pad, y: curY, w: cardW, fs, aw, isGray, tw, fitTxt, wrapTxt}) : null;
  if (foot && foot.svg) { body.push(foot.svg); curY += foot.h + fs*0.75; }
  const capFs = fs*0.76, capLh = capFs*1.36, capLines = wrapTxt('Caption — ' + capParts.join(' '), cardW - 4, capFs);
  body.push(`<g id="qcPassportCaption" class="passport-caption" font-size="${r2(capFs)}" fill="#334155">`);
  capLines.forEach((ln, li) => { body.push(`<text x="${r2(pad)}" y="${r2(curY + fs*0.85 + li*capLh)}">${esc(ln)}</text>`); });
  body.push(`</g>`);
  const H = curY + fs*0.85 + Math.max(0, capLines.length - 1)*capLh + pad;
  const head = style({wPt: W, hPt: H}).head, defs = defsMap.size ? `<defs>${[...defsMap.values()].join('')}</defs>` : '';
  const out = [head];
  if (defs) out.push(defs);
  if (opt.bg) out.push(`<rect width="${r2(W)}" height="${r2(H)}" fill="#ffffff"/>`);
  out.push(body.join(''), '</svg>');
  return {svg: out.join(''), geo: {W, H, passport: true, truncTitles: passportTrunc}};
}
function figures(){
  const f = [];
  if (traces.length) f.push({kind:'overlay', id:'overlay', name: traces.every(t=>t.ex) ? 'HPLC example' : 'HPLC overlay'});
  { const nwf = runs.filter(r => r.inWf).length, fp = prep.on && prep.finPanel && FIN_KEYS.some(k => hasTxt(prep[k])) && !finHasPlot() ? 1 : 0, sp = hasWfStruct() ? 1 : 0, ap = PROJ && !nwf && !manSteps().length && !fp && assays.some(a => isWfAssayPanel(a, false)) ? 1 : 0; if (nwf >= 2 || (nwf === 1 && (prepSteps().length || prep.cleave || fp || sp)) || (PROJ && nwf + prepSteps().length + manSteps().length + fp + sp + ap >= 1)) f.push({kind:'workflow', id:'workflow', name:'Purification workflow'}); }
  if (runs.some(r => r && r.inWf && !r.isStd) && (opt.qcPassport || cur === 'passport')) f.push({kind:'passport', id:'passport', name:'QC Passport'});
  /* in a project each upstream step has its own figure */
  if (PROJ && CL().type === 'cloning') clSteps().forEach(s => f.push({kind: 'step', id: 'step:' + s.k, name: s.t, step: s.k}));
  if (PROJ) manSteps().forEach(m => f.push({kind: 'step', id: 'step:' + m.id, name: manObj(m).name, step: m.id}));
  if (PROJ) ['construct', 'transform', 'expr', 'lysis'].concat(prep.cleave ? ['cleave'] : [], FIN_KEYS.some(k => hasTxt(prep[k])) && !finHasPlot() ? ['final'] : []).forEach(k => f.push({kind: 'step', id: 'step:' + k, name: PREP_NAME[k] || k, step: k}));
  runs.forEach(r => f.push({kind:'run', id:r.id, name:r.name, run:r}));
  /* gels with the same file name are told apart by the step their lanes belong to */
  const dupG = n => gels.filter(x => x.name === n).length > 1;
  gels.forEach(g => { let nm = 'Gel: ' + g.name; if (dupG(g.name)) { const wf = runs.filter(r => r.inWf), r = wf.find(x => lanesFor(g, x.id).length) || runs.find(x => lanesFor(g, x.id).length); if (r) { const all = prepSteps().concat(wfFigList()), k = all.indexOf(r); nm = `Gel: ${k >= 0 && opt.wfLetters ? String.fromCharCode(65 + k) + ' ' : ''}${stepTitle(r)}`; } }
    f.push({kind:'gel', id:g.id, name: nm, gel:g}); });
  if (struct) f.push({kind:'struct', id:'struct', name:'Structure: ' + struct.code});
  if (ndSamples.some(s => s.spec && s.stage !== 'conc')) f.push({kind:'nd', id:'nd', name:'NanoDrop spectra'});
  if (PROJ && prep.on && prep.btw) runs.filter(r => r.inWf && prep.btw[r.id]).forEach(r => f.push({kind: 'conc', id: 'conc:' + r.id, name: `${ncObj(r).name} after ${stepTitle(r)}`, run: r}));
  secCals().forEach(c => { const ft = secFit(c); if (ft && ft.mw) f.push({kind:'cal', id:'cal:' + c.id, name:'SEC calibration: ' + c.name, cal:c}); });
  assays.forEach(a => {
    if (!a) return; const onStep = !!PROJ && curStep === 'assay:' + a.id;  /* its own step always has its plot, even when the workflow figure leaves it out or draws it on a chromatogram */
    if (!onStep && a.display && a.display.visible === false) return;
    const pl = (a.display && a.display.placement) || '';
    if (onStep || pl === 'panel' || a.mode === 'kinetics' || a.mode === 'profile' || a.mode === 'standard' || !a.runId) f.push({kind: 'assay', id: 'assay:' + a.id, name: a.name || 'Activity assay', assay: a});
  });
  if (growthValidReadings().length) f.push({kind: 'growth', id: 'growth', name: 'OD600 growth curve'});
  return f;
}
function curFig(){ const f = figures(); return f.find(x => x.id === cur) || f[0] || null; }
function curRun(){ const f = curFig(); return f && f.kind === 'run' ? f.run : null; }
function curGel(){ const f = curFig(); return f && f.kind === 'gel' ? f.gel : null; }
function rangeObj(){ return curRun() || opt; }
/* on-screen helpers (like the empty-gel slot) are drawn only when FIG_SCREEN is set, never in exports */
let FIG_SCREEN = false;
function buildFig(f, screen){ const was = FIG_SCREEN; FIG_SCREEN = !!screen;
  try {
    if (!f) return {svg:null, geo:null};
    if (f.kind === 'run') return buildRunFig(f.run);
    if (f.kind === 'workflow') return buildWorkflow();
    if (f.kind === 'passport') return buildQcPassportSVG();
    if (f.kind === 'gel') return buildGelSVG(f.gel);
    if (f.kind === 'cal') return buildCalSVG(f.cal);
    if (f.kind === 'struct') return buildStructSVG(struct);
    if (f.kind === 'step') return buildStepFig(f.step);
    if (f.kind === 'nd') return buildNDSVG();
    if (f.kind === 'conc') return buildConcFig(f.run);
    if (f.kind === 'growth') return buildGrowthFig();
    if (f.kind === 'assay') { const a = f.assay, d = a.display || {}, lr = PROJ && curStep === f.id && a.mode === 'fractions' && d.visible !== false && d.placement !== 'panel' && a.runId ? runs.find(r => r.id === a.runId) : null;
      if (!lr) return buildAssaySVG(a);
      /* activity drawn along a column's fractions: its step shows that chromatogram, view only, so the track can be adjusted where it is seen */
      const b = buildRunFig(lr); return {svg: b.svg, geo: b.geo ? {W: b.geo.W, H: b.geo.H} : null}; }
    return buildSVG();
  } finally { FIG_SCREEN = was; }
}

