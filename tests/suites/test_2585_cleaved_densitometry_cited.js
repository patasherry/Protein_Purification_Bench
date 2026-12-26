// quick: ^run conditions: column, buffers, flow, temperature, gradient, load, fractions$
// #2585: Methods text must cite gel densitometry (Gassmann et al.) whenever lanePurity(g, ln).cleaved is reported in
// #bandTable and the band CSV, even when lane purity is null and prep.cleave is false, while still omitting the citation
// on an unquantified gel with neither purity nor cleavage percentage. Synthetic gels throughout. UI and DOM only.
const {open, H, suite} = require('../lib/harness');

/* Ladder marks at y = 0.2 (100 kDa) and y = 0.8 (10 kDa); sample lanes have resolved bands at ~60.0 kDa (y = 120/360)
   and ~34.1 kDa (y = 173/360), matching a 34 kDa target with a 26 kDa GST tag preset (34 + 26 = 60 kDa). */
const GEL = p => p.evaluate(() => {
  const c = document.createElement('canvas'); c.width = 300; c.height = 360;
  const x = c.getContext('2d'), im = x.createImageData(300, 360);
  for (let y = 0; y < 360; y++) for (let col = 0; col < 300; col++) {
    const ln = Math.floor(col / 100), w = Math.exp(-0.5 * ((Math.abs(col % 100 - 50)) / 24) ** 8);
    const bs = ln === 0 ? [[72, 60], [144, 65], [216, 65], [288, 70]] : [[120, 110], [173, 75]];
    const d = bs.reduce((s, [mu, hh]) => s + hh * Math.exp(-0.5 * ((y - mu) / 5) ** 2), 0) * w;
    const v = Math.round(235 - d), j = 4 * (300 * y + col);
    im.data[j] = im.data[j + 1] = im.data[j + 2] = v; im.data[j + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return c.toDataURL('image/png');
});

const loadProject = async (p, d) => {
  await p.setInputFiles('#projFile', {
    name: 'synthetic_cleave_gel_project.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(d))
  });
  await p.waitForTimeout(500);
};

const gelOf = (image, x) => Object.assign({
  id: 'g1', name: 'synthetic gel', image, nLanes: 3, labels: 'M, A, B',
  marksManual: true, marks: [{kda: 100, y: 0.2}, {kda: 10, y: 0.8}],
  black: 0, white: 255, autoLv: false, tags: [], assign: [],
  cl: 0, cr: 0, ct: 0, cb: 0, rot: 0, fine: 0
}, x || {});

const projectOf = (g, o, extra) => Object.assign({
  app: 'HPLC Figure Bench', version: 1, quick: true, runs: [], traces: [], gels: [g], cur: 'g1',
  prep: {on: false, cleave: false},
  opt: Object.assign({
    gelAutoCrop: false, bandSens: 5, purBase: 'tagged', purRow: true,
    knownOn: false, cleaveDetect: false, tagPreset: '', tagKda: '', protKda: '',
    tagSeq: '', protSeq: '', tagCounts: true, tidy13: true, tidy14: true
  }, o || {})
}, extra || {});

const bandTableOf = p => p.$$eval('#bandTable tr', rs => {
  if (!rs.length) return {headers: [], rows: []};
  const headers = [...rs[0].querySelectorAll('th')].map(c => c.textContent.trim());
  const rows = rs.slice(1)
    .filter(r => !r.querySelector('.empty-row') && r.cells.length === headers.length)
    .map(r => Object.fromEntries(headers.map((h, i) => [h, r.cells[i].textContent.trim()])));
  return {headers, rows};
});

const methodsOf = async (p, h) => {
  await p.evaluate(() => { const b = document.getElementById('methodsBox'); if (b) b.open = true; });
  await h.wait(300);
  return h.methods();
};
const citedBoth = m => /densitometry/i.test(m) && /Gassmann/.test(m);
const citedAny = m => /densitometry/i.test(m) || /Gassmann/.test(m);
const densSentence = m => {
  const i = m.search(/densitometry/i);
  return i < 0 ? '(no densitometry sentence)' : m.slice(Math.max(0, m.lastIndexOf('.', i) + 1), (j => j < 0 ? m.length : j + 1)(m.indexOf('.', i))).trim();
};

(async () => {
  const T = suite('test_2585_cleaved_densitometry_cited');
  const {p, errs, close} = await open(), h = H(p);
  p.setDefaultTimeout(10000);
  p.on('dialog', d => d.accept());
  try {
    await p.click('#homeQuick');
    const img = await GEL(p);

    /* Case 1: Calibrated synthetic gel with opt.purBase = 'tagged', active tag preset cleavage plan matching the two
       band sizes (34 kDa target + 26 kDa GST = 60 kDa fusion), prep.cleave = false, and no contaminant tags. */
    await loadProject(p, projectOf(
      gelOf(img),
      {purBase: 'tagged', cleaveDetect: true, tagPreset: 'gst', protKda: 34},
      {prep: {on: false, cleave: false}}
    ));
    const bt1 = await bandTableOf(p);
    const sample1 = bt1.rows.filter(r => r.Label !== 'M');
    const hasCleaved1 = bt1.headers.includes('Cleaved') && sample1.length > 0 && sample1.every(r => /^~?\d+%$/.test(r.Cleaved));
    const emptyPurity1 = bt1.headers.includes('Purity') && bt1.rows.every(r => r.Purity === '');
    T.check('cleave-plan.band-table-shows-cleaved-no-purity', hasCleaved1 && emptyPurity1, JSON.stringify(bt1));
    const m1 = await methodsOf(p, h);
    T.check('cleave-plan.methods-cites-densitometry', citedBoth(m1), densSentence(m1));

    /* Case 2: Calibrated synthetic gel with opt.tagCounts = false and only a tagged band chip (tags: [{kind: 'tagged', ...}]).
       Lane A reports 0% in Cleaved while every Purity cell is empty, and Methods must cite gel densitometry. */
    await loadProject(p, projectOf(
      gelOf(img, {tags: [{kind: 'tagged', lane: 1, y: 120 / 360}]}),
      {purBase: 'tagged', tagCounts: false, cleaveDetect: false, tagPreset: '', protKda: ''},
      {prep: {on: false, cleave: false}}
    ));
    const bt2 = await bandTableOf(p);
    const laneA2 = bt2.rows.find(r => r.Label === 'A');
    const hasZeroCleaved2 = bt2.headers.includes('Cleaved') && !!laneA2 && laneA2.Cleaved === '0%';
    const emptyPurity2 = bt2.headers.includes('Purity') && bt2.rows.every(r => r.Purity === '');
    T.check('tagged-chip-excluded.band-table-shows-0pct-cleaved-no-purity', hasZeroCleaved2 && emptyPurity2, JSON.stringify(bt2));
    const m2 = await methodsOf(p, h);
    T.check('tagged-chip-excluded.methods-cites-densitometry', citedBoth(m2), densSentence(m2));

    /* Case 3 (negative control): Same calibrated gel with purBase = 'tagged', no tag preset (tagPreset = ''), and tags = []
       shows neither purity nor cleavage % and must NOT cite gel densitometry. */
    await loadProject(p, projectOf(
      gelOf(img, {tags: []}),
      {purBase: 'tagged', cleaveDetect: true, tagPreset: '', tagKda: '', protKda: ''},
      {prep: {on: false, cleave: false}}
    ));
    const bt3 = await bandTableOf(p);
    const noQuant3 = (!bt3.headers.includes('Cleaved') || bt3.rows.every(r => r.Cleaved === '')) &&
      bt3.headers.includes('Purity') && bt3.rows.every(r => r.Purity === '');
    T.check('unquantified-control.band-table-has-no-purity-or-cleaved', noQuant3, JSON.stringify(bt3));
    const m3 = await methodsOf(p, h);
    T.check('unquantified-control.methods-omits-densitometry', !citedAny(m3), densSentence(m3));
  } finally {
    T.check('no page errors', !errs.length, errs.join(' | '));
    await close();
  }
  T.done();
})();
