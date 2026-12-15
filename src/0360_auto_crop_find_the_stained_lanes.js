/* ---------- auto crop: find the stained lanes, their spacing, and the top and bottom of the bands ---------- */
function autoCrop(g){
  const s = g.src, rot = ((+g.rot % 360) + 360) % 360, sideways = rot === 90 || rot === 270;
  const RW = sideways ? s.height : s.width, RH = sideways ? s.width : s.height, sc = Math.min(1, 700/Math.max(RW, RH));
  const W = Math.max(40, Math.round(RW*sc)), H = Math.max(40, Math.round(RH*sc));
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  x.fillStyle = g.invert ? '#000000' : '#ffffff'; x.fillRect(0, 0, W, H); x.translate(W/2, H/2); x.rotate((rot + (+g.fine || 0))*Math.PI/180); x.scale(sc, sc); x.drawImage(s, -s.width/2, -s.height/2);
  const px = x.getImageData(0, 0, W, H).data, D = new Float32Array(W*H);
  for (let i=0, j=0; j<W*H; i+=4, j++){ const gy = 0.299*px[i] + 0.587*px[i+1] + 0.114*px[i+2]; D[j] = g.invert ? gy : 255 - gy; }
  /* sliding minimum or maximum over +-r (monotonic queue) */
  const mono = (src, dst, r, isMin) => { const N = src.length, dq = new Int32Array(N); let h0 = 0, t0 = 0;
    for (let i=0; i<N + r; i++){ if (i < N) { while (t0 > h0 && (isMin ? src[dq[t0-1]] >= src[i] : src[dq[t0-1]] <= src[i])) t0--; dq[t0++] = i; }
      const o = i - r; if (o >= 0) { while (dq[h0] < o - r) h0++; dst[o] = src[dq[h0]]; } } };
  /* vertical top-hat per column (signal minus its morphological opening): bands and smears stay, flat gel and steps at gel edges or wells go */
  const T = new Float32Array(W*H), win = Math.max(5, Math.round(H*0.06)), col = new Float32Array(H), sm = new Float32Array(H), vmn = new Float32Array(H), vop = new Float32Array(H);
  for (let cx=0; cx<W; cx++){
    for (let y=0; y<H; y++) col[y] = D[y*W + cx];
    for (let y=0; y<H; y++){ let a = 0, n = 0; for (let k=Math.max(0, y-1); k<=Math.min(H-1, y+1); k++){ a += col[k]; n++; } sm[y] = a/n; }
    mono(sm, vmn, win, true); mono(vmn, vop, win, false); for (let y=0; y<H; y++) T[y*W + cx] = Math.max(0, sm[y] - vop[y]);
  }
  /* horizontal top-hat per row: keeps stain that is lane-shaped and drops lines that run across the whole gel (gel edges, comb line) */
  const hwin = Math.max(6, Math.round(W*0.14)), rowB = new Float32Array(W), mn = new Float32Array(W), op = new Float32Array(W);
  const hr = hwin >> 1;
  for (let y=0; y<H; y++){ for (let k=0; k<W; k++) rowB[k] = T[y*W + k]; mono(rowB, mn, hr, true); mono(mn, op, hr, false); for (let k=0; k<W; k++) T[y*W + k] = Math.max(0, rowB[k] - op[k]); }
  /* the comb's wells leave a periodic pattern along the gel top, over empty lanes too, so lanes are found from the rows below it */
  const wellBot = Math.round(H*0.12);
  const y0 = Math.max(Math.round(H*0.02), wellBot), y1 = Math.round(H*0.98);
  /* bands run across a lane, specks and bubble outlines do not: average each row over about half a lane before summing */
  const bw = Math.max(1, Math.round(W*0.008)), TS = new Float32Array(W*H);
  for (let y=0; y<H; y++){ let a = 0; const o = y*W; for (let k=0; k<Math.min(W, bw); k++) a += T[o + k];
    for (let k=0; k<W; k++){ const ad = k + bw, rm = k - bw - 1; if (ad < W) a += T[o + ad]; if (rm >= 0) a -= T[o + rm]; TS[o + k] = a/(Math.min(W - 1, k + bw) - Math.max(0, k - bw) + 1); } }
  const E0 = new Float64Array(W); for (let cx=0; cx<W; cx++){ let a = 0; for (let y=y0; y<y1; y++){ const v = TS[y*W + cx]; if (v > 1.5) a += v - 1.5; } E0[cx] = a; }
  const hw = Math.max(1, Math.round(W*0.004)), E = new Float64Array(W);
  for (let cx=0; cx<W; cx++){ let a = 0, n = 0; for (let k=Math.max(0, cx-hw); k<=Math.min(W-1, cx+hw); k++){ a += E0[k]; n++; } E[cx] = a/n; }
  const srt = Array.from(E).sort((a, b) => a - b), p95 = srt[Math.floor(W*0.95)], base = srt[Math.floor(W*0.1)];
  if (!(p95 > base*1.5 + 1)) return {err: 'No stained lanes found. Try Invert if the bands are light on a dark background.'};
  const thr = base + 0.12*(p95 - base);
  /* lane spacing: the strongest repeat in the column profile */
  /* individual lanes: humps in the column profile separated by a real dip (a lighter gap between lanes) */
  const pk = []; for (let k=1; k<W-1; k++) if (E[k] > thr && E[k] >= E[k-1] && E[k] > E[k+1]) pk.push(k);
  if (!pk.length) return {err: 'No stained lanes found.'};
  const hum = [{a: pk[0], z: pk[0], top: E[pk[0]]}];
  for (let q=1; q<pk.length; q++){ const h0 = hum[hum.length-1], x2 = pk[q]; let dip = Infinity; for (let k=h0.z; k<=x2; k++) if (E[k] < dip) dip = E[k];
    if (dip > 0.85*Math.min(h0.top, E[x2])) { h0.z = x2; h0.top = Math.max(h0.top, E[x2]); } else hum.push({a: x2, z: x2, top: E[x2]}); }
  /* each hump's extent: out to half its height or to the dip, then its centre of mass */
  hum.forEach((h, q) => { const lo = q ? Math.ceil((hum[q-1].z + h.a)/2) : 0, hi = q < hum.length - 1 ? Math.floor((h.z + hum[q+1].a)/2) : W - 1;
    let a = h.a, z = h.z; while (a > lo && E[a-1] > 0.5*h.top) a--; while (z < hi && E[z+1] > 0.5*h.top) z++;
    let m = 0, w = 0; for (let k=a; k<=z; k++){ const v = Math.max(0, E[k] - base); m += v*k; w += v; } h.c = w ? m/w : (a + z)/2; h.w = z - a + 1; h.sum = w; });
  /* the gel's own side edges can look like a lane: drop humps sitting on a sharp step between gel and background */
  const colD = new Float64Array(W); for (let k=0; k<W; k++){ let a = 0; for (let y=y0; y<y1; y++) a += D[y*W + k]; colD[k] = a/(y1 - y0); }
  const gelD = Array.from(colD).sort((u, v) => u - v)[Math.floor(W*0.75)];
  const nearStep = c => { const r2 = Math.max(2, Math.round(W*0.006)); for (let k=Math.max(r2, Math.round(c - W*0.012)); k<=Math.min(W - 1 - r2, Math.round(c + W*0.012)); k++) { const u = colD[k + r2], v = colD[k - r2]; if (Math.abs(u - v) > 30 && Math.min(u, v) < 0.4*gelD) return true; } return false; };
  const wide = hum.filter(h => h.w >= Math.max(3, W*0.012) && !nearStep(h.c));
  if (!wide.length) return {err: 'No stained lanes found.'};
  /* spacing and offset: the lane grid that puts the most humps on grid points, while leaving few grid points empty between them
     (half the true spacing leaves every other point empty, double the spacing leaves half the humps off the grid) */
  let period = 0, bX = 0;
  { let bestV = -Infinity; const cs = wide.map(h => h.c), c0 = cs[0], c1 = cs[cs.length - 1];
    const score = (P, ph) => { let on = 0, off = 0; const hit = new Set();
      cs.forEach(c => { const k = Math.round((c - ph)/P), d = Math.abs(c - ph - k*P)/P; if (d < 0.15) { on += 1 - d*3; hit.add(k); } else off++; });
      if (hit.size < 2) return -Infinity; const ks = [...hit].sort((u, v) => u - v); let emp = 0; for (let q=1; q<ks.length; q++){ const d = ks[q] - ks[q-1] - 1; if (d <= 3) emp += d; } return on - 0.5*off - 0.5*emp; };
    if (cs.length >= 2) for (let P = Math.max(6, W*0.025); P <= Math.min(W*0.16, (c1 - c0)*1.01); P += Math.max(0.25, P*0.004)) for (let ph = 0; ph < P; ph += 0.5) { const v = score(P, ph); if (v > bestV + 1e-9) { bestV = v; period = P; bX = ph; } }
    if (!period) { period = wide[0].w/0.7; bX = wide[0].c; }
    wide.forEach(h => { const r = ((h.c - bX) % period + period) % period; h.on = Math.min(r, period - r)/period < 0.15; }); }
  const onG = wide.filter(h => h.on);
  /* group lanes that sit on the grid, allowing up to three empty lanes in a row, and keep the group with the most stain */
  /* stain between lanes that is off the grid still shows the region is in use, so it links groups too */
  const groups = [[wide[0]]]; for (let q=1; q<wide.length; q++){ const G = groups[groups.length-1]; if (wide[q].c - G[G.length-1].c <= 3.4*period) G.push(wide[q]); else groups.push([wide[q]]); }
  const grp0 = groups.filter(G => G.some(h => h.on)).reduce((p, q) => q.reduce((a, h) => a + h.sum, 0) > p.reduce((a, h) => a + h.sum, 0) ? q : p, []), grp = grp0.filter(h => h.on);
  let x0 = grp[0].c; { const ks = grp.map(h => Math.round((h.c - x0)/period));
    if (grp.length >= 2 && ks[ks.length-1] > 0) { const n = ks.length, mk = ks.reduce((a, b) => a + b, 0)/n, mc = grp.reduce((a, h) => a + h.c, 0)/n; let sxy = 0, sxx = 0; ks.forEach((k, q) => { sxy += (k - mk)*(grp[q].c - mc); sxx += (k - mk)**2; }); if (sxx > 0) { period = sxy/sxx; x0 = mc - period*mk; } } }
  let kLast = Math.round((grp[grp.length-1].c - x0)/period);
  /* a stained lane just outside the fitted run (often the ladder by the gel edge, where lanes fan out) extends it */
  for (let it = 0; it < 3; it++){ const h = wide.find(q => Math.abs(q.c - (x0 - period)) < 0.3*period); if (!h) break; x0 = h.c; kLast++; }
  for (let it = 0; it < 3; it++){ const h = wide.find(q => Math.abs(q.c - (x0 + (kLast + 1)*period)) < 0.3*period && !grp.includes(q)); if (!h) break; kLast++; }
  const nFound = Math.max(1, kLast + 1);
  const raw = String(g.labels || '').split(',').map(t => t.trim()), hasAny = raw.some(Boolean), nUser = Math.round(+g.nLanes) || 0;
  const dflt = !hasAny || (raw[0] === 'M' && raw.slice(1).every((t, i) => t === String(i + 1)));
  /* lane labels the user typed (not the default M, 1, 2 ...) set the lane count: empty or very faint lanes cannot be seen */
  const nSlots = raw.length >= 2 ? (!g.autoCropped && nUser >= 2 && nUser !== 10 ? Math.max(raw.length, nUser) : raw.length) : nUser;
  const keep = !dflt && nSlots >= 2 && nSlots !== nFound, nUse = !dflt && nSlots >= 2 ? nSlots : nFound;
  let left = x0 - period/2; const xa = grp[0].c, xz = grp[grp.length-1].c;
  let L = Math.max(0, left), R = Math.min(W, left + nUse*period);
  /* with a typed lane count the window spans the stained lanes found: anchored on the strongest group it could run off one edge and clip there, losing the
     ladders at both edges (#2033) */
  if (keep && nUse >= 2) { const cs = wide.map(h => h.c), lo = Math.min(...cs), hi = Math.max(...cs); if (cs.some(c => c < L || c > R) && hi > lo) { period = (hi - lo)/(nUse - 1); left = lo - period/2; L = Math.max(0, left); R = Math.min(W, left + nUse*period); } }
  /* top and bottom: first and last rows with stain inside the lanes (the ladder's top band down to the dye front) */
  const rows = new Float64Array(H), li = Math.floor(L), ri = Math.ceil(R);
  for (let y=0; y<H; y++){ let a = 0; for (let k=li; k<ri; k++){ const v = T[y*W + k]; if (v > 3) a += v; } rows[y] = a/Math.max(1, ri - li); }
  const rs = new Float64Array(H), rw = Math.max(1, Math.round(H*0.004)); for (let y=0; y<H; y++){ let a = 0, n = 0; for (let k=Math.max(0, y-rw); k<=Math.min(H-1, y+rw); k++){ a += rows[k]; n++; } rs[y] = a/n; }
  /* wells: rows near the top where the lanes are lighter than the gel between them (the comb's notches) */
  let wTop = 0; { const inv = []; for (let y=0; y<Math.round(H*0.25); y++){ const v = [];
      for (let k=0; k<nUse; k++){ const c = left + (k + 0.5)*period; if (c - 0.5*period < 0 || c + 0.5*period > W - 1) continue; const d = x => D[y*W + Math.round(x)]; v.push(0.5*(d(c - 0.5*period) + d(c + 0.5*period)) - d(c)); }
      /* the stronger half of the lanes: a few lanes past the gel or with odd wells should not hide the notch rows */
      v.sort((p, q) => q - p); const top = v.slice(0, Math.max(1, Math.ceil(v.length*0.6))); inv.push(top.length ? top.reduce((a, b) => a + b, 0)/top.length : 0); }
    const im = Math.max(...inv); if (im > 12) { let y = inv.findIndex(v => v > 0.35*im); if (y >= 0 && y < H*0.12) { const y0w = y; while (y < inv.length && inv[y] > 0.35*im && y - y0w < H*0.08) y++; wTop = y + Math.max(1, Math.round(H*0.005)); } } }
  const rmax = Math.max(...rs.slice(Math.max(y0, wTop), y1)), rthr = 0.06*rmax;
  let top = Math.max(Math.round(H*0.02), wTop); while (top < y1 && rs[top] < rthr) top++;
  let bot = y1 - 1; while (bot > top && rs[bot] < rthr) bot--;
  const pad = Math.round(H*0.025); top = Math.max(wTop, top - pad); bot = Math.min(H, bot + pad);
  const cl2 = v => Math.max(0, Math.min(80, Math.round(v*4)/4));
  const dbg = window.__cropDbg ? {E: Array.from(E, v => Math.round(v)), rs: Array.from(rs, v => +v.toFixed(2)), wellBot, xa, xz, W, H, period, thr, base, p95, left, hum: wide.map(h => [Math.round(h.c), h.on ? 1 : 0]), wTop} : undefined;
  return {cl: cl2(100*L/W), cr: cl2(100*(1 - R/W)), ct: cl2(100*top/H), cb: cl2(100*(1 - bot/H)), nFound, nUse, kept: keep, period: period/W, dbg};
}
function applyAutoCrop(g, quiet){
  const r = autoCrop(g); if (r.err) { if (!quiet) toast(r.err); return r; }
  /* a crop down to a sliver, or to a single lane, means the lanes were not found (often a gel already trimmed to its lanes): keep the whole image */
  if (100 - r.cl - r.cr < 20 || r.nUse < 2) { const e = {err: 'Could not find the lane edges, so the image was left uncropped. Trim it by hand if needed.'}; if (!quiet) toast(e.err); return e; }
  g.cropPrev = {cl: g.cl, cr: g.cr, ct: g.ct, cb: g.cb, nLanes: g.nLanes};
  g.cropPrev.labels = g.labels; Object.assign(g, {cl: r.cl, cr: r.cr, ct: r.ct, cb: r.cb});
  if (r.kept) g.nLanes = r.nUse; else if (r.nUse !== g.nLanes) { const raw = String(g.labels || '').split(',').map(t => t.trim()); if (!raw.some(Boolean) || (raw[0] === 'M' && raw.slice(1).every((t, i) => t === String(i + 1)))) g.labels = ['M', ...Array.from({length: r.nUse - 1}, (_, i) => String(i + 1))].join(', '); g.nLanes = r.nUse; }
  processGel(g); if (g.autoLv) { autoContrast(g); processGel(g); }
  if (!quiet) toast(r.kept ? `Cropped to ${r.nUse} lanes (your lane count). Found stain in ${r.nFound}.` : `Cropped to ${r.nUse} lanes.`);
  return r;
}
