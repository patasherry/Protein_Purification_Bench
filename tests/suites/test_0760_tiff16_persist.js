// quick: ^projects: everything in one JSON file$
const zlib = require('zlib');
const {open, H, suite, src, fs, path, RES} = require('../lib/harness');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const tb = Buffer.from(type, 'ascii');
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  tb.copy(out, 4);
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([tb, data])), 8 + data.length);
  return out;
}

function buildPng8Gray(w, h, pxFn) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 0; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(h * (1 + w));
  for (let y = 0; y < h; y++) {
    const ro = y * (1 + w);
    raw[ro] = 0;
    for (let x = 0; x < w; x++) raw[ro + 1 + x] = Math.max(0, Math.min(255, pxFn(x, y) | 0));
  }
  return Buffer.concat([sig, pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw)), pngChunk('IEND', Buffer.alloc(0))]);
}

function buildTiff16LE(w, h, pxFn) {
  const nTags = 8, ifdOff = 8, dataOff = ifdOff + 2 + nTags * 12 + 4, payBytes = w * h * 2;
  const buf = Buffer.alloc(dataOff + payBytes);
  const rawLE = Buffer.alloc(payBytes);
  buf.write('II', 0, 'ascii');
  buf.writeUInt16LE(42, 2);
  buf.writeUInt32LE(ifdOff, 4);
  buf.writeUInt16LE(nTags, ifdOff);
  const tags = [
    [256, 4, 1, w],
    [257, 4, 1, h],
    [258, 3, 1, 16],
    [259, 3, 1, 1],
    [262, 3, 1, 1],
    [273, 4, 1, dataOff],
    [277, 3, 1, 1],
    [279, 4, 1, payBytes]
  ];
  tags.forEach(([tag, tp, cnt, val], i) => {
    const o = ifdOff + 2 + i * 12;
    buf.writeUInt16LE(tag, o);
    buf.writeUInt16LE(tp, o + 2);
    buf.writeUInt32LE(cnt, o + 4);
    if (tp === 3) buf.writeUInt16LE(val, o + 8);
    else buf.writeUInt32LE(val, o + 8);
  });
  buf.writeUInt32LE(0, ifdOff + 2 + nTags * 12);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = Math.max(0, Math.min(65535, pxFn(x, y) | 0));
      const off = (y * w + x) * 2;
      rawLE.writeUInt16LE(v, off);
      buf.writeUInt16LE(v, dataOff + off);
    }
  }
  return {tiffBuf: buf, rawLE};
}

async function setControl(p, sel, val) {
  await p.evaluate(([s, v]) => {
    const el = document.querySelector(s);
    if (!el) return;
    if (el.type === 'checkbox') el.checked = !!v;
    else el.value = String(v);
    el.dispatchEvent(new Event('input', {bubbles: true}));
    el.dispatchEvent(new Event('change', {bubbles: true}));
  }, [sel, val]);
  await p.waitForTimeout(200);
}

async function exportProjectJson(p) {
  const [dl] = await Promise.all([
    p.waitForEvent('download', {timeout: 15000}),
    p.click('#projSave')
  ]);
  const fp = path.join(RES, `tiff16-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.json`);
  await dl.saveAs(fp);
  return {fp, json: JSON.parse(fs.readFileSync(fp, 'utf8'))};
}

async function ensureGelOpen(p) {
  const vis = await p.locator('#bandPanel:not([hidden]) #bandTable tbody tr').count();
  if (!vis) {
    const chip = p.locator('#ssGels [data-gelopen]').first();
    if (await chip.isVisible().catch(() => false)) {
      await chip.click();
    }
  }
  await p.waitForSelector('#bandPanel:not([hidden]) #bandTable tbody tr', {timeout: 10000});
}

function verifyImage16Payload(b64, w, h, expectedRawLE, probes) {
  if (typeof b64 !== 'string' || !b64.length) return {ok: false, detail: `missing image16 (${typeof b64})`};
  let inf;
  try {
    inf = zlib.inflateSync(Buffer.from(b64, 'base64'));
  } catch (e) {
    return {ok: false, detail: `inflate failed: ${e.message}`};
  }
  const wantLen = 12 + w * h * 2;
  if (inf.length !== wantLen) return {ok: false, detail: `byteLength ${inf.length} !== ${wantLen}`};
  const gw = inf.readUInt32LE(0), gh = inf.readUInt32LE(4), gc = inf.readUInt32LE(8);
  if (gw !== w || gh !== h || gc !== 65535) {
    return {ok: false, detail: `header (${gw}, ${gh}, ${gc}) !== (${w}, ${h}, 65535)`};
  }
  for (const [x, y, want] of probes) {
    const got = inf.readUInt16LE(12 + (y * w + x) * 2);
    if (got !== want) return {ok: false, detail: `pixel(${x},${y})=${got} !== ${want}`};
  }
  if (!inf.subarray(12).equals(expectedRawLE)) {
    return {ok: false, detail: '16-bit sample plane differs from uploaded TIFF'};
  }
  return {ok: true, detail: `len=${inf.length} ceil=${gc}`};
}

(async () => {
  const T = suite('test_0760_tiff16_persist');
  const W = 64, H_PX = 64;
  const PROBES = [
    [3, 2, 1234],
    [31, 2, 34567],
    [60, 2, 60123]
  ];
  const probeMap = new Map(PROBES.map(([x, y, v]) => [`${x},${y}`, v]));
  const gelPx16 = (x, y) => {
    const hit = probeMap.get(`${x},${y}`);
    if (hit !== undefined) return hit;
    const lane = Math.min(2, Math.floor((x * 3) / W));
    const lc = (lane + 0.5) * (W / 3);
    const wx = Math.exp(-0.5 * Math.pow((x - lc) / 5.5, 6));
    const bands = lane === 0
      ? [[14, 42000, 2.2], [28, 44000, 2.2], [42, 43000, 2.2], [54, 45000, 2.2]]
      : [[22, 48000, 2.8], [46, 21000, 2.8]];
    const dark = bands.reduce((s, [mu, amp, sig]) => s + amp * Math.exp(-0.5 * Math.pow((y - mu) / sig, 2)), 0) * wx;
    return Math.max(0, Math.min(65535, Math.round(65535 - dark)));
  };
  const {tiffBuf, rawLE} = buildTiff16LE(W, H_PX, gelPx16);
  const png8Buf = buildPng8Gray(W, H_PX, (x, y) => Math.round(gelPx16(x, y) * 255 / 65535));

  await T.t('tiff16-export-import-idb-and-prep-switch', async () => {
    const tmpFiles = [];
    const s1 = await open(), p1 = s1.p, h1 = H(p1);
    let exportedPath = '', bandTextBefore = '';
    try {
      await h1.newProject('TIFF16 Step2 Project');
      await setControl(p1, '#o-gelAutoCrop', false);
      await h1.addRun(src('his'));
      await p1.setInputFiles('#gelFile', {name: 'gel16_synth.tif', mimeType: 'image/tiff', buffer: tiffBuf});
      await ensureGelOpen(p1);
      await setControl(p1, '#g-invert', false);
      await setControl(p1, '#g-n', 3);
      await setControl(p1, '#g-labels', 'M, A, B');
      await p1.waitForFunction(() => document.querySelectorAll('#bandTable .bchip').length >= 2, null, {timeout: 10000});
      bandTextBefore = await p1.$eval('#bandTable', el => el.innerText.trim());
      T.check('tiff16.bandtable-has-bands', bandTextBefore.length > 0 && /\d+%/.test(bandTextBefore), bandTextBefore.slice(0, 160));

      const exp1 = await exportProjectJson(p1);
      exportedPath = exp1.fp;
      tmpFiles.push(exp1.fp);
      const g0 = exp1.json && exp1.json.gels && exp1.json.gels[0];
      T.check(
        'tiff16.export-has-image16',
        !!(g0 && typeof g0.image16 === 'string' && g0.image16.length > 0 && g0.image16Id === undefined),
        JSON.stringify(g0 ? {has16: typeof g0.image16, len: (g0.image16 || '').length, id16: g0.image16Id} : null)
      );
      const v1 = verifyImage16Payload(g0 && g0.image16, W, H_PX, rawLE, PROBES);
      T.check('tiff16.export-header-and-pixels', v1.ok, v1.detail);
      T.check('tiff16.page1-no-errors', !s1.errs.length, s1.errs.join(' | '));
    } finally {
      await s1.close();
    }

    const s2 = await open(), p2 = s2.p, h2 = H(p2);
    try {
      await p2.setInputFiles('#projFile', exportedPath);
      await p2.waitForFunction(() => {
        const el = document.querySelector('#saveState');
        return document.body.classList.contains('proj') && !!(el && /Saved in this browser/.test(el.textContent || ''));
      }, null, {timeout: 15000});
      await ensureGelOpen(p2);
      const bandTextImported = await p2.$eval('#bandTable', el => el.innerText.trim());
      T.check('tiff16.import-preserves-bandtable', bandTextImported === bandTextBefore, `len ${bandTextImported.length} vs ${bandTextBefore.length}`);

      await p2.reload();
      const card = p2.locator('#projList [data-pid]').first();
      await card.waitFor({state: 'visible', timeout: 10000});
      await card.click();
      await p2.waitForFunction(() => {
        const el = document.querySelector('#saveState');
        return document.body.classList.contains('proj') && !!(el && /Saved in this browser/.test(el.textContent || ''));
      }, null, {timeout: 15000});
      await ensureGelOpen(p2);
      const bandTextReloaded = await p2.$eval('#bandTable', el => el.innerText.trim());
      const exp2 = await exportProjectJson(p2);
      tmpFiles.push(exp2.fp);
      const g2 = exp2.json && exp2.json.gels && exp2.json.gels[0];
      const v2 = verifyImage16Payload(g2 && g2.image16, W, H_PX, rawLE, PROBES);
      T.check(
        'tiff16.idb-reload-reexport-exact',
        v2.ok && bandTextReloaded === bandTextBefore && g2.image16Id === undefined,
        `${v2.detail} | bandsMatch=${bandTextReloaded === bandTextBefore}`
      );

      // Multi-preparation switch + reload round-trip
      await p2.click('#openDirBtn');
      await p2.locator('#projExplorerModal').waitFor({state: 'visible', timeout: 5000});
      await p2.click('#dirNewPrep');
      await p2.locator('#dirPromptInput').waitFor({state: 'visible', timeout: 5000});
      await p2.fill('#dirPromptInput', 'Prep 002');
      await p2.click('#dirPromptConfirm');
      await p2.locator('#dirContent [data-dir-name="Prep 002"]').waitFor({state: 'visible', timeout: 5000});
      await p2.click('#projExplorerClose');
      await p2.locator('#projExplorerModal').waitFor({state: 'hidden', timeout: 5000});

      const switcher = p2.locator('#projDirCrumbs .crumb-prep-sel');
      await switcher.waitFor({state: 'visible', timeout: 5000});
      const opts = await p2.$$eval('#projDirCrumbs .crumb-prep-sel option', os => os.map(o => ({v: o.value, t: o.textContent.trim()})));
      const prep1Opt = opts.find(o => o.t !== 'Prep 002'), prep2Opt = opts.find(o => o.t === 'Prep 002');
      await p2.evaluate(() => { const el = document.querySelector('#saveState'); if (el) el.textContent = ''; });
      await switcher.selectOption(prep2Opt.v);
      await p2.waitForFunction(() => {
        const el = document.querySelector('#saveState');
        return !!(el && /Saved in this browser/.test(el.textContent || ''));
      }, null, {timeout: 15000});

      await p2.reload();
      const card2 = p2.locator('#projList [data-pid]').first();
      await card2.waitFor({state: 'visible', timeout: 10000});
      await card2.click();
      await p2.waitForFunction(() => {
        const el = document.querySelector('#saveState');
        return document.body.classList.contains('proj') && !!(el && /Saved in this browser/.test(el.textContent || ''));
      }, null, {timeout: 15000});

      await p2.evaluate(() => { const el = document.querySelector('#saveState'); if (el) el.textContent = ''; });
      await p2.locator('#projDirCrumbs .crumb-prep-sel').selectOption(prep1Opt.v);
      await p2.waitForFunction(() => {
        const el = document.querySelector('#saveState');
        return !!(el && /Saved in this browser/.test(el.textContent || ''));
      }, null, {timeout: 15000});
      const exp3 = await exportProjectJson(p2);
      tmpFiles.push(exp3.fp);
      const g3 = exp3.json && exp3.json.gels && exp3.json.gels[0];
      const v3 = verifyImage16Payload(g3 && g3.image16, W, H_PX, rawLE, PROBES);
      T.check('tiff16.prep-switch-reload-preserves-image16', v3.ok && g3.image16Id === undefined, v3.detail);
      T.check('tiff16.page2-no-errors', !s2.errs.length, s2.errs.join(' | '));
    } finally {
      for (const f of tmpFiles) { try { fs.unlinkSync(f); } catch (_) {} }
      await s2.close();
    }
  });

  await T.t('cloud-roundtrip-png8-and-corrupt-image16', async () => {
    const tmpFiles = [];
    const sc = await open({cloud: true}), pc = sc.p, hc = H(pc);
    let validExportJson = null, bandTextRef = '';
    try {
      await hc.newProject('Cloud TIFF16');
      await pc.waitForFunction(() => {
        const el = document.querySelector('#saveState');
        return !!(el && el.textContent.trim() === 'Saved');
      }, null, {timeout: 15000});
      await setControl(pc, '#o-gelAutoCrop', false);
      await hc.addRun(src('his'));
      await pc.evaluate(() => { const el = document.querySelector('#saveState'); if (el) el.textContent = ''; });
      await pc.setInputFiles('#gelFile', {name: 'cloud_gel16.tif', mimeType: 'image/tiff', buffer: tiffBuf});
      await ensureGelOpen(pc);
      await setControl(pc, '#g-invert', false);
      await setControl(pc, '#g-n', 3);
      await setControl(pc, '#g-labels', 'M, A, B');
      await pc.waitForFunction(() => {
        const el = document.querySelector('#saveState');
        return !!(el && el.textContent.trim() === 'Saved');
      }, null, {timeout: 15000});
      bandTextRef = await pc.$eval('#bandTable', el => el.innerText.trim());

      await pc.reload();
      const card = pc.locator('#projList [data-pid]').first();
      await card.waitFor({state: 'visible', timeout: 10000});
      await card.click();
      await pc.waitForFunction(() => {
        const el = document.querySelector('#saveState');
        return document.body.classList.contains('proj') && !!(el && el.textContent.trim() === 'Saved');
      }, null, {timeout: 15000});
      const cExp = await exportProjectJson(pc);
      tmpFiles.push(cExp.fp);
      validExportJson = cExp.json;
      const cg = cExp.json && cExp.json.gels && cExp.json.gels[0];
      const cv = verifyImage16Payload(cg && cg.image16, W, H_PX, rawLE, PROBES);
      T.check('tiff16.cloud-reload-reexport-exact', cv.ok && cg.image16Id === undefined, cv.detail);
      T.check('tiff16.cloud-no-errors', !sc.errs.length, sc.errs.join(' | '));
    } finally {
      await sc.close();
    }

    const s3 = await open(), p3 = s3.p, h3 = H(p3);
    try {
      await h3.newProject('PNG8 No Image16');
      await setControl(p3, '#o-gelAutoCrop', false);
      await h3.addRun(src('his'));
      await p3.setInputFiles('#gelFile', {name: 'gel8_synth.png', mimeType: 'image/png', buffer: png8Buf});
      await ensureGelOpen(p3);
      const pngExp = await exportProjectJson(p3);
      tmpFiles.push(pngExp.fp);
      const pg0 = pngExp.json && pngExp.json.gels && pngExp.json.gels[0];
      T.check(
        'tiff16.png8-omits-image16',
        !!(pg0 && typeof pg0.image === 'string' && pg0.image.startsWith('data:image/png') && pg0.image16 === undefined && pg0.image16Id === undefined),
        JSON.stringify(pg0 ? {hasImg: !!pg0.image, image16: pg0.image16, image16Id: pg0.image16Id} : null)
      );

      const corrupt = JSON.parse(JSON.stringify(validExportJson || pngExp.json));
      corrupt.name = 'Corrupt Image16 Fallback';
      corrupt.gels[0].image16 = 'not-valid-deflate';
      const corruptPath = path.join(RES, `corrupt-tiff16-${process.pid}-${Date.now()}.json`);
      fs.writeFileSync(corruptPath, JSON.stringify(corrupt), 'utf8');
      tmpFiles.push(corruptPath);

      await p3.setInputFiles('#projFile', corruptPath);
      await p3.waitForFunction(() => {
        const el = document.querySelector('#projName');
        return document.body.classList.contains('proj') && el && el.value === 'Corrupt Image16 Fallback';
      }, null, {timeout: 15000});
      await ensureGelOpen(p3);
      const bandTextFallback = await p3.$eval('#bandTable', el => el.innerText.trim());
      const fbExp = await exportProjectJson(p3);
      tmpFiles.push(fbExp.fp);
      const fbg0 = fbExp.json && fbExp.json.gels && fbExp.json.gels[0];
      T.check(
        'tiff16.corrupt-image16-falls-back-to-8bit',
        bandTextFallback.length > 0 && (!bandTextRef || bandTextFallback === bandTextRef) && !!(fbg0 && fbg0.image16 === undefined) && !s3.errs.length,
        `errs=${JSON.stringify(s3.errs)} image16=${fbg0 && fbg0.image16}`
      );
    } finally {
      for (const f of tmpFiles) { try { fs.unlinkSync(f); } catch (_) {} }
      await s3.close();
    }
  });

  T.done();
})();
