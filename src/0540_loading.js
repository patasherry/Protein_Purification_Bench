/* ---------- loading ---------- */
/* a PDF is usually the UNICORN or Empower run report, not a gel picture (#2055) */
const PDF_MSG = 'a PDF report: this tool reads the curves themselves, so export them from UNICORN, Empower or LabSolutions as CSV or text, or save a gel as PNG, JPEG or TIFF';
const isImage = f => !/\.(arw|asc|csv|tsv|txt|dat|xy|f(?:asta|aa|a)|heic|heif|svg|dng|raw|cr2|nef)$/i.test(f.name) && !/^image\/svg\b/i.test(f.type) && (/^image\//.test(f.type) || /\.(tif|tiff|png|jpe?g|bmp|gif|webp)$/i.test(f.name));
/* #1818: the TIFF libraries are pinned by Subresource Integrity, so a CDN or proxy that changes a byte gets the script refused (the LZW toast
   then explains) instead of running with access to the page. Hashes are sha384 of the npm package files, which jsDelivr's /npm/ path serves unchanged. */
function loadScript(src, integrity){ return new Promise((res, rej) => { const s = document.createElement('script'); if (integrity) { s.integrity = integrity; s.crossOrigin = 'anonymous'; } s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
let tiffP = null;
function tiffLib(){ if (!tiffP) tiffP = loadScript('https://cdn.jsdelivr.net/npm/pako@2.1.0/dist/pako.min.js', 'sha384-rNlaE5fs9dGIjmxWDALQh/RBAaGRYT5ChrzHo6tRfgrZ36iRFAiquP5g41Jsv+0j').catch(() => {}).then(() => loadScript('https://cdn.jsdelivr.net/npm/utif@3.1.0/UTIF.js', 'sha384-RyBmXHdfZ/Uon+ud+/AqSyWpUWnKYt2tkRG/P4gWoRUGDU+qIAV3tGBPNlYTBZEF')).catch(e => { tiffP = null; throw e; }); return tiffP; }
function toCanvas(src, w, h, raw16, ceil16){
  const k = Math.min(1, 2400/Math.max(w, h)), cw = Math.max(1, Math.round(w*k)), ch = Math.max(1, Math.round(h*k)), c = document.createElement('canvas');
  c.width = cw; c.height = ch; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, cw, ch);
  const s16 = raw16 || (src && src._raw16), c16 = ceil16 || (src && src._ceil16);
  if (s16 && s16.length === w * h) {
    if (cw === w && ch === h) c._raw16 = s16;
    else {
      const o16 = new Uint16Array(cw * ch), x0s = new Int32Array(cw), x1s = new Int32Array(cw), fxs = new Float64Array(cw);
      for (let i = 0; i < cw; i++) { const sx = Math.max(0, Math.min(w - 1, (i + 0.5) * w / cw - 0.5)), i0 = sx | 0; x0s[i] = i0; x1s[i] = Math.min(w - 1, i0 + 1); fxs[i] = sx - i0; }
      for (let j = 0; j < ch; j++) {
        const sy = Math.max(0, Math.min(h - 1, (j + 0.5) * h / ch - 0.5)), j0 = sy | 0, r0 = j0 * w, r1 = Math.min(h - 1, j0 + 1) * w, fy = sy - j0, ro = j * cw;
        for (let i = 0; i < cw; i++) { const i0 = x0s[i], i1 = x1s[i], fx = fxs[i], v0 = s16[r0 + i0] + (s16[r0 + i1] - s16[r0 + i0]) * fx, v1 = s16[r1 + i0] + (s16[r1 + i1] - s16[r1 + i0]) * fx; o16[ro + i] = Math.min(65535, Math.max(0, Math.round(v0 + (v1 - v0) * fy))); }
      }
      c._raw16 = o16;
    }
    c._ceil16 = c16 || 65535;
  }
  return c;
}
function b64ToBytes(b64){ const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
function bytesToB64(u8){ let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); }
async function encodeImage16(w, h, raw16, ceil16){
  if (!(w > 0 && h > 0 && raw16 && raw16.length === w * h) || typeof CompressionStream === 'undefined') return '';
  try {
    const n = w * h, buf = new ArrayBuffer(12 + n * 2), dv = new DataView(buf), u8 = new Uint8Array(buf);
    dv.setUint32(0, w >>> 0, true); dv.setUint32(4, h >>> 0, true); dv.setUint32(8, (ceil16 || 65535) >>> 0, true);
    for (let i = 0, o = 12; i < n; i++, o += 2) { const v = raw16[i]; u8[o] = v & 255; u8[o + 1] = v >>> 8; }
    const comp = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
    return bytesToB64(comp);
  } catch (e) { return ''; }
}
async function decodeImage16(b64, expW, expH){
  if (!b64 || typeof b64 !== 'string' || typeof DecompressionStream === 'undefined') return null;
  try {
    const comp = b64ToBytes(b64.trim());
    if (comp.length < 2) return null;
    const ab = await new Response(new Blob([comp]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
    if (ab.byteLength < 14) return null;
    const dv = new DataView(ab), u8 = new Uint8Array(ab);
    const w = dv.getUint32(0, true), h = dv.getUint32(4, true), c0 = dv.getUint32(8, true), n = w * h;
    if (!(w > 0 && h > 0) || !Number.isSafeInteger(n) || (expW > 0 && w !== expW) || (expH > 0 && h !== expH) || ab.byteLength !== 12 + n * 2) return null;
    const raw16 = new Uint16Array(n); let mx = 0;
    for (let i = 0, o = 12; i < n; i++, o += 2) { const v = u8[o] | (u8[o + 1] << 8); raw16[i] = v; if (v > mx) mx = v; }
    const ceil16 = c0 > 0 && c0 <= 65535 && c0 >= mx ? c0 : (mx <= 4095 ? 4095 : mx <= 16383 ? 16383 : 65535);
    return {raw16, ceil16};
  } catch (e) { return null; }
}
async function attachImage16(c){
  if (c && c._raw16 instanceof Uint16Array && c._raw16.length === c.width * c.height) c._image16 = await encodeImage16(c.width, c.height, c._raw16, c._ceil16);
  return c;
}
function scaleGray16ToRgba(readU16, n, intp, maxSample){
  const raw16 = new Uint16Array(n); let mx = 0;
  for (let i = 0; i < n; i++) { const v = readU16(i); raw16[i] = v; if (v > mx) mx = v; }
  const ceil = mx <= 4095 ? 4095 : mx <= 16383 ? 16383 : 65535, ceil16 = maxSample > 0 && maxSample >= mx && maxSample <= 65535 ? maxSample : ceil;
  let hiN = 0, loN = 0;
  const rgba = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    const v = raw16[i];
    if (v >= ceil) hiN++;
    if (v <= 4) loN++;
    let px = Math.round(v * 255 / ceil);
    if (intp === 0) { px = 255 - px; raw16[i] = ceil16 - v; }
    const qi = i * 4; rgba[qi] = rgba[qi + 1] = rgba[qi + 2] = px; rgba[qi + 3] = 255;
  }
  return {rgba, raw16, ceil16, rawHiClip: (intp === 0 ? loN : hiN) >= 6, rawLoClip: (intp === 0 ? hiN : loN) >= 6};
}
async function decodeBasicTiff(buf){
  if (!buf || buf.byteLength < 8) return null;
  const dv = new DataView(buf), u8 = new Uint8Array(buf), m0 = dv.getUint16(0, false);
  const le = m0 === 0x4949 ? true : m0 === 0x4D4D ? false : null;
  if (le === null || dv.getUint16(2, le) !== 42) return null;
  const ifdOff = dv.getUint32(4, le);
  if (ifdOff + 2 > buf.byteLength) return null;
  const nEnt = dv.getUint16(ifdOff, le);
  if (ifdOff + 2 + nEnt * 12 > buf.byteLength) return null;
  const tSz = {1: 1, 2: 1, 3: 2, 4: 4, 5: 8}, tags = {};
  for (let i = 0; i < nEnt; i++) {
    const eo = ifdOff + 2 + i * 12, tag = dv.getUint16(eo, le), tp = dv.getUint16(eo + 2, le), cnt = dv.getUint32(eo + 4, le), sz = tSz[tp];
    if (!sz || !cnt) continue;
    const byteLen = cnt * sz, vo = byteLen <= 4 ? eo + 8 : dv.getUint32(eo + 8, le);
    if (vo + byteLen > buf.byteLength) continue;
    if (tp === 1 || tp === 3 || tp === 4) {
      const arr = new Array(cnt);
      for (let k = 0; k < cnt; k++) arr[k] = tp === 1 ? u8[vo + k] : tp === 3 ? dv.getUint16(vo + k * 2, le) : dv.getUint32(vo + k * 4, le);
      tags[tag] = arr;
    }
  }
  const w = tags[256] && tags[256][0], h = tags[257] && tags[257][0];
  if (!(w > 0 && h > 0)) return null;
  const comp = (tags[259] && tags[259][0]) || 1;
  if (comp !== 1 && comp !== 5 && comp !== 8 && comp !== 32946) return {unsupported: true, comp};
  if ((tags[266] && tags[266][0] !== 1) || (tags[284] && tags[284][0] === 2) || (tags[339] && tags[339].some(v => v !== 1))) return {unsupported: true, comp};
  const pred = (tags[317] && tags[317][0]) || 1;
  if (pred !== 1 && pred !== 2) return {unsupported: true, comp};
  const intp = tags[262] ? tags[262][0] : 1;
  if (intp !== 0 && intp !== 1 && intp !== 2) return {unsupported: true, comp};
  const bpsArr = tags[258] || [8], bps = bpsArr[0];
  if ((bps !== 8 && bps !== 16) || bpsArr.some(b => b !== bps)) return {unsupported: true, comp};
  const spp = tags[277] ? tags[277][0] : (intp === 2 ? Math.max(3, bpsArr.length) : (bpsArr.length || 1));
  if ((intp < 2 && spp !== 1 && spp !== 2) || (intp === 2 && spp !== 3 && spp !== 4)) return {unsupported: true, comp};
  const bpp = spp * (bps >> 3), rowBytes = w * bpp, totBytes = h * rowBytes;
  const inflateSlice = async s => {
    if (typeof DecompressionStream === 'undefined') throw new Error('no-ds');
    const run = async fmt => new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(new DecompressionStream(fmt))).arrayBuffer());
    try { return await run('deflate'); } catch (e) { return await run('deflate-raw'); }
  };
  const lzwSlice = (src, maxLen, minLen) => {
    const out = new Uint8Array(maxLen), pfx = new Int32Array(4096), sfx = new Uint8Array(4096), stk = new Uint8Array(4096), lim = src.length * 8;
    let bp = 0, bits = 9, next = 258, old = -1, first = 0, op = 0;
    while (op < maxLen) {
      if (bp + bits > lim) break;
      const o = bp >>> 3, c = (((src[o] << 16) | ((src[o + 1] || 0) << 8) | (src[o + 2] || 0)) >>> (24 - (bp & 7) - bits)) & ((1 << bits) - 1), at0 = !bp;
      bp += bits;
      if (at0 && c !== 256) throw 1;
      if (c === 257) break;
      if (c === 256) { bits = 9; next = 258; old = -1; continue; }
      if (old < 0) { if (c >= 256) throw 1; out[op++] = first = old = c; continue; }
      let cur = c, sp = 0;
      if (c === next) { stk[sp++] = first; cur = old; }
      else if (c > next) throw 1;
      while (cur >= 258) { if (sp >= 4096) throw 1; stk[sp++] = sfx[cur]; cur = pfx[cur]; }
      if (cur >= 256 || sp >= 4096) throw 1;
      stk[sp++] = first = cur;
      while (sp > 0 && op < maxLen) out[op++] = stk[--sp];
      if (next < 4096) { pfx[next] = old; sfx[next] = first; next++; if (next + 1 === (1 << bits) && bits < 12) bits++; }
      old = c;
    }
    if (op < minLen) throw 1;
    return out.subarray(0, op);
  };
  const unpred = (b, rb, rows) => {
    if (pred !== 2) return;
    for (let y = 0; y < rows; y++) {
      const ro = y * rb;
      if (bps === 8) for (let x = bpp; x < rb; x++) b[ro + x] = (b[ro + x] + b[ro + x - bpp]) & 255;
      else if (le) for (let x = bpp; x < rb; x += 2) { const o = ro + x, v = ((b[o] | (b[o + 1] << 8)) + (b[o - bpp] | (b[o - bpp + 1] << 8))) & 65535; b[o] = v & 255; b[o + 1] = v >>> 8; }
      else for (let x = bpp; x < rb; x += 2) { const o = ro + x, v = (((b[o] << 8) | b[o + 1]) + ((b[o - bpp] << 8) | b[o - bpp + 1])) & 65535; b[o] = v >>> 8; b[o + 1] = v & 255; }
    }
  };
  const decChunk = async (so, sc, maxLen, minLen, copy1) => {
    if (so + sc > buf.byteLength) throw 1;
    const sl = u8.subarray(so, so + sc);
    if (comp === 1) { if (sl.length < minLen) throw 1; return copy1 ? sl.slice(0, maxLen) : sl.subarray(0, Math.min(sl.length, maxLen)); }
    if (comp === 5) return lzwSlice(sl, maxLen, minLen);
    const inf = await inflateSlice(sl); if (inf.length < minLen) throw 1; return inf.subarray(0, Math.min(inf.length, maxLen));
  };
  const raw = new Uint8Array(totBytes);
  try {
    if (tags[322] || tags[323]) {
      const tw = tags[322] && tags[322][0], th = tags[323] && tags[323][0], toffs = tags[324], tcnts = tags[325];
      if (!(tw > 0 && th > 0 && toffs && tcnts)) return {unsupported: true, comp};
      const tx = Math.ceil(w / tw), ty = Math.ceil(h / th), trb = tw * bpp, tBytes = th * trb;
      if (toffs.length < tx * ty || tcnts.length < tx * ty) return {unsupported: true, comp};
      for (let gy = 0; gy < ty; gy++) for (let gx = 0; gx < tx; gx++) {
        const i = gy * tx + gx, tile = await decChunk(toffs[i], tcnts[i], tBytes, tBytes, pred === 2);
        unpred(tile, trb, th);
        const cpB = Math.min(trb, rowBytes - gx * trb), cpH = Math.min(th, h - gy * th);
        for (let r = 0; r < cpH; r++) raw.set(tile.subarray(r * trb, r * trb + cpB), (gy * th + r) * rowBytes + gx * trb);
      }
    } else {
      const offs = tags[273], cnts = tags[279] || (comp === 1 && offs && offs.length === 1 ? [totBytes] : null);
      if (!offs || !offs.length || !cnts || cnts.length < offs.length) return {unsupported: true, comp};
      const rps = Math.min(h, Math.max(1, (tags[278] && tags[278][0]) || h));
      let dstOff = 0;
      for (let s = 0; s < offs.length && dstOff < totBytes; s++) {
        const rem = totBytes - dstOff, maxL = tags[278] ? Math.min(rps * rowBytes, rem) : rem, minL = offs.length === 1 || tags[278] ? maxL : 1;
        const chunk = await decChunk(offs[s], cnts[s], maxL, minL, false);
        raw.set(chunk, dstOff); dstOff += chunk.length;
      }
      if (dstOff < totBytes) return {unsupported: true, comp};
      unpred(raw, rowBytes, h);
    }
  } catch (e) { return {unsupported: true, comp}; }
  const n = w * h, rd = le ? k => raw[2 * k] | (raw[2 * k + 1] << 8) : k => (raw[2 * k] << 8) | raw[2 * k + 1];
  if (bps === 16 && intp < 2) {
    const r16 = scaleGray16ToRgba(i => rd(i * spp), n, intp, tags[281] && tags[281][0]);
    if (spp === 2) for (let i = 0; i < n; i++) r16.rgba[i * 4 + 3] = Math.round(rd(i * 2 + 1) * 255 / 65535);
    return {w, h, rgba: r16.rgba, raw16: r16.raw16, ceil16: r16.ceil16, rawHiClip: r16.rawHiClip, rawLoClip: r16.rawLoClip};
  }
  const rgba = new Uint8ClampedArray(n * 4);
  if (bps === 8 && intp < 2) {
    for (let i = 0; i < n; i++) { let px = raw[i * spp]; if (intp === 0) px = 255 - px; const qi = i * 4; rgba[qi] = rgba[qi + 1] = rgba[qi + 2] = px; rgba[qi + 3] = spp === 2 ? raw[i * 2 + 1] : 255; }
  } else if (bps === 8) {
    for (let i = 0; i < n; i++) { const si = i * spp, qi = i * 4; rgba[qi] = raw[si]; rgba[qi + 1] = raw[si + 1]; rgba[qi + 2] = raw[si + 2]; rgba[qi + 3] = spp === 4 ? raw[si + 3] : 255; }
  } else {
    for (let i = 0; i < n; i++) { const si = i * spp, qi = i * 4; rgba[qi] = Math.round(rd(si) * 255 / 65535); rgba[qi + 1] = Math.round(rd(si + 1) * 255 / 65535); rgba[qi + 2] = Math.round(rd(si + 2) * 255 / 65535); rgba[qi + 3] = spp === 4 ? Math.round(rd(si + 3) * 255 / 65535) : 255; }
  }
  return {w, h, rgba, rawHiClip: true, rawLoClip: true};
}
async function imageToCanvas(file){
  if (/\.tiff?$/i.test(file.name) || /tiff/.test(file.type)) {
    const buf = await file.arrayBuffer();
    const basic = await decodeBasicTiff(buf);
    if (basic && !basic.unsupported) {
      const c0 = document.createElement('canvas'); c0.width = basic.w; c0.height = basic.h;
      c0.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(basic.rgba.buffer, basic.rgba.byteOffset, basic.w * basic.h * 4), basic.w, basic.h), 0, 0);
      if (basic.raw16) { c0._raw16 = basic.raw16; c0._ceil16 = basic.ceil16; }
      const c = toCanvas(c0, basic.w, basic.h, basic.raw16, basic.ceil16); c._rawHiClip = basic.rawHiClip; c._rawLoClip = basic.rawLoClip; return attachImage16(c);
    }
    try { await tiffLib(); } catch (e) { const err = new Error('tiff-lib-offline'); err.lzwOffline = !!(basic && basic.comp === 5); throw err; }
    const ifds = window.UTIF.decode(buf), ifd = ifds && ifds[0]; if (!ifd) throw new Error('bad-tiff');
    const iw = ifd.t256 && ifd.t256[0], ih = ifd.t257 && ifd.t257[0];
    if ((ifd.t256 || ifd.t257 || ifd.width === undefined) && !(iw > 0 && ih > 0)) throw new Error('bad-tiff');
    if (ifd.t258 && ifd.t258.some(b => b !== ifd.t258[0])) throw new Error('bad-tiff');
    const soff = ifd.t273 || ifd.t324, cmpr = (ifd.t259 && ifd.t259[0]) || 1;
    if (!soff && ifd.width === undefined && !(ifd.t513 && (cmpr === 6 || cmpr === 7))) throw new Error('bad-tiff');
    if (soff) {
      const bcnt = ifd.t279 || ifd.t325, u8 = new Uint8Array(buf), bps0 = ifd.t258 ? Math.min(32, ifd.t258[0]) : 1, spp0 = ifd.t277 ? ifd.t277[0] : (ifd.t258 ? ifd.t258.length : 1), bipp = bps0 * spp0;
      const need1 = iw > 0 && ih > 0 ? ih * Math.ceil(iw * (ifd.t284 && ifd.t284[0] === 2 ? bps0 : bipp) / 8) * (ifd.t284 && ifd.t284[0] === 2 ? spp0 : 1) : 0;
      if (!soff.length) throw new Error('bad-tiff');
      if (bcnt) {
        if (bcnt.length < soff.length) throw new Error('bad-tiff');
        let sumB = 0;
        for (let i = 0; i < soff.length; i++) { if (!(soff[i] >= 0 && bcnt[i] > 0 && soff[i] + bcnt[i] <= buf.byteLength)) throw new Error('bad-tiff'); sumB += bcnt[i]; }
        if (cmpr === 1 && (sumB < need1 || (!ifd.t324 && soff.length === 1 && soff[0] + need1 > buf.byteLength))) throw new Error('bad-tiff');
      } else if (!(cmpr === 1 && !ifd.t324 && soff.length === 1 && need1 > 0 && soff[0] >= 0 && soff[0] + need1 <= buf.byteLength)) throw new Error('bad-tiff');
      if (cmpr === 5 && bcnt && window.UTIF.decode && window.UTIF.decode._decodeLZW) {
        const lzwLen = s => {
          const ln = new Uint16Array(4096), lim = s.length * 8;
          for (let k = 0; k < 256; k++) ln[k] = 1;
          let bp = 0, bits = 9, next = 258, old = -1, out = 0;
          while (bp + bits <= lim) {
            const o = bp >>> 3, c = (((s[o] << 16) | ((s[o + 1] || 0) << 8) | (s[o + 2] || 0)) >>> (24 - (bp & 7) - bits)) & ((1 << bits) - 1);
            if (!bp && c !== 256) return -1;
            bp += bits;
            if (c === 257) return out;
            if (c === 256) { bits = 9; next = 258; old = -1; continue; }
            if (old < 0) { if (c >= 256) return -1; old = c; out++; continue; }
            if (c > next) return -1;
            out += c < next ? ln[c] : ln[old] + 1;
            if (next < 4096) { ln[next++] = ln[old] + 1; if (next + 1 === (1 << bits) && bits < 12) bits++; }
            old = c;
          }
          return -1;
        };
        let tot = 0;
        for (let i = 0; i < soff.length; i++) { const n0 = lzwLen(u8.subarray(soff[i], soff[i] + bcnt[i])); if (n0 < 0) throw new Error('bad-tiff'); tot += n0; }
        if (iw > 0 && ih > 0 && tot < Math.ceil(iw * ih * bps0 / 8)) throw new Error('bad-tiff');
      }
    }
    const intp = ifd.t262 ? ifd.t262[0] : 1;
    if (ifd.t278 && ifd.t257 && ifd.t278[0] > ifd.t257[0]) ifd.t278 = [ifd.t257[0]];
    if (intp < 3 && ifd.t317 && ifd.t317[0] === 2 && ifd.t33422 != null) delete ifd.t33422;
    window.UTIF.decodeImage(buf, ifd, ifds);
    const w = ifd.width, h = ifd.height, n = w*h; if (!(w > 0 && h > 0)) throw new Error('bad-tiff');
    const bps = ifd.t258 ? ifd.t258[0] : 1, spp = ifd.t277 ? ifd.t277[0] : (ifd.t258 ? ifd.t258.length : 1);
    const dataLE = ifd.isLE === undefined ? new DataView(buf).getUint16(0, false) !== 0x4D4D : (ifd.isLE || ifd.t33422 == null);
    let rgba, raw16 = null, ceil16 = 0, rawHiClip = true, rawLoClip = true;
    if (bps === 16 && (spp === 1 || spp === 2) && intp < 2 && ifd.data && ifd.data.length >= n * spp * 2) {
      const raw = ifd.data, rd = dataLE ? k => raw[2 * k] | (raw[2 * k + 1] << 8) : k => (raw[2 * k] << 8) | raw[2 * k + 1];
      const r16 = scaleGray16ToRgba(i => rd(i * spp), n, intp, ifd.t281 && ifd.t281[0]);
      if (spp === 2) for (let i = 0; i < n; i++) r16.rgba[i * 4 + 3] = Math.round(rd(i * 2 + 1) * 255 / 65535);
      rgba = r16.rgba; raw16 = r16.raw16; ceil16 = r16.ceil16; rawHiClip = r16.rawHiClip; rawLoClip = r16.rawLoClip;
    } else rgba = window.UTIF.toRGBA8(ifd);
    const c0 = document.createElement('canvas'); c0.width = w; c0.height = h; c0.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer, rgba.byteOffset, w*h*4), w, h), 0, 0);
    if (raw16) { c0._raw16 = raw16; c0._ceil16 = ceil16; }
    const c = toCanvas(c0, w, h, raw16, ceil16); c._rawHiClip = rawHiClip; c._rawLoClip = rawLoClip; return attachImage16(c);
  }
  const url = URL.createObjectURL(file);
  try { const img = await new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = url; }); return toCanvas(img, img.naturalWidth, img.naturalHeight); }
  finally { URL.revokeObjectURL(url); }
}
async function addGelFiles(files){
  keepRaw(files);
  let last = null; const bad = [], badLzw = [], badFmt = [];
  for (const f of files) {
    if (/\.(heic|heif|svg|dng|raw|cr2|nef)$/i.test(f.name) || /^image\/svg\b/i.test(f.type)) { badFmt.push(f.name); continue; }
    try { const c = await imageToCanvas(f); const g = makeGel(f.name.replace(/\.[^.]+$/, ''), c);
      const r = curRun(); if (gelTarget) g.runId = gelTarget; else if (r && !gels.some(x => x.runId === r.id)) g.runId = r.id;
      g.autoLv = true; processGel(g); autoContrast(g); processGel(g); if (opt.gelAutoCrop) g.autoCropped = !applyAutoCrop(g, true).err; gels.push(g); last = g; }
    catch (e) { if (e && e.lzwOffline) badLzw.push(f.name); else bad.push(f.name); }
  }
  gelTarget = null;
  if (last) {
    cur = last.id; renderList(); syncControls(); render();
    const msg = last.autoCropped ? `Gel added and cropped to ${last.nLanes} lanes. Select lane labels in the sidebar to set the count, then detect the ladder.` : 'Gel added. Trim it to the lanes, then mark the ladder.';
    if (!last.invert && gelRawMedian(last) < 64) {
      toast(msg, {label: 'Invert', fn: () => {
        last.invert = true; processGel(last); autoContrast(last); processGel(last);
        const r = applyAutoCrop(last);
        if (!r.err) { const cu = $('#g-cropUndo'); if (cu) cu.hidden = false; last.autoCropped = true; last.trimTouched = false; }
        syncControls(); render();
      }});
    } else toast(msg);
  }
  if (badLzw.length) toast(`Could not open LZW-compressed TIFF ${badLzw.join(', ')} while offline. Connect to the internet once or re-save as uncompressed TIFF or PNG.`);
  if (badFmt.length) toast(`Could not open ${badFmt.join(', ')} (a picture format this tool cannot open: export the gel as PNG, JPEG or TIFF).`);
  if (bad.length) { const pdfs = bad.filter(n => /\.pdf$/i.test(n)), rest = bad.filter(n => !/\.pdf$/i.test(n)); if (pdfs.length) toast(`Could not open ${pdfs.join(', ')} (${PDF_MSG}).`); if (rest.length) toast(`Could not open ${rest.join(', ')}. Try exporting the gel as PNG, JPEG or TIFF.`); }
}
/* processTrace sorts a trace whose X axis goes down; say so, and tell a wholly reversed export from one that resets, without changing the source rows */
function axisOrderDiag(parsed){
  const xc = parsed.xc ?? 0, yc = parsed.yc ?? 1, axis = parsed.cols[xc] || 'X axis', lines = []; let n = 0, desc = 0, prev = null;
  parsed.rows.forEach((r, i) => { const x = r[xc], y = r[yc]; if (x == null || y == null || !isFinite(x) || !isFinite(y)) return; n++; if (prev != null && x < prev) { desc++; if (parsed.retained && lines.length < 3) lines.push(parsed.retained.start + i); } prev = x; });
  if (!desc) return null;
  const all = desc === n - 1, tr = `${desc} descending transition${desc > 1 ? 's' : ''}`, at = lines.length ? ` (at line${lines.length > 1 ? 's' : ''} ${lines.join(', ')}${desc > lines.length ? ', …' : ''})` : '';
  return {axis, transitions: desc, points: n, descending: all, lines,
    summary: all ? `${axis} runs entirely in descending order; plotted series was sorted` : `${axis} has ${tr} (reset or discontinuous segments); plotted series was sorted`,
    msg: all ? `The selected X axis, ${axis}, decreases from each of its ${n} points to the next (${tr}): the export runs from high to low. The plotted series was sorted by ${axis} in ascending order; the source rows are kept as imported.`
      : `The selected X axis, ${axis}, goes down ${desc === 1 ? 'once' : desc + ' times'}${at} (${tr}), so the export has reset or discontinuous segments. The plotted series was sorted by ${axis} in ascending order, which joins the segments into one curve; the source rows are kept as imported. Check that the file holds a single acquisition before integrating or labelling peaks.`};
}
function satDiag(n, maxVal, unit){
  if (!(n > 0)) return null;
  const lv = isFinite(maxVal) ? `${fmtAuto(maxVal)}${unit ? ' ' + unit : ''}` : '';
  return {saturated: n, summary: `${n} detector-saturated point${n > 1 ? 's' : ''} clipped${lv ? ` at ${lv}` : ''}`,
    msg: `${n} detector-saturated data point${n > 1 ? 's' : ''}${lv ? ` (clipped at ${lv})` : ''} ${n > 1 ? 'were' : 'was'} retained at the clipped level so the peak stays unsplit; peak height and integrated area are lower bounds.`};
}
function dupXDiag(axis, dupX, dupDiff, reordered){
  if (!(dupDiff > 0 || (!reordered && dupX >= 2))) return null;
  return {dupX, summary: `${dupX} duplicate-${axis} row${dupX > 1 ? 's' : ''} collapsed`,
    msg: `${dupX} duplicate-${axis} timestamp row${dupX > 1 ? 's were' : ' was'} collapsed by averaging signal values at identical ${axis} positions.`};
}
function genericDiag(srcName, nm, parsed){
  const d = genericBlockDiag(srcName, nm, parsed), o = axisOrderDiag(parsed);
  const xc = parsed.xc ?? 0, yc = parsed.yc ?? 1, axis = (parsed.cols && parsed.cols[xc]) || 'X', yu = (((parsed.cols && parsed.cols[yc]) || '').match(/\(([^)]+)\)/) || [])[1] || '';
  const satN = parsed.satByCol ? (parsed.satByCol[yc] || 0) + (parsed.satByCol[xc] || 0) : (parsed.saturated || 0);
  const cl = parsed.dupX != null ? parsed : cleanXY((parsed.rows || []).map(r => r[xc]), (parsed.rows || []).map(r => r[yc]));
  const st = satDiag(satN, parsed.satMax, yu), dp = dupXDiag(axis, cl.dupX || 0, cl.dupDiff || 0, !!o);
  const parts = [d, o, st, dp].filter(Boolean);
  if (!parts.length) return null;
  const base = Object.assign({source: srcName, kind: 'generic'}, d || {});
  if (o) base.reordered = o;
  if (st) base.saturated = satN;
  if (dp) base.dupX = cl.dupX;
  base.summary = parts.map(p => p.summary).join('; ');
  base.msg = parts.map(p => p.msg).join(' ');
  return base;
}
function aktaDiag(srcName, ak){
  const yu = (ak.uvs && ak.uvs[0] && ak.uvs[0].yu) || 'mAU', axis = ak.xu || 'volume';
  const st = satDiag(ak.saturated || 0, ak.satMax, yu), dp = dupXDiag(axis, ak.dupX || 0, ak.dupDiff || 0, false);
  const parts = [st, dp].filter(Boolean);
  if (!parts.length) return null;
  return {source: srcName, kind: 'akta', saturated: ak.saturated || 0, dupX: ak.dupX || 0, summary: parts.map(p => p.summary).join('; '), msg: parts.map(p => p.msg).join(' ')};
}
function genericBlockDiag(srcName, nm, parsed){
  if (parsed.discarded && parsed.discarded.length) {
    const dsc = parsed.discarded, oCount = dsc.reduce((s, b) => s + b.count, 0);
    const oRanges = dsc.map(b => b.start === b.end ? `line ${b.start}` : `lines ${b.start}–${b.end}`).join(', ');
    const rRange = parsed.retained.start === parsed.retained.end ? `line ${parsed.retained.start}` : `lines ${parsed.retained.start}–${parsed.retained.end}`;
    const rCount = parsed.retained.count;
    return {
      source: srcName, kind: 'generic', retained: parsed.retained, omitted: dsc,
      retainedCount: rCount, retainedRange: [parsed.retained.start, parsed.retained.end],
      omittedCount: oCount, omittedRange: dsc.length === 1 ? [dsc[0].start, dsc[0].end] : undefined,
      discarded: dsc, skipped: parsed.skipped || 0,
      summary: `${oCount} row${oCount > 1 ? 's' : ''} omitted (secondary data block, ${oRanges})`,
      msg: `Kept data block of ${rCount} row${rCount > 1 ? 's' : ''} (${rRange}). Discarded substantial secondary block of ${oCount} row${oCount > 1 ? 's' : ''} (${oRanges}). Check whether this file contains multiple runs.`
    };
  }
  if (parsed.skipped) {
    return {
      source: srcName, kind: 'generic', skipped: parsed.skipped,
      summary: `${parsed.skipped} row${parsed.skipped > 1 ? 's' : ''} omitted (split by unreadable value)`,
      msg: `Left out ${parsed.skipped} row${parsed.skipped > 1 ? 's' : ''} of ${nm}: a row with an unreadable value splits the data, and only the longest unbroken block is kept. Check the file.`
    };
  }
  return null;
}
async function loadFastaFile(f){
  const text = decode(await f.arrayBuffer()), lines = text.split(/\r\n|\n|\r/);
  let hdr = '', recs = 0; const body = [];
  for (const L of lines) {
    if (/^\s*>/.test(L)) { recs++; if (recs === 1) hdr = L.replace(/^\s*>\s*/, '').trim(); continue; }
    if (recs <= 1) body.push(L);
  }
  const seq = cleanSeq(body.join('\n'));
  if (!seq) { toast(`Could not read a protein sequence from ${f.name}.`); return; }
  if (seq.length >= 24 && (seq.match(/[ACGTU]/g) || []).length / seq.length >= 0.9) {
    toast(`${f.name} looks like a nucleotide FASTA sequence (${seq.length} nt, >= 90% A/C/G/T/U). Load a protein FASTA (.faa/.fasta) or a GenBank plasmid (.gb) instead.`);
    return;
  }
  opt.protSeq = seq; opt.protSrc = '';
  const el = $('#protSeq'); if (el) el.value = seq;
  saveOpt(); renderList(); syncAllChargeWarnings(); syncControls(); renderProt(); render();
  const label = hdr ? hdr.split(/\s+/)[0] : '';
  toast(`Loaded protein sequence from ${f.name} (${seq.length} aa${label ? `, ${label}` : ''})${recs > 1 ? `. Read first of ${recs} FASTA records` : ''}.`);
}
async function isUnsupportedHomeFile(f){
  if (/\.(heic|heif|pdf|svg|dng|raw|cr2|nef|xlsx?|xlsm|ods|docx?)$/i.test(f.name)) return true;
  if (/\.res$/i.test(f.name)) {
    const head = new Uint8Array(await f.slice(0, 32).arrayBuffer());
    if (head.length >= 4 && head[0] === 0x11 && head[1] === 0x47 && head[2] === 0x11 && head[3] === 0x47) return true;
  }
  return false;
}
async function loadFiles(files){
  if (!files || !files.length) return;
  const proj = files.find(f => /\.json$/i.test(f.name));
  if (!proj && MODE === 'home') {
    const unsup = await Promise.all(files.map(isUnsupportedHomeFile));
    if (unsup.every(Boolean)) {
      const bad = files.map(f => /\.pdf$/i.test(f.name) ? `${f.name} (${PDF_MSG})` : /\.(heic|heif|svg|dng|raw|cr2|nef)$/i.test(f.name) ? `${f.name} (a picture format this tool cannot open: export the gel as PNG, JPEG or TIFF)`
        : /\.(xlsx?|xlsm|ods|docx?)$/i.test(f.name) ? `${f.name} (a spreadsheet or document: save the data as CSV or tab-separated text first)`
        : `${f.name} (a legacy UNICORN 3-5 binary result: export its curves as .asc or .csv from UNICORN Evaluation)`);
      toast(`Could not read ${bad.join(', ')}. Use an ÄKTA (UNICORN) export or a text file with time and signal columns.`);
      return;
    }
    enterQuickFromHome();
  }
  if (proj && MODE !== 'quick') { const prev = PROJ; let d = null; try { d = JSON.parse(await proj.text()); } catch (e) { toast(`Could not open ${proj.name}`); } if (d) await importAsProject(d, proj.name);
    if (!PROJ || PROJ === prev) return; files = files.filter(f => f !== proj); if (!files.length) return; }
  else if (proj) { try { await openProject(JSON.parse(await proj.text()), proj.name); } catch (e) { toast(`Could not open ${proj.name}`); return; } files = files.filter(f => f !== proj); if (!files.length) return; }
  keepRaw(files);
  const gbf = files.filter(f => /\.(gb|gbk|genbank|ape|dna)$/i.test(f.name)); for (const f of gbf) await loadGenBank(f); files = files.filter(f => !gbf.includes(f)); if (!files.length) return;
  const sf = files.filter(f => /\.(cif|mmcif|pdb|ent)$/i.test(f.name)); for (const f of sf) await loadStructFile(f); files = files.filter(f => !sf.includes(f)); if (!files.length) return;
  const faf = files.filter(f => /\.(fasta|fa|faa)$/i.test(f.name)); for (const f of faf) await loadFastaFile(f); files = files.filter(f => !faf.includes(f)); if (!files.length) return;
  const imgs = files.filter(isImage), data = files.filter(f => !isImage(f));
  const added = [], newRuns = [], bad = [], lost = [];
  let didAssay = false;
  const looksAssayTable = txt => {
    const rawL = String(txt || '').replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).filter(l => { const t = l.trim(); return t && !t.startsWith('#') && !t.startsWith('//'); });
    if (rawL.length < 2) return false;
    const dOf = l => (l.match(/\t/g) || []).length >= 1 ? '\t' : (l.match(/;/g) || []).length > (l.match(/,/g) || []).length ? ';' : (l.includes(',') ? ',' : 'ws');
    if (typeof parseAssayPlateGrid === 'function') { const pg = parseAssayPlateGrid(rawL, dOf, ''); if (pg && (pg.entries.length || pg.blanks.length)) return true; }
    const chromRe = /\b(?:r\.?\s*time|ret(?:ention)?\s*time|elution|mAU\b|uv\s*\d{3}|\d{3}\s*nm|cond(?:uctivity)?|mS\/cm|pressure|flow\s*rate|inject|intensity|detector)\b/i;
    for (let i = 0; i < Math.min(rawL.length - 1, 15); i++) {
      const l = rawL[i].trim(), d = dOf(l); if (d === 'ws') continue;
      const H = splitFields(l, d).map(clean); if (H.length < 2 || H.some(h => chromRe.test(h))) continue;
      const hasSub = H.some(h => /\b(?:substrate|\[\s*s\s*\])/i.test(h) || (/\(\s*[pnuµμm]?M\s*\)\s*$/.test(h) && !/\b(?:time|vol|buffer|ph|temp)\b/i.test(h)));
      const hasRate = H.some(h => /\b(?:rate|velocity|v0|initial\s*rate|activit(?:y|ies)|rep(?:licate)?\s*\d+)\b|(?:m?I?U\/mL|nkat\/mL|dA\/min|ΔA\/min|[uµ]M\/min)/i.test(h));
      if (hasSub && hasRate) return true;
      const hasStep = H.some(h => /^(?:step|stage|pool|fraction)\b/i.test(h));
      const hasAct = H.some(h => /\b(?:total\s*(?:u\b|units?|activit)|specific\s*activit|enzyme\s*activit|volumetric\s*activit|purification\s*\(?fold)\b|(?:I?U\/mg|m?I?U\/mL|nkat\/mL|dA\/min|ΔA\/min)/i.test(h));
      if (hasStep && hasAct) return true;
      if (/^(?:time|elapsed(?:\s*time)?)\s*(?:[\[(][^)\]]+[\])])?$/i.test(H[0]) && H.slice(1).filter(h => /^(?:\[\s*s\s*\]\s*=?\s*)?\d+(?:[.,]\d+)?\s*[pnuµμm]?M(?=$|[\s_.,;:/()\[\]-]|rep)/i.test(h)).length >= 2) return true;
    }
    if (PROJ && typeof curStep === 'string' && curStep.startsWith('assay:') && !rawL.slice(0, 10).some(l => chromRe.test(l))) {
      try { const own = parseAssayText(txt, ''); if (own && own.sure && own.entries.length >= 2) return true; } catch (_) {}
    }
    return false;
  };
  for (const f of data) {
    try {
      if (/\.pdf$/i.test(f.name)) { bad.push(`${f.name} (${PDF_MSG})`); continue; }
      if (/\.(heic|heif|svg|dng|raw|cr2|nef)$/i.test(f.name) || /^image\/svg\b/i.test(f.type)) { bad.push(`${f.name} (a picture format this tool cannot open: export the gel as PNG, JPEG or TIFF)`); continue; }
      if (/\.(xlsx?|xlsm|ods|docx?)$/i.test(f.name)) { bad.push(`${f.name} (a spreadsheet or document: save the data as CSV or tab-separated text first)`); continue; }
      if (/\.res$/i.test(f.name)) { const head = new Uint8Array(await f.slice(0, 32).arrayBuffer()); if (head.length >= 4 && head[0] === 0x11 && head[1] === 0x47 && head[2] === 0x11 && head[3] === 0x47) { bad.push(`${f.name} (a legacy UNICORN 3-5 binary result: export its curves as .asc or .csv from UNICORN Evaluation)`); continue; } }
      if (/\.zip$/i.test(f.name)) { if (typeof DecompressionStream === 'undefined') { bad.push(`${f.name} (this browser cannot unpack it, export the run as .csv from UNICORN)`); continue; }
        const ak = await isUnicornZip(f) ? await parseUnicornZip(await f.arrayBuffer(), f.name.replace(/\.[^.]+$/, '')) : null;
        if (ak && ak.bad) bad.push(`${f.name} (a UNICORN result archive, but ${ak.bad}: export the result from UNICORN again, or export its curves as .csv)`);
        else if (ak) {
          ak.source = f.name;
          if ((ak.lost && ak.lost.length) || ak.normNote) {
            const parts = [];
            if (ak.lost && ak.lost.length) { lost.push(`${ak.lost.join(', ')} in ${f.name}`); parts.push({s: `${ak.lost.length} unreadable curve${ak.lost.length > 1 ? 's' : ''} omitted (${ak.lost.join(', ')})`, m: `Curves with no readable data points were left out: ${ak.lost.join('; ')}. Export the result from UNICORN again to include them.`}); }
            if (ak.normNote) parts.push({s: ak.normNote, m: `${ak.normNote}. Beer-Lambert mass uses the nominal path length because UNICORN scaled the UV trace to it.`});
            setSourceDiag(f.name, {
              source: f.name,
              kind: 'unicorn',
              ...(ak.lost && ak.lost.length ? {lost: ak.lost.slice()} : null),
              ...(ak.normNote ? {normNote: ak.normNote, info: !(ak.lost && ak.lost.length)} : null),
              summary: parts.map(p => p.s).join('; '),
              msg: parts.map(p => p.m).join(' ')
            });
            delete ak.lost; delete ak.normNote;
          } else {
            clearSourceDiag(f.name);
          }
          newRuns.push(makeRun(ak));
        } else bad.push(`${f.name} (not a UNICORN result archive)`); continue; }
      const text = decode(await f.arrayBuffer()), nm = f.name.replace(/\.[^.]+$/, '');
      if (looksNanoDrop(text) || isNanoDropHead(text.split(/\r?\n/).filter(l => l.trim()))) {
        const nd = parseNanoDrop(text, f.name);
        if (!nd.length) { bad.push(`${f.name} (a NanoDrop file, but has no usable measurements: check that samples were recorded and exported)`); continue; }
        addNanoDrop(nd, f.name); continue;
      }
      const ak = parseAkta(text, nm);
      if (ak && ak.bad) { bad.push(`${f.name} (${ak.bad})`); continue; }
      if (ak) {
        const diag = aktaDiag(f.name, ak);
        if (diag) setSourceDiag(f.name, diag); else clearSourceDiag(f.name);
        delete ak.saturated; delete ak.satMax; delete ak.dupX; delete ak.dupDiff;
        ak.source = f.name;
        newRuns.push(makeRun(ak));
      } else if (typeof applyImportedAssayText === 'function' && looksAssayTable(text)) {
        if (applyImportedAssayText(text, f.name) !== false) didAssay = true;
        continue;
      } else {
        const parsed = parseText(text, f.name), tBase = parsed.name || nm;
        const diag = genericDiag(f.name, tBase, parsed);
        if (diag) setSourceDiag(f.name, diag); else clearSourceDiag(f.name);
        if (parsed.uvCols && parsed.uvCols.length > 1) {
          const wlCounts = {}; parsed.uvCols.forEach(u => { wlCounts[u.wl] = (wlCounts[u.wl] || 0) + 1; });
          parsed.uvCols.forEach((u, idx) => {
            const chLabel = wlCounts[u.wl] > 1 ? u.name : `${u.wl} nm`;
            added.push({name: `${tBase} (${chLabel})`, parsed: Object.assign({}, parsed, {yc: u.col, skipped: idx ? 0 : parsed.skipped, discarded: idx ? [] : parsed.discarded}), source: f.name});
          });
        } else {
          added.push({name: tBase, parsed, source: f.name});
        }
      }
    } catch (err) { bad.push(f.size === 0 ? `${f.name} (the file is empty)` : err.message === 'has no data points' ? `${f.name} (a chromatogram file, but has no data points: check that data was exported)` : `${f.name} (no columns of numbers found)`); }
  }
  if (didAssay && !added.length && !newRuns.length && !bad.length && !imgs.length) {
    if (!PROJ && activeAssayId) selectFig('assay:' + activeAssayId);
    return;
  }
  if ((added.length || newRuns.length) && traces.length && traces.every(t => t.ex)) { traces = []; opt.xmin = opt.xmax = opt.ymin = opt.ymax = ''; }
  /* a run already loaded (same file and points) is added again, but left out of the workflow until it is ticked in */
  const dup = newRuns.filter(n => runs.some(r => r.file === n.file && r.uvs && n.uvs && r.uvs[0].xs.length === n.uvs[0].xs.length)); dup.forEach(d => { d.inWf = false; });
  newRuns.sort((a,b) => (a.time ?? -Infinity) - (b.time ?? -Infinity)).forEach(r => { runs.push(r); if (isSec(r) && !r.integ.length) autoIntegrate(r); });
  addParsed(added, true);
  const steps = runs.filter(r => r.inWf);
  if (newRuns.length) cur = steps.length > 1 && !newRuns.every(isSec) ? 'workflow' : (newRuns.find(r => !r.isStd) || newRuns[0]).id;
  if (PROJ && newRuns.length) { const nr = newRuns.filter(r => r.inWf).pop() || newRuns[newRuns.length - 1]; curStep = 'run:' + nr.id; cur = nr.id; } else if (added.length) { cur = 'overlay'; if (PROJ) curStep = 'hplc'; }  /* a plain trace gets its own step (#1415): it used to be drawn while the timeline still showed the old step, and one click on any step hid it for good */
  renderList(); syncControls(); render();
  const n = added.length + newRuns.length, lostMsg = lost.length ? `. Curves with no readable data points were left out: ${lost.join('; ')}. Export the result from UNICORN again to include them.` : '';
  const sk = added.filter(a => a.parsed.skipped && (!a.parsed.discarded || !a.parsed.discarded.length)), skipMsg = sk.length ? `. Left out ${sk.map(a => `${a.parsed.skipped} row${a.parsed.skipped > 1 ? 's' : ''} of ${a.name}`).join(', ')}: a row with an unreadable value splits the data, and only the longest unbroken block is kept. Check the file.` : '';
  const dsc = added.filter(a => a.parsed.discarded && a.parsed.discarded.length);
  const dscMsg = dsc.length ? `. Discarded secondary data block in ${dsc.map(a => `${a.name} (${a.parsed.discarded.reduce((s,b)=>s+b.count,0)} rows)`).join(', ')}. Check the file.` : '';
  if (bad.length) toast(`Could not read ${bad.join(', ')}. Use an ÄKTA (UNICORN) export or a text file with time and signal columns${(lostMsg + skipMsg + dscMsg) || '.'}`);
    else if (n) {
    let msg = '';
    if (n === 1 && !dup.length) {
      if (newRuns.length === 1) {
        const u = newRuns[0].uvs[0];
        if (u) {
          const rng = parseFloat(Math.abs(u.xs[u.xs.length - 1] - u.xs[0]).toPrecision(3));
          msg = ` (${u.name}${u.yu ? `, ${u.yu}` : ''} over ${rng} ${newRuns[0].xu || ''})`;
        }
      } else if (added.length === 1) {
        const tr = added[0].parsed;
        if (tr && tr.cols && tr.rows && tr.rows.length) {
          const mx = (tr.cols[tr.xc] || '').match(/\(([^)]+)\)/), my = (tr.cols[tr.yc] || '').match(/\(([^)]+)\)/);
          const xu = mx ? mx[1] : '', yu = my ? my[1] : '';
          const name = (tr.cols[tr.yc] || '').replace(/\s*\([^)]+\)$/, '');
          const rng = parseFloat(Math.abs(tr.rows[tr.rows.length - 1][tr.xc] - tr.rows[0][tr.xc]).toPrecision(3));
          msg = ` (${name}${yu ? `, ${yu}` : ''} over ${rng}${xu ? ` ${xu}` : ''})`;
        }
      }
    }
    toast((dup.length ? `${dup.map(d => d.file).join(', ')} is already loaded. Added again, but left out of the workflow` : newRuns.length ? `Loaded ${newRuns.length} ÄKTA run${newRuns.length > 1 ? 's' : ''}${added.length ? ` and ${added.length} trace${added.length > 1 ? 's' : ''}` : ''}${msg}` : `Loaded ${n} trace${n > 1 ? 's' : ''}${msg}`) + (newRuns.length && runs.length > newRuns.length ? `. ${runs.length} runs loaded in all` : '') + lostMsg + skipMsg + dscMsg);
  }
  if (imgs.length) addGelFiles(imgs);
}
function addParsed(added, quiet){
  if (!added.length) return;
  if (traces.length && traces.every(t => t.ex)) { traces = []; opt.xmin = opt.xmax = opt.ymin = opt.ymax = ''; }
  added.forEach(a => { const t = makeTrace(a.name, a.parsed); if (a.source) t.source = a.source; traces.push(t); detectPeaks(t); });
  if (opt.palette === 'blues' || opt.palette === 'warm') applyPalette();
  if (!quiet) { cur = 'overlay'; renderList(); syncControls(); render(); }
}
$('#pick').addEventListener('click', () => $('#file').click());
$('#pickGel').addEventListener('click', () => $('#gelFile').click());
$('#file').addEventListener('change', e => { loadFiles([...e.target.files]); e.target.value = ''; });
$('#gelFile').addEventListener('change', e => { addGelFiles([...e.target.files]); e.target.value = ''; });
const drop = $('#drop');
let dragN = 0;
const inOverlay = e => MODE === 'instrument' || MODE === 'trainer' || MODE === 'tutorial' || !!(e && e.target && e.target.closest && e.target.closest('#instrument, #trainer, #tutorial'));
document.addEventListener('dragenter', e => { e.preventDefault(); if (inOverlay(e)) return; dragN++; drop.classList.add('over'); });
document.addEventListener('dragover', e => { e.preventDefault(); if (inOverlay(e)) return; });
document.addEventListener('dragleave', e => { e.preventDefault(); if (inOverlay(e)) return; if (--dragN <= 0 || e.relatedTarget === null) { dragN = 0; drop.classList.remove('over'); } });
document.addEventListener('drop', e => { e.preventDefault(); if (inOverlay(e)) return; dragN = 0; });
document.addEventListener('drop', e => { e.preventDefault(); if (inOverlay(e)) return; drop.classList.remove('over'); if (e.dataTransfer && e.dataTransfer.files.length) loadFiles([...e.dataTransfer.files]); });
let pasteN = 1;
$('#pasteAdd').addEventListener('click', () => {
  const txt = $('#pasteText').value; if (!txt.trim()) { toast('Paste two or more columns first'); return; }
  try {
    const baseNm = 'Pasted trace ' + (pasteN++), parsed = parseText(txt), nm = parsed.name || baseNm;
    const diag = genericDiag(nm, nm, parsed);
    if (diag) setSourceDiag(nm, diag);
    addParsed([{name: nm, parsed, source: nm}]);
    $('#pasteText').value = '';
  }
  catch (e) { toast('Could not find two numeric columns in the pasted text'); }
});

