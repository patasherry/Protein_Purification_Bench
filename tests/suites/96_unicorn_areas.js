// 96 UNICORN areas (#2197): a UNICORN result archive with its own peak table shows UNICORN's areas beside the app's, and marks one that is 20% off. Without a
// peak table nothing is shown. Built from the synthetic archive in tests/data, whose peak table is empty. The field names follow allotropy's reader. UI and DOM only.
const {open, H, suite, src} = require('../lib/harness'); const fs = require('fs'), path = require('path');
const ZIP = path.join(__dirname, '..', 'data', 'chrom', 'sec_Sup6_basic_unicorn7.zip');
/* the archive with Chrom.1.Xml changed. Its entries are stored, so the XML is swapped in place; the app reads the local headers */
function edited(f){ const b = fs.readFileSync(ZIP); let i = 0; while (b.readUInt32LE(i) === 0x04034b50) { const nl = b.readUInt16LE(i + 26), xl = b.readUInt16LE(i + 28), name = b.toString('utf8', i + 30, i + 30 + nl), at = i + 30 + nl, d0 = at + xl; let cs = b.readUInt32LE(i + 18), z = -1;
    for (let k = at; k + 4 <= d0; k += 4 + b.readUInt16LE(k + 2)) if (b.readUInt16LE(k) === 1) z = k + 4; if (cs === 0xffffffff) cs = Number(b.readBigUInt64LE(z + 8));
    if (name === 'Chrom.1.Xml') { const x = Buffer.from(f(b.toString('utf8', d0, d0 + cs))), h = Buffer.from(b.subarray(i, d0)); if (z >= 0 && h.readUInt32LE(18) === 0xffffffff) { h.writeBigUInt64LE(BigInt(x.length), z - i); h.writeBigUInt64LE(BigInt(x.length), z - i + 8); } else { h.writeUInt32LE(x.length, 18); h.writeUInt32LE(x.length, 22); } return Buffer.concat([b.subarray(0, i), h, x, b.subarray(d0 + cs)]); }
    i = d0 + cs; } throw new Error('no Chrom.1.Xml'); }
const peak = (n, a, b, x, area) => `<Peak><Name>${n}</Name><StartPeakRetention>${a}</StartPeakRetention><EndPeakRetention>${b}</EndPeakRetention><MaxPeakRetention>${x}</MaxPeakRetention><Height>1</Height><Area>${area}</Area></Peak>`;
(async () => { const T = suite('96_unicorn_areas');
  const load = async (f, act) => { const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(15000); try { await h.newProject('UC'); await h.addRun({name: 'sec_run.zip', mimeType: 'application/zip', buffer: edited(f)}); await h.wait(1500);
    const uc = await p.$$eval('#ucTable tr', rs => rs.map(r => [...r.cells].map(c => ({t: c.textContent.trim(), w: c.classList.contains('warnc')})))).catch(() => []); return {uc, shown: await p.$eval('#ucCheck', e => !e.hidden).catch(() => false), x: act ? await act(p, h) : null, errs: errs.slice()}; } finally { await close(); } };
  let reg = null;
  await T.t('none', async () => { const r = await load(x => x, async (p, h) => { await p.evaluate(() => { const s = document.querySelector('#o-intMethod'); s.value = 'trap'; s.dispatchEvent(new Event('input', {bubbles: true})); s.dispatchEvent(new Event('change', {bubbles: true})); document.querySelector('#intAuto').click(); }); await h.wait(900);
      return p.$$eval('#intTable tr', rs => { const hd = [...rs[0].cells].map(c => c.textContent), ia = hd.findIndex(t => /^Area/.test(t)); return rs.filter(q => /^P\d/.test(q.cells[0].textContent.trim())).map(q => ({a: +q.cells[1].querySelector('input').value, b: +q.cells[2].querySelector('input').value, x: parseFloat(q.cells[3].textContent), area: parseFloat(q.cells[ia].textContent.replace(/,/g, ''))})); }); });
    reg = (r.x || []).filter(q => q.area > 0).sort((p, q) => q.area - p.area)[0]; T.check('no_peak_table_shows_nothing', !r.shown && !!reg && !r.errs.length, JSON.stringify({shown: r.shown, reg, errs: r.errs})); });
  /* the region found above, as UNICORN would record it: once counted from the injection and once from the start of the method */
  const inj = +(/EventType="Injection"[\s\S]*?<EventVolume>([\d.]+)/.exec(fs.readFileSync(ZIP).toString('latin1')) || [])[1];
  for (const [id, d] of [['from_injection', 0], ['from_method_start', inj]]) await T.t(id, async () => { const r = await load(x => x.replace('<PeakTables />', `<PeakTables><PeakTable><DataCurve><CurveNumber>1</CurveNumber></DataCurve><PeakUnit><HeightUnit>mAU</HeightUnit></PeakUnit><Peaks>${peak('A', reg.a + d, reg.b + d, reg.x + d, reg.area)}${peak('B', reg.a + d, reg.b + d, reg.x + d, reg.area*1.25)}</Peaks></PeakTable></PeakTables>`));
    const [, A, B] = r.uc, S = JSON.stringify(r); T.check(id + '/agrees_unmarked', !!A && A[0].t === 'A' && Math.abs(parseFloat(A[5].t.replace('−', '-'))) < 3 && !A[5].w, S); T.check(id + '/differs_marked', !!B && B[5].w && Math.abs(parseFloat(B[5].t.replace('−', '-')) + 20) < 3, S); T.check(id + '/no_page_errors', !r.errs.length, r.errs.join(' | ')); });
  T.done();
})();
