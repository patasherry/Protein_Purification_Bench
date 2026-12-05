// 2072 small ÄKTA items: a UNICORN CSV whose only UV curve is "UV@01,SHFT" loads as an ÄKTA run (not an HPLC overlay); a column name logged
// with underscores is written with spaces in Methods; "SEC calibration & sizing…" shows the standards controls (#2072). Synthetic UNICORN CSVs.
const {open, H, suite} = require('../lib/harness');
(async () => {
  const T = suite('2072_akta_small');
  const {p, errs, close} = await open(), h = H(p); p.setDefaultTimeout(10000); p.on('dialog', d => d.accept());
  try {
    const L = ['Chrom.1,,Chrom.1,', '"UV@01,SHFT",,Fraction,', 'ml,mAU,ml,Fraction'];
    for (let i = 0; i <= 300; i++) { const x = i*0.1; L.push(`${x.toFixed(2)},${(150*Math.exp(-0.5*((x - 12)/0.8)**2)).toFixed(3)},${i % 20 === 0 && i < 280 ? x.toFixed(2) : ''},${i % 20 === 0 && i < 280 ? 'A' + (i/20 + 1) : ''}`); }
    await h.newProject('UV at SHFT'); await p.locator('#toast').evaluate(e => e.replaceChildren()).catch(() => {});
    await h.addRun({name: 'akta_uv_shft.csv', mimeType: 'text/csv', buffer: Buffer.from(L.join('\r\n'))});
    const runs = (await h.timeline()).filter(x => /^run:/.test(x.k));
    T.check('uv-shft.loads-as-run', runs.length === 1, JSON.stringify({runs, toasts: await h.toasts()}));
    /* SEC run whose logbook names the column with underscores */
    const S = ['Chrom.1,,Chrom.1,', 'UV 1_280,,Run Log,', 'ml,mAU,ml,Logbook', '0.00,0.000,0.00,Method: sec_run', '0.05,0.000,0.00,"Base CV, Vc=121.000 {ml}, HiLoad_16/60_Superdex_200_prep_grade"'];
    for (let i = 2; i <= 2400; i++) { const x = i*0.05; S.push(`${x.toFixed(2)},${(80*Math.exp(-0.5*((x - 70)/2)**2)).toFixed(3)},,`); }
    await h.addRun({name: 'sec_Superdex_logged.csv', mimeType: 'text/csv', buffer: Buffer.from(S.join('\r\n'))}); await h.wait(400);
    await h.step('figure'); await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; }); await h.wait(400);
    const m = await h.methods();
    T.check('column-name.no-underscores', /HiLoad 16\/60 Superdex 200 prep grade/.test(m) && !/HiLoad_16/.test(m), (m.match(/[^.]*HiLoad[^.]*/) || ['(no HiLoad in Methods)'])[0]);
    const sec = (await h.timeline()).filter(x => /^run:/.test(x.k)).pop(); await h.step(sec.k); await h.wait(300);
    const btn = p.locator('.trace.run.sel [data-open-sec]').first();
    if (await btn.count()) { await btn.click(); await h.wait(500); }
    const vis = await p.evaluate(() => { const el = document.getElementById('sec-addStd'); return !!el && el.getClientRects().length > 0; });
    T.check('sec-button.shows-standards', vis, `sec-addStd visible: ${vis}, button: ${await btn.count()}`);
  } finally { T.check('no page errors', !errs.length, errs.join(' | ')); await close(); }
  T.done();
})();
